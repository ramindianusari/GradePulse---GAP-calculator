@echo off
title GradePulse Server Launcher
echo ==========================================
echo Starting GradePulse (MySQL and PHP Server)...
echo ==========================================

taskkill /F /IM php.exe 2>nul
taskkill /F /IM mysqld.exe 2>nul

echo Starting MySQL...
cd /d C:\xampp
start /b "" "C:\xampp\mysql\bin\mysqld.exe" --defaults-file=C:\xampp\mysql\bin\my.ini --standalone

timeout /t 2 /nobreak >nul

echo Starting PHP Server on http://localhost:8000 ...
cd /d "C:\Users\ramin\.gemini\antigravity\scratch\gpa-calculator"
start /b "" "C:\xampp\php\php.exe" -S localhost:8000

timeout /t 1 /nobreak >nul

echo.
echo ==========================================
echo GradePulse is now running at:
echo http://localhost:8000
echo ==========================================
echo Opening browser...
start http://localhost:8000/login.php
