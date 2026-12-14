# 1. Clear npm cache to resolve stale registry metadata
Write-Host "Clearing npm cache..." -ForegroundColor Cyan
npm cache clean --force

# 2. Test fetching the correct MCP SQLite package
Write-Host "Testing access to @modelcontextprotocol/server-sqlite..." -ForegroundColor Cyan
try {
    npx -y @modelcontextprotocol/server-sqlite --help
    Write-Host "Successfully accessed official package!" -ForegroundColor Green
} catch {
    Write-Host "Official package failed. Trying fallback community package..." -ForegroundColor Yellow
    # Fallback to mcp-server-sqlite if scope resolution fails on your setup
    npx -y mcp-server-sqlite --help
}

# 3. Output correct Claude Desktop / Client Configuration snippet
Write-Host "`nAdd this configuration to your claude_desktop_config.json:" -ForegroundColor Sun
@'
{
  "mcpServers": {
    "sqlite": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-sqlite",
        "--db-path",
        "C:\\path\\to\\your\\database.db"
      ]
    }
  }
}
'@ | Write-Host -ForegroundColor LightGreen