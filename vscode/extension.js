'use strict'
const vscode = require('vscode')
const {diagnose} = require('./engine')
exports.activate = context => {
  const out = vscode.window.createOutputChannel('ErrorLens AI')
  context.subscriptions.push(out, vscode.commands.registerCommand('gitcraft.analyze', () => {
    const editor = vscode.window.activeTextEditor
    if (!editor || editor.selection.isEmpty) return vscode.window.showInformationMessage('Select log text first.')
    const {document, selection} = editor
    if (document.offsetAt(selection.end)-document.offsetAt(selection.start)>24000)
      return vscode.window.showWarningMessage('Select at most 24,000 characters.')
    const hits = diagnose(document.getText(selection))
    out.clear()
    if (!hits.length) out.appendLine('No known pattern matched.')
    for (const h of hits) out.appendLine('Line '+(selection.start.line+h.line)+' — '+h.title+'\n'+h.why+'\n'+h.steps.join('\n')+'\n')
    out.show(true)
  }))
}
