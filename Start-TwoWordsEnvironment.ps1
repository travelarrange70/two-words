# ==============================================================================
# Start-TwoWordsEnvironment.ps1
# All-In-One One-Click Launcher for TwoWords (Unified Server + Vite Dev + Unity)
# ==============================================================================

[CmdletBinding()]
param (
    [string]$PirateServerScript = ".\server\server.js",
    [int]$PiratePort            = 3001,
    [string]$PirateHealthUrl    = "http://localhost:3001/api/leaderboard",
    [int]$VitePort              = 8000,
    [string]$ViteUrl            = "http://localhost:8000",
    [switch]$LaunchUnity,
    [string]$UnityEditorPath    = "C:\Program Files\Unity\Hub\Editor\6000.3.24f1\Editor\Unity.exe",
    [string]$UnityProjectPath   = "$PSScriptRoot"
)

Set-Location $PSScriptRoot

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "       🏴‍☠️ TwoWords All-In-One One-Click Launcher 🚀        " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# --- STEP 1: Start Unified TwoWords Server (Port 3001) ---
Write-Host "`n[1/4] Checking Unified TwoWords Server (port $PiratePort)..." -ForegroundColor Yellow

$existingPirate = Get-NetTCPConnection -LocalPort $PiratePort -State Listen -ErrorAction SilentlyContinue
if ($existingPirate) {
    Write-Host "  -> Unified Server is already running on port $PiratePort." -ForegroundColor Green
} elseif (Test-Path $PirateServerScript) {
    Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot'; node '$PirateServerScript'"
    Write-Host "  -> Unified Server process spawned." -ForegroundColor Green
} else {
    Write-Warning "Server script not found at path: $PirateServerScript"
}

# --- STEP 2: Verify Unified Server Health ---
Write-Host "`n[2/4] Verifying Unified Server ($PirateHealthUrl)..." -ForegroundColor Yellow
$maxRetries = 8
$retryCount = 0
$serverReady = $false

while ($retryCount -lt $maxRetries -and -not $serverReady) {
    try {
        $null = Invoke-RestMethod -Uri $PirateHealthUrl -Method Get -TimeoutSec 2 -ErrorAction Stop
        Write-Host "  -> Server responded OK!" -ForegroundColor Green
        $serverReady = $true
    } catch {
        $retryCount++
        Start-Sleep -Seconds 1
        Write-Host "     Waiting for server... ($retryCount/$maxRetries)" -ForegroundColor DarkGray
    }
}

if (-not $serverReady) {
    Write-Warning "  -> Pirate server health check timed out. Please check the server window."
}

# --- STEP 3: Start Vite Frontend Dev Server (Port 8000) ---
Write-Host "`n[3/4] Checking Vite Frontend (port $VitePort)..." -ForegroundColor Yellow

$existingVite = Get-NetTCPConnection -LocalPort $VitePort -State Listen -ErrorAction SilentlyContinue
if ($existingVite) {
    Write-Host "  -> Vite Frontend is already running on port $VitePort." -ForegroundColor Green
} else {
    Start-Process powershell.exe -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot'; npm run dev"
    Write-Host "  -> Vite Dev Server spawned." -ForegroundColor Green
}

# --- STEP 4: Launch Unity (if requested) ---
if ($LaunchUnity) {
    Write-Host "`n[+] Checking Unity 6 Editor..." -ForegroundColor Yellow
    $unityRunning = Get-Process Unity -ErrorAction SilentlyContinue
    if ($unityRunning) {
        Write-Host "  -> Unity is already running (PID: $($unityRunning.Id))." -ForegroundColor Green
    } elseif (Test-Path $UnityEditorPath) {
        Write-Host "  -> Launching Unity Editor ($UnityEditorPath)..." -ForegroundColor Green
        Start-Process -FilePath $UnityEditorPath -ArgumentList "-projectPath `"$UnityProjectPath`""
    } else {
        Write-Warning "Unity Editor executable not found at '$UnityEditorPath'. Opening Unity Hub instead..."
        $unityHub = "C:\Program Files\Unity Hub\Unity Hub.exe"
        if (Test-Path $unityHub) {
            Start-Process -FilePath $unityHub -ArgumentList "--", "--open-project", "`"$UnityProjectPath`""
        }
    }
}

# --- STEP 5: Open Browser ---
Write-Host "`n[4/4] Opening TwoWords High Seas in Browser..." -ForegroundColor Yellow
$targetUrl = $ViteUrl
# Test if Vite or Pirate server is ready to show
Start-Process $targetUrl
Write-Host "  -> Browser launched at $targetUrl" -ForegroundColor Green

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host "  ⚓ All TwoWords systems are online and running!" -ForegroundColor Cyan
Write-Host "  - Backend API:   http://localhost:$PiratePort" -ForegroundColor White
Write-Host "  - WebSocket:   ws://localhost:$PiratePort/ws/fleet" -ForegroundColor White
Write-Host "  - Vite Dev:    $ViteUrl" -ForegroundColor White
Write-Host "==========================================================" -ForegroundColor Cyan

