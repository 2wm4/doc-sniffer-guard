# Full-Stack Backend, Database, ORM, Auth, Testing & OTel Guide

Use this pack for TypeScript/Node, Python, Go, or Rust full-stack backends (REST/tRPC/GraphQL/gRPC APIs, PostgreSQL 17/18/`pgvector`, SQLite WAL, Prisma 6/7, Drizzle 1.0, FastAPI/SQLAlchemy 2/Pydantic v2, OAuth2/OIDC/Session auth, Vitest/Playwright/pytest, and OpenTelemetry).

Always resolve `<skill_dir>` to the `doc-sniffer` skill directory (`~/.gemini/config/plugins/doc-sniffer-guard/skills/doc-sniffer`).

---

## 1. Local Manifest & Schema Probe First
1. Run `node "<skill_dir>/scripts/probe-local.js" project "."` (scans root + depth-2 monorepo subdirs like `frontend/`, `backend/`, `apps/*`, `packages/*`).
2. Inspect exact pinned versions in `package.json`, lockfiles, `pyproject.toml`, `go.mod`, or `Cargo.toml`, plus configs (`prisma.config.ts`, `prisma/schema.prisma`, `drizzle.config.*`, `alembic.ini`, `vitest.config.*`, `playwright.config.*`).

---

## 2. Database, ORM & Backend Runtime Breaking Hotspots (2025–2026)
1. **Prisma (`prisma` / `@prisma/client`, v6 -> v7)**:
   - Prisma 7 transitions to a Rust-free TS + WASM runtime: requires explicit **driver adapters** (e.g., `@prisma/adapter-pg`), moves DB config into **`prisma.config.ts` (`defineConfig`)**, requires an explicit client generator `output` path outside `node_modules`, and removed `$use` middleware in favor of `$extends` Client Extensions (`typedSQL` supported).
   - Verify active major via `node "<skill_dir>/scripts/sniff.js" prisma npm`.
2. **Drizzle ORM (`drizzle-orm` / `drizzle-kit`, v0.x -> v1.0)**:
   - v1.0 replaces RQB v1 with Relational Queries v2 (**`defineRelations()`**), rejects explicit `undefined` inside relational filters, requires explicit read-replica routing (**`db.$replica`**), and scopes dialect imports (`drizzle-orm/pg-core`, `sqlite-core`, `mysql-core`). Verify via `node "<skill_dir>/scripts/sniff.js" drizzle-orm npm`.
3. **Python FastAPI + Pydantic v2 + SQLAlchemy 2.x + Alembic**:
   - Modern FastAPI releases (0.146+ / 0.162+) dropped `pydantic.v1` compatibility and require **Python 3.11+**; `APIRouter` preserves router instances natively, request/form size limits strictly return `413`/`400`, and `lifespan` async context managers + `@asynccontextmanager` dependencies replace deprecated `@app.on_event`.
   - SQLAlchemy 2.x uses `select(...)` + `Session.execute(...)` / `AsyncSession` (`selectinload`/`joinedload` to avoid async lazy-load errors), `Mapped[T]` + `mapped_column(...)`.
   - Verify via `node "<skill_dir>/scripts/sniff.js" fastapi pypi` and `sqlalchemy pypi`.
4. **Go & Rust Backend Stacks**:
   - **Go 1.22+**: Standard `net/http` `ServeMux` supports `"GET /items/{id}"` method+path patterns natively; use `log/slog`, `pgx/v5`, and propagate `context.Context` deadlines everywhere.
   - **Rust (`axum` 0.7/0.8 + `tokio` + `sqlx`)**: Axum 0.8 changed path parameter syntax from `/:id` to `/{id}`; never block Tokio worker threads (use `tokio::task::spawn_blocking`).
5. **PostgreSQL 17/18, `pgvector` & SQLite WAL**:
   - **PG 18**: New async I/O (`io_method=worker|io_uring`), virtual generated columns by default, default `pg_checksums` on initdb, and SCRAM-SHA-256 / OAuth 2.0 (MD5 triggers warnings). Verify `pgvector` index ops (`hnsw`, `halfvec`, `vector_cosine_ops`).
   - **SQLite WAL**: Always apply `journal_mode=WAL`, `busy_timeout=5000`, `synchronous=NORMAL`, `foreign_keys=ON`, and start write transactions with `BEGIN IMMEDIATE` to prevent deferred-lock `SQLITE_BUSY` deadlocks.

---

## 3. Auth, Sessions & Security Contracts
- **Auth.js / NextAuth v5 vs v4 / Better Auth**: Verify major version, adapter APIs, CSRF hooks, and cookie flags (`HttpOnly; Secure; SameSite=Lax`, `__Host-` prefix) via `node "<skill_dir>/scripts/sniff.js" <pkg> npm`.
- **OAuth 2.1 / OIDC / JWT**: Enforce Auth Code + PKCE (`S256`), exact redirect URI allowlists, explicit JWT `algorithms` pinning (`jose`, `PyJWT` — reject `alg: "none"`), and `JWKS` `kid` key rotation.
- **OWASP Top 10:2025 Baseline**: Align threat checks to **OWASP Top 10:2025** (`A01` Broken Access Control + SSRF, `A03` Software Supply Chain Failures, `A10` Mishandling of Exceptional Conditions / Fail-Closed).

---

## 4. Testing & OpenTelemetry Verification Stack
- **Vitest (v3 -> v4)**: `vitest.workspace.ts` superseded by unified `test.projects` config; multi-browser `instances`, `preview` default browser provider, and `vitest --typecheck` (standalone `vitest typecheck` removed). Check via `sniff.js vitest npm`.
- **Playwright (`@playwright/test`)**: Verify `playwright.config.*` (`webServer`, `baseURL`, `trace: 'on-first-retry'`); use user-facing locators (`getByRole`/`getByLabel`/`getByTestId`) and web-first assertions—never `waitForTimeout`.
- **OpenTelemetry (2025–2026)**: OTel JS SDK 3.0 removed OpenTracing/OpenCensus legacy shims; eBPF auto-instrumentation (OBI 1.0) is stable—verify OTLP endpoints (`4317`/`4318`) and updated HTTP/DB semantic conventions.
- Queries: `site:orm.drizzle.team`, `site:prisma.io/docs`, `site:docs.sqlalchemy.org`, `site:fastapi.tiangolo.com`, `site:vitest.dev`, `site:playwright.dev/docs`, `site:opentelemetry.io/docs`.
