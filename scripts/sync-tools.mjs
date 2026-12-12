import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const rootDir = process.cwd();
const args = process.argv.slice(2);

function getArgValue(flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return '';
  return args[idx + 1];
}

function getAllArgValues(flag) {
  const values = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === flag && i + 1 < args.length) {
      values.push(args[i + 1]);
      i += 1;
    }
  }
  return values;
}

const checkOnly = args.includes('--check');
const forceSync = args.includes('--force');
const skipDateBump = args.includes('--no-date');
const toolFilter = getArgValue('--tool');
const cliLegacySource = getArgValue('--source');
const summaryFilePath = getArgValue('--summary-file');

const sourceMap = new Map();
for (const pair of getAllArgValues('--source-map')) {
  const eqIdx = pair.indexOf('=');
  if (eqIdx <= 0) {
    throw new Error(`Invalid --source-map format "${pair}". Expected <toolId>=<path>.`);
  }
  sourceMap.set(pair.slice(0, eqIdx), pair.slice(eqIdx + 1));
}

const REGISTRY_PATH = path.join(rootDir, 'config', 'tool-registry.json');
const STATE_PATH = path.join(rootDir, 'config', 'tool-sync-state.json');
const EXCLUDED_NAMES = new Set(['.DS_Store', 'tests', '.git', 'node_modules']);

const DEFAULT_MANIFEST = {
  schemaVersion: 1,
  entryDir: '',
  ruleBaseline: 'auto',
  ruleBaselineSourceFile: 'index.html',
  ruleBaselinePattern: 'v(\\d{4}\\.\\d{2})',
  ruleBaselineFallback: '',
  requiredFiles: ['index.html', 'css/styles.css', 'css/print.css', 'js/app.js'],
  webIncludes: ['index.html', 'css', 'js'],
  zipRootFolderName: '减持合规可视化系统',
  zipIncludes: ['index.html', 'README.md', 'css', 'js'],
};

function readJsonIfExists(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function copyFiltered(srcPath, destPath) {
  const name = path.basename(srcPath);
  if (EXCLUDED_NAMES.has(name)) return;

  const stat = fs.statSync(srcPath);
  if (stat.isDirectory()) {
    fs.mkdirSync(destPath, { recursive: true });
    for (const entry of fs.readdirSync(srcPath)) {
      copyFiltered(path.join(srcPath, entry), path.join(destPath, entry));
    }
    return;
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(srcPath, destPath);
}

function collectFilteredFiles(baseDir, relTargets) {
  const relFiles = new Set();

  function walk(absPath, relPath) {
    const name = path.basename(absPath);
    if (EXCLUDED_NAMES.has(name)) return;
    if (!fs.existsSync(absPath)) return;

    const stat = fs.statSync(absPath);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(absPath).sort()) {
        walk(path.join(absPath, entry), relPath ? `${relPath}/${entry}` : entry);
      }
      return;
    }

    relFiles.add(relPath);
  }

  for (const target of relTargets) {
    const normalized = target.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    walk(path.join(baseDir, normalized), normalized);
  }

  return Array.from(relFiles).sort();
}

function computeProductFingerprint(entryDir, manifest) {
  const whitelist = Array.from(
    new Set([...(manifest.webIncludes || []), ...(manifest.zipIncludes || [])])
  );
  const files = collectFilteredFiles(entryDir, whitelist);
  const hash = crypto.createHash('sha256');
  for (const rel of files) {
    hash.update(`FILE:${rel}\n`);
    hash.update(fs.readFileSync(path.join(entryDir, rel)));
    hash.update('\n');
  }
  return {
    fingerprint: hash.digest('hex'),
    fileCount: files.length,
  };
}

function detectRuleBaseline(entryDir, manifest) {
  const explicit = typeof manifest.ruleBaseline === 'string' ? manifest.ruleBaseline.trim() : '';
  if (explicit && explicit.toLowerCase() !== 'auto') {
    return explicit.replace(/^规则基准\s*/, '').trim();
  }

  const sourceFile = manifest.ruleBaselineSourceFile || 'index.html';
  const patternText = manifest.ruleBaselinePattern || 'v(\\d{4}\\.\\d{2})';
  const sourcePath = path.join(entryDir, sourceFile);
  if (fs.existsSync(sourcePath)) {
    const content = fs.readFileSync(sourcePath, 'utf8');
    const regex = new RegExp(patternText);
    const match = content.match(regex);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return (manifest.ruleBaselineFallback || '').trim();
}

function detectGitCommitSha(repoDir) {
  if (process.env.UPSTREAM_SOURCE_SHA) {
    return process.env.UPSTREAM_SOURCE_SHA.trim();
  }
  if (!fs.existsSync(path.join(repoDir, '.git'))) {
    return '';
  }
  try {
    return execFileSync('git', ['-C', repoDir, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function dirByteSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirByteSize(full) : fs.statSync(full).size;
  }
  return total;
}

/**
 * Inject a compact theme-matched disclaimer and back-to-hub bar inside #app-shell
 * without modifying the upstream repository. #app-shell is hidden under @media print,
 * so A4 memo printing remains unaffected.
 */
function injectHubComplianceBar(htmlPath, backHref) {
  let html = fs.readFileSync(htmlPath, 'utf8');
  if (html.includes('zf-compliance-bar')) return;

  const barStyle = `
  <style>
    .zf-compliance-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 16px;
      padding: 8px 16px;
      background: var(--bg-elevated, #0B1222);
      border-top: 1px solid var(--border-default, #24324B);
      font-size: 11.5px;
      color: var(--text-muted, #8B9BB4);
    }
    .zf-compliance-bar a {
      color: var(--accent-cyan, #38BDF8);
      text-decoration: none;
    }
    .zf-compliance-bar a:hover {
      text-decoration: underline;
    }
  </style>`;

  const barHtml = `
    <footer class="zf-compliance-bar" aria-label="站点导航与免责提示">
      <a href="${backHref}">← 返回章法 · 工具说明</a>
      <span>免责提示：本工具仅供法律同行学习交流与初步合规梳理参考，不构成正式法律意见。</span>
    </footer>
`;

  if (!html.includes('</head>')) {
    throw new Error(`Unexpected HTML structure (missing </head>) in ${htmlPath}`);
  }
  html = html.replace('</head>', `${barStyle}\n</head>`);

  const toastMarker = '<div id="app-toast"';
  if (html.includes(toastMarker)) {
    html = html.replace(toastMarker, `${barHtml}    ${toastMarker}`);
  } else if (html.includes('</body>')) {
    html = html.replace('</body>', `${barHtml}\n</body>`);
  } else {
    throw new Error(`Unexpected HTML structure (missing </body>) in ${htmlPath}`);
  }

  fs.writeFileSync(htmlPath, html, 'utf8');
}

function buildOfflineZip(entryDir, manifest, zipTargetPath) {
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zhangfa-sync-'));
  try {
    const folderName = manifest.zipRootFolderName || path.basename(entryDir);
    const folderDir = path.join(stageRoot, folderName);
    fs.mkdirSync(folderDir, { recursive: true });
    for (const rel of manifest.zipIncludes || []) {
      const src = path.join(entryDir, rel);
      if (fs.existsSync(src)) {
        copyFiltered(src, path.join(folderDir, rel));
      }
    }

    fs.mkdirSync(path.dirname(zipTargetPath), { recursive: true });
    fs.rmSync(zipTargetPath, { force: true });
    execFileSync('zip', ['-r', '-q', zipTargetPath, folderName], {
      cwd: stageRoot,
    });
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

function updateToolFrontmatter(mdPath, { ruleBaseline, bumpDate }) {
  if (!fs.existsSync(mdPath)) return;
  let content = fs.readFileSync(mdPath, 'utf8');
  let changed = false;

  if (bumpDate) {
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    const next = content.replace(/^updatedAt:\s*\d{4}-\d{2}-\d{2}/m, `updatedAt: ${today}`);
    if (next !== content) {
      content = next;
      changed = true;
      console.log(`[sync]   updatedAt -> ${today} in ${path.relative(rootDir, mdPath)}`);
    }
  }

  if (ruleBaseline) {
    const label = ruleBaseline.startsWith('规则基准') ? ruleBaseline : `规则基准 ${ruleBaseline}`;
    const next = content.replace(/^ruleBaseline:\s*.+$/m, `ruleBaseline: ${label}`);
    if (next !== content) {
      content = next;
      changed = true;
      console.log(`[sync]   ruleBaseline -> ${label} in ${path.relative(rootDir, mdPath)}`);
    }
  }

  if (changed) {
    fs.writeFileSync(mdPath, content, 'utf8');
  }
}

function resolveToolSource(entry) {
  const mappedPath = sourceMap.get(entry.id);
  const envVar = `${entry.id.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_SRC`;
  const rawCandidate =
    mappedPath ||
    cliLegacySource ||
    process.env[envVar] ||
    path.resolve(rootDir, entry.localFallbackRepoDir || '');

  const resolvedPath = path.resolve(rootDir, rawCandidate);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `Source directory not found for "${entry.id}": ${resolvedPath}\n` +
        `Pass --source-map ${entry.id}=<repoDir> or set ${envVar}.`
    );
  }

  const manifestRel = entry.manifestPath || 'tool-manifest.json';
  const manifestPath = path.join(resolvedPath, manifestRel);
  let manifest = { ...DEFAULT_MANIFEST };
  let repoDir = resolvedPath;
  let entryDir = resolvedPath;

  if (fs.existsSync(manifestPath)) {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest = { ...DEFAULT_MANIFEST, ...parsed };
    entryDir = manifest.entryDir ? path.join(resolvedPath, manifest.entryDir) : resolvedPath;
  } else if (entry.defaultEntryDir && fs.existsSync(path.join(resolvedPath, entry.defaultEntryDir))) {
    entryDir = path.join(resolvedPath, entry.defaultEntryDir);
  } else {
    repoDir = path.dirname(resolvedPath);
    const parentManifest = path.join(repoDir, manifestRel);
    if (fs.existsSync(parentManifest)) {
      const parsed = JSON.parse(fs.readFileSync(parentManifest, 'utf8'));
      manifest = { ...DEFAULT_MANIFEST, ...parsed };
    }
  }

  return { repoDir, entryDir, manifest };
}

function processTool(entry, state) {
  const { repoDir, entryDir, manifest } = resolveToolSource(entry);

  for (const rel of manifest.requiredFiles || []) {
    const reqPath = path.join(entryDir, rel);
    if (!fs.existsSync(reqPath)) {
      throw new Error(`Missing required source file for "${entry.id}": ${reqPath}`);
    }
  }

  const webTargetDir = path.resolve(rootDir, entry.webTargetDir);
  const zipTargetPath = path.resolve(rootDir, entry.zipTargetPath);
  const toolMarkdownPath = path.resolve(rootDir, entry.toolMarkdownPath);

  const { fingerprint, fileCount } = computeProductFingerprint(entryDir, manifest);
  const ruleBaseline = detectRuleBaseline(entryDir, manifest);
  const sourceSha = detectGitCommitSha(repoDir);
  const prev = state.tools?.[entry.id] || null;

  const targetsMissing =
    !fs.existsSync(path.join(webTargetDir, 'index.html')) || !fs.existsSync(zipTargetPath);

  const reasons = [];
  if (forceSync) reasons.push('forced');
  if (!prev) reasons.push('initial-sync');
  else {
    if (prev.fingerprint !== fingerprint) reasons.push('files-changed');
    if (ruleBaseline && prev.ruleBaseline !== ruleBaseline) reasons.push('baseline-changed');
  }
  if (targetsMissing) reasons.push('target-missing');

  const needsUpdate = reasons.length > 0;
  const result = {
    id: entry.id,
    repo: entry.repo,
    changed: needsUpdate,
    reasons,
    fileCount,
    fingerprint,
    previousFingerprint: prev?.fingerprint || '',
    ruleBaseline,
    previousRuleBaseline: prev?.ruleBaseline || '',
    sourceSha,
  };

  if (!needsUpdate) {
    console.log(
      `[scan]   ${entry.id}: up-to-date (sha256=${fingerprint.slice(0, 12)}, baseline=${ruleBaseline || 'n/a'}, files=${fileCount})`
    );
    return result;
  }

  if (checkOnly) {
    console.log(
      `[scan]   ${entry.id}: UPDATE DETECTED (${reasons.join(', ')}; sha256=${fingerprint.slice(0, 12)}, baseline=${ruleBaseline || 'n/a'})`
    );
    return result;
  }

  fs.rmSync(webTargetDir, { recursive: true, force: true });
  fs.mkdirSync(webTargetDir, { recursive: true });
  for (const rel of manifest.webIncludes || []) {
    const src = path.join(entryDir, rel);
    if (fs.existsSync(src)) {
      copyFiltered(src, path.join(webTargetDir, rel));
    }
  }

  injectHubComplianceBar(path.join(webTargetDir, 'index.html'), entry.backHref);
  buildOfflineZip(entryDir, manifest, zipTargetPath);
  updateToolFrontmatter(toolMarkdownPath, {
    ruleBaseline,
    bumpDate: !skipDateBump,
  });

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  state.tools[entry.id] = {
    fingerprint,
    ruleBaseline,
    sourceSha,
    syncedAt: today,
  };

  const webBytes = dirByteSize(webTargetDir);
  const zipBytes = fs.statSync(zipTargetPath).size;
  result.webBytes = webBytes;
  result.zipBytes = zipBytes;
  console.log(
    `[sync]   ${entry.id}: synced (${reasons.join(', ')}) web=${(webBytes / 1024).toFixed(1)} KB, zip=${(zipBytes / 1024).toFixed(1)} KB, baseline=${ruleBaseline || 'n/a'}, sha256=${fingerprint.slice(0, 12)}`
  );
  return result;
}

const registry = readJsonIfExists(REGISTRY_PATH, null);
if (!registry || !Array.isArray(registry.tools)) {
  throw new Error(`Tool registry missing or invalid: ${REGISTRY_PATH}`);
}

const state = readJsonIfExists(STATE_PATH, { schemaVersion: 1, tools: {} });
if (!state.tools || typeof state.tools !== 'object') {
  state.tools = {};
}

const targetEntries = toolFilter
  ? registry.tools.filter((t) => t.id === toolFilter)
  : registry.tools;

if (targetEntries.length === 0) {
  throw new Error(`No registered tool matched --tool "${toolFilter}".`);
}

const results = [];
for (const entry of targetEntries) {
  results.push(processTool(entry, state));
}

const changedTools = results.filter((r) => r.changed);

if (!checkOnly && changedTools.length > 0) {
  const sortedTools = Object.fromEntries(
    Object.keys(state.tools)
      .sort()
      .map((k) => [k, state.tools[k]])
  );
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(
    STATE_PATH,
    `${JSON.stringify({ schemaVersion: 1, tools: sortedTools }, null, 2)}\n`,
    'utf8'
  );
  console.log(`[sync]   Updated state file: ${path.relative(rootDir, STATE_PATH)}`);
}

if (summaryFilePath) {
  const summary = {
    mode: checkOnly ? 'check' : 'sync',
    changedCount: changedTools.length,
    changedTools,
    results,
  };
  fs.writeFileSync(path.resolve(rootDir, summaryFilePath), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
}

if (checkOnly) {
  console.log(
    `[scan]   Completed scan of ${results.length} tool(s): ${changedTools.length} pending update(s).`
  );
} else if (changedTools.length === 0) {
  console.log('[sync]   All registered external tools are already up to date.');
} else {
  console.log(`[sync]   Synced ${changedTools.length} external tool package(s) successfully.`);
}
