import os
import re
from pathlib import Path
from datetime import datetime

# Folders to skip during the scan
IGNORE_DIRS = {
    ".git", ".vs", ".idea", ".venv", "venv", "__pycache__",
    "Library", "Temp", "Obj", "Logs", "UserSettings", "Build", "Builds", "node_modules"
}

def get_unity_build_scenes(root: Path) -> list[str]:
    build_settings = root / "ProjectSettings" / "EditorBuildSettings.asset"
    if not build_settings.exists():
        return []
    content = build_settings.read_text(encoding="utf-8", errors="ignore")
    scenes = re.findall(r"path:\s*(Assets/.*?\.unity)", content)
    enabled = re.findall(r"enabled:\s*(\d)", content)
    result = []
    for idx, scene in enumerate(scenes):
        status = "ENABLED" if idx < len(enabled) and enabled[idx] == "1" else "DISABLED"
        result.append(f"- `[{idx}]` `{scene}` ({status})")
    return result

def parse_csharp_file(filepath: Path) -> dict:
    content = filepath.read_text(encoding="utf-8", errors="ignore")
    classes = re.findall(r"(?:public|internal)?\s*(?:abstract|static|sealed)?\s*(?:class|struct|interface|enum)\s+(\w+)(?:\s*:\s*([\w\s,<>]+))?", content)
    public_vars = re.findall(r"(?:\[SerializeField\]\s*)?public\s+(?!class|struct|interface|enum|void|async|override|virtual|static)([\w<>.\[\]]+)\s+(\w+)\s*(?:=|;|\{)", content)
    methods = re.findall(r"public\s+(?:async\s+)?(?:Task<[\w<>]+>|Task|void|[\w<>.\[\]]+)\s+(\w+)\s*\(", content)
    return {
        "classes": classes,
        "vars": public_vars[:12],  # Keep top 12 state variables per file
        "methods": [m for m in methods if m not in {"Start", "Update", "Awake", "FixedUpdate", "OnEnable", "OnDisable"}][:10]
    }

def parse_python_file(filepath: Path) -> dict:
    content = filepath.read_text(encoding="utf-8", errors="ignore")
    classes = re.findall(r"^class\s+(\w+)", content, re.MULTILINE)
    functions = re.findall(r"^(?:async\s+)?def\s+(\w+)\s*\(", content, re.MULTILINE)
    routes = re.findall(r"@(?:app|router)\.(get|post|put|delete|websocket)\([\"'](.*?)[\"']\)", content)
    return {
        "classes": classes,
        "functions": [f for f in functions if not f.startswith("_")][:12],
        "routes": routes
    }

def build_tree(root: Path, max_depth: int = 3) -> list[str]:
    lines = []
    for current_root, dirs, files in os.walk(root):
        dirs[:] = sorted([d for d in dirs if d not in IGNORE_DIRS])
        rel_path = Path(current_root).relative_to(root)
        depth = 0 if rel_path == Path(".") else len(rel_path.parts)
        if depth > max_depth:
            dirs[:] = []
            continue
        indent = "  " * depth
        folder_name = root.name if rel_path == Path(".") else rel_path.name
        lines.append(f"{indent}- **{folder_name}/**")
        for f in sorted(files):
            if f.endswith((".cs", ".py", ".md", ".json", ".yaml", ".yml", ".unity")):
                lines.append(f"{indent}  - `{f}`")
    return lines

def generate_soul_doc(project_root: str = "."):
    root = Path(project_root).resolve()
    output_file = root / "PROJECT_SOUL.md"

    scenes = get_unity_build_scenes(root)
    cs_files = []
    py_files = []
    existing_docs = []

    for current_root, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
        for f in sorted(files):
            full_path = Path(current_root) / f
            if f == "extract_project_soul.py" or f == "PROJECT_SOUL.md":
                continue
            if f.endswith(".cs"):
                cs_files.append(full_path)
            elif f.endswith(".py"):
                py_files.append(full_path)
            elif f.upper() in {"CLAUDE.MD", "AGENTS.MD", "CONSCIENCE.MD", "README.MD", "CONTEXT.MD"}:
                existing_docs.append(full_path.relative_to(root))

    out = [
        f"# PROJECT SOUL & ARCHITECTURE DNA",
        f"*Auto-generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} from `{root.name}`*\n",
        "## 1. AI Guardrails (Read First)",
        "- **Do Not Overwrite Working Core Systems:** Treat listed C# Managers, GPS Anchors, and Python Bridges as production DNA unless explicitly asked to refactor.",
        "- **Preserve 2D/3D State Separation:** Keep habit tracking, idle timers, and social state decoupled from 3D GPS scene rendering.",
        "- **Additive Development:** Build new features as modular scripts or endpoints that hook into existing managers.\n",
        "## 2. Existing Context & Rule Files"
    ]

    if existing_docs:
        out.extend([f"- `{doc}`" for doc in existing_docs])
    else:
        out.append("- *No root markdown rule files found.*")

    out.append("\n## 3. Unity Build Scenes (Entry Points)")
    if scenes:
        out.extend(scenes)
    else:
        out.append("- *No `EditorBuildSettings.asset` found (or no scenes added to Build Settings yet).*")

    out.append("\n## 4. Unity C# Core Scripts (2D/3D, GPS, Pirate & Idle Systems)")
    for cs in cs_files:
        rel = cs.relative_to(root)
        info = parse_csharp_file(cs)
        if not info["classes"] and not info["vars"]:
            continue
        out.append(f"\n### `{rel}`")
        for cls_name, base_cls in info["classes"]:
            base_str = f" : `{base_cls.strip()}`" if base_cls.strip() else ""
            out.append(f"- **Type:** `{cls_name}`{base_str}")
        if info["vars"]:
            vars_fmt = ", ".join([f"`{t} {n}`" for t, n in info["vars"]])
            out.append(f"- **State/Fields:** {vars_fmt}")
        if info["methods"]:
            methods_fmt = ", ".join([f"`{m}()`" for m in info["methods"]])
            out.append(f"- **Public Methods:** {methods_fmt}")

    out.append("\n## 5. Python Backend, Bridge & Automation Scripts")
    for py in py_files:
        rel = py.relative_to(root)
        info = parse_python_file(py)
        out.append(f"\n### `{rel}`")
        if info["routes"]:
            routes_fmt = ", ".join([f"`{m.upper()} {path}`" for m, path in info["routes"]])
            out.append(f"- **API Endpoints:** {routes_fmt}")
        if info["classes"]:
            out.append(f"- **Classes:** {', '.join([f'`{c}`' for c in info['classes']])}")
        if info["functions"]:
            out.append(f"- **Functions:** {', '.join([f'`{fn}()`' for fn in info['functions']])}")

    out.append("\n## 6. High-Level Directory Map")
    out.extend(build_tree(root, max_depth=3))

    output_file.write_text("\n".join(out), encoding="utf-8")
    print(f"Done! Extracted {len(cs_files)} C# scripts and {len(py_files)} Python files into:\n{output_file}")

if __name__ == "__main__":
    generate_soul_doc()
