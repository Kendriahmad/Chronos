@echo off
setlocal
cd /d "%~dp0"
echo.
echo  =========================================================
echo    CHRONOS - Windows Action Center launcher
echo  =========================================================
echo.
echo  Starting the local server (http://localhost:54321) and
echo  opening Chronos in an app window.
echo  Notifications work on this origin. Close this window to stop.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-chronos.ps1" %*
if errorlevel 1 (
    echo.
    echo  The launcher exited with an error. Press any key to close.
    pause >nul
)
