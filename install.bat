@echo off
title QIHyperX - Installation
echo ============================================
echo  QIHyperX - Install Dependencies
echo ============================================
echo.

echo [1/3] Installing Python dependencies...
cd /d "%~dp0Hyperspectral-Satellite-Image-Application-Critical-Minerals"
uv venv --allow-existing --python 3.11 "%~dp0.venv" || exit /b 1
uv pip install --python "%~dp0.venv\Scripts\python.exe" -r requirements.txt "numpy<2.3" "pandas<3"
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
