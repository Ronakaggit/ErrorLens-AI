"""Build offline ZIP, VSIX, and optional per-user Windows installer."""
import json, hashlib, zipfile, pathlib, os, subprocess, tempfile, shutil
from xml.etree import ElementTree
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
out = Path('dist')
out.mkdir(exist_ok=True)
assets = ['index.html','app.js','style.css','engine.js','cli.js','server.js','repair.js','package.json','LICENSE','README.md']
def pack(name,items):
    target=out/name
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
        for key,data in items.items():
            z.writestr(key,data)
    with zipfile.ZipFile(target) as z:
        assert z.testzip() is None
        for key in items:
            assert z.read(key)==items[key]
    return target
portable=pack('ErrorLens-portable.zip',{p:Path(p).read_bytes() for p in assets+['agent-kit.js']+['integrations/'+x for x in ['SKILL.md','codex.md','errorlens.toml']]})
manifest=b'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata><Identity Language="en-US" Id="errorlens-local-diagnostics" Version="2.0.0" Publisher="Ronakaggit"/>
<DisplayName>ErrorLens AI Local Diagnostics</DisplayName><Description xml:space="preserve">Check selected log text locally.</Description>
<Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="^1.85.0"/></Properties></Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/>
<Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets></PackageManifest>'''
types=b'''<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="json" ContentType="application/json"/><Default Extension="js" ContentType="application/javascript"/><Default Extension="vsixmanifest" ContentType="text/xml"/><Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>'''
for xml in [types,manifest]: ElementTree.fromstring(xml)
items={'extension.vsixmanifest':manifest,'[Content_Types].xml':types}
for p in ['vscode/package.json','vscode/extension.js','engine.js','LICENSE']:
    items['extension/'+Path(p).name]=Path(p).read_bytes()
vsix=pack('ErrorLens.vsix',items)
targets=[portable,vsix]
if os.name=='nt':
    csc=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    exe=(out/'ErrorLens-Setup.exe').resolve()
    subprocess.run([str(csc),'/nologo','/target:winexe','/out:'+str(exe),*['/resource:'+p+','+p for p in assets],'Setup.cs'],check=True)
    with tempfile.TemporaryDirectory(dir=out) as work:
        subprocess.run([str(exe),'--test'],cwd=work,check=True,timeout=20)
        for p in assets:
            assert (Path(work)/'setup-test'/p).read_bytes()==Path(p).read_bytes()
    targets.append(exe)
(out/'SHA256SUMS.txt').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in targets),encoding='ascii')
