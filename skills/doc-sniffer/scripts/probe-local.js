#!/usr/bin/env node
/**
 * probe-local.js (v1.7.0)
 *
 * Universal, read-only local project detector, SDK/source symbol finder, installed
 * software/toolchain inventory, and Windows desktop app framework fingerprinter.
 * Zero external dependencies.
 *
 * Usage:
 *   node probe-local.js project ["<ProjectDir>"]
 *   node probe-local.js grep "<Symbol>" "<TargetDir>" [--ext=.h,.py,.cs,.rs,.go,.ts,.d.ts] [--max=20]
 *   node probe-local.js env ["<ExtraScanDir1>" "<ExtraScanDir2>" ...]
 *   node probe-local.js ue5 "<Symbol>" ["<UE5_Root_Or_Source_Dir>"] [--max=20]
 *   node probe-local.js app "<AppInstallDir>"
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const DEFAULT_GREP_EXTS = new Set([
  '.h', '.hpp', '.inl', '.c', '.cpp', '.cc',
  '.py', '.pyi', '.cs', '.rs', '.go',
  '.ts', '.tsx', '.d.ts', '.js', '.mjs',
  '.java', '.kt', '.dart', '.gd', '.cmake',
  '.toml', '.json', '.yaml', '.yml',
]);

function safeExists(p) {
  try {
    return Boolean(p) && fs.existsSync(p);
  } catch {
    return false;
  }
}

function safeReaddir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeReadText(filePath, maxBytes = 256 * 1024) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size > maxBytes) return '';
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return '';
  }
}

function runCmd(cmd, args, timeoutMs = 5000) {
  try {
    const res = spawnSync(cmd, args, {
      encoding: 'utf8',
      timeout: timeoutMs,
      windowsHide: true,
    });
    if (res.error) return null;
    const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
    return { status: res.status, output: out };
  } catch {
    return null;
  }
}

function firstLine(text) {
  if (!text) return '';
  return text.split(/\r?\n/).map((s) => s.trim()).find(Boolean) || '';
}

function getExtraScanRoots(cliDirs = []) {
  const fromEnv = (process.env.DOC_SNIFFER_SCAN_ROOTS || '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const combined = [...cliDirs, ...fromEnv].filter((d) => safeExists(d));
  return [...new Set(combined.map((d) => path.resolve(d)))];
}

function discoverUe5Roots(extraRoots = []) {
  const found = new Map();

  for (const envKey of ['UE5_ROOT', 'UE_ROOT', 'UNREAL_ENGINE_ROOT']) {
    const v = process.env[envKey];
    if (v && safeExists(v)) {
      found.set(path.resolve(v).toLowerCase(), { name: envKey, root: path.resolve(v) });
    }
  }

  const programData = process.env.ProgramData || 'C:\\ProgramData';
  const launcherDat = path.join(programData, 'Epic', 'UnrealEngineLauncher', 'LauncherInstalled.dat');
  if (safeExists(launcherDat)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(launcherDat, 'utf8'));
      const list = Array.isArray(parsed.InstallationList) ? parsed.InstallationList : [];
      for (const item of list) {
        if (item && item.InstallLocation && /UE[_-]?5|UE_/i.test(item.AppName || item.InstallLocation)) {
          const r = path.resolve(item.InstallLocation);
          if (safeExists(r)) {
            found.set(r.toLowerCase(), {
              name: item.AppName || path.basename(r),
              version: item.AppVersion || '',
              root: r,
            });
          }
        }
      }
    } catch {
      // Ignore malformed manifest
    }
  }

  const candidateParents = [
    'C:\\Program Files\\Epic Games',
    'D:\\Epic Games',
    'D:\\Program Files\\Epic Games',
    'E:\\Epic Games',
    'E:\\Program Files\\Epic Games',
    ...extraRoots,
    ...extraRoots.map((r) => path.join(r, 'UE5')),
  ];
  for (const parent of candidateParents) {
    if (!safeExists(parent)) continue;
    for (const ent of safeReaddir(parent)) {
      if (ent.isDirectory() && /^UE_/i.test(ent.name)) {
        const full = path.join(parent, ent.name);
        if (!found.has(full.toLowerCase())) {
          found.set(full.toLowerCase(), { name: ent.name, root: full });
        }
      }
    }
  }

  return [...found.values()].map((entry) => ({
    ...entry,
    hasEngineSource: safeExists(path.join(entry.root, 'Engine', 'Source')),
  }));
}

function queryWindowsInstalledApps() {
  if (process.platform !== 'win32') return [];
  const psScript = [
    "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8;",
    "$paths = @('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*');",
    "$re = '(?i)(Blender|3ds Max|DAZ Studio|Maya|Houdini|ZBrush|Substance|Unity|Godot|Unreal|CUDA|Qt |Android Studio|JetBrains|CMake|ComfyUI|Flutter|Rust|Go Programming|\\.NET SDK|OpenJDK|Temurin)';",
    "$items = Get-ItemProperty $paths -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and ($_.DisplayName -match $re) } | Select-Object DisplayName, DisplayVersion, InstallLocation | Sort-Object DisplayName -Unique;",
    "if ($items) { $items | ConvertTo-Json -Compress }"
  ].join(' ');

  const res = runCmd('powershell', ['-NoProfile', '-Command', psScript], 8000);
  if (!res || res.status !== 0 || !res.output) return [];
  try {
    const parsed = JSON.parse(res.output);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function discoverMatchingDirs(parents, regex) {
  const results = [];
  const seen = new Set();
  for (const parent of parents) {
    if (!safeExists(parent)) continue;
    for (const ent of safeReaddir(parent)) {
      if (ent.isDirectory() && regex.test(ent.name)) {
        const full = path.join(parent, ent.name);
        const key = full.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          results.push({ name: ent.name, path: full });
        }
      }
    }
  }
  return results;
}

function probeEnv(cliExtraDirs = []) {
  const extraRoots = getExtraScanRoots(cliExtraDirs);
  console.log('=== Local Environment & Toolchain Probe (Read-Only) ===');
  console.log(`OS:   ${os.platform()} ${os.release()} (${os.arch()})`);
  console.log(`Node: ${process.version}`);
  if (extraRoots.length > 0) {
    console.log(`Extra Scan Roots: ${extraRoots.join('; ')}`);
  }

  console.log('\n[GPU & VRAM]');
  const gpuRes = runCmd('nvidia-smi', ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader'], 5000);
  if (gpuRes && gpuRes.status === 0 && gpuRes.output) {
    for (const line of gpuRes.output.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      const m = line.match(/(\d+)\s*MiB/i);
      const vramMb = m ? parseInt(m[1], 10) : 0;
      const tier = vramMb > 0 ? (vramMb <= 9000 ? ' [8GB-tier: use cloud MCP/API or quantized subprocess w/ full VRAM release before Blender]' : vramMb <= 17000 ? ' [16GB-tier: local fp16/bf16 Image-to-3D ok sequentially]' : ' [24GB+-tier: full local 3D + DCC]') : '';
      console.log(`  - ${line}${tier}`);
    }
  } else {
    console.log('  nvidia-smi not detected (CPU or non-NVIDIA GPU).');
  }

  console.log('\n[CLI Toolchains]');
  const cliChecks = [
    ['python', ['--version']],
    ['uv', ['--version']],
    ['java', ['-version']],
    ['rustc', ['--version']],
    ['go', ['version']],
    ['dotnet', ['--version']],
    ['flutter', ['--version']],
    ['cmake', ['--version']],
    ['vcpkg', ['version']],
    ['docker', ['--version']],
    ['git', ['--version']],
    ['rg', ['--version']],
  ];
  for (const [bin, args] of cliChecks) {
    const res = runCmd(bin, args);
    let ver = 'not found';
    if (res && res.output) {
      const fl = firstLine(res.output);
      if (bin === 'python' && /Microsoft Store|was not found/i.test(res.output)) {
        ver = 'not found (Windows Store stub)';
      } else if (res.status === 0 || (bin === 'java' && /version/i.test(fl))) {
        ver = fl;
      }
    }
    console.log(`  ${bin.padEnd(8)}: ${ver}`);
  }

  console.log('\n[Visual Studio / MSVC]');
  const vswhere = path.join(
    process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
    'Microsoft Visual Studio',
    'Installer',
    'vswhere.exe'
  );
  if (safeExists(vswhere)) {
    const vsPath = runCmd(vswhere, ['-latest', '-products', '*', '-property', 'installationPath']);
    const vsVer = runCmd(vswhere, ['-latest', '-products', '*', '-property', 'catalog_productDisplayVersion']);
    const vsName = runCmd(vswhere, ['-latest', '-products', '*', '-property', 'displayName']);
    console.log(`  Installed: ${firstLine(vsName?.output) || 'Visual Studio'} ${firstLine(vsVer?.output) || ''}`.trimEnd());
    console.log(`  Path:      ${firstLine(vsPath?.output) || 'N/A'}`);
  } else {
    console.log('  vswhere.exe not found');
  }

  console.log('\n[Unreal Engine]');
  const ueRoots = discoverUe5Roots(extraRoots);
  if (ueRoots.length === 0) {
    console.log('  None detected (pass explicit path to `probe-local.js ue5` or set DOC_SNIFFER_SCAN_ROOTS).');
  } else {
    for (const ue of ueRoots) {
      console.log(`  - ${ue.name}${ue.version ? ` (${ue.version})` : ''}: ${ue.root} [Engine/Source: ${ue.hasEngineSource ? 'YES' : 'NO'}]`);
    }
  }

  // Query Windows Registry first so custom drive installs (e.g. D:\projectSoftware\Blender / 3DMax) feed into DCC detection!
  const regApps = queryWindowsInstalledApps();
  const regLocDirs = [];
  for (const a of regApps) {
    if (a.InstallLocation && typeof a.InstallLocation === 'string') {
      const cleanLoc = a.InstallLocation.trim().replace(/^"+|"+$/g, '');
      if (safeExists(cleanLoc)) {
        regLocDirs.push(cleanLoc);
        const parentDir = path.dirname(cleanLoc);
        if (parentDir && parentDir !== cleanLoc && safeExists(parentDir)) {
          regLocDirs.push(parentDir);
        }
      }
    }
  }

  console.log('\n[DCC Tools & Engines (Standard + Registry + Extra Roots)]');
  const dccParents = [...new Set([
    'C:\\Program Files\\Blender Foundation', 'D:\\Blender Foundation', 'D:\\Program Files\\Blender Foundation',
    'C:\\Program Files\\Autodesk', 'D:\\Autodesk', 'D:\\Program Files\\Autodesk',
    'C:\\Program Files\\DAZ 3D', 'D:\\DAZ 3D', 'D:\\Program Files\\DAZ 3D',
    ...extraRoots,
    ...regLocDirs,
  ])];
  const blenders = discoverMatchingDirs(dccParents, /^Blender/i);
  const maxes = discoverMatchingDirs(dccParents, /^3ds Max|^3DMax/i);
  const dazes = discoverMatchingDirs(dccParents, /^DAZStudio|^Daz/i);

  // Also merge direct Registry matches when InstallLocation itself holds the binary (e.g., D:\projectSoftware\ -> blender.exe)
  function mergeRegDcc(list, nameRe, exeNames) {
    const seen = new Set(list.map((x) => path.resolve(x.path).toLowerCase()));
    for (const a of regApps) {
      if (!nameRe.test(a.DisplayName || '')) continue;
      const loc = (a.InstallLocation || '').trim().replace(/^"+|"+$/g, '');
      if (!loc || !safeExists(loc)) continue;
      const absLoc = path.resolve(loc);
      const hasExe = exeNames.some((exe) => safeExists(path.join(absLoc, exe)));
      const label = `${a.DisplayName}${a.DisplayVersion ? ` ${a.DisplayVersion}` : ''}`;
      if (hasExe && !seen.has(absLoc.toLowerCase())) {
        seen.add(absLoc.toLowerCase());
        list.push({ name: label, path: absLoc });
      }
    }
  }
  mergeRegDcc(blenders, /Blender/i, ['blender.exe']);
  mergeRegDcc(maxes, /3ds Max/i, ['3dsmax.exe']);
  mergeRegDcc(dazes, /DAZ Studio/i, ['DAZStudio.exe', 'DAZStudio6.exe']);

  console.log(`  Blender:    ${blenders.length ? blenders.map((b) => `${b.name} (${b.path})`).join('; ') : 'not detected in scanned dirs'}`);
  if (maxes.length) {
    const formatted = maxes.map((m) => {
      const ym = m.name.match(/20(\d{2})/);
      const qtHint = ym ? (parseInt(`20${ym[1]}`, 10) >= 2025 ? 'PySide6/Qt6' : 'PySide2/Qt5') : 'check Qt';
      const hasBatch = safeExists(path.join(m.path, '3dsmaxbatch.exe')) ? ', batch:YES' : '';
      return `${m.name} [${qtHint}${hasBatch}] (${m.path})`;
    });
    console.log(`  3ds Max:    ${formatted.join('; ')}`);
  } else {
    console.log('  3ds Max:    not detected in scanned dirs');
  }
  console.log(`  Daz Studio: ${dazes.length ? dazes.map((d) => `${d.name} (${d.path})`).join('; ') : 'not detected in scanned dirs'}`);

  if (regApps.length > 0) {
    console.log(`\n[Windows Registry Dev/3D/Engine Software (${regApps.length} matched)]`);
    for (const a of regApps.slice(0, 25)) {
      const loc = a.InstallLocation ? ` -> ${a.InstallLocation}` : '';
      console.log(`  - ${a.DisplayName}${a.DisplayVersion ? ` (${a.DisplayVersion})` : ''}${loc}`);
    }
    if (regApps.length > 25) {
      console.log(`  ... and ${regApps.length - 25} more`);
    }
  }

  console.log('\n[ComfyUI]');
  const home = os.homedir();
  const comfyCandidates = [
    process.env.COMFYUI_ROOT,
    path.join(home, 'ComfyUI'),
    'C:\\ComfyUI',
    'D:\\ComfyUI',
    'E:\\ComfyUI',
    'C:\\ComfyUI_windows_portable\\ComfyUI',
    'D:\\ComfyUI_windows_portable\\ComfyUI',
    'E:\\ComfyUI_windows_portable\\ComfyUI',
    ...extraRoots.map((r) => path.join(r, 'ComfyUI')),
    ...extraRoots.map((r) => path.join(r, 'ComfyUI_windows_portable', 'ComfyUI')),
  ].filter(Boolean);
  const comfyFound = [...new Set(comfyCandidates)].filter(
    (p) => safeExists(path.join(p, 'nodes.py')) || safeExists(path.join(p, 'main.py'))
  );
  if (comfyFound.length === 0) {
    console.log('  Not detected in common roots (set COMFYUI_ROOT or pass directory to `probe-local.js env`).');
  } else {
    for (const c of comfyFound) {
      const hasV3 = safeExists(path.join(c, 'comfy_api'));
      console.log(`  - ${c} [comfy_api V3: ${hasV3 ? 'YES' : 'classic only'}]`);
    }
  }

  console.log('\n[3D Asset Registry & Generative 3D Backends]');
  const regCandidates = [
    process.env.FORGE3D_ASSET_REGISTRY,
    path.join(process.cwd(), 'asset_registry.json'),
    path.join(home, 'Desktop', 'AAA3DForge', 'asset_registry.json'),
    path.join(home, 'Desktop', '软件开发', 'AAA3DForge', 'asset_registry.json'),
    ...extraRoots.map((r) => path.join(r, 'asset_registry.json')),
  ].filter(Boolean);
  const regFound = [...new Set(regCandidates)].filter((p) => safeExists(p));
  if (regFound.length > 0) {
    for (const rp of regFound) {
      let summary = '';
      try {
        const parsed = JSON.parse(safeReadText(rp, 512 * 1024));
        const bmCount = parsed && parsed.base_meshes ? Object.keys(parsed.base_meshes).length : 0;
        summary = ` [base_meshes: ${bmCount}, schema: ${parsed.schema_version || 'unknown'}]`;
      } catch {
        summary = ' [invalid JSON]';
      }
      console.log(`  Registry: ${rp}${summary}`);
    }
  } else {
    console.log('  Registry: not found (set FORGE3D_ASSET_REGISTRY or create AAA3DForge/asset_registry.json)');
  }
  const keyFlags = ['TRIPO_API_KEY', 'MESHY_API_KEY', 'HUNYUAN3D_API_KEY'].map(
    (k) => `${k}=${process.env[k] ? 'SET' : 'unset'}`
  );
  console.log(`  Cloud 3D Env: ${keyFlags.join(', ')} (prefer Marketplace tripo-3d/meshy MCP if installed)`);
  console.log('');
}

function probeProject(dirArg) {
  const projectDir = path.resolve(dirArg || '.');
  if (!safeExists(projectDir)) {
    console.error(`[probe-local] Project directory not found: ${projectDir}`);
    process.exit(1);
  }

  const topEntries = safeReaddir(projectDir);
  const topNames = new Set(topEntries.map((e) => e.name.toLowerCase()));
  const stacks = [];
  const manifests = [];
  const recommendedSniff = new Set();
  const recommendedGuides = new Set();

  function hasFile(name) {
    return topNames.has(name.toLowerCase());
  }
  function matchingFiles(re) {
    return topEntries.filter((e) => e.isFile() && re.test(e.name)).map((e) => e.name);
  }

  // Scan root + common depth-1/depth-2 monorepo subdirs (frontend/, backend/, apps/*, packages/*, Plugins/*)
  const scanDirs = [{ dir: projectDir, prefix: '' }];
  const monoContainers = new Set(['apps', 'packages', 'services', 'plugins']);
  const monoLeafs = new Set(['frontend', 'backend', 'client', 'server', 'web', 'api', 'app']);
  for (const ent of topEntries) {
    if (!ent.isDirectory()) continue;
    const low = ent.name.toLowerCase();
    const subPath = path.join(projectDir, ent.name);
    if (monoLeafs.has(low)) {
      scanDirs.push({ dir: subPath, prefix: `${ent.name}/` });
    } else if (monoContainers.has(low)) {
      for (const child of safeReaddir(subPath).slice(0, 12)) {
        if (child.isDirectory() && !child.name.startsWith('.')) {
          scanDirs.push({ dir: path.join(subPath, child.name), prefix: `${ent.name}/${child.name}/` });
        }
      }
    }
  }

  const hasUprojectRoot = matchingFiles(/\.uproject$/i).length > 0;

  for (const { dir: curDir, prefix } of scanDirs) {
    const entries = curDir === projectDir ? topEntries : safeReaddir(curDir);
    const names = new Set(entries.map((e) => e.name.toLowerCase()));
    const hasF = (n) => names.has(n.toLowerCase());
    const matchF = (re) => entries.filter((e) => e.isFile() && re.test(e.name)).map((e) => e.name);

    // 1. Node / JS / TS + Full-Stack DB/ORM/Testing detection
    if (hasF('package.json')) {
      manifests.push(`${prefix}package.json`);
      recommendedSniff.add('npm');
      let detail = `${prefix ? `[${prefix.slice(0, -1)}] ` : ''}Node / JS / TS`;
      try {
        const pkg = JSON.parse(safeReadText(path.join(curDir, 'package.json')));
        const deps = Object.assign({}, pkg.dependencies, pkg.devDependencies);
        const uiDeps = ['react', 'next', 'vue', 'vite', 'tailwindcss', 'electron', '@tauri-apps/api', '@xyflow/react'];
        const fsDeps = ['prisma', '@prisma/client', 'drizzle-orm', 'pg', 'mongoose', 'next-auth', 'better-auth', '@playwright/test', 'vitest', 'jest', '@google/genai'];
        if (uiDeps.some((k) => deps[k])) recommendedGuides.add('java-and-web-ui.md');
        if (fsDeps.some((k) => deps[k]) || safeExists(path.join(curDir, 'prisma')) || matchF(/^drizzle\.config\./i).length > 0 || matchF(/^playwright\.config\./i).length > 0) {
          recommendedGuides.add('fullstack-db-and-testing.md');
        }
        if (deps['@google/genai']) recommendedGuides.add('ml-research-and-genai.md');
        const notable = [...uiDeps, ...fsDeps].filter((k) => deps[k]).slice(0, 8).map((k) => `${k}@${deps[k]}`);
        if (notable.length) detail += ` (${notable.join(', ')})`;
        if (!recommendedGuides.has('java-and-web-ui.md') && !recommendedGuides.has('fullstack-db-and-testing.md')) {
          recommendedGuides.add('java-and-web-ui.md');
        }
      } catch {
        recommendedGuides.add('java-and-web-ui.md');
      }
      stacks.push(detail);
    }

    // 2. Python / ML / Full-Stack / ComfyUI
    if (hasF('pyproject.toml') || hasF('requirements.txt') || hasF('environment.yml') || hasF('uv.lock')) {
      const pyFiles = ['pyproject.toml', 'requirements.txt', 'environment.yml', 'uv.lock'].filter(hasF);
      manifests.push(...pyFiles.map((f) => `${prefix}${f}`));
      recommendedSniff.add('pypi');
      let detail = `${prefix ? `[${prefix.slice(0, -1)}] ` : ''}Python`;
      const pyText = safeReadText(path.join(curDir, 'pyproject.toml')) + '\n' + safeReadText(path.join(curDir, 'requirements.txt'));
      if (/torch|diffusers|transformers|vllm|google-genai|triton/i.test(pyText)) {
        detail += ' (ML / GenAI)';
        recommendedGuides.add('ml-research-and-genai.md');
      }
      if (/fastapi|sqlalchemy|alembic|django|psycopg|pytest|playwright/i.test(pyText) || hasF('alembic.ini')) {
        detail += ' (Full-Stack/DB)';
        recommendedGuides.add('fullstack-db-and-testing.md');
      }
      if (safeExists(path.join(curDir, 'comfy_api')) || /NODE_CLASS_MAPPINGS|comfy_api/i.test(pyText)) {
        detail += ' + ComfyUI';
        recommendedGuides.add('dcc-and-comfyui.md');
      }
      stacks.push(detail);
    }

    // Subdirs stop here unless they contain UE5/Blender plugins
    if (prefix) {
      if (hasF('blender_manifest.toml')) {
        manifests.push(`${prefix}blender_manifest.toml`);
        recommendedGuides.add('dcc-and-comfyui.md');
        stacks.push(`[${prefix.slice(0, -1)}] Blender 4.2+ Extension`);
      }
      continue;
    }

    // 3. Rust
    if (hasF('Cargo.toml')) {
      manifests.push('Cargo.toml');
      recommendedSniff.add('crates');
      recommendedGuides.add('universal-stack-protocol.md');
      const txt = safeReadText(path.join(curDir, 'Cargo.toml'));
      const ed = (txt.match(/^\s*edition\s*=\s*"([^"]+)"/m) || [])[1];
      stacks.push(`Rust${ed ? ` (edition ${ed})` : ''}`);
    }

    // 4. Go
    if (hasF('go.mod')) {
      manifests.push('go.mod');
      recommendedSniff.add('go');
      recommendedGuides.add('universal-stack-protocol.md');
      const txt = safeReadText(path.join(curDir, 'go.mod'));
      const gv = (txt.match(/^\s*go\s+([0-9.]+)/m) || [])[1];
      stacks.push(`Go${gv ? ` (${gv})` : ''}`);
    }

    // 5. Java / Kotlin (Maven / Gradle)
    if (hasF('pom.xml') || hasF('build.gradle') || hasF('build.gradle.kts')) {
      const jFiles = ['pom.xml', 'build.gradle', 'build.gradle.kts'].filter(hasF);
      manifests.push(...jFiles);
      recommendedSniff.add('maven');
      recommendedGuides.add('java-and-web-ui.md');
      stacks.push('Java / Kotlin (Maven/Gradle)');
    }

    // 6. Unreal Engine 5 (check BEFORE .NET/.sln so UE5 .sln is NEVER misclassified as C#/NuGet!)
    const uprojects = matchF(/\.uproject$/i);
    if (uprojects.length > 0) {
      manifests.push(...uprojects);
      recommendedGuides.add('ue5-and-cpp-vs2022.md');
      let assoc = '';
      try {
        const uo = JSON.parse(safeReadText(path.join(curDir, uprojects[0])));
        assoc = uo.EngineAssociation || '';
      } catch {}
      stacks.push(`Unreal Engine${assoc ? ` (${assoc})` : ''}`);
    }

    // 7. C# / .NET / Unity (suppress bare .sln when .uproject exists!)
    const csprojs = matchF(hasUprojectRoot ? /\.(csproj|fsproj)$/i : /\.(csproj|fsproj|sln)$/i);
    const unityVerFile = path.join(curDir, 'ProjectSettings', 'ProjectVersion.txt');
    if (csprojs.length > 0 || hasF('Directory.Packages.props') || safeExists(unityVerFile)) {
      manifests.push(...csprojs);
      if (hasF('Directory.Packages.props')) manifests.push('Directory.Packages.props');
      recommendedSniff.add('nuget');
      recommendedGuides.add('universal-stack-protocol.md');
      if (safeExists(unityVerFile)) {
        manifests.push('ProjectSettings/ProjectVersion.txt');
        const uv = (safeReadText(unityVerFile).match(/m_EditorVersion:\s*(\S+)/) || [])[1];
        stacks.push(`Unity / C#${uv ? ` (${uv})` : ''}`);
      } else {
        stacks.push('.NET / C#');
      }
    }

    // 8. Godot
    if (hasF('project.godot')) {
      manifests.push('project.godot');
      recommendedGuides.add('universal-stack-protocol.md');
      const gt = safeReadText(path.join(curDir, 'project.godot'));
      const feat = (gt.match(/config\/features=PackedStringArray\(([^)]+)\)/) || [])[1];
      stacks.push(`Godot${feat ? ` (${feat})` : ''}`);
    }

    // 9. C / C++ / VS2022 / CMake / vcpkg
    const cppFiles = ['CMakeLists.txt', 'CMakePresets.json', 'vcpkg.json'].filter(hasF).concat(matchF(/\.vcxproj$/i));
    if (cppFiles.length > 0) {
      manifests.push(...cppFiles);
      recommendedGuides.add('ue5-and-cpp-vs2022.md');
      stacks.push('C / C++ (CMake / VS2022 / vcpkg)');
    }

    // 10. Dart / Flutter
    if (hasF('pubspec.yaml')) {
      manifests.push('pubspec.yaml');
      recommendedSniff.add('pub');
      recommendedGuides.add('universal-stack-protocol.md');
      stacks.push('Dart / Flutter');
    }

    // 11. Blender Extension / DCC
    if (hasF('blender_manifest.toml')) {
      manifests.push('blender_manifest.toml');
      recommendedGuides.add('dcc-and-comfyui.md');
      stacks.push('Blender 4.2+ Extension');
    }

    // 12. PHP / Ruby / Terraform / Docker / Ops
    if (hasF('composer.json')) {
      manifests.push('composer.json');
      recommendedGuides.add('universal-stack-protocol.md');
      stacks.push('PHP (Composer)');
    }
    if (hasF('Gemfile')) {
      manifests.push('Gemfile');
      recommendedGuides.add('universal-stack-protocol.md');
      stacks.push('Ruby (Bundler)');
    }
    const tfFiles = matchF(/\.tf$/i);
    if (tfFiles.length > 0) {
      manifests.push(tfFiles[0]);
      recommendedGuides.add('deploy-and-ops.md');
      recommendedGuides.add('universal-stack-protocol.md');
      stacks.push('Terraform / IaC');
    }
    const opsFiles = ['Dockerfile', 'compose.yaml', 'docker-compose.yml', 'nginx.conf', 'Caddyfile'].filter(hasF);
    if (opsFiles.length > 0) {
      manifests.push(...opsFiles);
      recommendedGuides.add('deploy-and-ops.md');
      stacks.push('Containers / Deployment Ops');
    }
  }

  // Optional project-local override file
  const localOverridePath = path.join(projectDir, '.agents', 'doc-sniffer.local.md');
  const hasLocalOverride = safeExists(localOverridePath);

  if (stacks.length === 0) {
    recommendedGuides.add('universal-stack-protocol.md');
  }

  console.log(`=== Universal Project Stack Probe (Read-Only) ===`);
  console.log(`Project Dir:    ${projectDir}`);
  console.log(`Detected Stack: ${stacks.length ? stacks.join(' | ') : 'Unclassified (use Universal Core protocol)'}`);
  console.log(`Manifests:      ${manifests.length ? [...new Set(manifests)].join(', ') : 'none in root'}`);
  console.log(`Local Override: ${hasLocalOverride ? `${localOverridePath} (FOUND — read before sniffing!)` : 'none (optional: .agents/doc-sniffer.local.md)'}`);
  console.log(`Guides to Load: ${[...recommendedGuides].join(', ')}`);
  if (recommendedSniff.size > 0) {
    console.log(`Sniff Sources:  ${[...recommendedSniff].join(', ')} (plus github / arxiv / hf)`);
  }
  console.log('');
}

function parseExtFilter(extArg) {
  if (!extArg) return DEFAULT_GREP_EXTS;
  const set = new Set();
  for (const part of extArg.split(',')) {
    const clean = part.trim().toLowerCase();
    if (!clean) continue;
    set.add(clean.startsWith('.') ? clean : `.${clean}`);
  }
  return set.size > 0 ? set : DEFAULT_GREP_EXTS;
}

function matchesExt(fileName, extSet) {
  const lower = fileName.toLowerCase();
  for (const ext of extSet) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

function searchSourceNode(rootDir, symbol, extSet, maxHits) {
  const hits = [];
  const skipDirs = new Set([
    'node_modules', '.turbo', '.pnpm-store', 'coverage', 'out',
    'thirdparty', 'intermediate', 'binaries', 'deriveddatacache', 'saved',
    '.git', '__pycache__', '.venv', 'venv', 'target', 'dist', 'build', 'obj', '.next', '.cache',
  ]);
  const stack = [rootDir];
  let filesScanned = 0;
  const MAX_FILE_BYTES = 4 * 1024 * 1024;

  while (stack.length > 0 && hits.length < maxHits) {
    const cur = stack.pop();
    for (const ent of safeReaddir(cur)) {
      if (hits.length >= maxHits) break;
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        if (!skipDirs.has(ent.name.toLowerCase())) {
          stack.push(full);
        }
      } else if (ent.isFile() && matchesExt(ent.name, extSet)) {
        let st;
        try {
          st = fs.statSync(full);
        } catch {
          continue;
        }
        if (st.size > MAX_FILE_BYTES) continue;
        filesScanned++;
        let content;
        try {
          content = fs.readFileSync(full, 'utf8');
        } catch {
          continue;
        }
        if (!content.includes(symbol)) continue;
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length && hits.length < maxHits; i++) {
          if (lines[i].includes(symbol)) {
            hits.push({ file: full, line: i + 1, text: lines[i].trim() });
          }
        }
      }
    }
  }

  return { hits, filesScanned };
}

function probeGrep(symbol, targetDir, extSet, maxHits, headingLabel = 'Universal Local SDK/Source Search') {
  if (!symbol || !targetDir) {
    console.error('Usage: node probe-local.js grep "<Symbol>" "<TargetDir>" [--ext=.h,.py,.cs,.rs,.go,.ts,.d.ts] [--max=20]');
    process.exit(1);
  }
  if (!safeExists(targetDir)) {
    console.error(`[probe-local] Search directory not found: ${targetDir}`);
    process.exit(1);
  }
  const absRoot = path.resolve(targetDir);
  console.log(`=== ${headingLabel}: '${symbol}' ===`);
  console.log(`Search Root: ${absRoot}`);

  const rgCheck = runCmd('rg', ['--version']);
  const hasRg = Boolean(rgCheck && rgCheck.status === 0);
  if (hasRg) {
    const rgArgs = ['-n', '--fixed-strings', '--glob', '!**/node_modules/**', '--glob', '!**/ThirdParty/**', '--glob', '!**/.git/**', '--max-count', '5'];
    for (const ext of extSet) {
      rgArgs.push('--glob', `*${ext}`);
    }
    rgArgs.push('--', symbol, absRoot);
    const res = runCmd('rg', rgArgs, 20000);
    const lines = (res?.output || '').split(/\r?\n/).filter(Boolean).slice(0, maxHits);
    console.log(`Engine:      rg (${lines.length} match(es) shown, cap=${maxHits})\n`);
    if (lines.length === 0) console.log('No matches found.');
    else for (const l of lines) console.log(`  ${l}`);
    console.log('');
    return;
  }

  const { hits, filesScanned } = searchSourceNode(absRoot, symbol, extSet, maxHits);
  console.log(`Engine:      Node built-in scanner (rg not installed; scanned ${filesScanned} files, ${hits.length} match(es), cap=${maxHits})\n`);
  if (hits.length === 0) {
    console.log('No matches found.');
  } else {
    for (const h of hits) {
      console.log(`  ${h.file}:${h.line}: ${h.text}`);
    }
  }
  console.log('');
}

function probeUe5(symbol, rootArg, maxHits) {
  if (!symbol) {
    console.error('Usage: node probe-local.js ue5 "<Symbol>" ["<UE5_Root_Or_Source_Dir>"] [--max=20]');
    process.exit(1);
  }

  let searchRoot = '';
  if (rootArg && safeExists(rootArg)) {
    const engSrc = path.join(rootArg, 'Engine', 'Source');
    searchRoot = safeExists(engSrc) ? engSrc : path.resolve(rootArg);
  } else {
    const ueRoots = discoverUe5Roots(getExtraScanRoots()).filter((u) => u.hasEngineSource);
    if (ueRoots.length === 0) {
      console.error('[probe-local] No local UE5 Engine/Source directory found. Pass an explicit UE5 root or Source directory path.');
      process.exit(1);
    }
    ueRoots.sort((a, b) => b.name.localeCompare(a.name));
    searchRoot = path.join(ueRoots[0].root, 'Engine', 'Source');
  }

  probeGrep(symbol, searchRoot, new Set(['.h', '.hpp', '.inl']), maxHits, 'UE5 Local Header Search');
}

function probeApp(appDir) {
  if (!appDir) {
    console.error('Usage: node probe-local.js app "<AppInstallDir>"');
    process.exit(1);
  }
  if (!safeExists(appDir)) {
    console.error(`[probe-local] Target directory not found: ${appDir}`);
    process.exit(1);
  }

  const absDir = path.resolve(appDir);
  const relFiles = [];
  const versionDirs = [];
  const MAX_DEPTH = 3;
  const MAX_ENTRIES = 3000;
  const queue = [{ dir: absDir, depth: 0 }];

  while (queue.length > 0 && relFiles.length < MAX_ENTRIES) {
    const { dir, depth } = queue.shift();
    for (const ent of safeReaddir(dir)) {
      if (relFiles.length >= MAX_ENTRIES) break;
      const full = path.join(dir, ent.name);
      const rel = path.relative(absDir, full);
      if (ent.isDirectory()) {
        if (depth <= 1 && /^\d+\.\d+\.\d+(\.\d+)?$/.test(ent.name)) {
          versionDirs.push(ent.name);
        }
        if (depth < MAX_DEPTH) {
          queue.push({ dir: full, depth: depth + 1 });
        }
      } else if (ent.isFile()) {
        relFiles.push(rel);
      }
    }
  }

  const signatures = [
    {
      name: 'Qt 6',
      patterns: [/^qt6core\.dll$/i, /^qt6widgets\.dll$/i, /^qt6quick\.dll$/i, /^qt6qml\.dll$/i, /^qt6gui\.dll$/i],
      advice: 'Inspect Qt Accessibility / Windows UI Automation (UIA3) and official SDK/IPC; do NOT apply legacy Win32/DUILib or Qt5 assumptions.',
    },
    {
      name: 'Qt 5',
      patterns: [/^qt5core\.dll$/i, /^qt5widgets\.dll$/i, /^qt5gui\.dll$/i],
      advice: 'Qt5 runtime detected; verify PySide2/Qt5 or Windows UIA3 accessibility behavior.',
    },
    {
      name: 'Electron',
      patterns: [/^app\.asar$/i, /^electron\.exe$/i],
      advice: 'Electron desktop app; inspect documented IPC/CLI flags or Windows UIA3.',
    },
    {
      name: 'Chromium Embedded Framework (CEF)',
      patterns: [/^libcef\.dll$/i, /^cef\.pak$/i],
      advice: 'CEF/Chromium shell embedded; UI controls render inside Chromium accessibility tree rather than classic Win32 HWNDs.',
    },
    {
      name: 'WebView2',
      patterns: [/^webview2loader\.dll$/i, /^msedgewebview2\.exe$/i],
      advice: 'Microsoft Edge WebView2 host detected; check hybrid native + web DOM/UIA hierarchy.',
    },
    {
      name: 'WinUI 3 / Windows App SDK',
      patterns: [/^microsoft\.ui\.xaml\.dll$/i, /^microsoft\.windowsappruntime.*\.dll$/i],
      advice: 'Modern WinUI 3 app; use Windows UI Automation (UIA3) and official Windows App SDK contracts.',
    },
    {
      name: '.NET / WPF / WinForms',
      patterns: [/^coreclr\.dll$/i, /^hostfxr\.dll$/i, /^presentationframework\.dll$/i, /^system\.windows\.forms\.dll$/i],
      advice: '.NET desktop runtime detected; UIA3 / FlaUI typically exposes rich AutomationId and ControlPattern trees.',
    },
    {
      name: 'Flutter Desktop',
      patterns: [/^flutter_windows\.dll$/i],
      advice: 'Flutter desktop runtime; relies on Semantics widgets exposed via Windows UIA.',
    },
    {
      name: 'Java / JavaFX / JVM',
      patterns: [/^jvm\.dll$/i, /^javafx.*\.jar$/i],
      advice: 'JVM/JavaFX runtime; check Java Access Bridge / UIA or documented local HTTP/socket APIs.',
    },
    {
      name: 'Legacy Win32 / DUILib / MFC',
      patterns: [/^duilib.*\.dll$/i, /^mfc140.*\.dll$/i, /^wechatwin\.dll$/i],
      advice: 'Legacy Win32/DUILib/MFC artifacts present; verify whether a newer version subfolder (e.g. Qt6/CEF) is the active runtime.',
    },
  ];

  const detected = [];
  for (const sig of signatures) {
    const matches = relFiles.filter((rel) => {
      const base = path.basename(rel);
      return sig.patterns.some((re) => re.test(base));
    });
    if (matches.length > 0) {
      detected.push({ name: sig.name, matches: matches.slice(0, 6), advice: sig.advice });
    }
  }

  console.log(`=== Desktop App Framework Fingerprint (Read-Only) ===`);
  console.log(`Target Dir:      ${absDir}`);
  console.log(`Files Scanned:   ${relFiles.length} (max depth=${MAX_DEPTH})`);
  if (versionDirs.length > 0) {
    console.log(`Version Folders: ${versionDirs.sort().join(', ')}`);
  }

  if (detected.length === 0) {
    console.log('\nDetected Frameworks: None matched known runtime DLLs/bundles (likely pure native Win32/C++, statically linked, or nested deeper).');
    console.log('Next Step: Check executable subfolder or official vendor docs for supported SDK / UIA / IPC interfaces.\n');
    return;
  }

  console.log('\nDetected Frameworks:');
  for (const d of detected) {
    console.log(`  - ${d.name}`);
    console.log(`    Evidence: ${d.matches.join(', ')}`);
    console.log(`    Guidance: ${d.advice}`);
  }
  console.log('');
}

function main() {
  const args = process.argv.slice(2);
  const cmd = (args[0] || '').toLowerCase();

  if (!cmd || cmd === '--help' || cmd === '-h') {
    console.log('Usage:');
    console.log('  node probe-local.js project ["<ProjectDir>"]');
    console.log('  node probe-local.js grep "<Symbol>" "<TargetDir>" [--ext=.h,.py,.cs,.rs,.go,.ts,.d.ts] [--max=20]');
    console.log('  node probe-local.js env ["<ExtraScanDir1>" ...]');
    console.log('  node probe-local.js ue5 "<Symbol>" ["<UE5_Root_Or_Source_Dir>"] [--max=20]');
    console.log('  node probe-local.js app "<AppInstallDir>"');
    process.exit(cmd ? 0 : 1);
  }

  if (cmd === 'env') {
    probeEnv(args.slice(1));
  } else if (cmd === 'project') {
    probeProject(args[1]);
  } else if (cmd === 'grep') {
    const posArgs = [];
    let maxHits = 20;
    let extArg = '';
    for (const a of args.slice(1)) {
      if (a.startsWith('--max=')) {
        const n = parseInt(a.slice(6), 10);
        if (!Number.isNaN(n) && n > 0) maxHits = n;
      } else if (a.startsWith('--ext=')) {
        extArg = a.slice(6);
      } else {
        posArgs.push(a);
      }
    }
    probeGrep(posArgs[0], posArgs[1], parseExtFilter(extArg), maxHits);
  } else if (cmd === 'ue5') {
    const posArgs = [];
    let maxHits = 20;
    for (const a of args.slice(1)) {
      if (a.startsWith('--max=')) {
        const n = parseInt(a.slice(6), 10);
        if (!Number.isNaN(n) && n > 0) maxHits = n;
      } else {
        posArgs.push(a);
      }
    }
    probeUe5(posArgs[0], posArgs[1], maxHits);
  } else if (cmd === 'app') {
    probeApp(args[1]);
  } else {
    console.error(`[probe-local] Unknown subcommand: ${cmd}`);
    process.exit(1);
  }
}

main();
