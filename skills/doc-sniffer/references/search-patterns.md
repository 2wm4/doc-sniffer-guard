# Precision Search Patterns for Meta-Heuristic Document Sniffing

When sniffing technical documentation, papers, or assets, avoid generic search queries that return outdated tutorials or SEO spam. Combine `scripts/probe-local.js` (local ground truth), `scripts/sniff.js` (10-source cloud API probe), and precision `site:` queries pinned to the discovered version.

---

## 1. Query Templates by Meta-Heuristic

### Meta 1: SemVer Discontinuity & Breaking Changes
```text
site:<official-docs> <version> "breaking changes" OR "migration guide" OR "upgrading"
site:<official-docs> <version> "<function_or_class>" "parameters" OR "types" OR "deprecated"
```

### Meta 2: Desktop Frameworks, Cross-Boundary IPC & Deployment Protocols
```text
site:<official-docs> "<AppOrFramework>" "<version>" Qt6 OR UIA OR "breaking" OR architecture
site:<official-docs> "IPC" OR "wire protocol" OR "handshake" "schema" "serialization"
site:<official-docs> "<proxy_or_orchestrator>" "websocket" OR "apiVersion" "breaking"
```

### Meta 3: Dynamic Registries, UE5 Blueprints & DCC / ComfyUI Extensions
```text
site:<repo-or-docs> "NODE_CLASS_MAPPINGS" OR "ComfyExtension" OR "blender_manifest.toml"
site:<official-docs> "pymxs" OR "EnhancedInput" OR "Interchange" OR "BlueprintCallable"
```

### Meta 4: Post-Cutoff Entities, ML Papers & Frontier Models
```text
node "<skill_dir>/scripts/sniff.js" "<topic_or_id>" arxiv
node "<skill_dir>/scripts/sniff.js" "<model_or_query>" hf
node "<skill_dir>/scripts/sniff.js" <owner/repo> github
site:<official-docs> "<model_or_sdk_name>" "pipeline" OR "from_pretrained" OR "generate_content"
```

### Meta 5: JIT Reactive Fallback (Errors & UHT/UBT/Build Breakage)
```text
node "<skill_dir>/scripts/probe-local.js" ue5 "<Symbol>"
site:<official-docs> "<error_or_symbol>" "renamed" OR "moved to" OR "removed" OR "UE_DEPRECATED"
```

---

## 2. Official Domain Directory (Team Full-Stack Coverage)

| Ecosystem / Pillar | Documentation / Source Domain | Example Meta-Query / CLI Probe |
| :--- | :--- | :--- |
| **ML Papers & Frontier Repos** | `arxiv.org`, `huggingface.co/docs`, `github.com` | `node "<skill_dir>/scripts/sniff.js" "flow matching" arxiv` / `node "<skill_dir>/scripts/sniff.js" <org/repo> github` |
| **Google Gemini API (`google-genai`)** | `ai.google.dev/gemini-api/docs`, `googleapis.github.io/python-genai` | `site:ai.google.dev/gemini-api/docs "google-genai" OR "Interactions API" OR "Live API"` |
| **PyTorch / Diffusers / vLLM** | `pytorch.org/docs`, `huggingface.co/docs/diffusers`, `docs.vllm.ai` | `site:huggingface.co/docs/diffusers "<Pipeline>" from_pretrained` |
| **Unreal Engine 5 (C++/BP/Twin)** | `dev.epicgames.com/documentation/en-us/unreal-engine` | `site:dev.epicgames.com/documentation/en-us/unreal-engine "Interchange" OR "Niagara" 5.5` |
| **VS2022 / MSVC / vcpkg** | `learn.microsoft.com/en-us/cpp`, `learn.microsoft.com/en-us/vcpkg` | `site:learn.microsoft.com/en-us/vcpkg "vcpkg.json" builtin-baseline` |
| **Blender (`bpy`)** | `docs.blender.org/api/current`, `developer.blender.org/docs` | `site:docs.blender.org/api/current "Principled BSDF" "blender_manifest.toml"` |
| **3ds Max (`pymxs`/SDK)** | `help.autodesk.com/view/MAXDEV` | `site:help.autodesk.com/view/MAXDEV pymxs PySide6 qtmax` |
| **Daz Studio (`.dsa`/SDK)** | `docs.daz3d.com` | `site:docs.daz3d.com "DzNode" OR "Daz to Unreal"` |
| **3D Open/Licensed Assets** | `polyhaven.com`, `ambientcg.com`, `fab.com`, `sketchfab.com` | `site:polyhaven.com OR site:ambientcg.com "<asset_or_material>" CC0` |
| **ComfyUI & Node-Graph UIs** | `docs.comfy.org`, `github.com/comfyanonymous/ComfyUI`, `reactflow.dev` | `site:docs.comfy.org "ComfyExtension" OR "NODE_CLASS_MAPPINGS"` |
| **Desktop Frameworks & UIA** | `learn.microsoft.com/en-us/windows/win32/winauto`, `doc.qt.io/qt-6` | `site:learn.microsoft.com/en-us/windows/win32/winauto UI Automation ControlPattern` |
| **Java / Spring Boot 3+** | `docs.spring.io`, `openjfx.io`, `central.sonatype.com` | `site:docs.spring.io "SecurityFilterChain" "jakarta" 3.` |
| **React 19 / Next.js 15+** | `react.dev`, `nextjs.org/docs` | `site:nextjs.org/docs next 15 async cookies params` |
| **Vue 3.5+ / Vite 6+ / Tailwind v4** | `vuejs.org`, `vite.dev`, `tailwindcss.com/docs` | `site:tailwindcss.com/docs v4 "@theme" migration` |
| **Electron / Tauri v2** | `electronjs.org/docs`, `v2.tauri.app` | `site:v2.tauri.app capabilities invoke "@tauri-apps/api/core"` |
| **Python 3.12+ / Pydantic v2 / FastAPI** | `docs.python.org/3`, `docs.pydantic.dev`, `fastapi.tiangolo.com` | `site:docs.pydantic.dev model_validate field_validator v2` |
| **Docker / Kubernetes / Nginx / Caddy** | `docs.docker.com`, `kubernetes.io/docs`, `nginx.org/en/docs`, `caddyserver.com/docs` | `site:kubernetes.io/docs "apiVersion" deprecated migration` |
