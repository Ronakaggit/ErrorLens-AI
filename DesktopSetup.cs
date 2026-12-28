using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
class Setup {
  [STAThread] static int Main(string[] args) {
    bool test = args.Length == 1 && args[0] == "--test";
    string dest = test ? Path.Combine(Environment.CurrentDirectory,"setup-test") :
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ErrorLens-Native-2.0.0-rc.1");
    try {
      if (!test && MessageBox.Show("Install the standalone Windows app into "+dest+"? No startup or PATH changes.","ErrorLens 2.0.0-rc.1",MessageBoxButtons.OKCancel) != DialogResult.OK) return 2;
      if (Directory.Exists(dest)) throw new IOException();
      Directory.CreateDirectory(dest);
      if ((File.GetAttributes(dest) & FileAttributes.ReparsePoint)!=0) throw new IOException();
      var assembly = Assembly.GetExecutingAssembly();
      foreach(string name in assembly.GetManifestResourceNames()) {
        using (Stream input = assembly.GetManifestResourceStream(name))
        using (Stream output = new FileStream(Path.Combine(dest,name),FileMode.CreateNew,FileAccess.Write)) input.CopyTo(output);
      }
      if (!test) MessageBox.Show("Open "+Path.Combine(dest,"ErrorLens-Windows.exe")+". To uninstall, remove the install folder.","ErrorLens");
      return 0;
    } catch {
      if (!test) MessageBox.Show("Stopped. Check permissions and whether the installation folder already exists.","ErrorLens");
      return 1;
    }
  }
}
