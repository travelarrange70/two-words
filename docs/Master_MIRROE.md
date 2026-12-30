<#
.SYNOPSIS
    Bounded Claude critique-and-fix loop + draft-looped mirror runner with SHA256-locked
    CLAUDE.md and MASTER_MIRROR.md (default), test gates, diff logging, git revert, and hard cap.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [ValidateRange(1, 50)]
    [int]$MaxIterations = 5,

    [Parameter(Mandatory = $true)]
    [string]$TestCommand,

    [Parameter(Mandatory = $false)]
    [string]$TasksFile = "TASKS.md",

    [Parameter(Mandatory = $false)]
    [string]$StateFile = "MIRROR_STATE.md",

    [Parameter(Mandatory = $false)]
    [string]$LogDir = ".mirror-logs",

    [Parameter(Mandatory = $false)]
    [string]$ProtectedFile = "CLAUDE.md",

    [Parameter(Mandatory = $false)]
    [string]$RubricFile = "MASTER_MIRROR.md",

    [Parameter(Mandatory = $false)]
    [string]$DraftMirrorFile = "MIRROR_DRAFT.md",

    [Parameter(Mandatory = $false)]
    [string]$DraftTargetFile = "",

    [Parameter(Mandatory = $false)]
    [ValidateRange(0, 10)]
    [int]$DraftLoops = 2,

    [Parameter(Mandatory = $false)]
    [switch]$StopOnFailure
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "git is not installed or not in PATH."
}
if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
    throw "claude CLI is not installed or not in PATH."
}

$gitRoot = (& git rev-parse --show-toplevel 2>$null)
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($gitRoot)) {
    throw "Current directory is not inside a git repository."
}
Set-Location $gitRoot

$status = (& git status --porcelain)
if (-not [string]::IsNullOrWhiteSpace($status)) {
    throw "Working tree is not clean. Commit or stash existing changes before running mirror-loop.ps1."
}

if (-not (Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}
if (-not (Test-Path $StateFile)) {
    Set-Content -Path $StateFile -Value "# MIRROR_STATE`nInitialized: $(Get-Date -Format 'o')`n" -Encoding UTF8
}

$runId = Get-Date -Format "yyyyMMdd-HHmmss"
$summaryLog = Join-Path $LogDir "run-$runId.log"

function Write-Log {
    param([string]$Message, [string]$Color = "Gray")
    $line = "[$(Get-Date -Format 'HH:mm:ss')] $Message"
    Add-Content -Path $summaryLog -Value $line -Encoding UTF8
    Write-Host $line -ForegroundColor $Color
}

function Invoke-TestGate {
    param([string]$Command, [string]$OutputFile)
    Write-Log "Running test gate: $Command" "Cyan"
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "powershell.exe"
    $psi.Arguments = "-NoProfile -ExecutionPolicy Bypass -Command `"& { $Command }`""
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false
    $psi.WorkingDirectory = $gitRoot

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()
    $stdout = $proc.StandardOutput.ReadToEnd()
    $stderr = $proc.StandardError.ReadToEnd()
    $proc.WaitForExit()

    $combined = "=== STDOUT ===`n$stdout`n=== STDERR ===`n$stderr`n=== EXIT CODE: $($proc.ExitCode) ==="
    Set-Content -Path $OutputFile -Value $combined -Encoding UTF8
    return [PSCustomObject]@{
        ExitCode = $proc.ExitCode
        Output   = $combined
    }
}

# Build SHA256 lock map for human-owned files (CLAUDE.md + MASTER_MIRROR.md by default)
$protectedLocks = @{}
foreach ($lockTarget in @($ProtectedFile, $RubricFile)) {
    if (-not [string]::IsNullOrWhiteSpace($lockTarget) -and (Test-Path $lockTarget)) {
        $protectedLocks[$lockTarget] = (Get-FileHash -Path $lockTarget -Algorithm SHA256).Hash
        Write-Log "Locked $lockTarget (SHA256=$($protectedLocks[$lockTarget].Substring(0, 12))...)" "DarkGray"
    }
}

function Test-ProtectedLocksIntact {
    param([hashtable]$Locks)
    foreach ($filePath in $Locks.Keys) {
        if (-not (Test-Path $filePath)) {
            return $filePath
        }
        $currentHash = (Get-FileHash -Path $filePath -Algorithm SHA256).Hash
        if ($currentHash -ne $Locks[$filePath]) {
            return $filePath
        }
    }
    return $null
}

function Revert-ToCheckpoint {
    param([string]$Checkpoint, [string]$Reason, [int]$Iteration)
    Write-Log "REVERT (iter $Iteration): $Reason -> $Checkpoint" "Red"
    & git reset --hard $Checkpoint | Out-Null
    & git clean -fd | Out-Null
    Add-Content -Path $StateFile -Value "- [iter $Iteration] REVERTED: $Reason" -Encoding UTF8
}

$rubricText = if (Test-Path $RubricFile) {
    Get-Content -Path $RubricFile -Raw
} else {
    "No $RubricFile found; enforce zero placeholders, scoped diff, and passing test gate."
}

function Invoke-DraftMirrorLoop {
    param(
        [int]$Iteration,
        [int]$Loops,
        [string]$MirrorFile,
        [string]$TargetFile,
        [string]$Checkpoint,
        [hashtable]$Locks,
        [string]$RubricBody
    )
    if ($Loops -le 0) { return $true }

    if (-not (Test-Path $MirrorFile)) {
        $seed = @"
# MIRROR_DRAFT
Purpose: Bounded draft-and-refine loop for scoped patches before test-gate commit.
Rules:
- Never modify $ProtectedFile or $RubricFile.
- Keep diffs minimal and concrete.
- Stop early with DRAFT_READY when no further improvements are needed.
"@
        Set-Content -Path $MirrorFile -Value $seed -Encoding UTF8
    }

    for ($d = 1; $d -le $Loops; $d++) {
        Write-Log "  [DraftMirror $Iteration.$d/$Loops] Drafting & critiquing via $MirrorFile..." "DarkCyan"
        $mirrorSpec = Get-Content -Path $MirrorFile -Raw
        $targetHint = if ([string]::IsNullOrWhiteSpace($TargetFile)) {
            "the files touched in the current working tree"
        } else {
            $TargetFile
        }

        $draftPrompt = @"
You are running a bounded DRAFT-LOOPED MIRROR pass ($d of $Loops) for iteration $Iteration.
Score and tighten the current changes against the locked constitution ($RubricFile) and mirror rules.
Do NOT modify $ProtectedFile or $RubricFile.
Target scope: $targetHint
If the draft is already clean and minimal, output EXACTLY: DRAFT_READY

LOCKED CONSTITUTION & RUBRIC ($RubricFile):
$RubricBody

MIRROR FILE ($MirrorFile):
$mirrorSpec

Current git diff:
$((& git diff 2>&1 | Out-String))
"@

        $draftOut = (& claude -p $draftPrompt 2>&1 | Out-String).Trim()
        $draftLog = Join-Path $LogDir "run-$runId-iter$Iteration-draft$d.txt"
        Set-Content -Path $draftLog -Value $draftOut -Encoding UTF8

        $entry = "`n## Iter $Iteration / Draft $d ($(Get-Date -Format 'o'))`n" + ($draftOut.Substring(0, [Math]::Min($draftOut.Length, 1500)))
        Add-Content -Path $MirrorFile -Value $entry -Encoding UTF8

        $violatedFile = Test-ProtectedLocksIntact -Locks $Locks
        if ($null -ne $violatedFile) {
            Revert-ToCheckpoint -Checkpoint $Checkpoint -Reason "protected file tampered during draft loop ($violatedFile)" -Iteration $Iteration
            return $false
        }

        if ($draftOut -match '\bDRAFT_READY\b') {
            Write-Log "  [DraftMirror $Iteration.$d] DRAFT_READY." "Green"
            break
        }
    }

    return $true
}

Write-Log "Starting mirror-loop (runId=$runId, maxIterations=$MaxIterations, draftLoops=$DraftLoops, rubric=$RubricFile)" "Green"

$baselineFile = Join-Path $LogDir "run-$runId-baseline-test.log"
$lastTest = Invoke-TestGate -Command $TestCommand -OutputFile $baselineFile
Write-Log "Baseline test exit code: $($lastTest.ExitCode)" $(if ($lastTest.ExitCode -eq 0) { "Green" } else { "Yellow" })

for ($i = 1; $i -le $MaxIterations; $i++) {
    Write-Log "===== Iteration $i / $MaxIterations =====" "Magenta"
    $checkpoint = (& git rev-parse HEAD).Trim()

    # --- PASS A: CRITIC (read-only, MASTER_MIRROR.md injected) ---
    $testTail = $lastTest.Output.Substring([Math]::Max(0, $lastTest.Output.Length - 2500))
    $criticPrompt = @"
You are the CRITIC pass (Iteration $i of $MaxIterations).
DO NOT modify any files.
Evaluate the repo, $StateFile, $TasksFile, and the latest test output strictly against the LOCKED CONSTITUTION & RUBRIC ($RubricFile) below.
Apply the Reference-First Upgrade Rule where relevant.
Output using the rubric's Critic Output Format (VERDICT, FAILED_GATES, ONE_FIX, TARGET_FILES).
If all gates pass and no tasks remain, include MIRROR_DONE.

LOCKED CONSTITUTION & RUBRIC ($RubricFile):
$rubricText

Latest test gate exit code: $($lastTest.ExitCode)
Latest test gate output (tail):
$testTail
"@

    Write-Log "Running Critic pass..." "Cyan"
    $criticPlan = (& claude -p $criticPrompt 2>&1 | Out-String).Trim()
    $criticFile = Join-Path $LogDir "run-$runId-iter$i-critic.txt"
    Set-Content -Path $criticFile -Value $criticPlan -Encoding UTF8

    if ($criticPlan -match '\bMIRROR_DONE\b' -and $lastTest.ExitCode -eq 0) {
        Write-Log "Critic signaled MIRROR_DONE with green test gate. Exiting loop cleanly." "Green"
        break
    }

    # --- PASS B: FIXER (scoped edit) ---
    $fixerPrompt = @"
You are the FIXER pass (Iteration $i of $MaxIterations).
Execute the exact ONE_FIX plan below. Skip explanations.
Rules:
1. Do NOT modify $ProtectedFile or $RubricFile.
2. Do NOT leave placeholders or TODOs.
3. Make only the minimal scoped edits needed for this single iteration.
4. Update $StateFile briefly with what you changed.

Plan:
$criticPlan
"@

    Write-Log "Running Fixer pass..." "Cyan"
    $fixerOutput = (& claude -p $fixerPrompt 2>&1 | Out-String).Trim()
    $fixerFile = Join-Path $LogDir "run-$runId-iter$i-fixer.txt"
    Set-Content -Path $fixerFile -Value $fixerOutput -Encoding UTF8

    $violatedFile = Test-ProtectedLocksIntact -Locks $protectedLocks
    if ($null -ne $violatedFile) {
        Revert-ToCheckpoint -Checkpoint $checkpoint -Reason "protected file modified after Fixer ($violatedFile)" -Iteration $i
        if ($StopOnFailure) { break }
        continue
    }

    # --- PASS C: DRAFT-LOOPED MIRROR ---
    $draftOk = Invoke-DraftMirrorLoop `
        -Iteration $i `
        -Loops $DraftLoops `
        -MirrorFile $DraftMirrorFile `
        -TargetFile $DraftTargetFile `
        -Checkpoint $checkpoint `
        -Locks $protectedLocks `
        -RubricBody $rubricText

    if (-not $draftOk) {
        if ($StopOnFailure) { break }
        continue
    }

    $diffContent = (& git diff 2>&1 | Out-String)
    $untracked = (& git ls-files --others --exclude-standard 2>&1 | Out-String)
    $diffFile = Join-Path $LogDir "run-$runId-iter$i.diff"
    Set-Content -Path $diffFile -Value "=== GIT DIFF ===`n$diffContent`n=== UNTRACKED ===`n$untracked" -Encoding UTF8

    if ([string]::IsNullOrWhiteSpace($diffContent) -and [string]::IsNullOrWhiteSpace($untracked)) {
        Write-Log "No file changes produced in iteration $i. Stopping." "Yellow"
        break
    }

    # --- TEST GATE ---
    $testFile = Join-Path $LogDir "run-$runId-iter$i-test.log"
    $lastTest = Invoke-TestGate -Command $TestCommand -OutputFile $testFile

    if ($lastTest.ExitCode -eq 0) {
        Write-Log "PASS: Iteration $i passed test gate. Committing changes." "Green"
        & git add -A
        & git commit -m "mirror: iteration $i passed test gate (run $runId)" | Out-Null
        Add-Content -Path $StateFile -Value "- [iter $i] PASS (diff: $diffFile, draftMirror: $DraftMirrorFile)" -Encoding UTF8
    } else {
        Revert-ToCheckpoint -Checkpoint $checkpoint -Reason "test gate exit $($lastTest.ExitCode) (diff: $diffFile)" -Iteration $i
        if ($StopOnFailure) {
            Write-Log "StopOnFailure enabled. Halting loop." "Red"
            break
        }
    }
}

Write-Log "mirror-loop finished. Summary log: $summaryLog" "Green"