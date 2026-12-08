@echo off
title SKY FASHION - Cashier Counter Monitor Client
color 0a
echo ========================================================
echo    SKY FASHION - Cashier Counter Monitor Client
echo    (Copy this single file to ANY other Cashier PC)
echo ========================================================
echo.

:: Default Main Shop Server IP (Update if your router changes PC IP)
set "DEFAULT_IP=192.168.50.231"
set "CFG_FILE=%USERPROFILE%\.biglook_server_ip.txt"
set "SERVER_IP=%DEFAULT_IP%"

if exist "%CFG_FILE%" (
    for /f "usebackq tokens=*" %%A in ("%CFG_FILE%") do set "SERVER_IP=%%A"
)
set "SERVER_IP=%SERVER_IP: =%"
if "%SERVER_IP%"=="" set "SERVER_IP=%DEFAULT_IP%"

:CHECK_SERVER
echo Connecting to Main Shop Server: http://%SERVER_IP%:3000 ...
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://%SERVER_IP%:3000; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %errorlevel% equ 0 goto LAUNCH_POS

echo.
echo [WARNING] Could not reach Main Shop PC at http://%SERVER_IP%:3000
echo   1. Check that the Main Shop PC is turned on and SKY FASHION is running.
echo   2. Make sure both PCs are on the same Shop Wi-Fi / LAN cable.
echo   3. On the Main PC, run allow_lan_firewall.bat once as Administrator.
echo.
set "NEW_IP="
set /p NEW_IP=Enter Main PC IP [or press Enter to try %SERVER_IP% anyway]: 
set "NEW_IP=%NEW_IP: =%"
if "%NEW_IP%"=="" goto LAUNCH_POS
set "SERVER_IP=%NEW_IP%"
> "%CFG_FILE%" echo %NEW_IP%

:LAUNCH_POS
set "TARGET_URL=http://%SERVER_IP%:3000/admin/pos?terminal=%COMPUTERNAME%"
echo.
echo Launching Cashier POS Monitor -^> %TARGET_URL%

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%" --start-maximized --disable-pinch
    goto DONE
)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
    start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" --app="%TARGET_URL%" --start-maximized --disable-pinch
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
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app="%TARGET_URL%" --start-maximized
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
