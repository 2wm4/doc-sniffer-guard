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
     - **UE5 Editor Python Scripting (`import unreal`)**: Verify installed engine's Python API against `Intermediate/PythonStub/unreal.py` when present. High-impact **UE 5.5 verified pitfalls**:
       - **Interchange FBX Override**: UE 5.5 enables `Interchange` for FBX by default, silently ignoring legacy `FbxImportUI` flags (`combine_meshes`, `import_materials`, `MIKK_T_SPACE`). Either migrate to `Interchange` pipelines or explicitly pin `Interchange.FeatureFlags.Import.FBX=0` in `Config/DefaultEngine.ini` `[ConsoleVariables]`.
       - **`TC_MASKS` Sampler Type (SM6 Fatal)**: Textures imported with `TextureCompressionSettings.TC_MASKS` (Roughness/AO/Coat) MUST use `unreal.MaterialSamplerType.SAMPLERTYPE_MASKS`—using `SAMPLERTYPE_LINEAR_COLOR` fails SM6 shader compilation and silently falls back to the default white checkerboard!
       - **Physical EV100 Exposure**: With `r.DefaultFeature.AutoExposure.ExtendDefaultLuminanceRange=True`, `auto_exposure_min/max_brightness` are in **EV100** (indoor `250–450 lux` ≈ `EV100 6.8–7.6`; setting `1.0` = night exposure and overexposes indoor Lumen scenes by ~5.8 stops to solid white).
       - **Headless Commandlet vs Slate Tick Lifecycle**: `UnrealEditor-Cmd.exe -run=pythonscript -NullRHI` returns `None` for `EditorSubsystem`s (e.g., `StaticMeshEditorSubsystem`), and `UnrealEditor.exe -ExecutePythonScript=...` exits immediately without pumping `register_slate_post_tick_callback`. For Nanite/level assembly or GPU Lumen capture, trigger from `Content/Python/init_unreal.py` + a one-shot `.flag` sentinel in full DX12 `UnrealEditor.exe` (delete `.flag` before `unreal.SystemLibrary.quit_editor()`).
       - **Slate Tick Save Reentrancy Crash**: Calling `save_asset()` / `save_current_level()` inside `slate_post_tick_callback` pumps nested Slate progress ticks and crashes with `maximum recursion depth exceeded`. Always guard with a `busy` mutex (`try/finally`), advance `state["phase"]` BEFORE save calls, and unregister callback in outer `except`.
       - **In-Place Material Rebuild & Level Silent-Overwrite Guard (P0)**:
         - When a level is open, `delete_asset()` fails on referenced materials causing `create_asset()` to return `None`. Rebuild existing materials in-place: `load_asset()` -> `MaterialEditingLibrary.delete_all_material_expressions(mat)` -> recreate nodes -> `recompile_material(mat)`.
         - **`new_level()` Silent `False` Overwrite Trap**: `LevelEditorSubsystem.new_level(pkg)` returns `False` without raising when the level exists or cannot switch—deleting actors and saving afterwards **destroys the previously open `.umap`!** Always branch on `EditorAssetLibrary.does_asset_exist(pkg)` (`load_level` vs `new_level`), `assert ok`, AND `assert unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world().get_name() == expected_name` before deleting any actor.
         - **Asset Discovery Before `load_asset()`**: Never guess existing project material/asset names from memory; run `EditorAssetLibrary.list_assets(folder)` first and `assert asset is not None` after loading.
       - **UE 5.5 Python API, Translucent & Alembic Quirks**:
         - No `.post_edit_change()` on `Texture2D`/`StaticMesh` (`set_editor_property` handles it); use plural `MaterialEditingLibrary.connect_material_expressions(...)` (pass `""` target pin for single-input nodes like `Normalize`/`Clamp`); `MP_CustomData0`/`1` are `UMETA(Hidden)` in Python (use `MSM_CLEAR_COAT` default or `MP_SPECULAR`+`MP_ROUGHNESS` mask); `MaterialExpressionLinearInterpolate` lacks `.const_alpha` (wire a `MaterialExpressionConstant` to `"Alpha"`); `MaterialExpressionFresnel`/`Clamp` require `node.set_editor_property("exponent", ...)` / `"min_default"` (no direct attribute assignment); use `StaticMaterial.material_slot_name` (not `imported_material_slot_name`) and `UnrealEditorSubsystem.set_level_viewport_camera_info`.
         - **Translucent Lighting Mode Enum**: Use `unreal.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING` (NOT `TLM_SURFACE_FORWARD_SHADING`, which does not exist in UE 5.5 Python).
         - **High-Res Screenshot Visibility Sync**: `set_is_temporarily_hidden_in_editor()` alone does NOT sync with `take_high_res_screenshot()`; always toggle all 3 together: `comp.set_visibility(show, True)` + `actor.set_is_temporarily_hidden_in_editor(not show)` + `actor.set_actor_hidden_in_game(not show)`.
         - **Dynamic Cloth in UE 5.5 Python (Chaos vs Alembic `GeometryCache`)**: `ClothingAssetCommon.cloth_configs` is read-only with no Python asset-factory/weight-paint API; for 100% automated dynamic cloth playback, export Blender Alembic (`wm.alembic_export(global_scale=100.0, uvs=True, normals=True, face_sets=True)` from `scale_length=1.0` meters) and import into UE5 via `AbcImportSettings` + `AlembicImportType.GEOMETRY_CACHE` with `AbcConversionPreset.CUSTOM`, `rotation=(90, 0, 0)`, `scale=(1, -1, 1)`, `flip_u=False`, `flip_v=True` (verified `0.00 mm` alignment with FBX static meshes; scrub frames via `gc_comp.tick_at_this_time(t, True, False, True)` for SHA-256 anti-stuck-frame verification).
       - **Windows Automation Gotchas**: Unfocused UE5 editor throttles to `8.0 FPS (125 ms)`—run `Slate.bAllowThrottling 0` and `t.MaxFPS 120` before profiling FPS; keep CLI/screenshot paths pure ASCII (stage under project `Scripts/` and `Saved/Captures/`, then copy out); always use raw `r"""..."""` docstrings around Windows paths (`\U` triggers `unicodeescape`).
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
