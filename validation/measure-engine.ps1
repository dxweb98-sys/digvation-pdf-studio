param([Parameter(Mandatory)][string] $Executable)

$ErrorActionPreference = 'Stop'
$artifact = (Resolve-Path -LiteralPath $Executable).Path
$logs = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("digvation-engine-measure-" + [guid]::NewGuid()))
$metrics = Join-Path $logs.FullName 'metrics.txt'
$errors = Join-Path $logs.FullName 'errors.txt'
$benchmark = Start-Process -FilePath $artifact -WindowStyle Hidden -PassThru -RedirectStandardOutput $metrics -RedirectStandardError $errors
$null = $benchmark.Handle
$samples = 0
$privateBytes = 0
$peakWorkingSet = 0
$deadline = [DateTime]::UtcNow.AddSeconds(90)
while (-not $benchmark.HasExited) {
    if ([DateTime]::UtcNow -gt $deadline) {
        $benchmark.Kill()
        throw 'Engine benchmark exceeded its wall deadline.'
    }
    $benchmark.Refresh()
    try {
        $privateBytes = [Math]::Max($privateBytes, $benchmark.PrivateMemorySize64)
        $peakWorkingSet = [Math]::Max($peakWorkingSet, $benchmark.PeakWorkingSet64)
        $samples++
    } catch {
        if (-not $benchmark.HasExited) { throw }
    }
    Start-Sleep -Milliseconds 25
}
Get-Content -LiteralPath $metrics
if ($benchmark.ExitCode -ne 0) {
    Get-Content -LiteralPath $errors
    throw "Engine benchmark failed ($($benchmark.ExitCode))."
}
Write-Output "memory_samples=$samples sampled_peak_private_bytes=$privateBytes peak_working_set_bytes=$peakWorkingSet"
