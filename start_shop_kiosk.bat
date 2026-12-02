@echo off
title BIG LOOK - Dual Monitor Kiosk Launcher
color 0e
echo ========================================================
echo   BIG LOOK PVT LTD - Dual-Monitor Shop Kiosk Launcher
echo ========================================================
echo.

cd /d "%~dp0"

:: Reuse main launcher to boot backend & cashier monitor
call start_shop_pos.bat

timeout /t 2 /nobreak >nul

set DISPLAY_URL=http://localhost:3000/pos-display

echo Launching Customer-Facing Monitor 2 Window...
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --new-window --app="%DISPLAY_URL%" --user-data-dir="%TEMP%\biglook_customer_display"
    goto DONE
)
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --new-window --app="%DISPLAY_URL%" --user-data-dir="%TEMP%\biglook_customer_display"
    goto DONE
)
start "" "%DISPLAY_URL%"

:DONE
echo Drag the Customer Display window onto Monitor 2 and press F11 for full screen!
exit
