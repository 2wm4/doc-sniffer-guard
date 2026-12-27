# Game Engines & Authorized Reverse-Engineering Toolchains Reference Pack

Use this pack alongside `game-dev-forge` or `authorized-re-lab` to pin game engine frameworks, 3D interchange standards, and legitimate binary/format inspection tools.

## 1. Local First Checks
- Run `node "<skill_dir>/scripts/probe-local.js" project "."` and `env` to detect UE5 (`.uproject`), Unity (`ProjectSettings/ProjectVersion.txt`), Godot (`project.godot`), or custom C++/Rust/TS engines.
- For authorized format/RE workspaces, check installed Python/CLI tooling (`kaitai-struct-compiler`, `construct`, `pefile`, `pyelftools`, `capstone`, `lief`, `trimesh`, `pygltflib`, `pxr`/`usd-core`, `renderdoc`).

## 2. Fast Cloud Sniff Targets (`sniff.js` & Official Docs)
- **Game Engine Frameworks**:
  - UE5 Gameplay Ability System (GAS), Enhanced Input, Mass Entity (ECS), StateTree, CommonUI (`probe-local.js ue5` + `site:dev.epicgames.com`).
  - Godot 4.x GDScript/C# breaking changes (`site:docs.godotengine.org`, `node "<skill_dir>/scripts/sniff.js" "godotengine/godot" github`).
  - Unity 6 / DOTS / Input System / Addressables (`site:docs.unity3d.com`).
  - Rust/Web game frameworks: `node "<skill_dir>/scripts/sniff.js" "bevy" crates`, `"phaser" npm`, `"pixi.js" npm`.
- **3D Formats & Authorized Format Analysis Tools**:
  - glTF 2.0 / KHR extensions / Draco / Meshopt: `site:registry.khronos.org`
  - OpenUSD (`pxr`): `node "<skill_dir>/scripts/sniff.js" "usd-core" pypi`, `"PixarAnimationStudios/OpenUSD" github`
  - Binary format DSL & static inspection: `node "<skill_dir>/scripts/sniff.js" "kaitaistruct" pypi`, `"construct" pypi`, `"lief" pypi`, `"NationalSecurityAgency/ghidra" github`, `"baldurk/renderdoc" github`.

## 3. High-Risk Version & Format Traps
- **Godot 3 vs Godot 4**: Signal syntax (`connect`), `@export`, `CharacterBody3D` (was `KinematicBody`), `Tween` API, and `NavigationServer3D` changed completely.
- **UE5 Input & AI**: Legacy `ActionMappings`/`AxisMappings` deprecated in favor of `EnhancedInput`; Behavior Trees increasingly paired with `StateTree` & `ChooserTable` in UE 5.4/5.5+.
- **3D Binary Format Coordinate & Rotation Conventions**:
  - Always check quaternion order (`XYZW` vs `WXYZ`), matrix majorness (row-major vs column-major), handedness (LH vs RH), up-axis (Y-up vs Z-up), and unit scale (m vs cm) before declaring an animation/rig decoder broken.
