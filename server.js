'use strict'
const http=require('node:http')
const fs=require('node:fs')
const {rules}=require('./engine')
const files={'/index.html':'text/html','/engine.js':'text/javascript','/app.js':'text/javascript','/style.css':'text/css'}
async function ollama(path,data){
  const res=await fetch('http://127.0.0.1:11434/api/'+path,{
    method:data?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(data?90000:3500),
    headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
  if(!res.ok)throw Error()
  const chunks=[]
  let bytes=0
  for await(const chunk of res.body){
    bytes+=chunk.length
    if(bytes>1048576)throw Error()
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}
function createServer(call=ollama){
 let active=false, windowStart=Date.now(), calls=0
 function allowed(){
   const now=Date.now()
   if(now-windowStart>=60000){windowStart=now;calls=0}
   return ++calls<=12
 }
 const server=http.createServer({maxHeaderSize:8192,headersTimeout:8000,requestTimeout:15000,connectionsCheckingInterval:3000},async(req,res)=>{
   res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
   res.setHeader('X-Content-Type-Options','nosniff')
   res.setHeader('Cross-Origin-Resource-Policy','same-origin')
   res.setHeader('Referrer-Policy','no-referrer')
   res.setHeader('X-Frame-Options','DENY')
  function send(status,value={},type='application/json'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"})
    res.end(Buffer.isBuffer(value)?value:JSON.stringify(value))
  }
  const host='127.0.0.1:'+req.socket.localPort
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))return send(403)
  if(req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site']))return send(403)
  const path=req.url==='/'?'/index.html':req.url
  async function models(){
    return (await call('tags')).models.filter(m=>typeof m?.name==='string'&&m.name.length<=256&&!m.remote_model&&!m.remote_host&&!/cloud/i.test(m.name)).map(m=>m.name)
  }
  try{
    if(req.method==='GET'&&Object.hasOwn(files,path))return send(200,fs.readFileSync(__dirname+path),files[path])
    if(req.method==='GET'&&path==='/models'){
      if(!allowed())return send(429)
      return send(200,await models())
    }
    if(req.method!=='POST'||path!=='/explain')return send(404)
    if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(403)
    const chunks=[]
    let bytes=0
    for await(const chunk of req){bytes+=chunk.length;if(bytes>1024)return send(413);chunks.push(chunk)}
    const raw=Buffer.concat(chunks).toString()
    let input
    try{input=JSON.parse(raw)}catch{return send(400)}
    if(!Number.isInteger(input?.id)||!rules[input.id]||typeof input.model!=='string'||input.model.length>256||Object.keys(input).length!==2)return send(400)
    if(active||!allowed())return send(429)
    active=true
    try{
      if(!(await models()).includes(input.model))return send(400)
      const prompt='Explain this error to a beginner in two short sentences. No commands or markdown. Use this guidance only. '+rules[input.id].slice(2).join(' ')
      const data=await call('generate',{model:input.model,prompt,stream:false,think:false,options:{num_predict:140,temperature:0.2}})
      if(!data.response?.trim())throw Error()
      send(200,{answer:data.response.trim()})
    }finally{active=false}
  }catch{send(503)}
 })
 server.maxConnections=32
 server.maxRequestsPerSocket=100
 server.setTimeout(195000)
 return server
}
if(require.main===module)createServer().listen(4317,'127.0.0.1',()=>{console.log('Open http://127.0.0.1:4317');if(process.platform==='win32' && process.argv.includes('--open'))require('node:child_process').execFile('explorer.exe',['http://127.0.0.1:4317'])})
module.exports={createServer}

