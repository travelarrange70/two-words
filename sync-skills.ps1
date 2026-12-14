$ErrorActionPreference = "Stop"

# 1. Define target directories and temporary folder
$RepoUrl = "https://github.com/<owner>/<repo>.git"
$AntigravityDir = Join-Path $HOME ".gemini\antigravity\skills"
$ClaudeDir = Join-Path $HOME ".claude\skills"
$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("skills_sync_" + [System.Guid]::NewGuid().ToString("N"))

# 2. Define domain keywords to filter relevant agents/skills
$Keywords = "code|coding|dev|debug|architect|pentest|security|hack|vuln|exploit|burp|owasp|math|calc|algorithm|stats|language|translate|nlp|grammar|lint|write|research|osint|reason"

Write-Host "Creating local Antigravity and Claude agent directories..."
New-Item -ItemType Directory -Force -Path $AntigravityDir, $ClaudeDir, $TempDir | Out-Null

try {
    $ClonePath = Join-Path $TempDir "repo"
    Write-Host "Cloning skills repository..."
    git clone --depth 1 $RepoUrl $ClonePath

    Write-Host "Filtering and installing matching agents..."
    $Count = 0

    Get-ChildItem -Path $ClonePath -Filter "SKILL.md" -File -Recurse | ForEach-Object {
        $SkillFile = $_.FullName
        $SkillFolder = $_.Directory.FullName
        $SkillName = $_.Directory.Name

        $TopLines = (Get-Content -Path $SkillFile -TotalCount 20) -join "`n"
        $Matched = ($SkillName -imatch $Keywords) -or ($TopLines -imatch $Keywords)

        if ($Matched) {
            Copy-Item -Path $SkillFolder -Destination $AntigravityDir -Recurse -Force
            Copy-Item -Path $SkillFolder -Destination $ClaudeDir -Recurse -Force
            Write-Host "  [+] Installed: $SkillName"
            $Count++
        }
    }

    Write-Host "Installed $Count matching skills."
}
finally {
    if (Test-Path -Path $TempDir) {
        Remove-Item -Path $TempDir -Recurse -Force
    }
}

Write-Host "Done! Filtered agents synced to:"
Write-Host "  - Antigravity: $AntigravityDir"
Write-Host "  - Claude:      $ClaudeDir"