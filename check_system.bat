@echo off
echo =====================================================================
echo BIG LOOK PVT LTD - SYSTEM HEALTH & VERIFICATION DIAGNOSTIC
echo =====================================================================
echo.
echo [1/2] Running Pytest Automated Unit & Integration Tests (12/12)...
set PYTHONPATH=.
call .venv\Scripts\activate.bat
pytest tests/backend/ -v
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Backend tests failed!
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/2] Running Live HTTP Endpoint Verification against running servers...
python backend/scripts/verify_live.py
if %ERRORLEVEL% NEQ 0 (
    echo [WARNING] Live endpoints test reported issues. Ensure servers are running via start_all.bat!
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo =====================================================================
echo [SUCCESS] ALL TESTS & LIVE ENDPOINTS VERIFIED AND HEALTHY!
echo =====================================================================
pause
