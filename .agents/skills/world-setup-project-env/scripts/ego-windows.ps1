# Windows PowerShell 5.1+. Bun supplies a temporary file only for an explicit install.
param([string] $Installer)
$ErrorActionPreference = 'Stop'

function Find-EgoBrowser {
    $roots = @($env:LOCALAPPDATA, $env:ProgramW6432, $env:ProgramFiles, [Environment]::GetFolderPath('ProgramFilesX86'))
    foreach ($root in $roots) {
        if (!$root) { continue }
        $browser = [IO.Path]::Combine($root, 'Citro Labs\ego lite\Application\ego.exe')
        if (Test-Path -LiteralPath $browser -PathType Leaf) { return $browser }
    }
    # The updater records ...\Application\<version>\Installer\setup.exe.
    $state = 'Citro Labs\Update\ClientState\{712B23BF-E734-4038-BE42-D5736B6D9570}'
    foreach ($prefix in 'HKCU:\Software', 'HKLM:\Software\WOW6432Node', 'HKLM:\Software') {
        $key = "$prefix\$state"
        if (!(Test-Path -LiteralPath $key)) { continue }
        $setup = (Get-ItemProperty -LiteralPath $key).UninstallString
        if ($setup) {
            $folder = [IO.FileInfo]::new($setup.Trim('"')).Directory.Parent.Parent
            $browser = [IO.Path]::Combine($folder.FullName, 'ego.exe')
            if (Test-Path -LiteralPath $browser -PathType Leaf) { return $browser }
        }
    }
}

function Assert-EgoPublisher([string] $File) {
    $signature = Get-AuthenticodeSignature -LiteralPath $File
    if ($signature.Status -ne 'Valid' -or
        $signature.SignerCertificate.Subject -notmatch '(?:^|,\s*)O="?CITRO LABS PTE\. LIMITED"?(?:,|$)') {
        throw 'Cannot verify the Citro Labs Authenticode signature.'
    }
}

function Assert-EgoSession {
    if ([Environment]::OSVersion.Platform -ne 'Win32NT') { throw 'Requires Windows.' }
    $user = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($user)
    if ($user.IsSystem -or $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Run ego-browser from a normal, non-elevated terminal.'
    }
}

function Invoke-EgoSetup([string] $Installer) {
    Assert-EgoSession
    if (Find-EgoBrowser) { 'installed'; return }
    if (!$Installer) { 'missing'; return }

    Assert-EgoPublisher $Installer
    # Wait for the installer, not a browser or updater it may leave running.
    $process = Start-Process -FilePath $Installer -ArgumentList '--silent=allow-uac' -PassThru
    try {
        $process.WaitForExit()
        if ($process.ExitCode -ne 0) { throw "ego lite installer exited with $($process.ExitCode)." }
    } finally {
        $process.Dispose()
    }
    $browser = Find-EgoBrowser
    if (!$browser) { throw 'The installer finished but ego lite was not found.' }
    Assert-EgoPublisher $browser
    Start-Process -FilePath $browser
    'installed'
}

if ($MyInvocation.InvocationName -eq '.') { return }
try {
    Invoke-EgoSetup $Installer
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
