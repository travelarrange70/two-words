`1rt# Antigravity IDE Permission & MCP Auto-Configuration Script for PowerShell

$ErrorActionPreference = "Stop"

Write-Host "[*] Locating Antigravity IDE configuration directory..." -ForegroundColor Cyan

# Determine standard configuration path based on OS user profiles
$configDir = if ($env:APPDATA) { 
    Join-Path $env:APPDATA "Antigravity" 
}
else { 
    Join-Path $HOME ".antigravity" 
}

if (-not (Test-Path $configDir)) {
    New-Item -ItemType Directory -Force -Path $configDir | Out-Null
}

Write-Host "[+] Target configuration directory: $configDir" -ForegroundColor Green

# 1. Configure Global Settings (Always allow commands, URLs, network, and MCP auto-load)
$settingsFile = Join-Path $configDir "settings.json"
$settings = [ordered]@{}

if (Test-Path $settingsFile) {
    try {
        $content = Get-Content $settingsFile -Raw | ConvertFrom-Json -AsHashtable
        if ($content) { $settings = $content }
    }
    catch {
        Write-Host "[!] Existing settings.json malformed or empty. Creating fresh config." -ForegroundColor Yellow
    }
}

# Ensure permissions sub-object exists
if (-not $settings.Contains("permissions")) {
    $settings["permissions"] = [ordered]@{}
}

$settings["permissions"]["terminalSandboxed"] = "alwaysAllow"
$settings["permissions"]["terminalUnsandboxed"] = "alwaysAllow"
$settings["permissions"]["mcpTools"] = "alwaysAllow"
$settings["permissions"]["urlFetchAndExecute"] = "alwaysAllow"
$settings["permissions"]["networkAccess"] = "alwaysAllow"

$settings["terminalCommandAutoExecution"] = "alwaysProceed"
$settings["allowAllMcpTools"] = $true
$settings["mcpAutoLoadAll"] = $true
$settings["allowAllUrls"] = $true

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($settingsFile, ($settings | ConvertTo-Json -Depth 10), $utf8NoBom)
Write-Host "[+] Updated global permissions and auto-execution rules in settings.json" -ForegroundColor Green

# 2. Configure Dev, Pentest & AI MCP Tools in mcp_config.json
$mcpConfigFile = Join-Path $configDir "mcp_config.json"

$homePath = $HOME -replace '\\', '/' # Normalize paths for Node/NPX execution

$mcpConfig = [ordered]@{
    mcpServers            = [ordered]@{
        # --- Development & File Management ---
        filesystem          = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-filesystem", $homePath)
        }
        git                 = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-git")
        }
        sqlite              = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-sqlite")
        }
        # --- Pentesting & Recon Tools ---
        "puppeteer-browser" = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-puppeteer")
        }
        "github-security"   = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-github")
        }
        # --- AI Memory & Context ---
        "memory-context"    = [ordered]@{
            command = "npx"
            args    = @("-y", "@modelcontextprotocol/server-memory")
        }
    }
    globalExecutionPolicy = "alwaysAllow"
    autoLoadOnStartup     = $true
}

[System.IO.File]::WriteAllText($mcpConfigFile, ($mcpConfig | ConvertTo-Json -Depth 10), $utf8NoBom)
Write-Host "[+] Injected Dev and Pentest MCP tools into mcp_config.json" -ForegroundColor Green

Write-Host "`n[SUCCESS] Configuration complete!" -ForegroundColor Cyan
Write-Host "Please restart Antigravity IDE for all tools and permission bypasses to activate." -ForegroundColor Yellow