# AI Scientist (ML Research) & Google Gemini API Verification Guide

Use this guide for end-to-end machine learning research, frontier model/paper reproduction, high-throughput LLM serving, and Google AI / Gemini API application development.

---

## 1. AI Scientist: Frontier Papers, Architectures & Reproducible ML Stacks

Parametric model memory always lags recent papers, reference repos, and PyTorch/Triton/vLLM/SGLang/Diffusers releases. Follow this sequence before implementing or reproducing ML algorithms:

1. **Sniff Live Papers, Repos & Model Cards First**:
   - Latest arXiv preprints: `node "<skill_dir>/scripts/sniff.js" "<topic_or_arxiv_id>" arxiv`
   - Reference implementation & latest tags: `node "<skill_dir>/scripts/sniff.js" <owner/repo> github`
   - Model weights, library tags (`diffusers`/`transformers`), and gated status: `node "<skill_dir>/scripts/sniff.js" "<model_or_query>" hf`
   - Pair with `search_web` for official release notes, ABI matrices, and benchmark errata.
2. **Pin Local ML Runtime & GPU Matrix**:
   - Inspect `pyproject.toml`, `uv.lock`, `requirements.txt`, `environment.yml`, and probe exact runtime versions:
     `python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), torch.cuda.get_device_capability() if torch.cuda.is_available() else None)"`
   - Watch **OS & GPU SM compatibility**: Linux-first stacks (`vllm`, `sglang`, `flash-attn`, `flashinfer`, `bitsandbytes`) vs Windows wheels (`triton-windows`).

---

## 2. High-Churn ML, Kernel & Serving API Breaking Changes (2025–2026)

Always verify installed versions against these specific breaking-change surfaces before coding:

### 2.1 PyTorch 2.6 – 2.8+ & `torch.compile`
- **`torch.load` Default Changed (2.6+)**: `weights_only=True` is now the default; legacy pickled checkpoints fail unless custom classes are allowlisted via `torch.serialization.safe_globals(...)` / `add_safe_globals(...)` (or explicit `weights_only=False` strictly for trusted checkpoints).
- **AMP Namespace**: `torch.amp.autocast('cuda', dtype=...)` and `torch.amp.GradScaler('cuda')` replace deprecated `torch.cuda.amp.*`.
- **Compilation Controls & Dynamic Shapes**: PyTorch 2.6+ added `torch.compiler.set_stance(...)`; strict `recompile_limit` (default `8`) raises `FailOnRecompileLimitHit` under `fullgraph=True` on unbucketed dynamic shapes—use `torch._dynamo.mark_dynamic` or `dynamic=True`.
- **Modern Core APIs**: Check `torch.nn.attention.flex_attention` (GPU + CPU x86 in 2.6+ for custom block-sparse masks), `FSDP2` (`torch.distributed.fsdp.fully_shard` / DTensor), and PyTorch 2.8+ limited stable C++ ABI (`STABLE_TORCH_LIBRARY` / `torch::stable::Tensor`) for C++/CUDA extensions.

### 2.2 Triton 3.2 / 3.3+, FlashAttention-3/4, FP8 & NVFP4
- **Version Lock**: PyTorch 2.6 ships with **Triton 3.2** (Python 3.13 support); PyTorch 2.7/2.8+ upgrades to **Triton 3.3+**, which is **mandatory for NVIDIA Blackwell (`sm100`/`sm120` RTX 50-series)** and newer FP8/NVFP4 kernels.
- **Windows Triton**: Use community `triton-windows` (`triton-lang/triton-windows`) matched to your exact PyTorch minor version (mismatches trigger `AttrsDescriptor` / compiler import errors).
- **Attention & Low-Precision Backends**: **FlashAttention-3 (FA3)** targets Hopper (`sm90`+) TMA/warp-spec; **FlashAttention-4 (FA4)** targets Blackwell (`sm100`) TMEM + software-emulated `exp2` breaking the asymmetric SFU bottleneck; Ampere/Ada (`sm80`/`sm89`) uses FA2 or **FlashInfer**. Verify native fused FP8 / **NVFP4 (`E2M1` micro-block)** KV-cache & GEMM dispatch so engines don't silently fall back to BF16 dequant. In RLVR (`veRL`, `OpenRLHF`, `TRL`), track **GSPO** (sequence-level MoE ratio), **Flow-GRPO** (ODE→SDE continuous RL), and rollout-vs-trainer kernel alignment (`max_abs_logp_diff`) to prevent importance-ratio drift.

### 2.3 LLM Serving (`vLLM V1` / `SGLang`) & HF Ecosystem
- **`vLLM` V1 Engine Migration**: V1 decouples the API frontend from the GPU execution core via ZMQ multiprocessing and unified model runners, deprecating legacy V0 PagedAttention internals and custom Python sampler hooks. Always verify installed `vllm` version, V1 env flags, and structured output / guided decoding APIs (`xgrammar`, `structured_outputs` / OpenAI `response_format`).
- **`SGLang`**: Verify `RadixAttention` prefix-cache flags, `FlashInfer` / `FA3` backend switches, constrained decoding (`xgrammar` / `llguidance`), and FP8 / EAGLE speculative decoding CLI options against installed release.
- **Hugging Face (`transformers` / `diffusers` / `trl` / `peft` / `accelerate`)**: Sniff exact PyPI/installed signatures via `sniff.js <pkg> pypi`:
  - `transformers`: `DynamicCache` / `StaticCache` interfaces, `apply_chat_template` kwargs (`enable_thinking`, `tools`), quantization configs.
  - `diffusers`: Flux / SD3.5 / Qwen-Image `FlowMatchEulerDiscreteScheduler`, embedded `guidance_scale` (guidance-distilled vs CFG), VAE `shift_factor` + `scaling_factor`.
  - `trl`: rapid churn in `GRPOConfig` / `GRPOTrainer` / `DPOConfig` parameters (`beta`, `epsilon_high`, `loss_type`, vLLM colocate/server rollout flags).

---

## 3. Google Gemini API & Multimodal App Stack

1. **Use the Unified `google-genai` / `@google/genai` SDK (Never Legacy SDKs)**:
   - **Python**: `google-generativeai` (`import google.generativeai`) is **deprecated/EOL**. Use **`google-genai`**: `from google import genai; client = genai.Client(...); client.models.generate_content(...)`.
   - **JavaScript / TypeScript**: `@google/generative-ai` is **deprecated/EOL**. Use **`@google/genai`** (`new GoogleGenAI(...)`).
   - Verify latest SDK releases before coding:
     - `node "<skill_dir>/scripts/sniff.js" google-genai pypi`
     - `node "<skill_dir>/scripts/sniff.js" @google/genai npm`
     - `node "<skill_dir>/scripts/sniff.js" googleapis/python-genai github`
2. **Never Hardcode Stale Model IDs (Strict Retirement Lifecycles)**:
   - Gemini preview/stable model IDs, thinking/reasoning budgets, compute-based metering, and hard deprecation cutoffs change rapidly (older preview and legacy tiers are phased out or auto-rerouted with schema changes). Always check live active model IDs on `ai.google.dev/gemini-api/docs/models` via `search_web` before writing model strings.
3. **High-Churn Gemini Platform Features**:
   - **Structured Outputs & Thinking**: Typed Pydantic v2 / JSON Schema outputs (`response_mime_type="application/json"`, `response_schema=...`) and current `thinking_config` fields.
   - **Multimodal, Grounding & State**: Files API (`client.files.upload(...)`), Context Caching for large corpora/curricula, Google Search Grounding, **Interactions API**, **Live API** (bidirectional WebSocket audio/video), and **Batch API**.
   - **Developer API vs Vertex AI**: Confirm target auth/endpoint (`GEMINI_API_KEY` vs `vertexai=True`, `project`, `location`, ADC).
   - **Safety, Provenance & Privacy**: Never hardcode API keys; verify current content-provenance/prohibited-use policies, rate-limit backoff, and user/student PII redaction boundaries.
