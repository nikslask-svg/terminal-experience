@echo off
title Viva Terminal Simulator
cd /d "%~dp0"

where python >nul 2>nul
if %ERRORLEVEL% == 0 (
    echo Starting server at http://localhost:8000
    start "" "http://localhost:8000/Viva%%20Terminal%%20Simulator.html"
    python -m http.server 8000
) else (
    where node >nul 2>nul
    if %ERRORLEVEL% == 0 (
        echo Starting server at http://localhost:3000
        start "" "http://localhost:3000/Viva%%20Terminal%%20Simulator.html"
        npx -y serve -l 3000 .
    ) else (
        echo ERROR: Neither Python nor Node.js found.
        echo Install Python from https://python.org or Node from https://nodejs.org
        pause
    )
)
