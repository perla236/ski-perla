@echo off
title Ski Game
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "tools\server.ps1"
if errorlevel 1 pause
