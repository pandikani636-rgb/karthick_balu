@echo off
title BizZolution Backend API
echo ========================================================
echo Starting BizZolution Backend API (Port 5000)...
echo Auto-launching local MongoDB if not already active...
echo ========================================================
cd /d "%~dp0backend"
npm run dev
pause
