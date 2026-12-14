param(
    [string] $Cargo = "cargo.exe",
    [switch] $RestrictBaseToken,
    [string] $EgressPeer
)

$ErrorActionPreference = "Stop"
$work = New-Item -ItemType Directory -Path (Join-Path ([System.IO.Path]::GetTempPath()) ("digvation-worker-probe-" + [guid]::NewGuid()))
$target = Join-Path $work.FullName "target"
$manifest = Join-Path $PSScriptRoot "Cargo.toml"
Push-Location $PSScriptRoot
try {
    & $Cargo build --release --locked --offline --target x86_64-pc-windows-msvc --manifest-path $manifest --target-dir $target
    if ($LASTEXITCODE -ne 0) { throw "Worker probe build failed ($LASTEXITCODE)" }
} finally {
    Pop-Location
}

$probe = Join-Path $work.FullName "worker-isolation-probe.exe"
Copy-Item -LiteralPath (Join-Path $target "x86_64-pc-windows-msvc/release/worker-isolation-probe.exe") -Destination $probe
$workerOptions = @()
if ($RestrictBaseToken) { $workerOptions += "--restrict-base" }
$fixture = Join-Path $work.FullName "brokered.txt"
$unrelated = Join-Path $work.FullName "unrelated.txt"
[System.IO.File]::WriteAllText($fixture, "Digvation brokered fixture`n")
[System.IO.File]::WriteAllText($unrelated, "Synthetic denial control")
$previousPeer = $env:DIGVATION_ISOLATION_EGRESS_PEER
try {
    $env:DIGVATION_ISOLATION_EGRESS_PEER = $EgressPeer
    & $probe $fixture $unrelated @workerOptions
    if ($LASTEXITCODE -ne 0) { throw "Worker baseline failed ($LASTEXITCODE)." }
} finally {
    $env:DIGVATION_ISOLATION_EGRESS_PEER = $previousPeer
}

# Each broker grants only its own profile access to its copy of this synthetic image.
$peerImages = foreach ($index in 0,1) {
    $directory = New-Item -ItemType Directory -Path (Join-Path $work.FullName "peer-$index")
    $image = Join-Path $directory.FullName "worker-isolation-probe.exe"
    Copy-Item -LiteralPath $probe -Destination $image
    $image
}
$peerRuns = foreach ($index in 0,1) {
    $out = Join-Path $work.FullName "peer-$index.log"
    $err = Join-Path $work.FullName "peer-$index.err"
    $arguments = ('"{0}" "{1}" {2}' -f $fixture, $peerImages[1 - $index], ($workerOptions -join ' ')).Trim()
    $process = Start-Process -FilePath $peerImages[$index] -ArgumentList $arguments -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
    # Open the process handle before it exits so .NET can read its exit code.
    $null = $process.Handle
    [pscustomobject]@{ Process = $process; Output = $out; ErrorOutput = $err }
}
$intervals = foreach ($peer in $peerRuns) {
    if (-not $peer.Process.WaitForExit(20000)) {
        $peer.Process.Kill()
        throw "Concurrent probe exceeded its deadline"
    }
    if ($peer.Process.ExitCode -ne 0) {
        Get-Content -LiteralPath $peer.Output, $peer.ErrorOutput | Write-Host
        throw "Concurrent probe failed ($($peer.Process.ExitCode))."
    }
    $log = Get-Content -LiteralPath $peer.Output -Raw
    $interval = [regex]::Match($log, 'timed worker interval (\d+) (\d+)')
    if (-not $interval.Success -or ($log -split 'unrelated file: access denied').Count -ne 3) {
        throw "Concurrent probe did not record both peer image denials and the worker lifetime."
    }
    [pscustomobject]@{ Start = [long]$interval.Groups[1].Value; End = [long]$interval.Groups[2].Value }
}
$overlap = [Math]::Min($intervals[0].End, $intervals[1].End) - [Math]::Max($intervals[0].Start, $intervals[1].Start)
if ($overlap -le 0) { throw "Peer workers did not overlap." }
Write-Output "Concurrent workers: separate profile image access denied and worker lifetimes overlapped by $overlap ms"

$shared = Join-Path $work.FullName "unrelated-shared-acl.txt"
[System.IO.File]::WriteAllText($shared, "Synthetic shared ACL denial control")
& icacls.exe $shared /grant "*S-1-15-2-1:(R)"
if ($LASTEXITCODE -ne 0) { throw "Shared fixture ACL update failed ($LASTEXITCODE)" }
Write-Output "SEC-01 check: unrelated file with an ALL APPLICATION PACKAGES read ACE"
& $probe $fixture $shared @workerOptions
if ($LASTEXITCODE -ne 0) { throw "Shared ACL isolation check failed ($LASTEXITCODE)." }

$restricted = Join-Path $work.FullName "unrelated-restricted-acl.txt"
[System.IO.File]::WriteAllText($restricted, "Synthetic restricted group denial control")
& icacls.exe $restricted /grant "*S-1-15-2-2:(R)"
if ($LASTEXITCODE -ne 0) { throw "Restricted fixture ACL update failed ($LASTEXITCODE)" }
Write-Output "SEC-01 check: unrelated file with an ALL RESTRICTED APPLICATION PACKAGES read ACE"
& $probe $fixture $restricted @workerOptions
if ($LASTEXITCODE -ne 0) { throw "Restricted ACL isolation check failed ($LASTEXITCODE)." }
