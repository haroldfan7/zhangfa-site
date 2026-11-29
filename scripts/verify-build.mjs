import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const rawBase = process.env.ASTRO_BASE || '/';
const basePrefix = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');
const MAX_FIRST_SCREEN_BYTES = 51200; // 50 KB
const MAX_SOP_HTML_BYTES = 25600; // 25 KB (single-file SOP HTML)
const MAX_SOP_DIR_BYTES = 2 * 1024 * 1024; // 2 MB (multi-file interactive SOP app)

const BLOCKED_CDNS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'unpkg.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
];

const CORE_ROUTES = [
  'index.html',
  'tools/index.html',
  'notes/index.html',
  'about/index.html',
  '404.html',
];

const DISCLAIMER_CORE = '不构成任何正式法律意见';
const errors = [];

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function stripBaseAndQuery(urlPath) {
  let clean = urlPath.split('#')[0].split('?')[0];
  if (!clean) return '';
  if (basePrefix && clean.startsWith(basePrefix)) {
    clean = clean.slice(basePrefix.length) || '/';
  }
  return clean;
}

function resolveDistTarget(fromFile, refPath) {
  const clean = stripBaseAndQuery(refPath);
  if (!clean) return null;

  const candidate = clean.startsWith('/')
    ? path.join(distDir, clean.slice(1))
    : path.resolve(path.dirname(fromFile), clean);

  const possibilities = [
    candidate,
    path.join(candidate, 'index.html'),
    `${candidate}.html`,
  ];
  for (const p of possibilities) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) {
      return p;
    }
  }
  return null;
}

function measureFirstScreenBytes(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const htmlBytes = Buffer.byteLength(html, 'utf8');
  let assetBytes = 0;
  const seenAssets = new Set();

  const linkRegex = /<link\b[^>]*>/gi;
  for (const tag of html.match(linkRegex) || []) {
    if (!/rel=["']stylesheet["']/i.test(tag)) continue;
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const target = resolveDistTarget(htmlPath, hrefMatch[1]);
    if (target && !seenAssets.has(target)) {
      seenAssets.add(target);
      assetBytes += fs.statSync(target).size;
    }
  }

  const scriptRegex = /<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const tag = match[0];
    if (/\b(async|defer)\b/i.test(tag)) continue;
    const target = resolveDistTarget(htmlPath, match[1]);
    if (target && !seenAssets.has(target)) {
      seenAssets.add(target);
      assetBytes += fs.statSync(target).size;
    }
  }

  return {
    htmlBytes,
    assetBytes,
    totalBytes: htmlBytes + assetBytes,
  };
}

function collectDraftEntries() {
  const drafts = [];
  for (const subdir of ['notes', 'tools']) {
    const dir = path.join(rootDir, 'content', subdir);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md')) continue;
      const content = fs.readFileSync(path.join(dir, file), 'utf8');
      const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (!fmMatch) continue;
      const fm = fmMatch[1];
      if (/^draft:\s*true\b/im.test(fm)) {
        const titleMatch = fm.match(/^title:\s*(.+)$/im);
        const title = titleMatch
          ? titleMatch[1].trim().replace(/^['"]|['"]$/g, '')
          : '';
        drafts.push({
          slug: file.replace(/\.md$/, ''),
          title,
        });
      }
    }
  }
  return drafts;
}

if (!fs.existsSync(distDir)) {
  console.error('dist/ directory does not exist.');
  process.exit(1);
}

// 1. Core pages existence & < 50KB first-screen budget
for (const route of CORE_ROUTES) {
  const filePath = path.join(distDir, route);
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing core route dist/${route}`);
    continue;
  }
  const { htmlBytes, assetBytes, totalBytes } = measureFirstScreenBytes(filePath);
  const pct = ((totalBytes / MAX_FIRST_SCREEN_BYTES) * 100).toFixed(1);
  console.log(
    `[budget] ${route.padEnd(18)} ${String(totalBytes).padStart(6)} B (${pct}% of 50KB; html=${htmlBytes}B, assets=${assetBytes}B)`
  );
  if (totalBytes >= MAX_FIRST_SCREEN_BYTES) {
    errors.push(`dist/${route} exceeds 50KB first-screen budget: ${totalBytes} bytes`);
  }

  // Physical isolation check: no preload/prefetch of /sops/ or /downloads/
  const html = fs.readFileSync(filePath, 'utf8');
  if (/<link\b[^>]*rel=["'](?:preload|prefetch|modulepreload)["'][^>]*href=["'][^"']*(?:\/sops\/|\/downloads\/)/i.test(html)) {
    errors.push(`Physical isolation violation: dist/${route} preloads /sops/ or /downloads/`);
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

// 2. Physical isolation & public/sops + public/downloads + rss.xml checks
const publicSopsDir = path.join(rootDir, 'public', 'sops');
const sopEntries = fs.existsSync(publicSopsDir)
  ? fs.readdirSync(publicSopsDir, { withFileTypes: true })
  : [];
const sopFiles = sopEntries
  .filter((e) => e.isFile() && e.name.endsWith('.html'))
  .map((e) => e.name);
const sopDirs = sopEntries
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(publicSopsDir, e.name, 'index.html')))
  .map((e) => e.name);

if (sopFiles.length === 0 && sopDirs.length === 0) {
  errors.push('Expected at least 1 standalone HTML tool in public/sops/');
}
for (const file of sopFiles) {
  const distSop = path.join(distDir, 'sops', file);
  if (!fs.existsSync(distSop)) {
    errors.push(`Missing built SOP file dist/sops/${file}`);
  } else {
    const size = fs.statSync(distSop).size;
    console.log(`[sop]    sops/${file.padEnd(24)} ${size} B`);
    if (size >= MAX_SOP_HTML_BYTES) {
      errors.push(`dist/sops/${file} exceeds 25KB standalone size limit: ${size} bytes`);
    }
  }
}
for (const dirName of sopDirs) {
  const distSopDir = path.join(distDir, 'sops', dirName);
  const distIndex = path.join(distSopDir, 'index.html');
  if (!fs.existsSync(distIndex)) {
    errors.push(`Missing built SOP app entry dist/sops/${dirName}/index.html`);
  } else {
    const totalSize = dirByteSize(distSopDir);
    console.log(`[sop]    sops/${(dirName + '/').padEnd(24)} ${totalSize} B (app bundle)`);
    if (totalSize >= MAX_SOP_DIR_BYTES) {
      errors.push(`dist/sops/${dirName}/ exceeds 2MB interactive app limit: ${totalSize} bytes`);
    }
  }
}

const publicDownloadsDir = path.join(rootDir, 'public', 'downloads');
const downloadFiles = fs.existsSync(publicDownloadsDir)
  ? fs.readdirSync(publicDownloadsDir).filter((f) => !f.startsWith('.'))
  : [];
if (downloadFiles.length === 0) {
  errors.push('Expected at least 1 downloadable package in public/downloads/');
}
for (const file of downloadFiles) {
  const distDl = path.join(distDir, 'downloads', file);
  if (!fs.existsSync(distDl)) {
    errors.push(`Missing built download asset dist/downloads/${file}`);
  } else {
    console.log(`[dl]     downloads/${file} (${fs.statSync(distDl).size} B)`);
  }
}

const rssPath = path.join(distDir, 'rss.xml');
if (!fs.existsSync(rssPath)) {
  errors.push('Missing dist/rss.xml');
} else {
  const rssContent = fs.readFileSync(rssPath, 'utf8');
  if (!rssContent.includes('<rss') || !rssContent.includes('<item>')) {
    errors.push('dist/rss.xml does not contain valid RSS items');
  } else {
    console.log(`[rss]    rss.xml (${fs.statSync(rssPath).size} B)`);
  }
}

// 3. Zero external blocked CDNs in dist/**/*.{html,css}
const allFiles = walkFiles(distDir);
const htmlAndCss = allFiles.filter((f) => /\.(html|css)$/i.test(f));
for (const file of htmlAndCss) {
  const rel = path.relative(distDir, file);
  const content = fs.readFileSync(file, 'utf8');
  for (const cdn of BLOCKED_CDNS) {
    if (content.includes(cdn)) {
      errors.push(`Blocked external CDN "${cdn}" found in ${rel}`);
    }
  }
}

// 4. Draft zero-leakage check across entire dist/
const drafts = collectDraftEntries();
if (drafts.length === 0) {
  errors.push('Expected at least 1 draft: true test file in content/ to verify draft isolation');
}
const textArtifacts = allFiles.filter((f) => /\.(html|xml|txt|json|js)$/i.test(f));
for (const draft of drafts) {
  for (const file of allFiles) {
    const rel = path.relative(distDir, file);
    if (rel.includes(draft.slug)) {
      errors.push(`Draft slug "${draft.slug}" leaked as path in dist/${rel}`);
    }
  }
  for (const file of textArtifacts) {
    const rel = path.relative(distDir, file);
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes(draft.slug)) {
      errors.push(`Draft slug "${draft.slug}" leaked inside dist/${rel}`);
    }
    if (draft.title && content.includes(draft.title)) {
      errors.push(`Draft title "${draft.title}" leaked inside dist/${rel}`);
    }
  }
}
console.log(`[drafts] Verified ${drafts.length} draft entry/entries completely excluded from dist/`);

// 5. Internal link & fragment resolution + compliance + Obsidian checks across dist/**/*.html
const htmlFiles = allFiles.filter((f) => /\.html$/i.test(f));
let toolDetailCount = 0;
let noteDetailCount = 0;

for (const file of htmlFiles) {
  const rel = path.relative(distDir, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');

  // 5a. Broken internal href/src & in-page #anchor links
  const attrRegex = /(?:href|src)=["']([^"']+)["']/gi;
  let m;
  while ((m = attrRegex.exec(html)) !== null) {
    const ref = m[1].trim();
    if (
      !ref ||
      /^(https?:)?\/\/|^mailto:|^tel:|^javascript:|^data:/i.test(ref)
    ) {
      continue;
    }
    if (ref.startsWith('#')) {
      const targetId = ref.slice(1);
      if (targetId && !new RegExp(`id=["']${targetId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(html)) {
        errors.push(`Broken same-page anchor "${ref}" in ${rel}`);
      }
      continue;
    }
    const target = resolveDistTarget(file, ref);
    if (!target) {
      errors.push(`Broken internal link/asset "${ref}" in ${rel}`);
    }
  }

  // 5b. Legal compliance checks
  if (!rel.startsWith('sops/')) {
    if (!html.includes(DISCLAIMER_CORE)) {
      errors.push(`Missing standard legal disclaimer in footer of ${rel}`);
    }
  } else {
    if (!html.includes('免责提示')) {
      errors.push(`Missing disclaimer notice in standalone SOP ${rel}`);
    }
  }

  if (rel.startsWith('tools/') && rel !== 'tools/index.html') {
    toolDetailCount += 1;
    if (!html.includes('规则基准')) {
      errors.push(`Tool detail page ${rel} missing 规则基准 date label`);
    }
    if (!html.includes('法律免责')) {
      errors.push(`Tool detail page ${rel} missing item-level disclaimer`);
    }
  }

  // 5c. Obsidian rendered output checks (no raw ![[...]] residue)
  if (rel.startsWith('notes/') || rel.startsWith('tools/')) {
    if (html.includes('![[')) {
      errors.push(`Unresolved Obsidian wikilink "![[" found in ${rel}`);
    }
  }
  if (rel.startsWith('notes/') && rel !== 'notes/index.html') {
    noteDetailCount += 1;
  }
}

// Verify seed Obsidian notes explicitly rendered <img>, <figcaption>, and .callout
const seedMediaNotes = [
  'notes/2026-11-26-standardization-and-judgment/index.html',
  'notes/2026-11-12-agm-witness-web-sop/index.html',
];
for (const noteRel of seedMediaNotes) {
  const notePath = path.join(distDir, noteRel);
  if (!fs.existsSync(notePath)) {
    errors.push(`Missing seed note output dist/${noteRel}`);
    continue;
  }
  const html = fs.readFileSync(notePath, 'utf8');
  if (!/<img\b/i.test(html) || !/<figcaption>/i.test(html)) {
    errors.push(`Obsidian wikilink image/figcaption not rendered in ${noteRel}`);
  }
  if (!/class=["'][^"']*callout/i.test(html)) {
    errors.push(`Obsidian Callout container not rendered in ${noteRel}`);
  }
}

console.log(
  `[routes] Verified ${htmlFiles.length} HTML files (${toolDetailCount} tool pages, ${noteDetailCount} note pages), 0 dead links, 0 blocked CDNs.`
);

if (errors.length > 0) {
  console.error('\nVerification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('\nAll objective verification gates passed.');
