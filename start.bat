@echo off
title KAPL Filling Tunnel System - SCADA Launcher
cd /d "%~dp0"

echo ==================================================
echo   KAPL FILLING TUNNEL SYSTEM - SCADA LAUNCHER
echo ==================================================

if not exist "backend\.venv\Scripts\python.exe" (
    echo Creating Python virtual environment...
    python -m venv backend\.venv
    backend\.venv\Scripts\pip install -r backend\requirements.txt
)

if not exist "frontend\dist\index.html" (
    echo Building frontend...
    cd frontend
    call npm install
    call npm run build
    cd ..
)

echo Starting SCADA Backend Server on http://localhost:8000 ...
start "" http://localhost:8000
cd backend
.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
