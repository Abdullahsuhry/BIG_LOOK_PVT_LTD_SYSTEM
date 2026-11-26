@echo off
echo ===================================================
echo Starting BIG LOOK PVT LTD - Backend API Service
echo Port: http://127.0.0.1:8000
echo Docs: http://127.0.0.1:8000/docs
echo ===================================================
call .venv\Scripts\activate.bat
python backend\scripts\run_server.py
pause
