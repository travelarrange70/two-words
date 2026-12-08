# ============================================================
#  Share-TwoWords.ps1
#  Starts TwoWords, opens the firewall on port 3000,
#  installs ngrok if needed, and gives you shareable URLs.
# ============================================================

param(
    [int]$Port = 3000,
    [switch]$SkipNgrok   # pass -SkipNgrok if you only need LAN access
)

$ErrorActionPreference = "Stop"

# ------ helpers ---------------------------------------------------------------------------------------------------------------------------------------------------
function Write-Header($msg) {
    Write-Host ""
    Write-Host "------------------------------------------------------------------------------------------------------------------------------------------" -ForegroundColor Cyan
    Write-Host "  $msg" -ForegroundColor Cyan
    Write-Host "------------------------------------------------------------------------------------------------------------------------------------------" -ForegroundColor Cyan
}

function Write-Step($msg)    { Write-Host "  --- $msg" -ForegroundColor Yellow }
function Write-Ok($msg)      { Write-Host "  --- $msg" -ForegroundColor Green }
function Write-Warn($msg)    { Write-Host "  --- $msg" -ForegroundColor Magenta }
function Write-Info($msg)    { Write-Host "  $msg" -ForegroundColor White }

# ------ 1. Must be admin for firewall changes ------------------------------------------------------------
Write-Header "Checking admin privileges"
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltinRole]::Administrator)

if (-not $isAdmin) {
    Write-Warn "Not running as Administrator --- re-launching elevated..."
    $args = "-ExecutionPolicy Bypass -File `"$PSCommandPath`""
    if ($SkipNgrok) { $args += " -SkipNgrok" }
    Start-Process powershell $args -Verb RunAs
    exit
}
Write-Ok "Running as Administrator"

# ------ 2. Get local IP ---------------------------------------------------------------------------------------------------------------------------
Write-Header "Detecting local network IP"
$localIP = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notmatch '^(127\.|169\.)' } |
    Sort-Object PrefixLength |
    Select-Object -First 1).IPAddress

if (-not $localIP) { $localIP = "127.0.0.1"; Write-Warn "Could not detect LAN IP, using localhost" }
Write-Ok "Local IP: $localIP"

# ------ 3. Open Windows Firewall for the port ---------------------------------------------------------
Write-Header "Configuring Windows Firewall (port $Port)"
$ruleName = "TwoWords Port $Port"
$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue

if ($existing) {
    Write-Ok "Firewall rule already exists --- skipping"
} else {
    Write-Step "Creating inbound rule for TCP $Port..."
    New-NetFirewallRule -DisplayName $ruleName `
        -Direction Inbound -Protocol TCP `
        -LocalPort $Port -Action Allow | Out-Null
    Write-Ok "Firewall rule created"
}

# ------ 4. Start TwoWords backend ------------------------------------------------------------------------------------------------
Write-Header "Starting TwoWords backend"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$serverScript = Join-Path $scriptDir "server\server.js"

if (-not (Test-Path $serverScript)) {
    Write-Warn "server\server.js not found --- skipping backend start"
    Write-Warn "Start it manually, then re-run this script"
} else {
    # Kill any existing node process on this port
    $existing = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
    if ($existing) {
        Write-Step "Port $Port already in use --- assuming server is running"
    } else {
        Write-Step "Launching node server\server.js in background window..."
        Start-Process cmd -ArgumentList "/k node `"$serverScript`"" -WorkingDirectory $scriptDir
        Write-Step "Waiting for server to bind..."
        $timeout = 10; $elapsed = 0
        while ($elapsed -lt $timeout) {
            Start-Sleep 1; $elapsed++
            $conn = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
            if ($conn) { break }
        }
        if ($elapsed -ge $timeout) {
            Write-Warn "Server didn't respond within $timeout s --- continuing anyway"
        } else {
            Write-Ok "Server is up (after ${elapsed}s)"
        }
    }
}

# ------ 5. Install ngrok if missing ------------------------------------------------------------------------------------------
if (-not $SkipNgrok) {
    Write-Header "Checking for ngrok"
    $ngrokCmd = Get-Command ngrok -ErrorAction SilentlyContinue

    if (-not $ngrokCmd) {
        Write-Step "ngrok not found --- installing via winget..."
        try {
            winget install ngrok.ngrok --accept-source-agreements --accept-package-agreements -h
            # Refresh PATH for this session
            $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH","Machine") + ";" +
                        [System.Environment]::GetEnvironmentVariable("PATH","User")
            $ngrokCmd = Get-Command ngrok -ErrorAction SilentlyContinue
            if ($ngrokCmd) { Write-Ok "ngrok installed" }
            else           { Write-Warn "ngrok install succeeded but not in PATH yet --- open a new terminal and re-run" }
        } catch {
            Write-Warn "winget install failed: $_"
            Write-Warn "Download ngrok manually from https://ngrok.com/download and add to PATH"
            $SkipNgrok = $true
        }
    } else {
        Write-Ok "ngrok found: $($ngrokCmd.Source)"
    }
}

# ------ 6. Start ngrok tunnel ------------------------------------------------------------------------------------------------------------
$ngrokUrl = $null
if (-not $SkipNgrok) {
    Write-Header "Starting ngrok tunnel -> port $Port"
    Write-Step "Launching ngrok in background..."

    # Start ngrok as a background job
    $ngrokJob = Start-Job -ScriptBlock {
        param($p) & ngrok http $p 2>&1
    } -ArgumentList $Port

    # Give ngrok a moment to establish the tunnel
    Start-Sleep 3

    # Query the local ngrok API for the public URL
    try {
        $tunnels = Invoke-RestMethod "http://localhost:4040/api/tunnels" -ErrorAction Stop
        $ngrokUrl = ($tunnels.tunnels | Where-Object { $_.proto -eq "https" }).public_url
        if (-not $ngrokUrl) {
            $ngrokUrl = $tunnels.tunnels[0].public_url
        }
    } catch {
        Write-Warn "Could not query ngrok API --- tunnel may still be starting"
    }

    if ($ngrokUrl) {
        Write-Ok "ngrok tunnel active"
    } else {
        Write-Warn "Could not auto-detect ngrok URL."
        Write-Warn "Open http://localhost:4040 in your browser to see it."
    }
}

# ------ 7. Print the share sheet ---------------------------------------------------------------------------------------------------
Write-Header "TwoWords is ready to share!"
Write-Host ""
Write-Host "  Android / LAN (same Wi-Fi):" -ForegroundColor Cyan
Write-Host "      http://$($localIP):$Port" -ForegroundColor White
Write-Host ""

if ($ngrokUrl) {
    Write-Host "  Remote (anyone, anywhere):" -ForegroundColor Cyan
    Write-Host "      $ngrokUrl" -ForegroundColor White
    Write-Host ""
    Write-Host "  ngrok dashboard:" -ForegroundColor DarkCyan
    Write-Host "      http://localhost:4040" -ForegroundColor Gray
} elseif (-not $SkipNgrok) {
    Write-Host "  Remote URL:" -ForegroundColor Cyan
    Write-Host "      Check http://localhost:4040 for the ngrok URL" -ForegroundColor Gray
}

Write-Host ""
Write-Host "  Press Ctrl+C to stop ngrok when done sharing." -ForegroundColor DarkGray
Write-Host ""

# ------ 8. Keep window open so ngrok keeps running ---------------------------------------------
if (-not $SkipNgrok -and $ngrokJob) {
    Write-Info "Keeping tunnel alive --- close this window to stop sharing."
    try {
        Receive-Job $ngrokJob -Wait
    } finally {
        Stop-Job $ngrokJob -ErrorAction SilentlyContinue
        Remove-Job $ngrokJob -ErrorAction SilentlyContinue
    }
} else {
    Write-Info "Done. (ngrok not running --- LAN access only)"
    Read-Host "  Press Enter to exit"
}

