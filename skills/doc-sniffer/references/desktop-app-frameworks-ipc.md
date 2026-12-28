# Windows Desktop Apps & Cross-App Framework IPC Verification Guide

Use this guide before building desktop applications, assistants, cross-app bridges, automation connectors, or UI/IPC integrations with native or hybrid desktop software (Qt 6.8+, Electron 34/35+, Tauri v2, WinUI 3, CEF, WebView2, JavaFX).

---

## 1. Golden Rule: Probe the Installed App's Real Framework First

Modern desktop apps undergo complete UI rewrites across major versions (e.g., migrating from Win32/DUILib or Electron to **Qt 6**, CEF, or WinUI 3 — such as WeChat PC v4 rewriting onto Qt). Tutorials from even 1–2 years ago frequently target the obsolete runtime and fail outright.

Run the read-only local fingerprinter **before** writing any integration or automation code:

```powershell
node "<skill_dir>/scripts/probe-local.js" app "<AppInstallDir>"
```

Verify:
1. **Active Version Subfolder** (e.g., `4.x.x.x` vs legacy `3.9.x.x`) — multi-version Windows installers often keep legacy DLLs beside a newer version folder.
2. **Runtime Framework Fingerprint**:
   - **Qt 6 (6.8+)** (`Qt6Core.dll`, `Qt6Widgets.dll`, `Qt6Quick.dll`, `Qt6Qml.dll`) — modern RHI graphics (D3D12/Vulkan/Metal), compile-time QML checking (`qmllint`), C++20/23.
   - **Qt 5** (`Qt5Core.dll`, `Qt5Widgets.dll`)
   - **Electron (34/35+)** (`app.asar`, `electron.exe`) — Chromium + Node + V8; check `@electron/fuses` & ASAR integrity.
   - **Tauri v2 / WebView2** (`WebView2Loader.dll`, `msedgewebview2.exe`, `src-tauri/capabilities/*.json`).
   - **Chromium Embedded Framework / CEF** (`libcef.dll`, `cef.pak`).
   - **WinUI 3 / Windows App SDK** (`Microsoft.UI.Xaml.dll`, `Microsoft.WindowsAppRuntime*.dll`) — Island hosting, MSIX vs unpackaged, native ARM64.
   - **.NET / WPF / WinForms** (`coreclr.dll`, `PresentationFramework.dll`, `System.Windows.Forms.dll`).
   - **Flutter Desktop** (`flutter_windows.dll`) | **Java / JavaFX** (`jvm.dll`, `javafx*.jar`) | **Legacy Win32/DUILib/MFC** (`DuiLib*.dll`, `mfc140*.dll`).

---

## 2. Select the Matching Compliant Integration Layer

Choose the highest-stability, officially supported channel matching the **verified** framework:

| Priority | Integration Channel | When to Use & What to Verify |
| :--- | :--- | :--- |
| **1 (Best)** | **Official Vendor SDK / Bot API / Webhook / Local RPC** | Always check via `search_web` first whether the app exposes an official API, CLI, plugin SDK, or enterprise webhook. |
| **2** | **Windows UI Automation (UIA3) & Accessibility Tree** | Standard OS accessibility layer (`FlaUI` in C#/.NET, `uiautomation` or `pywinauto(backend="uia")` in Python, Windows COM UIA3): |
| | - *Qt 6.8+ / Qt Quick*: | Maps `QAccessible` to Windows UIA3; classic `FindWindowEx` child HWND enumeration typically sees only one top-level HWND. Verify live `Name`/`ControlType`/`AutomationId`. |
| | - *Electron / CEF / WebView2*: | Controls live in Chromium's UIA accessibility tree (note: Chromium lazily enables accessibility trees unless a UIA client attaches or `--force-renderer-accessibility` is active). |
| | - *WinUI 3 / WPF*: | Rich native UIA3 `AutomationId` and `ControlPattern` (`Invoke`, `Value`, `Text`, `SelectionItem`). |
| | - *Flutter Desktop*: | Exposes accessibility via Flutter `Semantics` -> UIA3. |
| **3** | **Team-Owned Cross-App IPC Bus** | For communication between your own desktop apps and local services (UE5, DCCs, ComfyUI, Java/Python/Rust helpers): enforce strict versioned schemas and authentication over **Windows Named Pipes**, **gRPC / Protobuf**, or **localhost WebSocket / HTTP**. |

---

## 3. Desktop IPC Security, Threading & DPI Guardrails

1. **Securing Team-Owned Local IPC**:
   - **Windows Named Pipes (`\\.\pipe\...`)**: Apply explicit DACL / current-user SID permissions (prevent other local users or low-integrity sandboxed processes from connecting); use explicit length-prefixed framing + max message size cap.
   - **Localhost HTTP / WebSocket**: Bind strictly to `127.0.0.1` (never `0.0.0.0`), require a per-session cryptographically random bearer token (stored in memory or user-ACL file), and reject unexpected `Origin` / `Host` headers to prevent cross-site localhost hijack and DNS rebinding.
   - **App-Internal IPC**: Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, validate `event.senderFrame.url`); Tauri v2 (`@tauri-apps/api/core`, minimal `capabilities/*.json` scopes); Qt (`Qt::QueuedConnection`, `QProcess::start(prog, args)`).
2. **DPI Scaling & Multi-Monitor Coordinates**: On Windows 10/11, declare per-monitor DPI awareness (`SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)`) before reading or clicking UIA bounding rectangles across mixed-DPI monitors.
3. **Compliance & Stability Guardrail**: Never build integrations on undocumented memory offsets, DLL/process injection, credential extraction, or access-control bypasses — they break every patch and violate security boundaries. Stick strictly to official APIs, OS UIA3, and authenticated IPC.
