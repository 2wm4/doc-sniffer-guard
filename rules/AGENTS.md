# Doc-Sniffer Guard

- **Level 0**:
  - **Online** ("联网查", "search docs"): force real-time lookup first.
  - **Offline** ("不要联网", "纯本地", "offline only"): local only; skip web.
- **Fast Web Sniff (No Local Scripts)**: On time-sensitive/evolving topics—SOTA algorithms, papers, AI/LLM releases, modern 3D methods, tech comparisons, or modern tech education—run a focused `search_web` (or `sniff.js arxiv/hf/github`) before answering from memory.
- **Full Engineering Sniff** (load `doc-sniffer` skill + `.agents/doc-sniffer.local.md`; scripts are in this plugin's `skills/doc-sniffer/scripts/`):
  1. **Any Stack / SemVer**: manifests, SDKs, or major version bumps.
  2. **ML / UE5 / DCC / Apps / Ops**: PyTorch/`google-genai`, UE5/VS2022, Blender/3dsMax/Daz/ComfyUI, Qt/CEF/Electron/IPC, Docker/K8s.
  3. **JIT Fallback**: `AttributeError`, `ImportError`, UHT/UBT, missing symbols.
- **Local Baseline (0 Search)**: timeless math, language built-ins, private workspace code.
