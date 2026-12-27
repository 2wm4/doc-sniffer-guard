#!/usr/bin/env node
/**
 * sniff.js (v1.7.0)
 *
 * Zero-dependency 10-source cloud metadata & frontier probe CLI for doc-sniffer.
 * Supports: npm, pypi, maven (repo1 authoritative), crates (Rust), nuget (C#/.NET/Unity),
 *           go (Go modules), pub (Dart/Flutter), github, arxiv, hf (Hugging Face).
 *
 * Usage:
 *   node sniff.js <target> [npm|pypi|maven|crates|nuget|go|pub|github|arxiv|hf] [--sort=relevance|date]
 *   node sniff.js --type <source> <target> [--sort=relevance|date]
 */

const http = require('http');
const https = require('https');

const USER_AGENT = 'Antigravity-DocSniffer/1.7 (https://github.com/2wm4/doc-sniffer-guard)';
const TIMEOUT_MS = 12000;
const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5 MB safety cap

const SOURCE_ALIASES = {
  npm: 'npm',
  pypi: 'pypi',
  pip: 'pypi',
  python: 'pypi',
  maven: 'maven',
  mvn: 'maven',
  java: 'maven',
  crates: 'crates',
  cargo: 'crates',
  rust: 'crates',
  nuget: 'nuget',
  dotnet: 'nuget',
  csharp: 'nuget',
  go: 'go',
  golang: 'go',
  pub: 'pub',
  dart: 'pub',
  flutter: 'pub',
  github: 'github',
  gh: 'github',
  arxiv: 'arxiv',
  paper: 'arxiv',
  hf: 'hf',
  huggingface: 'hf',
};

function fetchText(url, extraHeaders = {}, redirectCount = 0, timeoutMs = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return reject(new Error(`Invalid URL: ${url}`));
    }

    const client = parsed.protocol === 'http:' ? http : https;
    const headers = Object.assign({ 'User-Agent': USER_AGENT }, extraHeaders);

    const req = client.get(
      parsed,
      { headers, timeout: timeoutMs },
      (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location &&
          redirectCount < MAX_REDIRECTS
        ) {
          res.resume();
          const nextParsed = new URL(res.headers.location, parsed);
          // Strip sensitive Authorization header on cross-origin redirects!
          const nextHeaders = Object.assign({}, extraHeaders);
          if (nextParsed.host !== parsed.host) {
            for (const k of Object.keys(nextHeaders)) {
              if (k.toLowerCase() === 'authorization') delete nextHeaders[k];
            }
          }
          return fetchText(nextParsed.toString(), nextHeaders, redirectCount + 1, timeoutMs).then(resolve, reject);
        }

        if (res.statusCode >= 400) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} from ${url}`));
        }

        const chunks = [];
        let totalBytes = 0;
        let aborted = false;
        res.on('data', (chunk) => {
          if (aborted) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            aborted = true;
            req.destroy();
            return reject(new Error(`Response exceeded ${MAX_RESPONSE_BYTES} bytes limit from ${url}`));
          }
          chunks.push(buf);
        });
        res.on('end', () => {
          if (!aborted) resolve(Buffer.concat(chunks).toString('utf8'));
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Request timed out after ${timeoutMs / 1000}s: ${url}`));
    });

    req.on('error', reject);
  });
}

async function fetchJson(url, extraHeaders = {}) {
  const raw = await fetchText(url, extraHeaders);
  return JSON.parse(raw);
}

function extractHost(urlStr, fallback) {
  if (!urlStr || typeof urlStr !== 'string') return fallback;
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname || fallback;
  } catch {
    return fallback;
  }
}

function truncateLine(str, maxLen = 120) {
  if (!str || typeof str !== 'string') return 'N/A';
  const clean = str.replace(/\s+/g, ' ').trim();
  if (!clean) return 'N/A';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3)}...` : clean;
}

function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMavenTimestamp(ts) {
  if (!ts || !/^\d{14}$/.test(ts)) return ts || 'N/A';
  return `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}T${ts.slice(8, 10)}:${ts.slice(10, 12)}:${ts.slice(12, 14)}Z`;
}

async function sniffNpm(pkg) {
  console.log(`[doc-sniffer] Querying npm registry for '${pkg}'...`);
  try {
    const encodedPkg = pkg.startsWith('@')
      ? `@${encodeURIComponent(pkg.slice(1).split('/')[0])}%2F${encodeURIComponent(pkg.slice(1).split('/')[1] || '')}`
      : encodeURIComponent(pkg);
    const slimHeaders = { Accept: 'application/vnd.npm.install-v1+json' };

    let latestVersion = '';
    let desc = '';
    let homepage = '';
    let repoUrl = '';
    let license = '';
    let releaseTime = '';

    // Prefer tiny /latest endpoint (~2 KB) over multi-MB full packument!
    try {
      const lat = await fetchJson(`https://registry.npmjs.org/${encodedPkg}/latest`);
      latestVersion = lat.version || '';
      desc = lat.description || '';
      homepage = lat.homepage || '';
      repoUrl = typeof lat.repository === 'string' ? lat.repository : (lat.repository?.url || '');
      license = typeof lat.license === 'string' ? lat.license : (lat.license?.type || '');
    } catch {
      let data;
      try {
        data = await fetchJson(`https://registry.npmjs.org/${encodedPkg}`, slimHeaders);
      } catch {
        data = await fetchJson(`https://registry.npmmirror.com/${encodedPkg}`, slimHeaders);
      }
      latestVersion = data['dist-tags']?.latest || '';
      const releaseData = data.versions?.[latestVersion] || {};
      desc = data.description || releaseData.description || '';
      homepage = data.homepage || releaseData.homepage || '';
      repoUrl = typeof releaseData.repository === 'string' ? releaseData.repository : (releaseData.repository?.url || '');
      license = data.license || releaseData.license || '';
      if (data.time) releaseTime = data.time[latestVersion] || '';
    }

    if (!latestVersion) {
      throw new Error(`Package '${pkg}' found without a valid latest version`);
    }

    console.log(`\n=== NPM Package: ${pkg} ===`);
    console.log(`Latest Version: ${latestVersion}`);
    console.log(`Description:    ${truncateLine(desc, 180)}`);
    console.log(`Homepage:       ${homepage || 'N/A'}`);
    console.log(`Repository:     ${repoUrl || 'N/A'}`);
    console.log(`License:        ${truncateLine(license, 120)}`);
    if (releaseTime) console.log(`Latest Release: ${releaseTime}`);

    const host = extractHost(homepage, 'npmjs.com');
    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  site:${host} ${pkg} ${latestVersion} migration breaking changes\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch npm metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffPyPI(pkg) {
  console.log(`[doc-sniffer] Querying PyPI registry for '${pkg}'...`);
  try {
    const data = await fetchJson(`https://pypi.org/pypi/${encodeURIComponent(pkg)}/json`);
    const info = data.info || {};

    console.log(`\n=== PyPI Package: ${pkg} ===`);
    console.log(`Latest Version: ${info.version}`);
    console.log(`Summary:        ${truncateLine(info.summary, 180)}`);
    console.log(`Requires-Py:    ${info.requires_python || 'N/A'}`);
    console.log(`Homepage:       ${info.home_page || info.project_urls?.Homepage || 'N/A'}`);
    console.log(`Documentation:  ${info.docs_url || info.project_urls?.Documentation || 'N/A'}`);
    console.log(`License:        ${truncateLine(info.license_expression || info.license, 120)}`);

    const docUrl =
      info.docs_url || info.project_urls?.Documentation || info.home_page || info.project_urls?.Homepage;
    const host = extractHost(docUrl, 'pypi.org');

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  site:${host} ${pkg} ${info.version} migration breaking changes\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch PyPI metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function fetchRepo1MavenMeta(groupId, artifactId) {
  const groupPath = groupId.split('.').join('/');
  const metaUrl = `https://repo1.maven.org/maven2/${groupPath}/${encodeURIComponent(artifactId)}/maven-metadata.xml`;
  const xml = await fetchText(metaUrl);
  const mRelease = xml.match(/<release>([^<]+)<\/release>/);
  const mLatest = xml.match(/<latest>([^<]+)<\/latest>/);
  const mUpdated = xml.match(/<lastUpdated>([^<]+)<\/lastUpdated>/);
  const versionMatches = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map((m) => m[1].trim());
  const latestVersion =
    (mRelease && mRelease[1].trim()) ||
    (mLatest && mLatest[1].trim()) ||
    versionMatches[versionMatches.length - 1] ||
    '';
  return {
    latestVersion,
    updatedIso: mUpdated ? formatMavenTimestamp(mUpdated[1].trim()) : 'N/A',
    recentVersions: versionMatches.slice(-5),
    source: 'repo1.maven.org',
  };
}

async function sniffMaven(coord) {
  console.log(`[doc-sniffer] Querying Maven Central for '${coord}'...`);
  const parts = coord.split(':').map((s) => s.trim()).filter(Boolean);
  let groupId = '';
  let artifactId = '';

  if (parts.length >= 2) {
    groupId = parts[0];
    artifactId = parts[1];
  } else if (parts.length === 1) {
    artifactId = parts[0];
  } else {
    console.error('[doc-sniffer] Invalid Maven coordinate. Use <groupId:artifactId> or <artifactId>.');
    process.exitCode = 2;
    return;
  }

  try {
    let resolvedGroup = groupId;
    let resolvedArtifact = artifactId;
    let latestVersion = '';
    let updatedIso = 'N/A';
    let recentVersions = [];
    let source = '';

    if (resolvedGroup) {
      try {
        const meta = await fetchRepo1MavenMeta(resolvedGroup, resolvedArtifact);
        if (meta.latestVersion) {
          latestVersion = meta.latestVersion;
          updatedIso = meta.updatedIso;
          recentVersions = meta.recentVersions;
          source = meta.source;
        }
      } catch {
        // Fall through to Solr search
      }
    }

    if (!latestVersion) {
      const q = resolvedGroup
        ? `g:${encodeURIComponent(resolvedGroup)}+AND+a:${encodeURIComponent(resolvedArtifact)}`
        : `a:${encodeURIComponent(resolvedArtifact)}`;
      const searchUrl = `https://search.maven.org/solrsearch/select?q=${q}&rows=5&wt=json`;
      const data = await fetchJson(searchUrl);
      const docs = data?.response?.docs || [];
      if (docs.length > 0) {
        const doc = docs[0];
        resolvedGroup = doc.g || resolvedGroup;
        resolvedArtifact = doc.a || resolvedArtifact;
        latestVersion = doc.latestVersion || doc.v || '';
        source = 'search.maven.org';
        if (doc.timestamp) {
          updatedIso = new Date(doc.timestamp).toISOString();
        }
        if (resolvedGroup) {
          try {
            const meta = await fetchRepo1MavenMeta(resolvedGroup, resolvedArtifact);
            if (meta.latestVersion) {
              latestVersion = meta.latestVersion;
              updatedIso = meta.updatedIso;
              recentVersions = meta.recentVersions;
              source = meta.source;
            }
          } catch {
            // Keep Solr result
          }
        }
      }
    }

    if (!latestVersion) {
      throw new Error(`No Maven artifact found for '${coord}'`);
    }

    console.log(`\n=== Maven Artifact: ${resolvedGroup}:${resolvedArtifact} ===`);
    console.log(`Latest Version: ${latestVersion} (via ${source})`);
    console.log(`Updated:        ${updatedIso}`);
    if (recentVersions.length > 0) {
      console.log(`Recent Tags:    ${recentVersions.join(', ')}`);
    }
    console.log(`Central URL:    https://central.sonatype.com/artifact/${resolvedGroup}/${resolvedArtifact}/${latestVersion}`);

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  "${resolvedGroup}" "${resolvedArtifact}" ${latestVersion} migration OR "breaking changes"\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch Maven metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffCrates(pkg) {
  console.log(`[doc-sniffer] Querying crates.io for '${pkg}'...`);
  try {
    const data = await fetchJson(`https://crates.io/api/v1/crates/${encodeURIComponent(pkg)}`);
    const c = data.crate || {};
    const latest = c.max_stable_version || c.max_version || c.newest_version || 'N/A';

    console.log(`\n=== Rust Crate: ${c.name || pkg} ===`);
    console.log(`Latest Stable:  ${latest}${c.newest_version && c.newest_version !== latest ? ` (newest: ${c.newest_version})` : ''}`);
    console.log(`Description:    ${truncateLine(c.description, 180)}`);
    console.log(`Updated:        ${c.updated_at || 'N/A'}`);
    console.log(`Documentation:  ${c.documentation || `https://docs.rs/${c.name || pkg}/${latest}`}`);
    console.log(`Repository:     ${c.repository || 'N/A'}`);
    console.log(`Downloads:      ${c.downloads ?? 'N/A'}`);

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  site:docs.rs/${c.name || pkg} ${latest} OR "breaking changes"\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch crates.io metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffNuGet(pkg) {
  console.log(`[doc-sniffer] Querying NuGet registry for '${pkg}'...`);
  try {
    const idLower = pkg.trim().toLowerCase();
    const data = await fetchJson(`https://api.nuget.org/v3-flatcontainer/${encodeURIComponent(idLower)}/index.json`);
    const versions = Array.isArray(data.versions) ? data.versions : [];
    if (versions.length === 0) {
      throw new Error(`No NuGet versions found for '${pkg}'`);
    }
    const stableVersions = versions.filter((v) => !v.includes('-'));
    const latestStable = stableVersions[stableVersions.length - 1] || versions[versions.length - 1];
    const latestAny = versions[versions.length - 1];

    console.log(`\n=== NuGet Package: ${pkg} ===`);
    console.log(`Latest Stable:  ${latestStable}${latestAny !== latestStable ? ` (prerelease: ${latestAny})` : ''}`);
    console.log(`Recent Tags:    ${versions.slice(-5).join(', ')}`);
    console.log(`NuGet URL:      https://www.nuget.org/packages/${encodeURIComponent(pkg)}/${latestStable}`);

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  "${pkg}" ${latestStable} "breaking changes" OR migration\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch NuGet metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffGo(mod) {
  console.log(`[doc-sniffer] Querying Go module proxy for '${mod}'...`);
  try {
    const cleanMod = mod.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const escaped = cleanMod.replace(/[A-Z]/g, (ch) => `!${ch.toLowerCase()}`);
    const data = await fetchJson(`https://proxy.golang.org/${escaped}/@latest`);

    console.log(`\n=== Go Module: ${cleanMod} ===`);
    console.log(`Latest Version: ${data.Version || 'N/A'}`);
    console.log(`Released:       ${data.Time || 'N/A'}`);
    console.log(`Go Docs URL:    https://pkg.go.dev/${cleanMod}@${data.Version || ''}`);

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  site:pkg.go.dev/${cleanMod} ${data.Version || ''} OR "breaking"\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch Go module metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffPub(pkg) {
  console.log(`[doc-sniffer] Querying pub.dev for '${pkg}'...`);
  try {
    const data = await fetchJson(`https://pub.dev/api/packages/${encodeURIComponent(pkg)}`);
    const latest = data.latest || {};
    const pubspec = latest.pubspec || {};

    console.log(`\n=== Dart / Flutter Package: ${data.name || pkg} ===`);
    console.log(`Latest Version: ${latest.version || 'N/A'}`);
    console.log(`Published:      ${latest.published || 'N/A'}`);
    console.log(`Description:    ${truncateLine(pubspec.description, 180)}`);
    console.log(`SDK Constraint: ${pubspec.environment?.sdk || 'N/A'}`);
    console.log(`Repository:     ${pubspec.repository || pubspec.homepage || 'N/A'}`);
    console.log(`Pub URL:        https://pub.dev/packages/${encodeURIComponent(data.name || pkg)}`);

    console.log(`\nRecommended Sniffing Query:`);
    console.log(`  site:pub.dev/packages/${data.name || pkg} ${latest.version || ''} changelog OR migration\n`);
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch pub.dev metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffGitHub(target) {
  console.log(`[doc-sniffer] Querying GitHub API for '${target}'...`);
  const headers = { Accept: 'application/vnd.github+json' };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const cleanTarget = target.replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    const isRepoSlug = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleanTarget);

    if (isRepoSlug) {
      const repo = await fetchJson(`https://api.github.com/repos/${cleanTarget}`, headers);
      let latestTag = 'N/A';
      let releaseDate = 'N/A';
      let releaseUrl = '';

      try {
        const rel = await fetchJson(`https://api.github.com/repos/${cleanTarget}/releases/latest`, headers);
        latestTag = rel.tag_name || rel.name || 'N/A';
        releaseDate = rel.published_at || 'N/A';
        releaseUrl = rel.html_url || '';
      } catch {
        try {
          const tags = await fetchJson(`https://api.github.com/repos/${cleanTarget}/tags?per_page=3`, headers);
          if (Array.isArray(tags) && tags.length > 0) {
            latestTag = tags.map((t) => t.name).join(', ');
          }
        } catch {
          // Ignore tag lookup failure
        }
      }

      console.log(`\n=== GitHub Repo: ${repo.full_name} ===`);
      console.log(`Description:    ${truncateLine(repo.description, 180)}`);
      console.log(`Default Branch: ${repo.default_branch || 'N/A'}`);
      console.log(`Language:       ${repo.language || 'N/A'}`);
      console.log(`Stars:          ${repo.stargazers_count ?? 'N/A'}`);
      console.log(`Last Pushed:    ${repo.pushed_at || 'N/A'}`);
      console.log(`Latest Release: ${latestTag}${releaseDate !== 'N/A' ? ` (${releaseDate})` : ''}`);
      if (releaseUrl) console.log(`Release URL:    ${releaseUrl}`);
      console.log(`Homepage:       ${repo.homepage || repo.html_url || 'N/A'}`);

      console.log(`\nRecommended Sniffing Query:`);
      console.log(`  site:github.com/${repo.full_name} releases OR "breaking" OR migration\n`);
    } else {
      const res = await fetchJson(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(cleanTarget)}&sort=stars&order=desc&per_page=5`,
        headers
      );
      const items = res.items || [];
      console.log(`\n=== GitHub Search: ${cleanTarget} (top ${items.length}) ===`);
      for (const r of items) {
        console.log(`- ${r.full_name} [★${r.stargazers_count}] (${r.language || 'N/A'}, pushed ${r.pushed_at?.slice(0, 10) || 'N/A'})`);
        if (r.description) console.log(`  ${truncateLine(r.description, 160)}`);
        console.log(`  ${r.html_url}`);
      }
      console.log('');
    }
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch GitHub metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffArxiv(query, sortMode = 'relevance') {
  const sortBy = sortMode === 'date' ? 'submittedDate' : 'relevance';
  console.log(`[doc-sniffer] Querying arXiv API for '${query}' (sort=${sortMode})...`);
  try {
    const trimmed = query.trim();
    const isArxivId = /^(\d{4}\.\d{4,5}(v\d+)?|[a-z-]+(\.[A-Z]{2})?\/\d{7}(v\d+)?)$/i.test(trimmed);

    async function fetchArxivEntries(searchQuery, byId = false) {
      // arXiv's API expects '+' for query spaces rather than '%20' (avoids server stalls/timeouts)
      const encodedQ = encodeURIComponent(searchQuery).replace(/%20/g, '+');
      const url = byId
        ? `https://export.arxiv.org/api/query?id_list=${encodedQ}`
        : `https://export.arxiv.org/api/query?search_query=${encodedQ}&sortBy=${sortBy}&sortOrder=descending&max_results=5`;
      let xml;
      try {
        xml = await fetchText(url, {}, 0, 20000);
      } catch (e) {
        if (/HTTP 429/.test(e.message)) {
          await new Promise((r) => setTimeout(r, 3500));
          xml = await fetchText(url, {}, 0, 20000);
        } else {
          throw e;
        }
      }
      return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
    }

    let entries = [];
    if (isArxivId) {
      entries = await fetchArxivEntries(trimmed, true);
    } else {
      const hasOperator = /\b(ti|au|abs|cat|all):|\b(AND|OR|ANDNOT)\b|"/.test(trimmed);
      if (hasOperator) {
        entries = await fetchArxivEntries(trimmed, false);
      } else {
        const words = trimmed.split(/\s+/).filter(Boolean);
        const expr = words.length > 1 ? words.map((w) => `all:${w}`).join(' AND ') : `all:${trimmed}`;
        entries = await fetchArxivEntries(expr, false);
      }
    }

    if (entries.length === 0) {
      console.log(`\n=== arXiv: No results for '${trimmed}' ===\n`);
      return;
    }

    const label = sortMode === 'date' ? 'newest first' : 'relevance ranked';
    console.log(`\n=== arXiv Results: ${trimmed} (${entries.length} shown, ${label}) ===`);
    for (const entry of entries) {
      const idRaw = (entry.match(/<id>([\s\S]*?)<\/id>/) || [])[1] || '';
      const idClean = idRaw.trim().replace(/^https?:\/\/arxiv\.org\/abs\//, '');
      const title = decodeXmlEntities((entry.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || 'N/A');
      const published = ((entry.match(/<published>([\s\S]*?)<\/published>/) || [])[1] || '').trim().slice(0, 10);
      const summary = decodeXmlEntities((entry.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || '');
      const authors = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((a) => decodeXmlEntities(a[1]));
      const authorStr = authors.length > 4 ? `${authors.slice(0, 4).join(', ')} et al.` : authors.join(', ');
      const cats = [...entry.matchAll(/<category[^>]*term="([^"]+)"/g)].map((c) => c[1]).slice(0, 4);

      console.log(`\n- [${idClean}] (${published}) ${title}`);
      console.log(`  Authors:    ${authorStr || 'N/A'}`);
      if (cats.length > 0) console.log(`  Categories: ${cats.join(', ')}`);
      console.log(`  URL:        https://arxiv.org/abs/${idClean}`);
      if (summary) {
        console.log(`  Summary:    ${summary.length > 220 ? `${summary.slice(0, 220)}...` : summary}`);
      }
    }
    console.log('');
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch arXiv metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

async function sniffHuggingFace(target) {
  console.log(`[doc-sniffer] Querying Hugging Face Hub for '${target}'...`);
  const headers = {};
  const token = process.env.HF_TOKEN || process.env.HUGGING_FACE_HUB_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const cleanTarget = target.replace(/^https?:\/\/huggingface\.co\//i, '').replace(/\/+$/, '');
    const isModelId = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleanTarget);

    if (isModelId) {
      const m = await fetchJson(`https://huggingface.co/api/models/${cleanTarget}`, headers);
      console.log(`\n=== Hugging Face Model: ${m.id || cleanTarget} ===`);
      console.log(`Pipeline Tag:   ${m.pipeline_tag || 'N/A'}`);
      console.log(`Library Name:   ${m.library_name || 'N/A'}`);
      console.log(`Last Modified:  ${m.lastModified || 'N/A'}`);
      console.log(`Downloads:      ${m.downloads ?? 'N/A'} | Likes: ${m.likes ?? 'N/A'}`);
      console.log(`Gated:          ${m.gated ? String(m.gated) : 'false'}`);
      if (Array.isArray(m.tags) && m.tags.length > 0) {
        console.log(`Tags:           ${m.tags.slice(0, 10).join(', ')}`);
      }
      console.log(`Model Card:     https://huggingface.co/${m.id || cleanTarget}`);
      console.log(`\nRecommended Sniffing Query:`);
      console.log(`  site:huggingface.co/${m.id || cleanTarget} OR "${m.library_name || 'diffusers'}" "${cleanTarget.split('/')[1]}"\n`);
    } else {
      const models = await fetchJson(
        `https://huggingface.co/api/models?search=${encodeURIComponent(cleanTarget)}&sort=likes&direction=-1&limit=5`,
        headers
      );
      console.log(`\n=== Hugging Face Model Search: ${cleanTarget} (top ${models.length} by likes) ===`);
      for (const m of models) {
        console.log(
          `- ${m.id} [${m.pipeline_tag || 'N/A'} | ${m.library_name || 'N/A'}] (♥${m.likes ?? 0}, ↓${m.downloads ?? 0}, updated ${(m.lastModified || 'N/A').slice(0, 10)})`
        );
        console.log(`  https://huggingface.co/${m.id}`);
      }
      console.log('');
    }
  } catch (err) {
    console.error(`[doc-sniffer] Failed to fetch Hugging Face metadata: ${err.message}`);
    process.exitCode = 1;
  }
}

function printUsage() {
  console.log('Usage: node sniff.js <target> [npm|pypi|maven|crates|nuget|go|pub|github|arxiv|hf] [--sort=relevance|date]');
  console.log('   or: node sniff.js --type <source> <target> [--sort=relevance|date]');
  console.log('Examples:');
  console.log('  node sniff.js express npm');
  console.log('  node sniff.js google-genai pypi');
  console.log('  node sniff.js --type pypi google-genai');
  console.log('  node sniff.js org.springframework.boot:spring-boot-starter-web maven');
  console.log('  node sniff.js tokio crates');
  console.log('  node sniff.js Newtonsoft.Json nuget');
  console.log('  node sniff.js github.com/gin-gonic/gin go');
  console.log('  node sniff.js riverpod pub');
  console.log('  node sniff.js comfyanonymous/ComfyUI github');
  console.log('  node sniff.js "rectified flow diffusion" arxiv --sort=relevance');
  console.log('  node sniff.js black-forest-labs/FLUX.1-dev hf');
}

async function main() {
  const rawArgs = process.argv.slice(2);
  if (rawArgs.length === 0 || rawArgs.includes('--help') || rawArgs.includes('-h')) {
    printUsage();
    process.exit(rawArgs.length === 0 ? 2 : 0);
  }

  let explicitType = null;
  let sortMode = 'relevance';
  const positional = [];

  for (let i = 0; i < rawArgs.length; i++) {
    const a = rawArgs[i];
    if (a === '--type' || a === '-t') {
      explicitType = rawArgs[++i] || '';
    } else if (a.startsWith('--type=')) {
      explicitType = a.slice('--type='.length);
    } else if (a.startsWith('--sort=')) {
      sortMode = a.slice('--sort='.length).toLowerCase();
    } else if (a === '--sort') {
      sortMode = (rawArgs[++i] || 'relevance').toLowerCase();
    } else {
      positional.push(a);
    }
  }

  if (positional.length === 0) {
    console.error('[doc-sniffer] Missing <target> argument.');
    printUsage();
    process.exit(2);
  }

  if (sortMode !== 'relevance' && sortMode !== 'date') {
    console.error(`[doc-sniffer] Invalid --sort value '${sortMode}'. Use 'relevance' or 'date'.`);
    process.exit(2);
  }

  const target = positional[0];
  const rawType = (explicitType !== null ? explicitType : (positional[1] || 'npm')).toLowerCase();
  const canonicalType = SOURCE_ALIASES[rawType];

  if (!canonicalType) {
    const firstIsSource = Boolean(SOURCE_ALIASES[target.toLowerCase()]);
    if (firstIsSource && explicitType === null && positional.length >= 2) {
      console.error(
        `[doc-sniffer] Unknown source '${rawType}'. Did you reverse arguments? Use: node sniff.js "${positional[1]}" ${target.toLowerCase()} (or --type ${target.toLowerCase()} "${positional[1]}")`
      );
    } else {
      console.error(
        `[doc-sniffer] Unknown source '${rawType}'. Valid sources: npm, pypi, maven, crates, nuget, go, pub, github, arxiv, hf.`
      );
    }
    process.exit(2);
  }

  switch (canonicalType) {
    case 'pypi':
      await sniffPyPI(target);
      break;
    case 'maven':
      await sniffMaven(target);
      break;
    case 'crates':
      await sniffCrates(target);
      break;
    case 'nuget':
      await sniffNuGet(target);
      break;
    case 'go':
      await sniffGo(target);
      break;
    case 'pub':
      await sniffPub(target);
      break;
    case 'github':
      await sniffGitHub(target);
      break;
    case 'arxiv':
      await sniffArxiv(target, sortMode);
      break;
    case 'hf':
      await sniffHuggingFace(target);
      break;
    case 'npm':
      await sniffNpm(target);
      break;
  }
}

main();
