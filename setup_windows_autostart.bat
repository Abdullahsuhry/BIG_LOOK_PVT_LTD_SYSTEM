@echo off
title SKY FASHION - Configure Shop Monitor Shortcuts & Auto-Start
color 0a
echo ========================================================
echo   SKY FASHION - Shop Monitor Shortcut Setup
echo ========================================================
echo.

cd /d "%~dp0"
set "ROOT_DIR=%cd%"

echo Creating Desktop Shortcut and Windows Auto-Start entry...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $startup = [Environment]::GetFolderPath('Startup'); $s1 = $ws.CreateShortcut(\"$desktop\SKY FASHION Shop POS.lnk\"); $s1.TargetPath = \"%ROOT_DIR%\start_shop_pos.bat\"; $s1.WorkingDirectory = \"%ROOT_DIR%\"; $s1.Description = 'Launch SKY FASHION Retail POS Monitor'; $s1.Save(); $s2 = $ws.CreateShortcut(\"$startup\SKY FASHION Auto-Start POS.lnk\"); $s2.TargetPath = \"%ROOT_DIR%\start_shop_pos.bat\"; $s2.WorkingDirectory = \"%ROOT_DIR%\"; $s2.Description = 'Auto-Launch SKY FASHION Shop POS on Boot'; $s2.Save();"

echo.
echo [SUCCESS] Setup Complete!
echo   1. Desktop shortcut created: "SKY FASHION Shop POS"
echo   2. Startup auto-launch added to Windows Startup folder.
echo.
echo   When this computer turns on, the Shop POS Monitor will
echo   automatically start and open the cashier screen.
echo.
pause
