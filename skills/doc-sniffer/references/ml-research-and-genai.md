# AI Scientist (ML Research) & Google Gemini API Verification Guide

Use this guide for end-to-end machine learning research, frontier model/paper reproduction, and Google AI / Gemini API application development (such as AI education platforms).

---

## 1. AI Scientist: Frontier Papers, Architectures & Reproducible ML Stacks

Parametric model memory always lags recent papers, reference repos, and CUDA/PyTorch/Diffusers/vLLM releases. Follow this sequence before implementing or reproducing ML algorithms:

1. **Sniff Live Papers, Repos & Model Cards First**:
   - Latest arXiv preprints: `node "<skill_dir>/scripts/sniff.js" "<topic_or_arxiv_id>" arxiv`
   - Reference implementation & latest tags: `node "<skill_dir>/scripts/sniff.js" <owner/repo> github`
   - Model weights, library tags (`diffusers`/`transformers`), and gated status: `node "<skill_dir>/scripts/sniff.js" "<model_or_query>" hf`
   - If the Marketplace `Scientific Literature` plugin is installed, pair it for multi-paper synthesis; use `search_web` for official release notes and benchmark errata.
2. **Pin Local ML Runtime & GPU Matrix**:
   - Inspect `pyproject.toml`, `uv.lock`, `requirements.txt`, `environment.yml`, and verify installed Python/CUDA/PyTorch versions (`python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available())"`).
   - Watch Windows vs Linux wheel differences (`triton` / `triton-windows`, `flash-attn`, `xformers`, `bitsandbytes`, `vllm` Linux-first support).
3. **High-Churn ML & Training APIs to Verify**:
   - **PyTorch 2.x**: `torch.amp.autocast('cuda', dtype=...)` and `torch.amp.GradScaler('cuda')` replace deprecated `torch.cuda.amp.*`; check `torch.compile(...)` backend support on Windows vs Linux, `torch.nn.functional.scaled_dot_product_attention`, `FSDP2` (`fully_shard`), and `torch.load(..., weights_only=True)` default changes.
   - **Hugging Face `transformers` / `diffusers` / `peft` / `accelerate`**: Always verify exact `.from_pretrained(...)` kwargs, pipeline class names, scheduler configs, and tokenizer chat templates (`apply_chat_template`) against the installed package version via `node "<skill_dir>/scripts/sniff.js" <pkg> pypi`.
   - **Inference & Serving (`vLLM` / `SGLang` / `ONNX Runtime` / `TensorRT`)**: Check CLI flags, OpenAI-compatible endpoints, structured output parameters, and quantization formats (`FP8`, `AWQ`, `GPTQ`, `GGUF`).
   - **Experiment Tracking & Orchestration**: Check exact SDK versions for `wandb`, `mlflow`, `hydra-core`, `optuna`, `ray`.

---

## 2. AI Education Platform & Google Gemini API Stack

1. **Use the Unified `google-genai` / `@google/genai` SDK (Never Legacy SDKs)**:
   - **Python**: `google-generativeai` (`import google.generativeai as genai`) is **legacy/deprecated**. Verify and use **`google-genai`** (`from google import genai`; `client = genai.Client(...)`; `client.models.generate_content(...)`).
   - **JavaScript / TypeScript**: `@google/generative-ai` is **legacy/deprecated**. Use **`@google/genai`** (`new GoogleGenAI(...)`).
   - Check latest releases before coding:
     - `node "<skill_dir>/scripts/sniff.js" google-genai pypi`
     - `node "<skill_dir>/scripts/sniff.js" @google/genai npm`
     - `node "<skill_dir>/scripts/sniff.js" googleapis/python-genai github`
2. **Verify Current Model IDs & Capabilities (Never Hardcode Stale Names)**:
   - Model aliases, preview suffixes, context limits, thinking/reasoning configs, and deprecation schedules change rapidly. Always verify active model IDs on `ai.google.dev/gemini-api/docs/models` via `search_web` (or the official `Gemini API` Marketplace plugin if installed).
3. **High-Churn Gemini Platform Features for Education & Interactive Apps**:
   - **Structured Outputs**: Typed JSON schemas via Pydantic v2 models (`response_mime_type="application/json"`, `response_schema=...`).
   - **Multimodal & Files API**: Image/PDF/audio/video ingestion (`client.files.upload(...)`), Context Caching for large textbooks/curricula, and Google Search Grounding.
   - **Real-Time & Stateful APIs**: Check current schemas for the **Interactions API**, **Live API** (bidirectional WebSocket audio/video tutoring), and **Batch API**.
   - **Developer API vs Vertex AI**: Confirm whether the target deployment uses Gemini Developer API (`GEMINI_API_KEY`) or Google Cloud Vertex AI (`vertexai=True`, `project`, `location`, ADC auth).
   - **Education Safety & Data Hygiene**: Never hardcode API keys; verify current safety settings, rate-limit backoff, and student PII redaction boundaries.
