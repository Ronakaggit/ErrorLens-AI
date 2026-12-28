$ErrorActionPreference='Stop'
$method=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path 'dist/checked/ErrorLens-Windows.exe'))).GetType('Lens').GetMethod('Analyze',[Reflection.BindingFlags]'NonPublic,Static')
$cases=@(
 @('python','print(2/0)','ZeroDivisionError'),
 @('python','import missing_sample_4618','import|module'),
 @('python','int("xyz")','ValueError'),
 @('python','print([1][10])','IndexError'),
 @('python','print({}["missing"])','KeyError'),
 @('python','print(no_such_variable)','NameError'),
 @('python','open("does-not-exist-981.txt")','path'),
 @('python','print(None.foo)','AttributeError'),
 @('python','print(1+"a")','type'),
 @('python','assert False','AssertionError'),
 @('node','require("missing_963")','module'),
 @('node','console.log(badName)','identifier'),
 @('node','undefined.foo','type'),
 @('node','JSON.parse("???")','syntax'),
 @('node','new URL("bad")','URL'),
 @('node','new Array(-1)','range'),
 @('node','const x = ;','syntax'),
 @('node','require("fs").readFileSync("no-such-976")','path'),
 @('node','console.log("Build OK")','^$'),
 @('node','console.log("Expected TypeError: handled successfully")','^$'),
 @('node','console.log("No SyntaxError: validation complete")','^$'),
 @('node','console.log("0 failures")','^$')
)
$failed=0
foreach($case in $cases){
 $cmd,$src,$want=$case
 $ErrorActionPreference='Continue'
 $log=(& $cmd $(if($cmd -eq 'node'){'-e'}else{'-c'}) $src 2>&1) -join "`n"
 $ErrorActionPreference='Stop'
 $r=$method.Invoke($null,[object[]]@($log,0))
 if($want -eq '^$' -and $r -match '^Passing test messages excluded: [0-9]+\s*$'){$r=''}
 $j=($log|node cli.js --json scan|ConvertFrom-Json).findings
 $cli=($j|ForEach-Object {$_.title+' '+$_.why}) -join ' '
 if($r -notmatch $want -or $cli -notmatch $want){$failed++;Write-Output "$src desktop=$($r -match $want) cli=$($cli -match $want) / $($j.title)"}
}


if($failed){throw 'Runtime test mismatch'}
'22 inputs passed in both engines'
