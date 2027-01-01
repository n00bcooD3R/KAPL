@echo off
title KAPL Filling Tunnel System - SCADA Launcher
cd /d "%~dp0"

echo ==================================================
echo   KAPL FILLING TUNNEL SYSTEM - SCADA LAUNCHER
echo ==================================================

if not exist "backend\.venv\Scripts\python.exe" (
    echo Creating Python virtual environment...
    python -m venv backend\.venv
    if errorlevel 1 (
        echo Failed to create Python virtual environment.
        pause
        exit /b 1
    )
)

backend\.venv\Scripts\python.exe -c "import fastapi, uvicorn, openpyxl, pydantic, websockets" >nul 2>&1
if errorlevel 1 (
    echo Installing backend dependencies...
    backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
    if errorlevel 1 (
        echo Failed to install backend dependencies.
        pause
        exit /b 1
    )
)

if not exist "frontend\dist\index.html" (
    echo Building frontend...
    cd frontend
    call npm install
    call npm run build
    cd ..
)

for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000 " ^| findstr "LISTENING"') do (
    echo Stopping previous server on port 8000 ^(PID %%a^)...
    taskkill /F /PID %%a >nul 2>&1
)

echo Starting SCADA Backend Server on http://localhost:8000 ...
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 40; $i++) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/live' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:8000'; break } } catch {}; Start-Sleep -Milliseconds 500 }"
cd backend
.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
if errorlevel 1 (
    echo.
    echo Server exited with an error.
    pause
)
