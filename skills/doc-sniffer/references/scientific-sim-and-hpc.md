# Scientific Multi-Physics Simulation & HPC Reference Pack

Use this pack alongside `scientific-multiphysics` or `algo-architecture-lab` to keep scientific solvers, physical constants, and GPU/HPC SDKs strictly up to date (2025–2026 ecosystem baseline).

## 1. Local First Checks
- Run `node "<skill_dir>/scripts/probe-local.js" project "."` and `env` to inspect Python/C++/CUDA/CMake/vcpkg manifests (`pyproject.toml`, `CMakeLists.txt`, `Cargo.toml`, `nvcc --version`).
- Check exact installed solver/HPC versions locally before writing API calls:
  - Python scientific stack: `numpy`, `scipy`, `jax`, `diffrax`, `jax-cfd`, `torch`, `taichi`, `warp-lang`, `newton`, `mujoco`, `dolfinx`, `openmm`, `cantera`, `pybamm`, `pyscf`, `rdkit`, `astropy`.
  - C++/GPU stack: `CUDA Toolkit`, `Thrust`, `Eigen`, `OpenFOAM`, `PETSc`, `SUNDIALS`, `Trilinos`, `Kokkos`, `Triton`.

## 2. Fast Cloud Sniff Targets (`sniff.js` & Official Hosts)
- **Solver & HPC packages (PyPI / GitHub)**:
  - `node "<skill_dir>/scripts/sniff.js" "warp-lang" pypi` / `"taichi"` / `"jax"` / `"diffrax"` / `"mujoco"` / `"openmm"` / `"cantera"` / `"scipy"`
  - `node "<skill_dir>/scripts/sniff.js" "NVIDIA/warp" github` / `"newton-physics/newton"` / `"NVIDIA/physicsnemo"` / `"FEniCS/dolfinx"` / `"patrick-kidger/diffrax"` / `"google-deepmind/mujoco"` / `"openmm/openmm"` / `"Cantera/cantera"`
- **Frontier Physics / Numerical Methods / SciML Papers**:
  - `node "<skill_dir>/scripts/sniff.js" "MPM fracture simulation differentiable" arxiv --sort=relevance`
  - `node "<skill_dir>/scripts/sniff.js" "neural operator PINN benchmark classical PDE solver" arxiv --sort=date`
  - `node "<skill_dir>/scripts/sniff.js" "machine learning interatomic potential energy conservation" arxiv --sort=date`
- **Authoritative Physical Constants & Reference Databases (`search_web`)**:
  - Fundamental physical constants (**CODATA 2022**): `site:physics.nist.gov/cuu/Constants`
  - Atomic spectra & plasma cross-sections: `site:physics.nist.gov/PhysRefData/ASD`, `site:lxcat.net`
  - Fluid, thermophysical & combustion properties: `site:webbook.nist.gov`, `site:goldbook.iupac.org`, NASA Glenn ThermoBuild / Burcat
  - Chemical, structural & biological constants/models: `site:pubchem.ncbi.nlm.nih.gov`, `site:rcsb.org`, `site:bionumbers.hms.harvard.edu`, `site:ebi.ac.uk/biomodels`, `site:modeldb.science`

## 3. High-Risk 2025–2026 Version & API Drift Traps (Verified Dec 2026 Baselines)
- **NVIDIA Warp (`warp-lang` 1.20.x) & Newton (Linux Foundation)**:
  - **Newton** (NVIDIA + Google DeepMind + Disney Research, built on Warp + OpenUSD) unifies **MuJoCo Warp (MuJoCo 4.2.x)**, Disney's **Kamino**, XPBD, VBD (soft bodies/cables), and implicit MPM—replacing legacy `wp.sim` workflows.
  - Warp 1.10–1.20+ expanded MathDx tile-based GPU shared-memory/Tensor-Core ops, `wp.JetSpace` Hessians, differentiable marching cubes, and `wp.fem` quad/hex meshes; constructing CPU-backed `wp.Mesh` inside CPU graph capture raises `NotImplementedError`; watch strict JIT compiler/`GLIBCXX` matching.
  - NVIDIA Modulus has been succeeded by **NVIDIA PhysicsNeMo** for physics-ML / weather workflows.
- **FEniCSx (`dolfinx` 0.10 -> 0.12.0) vs Legacy FEniCS (`dolfin`)**:
  - Never mix legacy `dolfin` tutorials into `dolfinx`! Latest stable release verified `v0.12.0` (Dec 2026; mixed-dimensional assembly, complex builds, native Windows wheels).
  - **`dolfinx 0.10–0.12` Breaking Changes**: `dolfinx.nls.petsc.NewtonSolver` deprecated for direct PETSc `SNES` via `dolfinx.fem.petsc.NonlinearProblem`; `LinearProblem` requires mandatory `petsc_options_prefix`; `dolfinx.io.gmshio` renamed to `dolfinx.io.gmsh`; `Function.vector` removed in favor of `Function.x.petsc_vec`.
- **OpenMM (`8.6.x`, verified 8.6.1)**: Native **AMD HIP** backend (~2× OpenCL), official `pip` wheels alongside `conda-forge`, native **multistate/REMD sampling**, **ML/MM `PythonForce`** subset isolation (MACE/Allegro on active sites), LCPO implicit solvent, formal charges in `Topology`, and `Context.getState(positions=True)`.
- **Cantera (`3.2.x`, verified 3.2.0)**: Boltzmann electron transport & `ElectronCollisionPlasmaRate` (LXCat cross-sections), Chung high-pressure transport, and linear-Burke collider model; low-level `clib` remains experimental.
- **JAX (`jax` 0.5/0.6+) / Diffrax / MuJoCo 4.2 & MJX**:
  - **`jax_enable_x64` is OFF by default**—MUST enable (`jax.config.update("jax_enable_x64", True)`) for stiff PDEs, conservation checks, and $O(h^p)$ V&V!
  - Modern PRNG (`jax.random.key` vs legacy `PRNGKey`), Diffrax `Kvaerno5` & `RecursiveCheckpointAdjoint`, and **MuJoCo 4.2.0** (Studio/Filament, capstan tendon friction, `MJWarp` GPU backend) vs MJX parity checks.
- **Taichi (`1.7.4+`)**: Legacy `ti.field` layouts vs `ti.ndarray`/AOT APIs; always verify Python 3.12+/3.13 wheel compatibility before selecting.
- **NumPy 2.x / SciPy 1.14+**: Removed deprecated aliases (`np.trapz` → `np.trapezoid`, `scipy.integrate.simps` → `simpson`, stricter copy/dtype promotion rules).
- **CUDA / Triton**: Verify compute capability (`sm_89`, `sm_90`, `sm_120`), warp-level primitives (`__shfl_sync`), and PyTorch `torch.compile` / Triton block pointer changes.
