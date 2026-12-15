@echo off
cd /d "%~dp0"
chcp 65001 >nul
title UIT GPA Manager
echo ============================================================
echo   UIT GPA MANAGER - CLOUD FIRESTORE (FIREBASE: UIT_GPA)
echo ============================================================
echo.
echo Dang mo truc tiep file index.html bang trinh duyet mac dinh...
echo (Khong can chay server tren may!)
echo.
start "" "%~dp0index.html"
