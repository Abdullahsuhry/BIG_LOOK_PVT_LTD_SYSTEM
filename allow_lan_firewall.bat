@echo off
title SKY FASHION - Allow Other Cashier PCs Over Shop LAN (Port 3000)
color 0e
echo ========================================================
echo   SKY FASHION - Windows Firewall LAN Rule Installer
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

netsh advfirewall firewall delete rule name="SKY FASHION POS Counter (Port 3000)" >nul 2>&1
netsh advfirewall firewall add rule name="SKY FASHION POS Counter (Port 3000)" dir=in action=allow protocol=TCP localport=3000 profile=any

if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] Port 3000 is now open for Windows and Linux Cashier PCs on your Shop LAN!
    echo           Main PC LAN IPv4 addresses:
    ipconfig | findstr /i "IPv4"
    echo.
    echo           On Windows Cashier PCs: run open_cashier_monitor.bat
    echo           On Linux Cashier PCs  : run ./open_cashier_monitor.sh
) else (
    echo [FAILED] Could not configure firewall rule.
)
echo.
pause
