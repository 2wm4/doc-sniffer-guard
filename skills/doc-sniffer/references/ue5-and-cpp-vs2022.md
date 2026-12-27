# UE5 & Visual Studio 2022 C++ Verification Guide

Use this guide before writing or refactoring Unreal Engine 5 C++/Blueprint-exposed code, UE5 Python Editor automation, Digital Twin / 3D & 2D physics simulation systems, Visual Studio 2022 MSVC projects, or C++/Python cross-process bridges.

---

## 1. Unreal Engine 5 (Local Engine Headers First — Zero `rg` Requirement)

Web snippets for UE4/UE5 frequently carry obsolete signatures. Always follow this order:

1. **Discover Local Engine & Pin Project Modules**:
   - Run `node "<skill_dir>/scripts/probe-local.js" env` to locate installed UE5 roots and confirm `Engine/Source` availability.
   - Read `<Project>.uproject` (`EngineAssociation`, enabled `Plugins`).
   - Read `Source/<Module>/<Module>.Build.cs` (`PublicDependencyModuleNames`, `PrivateDependencyModuleNames`, `IncludeOrderVersion`, `CppStandard`, `DefaultBuildSettings`).
2. **Search Local Engine Headers Before Searching the Web**:
   - Use the built-in zero-dependency header probe (automatically uses `rg` if installed, otherwise uses Node's native `.h` scanner):
     ```powershell
     node "<skill_dir>/scripts/probe-local.js" ue5 "<SymbolOrClass>" ["<UE5_Root>"]
     ```
   - Avoid piping the entire `Engine\Source` tree into `Get-ChildItem | Select-String` on Windows without `rg`; always scope to a specific module subfolder (e.g., `Engine\Source\Runtime\Engine\Classes`) or use `probe-local.js ue5`.
   - Read the matched `.h` file with `read_file` to verify:
     - Exact class/method signature, constness, and `#include` path (`IWYU`).
     - `UE_DEPRECATED(...)` macros specifying the exact replacement API for that UE5 minor release.
     - Valid UHT specifiers (`UCLASS`, `USTRUCT`, `UPROPERTY`, `UFUNCTION`, `UPARAM`).
3. **Blueprints <-> C++ Bottom-Layer Coupling & Editor Automation**:
   - Text LLMs cannot directly author binary `.uasset` Blueprint graphs; bridge cleanly through verified C++ and Editor Python layers:
     - **C++ -> Blueprint Exposure**: Check exact signatures in local headers for `UBlueprintFunctionLibrary`, `UFUNCTION(BlueprintCallable, BlueprintPure, BlueprintImplementableEvent, BlueprintNativeEvent, Category="...")`, `UPROPERTY(EditAnywhere, BlueprintReadWrite)`, `DECLARE_DYNAMIC_MULTICAST_DELEGATE_*`, and custom `UK2Node` subclasses (Editor module only).
     - **UE5 Editor Python Scripting (`import unreal`)**: Verify installed engine's Python API (`unreal.EditorAssetLibrary`, `unreal.AssetToolsHelpers`, `unreal.SubobjectDataSubsystem`, `unreal.LevelEditorSubsystem`, `unreal.InterchangeManager`) against the engine's generated `Intermediate/PythonStub/unreal.py` when present!
     - **Asset Import Pipeline (`Interchange` in UE5.3–5.5+)**: Modern UE5 migrates FBX/glTF/USD import from legacy `FbxImportUI` to the **`Interchange` framework** (`UInterchangeManager`, `UInterchangeGenericAssetsPipeline`); inspect local `Engine/Plugins/Interchange/` headers before writing import automation.
4. **High-Churn UE5.4+ Areas (Game Dev, Digital Twin, 3D & 2D Simulation)**:
   - **Build / UBT / UHT**: `EngineIncludeOrderVersion.Unreal5_4` / `5_5`+ (`IWYU` strict headers), `DefaultBuildSettings = BuildSettingsVersion.V5`, `ModuleRules` updates.
   - **Input & UI**: `EnhancedInput` (`UEnhancedInputLocalPlayerSubsystem`, `UEnhancedInputComponent`), `CommonUI` (`UCommonActivatableWidget`), Slate/UMG `TWeakObjectPtr` safety.
   - **Particles & Physics Simulation**: `Niagara` (`UNiagaraComponent`, `UNiagaraFunctionLibrary`, HLSL custom nodes, Data Interfaces, User Parameters), `Chaos` physics / `ChaosVehicles` / `ChaosCloth` / `ChaosDestruction`, deterministic substepping / `AsyncPhysicsTickComponent`.
   - **Gameplay, World & Narrative**: `MassEntity` / `MassSpawner`, `PCG` (`UPCGComponent`, `UPCGNode`), `Mover`, `StateTree`, `GameplayAbilities` (GAS), `DataTable` / `DataAsset` driven narrative/dialogue systems.
   - **Digital Twin & 2D**: `Cesium for Unreal` (geospatial WGS84 <-> UE5), `Pixel Streaming 2` (WebRTC signaling updates), `LiveLink`, `USD Stage` (`USDStageImporter`), `Paper2D` / `PaperZD` for 2D workflows.
   - **Animation & Character**: `AnimNext` / Motion Matching / `ControlRig` / `Mutable` / `IKRig` & `IKRetargeter`.
   - **Math & Coordinate Rigor**: Defer coordinate/unit/energy invariants to `codex-gemini-forge`'s `3d-graphics-rigor` (UE5 left-handed Z-up, centimeters, degrees in `FRotator` vs radians in `FMath`).
5. **Official Docs Query (When Local Headers Are Absent)**:
   - `site:dev.epicgames.com/documentation/en-us/unreal-engine "<ClassOrFeature>" "5.5" OR "5.4" OR "migration"`
   - If Epic's JS-rendered documentation page cannot be summarized via `search_web`, delegate a targeted read to the `browser` subagent.

---

## 2. Visual Studio 2022, MSVC (`v143`), CMake & `vcpkg`

1. **Inspect Project & Toolchain First**:
   - Run `node "<skill_dir>/scripts/probe-local.js" env` (checks `vswhere.exe`, `cmake`, `vcpkg`).
   - Read `.sln`, `*.vcxproj` (`PlatformToolset`, `LanguageStandard`, `WindowsTargetPlatformVersion`), `CMakeLists.txt`, `CMakePresets.json`, `vcpkg.json`.
   - Confirm whether MSVC `v143` (VS2022) builds with `/std:c++20` or `/std:c++latest` (`/Zc:__cplusplus`, `/utf-8`).
2. **vcpkg & CMake Presets**:
   - Prefer manifest mode (`vcpkg.json` + `vcpkg-configuration.json` with `builtin-baseline`) over ad-hoc global `vcpkg install`.
   - Verify `find_package(... CONFIG REQUIRED)` target names from installed `share/<pkg>/*-config.cmake` instead of guessing CMake target names.
3. **Python <-> C++ / UE5 Cross-Boundary Bridges**:
   - **In-Process Bindings**: Check `pybind11` vs `nanobind` version in `pyproject.toml` / `vcpkg.json`; watch GIL rules (`py::gil_scoped_release`) and Windows DLL search paths (`os.add_dll_directory()` in Python 3.8+ on Windows).
   - **Out-of-Process IPC (UE5 / DCC <-> Python AI Services)**:
     - Verify framing/endianness/message length prefix on raw TCP sockets or Windows Named Pipes (`\\.\pipe\...`).
     - Verify Protobuf/gRPC schema versions or JSON/WebSocket payload schemas; never block the UE5 Game Thread on synchronous network/IPC I/O (`AsyncTask` / `UE::Tasks::Launch`).
   - Official queries:
     - `site:learn.microsoft.com/en-us/cpp "<feature_or_error>" Visual Studio 2022`
     - `site:learn.microsoft.com/en-us/vcpkg "<package_or_manifest>"`
