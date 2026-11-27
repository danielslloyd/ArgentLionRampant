@echo off
title Argent Lion Rampant
cd /d "%~dp0"

if not exist node_modules (
  echo Installing dependencies...
  call npm install || (pause & exit /b 1)
)

echo Starting dev server - close this window to stop it.
call npm run dev -- --open
pause
