import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const rawBase = process.env.ASTRO_BASE || '/';
const basePrefix = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');
const MAX_FIRST_SCREEN_BYTES = 51200; // 50 KB

const BLOCKED_CDNS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'unpkg.com',
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
];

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

  let candidate;
  if (clean.startsWith('/')) {
    candidate = path.join(distDir, clean.slice(1));
  } else {
    candidate = path.resolve(path.dirname(fromFile), clean);
  }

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
  let totalBytes = Buffer.byteLength(html, 'utf8');
  const seenAssets = new Set();

  // Synchronous stylesheets: <link ... rel="stylesheet" ... href="...">
  const linkRegex = /<link\b[^>]*>/gi;
  for (const tag of html.match(linkRegex) || []) {
    if (!/rel=["']stylesheet["']/i.test(tag)) continue;
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const target = resolveDistTarget(htmlPath, hrefMatch[1]);
    if (target && !seenAssets.has(target)) {
      seenAssets.add(target);
      totalBytes += fs.statSync(target).size;
    }
  }

  // Synchronous scripts: <script ... src="..."> without async/defer
  const scriptRegex = /<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const tag = match[0];
    if (/\b(async|defer)\b/i.test(tag)) continue;
    const target = resolveDistTarget(htmlPath, match[1]);
    if (target && !seenAssets.has(target)) {
      seenAssets.add(target);
      totalBytes += fs.statSync(target).size;
    }
  }

  return totalBytes;
}

// 1. Check dist/index.html exists
const indexHtml = path.join(distDir, 'index.html');
if (!fs.existsSync(indexHtml)) {
  errors.push('Missing dist/index.html');
} else {
  const bytes = measureFirstScreenBytes(indexHtml);
  console.log(`[budget] dist/index.html first-screen size: ${bytes} bytes (limit ${MAX_FIRST_SCREEN_BYTES})`);
  if (bytes >= MAX_FIRST_SCREEN_BYTES) {
    errors.push(`dist/index.html exceeds 50KB budget: ${bytes} bytes`);
  }
}

const allFiles = walkFiles(distDir);
const htmlAndCss = allFiles.filter((f) => /\.(html|css)$/i.test(f));

// 2. Zero external blocked CDNs in dist/**/*.{html,css}
for (const file of htmlAndCss) {
  const rel = path.relative(distDir, file);
  const content = fs.readFileSync(file, 'utf8');
  for (const cdn of BLOCKED_CDNS) {
    if (content.includes(cdn)) {
      errors.push(`Blocked external CDN "${cdn}" found in ${rel}`);
    }
  }
}

// 3. Internal link & asset resolution across dist/**/*.html
const devDocPath = path.resolve(process.cwd(), 'DEVELOPMENT.md');
const devDoc = fs.existsSync(devDocPath) ? fs.readFileSync(devDocPath, 'utf8') : '';
const isTaskDone = (id) => new RegExp(`\\*\\*${id}\\*\\*.*\\|\\s*\\\`\\[x\\]\\\`\\s*\\|`).test(devDoc);
const pendingRoutes = new Set([
  ...(!isTaskDone('T05') ? ['/tools'] : []),
  ...(!isTaskDone('T06') ? ['/notes'] : []),
  ...(!isTaskDone('T07') ? ['/about', '/rss.xml'] : []),
]);

const htmlFiles = allFiles.filter((f) => /\.html$/i.test(f));
for (const file of htmlFiles) {
  const rel = path.relative(distDir, file);
  const html = fs.readFileSync(file, 'utf8');
  const attrRegex = /(?:href|src)=["']([^"']+)["']/gi;
  let m;
  while ((m = attrRegex.exec(html)) !== null) {
    const ref = m[1].trim();
    if (
      !ref ||
      ref.startsWith('#') ||
      /^(https?:)?\/\/|^mailto:|^tel:|^javascript:|^data:/i.test(ref)
    ) {
      continue;
    }
    const cleanRef = stripBaseAndQuery(ref);
    if (pendingRoutes.has(cleanRef)) {
      continue;
    }
    const target = resolveDistTarget(file, ref);
    if (!target) {
      errors.push(`Broken internal link/asset "${ref}" in ${rel}`);
    }
  }
}

if (errors.length > 0) {
  console.error('\nVerification failed:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`\nVerification passed (${htmlFiles.length} HTML files checked).`);
