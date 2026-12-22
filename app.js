'use strict'
const el = id => document.getElementById(id)
const log=el('log')
let hits=[], version=0, busy=false
const examples={Electron:"npm start\n> electron .\n'electron' is not recognized as an internal or external command",Python:"Traceback (most recent call last):\nModuleNotFoundError: No module named 'flask'",Port:"Error: listen EADDRINUSE: address already in use :::3000",npm:"npm ERR! code ERESOLVE\nnpm ERR! unable to resolve dependency tree"}
function add(parent,tag,text,cls=''){
  const child=document.createElement(tag)
  child.textContent=text
  child.className=cls
  parent.append(child)
  return child
}
function sync(){
  el('ask').disabled=busy || !hits.length || !el('model').value
  el('save').disabled=!hits.length
}
function reset(){
  version++
  hits=[]
  el('count').textContent=log.value.length+' / 24000'
  el('result').replaceChildren()
  el('answer').textContent=''
  sync()
}
function analyze(){
  reset()
  hits=diagnose(log.value)
  const box=el('result')
  if(!hits.length) add(box,'p',log.value.trim()?'No supported pattern found. Include the error name and first stack frame.':'Paste an error or choose a sample.')
  for(const h of hits){
    add(box,'h2',h.title)
    add(box,'small',h.area+' · line '+h.line,'warn')
    add(box,'p',h.why)
    const steps=add(box,'ol','')
    for(const step of h.steps)add(steps,'li',step)
  }
  sync()
}
for(const [name,value] of Object.entries(examples)){
  add(el('examples'),'button',name).onclick=()=>{log.value=value;analyze()}
}
el('theme').onclick=()=>el('theme').textContent=document.body.classList.toggle('light')?'Dark mode':'Light mode'
el('clear').onclick=()=>{log.value='';analyze();log.focus()}
log.oninput=reset
el('run').onclick=analyze
el('save').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([hits.map(h=>h.title+' (line '+h.line+')\n'+h.why+'\n'+h.steps.join('\n')).join('\n\n')],{type:'text/plain'}))
  a.download='errorlens.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
el('ask').onclick=async()=>{
  const job=version
  busy=true;sync()
  el('answer').textContent='Explaining the first match…'
  try{
    const res=await fetch('/explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:hits[0].id,model:el('model').value})})
    if(!res.ok)throw Error()
    const data=await res.json()
    if(job===version)el('answer').textContent=data.answer
  }catch{if(job===version)el('answer').textContent='Local model unavailable. Check Ollama and retry.'}
  finally{busy=false;sync()}
}
async function models(){
  const status=el('status')
  if(location.origin!=='http://127.0.0.1:4317'){status.textContent='Optional: run node server.js and open the printed local address to use Ollama.';return}
  try{
    const res=await fetch('/models')
    const names=await res.json()
    if(!names.length)throw Error()
    for(const name of names)add(el('model'),'option',name)
    el('model').hidden=false
    status.textContent='Explains the first match only. Verify model advice before acting.'
  }catch{status.textContent='No supported local Ollama model available. Built-in checks still work.'}
  sync()
}
analyze()
models()

