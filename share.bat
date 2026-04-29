@echo off
title Viva Terminal - Sharing
cd /d "%~dp0"

echo.
echo ========================================
echo   Viva Terminal Simulator - Share Mode
echo ========================================
echo.

:: Find local IP
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do (
    set "IP=%%a"
    goto :found
)
:found
set IP=%IP: =%

echo Your shareable link:
echo.
echo   http://%IP%:8000/Viva%%20Terminal%%20Simulator%%20(bundled).html
echo.
echo Share this link with anyone on your network.
echo Keep this window open while sharing.
echo Press Ctrl+C to stop.
echo ========================================
echo.

py -m http.server 8000 --bind 0.0.0.0
if %ERRORLEVEL% neq 0 (
    python3 -m http.server 8000 --bind 0.0.0.0
)
if %ERRORLEVEL% neq 0 (
    python -m http.server 8000 --bind 0.0.0.0
)
pause
