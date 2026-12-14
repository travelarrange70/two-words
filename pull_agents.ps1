#!/usr/bin/env bash
set -euo pipefail

# 1. Define target directories for Antigravity and Claude
ANTIGRAVITY_DIR="$HOME/.gemini/antigravity/skills"
CLAUDE_DIR="$HOME/.claude/skills"
TEMP_DIR=$(mktemp -d)

# 2. Define domain keywords to filter relevant agents/skills
KEYWORDS="code|coding|dev|debug|architect|pentest|security|hack|vuln|exploit|burp|owasp|math|calc|algorithm|stats|language|translate|nlp|grammar|lint|write|research|osint|reason"

echo "Creating local Antigravity and Claude agent directories..."
mkdir -p "$ANTIGRAVITY_DIR" "$CLAUDE_DIR"

echo "Cloning Agentic Awesome Skills repository..."
git clone --depth 1 https://github.com "$TEMP_DIR/repo"

echo "Filtering and installing matching agents (Coding, Pentesting, Math, Language, Research)..."
COUNT=0

# Locate all skill folders containing SKILL.md
find "$TEMP_DIR/repo" -type f -name "SKILL.md" | while read -r skill_file; do
    skill_folder=$(dirname "$skill_file")
    skill_name=$(basename "$skill_folder")

    # Check if folder name or SKILL.md description matches our target domains
    if echo "$skill_name" | grep -iqE "$KEYWORDS" || head -n 20 "$skill_file" | grep -iqE "$KEYWORDS"; then
        cp -rn "$skill_folder" "$ANTIGRAVITY_DIR/"
        cp -rn "$skill_folder" "$CLAUDE_DIR/"
        echo "  [+] Installed: $skill_name"
        COUNT=$((COUNT + 1))
    fi
done

# Clean up temporary clone
rm -rf "$TEMP_DIR"

echo "Done! Filtered agents synced to:"
echo "  - Antigravity: $ANTIGRAVITY_DIR"
echo "  - Claude:      $CLAUDE_DIR"
