'use strict'
const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline/promises')

function inspect() {
  const file = path.join(process.cwd(),'package.json')
  const stat = fs.lstatSync(file)
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 1048576) throw Error('Expected a regular, unlinked package.json up to 1 MiB.')
  const bytes = fs.readFileSync(file)
  const source = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
  const clean = source.replace(/^\uFEFF/,'')
  const parsed = JSON.parse(clean)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error('Expected an object.')
  if (source === clean) throw Error('No UTF-8 BOM to remove.')
  return {file,bytes,mode:stat.mode & 0o777}
}
async function confirm() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error('Interactive terminal required.')
  const ask = readline.createInterface({input:process.stdin,output:process.stdout})
  try {
    console.log('Remove only the UTF-8 BOM from package.json in the current folder. Backup: package.json.errorlens.bak')
    return (await ask.question('Type REPAIR to confirm: ')) === 'REPAIR'
  } finally { ask.close() }
}
async function repair(approve=confirm) {
  const {file,bytes,mode} = inspect()
  if (!await approve()) return
  if (!inspect().bytes.equals(bytes)) throw Error('File changed. Stopping.')
  fs.writeFileSync(file+'.errorlens.bak',bytes,{flag:'wx',mode:0o600})
  const tmp = file+'.errorlens.tmp'
  fs.writeFileSync(tmp,bytes.subarray(3),{flag:'wx',mode})
  if (!inspect().bytes.equals(bytes)) throw Error('File changed. Inspect the backup and temporary file.')
  fs.renameSync(tmp,file)
  console.log('BOM removed. Keep the backup private.')
}
module.exports = {repair,inspect}
