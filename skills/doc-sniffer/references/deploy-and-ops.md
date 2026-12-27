# Network & Service Deployment Verification Guide

Use this guide before creating or editing `Dockerfile`, Compose files, Kubernetes manifests, reverse proxies, `systemd` units, CI/CD pipelines, or cloud service deployments.

---

## 1. Inspect Target Environment & Manifests First

Before editing deployment files, inspect:
- `Dockerfile`, `.dockerignore`, `docker-compose.yml` / `compose.yaml`
- `k8s/*.yaml`, `Chart.yaml`, `kustomization.yaml`
- `nginx.conf`, `Caddyfile`, `traefik.yml`
- `.github/workflows/*.yml`, `*.service`, `.env.example`

---

## 2. Containers, Compose & Kubernetes Hygiene

- **Docker & Compose v2**:
  - Use `docker compose` (Compose v2 CLI, not deprecated `docker-compose` v1); omit obsolete top-level `version:` keys in modern Compose spec (`compose.yaml`).
  - Pin explicit base image tags (e.g., `nvidia/cuda:12.x-runtime-ubuntu22.04`, `python:3.12-slim`, `eclipse-temurin:21-jre`) rather than unpinned `:latest` in production.
  - For GPU AI/ComfyUI services, verify NVIDIA Container Toolkit `deploy.resources.reservations.devices` (`driver: nvidia`, `capabilities: [gpu]`).
- **Kubernetes API Versions**:
  - Verify `apiVersion` against target cluster version (e.g. `apps/v1` for Deployment, `networking.k8s.io/v1` for Ingress, `autoscaling/v2` for HPA, Gateway API `gateway.networking.k8s.io/v1` vs Ingress).

---

## 3. Reverse Proxy, WebSocket, SSE & TLS

AI backends (ComfyUI `/ws`, FastAPI streaming/SSE, WebSockets, Java WebFlux) frequently fail behind proxies when defaults cut off upgrades or buffer streams:
- **Nginx**:
  - WebSocket: `proxy_http_version 1.1;`, `proxy_set_header Upgrade $http_upgrade;`, `proxy_set_header Connection $connection_upgrade;` (with `map`), plus `proxy_read_timeout` for long inference jobs.
  - SSE / Streaming: `proxy_buffering off;`, `proxy_cache off;`.
  - Forwarded headers: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`.
- **Caddy**: Native WebSocket & automatic HTTPS; verify `reverse_proxy` `flush_interval -1` for low-latency SSE if buffering occurs.

---

## 4. Linux Services, CI/CD & Pre-Flight Safety

- **`systemd` Units**: Set explicit `User=`, `WorkingDirectory=`, `EnvironmentFile=`, `ExecStart=` with absolute binary paths, and `Restart=on-failure`.
- **GitHub Actions**: Check latest major action versions (`actions/checkout@v4`, `actions/setup-python@v5`, `actions/setup-java@v4`, `docker/build-push-action@v6`).
- **Secrets & Dry-Run Discipline**:
  - Never hardcode API keys, DB passwords, or private tokens in checked-in deployment files — use `${ENV_VAR}` or secret stores.
  - Validate syntax locally before applying (`docker compose config`, `nginx -t`, `caddy validate`, `kubectl apply --dry-run=client`, `systemd-analyze verify`).
