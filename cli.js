#!/usr/bin/env node
'use strict'
const {spawn} = require('node:child_process')
const {diagnose} = require('./engine')
const args = process.argv.slice(2)
const json = args[0] === '--json'
if (json) args.shift()
const hits = new Map()
let skipped = 0
function scan(stream, source) {
  let line = 0, buf = '', overflow = false
  function finish() {
    line++
    if (overflow) skipped++
    for (const finding of diagnose(buf)) {
      if (!hits.has(finding.id)) hits.set(finding.id, {...finding, source, line})
    }
    buf = ''
    overflow = false
  }
  stream.setEncoding('utf8')
  stream.on('data', data => {
    const parts = data.split('\n')
    for (let i=0; i<parts.length; i++) {
      if (i) finish()
      const space = 24000 - buf.length
      if (parts[i].length > space) overflow = true
      buf += parts[i].slice(0,space)
    }
  })
  stream.on('end', () => { if (buf) finish() })
}
function report(code) {
  const findings = [...hits.values()]
  process.exitCode = code
  if (json) return console.log(JSON.stringify({code, truncatedLines:skipped, findings}))
  if (skipped) console.log('Long lines truncated:',skipped)
  if (!findings.length) console.log('No known pattern matched. Inspect the original output.')
  for (const f of findings) console.log(f.source+' line '+f.line+' — '+f.title+'\n  '+f.steps.join('\n  '))
}
if (!json && args.length === 1 && args[0] === 'repair-bom') {
  require('./repair').repair().catch(()=>{ console.error('Repair stopped. Check the BOM, valid JSON, file permissions, and existing backup.'); process.exitCode=1 })
} else if (args.length === 1 && args[0] === 'scan') {
  scan(process.stdin,'stdin')
  process.stdin.on('end',()=>report(0))
} else if (args[0] === 'run' && args[1] === '--' && args[2]) {
  let command = args[2]
  const params = args.slice(3)
  if (process.platform === 'win32' && /^npm(?:[.]cmd)?$/i.test(command)) {
    const path = require('node:path')
    const npm = path.join(path.dirname(process.execPath),'node_modules','npm','bin','npm-cli.js')
    if (!require('node:fs').existsSync(npm)) {
      console.error('Bundled npm not found. Pipe your command output to errorlens scan instead.')
      process.exit(127)
    }
    command = process.execPath
    params.unshift(npm)
  }
  const child = spawn(command, params, {shell:false,stdio:[json ? 'ignore' : 'inherit','pipe','pipe']})
  for (const name of ['stdout','stderr']) {
    scan(child[name],name)
    if (!json) child[name].pipe(process[name],{end:false})
    else child[name].resume()
  }
  let failed = false
  child.on('error',()=>{failed=true; console.error('Cannot launch executable. Check its path and permissions.')})
  child.on('close',code=>report(failed ? 127 : (code ?? 1)))
} else {
  console.error('Usage: node cli.js [--json] scan | run -- executable [args...]')
  process.exitCode = 2
}
