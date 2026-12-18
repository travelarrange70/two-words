param(
    [double]$Lat = 37.8715,
    [double]$Lon = -122.2730,
    [int]$Radius = 300,
    [string]$LocalApi = "http://127.0.0.1:3001/api/buildings"
)

$ErrorActionPreference = "Stop"

Write-Host "`n=== 1. Testing Local /api/buildings ===" -ForegroundColor Cyan
$localUrl = "${LocalApi}?lat=${Lat}&lon=${Lon}&radius=${Radius}"
try {
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $localRes = Invoke-RestMethod -Uri $localUrl -Method Get -TimeoutSec 15
    $sw.Stop()

    $items = if ($localRes.buildings) { $localRes.buildings } elseif ($localRes -is [array]) { $localRes } else { @($localRes) }
    Write-Host "HTTP 200 OK ($($sw.ElapsedMilliseconds)ms) | Count: $($items.Count)" -ForegroundColor Green

    if ($items.Count -gt 0) {
        $items | Select-Object -First 3 | Format-List
        $sampleJson = $items | ConvertTo-Json -Depth 4
        if ($sampleJson -match "Oakland" -and ($Lat -gt 37.85)) {
            Write-Host "WARNING: Response looks like the Oakland fallback dataset!" -ForegroundColor Yellow
        }
    }
} catch {
    Write-Host "FAILED calling $localUrl : $($_.Exception.Message)" -ForegroundColor Red
}
