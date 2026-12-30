@echo off
title Fix YouTube Cache & DNS
echo Closing Chrome, Edge, and Brave...
taskkill /F /IM chrome.exe /T >nul 2>&1
taskkill /F /IM msedge.exe /T >nul 2>&1
taskkill /F /IM brave.exe /T >nul 2>&1
timeout /t 2 /nobreak >nul

echo Flushing DNS cache...
ipconfig /flushdns >nul

echo Clearing YouTube/browser cache folders...
for /d %%P in ("%LOCALAPPDATA%\Google\Chrome\User Data\Default" "%LOCALAPPDATA%\Google\Chrome\User Data\Profile *") do (
    rd /s /q "%%P\Cache\Cache_Data" >nul 2>&1
    rd /s /q "%%P\Code Cache" >nul 2>&1
    rd /s /q "%%P\Service Worker\CacheStorage" >nul 2>&1
    rd /s /q "%%P\Service Worker\ScriptCache" >nul 2>&1
)
for /d %%P in ("%LOCALAPPDATA%\Microsoft\Edge\User Data\Default" "%LOCALAPPDATA%\Microsoft\Edge\User Data\Profile *") do (
    rd /s /q "%%P\Cache\Cache_Data" >nul 2>&1
    rd /s /q "%%P\Code Cache" >nul 2>&1
    rd /s /q "%%P\Service Worker\CacheStorage" >nul 2>&1
    rd /s /q "%%P\Service Worker\ScriptCache" >nul 2>&1
)
for /d %%P in ("%LOCALAPPDATA%\BraveSoftware\Brave-Browser\User Data\Default" "%LOCALAPPDATA%\BraveSoftware\Brave-Browser\User Data\Profile *") do (
    rd /s /q "%%P\Cache\Cache_Data" >nul 2>&1
    rd /s /q "%%P\Code Cache" >nul 2>&1
    rd /s /q "%%P\Service Worker\CacheStorage" >nul 2>&1
    rd /s /q "%%P\Service Worker\ScriptCache" >nul 2>&1
)

echo Opening YouTube...
start "" "https://www.youtube.com"
echo Done.
pause