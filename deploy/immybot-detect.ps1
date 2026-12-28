<#
.SYNOPSIS
    ImmyBot Detection Script - Aspendora Remote

.DESCRIPTION
    Returns the installed Aspendora Remote version, or $null if it is not installed.
    Other RustDesk installs are ignored on purpose.

.NOTES
    This runs in System context on the target (NOT a metascript).
#>

$rdExe = Join-Path $env:ProgramFiles "Aspendora Remote\Aspendora Remote.exe"
if (-not (Test-Path $rdExe)) { return $null }

# ProductVersion looks like 1.5.5+65; ImmyBot compares the part before the +
return ((Get-Item $rdExe).VersionInfo.ProductVersion -split '\+')[0]
