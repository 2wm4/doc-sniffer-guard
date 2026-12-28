# DCC Pipelines, 3D Asset Sourcing & AI Drawing / ComfyUI Guide

Use this guide when writing scripts, plugins, bridges, 3D asset sourcing/repair workflows, ComfyUI custom nodes, or custom LLM-driven AI drawing architectures across **Blender**, **3ds Max**, **Daz Studio**, and **ComfyUI**.

First run `node "<skill_dir>/scripts/probe-local.js" env` to verify installed local versions before emitting code.

---

## 1. Blender (`bpy` 4.x–5.x+)

Always check the target Blender version (`bpy.app.version` or `probe-local.js env`) before emitting `bpy` code:

1. **Extensions & Manifest (Blender 4.2+)**:
   - Blender 4.2 introduced **Extensions** using `blender_manifest.toml` (replacing legacy single-addon `bl_info` for extension packages, with strict relative imports and wheel bundling rules). Confirm whether the target is a legacy add-on (`bl_info`) or 4.2+ Extension (`blender_manifest.toml`).
2. **Shader & Node Breaking Changes (Blender 4.0+)**:
   - `ShaderNodeBsdfPrincipled` renamed/reorganized sockets in 4.0+: e.g., `"Subsurface"` -> `"Subsurface Weight"`, `"Specular"` -> `"Specular IOR Level"`, `"Coat"`/`"Clearcoat"` -> `"Coat Weight"`, `"Transmission"` -> `"Transmission Weight"`, `"Sheen"` -> `"Sheen Weight"`, `"Emission"` -> `"Emission Color"` + `"Emission Strength"`.
   - Node groups migrated from `node_tree.inputs`/`outputs` to `node_tree.interface.new_socket(...)` in Blender 4.0+.
3. **Render, Geometry Nodes & Python Isolation (Blender 4.2–5.x+)**:
   - **EEVEE Next** (4.2+) changed shadow, raytracing, and material settings (`use_raytracing`, `shadow_resolution_scale`, compositor glare/bloom vs removed legacy bloom toggle).
   - **Python Isolation**: Blender ships its own bundled Python; check `<blender>/<ver>/python/bin/python.exe` rather than system Python when installing wheels or debugging `ImportError`.
4. **Blender 5.1–5.3+ Live MCP, Geometry Nodes, Localized UI & Baking Pitfalls**:
   - **Non-English UI Node & UV Layer Traps**: Never look up shader nodes by English `.name` (localized in Chinese/Japanese/etc. UI)—always match by `node.type` (e.g., `"BSDF_PRINCIPLED"`, `"OUTPUT_MATERIAL"`). Always explicitly create/rename `me.uv_layers[0].name = "UVMap"` on every object BEFORE `bpy.ops.object.join()`; otherwise localized Blender creates default layers like `"UV贴图"` that fail to merge with `"UVMap"`, silently zeroing out UVs on joined parts.
   - **Blender 5.3 `NodesModifier` Breaking Change (`TypeError`)**: Blender 5.3 removed legacy IDProperty dict subscript (`mod[id] = val` / `mod.keys()` raises `TypeError`). Set Geometry Nodes modifier inputs via `getattr(mod.properties.inputs, item.identifier).value = val` (check `hasattr(mod, "properties") and hasattr(mod.properties, "inputs")` with `mod[item.identifier] = val` fallback for `< 5.3`).
   - **Blender 5.3 Geometry Nodes UV, Curve & `bl_idname` Traps**:
     - **GN `UVMap` Must Be `FLOAT2`**: `GeometryNodeStoreNamedAttribute` storing `"UVMap"` MUST use `data_type = "FLOAT2"`, `domain = "CORNER"` (using `"FLOAT_VECTOR"` leaves evaluated `me.uv_layers == []`!). Note: setting a constant `default_value` on a `FLOAT2` socket in Blender 5.3 Python still requires a 3-tuple `(u, v, 0.0)`.
     - **`CurveToMesh` Caps & Orientation**: `Fill Caps=True` silently skips caps on non-cyclic profiles (e.g., open `CurveArc`)—keep closed `MeshCylinder` and unwrap UVs in `CORNER` domain instead. Horizontal `+X` line sweeps map profile `+X -> -Y`, `+Y -> -Z` (below floor); apply `GeometryNodeSetCurveTilt(Tilt = math.pi)` so `(-proj, +height)` maps to `(-Y, +Z)`.
     - **Verified 5.3 `bl_idname`s**: `NodeGroupInput` / `NodeGroupOutput` (not `GeometryNodeGroup*`), `ShaderNodeCombineXYZ` / `ShaderNodeSeparateXYZ` (not `FunctionNode*`), `GeometryNodeInputTangent` (not `GeometryNodeCurveTangent`), `GeometryNodeUVPackIslands` (not `GeometryNodePackUVIslands`); `ShaderNodeMix` (`data_type='RGBA'`) slots are `inputs[6]` (A), `inputs[7]` (B), `outputs[2]` (Result).
   - **Subsurf UV Smoothing**: `SubsurfModifier.uv_smooth = "PRESERVE_BOUNDARIES"` can fold concave boundary UVs during Catmull-Clark subdivision; use `"NONE"` for linear UV subdivision on live cages, or re-unwrap the applied LP mesh cleanly.
   - **Live MCP vs Standalone CLI Scene Saving**: Never call `bpy.ops.wm.read_factory_settings()` inside a live MCP session (it unloads the MCP server add-on). In live MCP multi-scene sessions, build in a dedicated scene and write clean standalone `.blend` outputs via `bpy.data.libraries.write(filepath, {scene}, compress=True)` so you never hijack `bpy.data.filepath` or leak unrelated user scenes. **Exception (Cloth/Physics Cache Persistence)**: `libraries.write()` drops active window scene state and baked point-caches when reopened; for standalone headless CLI builds that must preserve playable Cloth/physics caches, save via `bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)` instead.
   - **Blender 5.3 `bmesh`, Cloth Solver & Windows OpenCV Pitfalls**:
     - **`bmesh` Vertex Index Trap (`-1`)**: Newly created `bmesh.verts.new()` vertices have `v.index == -1` even after `ensure_lookup_table()`; `vg.add([-1], w, "REPLACE")` silently ignores negative indices, leaving Cloth `Pin` vertex groups empty! ALWAYS call `bm.verts.index_update()` before reading `v.index` and assert `-1 not in pin_indices and len(pin_indices) >= N`.
     - **Cloth Solver Performance & Cache Invalidation**: Remove/do not attach `Solidify` or `Subsurf` during Cloth baking (avoids 8–10× collision BVH blowup); run a **single** `ptcache.bake(bake=True)` (never loop frame-by-frame AND call `bake()`), and append `Subsurf` ONLY after baking finishes (toggling modifiers post-sim invalidates unbaked memory caches).
     - **Windows Unicode Path OpenCV Write**: `cv2.imwrite()` silently returns `False` on non-ASCII/Chinese Windows paths (e.g. `软件开发`). Always write 16-bit PNGs via `ok, buf = cv2.imencode(".png", img16); assert ok; buf.tofile(path)`.
   - **MikkTSpace FBX, Normals & Baking Pitfalls**:
     - Pass `use_tspace=True` to `bpy.ops.export_scene.fbx`, but note it **rejects tangent space if ANY N-gon exists** (even 2–11 N-gons on Boolean/cylinder caps). Attach a temporary `TRIANGULATE` modifier (`quad_method="SHORTEST_DIAGONAL"`—NOT `"SHORT_EDGE"`, `ngon_method="BEAUTY"`, `keep_custom_normals=True`) during export and remove it immediately after.
     - Do not call `bmesh.ops.recalc_face_normals` on open 3D trim/relief strips (flips them to `-Z` -> inverted normals / black AO); orient explicitly (`if f.normal.z < 0: f.normal_flip()`).
     - After setting `view_transform = 'Raw'` for 16-bit Normal/AO bakes, restore `view_transform = 'Standard'` before `save_render()` sRGB `BaseColor`—or read float32 `img.pixels` directly and write lossless 8-bit sRGB / 16-bit Linear PNGs.
     - For thin multi-part shells, bake `BaseColor`/`Roughness`/`Coat` ray-free via `EMIT` (`use_selected_to_active=False`) from preserved semantic slots, and isolate per-part `NORMAL`/`AO` bakes with part-adaptive `cage_extrusion`.
   - Query: `site:docs.blender.org/api/current "<symbol_or_node>"` or `site:developer.blender.org/docs/release_notes "<feature>"`

---

## 2. 3ds Max (`pymxs` / MaxScript / Max SDK)

1. **`MaxPlus` Is Removed**:
   - Never generate `import MaxPlus`. Modern 3ds Max (2022–2026+) uses **`pymxs`** (`from pymxs import runtime as rt`) and MaxScript, or the C++ Max SDK (`.dlx`/`.gup`/`.dlo`).
2. **Qt / PySide Migration (`PySide2` -> `PySide6`)**:
   - 3ds Max 2025+ migrated embedded Qt from **PySide2 (Qt5)** to **PySide6 (Qt6)** (`qtmax` helper APIs, `QAction` moved from `QtWidgets` to `QtGui`, `exec_()` -> `exec()`). Check installed version via `probe-local.js env` before building UI dialogs.
3. **MaxScript & C++ Max SDK**:
   - Verify exact `pymxs.runtime` command signatures, undo context (`with pymxs.undo(True, ...):`), and Max SDK VS2022 `PlatformToolset` alignment.
   - Query: `site:help.autodesk.com/view/MAXDEV "<api_or_class>" pymxs OR "Max SDK"`

---

## 3. Daz Studio (Daz Script `.dsa` / SDK / Bridges)

1. **Daz Script (`ECMAScript` / QtScript Engine)**:
   - Daz Studio scripting (`.dsa` / `.dse`) uses Daz's QtScript/ECMAScript runtime (`Scene`, `App`, `DzNode`, `DzObject`, `DzProperty`, `DzContentMgr`, `DzExportMgr`, `DzFileIOSettings`) — it is **not** Node.js or Python.
   - Verify exact `Dz*` class methods, property paths, and `DzSettings` keys from Daz Studio's Scripting API docs before emitting `.dsa` scripts.
2. **Bridges (Daz to Unreal / Daz to Blender) & Asset Export**:
   - Check actual bridge plugin version installed in Daz Studio / UE5 / Blender when automating FBX/DTU/DSON morph, bone hierarchy, or PBR material export; verify Genesis 8 / 8.1 / 9 skeleton, blendshape/morph naming, and material slot conventions.
   - Query: `site:docs.daz3d.com "<DzClass_or_Bridge>"`

---

## 4. 3D Open/Licensed Asset Sourcing, Reconstruction & Repair (DCC -> UE5)

When searching online for high-quality reference 3D models, textures, or rigs to download, reconstruct, repair, and import into UE5:

1. **Authoritative & License-Clear Sources**:
   - **CC0 / Open PBR & Models**: Poly Haven (`polyhaven.com`, also offers public REST API `api.polyhaven.com`), AmbientCG (`ambientcg.com`), Kenney (`kenney.nl`), OpenGameArt.
   - **Creator & Marketplace Catalogs**: Fab / Quixel (`fab.com`), Sketchfab (`sketchfab.com`, filter strictly by Downloadable + license such as CC0/CC-BY), BlenderKit (`blenderkit.com`), Smithsonian 3D / NASA 3D.
   - Use `search_web` first; use the `browser` subagent when inspecting visual previews, interactive license filters, or JS-rendered download pages. Always record source URL and license terms.
2. **Pre-UE5 Mesh, Material & Rig Repair Checklist**:
   - **Units & Coordinate Handedness**: Apply transforms (`Ctrl+A` in Blender), verify meter-to-centimeter scale, forward/up axes, and handedness (defer exact math/color-space invariants to `3d-graphics-rigor`).
   - **Geometry Integrity**: Fix non-manifold edges, loose vertices, zero-area faces, inconsistent face normals, and excessive n-gons (triangulate/quad-remesh cleanly before baking or UE5 Nanite/skeletal import).
   - **UVs & PBR Packing**: Verify non-overlapping UV0 (material) and UV1 (lightmap when not Lumen-only), check OpenGL vs DirectX normal map green-channel (`+Y` vs `-Y`) inversion for UE5, and verify sRGB vs Linear flags on ORM/Roughness/Metallic/Normal textures.
   - **Skeletal / Rig Repair**: Verify root bone at origin, rest pose alignment, bone naming for UE5 `IKRig`/`IKRetargeter` (Manny/Quinn), and weight normalization (`<= 4` or `8` bone influences).

---

## 5. ComfyUI & Custom LLM-Driven AI Drawing Architectures

1. **Inspect Installed ComfyUI Version & Existing Nodes First**:
   - Run `node "<skill_dir>/scripts/probe-local.js" env` or inspect `<ComfyUI>/comfy_api/` vs `nodes.py`, and check live upstream changes with `node "<skill_dir>/scripts/sniff.js" comfyanonymous/ComfyUI github`.
2. **ComfyUI Custom Nodes: Classic Dict vs V3 Schema**:
   - **Classic**: `NODE_CLASS_MAPPINGS`, `NODE_DISPLAY_NAME_MAPPINGS`, `INPUT_TYPES` (`"required"`, `"optional"`, `"hidden"`), `RETURN_TYPES`, `FUNCTION`, `CATEGORY`, `OUTPUT_NODE`, `IS_CHANGED`.
   - **V3 Schema (`comfy_api.latest`)**: `ComfyExtension`, `io.ComfyNode`, typed `define_schema()` (`io.Schema(...)`) and `execute()` classmethods; verify against the target ComfyUI commit before mixing classic and V3 patterns.
   - **Server Routes & WebSocket**: `PromptServer.instance.routes` (`aiohttp.web` async handlers), `/prompt`, `/history/{id}`, `/upload/image`, `/view`, `/ws?clientId=...`. Frontend extensions migrated to Vite/Vue/TS (`app.registerExtension`).
3. **Building a Custom LLM-Driven ComfyUI-Like AI Drawing System**:
   - **Execution Engine Sniffing**: Check live ComfyUI core graph execution & caching (`comfy_execution/graph.py`, `execution.py`, lazy evaluation, dynamic subgraphs) and latest `huggingface/diffusers` pipelines (`node "<skill_dir>/scripts/sniff.js" huggingface/diffusers github` + `node "<skill_dir>/scripts/sniff.js" "<model>" hf`) before designing your own DAG runner.
   - **Node-Graph UI Libraries**: Verify current major versions via `node "<skill_dir>/scripts/sniff.js" <pkg> npm` for `@xyflow/react` (React Flow v12+, renamed from `reactflow`), `@vue-flow/core`, or `litegraph.js`.
   - **LLM-to-Graph Compilation**: Enforce typed graph JSON schemas (Pydantic v2 / JSON Schema), explicit node port type compatibility checks, and dry-run topological cycle/VRAM validation before queueing GPU inference.
   - Query: `site:docs.comfy.org "<topic>"` or `site:github.com/comfyanonymous/ComfyUI "<symbol>"`
