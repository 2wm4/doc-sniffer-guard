# Scientific Multi-Physics Simulation & HPC Reference Pack

Use this pack alongside `scientific-multiphysics` or `algo-architecture-lab` to keep scientific solvers, physical constants, and GPU/HPC SDKs strictly up to date.

## 1. Local First Checks
- Run `node "<skill_dir>/scripts/probe-local.js" project "."` and `env` to inspect Python/C++/CUDA/CMake/vcpkg manifests (`pyproject.toml`, `CMakeLists.txt`, `Cargo.toml`, `nvcc --version`).
- Check exact installed solver/HPC versions locally before writing API calls:
  - Python scientific stack: `numpy`, `scipy`, `jax`, `torch`, `taichi`, `warp-lang`, `mujoco`, `fenics`/`dolfinx`, `pybullet`, `openmm`, `rdkit`, `cantera`, `astropy`.
  - C++/GPU stack: `CUDA Toolkit`, `Thrust`, `Eigen`, `OpenFOAM`, `PETSc`, `Trilinos`, `Kokkos`, `Triton`.

## 2. Fast Cloud Sniff Targets (`sniff.js` & Official Hosts)
- **Solver & HPC packages**:
  - `node "<skill_dir>/scripts/sniff.js" "warp-lang" pypi` / `"taichi"` / `"jax"` / `"mujoco"` / `"triton"` / `"scipy"`
  - `node "<skill_dir>/scripts/sniff.js" "NVIDIA/warp" github` / `"taichi-dev/taichi"` / `"google-deepmind/mujoco"` / `"FEniCS/dolfinx"`
- **Frontier Physics / Numerical Methods Papers**:
  - `node "<skill_dir>/scripts/sniff.js" "MPM fracture simulation differentiable" arxiv --sort=relevance`
  - `node "<skill_dir>/scripts/sniff.js" "neural operator Navier-Stokes CFD" arxiv --sort=date`
- **Authoritative Constants & Reference Data (`search_web`)**:
  - Physical constants: `site:physics.nist.gov CODATA`
  - Fluid/thermophysical properties: `site:webbook.nist.gov`
  - Chemical/biological databases: `site:pubchem.ncbi.nlm.nih.gov`, `site:rcsb.org`

## 3. High-Risk Version & API Drift Traps
- **NVIDIA Warp (`warp-lang`)**: Rapid API evolution across `1.x` (`wp.init()`, `@wp.kernel`, `wp.Tape`, `wp.sim` -> `newton` / `ModelBuilder` changes). Always verify installed version before coding.
- **Taichi**: Legacy `ti.init(arch=ti.gpu)` field layouts vs `ndarray`/AOT APIs; check Python 3.12+/3.13 wheel compatibility.
- **JAX (`jax` / `jaxlib`)**: `jax.experimental` promotions, `jax.tree_util` / `jax.tree`, strict PRNG key APIs (`jax.random.key` vs legacy `PRNGKey`), and float64 (`jax_enable_x64`) off by default!
- **NumPy 2.x / SciPy 1.14+**: Removed deprecated aliases (`np.trapz` -> `np.trapezoid`, `scipy.integrate.simps` -> `simpson`, copy semantics).
- **FEniCSx (`dolfinx`) vs Legacy FEniCS (`dolfin`)**: Completely different APIs (UFL/Basix/MPI `dolfinx.fem.form` vs legacy `FunctionSpace`). Never mix legacy FEniCS tutorials into `dolfinx`!
- **CUDA / Triton**: Verify compute capability (`sm_89`, `sm_90`, `sm_120`), warp-level primitives (`__shfl_sync`), and PyTorch `torch.compile` / Triton block pointer changes.
