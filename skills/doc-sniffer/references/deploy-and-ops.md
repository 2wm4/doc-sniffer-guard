# Network, Container, Observability & Service Deployment Guide

Use this guide before creating or editing `Dockerfile`, Compose files, Kubernetes manifests, reverse proxies, OpenTelemetry pipelines, `systemd` units, or CI/CD workflows (2025–2026 standards).

---

## 1. Inspect Target Environment & Manifests First

Before editing deployment files, inspect:
- `Dockerfile`, `.dockerignore`, `compose.yaml` / `docker-compose.yml`
- `k8s/*.yaml`, `Chart.yaml`, `kustomization.yaml`, Gateway/Ingress manifests
- `nginx.conf`, `Caddyfile`, `traefik.yml`, `otel-collector*.yaml`
- `.github/workflows/*.yml`, `*.service`, `.env.example`

---

## 2. Containers, Compose v2 & Kubernetes Hardening

- **Multi-Stage Dockerfiles & Compose v2**:
  - Use multi-stage builds separating compilers from minimal runtime images (`distroless`, slim, Alpine) with **pinned version tags or `@sha256:` digests** (never `:latest`).
  - Switch to a dedicated non-root **`USER`** (e.g., `USER 10001:10001`) in the final stage; keep secrets out of `ENV`/`ARG` layers (use BuildKit `--mount=type=secret`); maintain `.dockerignore` excluding `.git`, `.env*`, tests, and caches.
  - Use `docker compose` (Compose v2 CLI; omit obsolete top-level `version:` key in `compose.yaml`), wire `healthcheck` + `depends_on: { condition: service_healthy }`, and for GPU AI workloads declare NVIDIA Container Toolkit `deploy.resources.reservations.devices` (`driver: nvidia`, `capabilities: [gpu]`).
- **Kubernetes APIs, SecurityContext & Probes**:
  - Verify target cluster APIs: `apps/v1` (Deployment), `autoscaling/v2` (HPA), **`gateway.networking.k8s.io/v1` (Gateway API)** superseding legacy `networking.k8s.io/v1` Ingress for modern traffic routing/canary weights.
  - Pod/Container `securityContext`: `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, explicit CPU/memory `requests` + memory `limits`, and `PodDisruptionBudget`.
  - **Health Probes & Graceful Drain**: Separate `startupProbe`, `readinessProbe` (checks DB/dependency readiness), and `livenessProbe` (checks process liveness ONLY — **never** call external DBs in liveness or DB blips will trigger cascading pod restarts). Pair `preStop` sleep with `SIGTERM` drain inside `terminationGracePeriodSeconds`.

---

## 3. Reverse Proxy, WebSocket, SSE, gRPC & TLS

Streaming AI backends (ComfyUI `/ws`, FastAPI SSE, WebSockets, gRPC, WebFlux) fail when proxy defaults buffer or drop upgrades:
- **Nginx**:
  - WebSocket: `proxy_http_version 1.1;`, `proxy_set_header Upgrade $http_upgrade;`, `proxy_set_header Connection $connection_upgrade;` (via `map`), plus adequate `proxy_read_timeout`.
  - SSE / Streaming: `proxy_buffering off;`, `proxy_cache off;`, and upstream header `X-Accel-Buffering: no`.
  - gRPC: `grpc_pass` over HTTP/2 (`http2 on;`).
  - Headers & Trust: Set `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` (trust forwarded headers only from known ingress CIDRs) plus security headers (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`).
- **Caddy**: Native TLS/WebSocket; set `flush_interval -1` inside `reverse_proxy` for unbuffered SSE.

---

## 4. OpenTelemetry, `systemd`, CI/CD & Rollout Safety

- **OpenTelemetry (2025–2026)**: Export via OTLP (`4317` gRPC / `4318` HTTP) to an OTel Collector; verify breaking updates (OTel JS SDK 3.0 removed OpenTracing/OpenCensus shims; Spring Boot 4 `spring-boot-starter-opentelemetry`; eBPF OBI 1.0 stable); correlate JSON logs with `trace_id`/`span_id` and keep high-cardinality IDs out of metric labels.
- **`systemd` Units**: Enforce `User=`, `WorkingDirectory=`, `EnvironmentFile=`, absolute `ExecStart=`, `Restart=on-failure`, and sandboxing (`NoNewPrivileges=yes`, `ProtectSystem=strict`).
- **GitHub Actions & Supply Chain**: Declare minimal `permissions:` per job, prefer OIDC cloud federation over static cloud secrets, run lockfile-strict installs + SCA/secret scanning, and pin actions to audited major tags (`actions/checkout@v4`, `docker/build-push-action@v6`) or 40-char commit SHAs for release workflows.
- **Pre-Flight Dry-Run & Progressive Rollout**:
  - Never hardcode credentials in checked-in manifests — use runtime secret stores or `${ENV_VAR}`.
  - Validate before apply: `docker compose config`, `nginx -t`, `caddy validate`, `kubectl apply --dry-run=client`, `systemd-analyze verify`, and `fullstack-software-forge/scripts/preflight_sec_check.py`.
  - Roll out progressively (canary / blue-green) gated on 5xx/p99 SLO monitors with tested rollback.
