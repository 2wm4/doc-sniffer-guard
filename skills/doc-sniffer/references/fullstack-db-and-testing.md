# Full-Stack Backend, Database, ORM, Auth & Testing Guide

Use this pack for Node/TypeScript or Python full-stack applications (REST/tRPC/GraphQL APIs, PostgreSQL/`pgvector`, Prisma/Drizzle, FastAPI/SQLAlchemy 2/Pydantic v2, OAuth2/OIDC/Session auth, and Vitest/Playwright/pytest verification).

Always resolve `<skill_dir>` to the `doc-sniffer` skill directory (`~/.gemini/config/plugins/doc-sniffer-guard/skills/doc-sniffer`).

---

## 1. Local Manifest & Schema Probe First
1. Run `node "<skill_dir>/scripts/probe-local.js" project "."` (scans root + depth-2 monorepo subdirs like `frontend/`, `backend/`, `apps/*`, `packages/*`).
2. Inspect exact pinned versions in `package.json` / lockfiles / `pyproject.toml`, plus migration configs (`prisma/schema.prisma`, `drizzle.config.*`, `alembic.ini`, `playwright.config.*`, `vitest.config.*`).

---

## 2. Database & ORM Breaking-Change Hotspots
1. **Prisma (`prisma` / `@prisma/client`)**:
   - Check Prisma 5/6/7 changes (`prisma.config.ts`, typedSQL, driver adapters, ESM output paths, `prismaClient` generator updates) via `node "<skill_dir>/scripts/sniff.js" prisma npm`.
2. **Drizzle ORM (`drizzle-orm` / `drizzle-kit`)**:
   - Verify `drizzle-kit` CLI subcommands (`push`, `generate`, `migrate`) and dialect-specific schema imports (`drizzle-orm/pg-core` vs `sqlite-core` vs `mysql-core`) via `node "<skill_dir>/scripts/sniff.js" drizzle-orm npm`.
3. **Python SQLAlchemy 2.x + Alembic + FastAPI + Pydantic v2**:
   - SQLAlchemy 2.0+ removed legacy `Query`-centric patterns in favor of `select(...)` + `Session.execute(...)` / `AsyncSession` (`sqlalchemy.ext.asyncio`), `Mapped[T]` + `mapped_column(...)`.
   - FastAPI modern apps use `lifespan` async context managers (replacing deprecated `@app.on_event("startup"/"shutdown")`) and Pydantic v2 (`model_validate`, `model_dump`, `ConfigDict`).
   - Verify exact versions via `node "<skill_dir>/scripts/sniff.js" sqlalchemy pypi` and `node "<skill_dir>/scripts/sniff.js" fastapi pypi`.
4. **PostgreSQL & `pgvector`**:
   - Check installed PostgreSQL major version and `pgvector` index operators (`hnsw` vs `ivfflat`, `halfvec`, `vector_cosine_ops`) before writing migrations.

---

## 3. Auth, Sessions & Security Contracts
- **Auth.js / NextAuth / Better Auth / Lucia**: Verify active major version (`next-auth` v5 vs v4, `better-auth` adapters, session cookie flags `HttpOnly`/`Secure`/`SameSite`, CSRF protection) via `node "<skill_dir>/scripts/sniff.js" <pkg> npm` before writing middleware or route guards.
- **OAuth2 / OIDC / JWT**: Verify library-specific algorithm pinning (`jose`, `PyJWT`), key rotation (`JWKS`), and redirect-URI allowlisting; never roll custom crypto or silently accept `alg: "none"`.

---

## 4. Automated Verification Stack (Vitest, Jest, pytest, Playwright)
- **Unit & Integration**: Check `vitest` (`vi.mock`, workspace configs) or `pytest` (`pytest-asyncio` `asyncio_mode`) versions via `sniff.js` before editing test configs.
- **E2E Browser Testing (`@playwright/test`)**: Verify `playwright.config.*` (`webServer`, `baseURL`, `trace: 'on-first-retry'`, locator APIs `getByRole`/`getByTestId`) via `node "<skill_dir>/scripts/sniff.js" @playwright/test npm`; prefer resilient role/label locators over brittle CSS/XPath chains and never add blind `waitForTimeout` sleeps.
- Query: `site:orm.drizzle.team`, `site:prisma.io/docs`, `site:docs.sqlalchemy.org`, `site:fastapi.tiangolo.com`, `site:playwright.dev/docs`, `site:vitest.dev`.
