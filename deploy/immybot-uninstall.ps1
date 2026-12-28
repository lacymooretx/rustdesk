# Aspendora Remote - ImmyBot Uninstall Script
# Only touches Aspendora Remote, never another RustDesk install.

$ErrorActionPreference = "Stop"
$AppName = "Aspendora Remote"
$rdExe   = Join-Path $env:ProgramFiles "$AppName\$AppName.exe"

if (Test-Path $rdExe) {
    Write-Host "Uninstalling $AppName"
    Start-Process -FilePath $rdExe -ArgumentList "--uninstall" -Wait
    for ($i = 1; $i -le 12 -and (Test-Path $rdExe); $i++) { Start-Sleep -Seconds 5 }
    if (Test-Path $rdExe) { throw "$AppName is still present after uninstall" }
}

# Device ID, keys and settings
@(
    (Join-Path $env:APPDATA $AppName),
    (Join-Path $env:SystemRoot "ServiceProfiles\LocalService\AppData\Roaming\$AppName")
) | Where-Object { Test-Path $_ } | ForEach-Object {
    Remove-Item $_ -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Removed $_"
}

Write-Host "$AppName uninstalled"
