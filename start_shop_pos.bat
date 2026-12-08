@echo off
title SKY FASHION - Retail Shop POS Terminal Launcher
color 0b
echo ========================================================
echo        SKY FASHION - Shop POS Monitor System
echo ========================================================
echo.

cd /d "%~dp0"

set PYTHON_EXE=.\.venv\Scripts\python.exe
if not exist "%PYTHON_EXE%" set PYTHON_EXE=python

echo [1/4] Checking Backend API Server (Port 8000)...
netstat -ano | findstr ":8000 " | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo     * Backend server is already running.
) else (
    echo     * Starting FastAPI Backend Server...
    start /min "SKY FASHION Backend" cmd /c "%PYTHON_EXE% backend\scripts\run_server.py"
)

echo [2/4] Checking Frontend UI Server (Port 3000)...
netstat -ano | findstr ":3000 " | findstr LISTENING >nul
if %errorlevel% equ 0 (
    echo     * Frontend server is already running.
) else (
    if exist "frontend\.next\BUILD_ID" (
        echo     * Starting Optimized Production Frontend Server...
        start /min "SKY FASHION Frontend" cmd /c "cd frontend && npm run start"
    ) else (
        echo     * Starting Next.js Frontend Server...
        start /min "SKY FASHION Frontend" cmd /c "cd frontend && npm run dev"
    )
)

echo [3/4] Waiting for local POS services to become ready...
set /a RETRIES=0
:WAIT_LOOP
set /a RETRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:8000/health; $f = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:3000; if ($r.StatusCode -eq 200 -and $f.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto SERVICES_READY
if %RETRIES% geq 20 goto SERVICES_READY
timeout /t 1 /nobreak >nul
goto WAIT_LOOP

:SERVICES_READY
echo     * Servers operational!
echo [4/4] Launching Shop POS Monitor Display...
echo.

set TARGET_URL=http://localhost:3000/admin/pos

:: Check standard Chrome paths and PATH
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)
where chrome >nul 2>nul
if %errorlevel% equ 0 (
    start chrome --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)

:: Try Microsoft Edge in App Mode (Built into Windows 10/11)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%TARGET_URL%" --start-maximized
    goto DONE
)
where msedge >nul 2>nul
if %errorlevel% equ 0 (
    start msedge --app="%TARGET_URL%" --start-maximized
    goto DONE
)

:: Fallback to default browser
start "" "%TARGET_URL%"

:DONE
echo ========================================================
echo   SKY FASHION Shop POS Terminal is LIVE!
echo   * Cashier POS : http://localhost:3000/admin/pos
echo   * Customer Screen : http://localhost:3000/pos-display
echo   * Keyboard Shortcuts : F2=Scan  F4=Clear  F8=Checkout
echo   * Shop LAN IPv4 (for other Windows/Linux monitors):
ipconfig | findstr /i "IPv4"
echo ========================================================
exit /b 0
