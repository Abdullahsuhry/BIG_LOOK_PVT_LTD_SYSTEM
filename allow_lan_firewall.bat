@echo off
title BIG LOOK - Allow Other Cashier PCs Over Shop LAN (Port 3000)
color 0e
echo ========================================================
echo   BIG LOOK PVT LTD - Windows Firewall LAN Rule Installer
echo   Allows other shop Cashier PCs to connect to Port 3000
echo ========================================================
echo.

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Please right-click this file and choose:
    echo         "Run as administrator"
    echo.
    pause
    exit /b 1
)

netsh advfirewall firewall delete rule name="BIG LOOK POS Counter (Port 3000)" >nul 2>&1
netsh advfirewall firewall add rule name="BIG LOOK POS Counter (Port 3000)" dir=in action=allow protocol=TCP localport=3000 profile=private,domain

if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] Port 3000 is now open for other Cashier PCs on your Shop LAN!
    echo           On the second PC, run open_cashier_monitor.bat.
) else (
    echo [FAILED] Could not configure firewall rule.
)
echo.
pause
