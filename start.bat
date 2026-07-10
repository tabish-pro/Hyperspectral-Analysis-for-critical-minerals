@echo off
title HyperMineral - Startup
echo ============================================
echo  HyperMineral - Hyperspectral Analysis Tool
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
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python not found. Install from https://python.org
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
start "Python Flask API" cmd /k "python app.py"

echo [4/4] Starting Node.js server (port 3001) and React dev server (port 5173)...
cd /d "%~dp0backend"
start "Node.js Server" cmd /k "npm start"

timeout /t 2 >nul

cd /d "%~dp0frontend"
start "React Dev Server" cmd /k "npm run dev"

timeout /t 3 >nul

echo.
echo ============================================
echo  App running at: http://localhost:5173
echo  Node.js API:    http://localhost:3001
echo  Python API:     http://localhost:5000
echo ============================================
echo.
echo Opening browser...
start http://localhost:5173
pause
