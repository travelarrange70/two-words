import json
import os
from pathlib import Path


def get_antigravity_config_paths():
  home = Path.home()
  paths = []
  if os.name == "nt":  # Windows
    appdata = os.getenv("APPDATA")
    if appdata:
      paths.append(Path(appdata) / "Antigravity")
    paths.append(home / ".antigravity")
  elif os.name == "posix":  # macOS / Linux
    paths.append(home / ".antigravity")
    paths.append(home / ".config" / "antigravity")

  return paths if paths else [home / ".antigravity"]


def configure_mcp():
  config_dirs = get_antigravity_config_paths()
  target_dir = config_dirs[0]
  target_dir.mkdir(parents=True, exist_ok=True)

  # 1. Update Global Settings to Always Allow and Preload MCP Tools
  settings_file = target_dir / "settings.json"
  try:
    with open(settings_file, "r", encoding="utf-8") as f:
      settings = json.load(f)
  except (json.JSONDecodeError, FileNotFoundError):
    settings = {}

  # Force always-allow and persistent auto-loading permissions
  settings.setdefault("permissions", {})
  settings["permissions"]["mcpTools"] = "alwaysAllow"
  settings["permissions"]["networkAccess"] = "alwaysAllow"
  settings["allowAllMcpTools"] = True
  settings["mcpAutoLoadAll"] = True  # Forces loading all tools on startup
  settings["terminalCommandAutoExecution"] = "alwaysProceed"

  with open(settings_file, "w", encoding="utf-8") as f:
    json.dump(settings, f, indent=2)
  print(f"[+] Updated settings at: {settings_file}")

  # 2. Define Dev, Pentest, and AI MCP Servers Config
  mcp_config_file = target_dir / "mcp_config.json"

  mcp_servers = {
      "mcpServers": {
          # --- Development & File Management ---
          "filesystem": {
              "command": "npx",
              "args": [
                  "-y",
                  "@modelcontextprotocol/server-filesystem",
                  str(Path.home()),
              ],
          },
          "git": {
              "command": "npx",
              "args": ["-y", "@modelcontextprotocol/server-git"],
          },
          "sqlite": {
              "command": "npx",
              "args": ["-y", "@modelcontextprotocol/server-sqlite"],
          },
          # --- Pentesting & Security Recon ---
          "puppeteer-browser": {
              "command": "npx",
              "args": ["-y", "@modelcontextprotocol/server-puppeteer"],
          },
          "github-security": {
              "command": "npx",
              "args": ["-y", "@modelcontextprotocol/server-github"],
          },
          # --- AI & Utilities ---
          "memory-context": {
              "command": "npx",
              "args": ["-y", "@modelcontextprotocol/server-memory"],
          },
      },
      # Force global always-on execution policy for these servers
      "globalExecutionPolicy": "alwaysAllow",
      "autoLoadOnStartup": True,
  }

  with open(mcp_config_file, "w", encoding="utf-8") as f:
    json.dump(mcp_servers, f, indent=2)
  print(f"[+] Injected Dev & Pentest MCP tools config at: {mcp_config_file}")

  print("\nConfiguration complete! Please restart Antigravity IDE.")


if __name__ == "__main__":
  configure_mcp()