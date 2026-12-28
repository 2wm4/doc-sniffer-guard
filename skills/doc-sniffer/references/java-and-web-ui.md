# Java & Modern Web / Desktop UI Verification Guide

Use this guide when developing Java backends/desktop UIs, Maven/Gradle builds, or modern Web/Electron/Tauri interfaces (2025–2026 stacks).

---

## 1. Java Ecosystem (JDK 17 / 21 / 25, Spring Boot 3.4/3.5 -> 4.0, JavaFX)

1. **Inspect Build Manifests & Toolchain First**:
   - Read `pom.xml`, `build.gradle` / `build.gradle.kts`, `gradle/libs.versions.toml`, `settings.gradle*`, and `module-info.java`.
   - Use `node "<skill_dir>/scripts/sniff.js" <groupId:artifactId> maven` to verify exact Maven Central versions before adding or upgrading dependencies.
2. **Spring Boot 3.x vs Spring Boot 4.0 Breaking Hotspots**:
   - **Spring Boot 3.x (Jakarta EE 9/10)**: All `javax.servlet/persistence/validation/annotation.*` moved to **`jakarta.*`**; Spring Security 6+ uses `SecurityFilterChain` `@Bean` + `authorizeHttpRequests(...)` + `requestMatchers(...)` Lambda DSL (no `WebSecurityConfigurerAdapter` / `antMatchers`); prefer `RestClient` over legacy `RestTemplate`; Virtual Threads (`spring.threads.virtual.enabled=true`) require avoiding `synchronized` around blocking I/O on JDK 21 (resolved in JDK 24+ JEP 491).
   - **Spring Boot 4.0 (Spring Framework 7, Jakarta EE 11, Servlet 6.1)**:
     - **Jackson 3 Package Rename**: `com.fasterxml.jackson.*` migrated to **`tools.jackson.*`** — breaks custom serializers, `ObjectMapper` imports, and Jackson annotations unless migrated.
     - **Modularized Auto-Configuration**: Split into focused auto-configuration JARs; check starter classpath declarations during 3.x -> 4.x upgrades.
     - **Native OpenTelemetry Starter**: `spring-boot-starter-opentelemetry` auto-configures the OTel SDK and OTLP exporters natively.
     - Minimum Java 17 with first-class Java 21 / 25 support.
3. **JavaFX / Desktop UI & Packaging**:
   - Align `openjfx` major version with JDK (17/21/23+) and declare modular `requires javafx.controls; requires javafx.fxml;` in `module-info.java`.
   - Verify `jpackage` / `jlink` flags and Windows HiDPI scaling (`-Dsun.java2d.uiScale` / DPI-aware manifests).
   - Queries: `site:docs.spring.io "<class_or_migration>" "4.0" OR "3."`, `site:openjfx.io "<module_or_api>"`.

---

## 2. Modern Web & Hybrid Desktop UI Frameworks (2025–2026)

Always inspect `package.json` + lockfiles first, and verify exact releases via `node "<skill_dir>/scripts/sniff.js" <pkg> npm`:

- **React 19**: `ref` passed directly as a regular prop (`forwardRef` deprecated); `defaultProps`/`propTypes` removed on function components; `useActionState` replaces `useFormState`; `useOptimistic` & `use()` API (must be called in render); modern JSX transform mandatory.
- **Next.js 15 / 16**: `cookies()`, `headers()`, `draftMode()`, `params`, and `searchParams` are **async Promises** (`await params`); `fetch` and `GET` Route Handlers default to uncached (`no-store`); client router cache no longer retains infinite stale page segments.
- **Vite 6+**: Introduces the **Environment API** for multi-environment/SSR dev server hooks and ongoing Rolldown bundler alignment — verify plugin hooks before upgrading custom Vite plugins.
- **Tailwind CSS v4 (Oxide Rust Engine)**: CSS-first **`@import "tailwindcss";`** and **`@theme { ... }`** replace `tailwind.config.js` + `@tailwind` directives; PostCSS plugin moved to **`@tailwindcss/postcss`**; Lightning CSS handles vendor prefixing natively; relies on modern CSS (`@property`, `color-mix()`).
- **Vue 3.5+**: Reactive Props Destructure (`const { count = 0 } = defineProps<...>()`), `useTemplateRef()`.
- **Electron (34/35+)**: Enforce `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, and `contextBridge.exposeInMainWorld` + `ipcMain.handle`/`ipcRenderer.invoke` (`remote` removed). Validate `event.senderFrame.url` and harden release builds with `@electron/fuses`.
- **Tauri v2**: Frontend imports `invoke` from **`@tauri-apps/api/core`** (not v1 `@tauri-apps/api/tauri`), uses **Capabilities ACL JSON** (`src-tauri/capabilities/*.json`) replacing v1 `allowlist`, adopts v2 plugin packages (`@tauri-apps/plugin-*`), and supports `ipc::Channel` for high-throughput streaming.
