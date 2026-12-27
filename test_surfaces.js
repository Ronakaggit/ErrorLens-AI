const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const element=()=>({children:[],value:'',append(x){this.children.push(x)},replaceChildren(){this.children=[]},click(){},focus(){}})
const ids={},document={createElement:element,getElementById:id=>ids[id]??=element(),body:{classList:{toggle:()=>true}}}
let saved
const context={document,location:{origin:'null'},Blob,URL:{createObjectURL:b=>saved=b},setTimeout(){}}
vm.runInNewContext(fs.readFileSync('engine.js','utf8')+'\n'+fs.readFileSync('app.js','utf8'),context)
assert.equal(ids.examples.children.length,4)
for(const b of ids.examples.children){b.onclick();assert(!ids.save.disabled);assert(ids.result.children.length)}
ids.log.value='PRIVATE TypeError: bad';ids.run.onclick();ids.save.onclick()
ids.clear.onclick();assert.equal(ids.log.value,'');assert(ids.save.disabled)
ids.theme.onclick();assert.equal(ids.theme.textContent,'Dark mode')
saved.text().then(t=>{assert(!t.includes('PRIVATE'));assert(t.includes('Unexpected value type'));console.log('Web mock DOM OK')})
let action,out=[]
const api={commands:{registerCommand:(_,f)=>{action=f}},window:{createOutputChannel:()=>({clear(){out=[]},appendLine:s=>out.push(s),show(){}}),activeTextEditor:{selection:{start:{line:5},end:{line:6}},document:{offsetAt:x=>x.line,getText:()=>'PRIVATE RangeError: bad'}}}}
const ext={}
vm.runInNewContext(fs.readFileSync('vscode/extension.js','utf8'),{exports:ext,require:n=>n==='vscode'?api:require('./engine')})
ext.activate({subscriptions:[]});action();assert.match(out[0],/Line 6 .*Range error/);assert(!out.join('').includes('PRIVATE'));console.log('Extension mock API OK')
