@echo off
echo ============================================================
echo Starting Hyperspectral Mineral Exploration Web Application
echo ============================================================
echo.
echo The application will open in your browser at http://localhost:5000
echo.
echo Press Ctrl+C to stop the server
echo ============================================================
echo.

cd /d "%~dp0"
python run_web_app.py

pause
