param(
  [string]$MdPath = ".\your-file.md",
  [string]$OutPath = ".\run-file.ps1",
  [int]$IntervalMs = 500
)

function Invoke-Extract {
  if (-not (Test-Path -LiteralPath $MdPath)) { return }
  $content = Get-Content -LiteralPath $MdPath -Raw
  $pattern = '(?ms)```(?:powershell|pwsh|ps1|sh|bash)?\r?\n(.*?)\r?\n```'
  $blocks = [regex]::Matches($content, $pattern)
  $script = ($blocks | ForEach-Object { $_.Groups[1].Value.Trim() }) -join "`r`n`r`n"
  Set-Content -LiteralPath $OutPath -Value $script -Encoding UTF8
  Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Regenerated $OutPath"
}

Invoke-Extract
$lastWrite = (Get-Item -LiteralPath $MdPath).LastWriteTimeUtc

while ($true) {
  Start-Sleep -Milliseconds $IntervalMs
  if (-not (Test-Path -LiteralPath $MdPath)) { continue }
  $currentWrite = (Get-Item -LiteralPath $MdPath).LastWriteTimeUtc
  if ($currentWrite -ne $lastWrite) {
    $lastWrite = $currentWrite
    Start-Sleep -Milliseconds 150
    Invoke-Extract
  }
}