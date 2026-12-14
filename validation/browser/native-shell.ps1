param(
    [Parameter(Mandatory = $true)][string]$Executable,
    [Parameter(Mandatory = $true)][string]$Playwright,
    [Parameter(Mandatory = $true)][string]$Chromium,
    [Parameter(Mandatory = $true)][string]$Output,
    [string]$Runner = 'production-shell.mjs',
    [string]$Approved
)

$ErrorActionPreference = 'Stop'
$binary = (Resolve-Path -LiteralPath $Executable).Path
$socket = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$socket.Start()
$port = ([Net.IPEndPoint]$socket.LocalEndpoint).Port
$socket.Stop()
$endpoint = "http://127.0.0.1:$port"
$previousArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
$previousProfile = $env:WEBVIEW2_USER_DATA_FOLDER
$previousEndpoint = $env:DIGVATION_NATIVE_CDP
$studio = $null
try {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$port --remote-debugging-address=127.0.0.1"
    $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path ([IO.Path]::GetTempPath()) ('digvation-webview-qa-' + [guid]::NewGuid().ToString('N'))
    $env:DIGVATION_NATIVE_CDP = $endpoint
    $studio = Start-Process -FilePath $binary -WindowStyle Hidden -PassThru
    $null = $studio.Handle
    $ready = $false
    for ($attempt = 0; $attempt -lt 60 -and -not $ready; $attempt++) {
        if ($studio.HasExited) { throw "Studio exited with code $($studio.ExitCode)" }
        try {
            $pages = Invoke-RestMethod -Uri "$endpoint/json/list" -TimeoutSec 1
            $ready = [bool]($pages | Where-Object { $_.type -eq 'page' -and $_.url -match '^https?://tauri\.localhost' })
        } catch {
            Start-Sleep -Milliseconds 250
        }
        if (-not $ready) { Start-Sleep -Milliseconds 250 }
    }
    if (-not $ready) { throw 'The native WebView2 page did not become available.' }
    $runnerArguments = @($Playwright, $Chromium, $Output)
    if ($Approved) { $runnerArguments += $Approved }
    & node (Join-Path $PSScriptRoot $Runner) @runnerArguments
    if ($LASTEXITCODE) { throw "Native visual regression failed with exit code $LASTEXITCODE" }
    Get-FileHash -LiteralPath $binary -Algorithm SHA256 | Select-Object -ExpandProperty Hash
} finally {
    if ($studio -and -not $studio.HasExited) {
        $null = $studio.CloseMainWindow()
        if (-not $studio.WaitForExit(3000)) { $studio.Kill() }
    }
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $previousArgs
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
    $env:DIGVATION_NATIVE_CDP = $previousEndpoint
}
