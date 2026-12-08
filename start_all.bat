@echo off
echo =====================================================================
echo Launching SKY FASHION Enterprise Management System
echo Backend:  http://127.0.0.1:8000 (API & Swagger Docs at /docs)
echo Frontend: http://localhost:3000 (Storefront & Operations Console)
echo =====================================================================

start "SKY FASHION Backend API" cmd /k "call .venv\Scripts\activate.bat && python backend\scripts\run_server.py"
start "SKY FASHION Next.js Frontend" cmd /k "cd frontend && npm run dev"

echo System services launched in dedicated background consoles.
