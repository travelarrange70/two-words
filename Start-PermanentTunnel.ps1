# Start-PermanentTunnel.ps1
# Starts TwoWords backend (3001) + Vite frontend (8000), opens firewall for private Tailscale access,
# and configures permanent Tailscale Serve/Funnel HTTPS URLs.

param(
    [int]$BackendPort = 3001,
    [int]$FrontendPort = 8000,
    [switch]$SkipBuild,
    [switch]$PublicFunnel
)

$ErrorActionPreference = "Stop"
$ProjectRoot = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
Set-Location $ProjectRoot

if (-not $SkipBuild) {
    Write-Host "Building TwoWords frontend (dist/)..." -ForegroundColor Cyan
    npm run build
}

# Open Windows Firewall for private Tailscale / LAN access on all TwoWords ports
foreach ($p in @($BackendPort, $FrontendPort, 3000, 5173)) {
    $ruleName = "TwoWords Port $p"
    if (-not (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)) {
        try {
            New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $p -Action Allow | Out-Null
            Write-Host "Opened Windows Firewall for TCP $p" -ForegroundColor Green
        } catch {
            Write-Host "Run as Admin once to open Windows Firewall for TCP $p (needed for direct Tailscale IP:port access)." -ForegroundColor Yellow
        }
    }
}

# 1. Start pirateServer.js on port 3001
if (-not (Get-NetTCPConnection -LocalPort $BackendPort -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host "Starting TwoWords backend (pirateServer.js) on port $BackendPort..." -ForegroundColor Cyan
    Start-Process -FilePath "node" -ArgumentList "server/pirateServer.js" -WorkingDirectory $ProjectRoot -WindowStyle Minimized
    Start-Sleep -Seconds 2
} else {
    Write-Host "TwoWords backend already listening on port $BackendPort." -ForegroundColor Green
}

# 2. Start Vite frontend on port 8000 (host: true -> binds 0.0.0.0 for Tailscale)
if (-not (Get-NetTCPConnection -LocalPort $FrontendPort -State Listen -ErrorAction SilentlyContinue)) {
    Write-Host "Starting Vite frontend on port $FrontendPort..." -ForegroundColor Cyan
    Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm run dev" -WorkingDirectory $ProjectRoot -WindowStyle Minimized
    Start-Sleep -Seconds 2
} else {
    Write-Host "Vite frontend already listening on port $FrontendPort." -ForegroundColor Green
}

# 3. Configure Tailscale Serve (private tailnet HTTPS) or Funnel (public HTTPS)
$ts = Get-Command tailscale -ErrorAction SilentlyContinue
if ($ts) {
    $tsInfo = tailscale status --json | ConvertFrom-Json
    $dns = $tsInfo.Self.DNSName.TrimEnd('.')
    $tsIp = $tsInfo.Self.TailscaleIPs[0]

    Write-Host ""
    Write-Host "=== PRIVATE TAILSCALE ACCESS (Your Devices Only) ===" -ForegroundColor Green
    Write-Host "  Backend + Built App : http://${tsIp}:$BackendPort  (or http://${dns}:$BackendPort)" -ForegroundColor White
    Write-Host "  Vite Live Dev       : http://${tsIp}:$FrontendPort  (or http://${dns}:$FrontendPort)" -ForegroundColor White

    if ($PublicFunnel) {
        Write-Host ""
        Write-Host "WARNING: Tailscale Funnel publishes these ports to the PUBLIC INTERNET." -ForegroundColor Red
        Write-Host "  The game UI ($FrontendPort) and the API ($BackendPort) become reachable by anyone." -ForegroundColor Red
        $answer = Read-Host "Type PUBLIC to enable, or press Enter to keep private access"
        if ($answer -cne 'PUBLIC') {
            Write-Host "Aborted. Private Tailscale Serve access is untouched." -ForegroundColor Yellow
            return
        }

        Write-Host "Enabling Public Tailscale Funnel (one-time admin toggle)..." -ForegroundColor Cyan
        # Funnel and Serve cannot share a port, so clear private mappings first, then funnel
        # the app on 443 and the API on 8443.
        tailscale funnel reset | Out-Null

        # Public game UI on 443 -> Vite frontend, public API on 8443 -> pirateServer
        tailscale funnel --bg --https=443 "http://127.0.0.1:$FrontendPort"
        tailscale funnel --bg --https=8443 "http://127.0.0.1:$BackendPort"

        Write-Host "  Public Game App  : https://${dns}" -ForegroundColor Yellow
        Write-Host "  Public API       : https://${dns}:8443/api" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "Revert with:  tailscale funnel reset" -ForegroundColor DarkGray
        Write-Host "If Funnel is refused, enable it once in the admin console:" -ForegroundColor Yellow
        Write-Host "  https://login.tailscale.com/admin/dns  ->  'Funnel'  ->  Enable" -ForegroundColor Yellow
    }
    else {
        Write-Host ""
        Write-Host "Enabling Private Tailscale Serve (HTTPS for your tailnet)..." -ForegroundColor Cyan
        tailscale serve --bg $BackendPort
        tailscale serve --bg --https=8443 $FrontendPort
        Write-Host "  Private HTTPS App   : https://$dns" -ForegroundColor Yellow
        Write-Host "  Private HTTPS Vite  : https://${dns}:8443" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "=== Active Tailscale mappings ===" -ForegroundColor Cyan
    tailscale funnel status 2>$null
    tailscale serve status 2>$null
} else {
    Write-Host "Tailscale CLI not found. Local servers running on ports $BackendPort and $FrontendPort." -ForegroundColor Yellow
}
