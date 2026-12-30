# All-in-one script: installs cloudflared (if missing), verifies localhost:8000 is running,
# starts a live public tunnel, and copies the shareable URL straight to your clipboard.

$port = 8000
$url = "http://localhost:$port"

# 1. Check if the local server is responding
try {
    $null = Invoke-WebRequest -Uri $url -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
    Write-Host "[OK] Local server detected at $url" -ForegroundColor Green
} catch {
    Write-Host "[WARN] Nothing seems to be responding at $url yet. Start your server first if needed." -ForegroundColor Yellow
}

# 2. Ensure cloudflared is installed
$cloudflared = Get-Command cloudflared -ErrorAction SilentlyContinue
if (-not $cloudflared) {
    Write-Host "Installing cloudflared via winget..." -ForegroundColor Cyan
    winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}

# 3. Run cloudflared and auto-copy the generated trycloudflare.com URL
Write-Host "Starting Cloudflare Tunnel for $url (Press Ctrl+C to stop)..." -ForegroundColor Cyan
$copied = $false
cloudflared tunnel --url $url 2>&1 | ForEach-Object {
    $line = "$_"
    Write-Host $line
    if (-not $copied -and $line -match '(https://[a-zA-Z0-9\-]+\.trycloudflare\.com)') {
        $publicUrl = $matches[1]
        Set-Clipboard -Value $publicUrl
        $copied = $true
        Write-Host "`n>>> COPIED TO CLIPBOARD: $publicUrl <<<`n" -ForegroundColor Green
    }
}