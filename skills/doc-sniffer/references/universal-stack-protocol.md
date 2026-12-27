# Universal Unknown-Stack Verification Protocol (Core Layer)

Use this playbook whenever the task involves a **language, framework, engine, DCC tool, CLI, or internal SDK that does not have a dedicated specialized manual** (e.g., Rust, Go, C#/.NET, Unity, Godot, Houdini, Maya, ZBrush, Substance, Swift, Kotlin, Dart/Flutter, Zig, Terraform, Pulumi, or custom team SDKs).

This protocol guarantees `doc-sniffer-guard` stays equally effective on **any future stack** without needing pre-written domain manuals.

---

## Step 1: Auto-Discover Project Stack & Exact Versions

Never guess the project's version or runtime. Run the universal project detector first:

```powershell
node "<skill_dir>/scripts/probe-local.js" project "."
```

It automatically identifies manifests across 15+ ecosystems (`package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`, `*.csproj`, `Directory.Packages.props`, `pom.xml`, `build.gradle*`, `CMakeLists.txt`, `vcpkg.json`, `*.uproject`, `ProjectSettings/ProjectVersion.txt`, `project.godot`, `pubspec.yaml`, `composer.json`, `Gemfile`, `Dockerfile`, `compose.yaml`, `*.tf`) and checks whether a project-local override `.agents/doc-sniffer.local.md` exists.

If the tool is an installed Windows desktop app or engine (even on non-standard drives like `E:\Projectsoftware\`), run:

```powershell
node "<skill_dir>/scripts/probe-local.js" env "E:\Projectsoftware"
# Or inspect a specific desktop app's runtime framework (Qt6 / Electron / CEF / WinUI / .NET / Win32):
node "<skill_dir>/scripts/probe-local.js" app "<AppInstallDir>"
```

---

## Step 2: Inspect Local Installed SDK, Source, Stubs, or Type Definitions

Local installed code is the highest-authority ground truth for the exact version on this machine. Use the zero-`rg` universal symbol scanner:

```powershell
node "<skill_dir>/scripts/probe-local.js" grep "<SymbolOrClass>" "<LocalSdkOrLibDir>" --ext=.h,.hpp,.py,.pyi,.cs,.rs,.go,.ts,.d.ts,.gd,.dart
```

Where to look by ecosystem:
- **Python**: `<venv>/Lib/site-packages/<pkg>/` (`.py` / `.pyi`)
- **Node / TS**: `node_modules/<pkg>/` (`.d.ts` / `package.json`)
- **Rust**: `%USERPROFILE%\.cargo\registry\src\...\<crate>-<ver>\src\` (`.rs`)
- **Go**: `%USERPROFILE%\go\pkg\mod\...` (`.go`)
- **C# / .NET / Unity**: `%USERPROFILE%\.nuget\packages\<pkg>\<ver>\` or Unity `Editor/Data/Managed/`
- **C++ / CMake / vcpkg / Engines / DCCs**: `vcpkg_installed/`, `Engine/Source/`, `<App>/sdk/include/`, `PythonStub/`
- **CLI Tools**: run `<tool> --version` and `<tool> <subcommand> --help` before guessing flags!

---

## Step 3: Sniff Official Cloud Registry, Release Notes & Docs

Use the 10-source cloud probe (`scripts/sniff.js`) matching the discovered ecosystem:

| Ecosystem | CLI Command | Authoritative Source |
| :--- | :--- | :--- |
| **JavaScript / TS** | `node "<skill_dir>/scripts/sniff.js" <pkg> npm` | `registry.npmjs.org` (fallback `npmmirror`) |
| **Python** | `node "<skill_dir>/scripts/sniff.js" <pkg> pypi` | `pypi.org/pypi/<pkg>/json` |
| **Java / Kotlin** | `node "<skill_dir>/scripts/sniff.js" <group:artifact> maven` | `repo1.maven.org` `maven-metadata.xml` |
| **Rust** | `node "<skill_dir>/scripts/sniff.js" <crate> crates` | `crates.io/api/v1/crates/<crate>` |
| **C# / .NET / Unity** | `node "<skill_dir>/scripts/sniff.js" <PkgId> nuget` | `api.nuget.org/v3-flatcontainer` |
| **Go** | `node "<skill_dir>/scripts/sniff.js" <module/path> go` | `proxy.golang.org/.../@latest` |
| **Dart / Flutter** | `node "<skill_dir>/scripts/sniff.js" <pkg> pub` | `pub.dev/api/packages/<pkg>` |
| **Any Open-Source Tool / Repo** | `node "<skill_dir>/scripts/sniff.js" <owner/repo> github` | GitHub REST API (repo + latest release/tags) |
| **Research Papers** | `node "<skill_dir>/scripts/sniff.js" "<topic_or_id>" arxiv` | `export.arxiv.org/api/query` |
| **AI / ML Models** | `node "<skill_dir>/scripts/sniff.js" "<org/model>" hf` | `huggingface.co/api/models` |

Then run `search_web` using the **official documentation host** returned by `sniff.js` or the project's homepage (e.g., `site:<official-host> "<version>" "<symbol>" OR "breaking changes" OR "migration"`). Only delegate to `browser` when the official doc site is JS-rendered and `search_web` cannot retrieve the signature.

---

## Step 4: Optional Zero-Invasion Project Override (`.agents/doc-sniffer.local.md`)

For niche, proprietary, or internal team tools, projects can drop an optional file at `<workspace>/.agents/doc-sniffer.local.md` **without editing the global `doc-sniffer-guard` plugin**:

```markdown
# Project Doc-Sniffer Overrides
- Official Docs: https://docs.example.com/v3/
- Local SDK Path: E:\SDKs\MyCustomEngine\include
- Registry / Repo: my-org/my-engine (github)
- Known Breaking Notes: v3.2 renamed FooManager -> BarSubsystem
```

Whenever `probe-local.js project` reports `.agents/doc-sniffer.local.md`, read it during Phase 1 and honor its doc domains, local SDK paths, and notes.

You can also set the Windows environment variable `DOC_SNIFFER_SCAN_ROOTS` (e.g., `E:\Projectsoftware;D:\SDKs`) so `probe-local.js env` automatically discovers custom-installed tools across machines.
