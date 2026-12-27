# Anti-Obsolescence Checklist: Meta-Heuristics & Breaking Changes

Use this checklist during **Phase 4 (Cross-Verification)** to systematically detect and reject obsolete API patterns across the 5 Meta-Heuristics.

---

## 1. 元判据 1: 语义版本断代边界 (SemVer Discontinuity Checklist)

### Google Gemini API & Modern Python / ML Ecosystem
- **Google Gemini SDK Migration**:
  - Python: `google-generativeai` (`import google.generativeai`) is deprecated -> use **`google-genai`** (`from google import genai`, `client = genai.Client()`).
  - JS/TS: `@google/generative-ai` is deprecated -> use **`@google/genai`** (`new GoogleGenAI(...)`).
- **PyTorch 2.x**:
  - `torch.cuda.amp.autocast()` / `torch.cuda.amp.GradScaler()` -> **`torch.amp.autocast('cuda')`** / **`torch.amp.GradScaler('cuda')`**.
  - Check `torch.load(..., weights_only=True)` default safety changes and `torch.compile` backend availability on Windows.
- **Python 3.12 / 3.13**:
  - PEP 695: `type Point[T] = tuple[T, T]` replaces verbose `typing.TypeVar`.
  - stdlib removals: `distutils`, `asynchat`, `asyncore`, `cgi`, `cgitb` are gone.
- **Pydantic v2+**:
  - `parse_obj(...)` -> `model_validate(...)`
  - `parse_raw(...)` -> `model_validate_json(...)`
  - `dict(...)` -> `model_dump(...)`
  - `json(...)` -> `model_dump_json(...)`
  - `@validator` -> `@field_validator`
  - `@root_validator` -> `@model_validator(mode='before'|'after')`
  - `class Config:` -> `model_config = ConfigDict(...)`
- **LangChain 0.3+**:
  - Monolithic `langchain.chains` is deprecated; use LCEL (`langchain_core.runnables`) and import core abstractions from `langchain_core`.

### Modern Web & Fullstack
- **React 19**:
  - `defaultProps` and `propTypes` on function components are removed (use default JS parameters).
  - `useActionState` replaces `useFormState`; `useOptimistic` for instantaneous UI state.
  - Direct `ref` prop without `forwardRef`.
- **Next.js 15+**:
  - `cookies()`, `headers()`, `params`, and `searchParams` are asynchronous Promises (`await params`).
  - `fetch` defaults to uncached (`no-store`).
- **Tailwind CSS v4**:
  - Pure CSS `@import "tailwindcss";` and `@theme` directives replace `tailwind.config.js` + `@tailwind` directives.
- **Vite 6+**:
  - Environment API replaces legacy bespoke SSR module loading (`ssrLoadModule` -> Environment API).
- **Vue 3.5+**:
  - Reactive Props Destructure (`const { count = 0 } = defineProps<{ count?: number }>()`) and `useTemplateRef()`.
- **React Flow v12+**:
  - Package moved from `reactflow` to **`@xyflow/react`**.

---

## 2. 元判据 2: 异构系统跨边界协议与桌面框架演进 (Cross-Boundary Wire, Desktop Frameworks & IPC)

- **Desktop App Framework Rewrites**:
  - Never assume a Windows desktop app still uses its 2020–2022 UI stack. Run `node "<skill_dir>/scripts/probe-local.js" app "<AppInstallDir>"` to verify whether it migrated from Win32/DUILib/Electron to **Qt 6**, CEF, WebView2, or WinUI 3 before writing UIA/IPC code.
- **Socket / IPC Protocol Changes**:
  - Verify binary packet headers, framing, endianness, and JSON/Protobuf/gRPC wire schemas.
  - Python <-> C++/UE5/DCC IPC: never block the UE5 Game Thread on synchronous socket/pipe calls (`AsyncTask` / `UE::Tasks::Launch`).

---

## 3. 元判据 3: 动态注册拓扑与引擎/DCC 管线演进 (Dynamic Registries & Engine Pipelines)

- **UE5 Pipeline Shifts**:
  - Asset import automation migrates from legacy FBX importer classes to the **Interchange** framework (`UInterchangeManager`).
  - Strict `IWYU` headers and `BuildSettingsVersion.V5` in UE5.4/5.5+.
- **DCC & ComfyUI Registries**:
  - Blender 4.2+ Extensions (`blender_manifest.toml`) vs legacy `bl_info`; 4.0+ `Principled BSDF` socket renames.
  - 3ds Max: `MaxPlus` removed -> `pymxs`; 2025+ `PySide2` -> `PySide6`.
  - ComfyUI: classic `NODE_CLASS_MAPPINGS` vs V3 `comfy_api.latest` (`ComfyExtension`, `io.ComfyNode`).

---

## 4. 元判据 4: 超知识截断的前沿实体、论文与模型指纹 (Post-Cutoff Entities & Frontier Models)

- **Modern Generative, Multimodal & LLM Pipelines**:
  - New model architectures (e.g., `FluxPipeline`, `WanPipeline`, `Qwen2_5_VLForConditionalGeneration`, `DeepSeekV3`, new Gemini model IDs) frequently introduce or rename kwargs (`guidance_scale`, `max_sequence_length`, `thinking_config`, `joint_attention_kwargs`).
  - Always run `node "<skill_dir>/scripts/sniff.js" <target> hf|arxiv|github` or `search_web` before invoking `.from_pretrained()` or API endpoints.

---

## 5. 元判据 5: 长尾符号断裂指纹 (JIT Reactive Fallback)

- When an error occurs at compile time, UHT/UBT, or runtime:
  - `AttributeError: module 'x' has no attribute 'y'` / `ImportError: cannot import name 'y' from 'x'`: check release changelogs for symbol relocation or submodule split.
  - Missing UE5 symbol / deprecation warning: run `node "<skill_dir>/scripts/probe-local.js" ue5 "<Symbol>"` and inspect `UE_DEPRECATED(...)` in local headers first.
  - Reverse query: `site:<official-docs> "<symbol>" renamed OR removed OR moved`.
