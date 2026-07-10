@echo off
title HyperMineral - Installation
echo ============================================
echo  HyperMineral - Install Dependencies
echo ============================================
echo.

echo [1/3] Installing Python dependencies...
cd /d "%~dp0Hyperspectral-Satellite-Image-Application-Critical-Minerals"
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [WARNING] Some Python packages may have failed. Check above.
)

echo.
echo [2/3] Installing Node.js backend dependencies...
cd /d "%~dp0backend"
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Node.js backend install failed.
    pause
    exit /b 1
)

echo.
echo [3/3] Installing React frontend dependencies...
cd /d "%~dp0frontend"
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] React frontend install failed.
    pause
    exit /b 1
)

echo.
echo ============================================
echo  Installation complete!
echo  Run start.bat to launch the application.
echo ============================================
pause
