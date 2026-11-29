@echo off
title BIG LOOK - Retail Shop POS Terminal Launcher
color 0b
echo ========================================================
echo        BIG LOOK PVT LTD - Shop POS Monitor System
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Backend API Server...
netstat -ano | findstr :8000 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo     * Backend server is already running on port 8000.
) else (
    echo     * Starting FastAPI Backend Server...
    start /min "BIG LOOK Backend" cmd /c ".\.venv\Scripts\python.exe backend\scripts\run_server.py"
    timeout /t 3 /nobreak >nul
)

echo [2/3] Checking Frontend UI Server...
netstat -ano | findstr :3000 | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo     * Frontend server is already running on port 3000.
) else (
    echo     * Starting Next.js Frontend Server...
    start /min "BIG LOOK Frontend" cmd /c "cd frontend && npm run dev"
    timeout /t 5 /nobreak >nul
)

echo [3/3] Launching Shop Monitor Display...
echo.

set TARGET_URL=http://localhost:3000/admin/pos

:: Try Google Chrome in App Mode (Dedicated POS Window)
where chrome >nul 2>nul
if %errorlevel% equ 0 (
    start chrome --app="%TARGET_URL%" --disable-pinch
    goto DONE
)

:: Try Edge in App Mode (Built into all Windows laptops)
where msedge >nul 2>nul
if %errorlevel% equ 0 (
    start msedge --app="%TARGET_URL%"
    goto DONE
)

:: Fallback to default browser
start "" "%TARGET_URL%"

:DONE
echo ========================================================
echo   BIG LOOK Shop POS is now running!
echo   * Local Screen: %TARGET_URL%
echo   * To exit: Close the window
echo ========================================================
exit
