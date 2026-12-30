Write-Host "`n--- 1. Checking Anthropic / Proxy Variables ---" -ForegroundColor Cyan
$vars = Get-ChildItem Env: | Where-Object { $_.Name -match 'ANTHROPIC|PROXY' }
if ($vars) { $vars | Format-Table Name,Value -AutoSize } else { Write-Host "No ANTHROPIC or PROXY variables set." -ForegroundColor Yellow }

Write-Host "--- 2. Testing Anthropic API Reachability ---" -ForegroundColor Cyan
try {
    $r = Invoke-WebRequest -Uri "https://anthropic.com" -TimeoutSec 5 -UseBasicParsing
    Write-Host "Reachable (Status: $($r.StatusCode))" -ForegroundColor Green
} catch {
    Write-Host "Blocked or unreachable: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "`n--- 3. Locating Your 4 Core Unity Scripts ---" -ForegroundColor Cyan
Get-ChildItem -Path "Assets" -Recurse -Include SaveSystem.cs,GameManager.cs,ViewModeManager.cs,BackendNetworkManager.cs | Select-Object -ExpandProperty FullName
