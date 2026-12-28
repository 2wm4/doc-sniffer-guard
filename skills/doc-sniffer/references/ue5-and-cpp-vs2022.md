# UE5 & Visual Studio 2022 C++ Verification Guide

Use before authoring/refactoring UE 5.4–5.8 C++/Blueprint code, UE5 Editor Python, Digital Twin / physics simulations, VS2022 MSVC builds, or C++/Python IPC bridges. Cross-ref `3d-graphics-rigor` for coordinate/BRDF invariants.

---

## 1. Unreal Engine 5: Local Engine Headers First (Zero `rg` Required)
1. **Pin Engine & Modules**: Run `node "<skill_dir>/scripts/probe-local.js" env`; read `<Project>.uproject` (`EngineAssociation`, `Plugins`) and `Source/<Module>/<Module>.Build.cs` (`Public/PrivateDependencyModuleNames`, `IncludeOrderVersion`, `CppStandard`, `DefaultBuildSettings`).
2. **Search Local Headers Before Web**: Run `node "<skill_dir>/scripts/probe-local.js" ue5 "<SymbolOrClass>" ["<UE5_Root>"]` (auto-falls back to Node `.h` scanner; NEVER pipe full `Engine\Source` into `Get-ChildItem | Select-String`). Read the `.h` file to verify exact signature, `const`, `IWYU` `#include`, `UE_DEPRECATED(...)` replacements, and UHT specifiers (`UCLASS`, `USTRUCT`, `UPROPERTY`, `UFUNCTION`, `UPARAM`).
3. **C++ <-> Blueprint Bridge**: Verify exact local headers for `UBlueprintFunctionLibrary`, `UFUNCTION(BlueprintCallable|BlueprintPure|BlueprintImplementableEvent|BlueprintNativeEvent)`, `UPROPERTY(EditAnywhere, BlueprintReadWrite)`, `DECLARE_DYNAMIC_MULTICAST_DELEGATE_*`, and Editor-only `UK2Node`.

---

## 2. UE 5.5 / 5.6 Editor Python (`import unreal`) Verified Pitfalls
Check `Intermediate/PythonStub/unreal.py` first. All below are empirically verified in UE 5.5+:

| Trap / Area | Failure Symptom | Mandatory Fix |
| :--- | :--- | :--- |
| **Interchange FBX Override** | UE 5.5+ routes FBX via `Interchange`, silently ignoring `FbxImportUI` (`combine_meshes`, `import_materials`, `MIKK_T_SPACE`) | Migrate to `Interchange` pipelines OR pin `Interchange.FeatureFlags.Import.FBX=0` in `Config/DefaultEngine.ini` `[ConsoleVariables]` |
| **`TC_MASKS` SM6 Fatal** | `TextureCompressionSettings.TC_MASKS` sampled as `SAMPLERTYPE_LINEAR_COLOR` fails SM6 compile -> default white checkerboard | Strictly pair `TC_MASKS` with `unreal.MaterialSamplerType.SAMPLERTYPE_MASKS` |
| **Physical EV100 Exposure** | `ExtendDefaultLuminanceRange=True` treats `min/max_brightness=1.0` as night -> indoor Lumen blows out `+5.8` stops to solid white | Set physical **EV100**: indoor `250–450 lux` = **`6.8–7.6`** (overcast `11–12`, sunny `14–15`) |
| **Headless Commandlet vs. Slate Tick** | `-run=pythonscript -NullRHI` returns `None` for `EditorSubsystem`s; `-ExecutePythonScript` exits before `register_slate_post_tick_callback` pumps | Launch full DX12 `UnrealEditor.exe` via `Content/Python/init_unreal.py` + one-shot `.flag` sentinel (delete `.flag` before `unreal.SystemLibrary.quit_editor()`) |
| **Slate Save Reentrancy** | `save_asset()`/`save_current_level()` inside `slate_post_tick_callback` pumps nested ticks -> `maximum recursion depth exceeded` | Guard with `busy` mutex (`try/finally`), advance `state["phase"]` BEFORE save, unregister callback in outer `except` |
| **Level Overwrite & In-Place Material (P0)** | `new_level(pkg)` silently returns `False` when level exists -> deleting actors & saving **destroys previous `.umap`!** Referenced `delete_asset()` fails -> `create_asset()` returns `None` | Branch `EditorAssetLibrary.does_asset_exist(pkg)` (`load_level` vs `new_level`), `assert ok`, AND `assert get_editor_subsystem(UnrealEditorSubsystem).get_editor_world().get_name() == expected_name`. Rebuild materials in-place (`load_asset` -> `MaterialEditingLibrary.delete_all_material_expressions` -> rebuild -> `recompile_material`). Always `list_assets(folder)` + `assert asset is not None` |
| **Python API & Translucent Quirks** | Attribute errors on `post_edit_change`, `const_alpha`, `TLM_SURFACE_FORWARD_SHADING`, or missing `HighResScreenshot` hide | No `.post_edit_change()` (`set_editor_property` suffices); use plural `connect_material_expressions(..., "")`; `MP_CustomData0/1` are `UMETA(Hidden)` (`MSM_CLEAR_COAT` or `MP_SPECULAR`+`MP_ROUGHNESS`); wire `MaterialExpressionConstant` to `LinearInterpolate` `"Alpha"`; `Fresnel`/`Clamp` need `set_editor_property("exponent"/"min_default")`; use `StaticMaterial.material_slot_name`, `UnrealEditorSubsystem.set_level_viewport_camera_info`, and `TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING`. Sync screenshots with all 3: `comp.set_visibility(show, True)` + `set_is_temporarily_hidden_in_editor(not show)` + `set_actor_hidden_in_game(not show)` |
| **Dynamic Cloth (`Alembic`) & Windows** | `ClothingAssetCommon.cloth_configs` is read-only in Python; unfocused Windows editor throttles to `8.0 FPS`; `\U` fails docstrings | Export Blender `scale_length=1.0` Alembic `global_scale=100.0, uvs=True, normals=True, face_sets=True`; import via `AbcImportSettings` + `AlembicImportType.GEOMETRY_CACHE`, `AbcConversionPreset.CUSTOM`, `rotation=(90,0,0), scale=(1,-1,1), flip_u=False, flip_v=True` (`0.00 mm` parity; scrub `gc_comp.tick_at_this_time(t, True, False, True)`). Run `Slate.bAllowThrottling 0` & `t.MaxFPS 120`, ASCII staging paths, raw `r"""..."""` docstrings |

---

## 3. UE 5.5 -> 5.8 Production Status & High-Churn Systems
| Subsystem | 5.5 -> 5.8 Status & Key Delta | Verification Focus |
| :--- | :--- | :--- |
| **MegaLights & HWRT Lumen** | 5.5 Exp -> 5.6–5.8 stabilized for **60 FPS** open worlds | HWRT area-light denoiser stability, bounded light radii |
| **Substrate** | 5.5–5.6 Beta -> **5.7+ Production-Ready** multi-slab PBR | Legacy `MSM_*` vs `Substrate Slab` (`<= 64–96 B/px`) project setting |
| **Nanite (Skeletal / Foliage / PVE)** | 5.5 Skeletal/Tessellation -> 5.6 Fast Geo Streaming -> **5.7 Exp / 5.8 refined Nanite Foliage** (voxelized far-field + Procedural Vegetation Editor) | Disable Nanite on translucent slots; cap WPO distance |
| **PCG, Character & Animation** | **Skeletal Editor (Prod 5.5)**, **Modular Control Rig**, **Mutable**, **5.6+ MetaHuman Creator**, **5.7+ Production-Ready GPU PCG**, **AnimNext** + Sequencer layers | Verify `AnimBlueprint` vs `AnimNext`, `IKRig`/`IKRetargeter`, `Mutable` garment masking |
| **Interchange / OpenUSD / MaterialX** | Universal importer/exporter across Static/Skeletal/Anim/USD/MaterialX | Audit `Interchange` pipeline overrides & `TC_MASKS` import |

- **Other High-Churn Modules**: `EngineIncludeOrderVersion.Unreal5_4`/`5_5`+, `BuildSettingsVersion.V5`; `EnhancedInput` (`UEnhancedInputLocalPlayerSubsystem`), `CommonUI` (`UCommonActivatableWidget`, `TWeakObjectPtr`); `Niagara` (`UNiagaraComponent`, HLSL/Data Interfaces), `Chaos` (`ChaosCloth`/`ChaosVehicles`/`AsyncPhysicsTickComponent`); `MassEntity`, `PCG` (`UPCGComponent`), `Mover`, `StateTree`, `GAS`, `DataAsset`; `Cesium`, `Pixel Streaming 2`, `LiveLink`, `USDStageImporter`, `Paper2D`/`PaperZD`.
- **Official Query** (when local headers absent): `site:dev.epicgames.com/documentation/en-us/unreal-engine "<ClassOrFeature>" "5.6" OR "5.5" OR "migration"` (delegate JS-rendered Epic pages to `browser`).

---

## 4. Visual Studio 2022 (`v143`), CMake, `vcpkg` & Python IPC Bridges
- **Toolchain Inspection**: Run `probe-local.js env` (`vswhere.exe`, `cmake`, `vcpkg`); check `.sln`/`*.vcxproj` (`PlatformToolset=v143`, `/std:c++20` or `/std:c++latest`, `/Zc:__cplusplus`, `/utf-8`), `CMakePresets.json`, and `vcpkg.json`.
- **vcpkg Manifest Mode**: Prefer `vcpkg.json` + `vcpkg-configuration.json` (`builtin-baseline`) over global installs; verify exact `find_package(... CONFIG REQUIRED)` targets inside `share/<pkg>/*-config.cmake`.
- **Python <-> C++ / UE5 Bridges**: Check `pybind11` vs `nanobind` versions, `py::gil_scoped_release`, and `os.add_dll_directory()` on Python 3.8+ Windows. For out-of-process TCP / Named Pipes (`\\.\pipe\...`) / gRPC / WebSocket IPC, enforce explicit length-prefixed framing and NEVER block the UE5 Game Thread (`AsyncTask` / `UE::Tasks::Launch`).
- Queries: `site:learn.microsoft.com/en-us/cpp "<feature>" Visual Studio 2022` | `site:learn.microsoft.com/en-us/vcpkg "<package>"`
