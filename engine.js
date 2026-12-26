'use strict'
const rules = [
  [/electron(?:['"])?(?: is not recognized|: (?:command )?not found)|electron failed to install correctly/i, 'Electron', 'Electron is unavailable', 'The launch script cannot find a usable Electron installation.', 'Check the start script and devDependencies in package.json.', 'Verify that development dependencies were installed in the correct workspace. Check whether install scripts were skipped.', 'For a trusted project, follow the documented local install procedure. Avoid a global Electron install as a first fix.'],
  [/ModuleNotFoundError:|ImportError: No module named/i,'Python','Python cannot import a module','The active interpreter cannot resolve an import.','Check which interpreter your editor uses.','Compare its environment with python -m pip --version and the project requirements.','Check local file names and the documented package name. Import names can differ from distribution names.'],
  [/ERR_MODULE_NOT_FOUND|Cannot find (?:module|package)/i,'Node.js','Module resolution failed','Node could not resolve a package or file.','Check the first missing import in the trace.','For a relative path check spelling, extension and case. For a package check the workspace manifest.','Compare the lockfile with the documented install steps before reinstalling.'],
  [/EADDRINUSE|address already in use/i,'Network','Port already in use','Another listener may already own the requested address.','Check whether the app is already running.','Identify the process listening on the reported port.','Stop your own duplicate instance or choose a different configured port.'],
  [/ERESOLVE|unable to resolve dependency tree/i,'npm','Dependency versions conflict','A requested package version may violate a peer requirement.','Find the required and installed versions in the error.','Compare their supported version ranges.','Select compatible versions in a separate branch and run tests before merging.'],
  [/EACCES|EPERM|PermissionError:|permission denied/i,'Filesystem','Access was denied','The process lacks access or the file is locked.','Check the affected path and file owner.','Close programs that could hold a lock.','Use a writable project directory. Avoid granting blanket administrator access.'],
  [/ENOENT|FileNotFoundError:|no such file or directory/i,'Filesystem','A path could not be found','A required path is missing or relative to another directory.','Check the working directory.','Compare the requested path with the actual file, including capitalization.','Check the project setup guide for generated files.'],
  [/ECONNREFUSED|ConnectionRefusedError/i,'Network','Connection refused','The target service may be stopped or listening elsewhere.','Check the configured host and port.','Verify that the expected service has started.','Check container port mappings if applicable.'],
  [/SyntaxError:/i,'Parser','Syntax error','The interpreter could not parse the source.','Check the indicated line and the preceding one.','Look for missing quotes, commas or closing brackets.','Confirm runtime support for the syntax.'],
  [/TypeError:/i,'Runtime','Unexpected value type','An operation received an incompatible value.','Locate the first stack frame from your code.','Inspect the value and its expected type.','Check missing data and asynchronous return values.'],
  [/fatal: not a git repository/i,'Git','Outside the repository','Git cannot find repository metadata.','Check the current directory.','Open the cloned repository root.'],
  [/TS2322:/i,'TypeScript','Incompatible assignment','The assigned value has a different type from the target.','Compare the actual and expected types.','Check optional values before assigning them.'],
  [/heap out of memory/i,'Runtime','Heap limit reached','The runtime could not allocate more memory.','Check input sizes and unbounded collections.','Profile memory before raising limits.'],
  [/ENOSPC.*file watchers/i,'System','File watcher limit','The operating system ran out of available watchers.','Close redundant development servers.','Exclude generated files from watching.'],
  [/missing script:/i,'npm','Unknown package script','The requested script is missing from this package.','Check your workspace folder.','Review the scripts section of package.json.'],
  [/IndentationError:/i,'Python','Inconsistent indentation','Python could not determine the block structure.','Check the previous block.','Use consistent spaces throughout the file.'],
  [/\bENOTFOUND\b/,"Network","Hostname lookup failed","Hostname lookup failed (ENOTFOUND).","Check the hostname and DNS settings."],
  [/\bETIMEDOUT\b/,"Network","Connection timed out","Connection timed out (ETIMEDOUT).","Check service availability and network access."],
  [/\bECONNRESET\b/,"Network","Connection reset","Connection reset (ECONNRESET).","Check remote service logs and proxy timeouts."],
  [/\bENOSPC\b/,"System","Resource limit reached","Resource limit reached (ENOSPC).","Check disk space, inodes and file watcher limits."],
  [/\bERR_REQUIRE_ESM\b/,"Node","Module format mismatch","Module format mismatch (ERR_REQUIRE_ESM).","Review the package exports and use import where required."],
  [/\bEJSONPARSE\b/,"npm","Invalid JSON","Invalid JSON (EJSONPARSE).","Inspect the indicated file for trailing commas or missing quotes."],
  [/\bEBADENGINE\b/,"npm","Unsupported runtime version","Unsupported runtime version (EBADENGINE).","Compare node --version with package engine requirements."],
  [/\bTS2339\b/,"TypeScript","Unknown property","Unknown property (TS2339).","Check spelling and narrow the object type before access."],
  [/\bTS2345\b/,"TypeScript","Argument type mismatch","Argument type mismatch (TS2345).","Compare the argument with the function signature."],
  [/\bTS2307\b/,"TypeScript","Module resolution failed","Module resolution failed (TS2307).","Check import casing, installed types and tsconfig paths."],
  [/\bTS2304\b/,"TypeScript","Unresolved name","Unresolved name (TS2304).","Check scope, imports and ambient declarations."],
  [/\bTS7006\b/,"TypeScript","Implicit any parameter","Implicit any parameter (TS7006).","Declare the parameter type or supply a typed callback context."]
]
function diagnose(input) {
  const lines = input.slice(0,24000).replace(/\x1b\[[0-9;]*m/g,'').split(/\r?\n/)
  const results = []
  for (const [id,[pattern,area,title,why,...steps]] of rules.entries()) {
    const index = lines.findIndex(line => pattern.test(line))
    if(index >= 0) results.push({id,area,title,why,steps,line:index+1})
  }
  return results.sort((a,b)=>a.line-b.line)
}
if(typeof module !== 'undefined') module.exports={diagnose,rules}

