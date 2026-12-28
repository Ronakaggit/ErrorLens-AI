import json, os, subprocess, tempfile
from windows_scan import digest, scan
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
dist=Path('dist/checked').resolve()
dist.mkdir(parents=True,exist_ok=True)
manifest = dist/'Windows-SHA256.txt'
manifest.unlink(missing_ok=True)
csc=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
rules=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require('./engine').rules.map(([r,...v])=>[r.source,r.flags,...v])))"]))
examples=["'electron' is not recognized","ModuleNotFoundError:","Cannot find module 'x'","EADDRINUSE","ERESOLVE","EACCES","ENOENT","ECONNREFUSED","SyntaxError:","TypeError:","fatal: not a git repository","TS2322:","heap out of memory","ENOSPC: limit for file watchers","missing script:","IndentationError:"]
examples.extend(r[0].replace(r'\b','') for r in rules[16:])
def table(name,rows):
    return 'static readonly string[][] '+name+' = new string[][] {\n'+',\n'.join('new string[]{'+','.join(json.dumps(s) for s in row)+'}' for row in rows)+'};\n'
# Reject stale version labels and installation paths before packaging.
version = json.loads(Path('package.json').read_text(encoding='utf-8'))['version']
for source, marker in [('DesktopSetup.cs', '"ErrorLens-Native-'+version+'"'),
                       ('Setup.cs', '"ErrorLens-Web-'+version+'"'),
                       ('index.html', ' / '+version+'</small>'),
                       ('README.md', 'ErrorLens-Native-'+version+'.')]:
    if marker not in Path(source).read_text(encoding='utf-8'):
        raise ValueError(f'{source} does not match package version {version}')
exe=dist/'ErrorLens-Windows.exe'
with tempfile.TemporaryDirectory(dir=dist) as d:
    cs=Path(d)/'Rules.cs'
    cs.write_text('partial class Lens {\n'+table('Rules',rules)+table('Samples',[[s,r[3]] for s,r in zip(examples,rules)])+'}')
    subprocess.run([str(csc),'/nologo','/target:winexe','/optimize+','/out:'+str(exe),'Desktop.cs','Context.cs',str(cs)],check=True)
    app_hash = scan(exe)
    subprocess.run([str(exe),'--test'],cwd=d,check=True,timeout=30)

installer=dist/'ErrorLens-Windows-Setup.exe'
subprocess.run([str(csc),'/nologo','/target:winexe','/out:'+str(installer),'/resource:'+str(exe)+','+exe.name,'/resource:LICENSE,LICENSE','DesktopSetup.cs'],check=True)
setup_hash = scan(installer)
with tempfile.TemporaryDirectory(dir=dist) as d:
    subprocess.run([str(installer),'--test'],cwd=d,timeout=20,check=True)
    extracted=Path(d)/'setup-test'/exe.name
    if digest(extracted)!=app_hash: raise ValueError('Installer mismatch')
    subprocess.run([str(extracted),'--test'],cwd=d,timeout=30,check=True)
checked = [(exe, app_hash), (installer, setup_hash)]
if any(digest(path) != expected for path, expected in checked):
    raise ValueError('Windows binary changed after scanning')
manifest.write_text(''.join(f'{expected}  {path.name}\n' for path, expected in checked))
print('Both Windows builds verified')
