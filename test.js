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
 assert.equal((await post(99,'test')).status,400)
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
