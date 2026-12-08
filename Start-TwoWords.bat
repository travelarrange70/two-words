@echo off
title TwoWords One-Click Launcher
cd /d "%~dp0"

:: Check if user passed arguments (like --unity)
if "%1"=="--unity" (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-TwoWordsEnvironment.ps1" -LaunchUnity
) else (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-TwoWordsEnvironment.ps1"
)
