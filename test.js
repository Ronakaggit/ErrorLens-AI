const {test}=require('node:test')
const assert=require('node:assert/strict')
const {diagnose}=require('./engine')
const {createServer}=require('./server')
;["'electron' is not recognized","ModuleNotFoundError: No module named x","Error: Cannot find module 'fs'","EADDRINUSE","ERESOLVE","EACCES","ENOENT","ECONNREFUSED","SyntaxError:","TypeError:"].forEach((msg,i)=>test(msg,()=>assert.equal(diagnose(msg)[0].id,i)))
test('multiple, ANSI, line numbers and no log reflection',()=>{
 const hits=diagnose('SECRET\r\n\x1b[32mENOENT\x1b[0m\nEACCES\nENOENT')
 assert.deepEqual(hits.map(x=>x.line),[2,3])
 assert.ok(!JSON.stringify(hits).includes('SECRET'))
 assert.deepEqual(diagnose('all good'),[])
})
test('only a known rule goes to a local model',async t=>{
 const server=createServer(async(path,data)=>{
   if(path==='tags')return {models:[{name:'test'},{name:'test:cloud'}]}
   assert.ok(!data.prompt.includes('PRIVATE'))
   return {response:'ok'}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const post=(id,model,from=origin,extra={})=>fetch(origin+'/explain',{method:'POST',headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify({id,model,...extra})})
 const valid=await post(0,'test')
 assert.equal(valid.status,200)
 assert.equal(valid.headers.get('cross-origin-resource-policy'),'same-origin')
 assert.equal((await post(0,'test',origin,{text:'PRIVATE'})).status,400)
 assert.equal((await post(0,'x'.repeat(1100))).status,413)
 assert.equal((await post(0,'test:cloud')).status,400)
 assert.equal((await post(require('./engine').rules.length,'test')).status,400)
 assert.equal((await post(1,'test','https://example.org')).status,403)
 assert.equal((await fetch(origin+'/server.js')).status,404)
})


test("browser privacy defaults",()=>{
 const html=require("node:fs").readFileSync(require("node:path").join(__dirname,"index.html"),"utf8")
 for(const directive of ["default-src 'none'","base-uri 'none'","form-action 'none'","connect-src 'self'","no-referrer"])assert.ok(html.includes(directive),directive)
 assert.doesNotMatch(html,/<script(?! src="[\w.-]+\.js")/i)
})

test('additional diagnoses',()=>{
 const inputs=['fatal: not a git repository','TS2322:','heap out of memory','ENOSPC file watchers','Missing script:','IndentationError:']
 inputs.forEach((line,i)=>assert.equal(diagnose(line)[0].id,i+10))
})

const {spawnSync}=require('node:child_process')
const cli=(args,input)=>spawnSync(process.execPath,[require.resolve('./cli'),...args],{input,encoding:'utf8'})
test('CLI detects failed child and preserves status without leaking output',()=>{
 const r=cli(['--json','run','--',process.execPath,'-e',"console.log('private');console.error('EADDRINUSE private');process.exit(7)"])
 assert.equal(r.status,7)
 assert.doesNotMatch(r.stdout+r.stderr,/private/)
 assert.equal(JSON.parse(r.stdout).findings[0].source,'stderr')
})
test('CLI reads beyond long lines and deduplicates',()=>{
 const r=JSON.parse(cli(['--json','scan'],'a'.repeat(50000)+'\nENOENT\nENOENT').stdout)
 assert.equal(r.truncatedLines,1)
 assert.deepEqual(r.findings.map(f=>f.line),[2])
})
test('CLI reports missing executable',()=>{
 assert.equal(cli(['run','--','nonexistent-errorlens-tool-567']).status,127)
})
test('CLI does not interpret shell operators',()=>{
 const r=cli(['run','--',process.execPath,'-e','console.log(process.argv[1])','hello & exit 9'])
 assert.equal(r.status,0)
 assert.match(r.stdout,/hello & exit 9/)
})

for(const [code,area,title] of [["ENOTFOUND","Network","Hostname lookup failed"],["ETIMEDOUT","Network","Connection timed out"],["ECONNRESET","Network","Connection reset"],["ENOSPC","System","Resource limit reached"],["ERR_REQUIRE_ESM","Node","Module format mismatch"],["EJSONPARSE","npm","Invalid JSON"],["EBADENGINE","npm","Unsupported runtime version"],["TS2339","TypeScript","Unknown property"],["TS2345","TypeScript","Argument type mismatch"],["TS2307","TypeScript","Module resolution failed"],["TS2304","TypeScript","Unresolved name"],["TS7006","TypeScript","Implicit any parameter"]]) {
  test('diagnostic '+code,()=>{
    const hit=diagnose('start\nerror '+code+': details').find(f=>f.title===title)
    assert.equal(hit.area,area)
    assert.equal(hit.line,2)
    assert.ok(hit.steps.length)
    assert.equal(diagnose('prefix'+code+'suffix').length,0)
  })
}

const {rules}=require('./engine')
const samples=["'electron' is not recognized","ModuleNotFoundError:","Cannot find module 'x'","EADDRINUSE","ERESOLVE","EACCES","ENOENT","ECONNREFUSED","SyntaxError:","TypeError:","fatal: not a git repository","TS2322:","heap out of memory","ENOSPC: limit for file watchers","missing script:","IndentationError:",
...('ENOTFOUND ETIMEDOUT ECONNRESET ENOSPC EJSONPARSE EBADENGINE ERR_REQUIRE_ESM TS2339 TS2345 TS2307 TS2304 TS7006 KeyError: IndexError: ValueError: AttributeError: NameError: UnboundLocalError: ZeroDivisionError: RecursionError: UnicodeDecodeError: UnicodeEncodeError: AssertionError: TabError: OverflowError: StopIteration: JSONDecodeError: IsADirectoryError: NotADirectoryError: BrokenPipeError: MemoryError: NotImplementedError: ERR_INVALID_ARG_TYPE ERR_INVALID_URL ERR_HTTP_HEADERS_SENT ERR_STREAM_WRITE_AFTER_END ERR_PACKAGE_PATH_NOT_EXPORTED ERR_UNKNOWN_FILE_EXTENSION ERR_TOO_MANY_REDIRECTS ERR_SOCKET_BAD_PORT ERR_CHILD_PROCESS_STDIO_MAXBUFFER ERR_WORKER_OUT_OF_MEMORY ERR_REQUIRE_ASYNC_MODULE ERR_UNSUPPORTED_DIR_IMPORT ERR_INVALID_PACKAGE_CONFIG ERR_OUT_OF_RANGE ERR_STREAM_PREMATURE_CLOSE ERR_TLS_CERT_ALTNAME_INVALID EISDIR ENOTDIR EMFILE ENFILE EROFS EXDEV ELOOP ENAMETOOLONG ENOTEMPTY EEXIST EBUSY ENETUNREACH EHOSTUNREACH EAI_AGAIN EADDRNOTAVAIL EPIPE ETXTBSY ENOTSUP TS1005 TS1109 TS1128 TS1192 TS2300 TS2305 TS2451 TS2532 TS2554 TS2741 TS2769 TS6133 TS18047 TS18048 EINTEGRITY ETARGET ELOCKVERIFY EOVERRIDE RangeError: ReferenceError:').split(' ')]
test('complete coverage of diagnostic patterns',()=>{
 const matched=new Set(samples.flatMap(s=>diagnose(s).map(f=>f.id)))
 assert.deepEqual(rules.map((_,id)=>id).filter(id=>!matched.has(id)),[])
})
for(const sample of samples) test('sample '+sample,()=>{
 const hits=diagnose('log\n'+sample+' PRIVATE')
 assert.ok(hits.length)
 assert.ok(hits.every(h=>h.line===2 && h.steps.length>0))
 assert.ok(!JSON.stringify(hits).includes('PRIVATE'))
})
test('Windows npm wrapper', {skip:process.platform!=='win32'},()=>{
 const result=cli(['run','--','npm','--version'])
 assert.equal(result.status,0)
 assert.match(result.stdout,/\d+\.\d+\.\d+/)
})

test('BOM repair refuses unsafe inputs and preserves exact backup',async t=>{
 const fs=require('node:fs'),path=require('node:path'),{repair}=require('./repair')
 const old=process.cwd(),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'errorlens-'))
 process.chdir(dir)
 t.after(()=>{process.chdir(old);fs.rmSync(dir,{recursive:true,force:true})})
 const p='package.json', raw='\uFEFF{"name":"demo"}\n'
 fs.writeFileSync(p,raw)
 await repair(()=>false)
 assert.equal(fs.readFileSync(p,'utf8'),raw)
 await assert.rejects(repair(()=>{fs.writeFileSync(p,'{}');return true}))
 fs.writeFileSync(p,raw)
 await repair(()=>true)
 assert.equal(fs.readFileSync(p,'utf8'),raw.slice(1))
 assert.equal(fs.readFileSync(p+'.errorlens.bak','utf8'),raw)
 fs.writeFileSync(p,raw)
 await assert.rejects(repair(()=>true))
 fs.writeFileSync(p,'\uFEFF{')
 await assert.rejects(repair(()=>true))
})
test('loopback AI rejects cross-site reads and bounds model requests',async t=>{
 let calls=0
 const server=createServer(async()=>{calls++;return {models:[null,{name:'test'},{name:'remote',remote_host:'example'}]}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const call=()=>fetch(origin+'/models')
 assert.equal((await fetch(origin+'/models',{headers:{Origin:'https://example.org'}})).status,403)
 assert.equal(calls,0)
 for(let i=0;i<12;i++)assert.deepEqual(await (await call()).json(),['test'])
 assert.equal((await call()).status,429)
 assert.equal(calls,12)
 assert.equal((await fetch(origin)).status,200)
})

test('local API limits invalid requests and rejects unsupported encodings',async t=>{
 let calls=0
 const server=createServer(async()=>{calls++;return {models:[]}})
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const send=(body,extra={})=>fetch(origin+'/explain',{method:'POST',headers:{origin,'Content-Type':'application/json',...extra},body})
 const denied=await send('{}',{origin:'https://example.org'})
 assert.equal(denied.status,403)
 assert.equal(denied.headers.get('access-control-allow-origin'),null)
 assert.equal((await send('{}',{'Content-Encoding':'gzip'})).status,415)
 const invalid=Buffer.concat([Buffer.from('{"id":0,"model":"'),Buffer.from([255]),Buffer.from('"}')])
 assert.equal((await send(invalid)).status,400)
 for(let i=0;i<11;i++)assert.equal((await send('{}')).status,400)
 assert.equal((await send('{}')).status,429)
 assert.equal(calls,0)
})

test('browser entry points keep untrusted text out of HTML sinks and token storage',()=>{
 const fs=require('node:fs')
 for(const file of ['app.js', 'engine.js']){
   const code=fs.readFileSync(require.resolve('./'+file),'utf8')
   assert.doesNotMatch(code,/\b(?:innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|eval)\b|document\.write\s*\(/,file)
 }
})
