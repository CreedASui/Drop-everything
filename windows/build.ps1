[CmdletBinding()]
param(
    [string]$GameHtml,
    [string]$Dependencies = (Join-Path $PSScriptRoot '..\node_modules'),
    [string]$Cache = (Join-Path $PSScriptRoot '.build\packages'),
    [string]$OutDir = (Join-Path $PSScriptRoot '.build\Drop Everything'),
    [switch]$Check
)
$ErrorActionPreference = 'Stop'
if ($GameHtml) { $GameHtml = (Resolve-Path -LiteralPath $GameHtml).Path }
$Cache = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Cache)
$OutDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutDir)
$objects = Join-Path $PSScriptRoot '.build\obj'
foreach ($dir in @($Cache,$OutDir,$objects,(Join-Path $OutDir 'licenses'))) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Get-BridgeSdk([string]$Package, [string]$Version, [string]$Hash) {
    $name = $Package.ToLowerInvariant()
    $folder = Join-Path $Cache "$Package.$Version"
    $archive = "$folder.nupkg"
    if (!(Test-Path -LiteralPath $archive)) {
        Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/$name/$Version/$name.$Version.nupkg" -OutFile $archive
    }
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $Hash) {
        throw "Unexpected package checksum for $Package $Version"
    }
    if (!(Test-Path -LiteralPath $folder)) {
        [IO.Compression.ZipFile]::ExtractToDirectory($archive,$folder)
    }
    foreach ($item in @('LICENSE.txt','NOTICE.txt')) {
        Copy-Item -LiteralPath (Join-Path $folder $item) -Destination (Join-Path $OutDir "licenses\$Package-$item") -Force
    }
    return $folder
}
$web = Get-BridgeSdk 'Microsoft.Web.WebView2' '1.0.4402.50' 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$pad = Get-BridgeSdk 'Microsoft.GameInput' '4.1.327' '356BCE505E679284497F78B72C675AE69B766562651FC6B35E05DCC454ECCC95'
$finder = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft Visual Studio\Installer\vswhere.exe'
$vs = & $finder -latest -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (!$vs) { throw 'Visual Studio with Desktop development with C++ is required.' }
Import-Module "$vs\Common7\Tools\Microsoft.VisualStudio.DevShell.dll"
Enter-VsDevShell -VsInstallPath $vs -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64 -no_logo'

$exe = Join-Path $OutDir 'DropEverything.exe'
$flags = @('/nologo','/std:c++20','/MT','/O2','/W4','/WX','/permissive-','/EHsc','/utf-8','/DUNICODE','/D_UNICODE',
           '/D_WIN32_WINNT=0x0A00',"/I$web\build\native\include","/I$pad\native\include")
$libs = @("$web\build\native\x64\WebView2LoaderStatic.lib",'setupapi.lib','hid.lib','xinput.lib','windowsapp.lib',
          'user32.lib','gdi32.lib','ole32.lib','oleaut32.lib','shell32.lib','shlwapi.lib','version.lib','advapi32.lib','uuid.lib')
Push-Location -LiteralPath $objects
try {
    # Use relative filenames in the resource script so no private build paths ship.
    foreach ($file in @('GameInputRedist.dll','GameInputRawInputProxy.exe')) {
        Copy-Item -LiteralPath (Join-Path $pad "native\bin\x64\$file") -Destination $objects -Force
    }
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'guitar.html') -Destination $objects -Force
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'game.ico') -Destination $objects -Force
    & rc.exe /nologo /fo Bundle.res "$PSScriptRoot\Bundle.rc"
    if ($LASTEXITCODE -ne 0) { throw 'Resource build failed.' }
    & cl.exe @flags "$PSScriptRoot\Main.cpp" "$PSScriptRoot\GuitarInput.cpp" "$PSScriptRoot\DeviceList.cpp" "$PSScriptRoot\HidControllers.cpp" "$PSScriptRoot\PsGuitar.cpp" "$PSScriptRoot\XInputGuitar.cpp" "$PSScriptRoot\WinGuitar.cpp" "$PSScriptRoot\GipInput.cpp" "/Fe:$exe" /link /SUBSYSTEM:WINDOWS /DYNAMICBASE /NXCOMPAT /OPT:REF /OPT:ICF Bundle.res @libs
    if ($LASTEXITCODE -ne 0) { throw 'Native build failed.' }
    if ($Check) {
        & node --test "$PSScriptRoot\tests\song-assets.test.mjs"
        if ($LASTEXITCODE -ne 0) { throw 'Song packing verification failed.' }
        if ($GameHtml) {
            & cl.exe @flags "$PSScriptRoot\tests\GamePackTests.cpp" /Fe:GamePackTests.exe
            if ($LASTEXITCODE -ne 0) { throw 'The native game pack test did not compile.' }
        }
        & cl.exe @flags "$PSScriptRoot\tests\GuitarMappingTests.cpp" /Fe:GuitarMappingTests.exe
        if ($LASTEXITCODE -ne 0) { throw 'The guitar test did not compile.' }
        & .\GuitarMappingTests.exe
        if ($LASTEXITCODE -ne 0) { throw 'Guitar input verification failed.' }
        foreach ($name in @('PhysicalKey','KeyboardFocus')) {
            & cl.exe @flags "$PSScriptRoot\tests\$($name)Tests.cpp" "/Fe:$($name)Tests.exe" /link user32.lib
            if ($LASTEXITCODE -ne 0) { throw "$name test compile failed." }
            & ".\$($name)Tests.exe"
            if ($LASTEXITCODE -ne 0) { throw "$name test failed with code $LASTEXITCODE." }
        }
        foreach ($name in @('DeviceList','HidControllers','PsGuitar','XInputGuitar','WinGuitar','GipInput')) {
            & cl.exe @flags "$PSScriptRoot\tests\${name}Tests.cpp" "$PSScriptRoot\$name.cpp" "/Fe:${name}Tests.exe" /link setupapi.lib hid.lib user32.lib xinput.lib windowsapp.lib
            if ($LASTEXITCODE -ne 0) { throw "$name test compile failed." }
            & ".\${name}Tests.exe"
            if ($LASTEXITCODE -ne 0) { throw "$name test failed with code $LASTEXITCODE." }
        }
    }
} finally { Pop-Location }
if ($GameHtml) {
    $sourceFolder = Split-Path -Parent $GameHtml
    $packed = Join-Path $OutDir 'PC\DropEverything.exe'
    & node "$PSScriptRoot\package-pc.mjs" $sourceFolder $packed $exe $Dependencies
    if ($LASTEXITCODE -ne 0) { throw 'The Windows game did not package.' }
    if ($Check) {
        & (Join-Path $objects 'GamePackTests.exe') $packed $sourceFolder
        if ($LASTEXITCODE -ne 0) { throw "Packaged file verification failed with code $LASTEXITCODE." }
    }
    $exe = $packed
}
Write-Host "Built $exe"
if ($Check) {
    $testMode = if ($GameHtml) { '--self-test' } else { '--test-monitor' }
    $result = Start-Process -FilePath $exe -ArgumentList $testMode -WindowStyle Hidden -Wait -PassThru
    switch ($result.ExitCode) {
        0 { Write-Host 'PASS. Fullscreen, WebView2, Web Audio and GameInput ready. A receiver is present.' }
        3 { Write-Host 'PASS. Fullscreen, WebView2, Web Audio and GameInput ready. No supported guitar was detected.' }
        4 { throw 'WebView2 passed, but GameInput startup failed.' }
        2 { throw 'Bridge timed out.' }
        default { throw "Bridge check failed with code $($result.ExitCode)." }
    }
}
