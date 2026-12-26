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
