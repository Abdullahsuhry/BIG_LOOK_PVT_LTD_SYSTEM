@echo off
title BIG LOOK - Counter Client Launcher (No Code Required)
color 0a
echo ========================================================
echo    BIG LOOK PVT LTD - Cashier Counter Monitor Client
echo    (Copy this single file to ANY other Cashier PC)
echo ========================================================
echo.

:: Default Main Shop Server IP (Update if your router assigns a new IP)
set DEFAULT_IP=192.168.50.231
set CFG_FILE=%USERPROFILE%\.biglook_server_ip.txt

if exist "%CFG_FILE%" (
    set /p SERVER_IP=<"%CFG_FILE%"
) else (
    set SERVER_IP=%DEFAULT_IP%
)

if "%SERVER_IP%"=="" set SERVER_IP=%DEFAULT_IP%

echo Connecting to Main Shop Server: http://%SERVER_IP%:3000 ...
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://%SERVER_IP%:3000; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo [WARNING] Could not reach Main Shop PC at http://%SERVER_IP%:3000
    echo   1. Check that the Main Shop PC is turned on and running BIG LOOK.
    echo   2. Make sure both PCs are on the same Shop Wi-Fi / LAN cable.
    echo   3. On the Main PC, run allow_lan_firewall.bat once as Administrator.
    echo.
    set /p NEW_IP=Enter Main PC IP address [or press Enter to keep %SERVER_IP%]: 
    if not "%NEW_IP%"=="" (
        set SERVER_IP=%NEW_IP%
        echo %NEW_IP%>"%CFG_FILE%"
    )
)

set TARGET_URL=http://%SERVER_IP%:3000/admin/pos
echo.
echo Launching Cashier POS Monitor -> %TARGET_URL%

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)
where chrome >nul 2>nul
if %errorlevel% equ 0 (
    start chrome --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%TARGET_URL%" --start-maximized
    goto DONE
)
where msedge >nul 2>nul
if %errorlevel% equ 0 (
    start msedge --app="%TARGET_URL%" --start-maximized
    goto DONE
)

start "" "%TARGET_URL%"

:DONE
echo Done!
timeout /t 2 >nul
exit /b 0
