# Doc Sniffer & Anti-Obsolescence Guard (`doc-sniffer-guard` v1.9.0)

**Two-Lane Antigravity Plugin: Fast Web Sniff (SOTA / Academic / AI / Education) + Full Engineering Sniff (Universal Core & On-Demand Packs)**

---

## Overview

`doc-sniffer-guard` combines an ultra-slim always-on rule (`rules/AGENTS.md`, <= 1 KB) with a **two-lane** anti-obsolescence architecture (zero hooks, zero extra MCP schema overhead, orthogonal to `codex-gemini-forge` and `quota-guard`):

1. **Lane A — Fast Web Sniff (Zero Local Script Overhead)**: Triggers a focused `search_web` (or `sniff.js arxiv/hf/github`) before answering from stale training memory on time-sensitive/evolving topics—SOTA algorithms, academic papers, AI/LLM releases, modern 3D methods, tech comparisons, and modern tech education.
2. **Lane B — Full Engineering Sniff (Universal Core + Specialized Packs)**:
   - `references/universal-stack-protocol.md` (domain-agnostic 4-step verification loop)
   - `scripts/probe-local.js` (`project` auto-detects 15+ ecosystems & optional `.agents/doc-sniffer.local.md`; `grep` searches any local SDK/source without requiring `rg`; `env` discovers tools across custom drives & Windows Registry; `app` fingerprints desktop app runtimes)
   - `scripts/sniff.js` (10-source cloud probe: `npm`, `pypi`, `maven`, `crates`, `nuget`, `go`, `pub`, `github`, `arxiv`, `hf`)
   - On-demand specialized packs (0 tokens when unused) for ML/Gemini, UE5/VS2022, Blender/3ds Max/Daz/3D Assets/ComfyUI, Desktop IPC, Java/Web UI, and Ops, plus optional workspace-local `.agents/doc-sniffer.local.md`.

---

## Directory Structure

```text
doc-sniffer-guard/
├── plugin.json                              # Antigravity plugin manifest (v1.9.0)
├── README.md
├── rules/
│   └── AGENTS.md                            # Ultra-slim always-on rule (<= 1 KB)
└── skills/
    └── doc-sniffer/
        ├── SKILL.md                         # Universal + specialized routing & 5-phase workflow
        ├── scripts/
        │   ├── sniff.js                     # 10-source CLI: npm/pypi/maven/crates/nuget/go/pub/github/arxiv/hf
        │   └── probe-local.js               # Read-only local project / grep / env / ue5 / app probe
        └── references/
            ├── universal-stack-protocol.md  # Universal Core playbook for ANY unlisted language/tool
            ├── ml-research-and-genai.md     # AI Scientist ML stack (PyTorch 2.8/Triton 3.3/FA4/NVFP4/GSPO/vLLM V1) + Gemini API
            ├── scientific-sim-and-hpc.md    # Multi-physics solvers (Warp 1.20/Newton/MuJoCo 4.2/DOLFINx 0.12/OpenMM 8.6/Cantera 3.2), NIST
            ├── ue5-and-cpp-vs2022.md        # UE 5.5-5.8 (Substrate/Nanite Foliage/MegaLights/Interchange) + VS2022/vcpkg
            ├── game-engines-and-re-tools.md # Godot/Unity/UE5 gameplay frameworks & Kaitai/Ghidra/USD/glTF
            ├── dcc-and-comfyui.md           # Blender 4-5.3 (5.2 LTS/Vulkan/3DGS)/3dsMax/Daz + 3D assets + ComfyUI/LLM drawing
            ├── desktop-app-frameworks-ipc.md# Desktop assistant framework probe & UIA/IPC
            ├── cua-and-os-automation.md     # OS-level CUA grounding (OmniParser/UIA/DPI/SendInput)
            ├── edu-curriculum-and-edtech.md # China MOE/PEP/NEEA syllabi, pyKT/IRT, SymPy verification
            ├── java-and-web-ui.md           # Java 17/21+ Spring/JavaFX + modern Web/Electron/Tauri
            ├── fullstack-db-and-testing.md  # Full-stack DB/ORM/Auth/Playwright/Vitest/FastAPI
            ├── deploy-and-ops.md            # Docker/Compose/K8s/Nginx/Caddy/systemd/CI
            ├── breaking-changes-guide.md    # Cross-ecosystem breaking-change checklist
            └── search-patterns.md           # Official-site query templates
```

---

## Installation & Updates (No Restart Required)

Antigravity automatically discovers and hot-loads the plugin for the next turn.

### Option 1: Git (Recommended for Easy Updates)

**Windows (PowerShell)**
```powershell
# Install
git clone https://github.com/2wm4/doc-sniffer-guard.git "$env:USERPROFILE\.gemini\config\plugins\doc-sniffer-guard"

# Update
git -C "$env:USERPROFILE\.gemini\config\plugins\doc-sniffer-guard" pull
```

**macOS / Linux**
```bash
# Install
git clone https://github.com/2wm4/doc-sniffer-guard.git ~/.gemini/config/plugins/doc-sniffer-guard

# Update
git -C ~/.gemini/config/plugins/doc-sniffer-guard pull
```

### Option 2: ZIP Download (Offline Copy)

Click **Code → Download ZIP** on GitHub, extract it, and place the `doc-sniffer-guard` folder (containing `plugin.json` directly inside) into:
- **Windows**: `%USERPROFILE%\.gemini\config\plugins\doc-sniffer-guard`
- **macOS / Linux**: `~/.gemini/config/plugins/doc-sniffer-guard`

## Enable, Disable & Uninstall

- **Toggle**: Open **Customizations** in Antigravity and toggle **Doc Sniffer & Anti-Obsolescence Guard** live.
- **Uninstall**: Uninstall from Customizations, or delete the `doc-sniffer-guard` directory above.
