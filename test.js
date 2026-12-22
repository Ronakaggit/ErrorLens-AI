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
 const post=(id,model,from=origin)=>fetch(origin+'/explain',{method:'POST',headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify({id,model,text:'PRIVATE'})})
 assert.equal((await post(0,'test')).status,200)
 assert.equal((await post(0,'test:cloud')).status,400)
 assert.equal((await post(99,'test')).status,400)
 assert.equal((await post(1,'test','https://example.org')).status,403)
 assert.equal((await fetch(origin+'/server.js')).status,404)
})

