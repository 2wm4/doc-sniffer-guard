# DCC Pipelines, 3D Asset Sourcing & AI Drawing / ComfyUI Guide

Run `node "<skill_dir>/scripts/probe-local.js" env` first to verify installed local versions before writing Blender, 3ds Max, Daz Studio, or ComfyUI code. Cross-ref `aaa-3d-art-lookdev` for modeling/lookdev/rigging standards and `3d-graphics-rigor` for coordinate/BRDF invariants.

---

## 1. Blender (`bpy` 4.x–5.3+)

Verify `bpy.app.version` first. High-impact breaking changes & verified empirical traps:

| Version / Area | Verified API Change or Production Trap | Mandatory Fix |
| :--- | :--- | :--- |
| **4.0+ Shaders & NodeGroups** | `ShaderNodeBsdfPrincipled` renamed sockets (`"Subsurface"`->`"Subsurface Weight"`, `"Specular"`->`"Specular IOR Level"`, `"Coat"`/`"Clearcoat"`->`"Coat Weight"`, `"Transmission"`->`"Transmission Weight"`, `"Sheen"`->`"Sheen Weight"`, `"Emission"`->`"Emission Color"`+`"Emission Strength"`); `node_tree.inputs/outputs` removed | Use exact 4.0+ socket names and `node_tree.interface.new_socket(...)`; check bundled Python `<blender>/<ver>/python/bin/python.exe` for wheel installs |
| **4.2+ Extensions & EEVEE Next** | Extensions use `blender_manifest.toml` (relative imports, wheel bundling) vs legacy `bl_info`; EEVEE Next removed legacy bloom toggle (`use_raytracing`, `shadow_resolution_scale`, compositor glare) | Confirm Extension vs legacy add-on target before scaffolding |
| **5.0–5.3 Color, Hair, Vulkan & OpenUSD** | Built-in **ACES 2.0**, `ACEScg`/`Rec.2020`, HDR (`Rec.2100-PQ`/`HLG`); Hair Curves **`Cylinder`** mode + OpenVDB/SDF GN; **5.2 LTS** (Jul 2026: node-based cloth/hair dynamics in GN, remote asset libs); **5.3** (Nov 2026: default Vulkan backend, native 3DGS, Cycles dispersion, DLSS viewport denoise); OpenUSD `get_prim_map` & `io_blender_mtlx` | Lock OCIO working/view space explicitly; bake unsupported procedural noises before `.mtlx`/USD export; verify Blender 5.2 LTS vs 5.3 runtime before scripting GN dynamics |
| **Localized UI & Pre-Join UVs** | Shader `.name` localizes in CN/JP UI; default UV layer `"UV贴图"` fails to merge with `"UVMap"` on `join()`, zeroing UVs | Match shader nodes strictly by `node.type` (`"BSDF_PRINCIPLED"`, `"OUTPUT_MATERIAL"`); rename `me.uv_layers[0].name = "UVMap"` on EVERY object before `bpy.ops.object.join()` |
| **5.3 `NodesModifier` Inputs** | Removed dict subscript (`mod[id] = val` / `mod.keys()` raises `TypeError`) | Set via `getattr(mod.properties.inputs, item.identifier).value = val` (check `hasattr(mod, "properties") and hasattr(mod.properties, "inputs")` with `mod[id]` fallback for `< 5.3`) |
| **5.3 GN UV, Curves & `bl_idname`** | `StoreNamedAttribute("UVMap")` with `"FLOAT_VECTOR"` leaves `me.uv_layers == []`; `CurveToMesh(Fill Caps=True)` skips open `CurveArc`; `+X` sweep maps profile `+X->-Y, +Y->-Z` | Use `data_type="FLOAT2", domain="CORNER"` (constant socket default still needs 3-tuple `(u,v,0.0)`); keep closed `MeshCylinder` or apply `SetCurveTilt(math.pi)`. Verified 5.3 IDs: `NodeGroupInput`/`Output`, `ShaderNodeCombineXYZ`/`SeparateXYZ`, `GeometryNodeInputTangent`, `GeometryNodeUVPackIslands`; `ShaderNodeMix` (`RGBA`) = `inputs[6]`/`inputs[7]`/`outputs[2]` |
| **Live MCP vs. CLI Save** | `read_factory_settings()` unloads live MCP; `libraries.write()` drops active scene & baked Cloth caches | Live MCP multi-scene: `bpy.data.libraries.write(path, {scene}, compress=True)` + restore user scene. Headless CLI with playable Cloth cache: `bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)` |
| **`bmesh`, Cloth & OpenCV Win** | `bm.verts.new()` has `v.index == -1` even after `ensure_lookup_table()` (`vg.add([-1])` silently empties Pin groups!); `Solidify`/`Subsurf` blow up Cloth BVH `8–10×`; `cv2.imwrite()` silently fails on non-ASCII Windows paths | Call **`bm.verts.index_update()`** + assert `-1 not in pin_indices`; run single `ptcache.bake(bake=True)` w/o `Solidify`/`Subsurf` (append `Subsurf` after); write 16-bit PNG via `ok, buf = cv2.imencode(".png", img16); assert ok; buf.tofile(path)` |
| **Subsurf UV, MikkTSpace & Bake** | `uv_smooth="PRESERVE_BOUNDARIES"` folds concave UVs; FBX `use_tspace=True` aborts if ANY N-gon exists; `recalc_face_normals` flips open trim strips to `-Z`; `'Raw'` view_transform ruins sRGB `save_render()` | Use `uv_smooth="NONE"` on live cages; temp `TRIANGULATE` (`quad_method="SHORTEST_DIAGONAL"`, `ngon_method="BEAUTY"`, `keep_custom_normals=True`) on FBX export; orient open strips explicitly (`if f.normal.z < 0: f.normal_flip()`); read float32 `img.pixels` or restore `view_transform='Standard'`; ray-free `EMIT` (`use_selected_to_active=False`) + part-adaptive `cage_extrusion` |
| **5.3 EEVEE, GP3 LineArt & Compositor** | `BLENDER_EEVEE_NEXT` renamed back to `BLENDER_EEVEE`; `scene.node_tree` & `CompositorNodeComposite` REMOVED (`scene.compositing_node_group` + `NodeGroupOutput` with `Color` output socket); GP3 `LINEART` modifier uses `mod.radius` (NOT `mod.thickness`) AND GP3 `layer.use_lights` defaults `True` (sunlight washes dark ink lines to pale gray!) | Set `scene.render.engine = 'BLENDER_EEVEE'`; create `ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree')`, add `ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')`, wire to `NodeGroupOutput`, assign `scene.compositing_node_group = ng`; GP3 uses `bpy.data.grease_pencils.new()` + `layer.use_lights = False` + `LINEART` modifier (`mod.radius`, `mod.target_layer`, `mod.target_material`) |
| **5.3 Bundled Python & 8 GB VRAM Isolation** | Blender 5.3 bundled Python (`3.13`) ships `numpy` ONLY (no `PIL`/`cv2`/`scipy`); running local 6-8 GB Image-to-3D concurrently with Blender EEVEE/Cycles OOMs RTX 4060 8 GB | Keep ALL in-Blender modules pure `bpy`/`bmesh`/`mathutils`/`numpy` (reserve `PIL`/`cv2` for system Python CLI tools); run local Image-to-3D in an isolated subprocess that exits before launching Blender |

- Query: `site:docs.blender.org/api/current "<symbol_or_node>"` or `site:developer.blender.org/docs/release_notes "<feature>"`

---

## 2. 3ds Max (`pymxs` / MaxScript / Max SDK) & Daz Studio (`.dsa`)

- **3ds Max (2022–2026+)**:
  - **`MaxPlus` is removed**—never emit `import MaxPlus`. Use **`pymxs`** (`from pymxs import runtime as rt`, `with pymxs.undo(True, ...):`), MaxScript, or C++ Max SDK (`.dlx`/`.gup`/`.dlo`, aligned VS2022 `PlatformToolset`).
  - **Headless ReForm Retopology (`3dsmaxbatch.exe`)**: Invoke `3dsmaxbatch.exe <script.py> -v 5` using `RetopologyComponent()` (`reform` engine = `0`, target face count, `preserveHardEdges`, `useAutoEdge`, `computeRetopology()`) for hard-surface/footwear quad retopo.
  - **Qt Migration (3ds Max 2025+)**: Embedded Qt moved **PySide2 (Qt5) -> PySide6 (Qt6)** (`qtmax`, `QAction` in `QtGui`, `exec()` instead of `exec_()`). Query: `site:help.autodesk.com/view/MAXDEV "<api>" pymxs OR "Max SDK"`.
- **Daz Studio (`.dsa` / `.dse` & Bridges)**:
  - Runs **QtScript/ECMAScript** (`Scene`, `App`, `DzNode`, `DzObject`, `DzProperty`, `DzContentMgr`, `DzExportMgr`, `DzFileIOSettings`)—NOT Node.js or Python.
  - Check installed Daz-to-Unreal / Daz-to-Blender / Diffeomorphic bridge version; verify Genesis 8 / 8.1 / 9 bone hierarchy, FBX/DTU/DSON morph naming, and material slots. Query: `site:docs.daz3d.com "<DzClass_or_Bridge>"`.

---

## 3. 3D Asset Sourcing & Pre-UE5 Repair Checklist
- **License-Clear Sources** (record source URL + exact license): CC0 (`polyhaven.com` / `api.polyhaven.com`, `ambientcg.com`, `kenney.nl`, OpenGameArt); Creator/Catalog (`fab.com`, `sketchfab.com` filtered Downloadable + CC0/CC-BY, `blenderkit.com`, Smithsonian/NASA 3D). Use `search_web` first; use `browser` only for visual/JS-filtered inspection.
- **Pre-UE5 Repair Gate**: Apply transforms (`Ctrl+A`), check m->cm scale & handedness (`3d-graphics-rigor`), fix non-manifold/loose verts/zero-area/N-gons, verify UV0 (material) & UV1 (lightmap), flip Normal green (`+Y` GL -> `-Y` DX), lock sRGB vs Linear flags on ORM/Normal, verify root at origin + Manny/Quinn `IKRig` bone names + normalized weights (`<= 4`/`8`).

---

## 4. ComfyUI & Custom LLM-Driven AI Drawing Architectures
- **Sniff Version First**: Inspect `<ComfyUI>/comfy_api/` vs `nodes.py` and `node "<skill_dir>/scripts/sniff.js" comfyanonymous/ComfyUI github`.
- **Custom Nodes (Classic vs. V3 Schema)**:
  - **Classic**: `NODE_CLASS_MAPPINGS`, `NODE_DISPLAY_NAME_MAPPINGS`, `INPUT_TYPES` (`required`/`optional`/`hidden`), `RETURN_TYPES`, `FUNCTION`, `CATEGORY`, `OUTPUT_NODE`, `IS_CHANGED`.
  - **V3 (`comfy_api.latest`)**: `ComfyExtension`, `io.ComfyNode`, typed `define_schema()` (`io.Schema(...)`) & `execute()` classmethods. Never mix classic/V3 without verifying target commit.
  - **Server & Frontend**: `PromptServer.instance.routes` (`aiohttp.web` async), `/prompt`, `/history/{id}`, `/upload/image`, `/view`, `/ws?clientId=...`; Vite/Vue/TS frontend (`app.registerExtension`).
- **Custom LLM-to-DAG Systems**: Sniff `comfy_execution/graph.py` & `execution.py` (lazy eval, dynamic subgraphs), `huggingface/diffusers` (`sniff.js ... github` / `hf`), and node UI packages (`@xyflow/react` v12+ renamed from `reactflow`, `@vue-flow/core`, `litegraph.js`). Validate LLM-emitted graphs via Pydantic v2 / JSON Schema + port-type + topological cycle/VRAM dry-run before GPU dispatch.
- Query: `site:docs.comfy.org "<topic>"` or `site:github.com/comfyanonymous/ComfyUI "<symbol>"`
