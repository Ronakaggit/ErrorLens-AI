using System;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Globalization;

sealed partial class Lens {
  sealed class Window {
    public List<string> text=new List<string>();
    public List<int> lines=new List<int>();
    public HashSet<int> covered=new HashSet<int>();
    public int count;
    public StringBuilder report=new StringBuilder();
    public void Check(string name,string patterns,Func<Match[],string> explain) {
      int pos=0;
      var matches=new List<Match>();
      var refs=new List<int>();
      foreach(string p in patterns.Split('~')){
        var re=new Regex(p,RegexOptions.CultureInvariant|RegexOptions.IgnoreCase,TimeSpan.FromMilliseconds(80));
        Match m=null;
        while(pos<text.Count){
          m=re.Match(text[pos++]);
          if(m.Success) break;
        }
        if(m==null || !m.Success)return;
        refs.Add(lines[pos-1]);matches.Add(m);
      }
      string fix=explain(matches.ToArray());
      if(String.IsNullOrEmpty(fix))return;
      foreach(int line in refs)covered.Add(line);
      report.AppendLine("LINE "+String.Join(", ",refs)+"   /   "+name)
        .AppendLine(fix).AppendLine();
      count++;
    }
    static long N(Match m,int i=1){return Int64.Parse(m.Groups[i].Value,CultureInfo.InvariantCulture);}
    public void Diagnose(){
      Check("UNDEFINED IDENTIFIER",@"ReferenceError: [A-Za-z_$][A-Za-z0-9_$]* is not defined\b",a=>
        "Check identifier spelling, imports and scope at the first application frame. Declare the variable before using it.");
      Check("PORT COLLISION",@"bind (\S{1,128}) pid=(\d+)~bind (\S{1,128}) pid=(\d+)~EADDRINUSE",
        a=>a[0].Groups[1].Value==a[1].Groups[1].Value && a[0].Groups[2].Value!=a[1].Groups[2].Value?
        "Two processes requested the same address. Give one a different port or remove the duplicate listener.":null);
      Check("IMPORT CASE",@"generated file (\S+)~Linux import (?:\./)?(\S+)~ERR_MODULE_NOT_FOUND",a=>{
        string x=a[0].Groups[1].Value,y=a[1].Groups[1].Value;
        return x!=y && String.Equals(x,y,StringComparison.OrdinalIgnoreCase)?"The generated path differs only in case. Match the filename exactly in the import.":null;});
      Check("NODE VERSION",@"node version v?(\d{1,4})\b~engines\.node\s*>=\s*(\d{1,4})\b~EBADENGINE",a=>N(a[0])<N(a[1])?
        "Node "+N(a[0])+" is below the minimum major version "+N(a[1])+". Use a compatible runtime and rebuild before investigating missing output.":null);
      Check("TIME UNITS",@"timestamp_unit=seconds~expires=(\d{1,12})\b~now_ms=(\d{1,15})\b~expires\s*<\s*now_ms",a=>
        "Seconds compared with milliseconds. Convert expiry to milliseconds. Signed remaining time: "+(N(a[1])*1000-N(a[2]))+" ms.");
      Check("UTC PARTITION",@"timezone UTC([+-]\d\d:\d\d)~local event (\d{4}-\d\d-\d\d \d\d:\d\d)~storage partition UTC (\d{4}-\d\d-\d\d)~query partition=(\d{4}-\d\d-\d\d)",a=>{
        DateTimeOffset t;
        if(!DateTimeOffset.TryParseExact(a[1].Groups[1].Value+" "+a[0].Groups[1].Value,"yyyy-MM-dd HH:mm zzz",CultureInfo.InvariantCulture,DateTimeStyles.None,out t))return null;
        string day=t.UtcDateTime.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
        return day==a[2].Groups[1].Value && day!=a[3].Groups[1].Value?"Convert to UTC before partition lookup. Query "+day+" at "+t.UtcDateTime.ToString("HH:mm",CultureInfo.InvariantCulture)+" UTC.":null;});
      Check("RESPONSE FORMAT",@"status=200~content-type=text/html.*path=/login~JSONDecodeError",a=>
        "A successful response returned login HTML. Verify authentication and content type before parsing JSON.");
      Check("PAGE GAP",@"page size=(\d{1,9})\b~offset=(\d{1,9}) rows=(\d{1,9})\b~offset=(\d{1,9})\b",a=>{
        long next=N(a[1])+N(a[1],2);
        return N(a[0])==N(a[1],2)&&N(a[2])>next?"Skipped "+(N(a[2])-next)+" rows. Next offset should be "+next+".":null;});
      Check("BOOLEAN PARSING",@"config (\w+)=""false""~Boolean\(config\.(\w+)\)",a=>a[0].Groups[1].Value==a[1].Groups[1].Value?
        "The string false is nonempty and truthy. Validate the text and compare explicitly with true.":null);
      Check("CURRENCY UNITS",@"sum INR=(\d{1,12}\.\d{2})\b~amount_paise=(\d{1,12}\.\d{2})\b~integer rejected",a=>{
        decimal amount=Decimal.Parse(a[0].Groups[1].Value,CultureInfo.InvariantCulture);
        return amount!=0 && amount==Decimal.Parse(a[1].Groups[1].Value,CultureInfo.InvariantCulture)?
          "Rupees passed as paise. Use exact decimal conversion to "+(long)(amount*100)+" paise.":null;});
      Check("DUPLICATE WRITE",@"write committed id=(\S+)~ACK timeout~redelivery id=(\S+)~write committed id=(\S+)",a=>
        a[0].Groups[1].Value==a[2].Groups[1].Value && a[2].Groups[1].Value==a[3].Groups[1].Value?
        "The same event committed twice after an acknowledgement timeout. Deduplicate atomically by event ID.":null);
      Check("POOL STARVATION",@"pool size=2\b~worker (\S+) checkout #(\d+)~worker (\S+) checkout #(\d+)~both awaiting second connection before release~ETIMEDOUT",a=>
        a[1].Groups[1].Value!=a[2].Groups[1].Value && a[1].Groups[2].Value!=a[2].Groups[2].Value?
        "Both slots are held while both workers wait for another. Reuse one connection per worker.":null);
      Check("ENCODING MISMATCH",@"writer encoding=([\w-]+)~reader encoding=([\w-]+)~UnicodeDecodeError",a=>
        !String.Equals(a[0].Groups[1].Value.Replace("-",""),a[1].Groups[1].Value.Replace("-",""),StringComparison.OrdinalIgnoreCase)?
        "Reader and writer encodings differ. Decode using the writer's encoding before converting.":null);
      Check("WORKING DIRECTORY",@"cwd=(/\S+)~open \./([^/\s]+)~deployed (/\S+)~FileNotFoundError: (\S+)",a=>{
        string name=a[1].Groups[1].Value,path=a[2].Groups[1].Value;
        return name==a[3].Groups[1].Value && path.EndsWith("/"+name,StringComparison.Ordinal) && path!=a[0].Groups[1].Value.TrimEnd('/')+"/"+name?
        "The relative path resolves outside the deployed file's directory. Resolve from the deployment root.":null;});
      Check("LOCK CYCLE",@"lock owner=(\S+)~(\S+) awaiting (\S+)~(\S+) awaiting same lock",a=>
        a[0].Groups[1].Value==a[1].Groups[1].Value && a[1].Groups[2].Value==a[2].Groups[1].Value?
        "The lock owner waits for a task blocked on that lock. Move the await outside the critical section.":null);
      Check("VERSION ORDER",@"left=""(\d+\.\d+\.\d+)"" right=""(\d+\.\d+\.\d+)""~mode=lexical~selected newest=(\S+)",a=>{
        Version x,y;
        if(!Version.TryParse(a[0].Groups[1].Value,out x)||!Version.TryParse(a[0].Groups[2].Value,out y))return null;
        if(a[2].Groups[1].Value!=(x<y?x:y).ToString()||x==y)return null;
        return "Compare numeric version components instead of strings. Newest is "+(x>y?x:y)+".";});
    }
  }
}
