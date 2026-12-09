$ErrorActionPreference = "Stop"
$root = Get-Location

Write-Host "=== 1. Checking vite.config.* ==="
$viteCfg = Get-ChildItem -Path $root -Depth 2 -Filter "vite.config.*" | Select-Object -First 1
if ($viteCfg) {
    Write-Host "Found $($viteCfg.Name):"
    Get-Content $viteCfg.FullName
} else {
    Write-Warning "No vite.config.* found at depth <= 2."
}

Write-Host "`n=== 2. Locating HUD & AR UI Definitions ==="
$uiFiles = Get-ChildItem -Path $root -Recurse -File -Include @("*.ts", "*.tsx", "*.js", "*.jsx", "*.html") | Where-Object {
    $_.FullName -notmatch "\\(node_modules|dist|\.git)\\"
}
Select-String -Path $uiFiles.FullName -Pattern "TWO WORDS COMPASS|Live Quests|AR NOT SUPPORTED|TwoWordsQuestHud|Change Two Words|Live AR|3D / 2D View" -SimpleMatch |
    Select-Object Path, LineNumber, Line | Format-Table -AutoSize

Write-Host "`n=== 3. Restarting Pirate GPS Server (Port 3001) ==="
$serverFile = Get-ChildItem -Path $root -Recurse -Filter "pirateServer.js" | Where-Object {
    $_.FullName -notmatch "\\(node_modules|dist|\.git)\\"
} | Select-Object -First 1

if ($serverFile) {
    $existing = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
    if ($existing) {
        $existing | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object {
            Write-Host "Stopping existing process on port 3001 (PID $_)..."
            Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
        }
        Start-Sleep -Milliseconds 600
    }
    Write-Host "Starting $($serverFile.FullName) in background..."
    Start-Process -FilePath "node" -ArgumentList "`"$($serverFile.FullName)`"" -WorkingDirectory $root -WindowStyle Hidden
    Start-Sleep -Seconds 2
} else {
    Write-Warning "pirateServer.js not found."
}

Write-Host "`n=== 4. Running Live API Smoke Tests ==="
$endpoints = @(
    @{ Method = "GET";  Url = "http://localhost:3001/api/gps/lock";      Body = $null },
    @{ Method = "POST"; Url = "http://localhost:3001/api/gps/calibrate"; Body = '{"heading":0}' },
    @{ Method = "POST"; Url = "http://localhost:3001/api/ambitions";     Body = '{"word1":"ocean","word2":"focus"}' },
    @{ Method = "GET";  Url = "http://localhost:8000/api/gps/lock";      Body = $null }
)

foreach ($ep in $endpoints) {
    try {
        if ($ep.Body) {
            $res = Invoke-RestMethod -Uri $ep.Url -Method $ep.Method -ContentType "application/json" -Body $ep.Body -TimeoutSec 5
        } else {
            $res = Invoke-RestMethod -Uri $ep.Url -Method $ep.Method -TimeoutSec 5
        }
        Write-Host "[PASS] $($ep.Method) $($ep.Url) -> $($res | ConvertTo-Json -Compress)" -ForegroundColor Green
    } catch {
        Write-Host "[FAIL] $($ep.Method) $($ep.Url) -> $($_.Exception.Message)" -ForegroundColor Red
    }
}
