@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or not available in PATH.
  echo Install Node.js 18 or newer from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
echo.
echo VISHAL K.R. - PORTFOLIO
 echo -----------------------
set /p ADMIN_PASSWORD=Create an admin password: 
if "%ADMIN_PASSWORD%"=="" set ADMIN_PASSWORD=change-me
set PORT=3000
start "Vishal Portfolio" cmd /c "timeout /t 2 /nobreak ^>nul ^& start http://localhost:3000"
echo.
echo Website: http://localhost:3000
echo Admin:   http://localhost:3000/admin.html
echo Keep this window open while using the website.
echo Press Ctrl+C to stop the server.
echo.
node server.js
pause
