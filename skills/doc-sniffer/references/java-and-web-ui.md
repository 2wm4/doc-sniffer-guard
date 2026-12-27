# Java & Modern Web / Desktop UI Verification Guide

Use this guide when developing Java backends/desktop UIs, Maven/Gradle builds, or modern Web/Electron/Tauri interfaces.

---

## 1. Java Ecosystem (JDK 17 / 21 / 25, Spring Boot, JavaFX)

1. **Inspect Build Manifests & Toolchain First**:
   - Read `pom.xml`, `build.gradle` / `build.gradle.kts`, `gradle/libs.versions.toml`, `settings.gradle*`, and `module-info.java`.
   - Use `node "<skill_dir>/scripts/sniff.js" <groupId:artifactId> maven` to look up exact latest Maven Central versions before adding or upgrading dependencies.
2. **Spring Boot 3+ / Jakarta EE Migration**:
   - All `javax.servlet.*`, `javax.persistence.*`, `javax.validation.*`, `javax.annotation.*` packages moved to **`jakarta.*`** in Spring Boot 3+ / Jakarta EE 9+.
   - Spring Security 6+ removed `WebSecurityConfigurerAdapter` and chained `antMatchers(...)` -> use `SecurityFilterChain` `@Bean` + `authorizeHttpRequests(...)` + `requestMatchers(...)` with Lambda DSL.
   - Check RestClient (`RestClient.create()`) vs `WebClient` vs deprecated `RestTemplate` patterns.
3. **JavaFX / Desktop UI & Packaging**:
   - Verify JavaFX major version alignment with JDK (`openjfx` 17/21/23+) and modular `requires javafx.controls; requires javafx.fxml;` declarations in `module-info.java`.
   - For Windows desktop packaging, verify `jpackage` / `jlink` flags and HiDPI scaling behavior (`-Dsun.java2d.uiScale` / DPI-aware manifests) rather than copying legacy Java 8 `javapackager` flags.
   - Queries:
     - `site:docs.spring.io "<class_or_migration>" "3."`
     - `site:openjfx.io "<module_or_api>"`

---

## 2. Modern Web & Desktop UI Frameworks

Always inspect `package.json` and lockfiles first, and check latest package releases with `node "<skill_dir>/scripts/sniff.js" <pkg> npm`:

- **React 19**: No `defaultProps`/`propTypes` on function components; `useActionState` replaces `useFormState`; `ref` passed directly as prop without `forwardRef`.
- **Next.js 15+**: `cookies()`, `headers()`, `params`, and `searchParams` are async Promises (`await params`); `fetch` defaults to uncached (`no-store`).
- **Vue 3.5+**: Reactive Props Destructure (`const { count = 0 } = defineProps<...>()`), `useTemplateRef()`.
- **Tailwind CSS v4**: CSS-first `@import "tailwindcss";` and `@theme { ... }` instead of JS `tailwind.config.js` + `@tailwind` directives.
- **Vite 6+**: Environment API and updated `vite.config.ts` plugin hooks.
- **Electron**: Enforce `contextIsolation: true`, `nodeIntegration: false`, and `contextBridge.exposeInMainWorld` + `ipcMain.handle`/`ipcRenderer.invoke` (never expose raw `ipcRenderer` or `remote` module, which was removed).
- **Tauri v2**: Uses `@tauri-apps/api/core` (`invoke`), capability-based ACL JSON (`src-tauri/capabilities/*.json`), and v2 plugin packages (`@tauri-apps/plugin-*`) instead of Tauri v1 `allowlist` and `@tauri-apps/api/tauri`.
