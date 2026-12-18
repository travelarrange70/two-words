<#
.SYNOPSIS
    Master orchestration script for TwoWords (checks, build, servers, and Tailscale HTTPS Serve).

.EXAMPLE
    .\Master-TwoWords.ps1
    .\Master-TwoWords.ps1 -SkipChecks
    .\Master-TwoWords.ps1 -Action status
    .\Master-TwoWords.ps1 -Action stop
#>
param(
    [ValidateSet("start", "stop", "status", "check")]
    [string]$Action = "start",
    [switch]$SkipChecks
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
Set-Location $Root

function Test-PortListening([int]$Port) {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return ($null -ne $conn)
}

function Stop-PortProcess([int]$Port) {
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        if ($c.OwningProcess -gt 0) {
            Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
            Write-Host "Stopped process $($c.OwningProcess) on port $Port" -ForegroundColor Yellow
        }
    }
}

function Invoke-Checks {
    Write-Host "`n=== 1. Running Typecheck, Build & Tests ===" -ForegroundColor Cyan
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "Typecheck failed." }

    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Vite build failed." }

    if (Get-Command python -ErrorAction SilentlyContinue) {
        python -m pytest tests -q
        if ($LASTEXITCODE -ne 0) { throw "Pytest failed." }
    } else {
        Write-Warning "Python not found in PATH; skipping pytest."
    }
}

function Show-Status {
    Write-Host "`n=== TwoWords Status ===" -ForegroundColor Cyan
    Write-Host "Port 3001 (pirateServer.js): $(if (Test-PortListening 3001) { 'LISTENING' } else { 'STOPPED' })"
    Write-Host "Port 8000 (vite dev)       : $(if (Test-PortListening 8000) { 'LISTENING' } else { 'STOPPED' })"
    Write-Host "`n--- Tailscale Status ---" -ForegroundColor Gray
    tailscale status
    Write-Host "`n--- Tailscale Serve ---" -ForegroundColor Gray
    tailscale serve status
}

switch ($Action) {
    "check" {
        Invoke-Checks
        Write-Host "`nAll checks passed." -ForegroundColor Green
    }
    "status" {
        Show-Status
    }
    "stop" {
        Write-Host "`n=== Stopping TwoWords & Tailscale Serve ===" -ForegroundColor Cyan
        tailscale serve --https=443 off 2>$null
        tailscale serve --https=8443 off 2>$null
        Stop-PortProcess 3001
        Stop-PortProcess 8000
        Write-Host "Stopped." -ForegroundColor Green
    }
    "start" {
        if (-not $SkipChecks) {
            Invoke-Checks
        }

        Write-Host "`n=== 2. Starting Servers ===" -ForegroundColor Cyan
        if (-not (Test-PortListening 3001)) {
            Start-Process -FilePath "node" -ArgumentList "server/pirateServer.js" -WorkingDirectory $Root -WindowStyle Minimized
            Write-Host "Started pirateServer.js on :3001" -ForegroundColor Green
        } else {
            Write-Host "pirateServer.js already listening on :3001" -ForegroundColor Gray
        }

        if (-not (Test-PortListening 8000)) {
            Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev" -WorkingDirectory $Root -WindowStyle Minimized
            Write-Host "Started Vite dev server on :8000" -ForegroundColor Green
        } else {
            Write-Host "Vite dev server already listening on :8000" -ForegroundColor Gray
        }

        Write-Host "`n=== 3. Configuring Tailscale HTTPS Serve ===" -ForegroundColor Cyan
        tailscale serve --bg --https=443 http://127.0.0.1:3001
        tailscale serve --bg --https=8443 http://127.0.0.1:8000

        Show-Status
    }
}
