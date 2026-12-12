# 《3 分钟日常维护指南》（站长操作手册）

> 本站采用 **100% 纯静态生成架构（Astro 5 + Obsidian 原生写作流）**，所有页面与工具均不依赖数据库或后台服务器。日常维护只需使用 **Obsidian** 与 **Git** 即可完成全部内容更新与自动上线。

---

## 一、用 Obsidian 写文章与贴动图（日常写作流）

1. **直接打开 Vault**：打开 Obsidian $\rightarrow$「打开本地仓库（Open folder as vault）」$\rightarrow$ 选择本仓库下的 **`content/`** 目录。
2. **新建文章**：在 `content/notes/` 下新建 Markdown 文件（建议命名：`YYYY-MM-DD-英文短标识.md`），顶部粘贴以下 YAML 属性：

   ```yaml
   ---
   title: 文章标题
   date: 2026-11-29
   category: 实务笔记 # 可选：实务笔记 | SOP 与工具志 | 随笔感悟
   summary: 一句话摘要（可选）
   tags:
     - 资本市场
   toc: true
   draft: false # 设为 true 时为草稿，构建产物 dist/ 与 rss.xml 会彻底屏蔽
   ---
   ```

3. **直接粘贴图片与 GIF 动图**：
   - `content/.obsidian/app.json` 已预设附件自动存入 `content/assets/`。
   - 在 Obsidian 中直接 `Cmd/Ctrl + V` 贴图或拖入 `.gif` / `.png` / `.svg`，即可使用双链语法并支持附加图注：
     - `![[demo.gif]]`
     - `![[demo.gif|这里是图注说明]]`
     - `![[diagram.svg|流程图说明|640]]`
4. **使用 Callouts 提示框**：支持 Obsidian 原生提示框语法，构建时自动渲染为极简细线提示块：

   ```markdown
   > [!NOTE] 实务提示
   > 这里填写提示内容。
   ```

   （支持 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION`。）

5. **一键发布**：
   ```bash
   git add -A && git commit -m "docs: publish new note" && git push
   ```
   推送后 GitHub Actions 自动执行 `npm run verify` 并更新线上站点。

---

## 二、3 步上架新的单页 HTML 工具或文件包

由于主站与工具产物**物理隔离**，无论上架多少个工具，主站首页与列表页首屏体积始终保持在 20KB 左右，零拖累加载：

1. **放入工具本体**：
   - **单页 HTML 可视化网页（L1）**：将独立 `.html` 文件放入 `public/sops/`（例如 `public/sops/ipo-checklist.html`）。建议单页内返回链接写 `href="../"`，且不引用外部 CDN 字体/脚本。
   - **可下载文件包（L2，< 15MB）**：将 `.zip` / `.pdf` / `.docx` 等文件放入 `public/downloads/`（例如 `public/downloads/ipo-pack.zip`）。
   - **超大文件包（L3，> 15MB）**：上传至 GitHub Releases 或对象存储后，直接将外链填入下步的 `downloadUrl`。
2. **创建工具说明页**：在 `content/tools/` 下新建 Markdown 文件（例如 `04-ipo-checklist.md`）：

   ```yaml
   ---
   title: 新工具名称
   order: 4
   summary: 一句话说明（将展示在首页与工具库列表）。
   category: 境内资本市场 # 可选：境内资本市场 | 境外资本市场 | 投资并购 | 常法与公司治理 | 通用工具
   formatLabel: 可视化网页 # 或：文件包 / 网页 + 文件包
   ruleBaseline: 规则基准 2026.12
   updatedAt: 2026-12-01
   featured: true
   webUrl: /sops/ipo-checklist.html
   downloadUrl: /downloads/ipo-pack.zip # 可选
   ---
   ```

3. **本地体检并推送**：运行 `npm run verify`（退出码 `0` 表示无死链、预算达标、合规字段齐全），随后 `git push` 自动上线。

### 同步独立开发的外部工具模块（云端自动扫描联动 + 本地一键同步）

本仓库通过 **`config/tool-registry.json`（工具注册表）** + **`config/tool-sync-state.json`（SHA-256 指纹状态）** + **`scripts/sync-tools.mjs`（扫描与白名单同步引擎）** 实现与上游独立工具仓库（如私有仓库 `haroldfan7/a-share-reduction-compliance`）的自动识别与安全同步：

#### 1. 云端全自动更新（GitHub Actions 跨仓库事件联动，推荐）
- **实时触发**：上游工具仓库合入 `main` 且改动涉及产品目录时，上游 `.github/workflows/notify-hub.yml` 在回归测试通过后自动发送 `repository_dispatch`（`upstream-tool-updated`）到本仓库。
- **每日兜底巡检**：本仓库 `.github/workflows/sync-tools.yml` 每天北京时间 `09:00` 自动扫描注册表中的全部上游仓库，也可在 Actions 页面手动点击 `Run workflow`。
- **白名单隔离与自动上线**：同步脚本仅按上游 `tool-manifest.json` 声明的白名单抽取纯前端产物并比对 SHA-256 指纹（上游私有文档/审计报告绝不会进入公开站）；检测到实质变更后自动刷新 `public/sops/`、`public/downloads/*.zip` 以及 `content/tools/*.md` 中的 `updatedAt` 与 `ruleBaseline`，通过 `npm run verify` 后自动提 PR、等待 `verify` 门禁变绿并自动合并部署至 GitHub Pages。
- **一次性密钥配置（Fine-grained PAT）**：
  1. 在 GitHub 生成一个 Fine-grained Personal Access Token，Repository access 仅勾选 `haroldfan7/zhangfa-site` 与所有已注册上游工具仓库（如 `haroldfan7/a-share-reduction-compliance`），权限仅授予 `Contents: Read and write` 与 `Pull requests: Read and write`。
  2. 将该 Token 分别写入 **本仓库** 和 **上游工具仓库** 的 Actions Secret，名称统一为 **`TOOL_SYNC_TOKEN`**。

#### 2. 本地一键扫描与同步
```bash
# 仅扫描识别上游变更（不写文件）
npm run scan:tools

# 按白名单同步产物、自动刷新 updatedAt 与 ruleBaseline，并更新指纹状态
npm run sync:tools
```
（支持 `-- --tool <id>`、`-- --force`、`-- --no-date`、`-- --source-map <id>=<路径>`。）随后执行 `npm run verify` 确认门禁全绿并推送即可。

#### 3. 未来接入新的外部工具项目（3 步）
1. 在新工具仓库根目录放置 `tool-manifest.json`（声明 `id`、`entryDir`、`ruleBaseline`、`webIncludes`、`zipIncludes`）和 `.github/workflows/notify-hub.yml`；
2. 在本仓库 `config/tool-registry.json` 追加一条工具映射，并在 `content/tools/` 新增对应工具说明页；
3. 将该新仓库勾选进 `TOOL_SYNC_TOKEN` 的授权仓库列表并配置同名 Secret，后续即可全程自动扫描上线。

---

## 三、单点修改个人品牌、联系方式与实名开关

全站所有个人标识与合规文案均集中于 **`src/config/site.ts`**：

- **修改品牌代号与介绍**：直接修改 `brandName`、`brandSub`、`homeHeadline`、`homeIntro`、`aboutSummary`。
- **修改邮箱与 GitHub**：修改 `email` 与 `githubUrl`（留空则隐藏 GitHub 入口）。
- **开启微信交流二维码**：将微信二维码图片放入 `public/`（如 `public/wechat-qr.png`），然后将 `enableWechat` 改为 `true`，并设置 `wechatId` 与 `wechatQrPath: '/wechat-qr.png'`。
- **切换实名模式**：将 `realNameMode` 改为 `true`，并填写 `realName` 与 `lawFirm`（页脚与关于页将同步展示）。
- **开启无感访问统计**：在 Cloudflare Pages 开通 Web Analytics 获取 Token 后，设置 `analytics: { enabled: true, provider: 'cloudflare', token: '你的Token' }`。

---

## 四、双平台部署与零代码平滑迁移方案

### 阶段一 A：GitHub Pages 实时预览（当前已自动启用）

本仓库 `.github/workflows/ci.yml` 已内置自动化流水线：每次合并至 `main` 后，自动以 `ASTRO_BASE=/zhangfa-site` 构建静态产物并免密发布至 GitHub Pages 预览地址。

### 阶段一 B：Cloudflare Pages + 自有域名（3 分钟上线生产环境）

1. 登录 Cloudflare Dashboard $\rightarrow$ **Workers & Pages** $\rightarrow$ **Create** $\rightarrow$ **Pages** $\rightarrow$ **Connect to Git**，关联本仓库 `main` 分支。
2. 构建配置填写：
   - **Framework preset**：`Astro`
   - **Build command**：`npm run build`（或 `npm run verify` 以启用构建门禁）
   - **Build output directory**：`dist`
   - 无需设置 `ASTRO_BASE`（默认根路径 `/`）。
3. 在 **Custom domains** 绑定你的自有域名（避开默认 `.pages.dev` 域名以获得更好的国内访问连通性）。
4. 在 Cloudflare Pages 项目的 **Metrics / Web Analytics** 中直接开启零侵入、无 Cookie 的免费访问统计，观察日常流量与热门工具。

### 阶段二：域名备案后零改动迁回国内腾讯云

全站产物 `dist/` 为 **100% 标准纯静态 HTML/CSS/文件**，未使用任何 Cloudflare 专有运行时能力（Workers / KV / D1）。自有域名完成国内 ICP 备案后，可随时零代码改动迁移：

- **方案 A：腾讯云 COS 静态网站托管 + CDN（推荐，零服务器运维）**
  1. 本地执行 `npm run verify`，生成纯净根目录产物 `dist/`。
  2. 通过腾讯云控制台或 `coscli sync ./dist/ cos://<bucket>/ --delete` 将 `dist/` 全量同步至开启「静态网站」功能的存储桶（默认首页 `index.html`，错误页 `404.html`）。
  3. 绑定已备案域名并开启腾讯云 CDN + HTTPS 证书，修改域名 DNS 解析指向 CDN CNAME 即可完成平滑切换。
- **方案 B：腾讯云轻量应用服务器（Nginx）**
  将 `dist/` 目录上传至服务器（如 `/var/www/zhangfa-site`），Nginx 仅需标准静态配置：

  ```nginx
  server {
      listen 80;
      server_name your-domain.cn;
      root /var/www/zhangfa-site;
      index index.html;
      error_page 404 /404.html;

      location / {
          try_files $uri $uri/ =404;
      }
  }
  ```
