# PowerShell setup script for the TwoWords Pirate GPS project
# ---------------------------------------------------------------
# This script will:
#   1. Verify required tools (Node.js, npm, Python) are installed.
#   2. Clean previous build artifacts (node_modules, dist, .cache).
#   3. Install npm dependencies.
#   4. Optionally build a production bundle using Vite (if package.json defines it).
#   5. Launch a local development server (http-server) for quick testing.
#   6. Provide helper commands for cleaning only, rebuilding only, etc.
# ---------------------------------------------------------------
# IMPORTANT: Run this script from the PowerShell prompt with execution policy set to allow scripts:
#   Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
#   .\setup.ps1
# ---------------------------------------------------------------

function Assert-CommandExists {
    param(
        [Parameter(Mandatory=$true)][string]$cmd,
        [string]$installHint
    )
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Host "ERROR: '$cmd' is not installed or not on PATH." -ForegroundColor Red
        if ($installHint) {
            Write-Host "Hint: $installHint" -ForegroundColor Yellow
        }
        exit 1
    }
}

# 1. Verify prerequisites -------------------------------------------------
Assert-CommandExists -cmd "node"    -installHint "Download from https://nodejs.org/"
Assert-CommandExists -cmd "npm"     -installHint "npm ships with Node.js"
Assert-CommandExists -cmd "python"  -installHint "Python 3 is required for the fallback local server"
Assert-CommandExists -cmd "git"     -installHint "Install Git for Windows (https://git-scm.com/)"

# 2. Helper functions -----------------------------------------------------
function Clean-Project {
    Write-Host "Cleaning project..." -ForegroundColor Cyan
    if (Test-Path "node_modules") { Remove-Item -Recurse -Force "node_modules" }
    if (Test-Path "dist")        { Remove-Item -Recurse -Force "dist" }
    if (Test-Path ".cache")      { Remove-Item -Recurse -Force ".cache" }
    if (Test-Path "package-lock.json") { Remove-Item -Force "package-lock.json" }
    Write-Host "Clean complete." -ForegroundColor Green
}

function Install-Dependencies {
    Write-Host "Installing npm packages..." -ForegroundColor Cyan
    if (Test-Path "package-lock.json") {
        npm ci
    } else {
        npm install
    }
    if ($LASTEXITCODE -ne 0) { Write-Host "npm install failed." -ForegroundColor Red; exit 1 }
    Write-Host "Dependencies installed." -ForegroundColor Green
}

function Build-Production {
    if (Test-Path "vite.config.js" -or Test-Path "vite.config.mjs") {
        Write-Host "Building production bundle with Vite..." -ForegroundColor Cyan
        npm run build
        if ($LASTEXITCODE -ne 0) { Write-Host "Build failed." -ForegroundColor Red; exit 1 }
        Write-Host "Build complete. Output in ./dist" -ForegroundColor Green
    } else {
        Write-Host "Vite config not found – skipping production build." -ForegroundColor Yellow
    }
}

function Start-DevServer {
    # Prefer http-server (npm package) but fall back to Python's simple server
    if (Get-Command "http-server" -ErrorAction SilentlyContinue) {
        Write-Host "Starting dev server with http-server on http://localhost:8000" -ForegroundColor Cyan
        http-server -p 8000
    } else {
        Write-Host "http-server not found – using Python's built‑in server" -ForegroundColor Yellow
        python -m http.server 8000
    }
}

# 3. Parse CLI arguments --------------------------------------------------
param(
    [switch]$clean,          # Only clean, then exit
    [switch]$build,          # Only build production bundle
    [switch]$reinstall,      # Clean then reinstall deps
    [switch]$serve,          # Start dev server after setup
    [switch]$help
)

if ($help) {
    Write-Host "Usage: .\setup.ps1 [-clean] [-build] [-reinstall] [-serve]" -ForegroundColor White
    Write-Host "  -clean       Remove node_modules, dist, cache, lockfile"
    Write-Host "  -reinstall   Clean then run npm ci"
    Write-Host "  -build       Run the production build (requires Vite)"
    Write-Host "  -serve       Launch a local static server after setup"
    exit 0
}

if ($clean) { Clean-Project; exit 0 }

if ($reinstall) { Clean-Project; Install-Dependencies; exit 0 }

# Default flow: clean optional -> install -> optional build -> optional serve
Clean-Project
Install-Dependencies
if ($build) { Build-Production }
if ($serve) { Start-DevServer }

Write-Host "Setup script finished successfully." -ForegroundColor Green

