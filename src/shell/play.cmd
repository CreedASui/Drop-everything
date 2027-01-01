@echo off
rem Opens Drop Everything full screen in its own window, on the fast graphics card.
setlocal
set "HERE=%~dp0Drop Everything.html"
set "PAGE="
for /f "usebackq delims=" %%U in (`powershell -NoProfile -Command "([uri]$env:HERE).AbsoluteUri"`) do set "PAGE=%%U"
if not defined PAGE goto plain
set "FLAGS=--start-fullscreen --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --force_high_performance_gpu"
for %%B in (
  "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
  "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
  "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
  "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
  "%LocalAppData%\Google\Chrome\Application\chrome.exe"
) do if exist %%B (
  start "" %%B --app="%PAGE%" --user-data-dir="%LocalAppData%\Drop Everything" %FLAGS%
  exit /b
)
:plain
start "" "%HERE%"
