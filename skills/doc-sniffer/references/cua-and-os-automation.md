# Computer Use Agents (CUA) & OS Desktop Automation Reference Pack

Use this pack when building OS-level Computer Use Agents, Windows GUI automation harnesses, or visual grounding pipelines.

## 1. Local First Checks
- Inspect target desktop applications before automating:
  - `node "<skill_dir>/scripts/probe-local.js" app "<appDir>"` (detects Qt6, CEF, Electron, WinUI, .NET/WPF, DirectX/OpenGL).
- Check local Python/PowerShell automation packages:
  - `uiautomation`, `pywinauto`, `pyautogui`, `pynput`, `mss`, `Pillow`, `pywin32`, `comtypes`, `playwright`.

## 2. Fast Cloud Sniff Targets
- **CUA Grounding & Benchmarks**:
  - `node "<skill_dir>/scripts/sniff.js" "OSWorld computer use agent GUI grounding" arxiv --sort=date`
  - `node "<skill_dir>/scripts/sniff.js" "microsoft/OmniParser" github`
  - `node "<skill_dir>/scripts/sniff.js" "UI-TARS" hf`
- **Model Provider Computer Use APIs (`search_web`)**:
  - Gemini Computer Use / Multimodal Live / Function Calling: `site:ai.google.dev`
  - OpenAI / Anthropic Computer Use specs & coordinate scaling: `site:platform.openai.com`, `site:docs.anthropic.com`
- **Windows Automation Packages**:
  - `node "<skill_dir>/scripts/sniff.js" "uiautomation" pypi` / `"pywinauto"` / `"mss"` / `"pyautogui"`

## 3. High-Risk OS Automation Pitfalls (Windows 10/11)
- **DPI Awareness Mismatch (Top Bug)**: Without calling `SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)` before querying screen/window coordinates, 125%/150%/200% Windows display scaling causes every mouse click to miss by the scale factor!
- **UIPI (User Interface Privilege Isolation)**: A non-elevated process cannot send `SendInput` or inspect UIA controls of an elevated (Administrator) window. Check elevation mismatch instead of retrying clicks.
- **UIA vs Vision Hybrid**: Electron/CEF/Qt apps sometimes expose partial UIA trees unless accessibility is enabled (`--force-renderer-accessibility`); DirectX/OpenGL/DCC viewports (Blender, UE5, games) have no internal UIA nodes and require screenshot + Set-of-Mark (SoM) / vision grounding or native RPC/MCP.
- **Multi-Monitor Negative Coordinates**: Secondary displays placed left/above the primary monitor have negative `x`/`y` coordinates; always normalize against `SM_XVIRTUALSCREEN`, `SM_YVIRTUALSCREEN`, `SM_CXVIRTUALSCREEN`, `SM_CYVIRTUALSCREEN`.
