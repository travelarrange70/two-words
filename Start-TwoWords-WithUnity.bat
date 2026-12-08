@echo off
title TwoWords One-Click Launcher (With Unity)
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-TwoWordsEnvironment.ps1" -LaunchUnity
