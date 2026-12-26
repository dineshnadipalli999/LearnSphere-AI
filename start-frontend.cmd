@echo off
setlocal

if not exist "%ProgramFiles%\nodejs\node.exe" (
    echo Node.js was not found at "%ProgramFiles%\nodejs".
    echo Install Node.js LTS, then run this file again.
    exit /b 1
)

set "PATH=%ProgramFiles%\nodejs;%PATH%"

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$owners = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; foreach ($ownerPid in $owners) { $process = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue; if ($process.ProcessName -ne 'node') { Write-Error 'Port 5173 is held by a non-Node process; leaving it untouched.'; exit 1 }; Stop-Process -Id $ownerPid -Force; Write-Host ('Stopped old frontend process ' + $ownerPid) }"
if errorlevel 1 exit /b 1

call "%ProgramFiles%\nodejs\npm.cmd" --prefix "%~dp0frontend" run dev -- --host 127.0.0.1 --port 5173
endlocal
