# Define target files and timestamped backup folder
$TargetFiles = @("AGENTS.md", "CONSCIENCE.md")
$BackupDir = ".agent_backups\$(Get-Date -Format 'yyyyMMdd_HHmmss')"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# The architectural directive block to append
$DirectiveBlock = @"

---
## ACTIVE FEATURE DIRECTIVE: 6-DOF Underwater & Real-Time Geolocation Exploration
*Added: $(Get-Date -Format 'yyyy-MM-dd HH:mm')*

### Strict Guardrails
1. **Never Overwrite Existing Systems:** Do not delete, stub out, or replace existing boat controllers, map scripts, or UI handlers. Extend via modular scripts (`GeoLocationAnchor`, `Submerged6DOFMode`).
2. **Sequential Execution Only:** Complete, compile, and verify one Subtask at a time before moving to the next.
3. **Read-Only First:** Always inspect existing files and propose exact file paths before modifying or creating code.

### Multi-Agent Execution Roadmap
- **UNIT 1 [Agent 1 - Geo-Spatial]:** Build `GeoLocationAnchor` (live GPS + Editor override for `37.8719, -122.2731` Berkeley & global coords), lock world origin `(0,0,0)` to GPS, and stream 3D buildings/streets with mesh colliders beneath the ocean plane.
- **UNIT 2 [Agent 3 - Shaders/Visuals]:** Configure translucent ocean surface shader above city elevation so streets/buildings are visible from the surface, plus underwater camera fog/lighting transition below the water Y-level.
- **UNIT 3 [Agent 2 - 6-DOF Physics]:** Bind `I` key to toggle `SurfaceBoatMode` <-> `Submerged6DOFMode` with smooth dive buoyancy, 6-DOF controls (surge, sway, heave, pitch, yaw, roll), and street-level collision tuning.
- **UNIT 4 [Agent 4 - QA/Audit]:** Verify zero compiler errors, audit `git diff` to guarantee no existing features were altered or removed, and output a test checklist.
"@

# Backup existing files and append the directive safely
foreach ($File in $TargetFiles) {
    if (Test-Path $File) {
        Copy-Item $File "$BackupDir\$File.bak"
        $CurrentContent = Get-Content $File -Raw
        if ($CurrentContent -notmatch "ACTIVE FEATURE DIRECTIVE: 6-DOF Underwater") {
            Add-Content -Path $File -Value $DirectiveBlock -Encoding UTF8
            Write-Host "[UPDATED] Appended 6-DOF directive to $File (backup saved to $BackupDir)" -ForegroundColor Green
        } else {
            Write-Host "[SKIPPED] Directive already exists in $File" -ForegroundColor Yellow
        }
    } else {
        Set-Content -Path $File -Value $DirectiveBlock.TrimStart() -Encoding UTF8
        Write-Host "[CREATED] Created $File with 6-DOF directive" -ForegroundColor Cyan
    }
}
