@echo off
title BizZolution Full Stack Launcher
echo ========================================================
echo Launching BizZolution Full Stack Platform...
echo ========================================================
start "BizZolution Backend (Port 5000)" cmd /k "cd /d ""%~dp0backend"" && npm run dev"
timeout /t 3 /nobreak >nul
start "BizZolution Frontend (Port 5173)" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"
echo Backend and Frontend have been launched in separate terminal windows!
pause
