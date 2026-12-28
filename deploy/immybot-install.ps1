<#
.SYNOPSIS
    ImmyBot System Script - Aspendora Remote Client Install

.DESCRIPTION
    Runs on the target computer as SYSTEM. Downloads the newest Aspendora-signed
    client, installs it silently (server settings are built in), and calls the
    console API to auto-assign the device to a group matching the ImmyBot tenant.

.NOTES
    ImmyBot Setup:
    1. Library > Software > Create
    2. Software Type: Custom
    3. Install Script: This file (System context)
    4. Detection Script: immybot-detect.ps1
    5. Uninstall Script: immybot-uninstall.ps1
    6. Add a parameter: $TenantName (Text, Auto checked)
    7. Create deployment with Desired State: Installed
#>

#region Configuration

$GitHubRepo       = "lacymooretx/rustdesk"
$AppName          = "Aspendora Remote"
$SignerPattern    = "^CN=`"?Aspendora Technologies"
$ConsoleApiBase   = "https://rd.aspendora.com/api"
$ConsoleApiToken  = ""  # Set to your arc_... API token from the Aspendora Remote console

#endregion

#region Helper Functions

function Write-Log {
    param(
        [Parameter(Mandatory)]
        [string]$Message,
        [ValidateSet('Info', 'Warning', 'Error', 'Success')]
        [string]$Level = 'Info'
    )
    $ts = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $prefix = switch ($Level) {
        'Info'    { '[INFO]' }
        'Warning' { '[WARN]' }
        'Error'   { '[ERROR]' }
        'Success' { '[OK]' }
    }
    Write-Host "$ts $prefix $Message"
}

#endregion

$ErrorActionPreference = "Stop"

Write-Log "=== $AppName Install ==="
Write-Log "Running as: $([System.Security.Principal.WindowsIdentity]::GetCurrent().Name)"
if ($TenantName) { Write-Log "Tenant:    $TenantName" }

# ============================================================
# Step 0: Resolve latest installer URL from GitHub Release
# ============================================================
Write-Log "Step 0: Resolving newest release from GitHub ($GitHubRepo)..."
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# A release is complete once its signed update metadata is attached.
$releases = Invoke-RestMethod -Uri "https://api.github.com/repos/$GitHubRepo/releases?per_page=100" `
    -Headers @{ "User-Agent" = "ImmyBot" } -ErrorAction Stop
$release = $releases |
    Where-Object { -not $_.draft -and $_.tag_name -match '^v\d+\.\d+\.\d+$' -and $_.assets.name -contains 'rustdesk-update.json' } |
    Sort-Object { [version]$_.tag_name.Substring(1) } -Descending |
    Select-Object -First 1
if (-not $release) { throw "No complete vX.Y.Z release found in $GitHubRepo" }
$targetVersion = $release.tag_name.Substring(1)

$asset = $release.assets | Where-Object { $_.name -eq "rustdesk-$targetVersion-x86_64.exe" } | Select-Object -First 1
if (-not $asset) { throw "Release $($release.tag_name) has no x86_64 installer" }

$InstallerUrl = $asset.browser_download_url
Write-Log "Resolved: $($asset.name) ($([math]::Round($asset.size / 1MB, 2)) MB)"

# ============================================================
# Step 1: Paths (the installer stops the service and processes itself)
# ============================================================
$installDir = Join-Path $env:ProgramFiles $AppName
$rdExe      = Join-Path $installDir "$AppName.exe"

# ============================================================
# Step 2: Download installer
# ============================================================
$guid = [guid]::NewGuid().ToString().Substring(0, 8)
$installerPath = Join-Path $env:TEMP "rustdesk-aspendora-$guid.exe"

Write-Log "Step 2: Downloading $InstallerUrl..."

$wc = New-Object System.Net.WebClient
$wc.DownloadFile($InstallerUrl, $installerPath)

$fileSize = (Get-Item $installerPath).Length
Write-Log "Downloaded: $([math]::Round($fileSize / 1MB, 2)) MB"

# ============================================================
# Step 3: Verify signature
# ============================================================
Write-Log "Step 3: Checking Authenticode signature..."
$sig = Get-AuthenticodeSignature -FilePath $installerPath
Write-Log "Signature: $($sig.Status) - $($sig.SignerCertificate.Subject)"
if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch $SignerPattern) {
    Remove-Item $installerPath -Force -ErrorAction SilentlyContinue
    throw "Installer is not validly signed by Aspendora Technologies; not installing"
}

# ============================================================
# Step 4: Silent install (fire-and-forget, poll for binary)
# ============================================================
Write-Log "Step 4: Running silent install..."

Start-Process -FilePath $installerPath -ArgumentList "--silent-install" -WindowStyle Hidden
Write-Log "Installer launched"

# Poll until the target version is in place (an upgrade starts with the old one there)
$installedVersion = $null
for ($i = 1; $i -le 36; $i++) {  # up to 3 minutes
    Start-Sleep -Seconds 5
    if (Test-Path $rdExe) {
        $installedVersion = ((Get-Item $rdExe).VersionInfo.ProductVersion -split '\+')[0]
        if ($installedVersion -eq $targetVersion) { break }
    }
}
if ($installedVersion -ne $targetVersion) {
    throw "Expected $AppName $targetVersion after 180s, found '$installedVersion'"
}
Write-Log "Installed: v$installedVersion"

# ============================================================
# Step 5: Server settings
# ============================================================
# Nothing to write: the server, key and console address are built into the client.

# ============================================================
# Step 6: Start service
# ============================================================
Write-Log "Step 6: Waiting for the $AppName service..."
$svc = $null
for ($i = 1; $i -le 12; $i++) {
    $svc = Get-Service -Name $AppName -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -eq 'Running') { break }
    if ($svc -and $i -eq 6) { Start-Service -Name $AppName -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 5
}
if (-not $svc -or $svc.Status -ne 'Running') { throw "$AppName service is not running" }
Write-Log "Service status: $($svc.Status)"

# ============================================================
# Step 7: Read device ID
# ============================================================
Write-Log "Step 7: Reading the device ID..."

$rustdeskId = $null
for ($i = 1; $i -le 6; $i++) {
    # Piping makes PowerShell wait for this GUI-subsystem executable
    $out = (& $rdExe --get-id | Out-String).Trim()
    if ($out -match '^\d{6,}$') { $rustdeskId = $out; break }
    Start-Sleep -Seconds 5
}

if ($rustdeskId) {
    Write-Log "Device ID: $rustdeskId" -Level Success
} else {
    Write-Log "Could not read device ID" -Level Warning
}

# ============================================================
# Step 8: Auto-assign to device group by tenant name
# ============================================================
if ($rustdeskId -and $TenantName -and $ConsoleApiToken) {
    Write-Log "Step 8: Assigning device $rustdeskId to group '$TenantName'..."
    try {
        $headers = @{
            "Authorization" = "Bearer $ConsoleApiToken"
            "Content-Type"  = "application/json"
        }
        $body = @{ group_name = $TenantName; device_id = $rustdeskId } | ConvertTo-Json
        $response = Invoke-RestMethod `
            -Uri "$ConsoleApiBase/device-groups/auto-assign" `
            -Method POST `
            -Headers $headers `
            -Body $body `
            -ErrorAction Stop
        Write-Log "Device group: $($response.status) -> '$($response.group_name)' (created: $($response.group_created))" -Level Success
    } catch {
        Write-Log "Device group API call failed: $_ (install still succeeded)" -Level Warning
    }
} else {
    if (-not $ConsoleApiToken) { Write-Log "No API token configured - skipping group assignment" -Level Warning }
    if (-not $TenantName) { Write-Log "No TenantName - skipping group assignment" -Level Warning }
    if (-not $rustdeskId) { Write-Log "No device ID - skipping group assignment" -Level Warning }
}

# ============================================================
# Step 9: Cleanup
# ============================================================
Remove-Item $installerPath -Force -ErrorAction SilentlyContinue

Write-Log "=== $AppName install complete (v$installedVersion) ==="
