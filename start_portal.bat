@echo off
setlocal EnableExtensions
title Human Evaluation Portal — Local Server

cd /d "%~dp0"

echo ============================================================
echo   Human Evaluation Portal (Next.js Local Launcher)
echo ============================================================
echo.

if not exist "node_modules" (
  echo [1/2] Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and Node.js installation.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  echo [NOTE] .env.local not found yet.
  echo        Public pages (/, /instructions, /login, /admin/login) will open normally.
  echo        To test login, database auto-save, and admin dashboard, copy .env.example
  echo        to .env.local and add your Supabase credentials.
  echo.
)

set "PORT=3000"
set "URL=http://localhost:%PORT%"

echo Starting Next.js dev server at %URL% ...
echo Press Ctrl+C in this window to stop the server.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul && start "" %URL%"
call npm.cmd run dev -- -p %PORT%

endlocal
