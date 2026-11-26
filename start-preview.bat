@echo off
title Rooh Local Preview Server
cd /d "%~dp0"
echo ======================================================
echo   Starting Rooh Local Preview Server...
echo   Opening http://localhost:3000 in your browser...
echo ======================================================
start http://localhost:3000
node preview-server.js
pause
