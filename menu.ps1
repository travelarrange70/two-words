function Show-Menu {
    Clear-Host
    Write-Host "--- TWO WORDS ENVIRONMENT MENU ---" -ForegroundColor Cyan
    Write-Host "1. Start Local Server (Node / Python)"
    Write-Host "2. Calibrate GPS Tools"
    Write-Host "3. Run Unity Batch Build"
    Write-Host "4. Fix / Sync MCP Configurations"
    Write-Host "5. Check Environment Health"
    Write-Host "Q. Exit"
    Write-Host ""
}

$ProjectPath = "C:\Users\x\Desktop\TwoWords"
$UnityExe    = "C:\Program Files\Unity\Hub\Editor\2022.3.51f1\Editor\Unity.exe"
$BeeArtifacts = Join-Path $ProjectPath "Library\Bee"
$LogsDir     = Join-Path $ProjectPath "Logs"
$LogFile     = Join-Path $LogsDir "UnityCompilationRun.log"

do {
    Show-Menu
    $selection = Read-Host "Select an option"

    switch ($selection) {
        "1" {
            Write-Host "`n=== Starting TwoWords Node/Vite Backend & Web Portal ===" -ForegroundColor Cyan
            
            if (-not (Test-Path $ProjectPath)) {
                Write-Error "Project path not found: $ProjectPath"
                Read-Host "Press Enter to return to menu..."
                break
            }

            Write-Host "Launching Vite development server..." -ForegroundColor Yellow
            Start-Job -ScriptBlock {
                param($path)
                Set-Location $path
                npm run dev
            } -ArgumentList $ProjectPath | Out-Null
            
            Start-Sleep -Seconds 3
            [System.Console]::WriteLine("[OK] Backend server process initiated.")

            $PortalUrl = "http://localhost:5173"
            Write-Host "Opening web portal at $PortalUrl ..." -ForegroundColor Green
            Start-Process $PortalUrl

            Read-Host "`nPress Enter to return to menu..."
        }
        "2" {
            Write-Host "`nCalibrating GPS Tools..." -ForegroundColor Yellow
            Read-Host "Press Enter to return to menu..."
        }
        "3" {
            Write-Host "`n=== Running Enhanced Unity Batch Build ===" -ForegroundColor Cyan
            
            if (-not (Test-Path $ProjectPath)) {
                Write-Error "Project path not found: $ProjectPath"
                Read-Host "Press Enter to return to menu..."
                break
            }
            if (-not (Test-Path $UnityExe)) {
                Write-Error "Unity Executable not found at $UnityExe"
                Read-Host "Press Enter to return to menu..."
                break
            }
            Write-Host "[OK] Project directory and Unity Editor verified." -ForegroundColor Green

            $ManifestPath = Join-Path $ProjectPath "Packages\manifest.json"
            if (Test-Path $ManifestPath) {
                $manifestContent = Get-Content -Path $ManifestPath -Raw
                if ($manifestContent -match "com\.cesium\.unity") {
                    Write-Host "[OK] Cesium for Unity package present." -ForegroundColor Green
                } else {
                    Write-Warning "[!] Missing com.cesium.unity in manifest.json. Adding dependency now..."
                    $manifestJson = $manifestContent | ConvertFrom-Json
                    $manifestJson.dependencies | Add-Member -NotePropertyName "com.cesium.unity" -NotePropertyValue "1.10.0" -Force
                    $manifestJson | ConvertTo-Json -Depth 10 | Set-Content -Path $ManifestPath -Encoding utf8
                    Write-Host "[OK] Automatically added com.cesium.unity." -ForegroundColor Green
                }
            }

            if (Test-Path $BeeArtifacts) {
                Write-Host "Clearing stale Unity Bee artifacts..." -ForegroundColor Yellow
                Remove-Item -Path $BeeArtifacts -Recurse -Force -ErrorAction SilentlyContinue
                Write-Host "[OK] Bee artifacts cleared." -ForegroundColor Green
            }

            if (-not (Test-Path $LogsDir)) {
                New-Item -ItemType Directory -Path $LogsDir | Out-Null
            }

            Write-Host "Launching Unity batch build..." -ForegroundColor Cyan
            $unityArgs = @(
                "-batchmode",
                "-quit",
                "-projectPath", "$ProjectPath",
                "-logFile", "$LogFile"
            )

            $process = Start-Process -FilePath $UnityExe -ArgumentList $unityArgs -Wait -PassThru

            if ($process.ExitCode -eq 0) {
                Write-Host "`n[SUCCESS] Unity batch build completed cleanly!" -ForegroundColor Green
            } else {
                Write-Error "`nBuild failed with exit code $($process.ExitCode)."
                Write-Host "Review log at: $LogFile" -ForegroundColor Yellow
            }
            
            Read-Host "`nPress Enter to return to menu..."
        }
        "4" {
            Write-Host "`nSyncing MCP Configurations..." -ForegroundColor Yellow
            Read-Host "Press Enter to return to menu..."
        }
        "5" {
            Write-Host "`nChecking Environment Health..." -ForegroundColor Yellow
            Read-Host "Press Enter to return to menu..."
        }
        "Q" {
            Write-Host "`nExiting TwoWords Environment Menu."
        }
        default {
            Write-Host "`nInvalid selection, please try again." -ForegroundColor Red
            Start-Sleep -Seconds 1
        }
    }
} while ($selection -ne "Q" -and $selection -ne "q")
