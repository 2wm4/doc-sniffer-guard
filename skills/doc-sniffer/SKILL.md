---
name: doc-sniffer
description: >-
  Use this skill to prevent stale training-cutoff answers across two lanes:
  (1) Fast Web Sniff for SOTA algorithms, academic papers, AI/LLM releases, and
  modern 3D/physics paradigm selection; and (2) Full Engineering Sniff to probe
  local manifests (including monorepos), SDKs/headers, installed DCC/engine
  tools, desktop app frameworks, and real-time docs/breaking changes across any
  stack (ML/Gemini, UE5/VS2022, DCC/ComfyUI, desktop IPC, Java/Web UI,
  full-stack DB/ORM/testing, and ops).
---

# Doc Sniffer (`doc-sniffer` v1.9.0)

Zero-hook, two-lane anti-obsolescence skill:
- **Fast Web Sniff (Knowledge / SOTA / Paradigm Selection)**: Skip local project scripts; run 1 focused `search_web` or `node "<skill_dir>/scripts/sniff.js" "<query>" arxiv|hf|github` to ground SOTA methods, papers, models, or 3D modeling/physics paradigms before coding.
- **Full Engineering Sniff (Code / SDKs / Engines / DCCs)**: Probe local ground truth first via `<skill_dir>/scripts/probe-local.js`, then verify cloud registries/docs via `<skill_dir>/scripts/sniff.js` and [universal-stack-protocol.md](./references/universal-stack-protocol.md) + on-demand packs below (0 tokens until read).

## 1. Priority Chain (Level 0 - Level 3)
- **Level 0 Online** ("联网查", "search docs"): force real-time lookup before answering or editing.
- **Level 0 Offline** ("不要联网", "纯本地", "offline only"): forbid web/cloud calls; inspect local files & `probe-local.js` only.
- **Level 1A — Fast Web Sniff**: SOTA algorithms, academic papers, AI/LLM releases/benchmarks, or modern 3D/graphics/physics pipeline paradigm selection -> run 1 targeted `search_web` (or `sniff.js "<query>" arxiv|hf|github`) directly; do **not** run local project scripts.
- **Level 1B — Full Engineering Sniff**: unfamiliar stacks, SemVer bumps, full-stack DB/ORM/auth/testing, ML/Gemini APIs, UE5/VS2022, DCC/3D asset sourcing/ComfyUI (run `probe-local.js env` once per session), desktop app frameworks, deployment ops -> run the 5-phase workflow below.
- **Level 2 JIT**: `AttributeError`, `ImportError`, UHT/UBT, missing symbols, failed UIA/IPC -> run `probe-local.js grep` + targeted reverse search.
- **Level 3 Local Baseline (0 Search)**: timeless math, standard language built-ins, everyday conceptual questions, and private workspace logic -> proceed directly with zero lookup overhead.

## 2. Domain Router (Load Only What Matches)
Default for any unlisted stack (Rust, Go, C#/Unity, Godot, Houdini, Maya, Flutter, Terraform, internal SDKs): **[universal-stack-protocol.md](./references/universal-stack-protocol.md)**.

| Stack / Domain | Reference Guide | First Local Check |
| :--- | :--- | :--- |
| **Any Unlisted Stack** | [universal-stack-protocol.md](./references/universal-stack-protocol.md) | `probe-local.js project "."`, `.agents/doc-sniffer.local.md` |
| **ML Research & Gemini API** | [ml-research-and-genai.md](./references/ml-research-and-genai.md) | `pyproject.toml`, `torch`/CUDA, `google-genai` |
| **Scientific Sim & HPC** | [scientific-sim-and-hpc.md](./references/scientific-sim-and-hpc.md) | `warp-lang`/`taichi`/`jax`/`dolfinx`, `CMakeLists.txt`, `nvcc` |
| **UE5 & VS2022 C++** | [ue5-and-cpp-vs2022.md](./references/ue5-and-cpp-vs2022.md) | `probe-local.js env`/`ue5`, `.uproject`, `*.Build.cs`, `vcpkg.json` |
| **Game Engines & Format/RE Tools** | [game-engines-and-re-tools.md](./references/game-engines-and-re-tools.md) | `project.godot`, `ProjectVersion.txt`, `kaitai`/`lief`/`usd-core` |
| **DCC, 3D Assets & ComfyUI** | [dcc-and-comfyui.md](./references/dcc-and-comfyui.md) | `probe-local.js env`, `blender_manifest.toml`, `pymxs`, `comfy_api` |
| **Desktop Apps, IPC & CUA** | [desktop-app-frameworks-ipc.md](./references/desktop-app-frameworks-ipc.md), [cua-and-os-automation.md](./references/cua-and-os-automation.md) | `probe-local.js app "<appDir>"`, DPI awareness, `uiautomation` |
| **Education & Curricula** | [edu-curriculum-and-edtech.md](./references/edu-curriculum-and-edtech.md) | `moe.gov.cn`/`pep.com.cn`/`neea.edu.cn`, `pykt`/`sympy` |
| **Java & Modern Web/UI** | [java-and-web-ui.md](./references/java-and-web-ui.md) | `pom.xml`, `build.gradle*`, `package.json`, `tauri.conf.json` |
| **Full-Stack DB, ORM, Auth & Testing** | [fullstack-db-and-testing.md](./references/fullstack-db-and-testing.md) | `prisma/`, `drizzle.config.*`, `alembic.ini`, `playwright.config.*`, `vitest.config.*` |
| **Deployment & Ops** | [deploy-and-ops.md](./references/deploy-and-ops.md) | `Dockerfile`, `compose.yaml`, K8s, `nginx.conf`/`Caddyfile` |
| **Checklists & Queries** | [breaking-changes-guide.md](./references/breaking-changes-guide.md), [search-patterns.md](./references/search-patterns.md) | Pin versions & official `site:` hosts |

## 3. 5-Phase Workflow (Level 1B)
Always resolve `<skill_dir>` to the directory containing this `SKILL.md` (never assume user workspace CWD):
1. **Probe Local**: `node "<skill_dir>/scripts/probe-local.js" project "."` -> read `.agents/doc-sniffer.local.md` if found -> `probe-local.js grep "<Symbol>" "<SdkDir>"` / `ue5` / `env` / `app`.
2. **Formulate**: pin version + official doc domain (`site:...`).
3. **Sniff Cloud**: `node "<skill_dir>/scripts/sniff.js" "<target>" npm|pypi|maven|crates|nuget|go|pub|github|arxiv|hf` (or `--type <source> "<target>"`; for arXiv add `--sort=relevance|date`) + `search_web`; call `browser` subagent **only** for JS-rendered docs or 3D asset catalogs.
4. **Cross-Verify**: reject deprecated APIs, namespace moves, and stale app frameworks.
5. **Implement**: hand verified facts/signatures cleanly into execution; report gaps if offline and unconfirmed locally.
