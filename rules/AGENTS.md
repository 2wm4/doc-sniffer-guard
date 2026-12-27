# Doc-Sniffer Guard

- **Level 0**: **Online** ("联网查", "search docs") -> force real-time lookup; **Offline** ("不要联网", "纯本地", "offline only") -> local only.
- **Fast Web Sniff (No Local Scripts)**: For SOTA algorithms, papers, AI/LLM releases, or **3D/physics paradigm choices** (SubD vs. cloth sewing vs. base mesh before hand-coding geometry), run 1 `search_web` or `sniff.js "<query>" arxiv|hf|github`.
- **Full Engineering Sniff** (load `doc-sniffer`; scripts in `<skill_dir>/scripts/`):
  1. **Stack/SemVer**: manifests, SDKs, DB/ORM/testing libs, major bumps.
  2. **ML/UE5/DCC/Apps/Ops**: PyTorch/`google-genai`, UE5/VS2022, Blender/3dsMax/DAZ/ComfyUI (`probe-local.js env` once/session), Qt/CEF/Electron/IPC, Docker/K8s.
  3. **JIT**: `AttributeError`, `ImportError`, UHT/UBT, missing symbols -> `probe-local.js grep`.
- **Local Baseline (0 Search)**: timeless math, language built-ins, everyday concepts, private code.
