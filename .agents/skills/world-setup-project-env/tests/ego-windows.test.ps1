# Standalone unit test. No network, browser, installer, administrator or Pester required.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../scripts/ego-windows.ps1')

function Assert-Condition([bool] $Condition, [string] $Message) {
    if (!$Condition) { throw $Message }
}

function Assert-Failure([scriptblock] $Action, [string] $Reason) {
    try { & $Action } catch {
        if ($_.Exception.Message.Contains($Reason)) { return }
        throw
    }
    throw "Expected failure: $Reason"
}

# Exercise the actual discovery logic without reading the machine's registry or apps.
& {
    $root = [IO.Path]::Combine([IO.Path]::GetTempPath(), 'Test User')
    $application = [IO.Path]::Combine($root, 'Custom Location', 'Application')
    $key = 'HKCU:\Software\Citro Labs\Update\ClientState\{712B23BF-E734-4038-BE42-D5736B6D9570}'
    function Test-Path([string] $LiteralPath, [string] $PathType) {
        return ($LiteralPath -eq $key -or ($PathType -eq 'Leaf' -and $LiteralPath -eq $expected))
    }
    function Get-ItemProperty([string] $LiteralPath) {
        $setup = [IO.Path]::Combine($application, '1.2.3.4', 'Installer', 'setup.exe')
        return @{ UninstallString = '"' + $setup + '"' }
    }
    $oldRoot = $env:LOCALAPPDATA
    try {
        $env:LOCALAPPDATA = $root
        $expected = [IO.Path]::Combine($root, 'Citro Labs\ego lite\Application\ego.exe')
        Assert-Condition ((Find-EgoBrowser) -eq $expected) 'Missed per-user installation.'
        $expected = [IO.Path]::Combine($application, 'ego.exe')
        Assert-Condition ((Find-EgoBrowser) -eq $expected) 'Missed installation recorded by updater.'
        $expected = ''
        Assert-Condition (!(Find-EgoBrowser)) 'Stale updater record treated as installed.'
    } finally {
        $env:LOCALAPPDATA = $oldRoot
    }
}

# Test using a stub for each OS operation. Dot-sourcing the helper does not run it.
function Assert-EgoSession {
    if ($script:Elevated) { throw 'elevated' }
}
function Find-EgoBrowser {
    if ($script:Installed) { return 'C:\Program Files\Citro Labs\ego lite\Application\ego.exe' }
}
function Get-AuthenticodeSignature([string] $LiteralPath) {
    $script:Checks += $LiteralPath
    return [pscustomobject]@{
        Status = $script:Status
        SignerCertificate = [pscustomobject]@{ Subject = $script:Subject }
    }
}
function Start-Process([string] $FilePath, [string] $ArgumentList, [switch] $PassThru) {
    $script:Launches += $FilePath
    if (!$PassThru) { return }
    Assert-Condition ($ArgumentList -eq '--silent=allow-uac') 'Installer must allow the UAC prompt.'
    $script:Installed = $script:InstallSucceeds
    $process = [pscustomobject]@{ ExitCode = $script:InstallerExitCode }
    $process | Add-Member -MemberType ScriptMethod -Name WaitForExit -Value { }
    $process | Add-Member -MemberType ScriptMethod -Name Dispose -Value { }
    return $process
}

$exe = 'C:\Temporary Files\egoliteSetup.exe'
$Installed = $false
$Launches = @()
$Checks = @()
$Elevated = $true
Assert-Failure { Invoke-EgoSetup $exe } 'elevated'
$Elevated = $false
Assert-Condition ((Invoke-EgoSetup '') -eq 'missing') 'Incorrect check result.'
Assert-Condition (!$Launches.Count -and !$Checks.Count) 'Check must not install.'

$Subject = 'CN=CITRO LABS PTE. LIMITED, O=Unexpected organization, C=SG'
$Status = 'Valid'
Assert-Failure { Invoke-EgoSetup $exe } 'signature'
$Subject = 'CN=Vendor, O=CITRO LABS PTE. LIMITED, C=SG'
$Status = 'NotTrusted'
Assert-Failure { Invoke-EgoSetup $exe } 'signature'
Assert-Condition (!$Launches.Count) 'Unexpected launch after invalid signature.'

$Status = 'Valid'
$InstallSucceeds = $false
$InstallerExitCode = 75003
Assert-Failure { Invoke-EgoSetup $exe } '75003'
$InstallerExitCode = 0
Assert-Failure { Invoke-EgoSetup $exe } 'not found'
Assert-Condition ($Launches.Count -eq 2) 'An unsuccessful installer must not launch a browser.'

$InstallSucceeds = $true
$Launches = @()
$Checks = @()
Assert-Condition ((Invoke-EgoSetup $exe) -eq 'installed') 'Installation failed.'
Assert-Condition ($Launches.Count -eq 2 -and $Launches[0] -eq $exe) 'Unexpected launch order.'
Assert-Condition ($Checks.Count -eq 2 -and $Checks[1] -eq $Launches[1]) 'Missing publisher check.'
Assert-Condition ((Invoke-EgoSetup $exe) -eq 'installed') 'Repeat failed.'
Assert-Condition ($Launches.Count -eq 2) 'Repeat must not reinstall.'
'OK Windows installer logic'
