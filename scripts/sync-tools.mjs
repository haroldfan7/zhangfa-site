import { execFileSync } from 'node:child_process';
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

const skipDateBump = args.includes('--no-date');
const cliSource = getArgValue('--source');

const EXCLUDED_NAMES = new Set(['.DS_Store', 'tests', '.git', 'node_modules']);

const TOOL_SYNCS = [
  {
    id: 'share-reduction',
    sourceDir:
      cliSource ||
      process.env.SHARE_REDUCTION_SRC ||
      path.resolve(rootDir, '..', '减持自动化项目', '减持合规可视化系统'),
    requiredFiles: ['index.html', 'css/styles.css', 'css/print.css', 'js/app.js'],
    webTargetDir: path.join(rootDir, 'public', 'sops', 'share-reduction'),
    webIncludes: ['index.html', 'css', 'js'],
    zipTargetPath: path.join(rootDir, 'public', 'downloads', 'share-reduction-tool.zip'),
    zipRootFolderName: '减持合规可视化系统',
    zipIncludes: ['index.html', 'README.md', 'css', 'js'],
    toolMarkdownPath: path.join(rootDir, 'content', 'tools', '01-share-reduction.md'),
    backHref: '../../tools/01-share-reduction',
  },
];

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

function buildOfflineZip(spec) {
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zhangfa-sync-'));
  try {
    const folderDir = path.join(stageRoot, spec.zipRootFolderName);
    fs.mkdirSync(folderDir, { recursive: true });
    for (const rel of spec.zipIncludes) {
      const src = path.join(spec.sourceDir, rel);
      if (fs.existsSync(src)) {
        copyFiltered(src, path.join(folderDir, rel));
      }
    }

    fs.mkdirSync(path.dirname(spec.zipTargetPath), { recursive: true });
    fs.rmSync(spec.zipTargetPath, { force: true });
    execFileSync('zip', ['-r', '-q', spec.zipTargetPath, spec.zipRootFolderName], {
      cwd: stageRoot,
    });
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

function updateToolUpdatedDate(mdPath) {
  if (!fs.existsSync(mdPath)) return;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  const content = fs.readFileSync(mdPath, 'utf8');
  const next = content.replace(/^updatedAt:\s*\d{4}-\d{2}-\d{2}/m, `updatedAt: ${today}`);
  if (next !== content) {
    fs.writeFileSync(mdPath, next, 'utf8');
    console.log(`[sync]   updatedAt -> ${today} in ${path.relative(rootDir, mdPath)}`);
  }
}

function syncOneTool(spec) {
  if (!fs.existsSync(spec.sourceDir)) {
    throw new Error(
      `Source directory not found: ${spec.sourceDir}\n` +
        'Pass --source <path> or set SHARE_REDUCTION_SRC if located elsewhere.'
    );
  }

  for (const rel of spec.requiredFiles) {
    const reqPath = path.join(spec.sourceDir, rel);
    if (!fs.existsSync(reqPath)) {
      throw new Error(`Missing required source file: ${reqPath}`);
    }
  }

  fs.rmSync(spec.webTargetDir, { recursive: true, force: true });
  fs.mkdirSync(spec.webTargetDir, { recursive: true });
  for (const rel of spec.webIncludes) {
    const src = path.join(spec.sourceDir, rel);
    if (fs.existsSync(src)) {
      copyFiltered(src, path.join(spec.webTargetDir, rel));
    }
  }

  injectHubComplianceBar(path.join(spec.webTargetDir, 'index.html'), spec.backHref);
  buildOfflineZip(spec);

  if (!skipDateBump) {
    updateToolUpdatedDate(spec.toolMarkdownPath);
  }

  const webBytes = dirByteSize(spec.webTargetDir);
  const zipBytes = fs.statSync(spec.zipTargetPath).size;
  console.log(
    `[sync]   ${spec.id}: web=${(webBytes / 1024).toFixed(1)} KB (${path.relative(rootDir, spec.webTargetDir)}), zip=${(zipBytes / 1024).toFixed(1)} KB (${path.relative(rootDir, spec.zipTargetPath)})`
  );
}

for (const spec of TOOL_SYNCS) {
  syncOneTool(spec);
}
console.log('[sync]   All external tool packages synced successfully.');
