@echo off
title QIHyperX - Startup
echo ============================================
echo  QIHyperX - Hyperspectral Analysis Tool
echo ============================================
echo.

REM --- Check Node.js ---
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js not found. Install from https://nodejs.org
    pause
    exit /b 1
)

REM --- Check Python ---
"%~dp0.venv\Scripts\python.exe" --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Run install.bat first.
    pause
    exit /b 1
)

echo [1/4] Installing Node.js backend dependencies...
cd /d "%~dp0backend"
if not exist node_modules (
    call npm install --silent
)

echo [2/4] Installing React frontend dependencies...
cd /d "%~dp0frontend"
if not exist node_modules (
    call npm install --silent
)

echo [3/4] Starting Python Flask backend (port 5000)...
cd /d "%~dp0Hyperspectral-Satellite-Image-Application-Critical-Minerals"
start "QIHyperX Python API" "%~dp0.venv\Scripts\python.exe" -X utf8 app.py

echo [4/4] Starting Node.js server (port 3001) and React dev server (port 5173)...
cd /d "%~dp0backend"
start "Node.js Server" cmd /k "npm start"

timeout /t 2 >nul

cd /d "%~dp0frontend"
start "React Dev Server" cmd /k "npm run dev"

powershell -NoProfile -Command "foreach ($i in 1..90) { try { $null=Invoke-RestMethod 'http://127.0.0.1:5173/python-api/api/health' -TimeoutSec 2; exit 0 } catch { Start-Sleep 1 } }; exit 1"
if errorlevel 1 (
    echo QIHyperX startup timed out. Check the server windows.
    pause
    exit /b 1
)

echo.
echo ============================================
echo  App running at: http://127.0.0.1:5173
echo  Node.js API:    http://127.0.0.1:3001
echo  Python API:     http://127.0.0.1:5000
echo ============================================
echo.
echo Opening browser...
start http://127.0.0.1:5173
pause
