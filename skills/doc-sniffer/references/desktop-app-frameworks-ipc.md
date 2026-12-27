# Windows Desktop Assistant & Cross-App Framework IPC Guide

Use this guide before building desktop assistants, cross-app bridges, automation connectors, or UI/IPC integrations with third-party Windows desktop software (e.g., messaging clients, office suites, browser shells, or custom workstation tools).

---

## 1. Golden Rule: Probe the Installed App's Real Framework First

Modern desktop applications undergo complete architectural rewrites across major versions (for example, migrating from legacy Win32/DUILib or Electron to **Qt 6**, CEF, or WinUI 3 — such as modern WeChat PC v4 rewriting onto Qt). Blog posts or GitHub snippets from even 1–2 years ago often target the obsolete framework and fail completely.

Always run the read-only local fingerprinter **before** writing any integration or automation code:

```powershell
node "<skill_dir>/scripts/probe-local.js" app "<AppInstallDir>"
```

Check:
1. **Active Version Subfolder** (e.g., `4.x.x.x` vs legacy `3.9.x.x`) — multi-version Windows installers often keep an old DLL next to a new version directory.
2. **Runtime Framework Fingerprint**:
   - **Qt 6** (`Qt6Core.dll`, `Qt6Widgets.dll`, `Qt6Quick.dll`, `Qt6Qml.dll`)
   - **Qt 5** (`Qt5Core.dll`, `Qt5Widgets.dll`)
   - **Electron** (`app.asar`, `electron.exe`)
   - **Chromium Embedded Framework / CEF** (`libcef.dll`, `cef.pak`)
   - **WebView2** (`WebView2Loader.dll`, `msedgewebview2.exe`)
   - **WinUI 3 / Windows App SDK** (`Microsoft.UI.Xaml.dll`, `Microsoft.WindowsAppRuntime*.dll`)
   - **.NET / WPF / WinForms** (`coreclr.dll`, `PresentationFramework.dll`, `System.Windows.Forms.dll`)
   - **Flutter Desktop** (`flutter_windows.dll`)
   - **Java / JavaFX** (`jvm.dll`, `javafx*.jar`)
   - **Legacy Win32 / DUILib / MFC** (`DuiLib*.dll`, `mfc140*.dll`)

---

## 2. Select the Matching Compliant Integration Layer

Choose the highest-stability, officially supported channel that matches the **verified** framework:

| Priority | Integration Channel | When to Use & What to Verify |
| :--- | :--- | :--- |
| **1 (Best)** | **Official Vendor SDK / Bot API / Webhook / Local RPC** | Always check first via `search_web` whether the app provides an official API, enterprise bot/webhook, CLI, or plugin SDK. |
| **2** | **Windows UI Automation (UIA3) & Accessibility Tree** | Standard OS-level accessibility interface for desktop assistants (`FlaUI` in C#/.NET, `uiautomation` or `pywinauto(backend="uia")` in Python, Windows COM UIA3). Verify how the detected framework exposes elements: |
| | - *Qt 6 / Qt Quick*: | Uses Qt Accessibility (`QAccessible`) mapped to Windows UIA; classic `FindWindowEx` child HWND enumeration usually sees only a single top-level window! Verify actual UIA tree (`Name`, `ControlType`, `AutomationId`) on the live version. |
| | - *Electron / CEF / WebView2*: | Controls live in Chromium's accessibility tree (UIA Document/Group/Button roles), not Win32 child HWNDs. |
| | - *WinUI 3 / WPF*: | Rich UIA `AutomationId` and `ControlPattern` (`Invoke`, `Value`, `Text`, `SelectionItem`) support. |
| | - *Flutter Desktop*: | Exposes accessibility via Flutter `Semantics` -> UIA. |
| **3** | **Team-Owned Cross-App IPC Bus** | For communication between your own assistant modules and local services (UE5, DCCs, ComfyUI, Java/Python UIs): use explicit versioned contracts over **Windows Named Pipes** (`\\.\pipe\...`), **gRPC / Protobuf**, or **localhost WebSocket / HTTP** with strict framing and token/origin checks. |

---

## 3. Framework-Shift Sniffing Checklist

1. **Pin Exact Installed App Version**: Query `search_web` with `"<AppName>" "<MajorVersion>" Qt OR UIA OR architecture OR SDK` before relying on older tutorials.
2. **DPI Scaling & Multi-Monitor Coordinates**: On Windows 10/11, verify per-monitor DPI awareness (`SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)`) whenever reading UIA bounding rectangles.
3. **Compliance & Stability Guardrail**: Never build integrations on undocumented memory offsets, DLL/process injection, credential extraction, or access-control bypasses — they violate security boundaries and break on every minor patch. Stick to official APIs, OS accessibility (UIA3), and documented IPC.
