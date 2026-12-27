using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.Collections.Generic;

sealed partial class Lens : Form {
    readonly Color ink = Color.FromArgb(13,20,34), panel = Color.FromArgb(26,38,58), mint = Color.FromArgb(92,235,200);
    readonly TextBox input = new TextBox();
    readonly RichTextBox result = new RichTextBox { DetectUrls=false };
    readonly Button copy = new Button();
    readonly Label status = new Label();
    readonly Button save = new Button();
    static string Analyze(string log, out int total) {
        if(log.Length>24000) throw new ArgumentException();
        string[] lines=Regex.Replace(log,@"\x1b\[[0-9;]*m","").Replace("\r\n","\n").Split('\n');
        var output=new StringBuilder();
        total=0;
        var w=new Window();
        int omitted=0;
        for(int i=0;i<=lines.Length;i++){
            bool boundary=i==lines.Length || Regex.IsMatch(lines[i],@"^--- TRACE [^\r\n]+ ---$");
            if(boundary || w.lines.Count>=100){
                if(w.lines.Count>0){
                    w.Diagnose();
                    output.Append(w.report);total+=w.count;
                    foreach(string[] r in Rules){
                        var pattern=new Regex(r[0],RegexOptions.CultureInvariant|RegexOptions.ECMAScript|
                            (r[1]=="i"?RegexOptions.IgnoreCase:RegexOptions.None),TimeSpan.FromMilliseconds(200));
                        for(int k=0;k<w.lines.Count;k++){
                            if(w.covered.Contains(w.lines[k])||!pattern.IsMatch(w.text[k]))continue;
                            if(w.count>0 && w.text[k].Contains("ENOENT after failed build") && w.report.ToString().Contains("NODE VERSION"))continue;
                            if(k+1<w.lines.Count && Regex.IsMatch(w.text[k],@"attempt \d+ ECONNRESET") && Regex.IsMatch(w.text[k+1],@"attempt \d+ OK status=200"))continue;
                            output.AppendLine("LINE "+w.lines[k]+"   /   "+r[2].ToUpperInvariant());
                            output.AppendLine(r[3]).AppendLine(r[4]);
                            for(int n=5;n<r.Length;n++)output.AppendLine("  "+(n-4)+". "+r[n]);
                            output.AppendLine();total++;break;
                        }
                    }
                }
                w=new Window();
                if(boundary)continue;
            }
            string line=lines[i].Trim();
            if(line.Length==0 || line.StartsWith("[metrics]") || line.StartsWith("[heartbeat]"))continue;
            if(Regex.IsMatch(line,@"^(PASS fixture:.* detected correctly|test expected .+ PASS|Expected \w+Error: handled successfully|No \w+Error: validation complete)$",RegexOptions.IgnoreCase)){omitted++;continue;}
            w.text.Add(line);w.lines.Add(i+1);
        }
        if(omitted>0)output.AppendLine("Passing test messages excluded: "+omitted);
        return output.ToString();
    }
    void ActionButton(FlowLayoutPanel row,Button b,string title,EventHandler handler,bool primary) {
        b.Text=title;b.AutoSize=true;b.Height=42;b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
        b.BackColor=primary?mint:panel;b.ForeColor=primary?ink:Color.White;
        b.Padding=new Padding(10,4,10,4);b.Margin=new Padding(0,3,9,3);
        b.Click+=handler;row.Controls.Add(b);
    }
    static void SaveReport(string file,string report) {
        if (!Regex.IsMatch(file,@"^[a-zA-Z]:\\") || file.IndexOf(':',2)>=0 ||
            !file.EndsWith(".txt",StringComparison.OrdinalIgnoreCase) ||
            new DriveInfo(file.Substring(0,3)).DriveType!=DriveType.Fixed) throw new IOException();
        for(string dir=Path.GetDirectoryName(file);dir!=null;dir=Path.GetDirectoryName(dir))
            if((File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0) throw new IOException();
        using(var output=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None))
        using(var writer=new StreamWriter(output)) writer.Write(report);
    }
    static string LoadLog(string file) {
        string ext=Path.GetExtension(file).ToLowerInvariant();
        if((ext!=".txt" && ext!=".log") || !Regex.IsMatch(file,@"^[a-zA-Z]:\\") ||
           file.IndexOf(':',2)>=0 || new DriveInfo(file.Substring(0,3)).DriveType!=DriveType.Fixed)
            throw new IOException();
        for(string part=file;part!=null;part=Path.GetDirectoryName(part))
            if((File.GetAttributes(part)&FileAttributes.ReparsePoint)!=0) throw new IOException();
        using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read)){
            if(stream.Length>96003) throw new IOException();
            using(var reader=new StreamReader(stream,new UTF8Encoding(false,true),false)){
                string text=reader.ReadToEnd().TrimStart('\uFEFF');
                if(text.Length>24000 || text.Contains("\0"))throw new IOException();
                return text;
            }
        }
    }
    void Run() {
        copy.Enabled=save.Enabled=false;result.Clear();
        if(input.TextLength>24000){status.Text="Select a smaller excerpt (24,000 characters maximum).";return;}
        try {
            int count;
            result.Text=Analyze(input.Text,out count);
            foreach(Match m in Regex.Matches(result.Text,@"(?m)^(LINE \d+   /   .*|  \d+\. )")){
                result.Select(m.Index,m.Length);
                result.SelectionColor=m.Value.StartsWith("LINE")?Color.FromArgb(255,188,104):mint;
            }
            result.Select(0,0);result.ScrollToCaret();
            copy.Enabled=save.Enabled=count>0;
            status.Text=count==0?"No known match. Check the original log.":count+(count==1?" finding":" findings")+"   /   Verify each suggestion before making changes.";
        } catch(RegexMatchTimeoutException){status.Text="Scan timed out. Try a smaller excerpt.";}
    }
    Lens() {
        Text="ErrorLens AI   /   Windows | Context checks";BackColor=ink;ForeColor=Color.White;
        Font=new Font("Segoe UI",11);ClientSize=new Size(880,680);MinimumSize=new Size(830,560);
        StartPosition=FormStartPosition.CenterScreen;
        var layout=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,RowCount=6,Padding=new Padding(24,15,24,20)};
        Controls.Add(layout);
        foreach(int h in new[]{52,34,-39,60,36,-61}) layout.RowStyles.Add(new RowStyle(h>0?SizeType.Absolute:SizeType.Percent,Math.Abs(h)));
        layout.Controls.Add(new Label{Text="ErrorLens AI",Font=new Font("Segoe UI",23,FontStyle.Bold),Dock=DockStyle.Fill},0,0);
        layout.Controls.Add(new Label{Text="OFFLINE    /    CONTEXT + 102 RULES       Paste or drop a .log or .txt file. Ctrl + Enter to analyze.",ForeColor=mint,Dock=DockStyle.Fill},0,1);
        foreach(var box in new TextBoxBase[]{input,result}) {
            box.Multiline=true;box.Dock=DockStyle.Fill;input.ScrollBars=ScrollBars.Vertical;
            box.Font=new Font("Consolas",11);box.BackColor=panel;box.ForeColor=Color.WhiteSmoke;box.BorderStyle=BorderStyle.None;
        }
        input.AccessibleName="Terminal log";result.AccessibleName="Diagnostic report";result.ReadOnly=true;
        input.MaxLength=0;layout.Controls.Add(input,0,2);layout.Controls.Add(result,0,5);
        var bar=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(3,6,0,0)};
        layout.Controls.Add(bar,0,3);status.Dock=DockStyle.Fill;status.ForeColor=mint;layout.Controls.Add(status,0,4);
        ActionButton(bar,new Button(),"Analyze",delegate{Run();},true);
        ActionButton(bar,new Button(),"Try sample",delegate{
            if(input.TextLength>0 && MessageBox.Show("Replace the current input?","Sample",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
            input.Text="npm start\r\n> electron .\r\n'electron' is not recognized";Run();},false);
        ActionButton(bar,new Button(),"Clear",delegate{input.Clear();input.Focus();},false);
        input.AllowDrop=true;
        input.DragEnter+=delegate(object sender,DragEventArgs e){
            e.Effect=e.Data.GetDataPresent(DataFormats.FileDrop,false)?DragDropEffects.Copy:DragDropEffects.None;
        };
        input.DragDrop+=delegate(object sender,DragEventArgs e){
            try{
                var paths=e.Data.GetData(DataFormats.FileDrop,false) as string[];
                if(paths==null||paths.Length!=1)throw new IOException();
                var text=LoadLog(paths[0]);
                if(input.TextLength>0 && MessageBox.Show("Replace the current log?","Open log",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                input.Text=text;Run();
            }catch(Exception){status.Text="Choose one local UTF-8 .txt or .log file up to 24,000 characters.";}
        };
        ActionButton(bar,copy,"Copy findings",delegate{
            try{Clipboard.SetText(result.Text);status.Text="Copied findings only. The original log was excluded.";}
            catch(System.Runtime.InteropServices.ExternalException){status.Text="Clipboard busy. Try again.";}
        },false);
        ActionButton(bar,save,"Save report",delegate{
            using(var dlg=new SaveFileDialog{Filter="Text report|*.txt",FileName="ErrorLens-report.txt",OverwritePrompt=false,DefaultExt="txt",DereferenceLinks=false}) {
                if(dlg.ShowDialog()!=DialogResult.OK)return;
                try{SaveReport(dlg.FileName,result.Text);status.Text="Saved findings without raw input.";}
                catch(Exception){status.Text="Choose a new .txt filename in a writable local folder.";}
            }},false);
        copy.Enabled=save.Enabled=false;status.Text="Ready. No uploads or background monitoring.";
        input.TextChanged+=delegate{copy.Enabled=save.Enabled=false;result.Clear();status.Text=input.TextLength+" / 24,000 characters";};
        input.KeyDown+=delegate(object sender,KeyEventArgs e){if(e.Control&&e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;Run();}};
    }
    [STAThread] static int Main(string[] args) {
        Application.EnableVisualStyles();
        using(var form=new Lens()){
            if(args.Length==1 && args[0]=="--test"){
                form.input.Text="SECRET\r\nEADDRINUSE";form.Run();
                if(!form.copy.Enabled||!form.save.Enabled||!form.result.Text.Contains("LINE 2")||form.result.Text.Contains("SECRET"))return 1;
                form.input.Clear();if(form.copy.Enabled||form.save.Enabled||form.result.TextLength!=0)return 2;
                string tmp=Path.Combine(Environment.CurrentDirectory,Guid.NewGuid().ToString()+".log");
                try{
                    File.WriteAllText(tmp,"EADDRINUSE");
                    if(LoadLog(tmp)!="EADDRINUSE")return 5;
                    File.WriteAllText(tmp,new string('x',24001));
                    try{LoadLog(tmp);return 6;}catch(IOException){}
                    try{LoadLog(tmp+".exe");return 7;}catch(IOException){}
                }finally{File.Delete(tmp);}
                string dst=Path.ChangeExtension(tmp,".txt");
                try{
                    SaveReport(dst,"first");
                    try{SaveReport(dst,"second");return 8;}catch(IOException){}
                    if(File.ReadAllText(dst)!="first")return 9;
                    try{SaveReport(tmp,"invalid");return 10;}catch(IOException){}
                }finally{File.Delete(dst);}
                foreach(var sample in Samples){
                    int count;string report=Analyze(sample[0],out count);
                    if(count==0||!report.Contains(sample[1]))return 3;
                }
                return Samples.Length==Rules.Length?0:4;
            }
            Application.Run(form);return 0;
        }
    }
}
