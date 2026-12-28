$ErrorActionPreference='Stop'
$method=[Reflection.Assembly]::Load([IO.File]::ReadAllBytes((Resolve-Path 'dist/checked/ErrorLens-Windows.exe'))).GetType('Lens').GetMethod('Analyze',[Reflection.BindingFlags]'NonPublic,Static')
function Test-Diagnosis([string]$log,[string]$expected){
 $report=$method.Invoke($null,[object[]]@($log,0))
 if ($report -notmatch $expected){throw "Mismatch $expected"}
}
Test-Diagnosis "page size=30 total=90`nrequest offset=0 rows=30`nrequest offset=33 rows=27" 'Skipped 3 rows.*30'
Test-Diagnosis "page size=30 total=90`nrequest offset=0 rows=30`nrequest offset=30 rows=30" '^$'
Test-Diagnosis "lock owner=X`nX awaiting Y`nY awaiting same lock" 'LOCK CYCLE'
Test-Diagnosis "lock owner=X`nX awaiting Y`nZ awaiting same lock" '^$'
Test-Diagnosis "test expected ENOENT PASS`nENOENT" 'LINE 2'
Test-Diagnosis "timestamp_unit=seconds`nexpires=600`nnow_ms=512000`nexpires < now_ms" '88000 ms'
Test-Diagnosis "config flag=`"false`"`nBoolean(config.other)" '^$'
Test-Diagnosis "lock owner=X`n--- TRACE B ---`nX awaiting Y`nY awaiting same lock" '^$'
Test-Diagnosis "sum INR=14.29`namount_paise=14.29`ninteger rejected" '1429 paise'

# This fixture must fail in Node. Only a correct diagnosis is a passing test.
$trace = (node -e "console.log(unknownVariable)" 2>&1) -join "`n"
if ($LASTEXITCODE -ne 1 -or $trace -notmatch 'ReferenceError: unknownVariable is not defined') {
 throw 'Unexpected result from the Node reference error fixture'
}
Test-Diagnosis $trace "UNDEFINED IDENTIFIER"
'10 context checks passed'
# GitHub Actions propagates the last native exit code unless we return our own.
exit 0
