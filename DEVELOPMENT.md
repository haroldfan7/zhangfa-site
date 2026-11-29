# 律师个人品牌总站与法律工具门户 — 开发架构与全自动交付计划（DEVELOPMENT.md）

> **基线依据**：[requirements.md（PRD v1.0 正式定稿版）](./requirements.md) · [06-minimal-blog.html（视觉基准稿）](./ui-concepts/06-minimal-blog.html)  
> **协作与自动化宪章**：所有参与编码的 AI Agent 必须严格遵守 [AGENTS.md](./AGENTS.md) —— **客观核验全绿即自动 Commit → Push → PR → CI → Merge → Deploy，严禁任何多轮对抗式 AI 审查浪费 Token**。  
> **当前本地环境**：macOS · Git 2.50+ · GitHub CLI (`gh` 已就绪) · Node.js v26.x（兼容 Node `>= 20`）· npm / pnpm

---

## 一、技术选型、CI/CD 架构与目录蓝图

### 1.1 核心技术栈（轻量化、确定性验收、十年稳定优先）

| 层级 | 技术选型 | 选型理由与约束说明 |
| :--- | :--- | :--- |
| **静态生成框架** | **Astro 5.x（`output: 'static'`）** + TypeScript | 默认零客户端框架运行时 JS，构建产物为 100% 纯标准 HTML/CSS（`dist/`），首屏 `< 25KB`；天然支持 Cloudflare Pages 自动部署与未来腾讯云（COS+CDN / Nginx）零改动平滑迁移 |
| **样式体系** | **原生现代 CSS（CSS Variables + Scoped CSS）** | 不引入重型 UI 组件库，零外部字体请求；直接复刻 `06-minimal-blog.html` 的窄栏留白与色彩比例，全站 CSS `< 10KB` |
| **图片构建服务** | **Astro `passthroughImageService()` + 原生懒加载** | 避免 C++ 原生图像库（`sharp`）在高版本 Node 或跨平台 CI 中出现二进制兼容故障，同时 100% 保留 GIF / 动态 WebP 动图帧完整性 |
| **Obsidian 解析链** | **轻量自研 Remark/Rehype 构建期插件** | 构建期解析 Obsidian 双链贴图 `![[demo.gif]]` 与 Callouts 提示框 `> [!NOTE]`；草稿（`draft: true`）及其独有未引用资源在构建期自动剔除 |
| **客观验收与 CI/CD** | **`scripts/verify-build.mjs` + GitHub Actions + 自动部署** | 从 `T01` 起即建立机器可判定的客观验收脚本与 GitHub Actions CI（`.github/workflows/ci.yml`）；每次 PR 仅看客观指标，CI 变绿自动 Squash Merge 并触发线上自动部署 |

### 1.2 全自动交付与部署流水线架构（GitOps Pipeline）

```mermaid
flowchart LR
    Local["本地任务分支编码<br/>npm run verify 客观核验"] -->|Exit 0 自动触发| GitPush["git commit & push<br/>gh pr create + gh pr merge --auto"]
    GitPush --> GHA["GitHub Actions CI<br/>(.github/workflows/ci.yml · Job: verify)<br/>类型检查 + 静态构建 + 客观门禁"]
    GHA -->|CI Green 服务端自动执行| AutoMerge["自动 Squash Merge 入 main<br/>并自动删除临时分支"]
    AutoMerge -->|GitHub Actions 免密直发| Deploy["自动 Deploy 上线<br/>开发期：GitHub Pages 零配置实时预览<br/>正式期：Cloudflare Pages / 腾讯云平滑切换"]
```

> **反内耗执行原则**：所有质量要求（类型安全、首屏 `<50KB`、零境外阻塞资源、物理隔离、零死链、草稿不泄露、免责声明存在性）全部编码进 `scripts/verify-build.mjs`。**只要 `npm run verify` 和 GitHub Actions CI 绿灯，立即合并，绝不引入“审查 Agent”做主观挑刺或反复核验对抗。**

### 1.3 标准工程目录蓝图

```text
律师工作站/
├── .github/
│   └── workflows/
│       └── ci.yml                # GitHub Actions 自动化客观核验与静态产物构建/部署流水线
├── AGENTS.md                     # AI Agent 开发原则、反内耗铁律与全自动 GitOps 协议
├── DEVELOPMENT.md                # 本文件：架构蓝图、任务拆解、客观验收标准与进度看板
├── MAINTENANCE.md                # 《3 分钟日常维护指南》（T09 交付，面向站长日常使用）
├── requirements.md               # 产品需求文档（PRD v1.0 正式定稿版）
├── ui-concepts/                  # 早期视觉探索归档（以 06-minimal-blog.html 为唯一视觉基准）
├── astro.config.mjs              # Astro 纯静态配置（含 Obsidian Markdown 插件挂载）
├── package.json                  # 依赖清单与标准化 check / build / verify 脚本
├── tsconfig.json                 # TypeScript 严格模式配置
├── content/                      # 【Obsidian Vault 根目录】可直接用 Obsidian 作为库打开！
│   ├── .obsidian/                # 预设 Obsidian 配置（默认将粘贴图片存入 assets/ 目录）
│   │   └── app.json
│   ├── assets/                   # Obsidian 粘贴的静态配图与 GIF/WebP 动图本地存放处
│   ├── notes/                    # 笔记与随笔（标准 Markdown / Obsidian 笔记）
│   │   └── *.md
│   └── tools/                    # 工具详情说明文档（Markdown + 结构化 YAML 属性）
│       └── *.md
├── public/                       # 原样直出的静态目录（与主站打包物理隔离，浏览器按需加载）
│   ├── favicon.svg               # 极简印章/文字图标
│   ├── robots.txt
│   ├── sops/                     # 【L1 托管区】独立单页 HTML 可视化工具（如 share-reduction.html）
│   └── downloads/                # 【L2 托管区】可下载文件包（如 agm-witness-checklist-sample.zip）
├── scripts/
│   └── verify-build.mjs          # 【核心客观裁判】自动化验收门禁脚本（T01 建立基线，T08 完整覆盖）
└── src/
    ├── config/
    │   └── site.ts               # 【唯一全局单点配置】品牌代号、Slogan、联系开关、免责声明、统计开关
    ├── content.config.ts         # Astro Content Layer 集合定义与 Zod 严格字段校验
    ├── lib/
    │   ├── remark-obsidian.ts    # 构建期解析 ![[image.gif|图注]] 双链语法与 > [!NOTE] Callouts
    │   └── content-utils.ts      # 草稿过滤、排序、预计阅读时长（按中文阅读速率）与日期格式化
    ├── styles/
    │   └── global.css            # 极简博客风全局设计 Token、字体栈、760px 版心与正文阅读排版
    ├── layouts/
    │   └── BaseLayout.astro      # 公共 HTML 头、SEO/OG、顶部精简导航、可选无感统计、页脚免责
    ├── components/
    │   ├── ToolRow.astro         # 工具条目（编号 + 标题进详情页 + 右侧「打开网页 ↗ / 下载 ↓」直达）
    │   ├── NoteRow.astro         # 文章条目（日期 + 标题 + 分类与预计阅读时长）
    │   ├── CategoryFilter.astro  # 纯文字细线分类过滤器（前端即时筛选零延迟）
    │   └── ImageLightbox.astro   # 基于原生 <dialog> 的高清图片点击放大灯箱组件
    └── pages/
        ├── index.astro           # 首页（个人介绍 → 精选工具 → 最近写下 → 关于与联系摘要）
        ├── tools/
        │   ├── index.astro       # 工具与 SOP 库列表页（分类过滤 + 双入口列表）
        │   └── [slug].astro      # 工具详情说明页（规则基准日期 + 核心操作区 + 动图说明 + 单品免责）
        ├── notes/
        │   ├── index.astro       # 文章专栏列表页（分类过滤 + 时间倒序纯文字列表）
        │   └── [slug].astro      # 文章沉浸阅读页（可选章节 TOC + 灯箱 + 动图 + Callouts）
        ├── about.astro           # 关于页（极简建站说明版 + 邮箱一键复制 + 联系开关驱动）
        ├── rss.xml.ts            # RSS 2.0 订阅源
        └── 404.astro             # 极简风格 404 引导页
```

---

## 二、任务依赖关系拓扑图（Dependency DAG）

全量开发拆解为 **9 个原子化任务（`T01` ～ `T09`）**，划分为 **5 个推进阶段**。从 `T01` 起即启用 CI 自动化门禁，阶段二（`T02` $\parallel$ `T03`）与阶段四（`T05` $\parallel$ `T06`）文件边界完全正交，支持单 Agent 顺序流水线或双 Agent 并行 PR：

```mermaid
flowchart TD
    subgraph Stage1["阶段一：工程地基、远端仓库与 CI/CD 底座"]
        T01["T01: Astro 静态底座、site.ts 单点配置、基础 verify 门禁与 GitHub Actions CI"]
    end

    subgraph Stage2["阶段二：视觉骨架与内容引擎（可并行 PR）"]
        T02["T02: 极简博客风 CSS 设计系统、公共布局 BaseLayout 与 404 页"]
        T03["T03: Content Schema 校验、Obsidian 双链/Callouts 解析插件与工具函数"]
    end

    subgraph Stage3["阶段三：业务种子资产与示例内容"]
        T04["T04: 预置独立单页 HTML SOP、示例下载包与 Obsidian 示例图文/动图笔记"]
    end

    subgraph Stage4["阶段四：两大核心业务模块（可并行 PR）"]
        T05["T05: 工具库列表页、双入口交互组件 ToolRow 与工具详情页"]
        T06["T06: 文章列表页、沉浸阅读页、TOC 目录与大图灯箱组件"]
    end

    subgraph Stage5["阶段五：总装集成、全量门禁强化与维护文档"]
        T07["T07: 首页聚合门户、极简版关于页（含邮箱复制）与 RSS 订阅源"]
        T08["T08: 全量客观验收门禁断言升级（草稿隔离/免责文本/全路由覆盖）"]
        T09["T09: 编写《3 分钟日常维护指南》与 Cloudflare/腾讯云自动部署收尾"]
    end

    T01 --> T02
    T01 --> T03
    T03 --> T04
    T02 --> T05
    T03 --> T05
    T04 --> T05
    T02 --> T06
    T03 --> T06
    T04 --> T06
    T05 --> T07
    T06 --> T07
    T07 --> T08
    T08 --> T09
```

---

## 三、任务执行进度总表（随任务 PR 同步勾选）

> **Agent 维护规则**：在当前任务分支内完成开发并通过本地 `npm run verify` 后，直接在同一次提交中将该行状态改为 `[x]`，随 PR 一并自动合并入 `main`（无需合并后追加提交）。

| 任务 ID | 阶段 | 任务名称 | 前置依赖 | 可并行任务 | 客观核验命令 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | Stage 1 | Astro 静态底座、单点配置 `site.ts`、基础核验脚本与 GitHub Actions CI | 无 | 无 | `npm run verify` | `[x]` |
| **T02** | Stage 2 | 极简博客风 CSS 体系、公共布局骨架与免责页脚 | `T01` | `T03` | `npm run verify` | `[x]` |
| **T03** | Stage 2 | 内容集合 Schema 与 Obsidian 语法解析管线 | `T01` | `T02` | `npm run verify` | `[x]` |
| **T04** | Stage 3 | 独立单页 HTML 工具、下载包与 Obsidian 示例内容种子 | `T03` | 无 | `npm run verify` | `[x]` |
| **T05** | Stage 4 | 工具与 SOP 库模块（分类筛选 + 双入口列表 + 详情页） | `T02, T03, T04` | `T06` | `npm run verify` | `[x]` |
| **T06** | Stage 4 | 文章专栏模块（分类筛选 + 阅读页 + TOC + 图片灯箱） | `T02, T03, T04` | `T05` | `npm run verify` | `[x]` |
| **T07** | Stage 5 | 首页聚合门户、极简版关于页与 RSS 订阅源 | `T05, T06` | 无 | `npm run verify` | `[x]` |
| **T08** | Stage 5 | 全量客观验收门禁断言升级（草稿隐私/合规字段/全站死链） | `T07` | 无 | `npm run verify` | `[ ]` |
| **T09** | Stage 5 | 《3 分钟日常维护指南》与双平台自动部署配置收尾 | `T08` | 无 | `npm run verify` | `[ ]` |

---

## 四、分任务详细实施规格与客观验收标准

### T01：Astro 静态底座、单点配置 `site.ts`、基础核验脚本与 GitHub Actions CI/Pages 部署流
- **前置依赖**：无（远端公开仓库 `zhangfa-site`、Auto-Merge、分支必检 `verify` 与 GitHub Pages 环境已前置就绪）
- **涉及文件（Owned Files）**：
  - `.github/workflows/ci.yml`
  - `package.json`, `package-lock.json`, `tsconfig.json`, `astro.config.mjs`
  - `scripts/verify-build.mjs`（基线版客观验收器）
  - `src/config/site.ts`, `src/lib/paths.ts`（`withBase` 子路径自适应辅助函数）
  - `content/.obsidian/app.json`
  - `public/favicon.svg`, `public/robots.txt`, `public/sops/.gitkeep`, `public/downloads/.gitkeep`
  - `src/pages/index.astro`（最小可编译占位，后续由 T07 正式实现）
- **实现规格**：
  1. **Astro 静态工程与国内镜像装包**：使用 `npm install --registry=https://registry.npmmirror.com` 快速安装 Astro 5.x + TypeScript；配置 `output: 'static'`、`image: { service: passthroughImageService() }`。支持通过环境变量 `ASTRO_SITE` 与 `ASTRO_BASE`（默认 `'/'`，在 GitHub Pages 非根域名构建时传入 `'/zhangfa-site'`）自适应部署路径，并提供轻量 `withBase(path)` 辅助函数确保站内路由与静态资源在 GitHub Pages 子路径及未来 Cloudflare / 腾讯云根域名下均 100% 零改动正常访问。标准化脚本 `"check": "astro check"`、`"build": "astro build"`、`"verify": "astro check && astro build && node scripts/verify-build.mjs"`。
  2. **GitHub Actions CI + GitHub Pages 免密自动部署工作流（`.github/workflows/ci.yml`）**：
     - 触发条件：`pull_request`（针对 `main`）与 `push`（针对 `main`），配置 `permissions: { contents: read, pages: write, id-token: write }`。
     - **Job 1（Job ID 与 `name` 必须严格为 `verify`，以匹配 `main` 分支保护必检项）**：Checkout $\rightarrow$ Setup Node (`22`) $\rightarrow$ `npm ci` $\rightarrow$ `npm run verify`（验证标准根路径构建）$\rightarrow$ 若当前为 `push` 到 `main`，以 `ASTRO_SITE` + `ASTRO_BASE=/${{ github.event.repository.name }}` 构建 Pages 产物并通过 `actions/upload-pages-artifact@v3` 上传。
     - **Job 2（`deploy`，仅在 `github.event_name == 'push' && github.ref == 'refs/heads/main'` 且 `needs: verify` 通过后运行）**：调用 `actions/deploy-pages@v4` 免密自动发布至 GitHub Pages 线上预览地址。
  3. **基线版 `scripts/verify-build.mjs`**：实现首批确定性机器断言——① `dist/index.html` 存在；② 首页 HTML + 同步 CSS/JS 总字节数 `< 51200`（50KB）；③ 扫描 `dist/**/*.{html,css}` 零外部受限 CDN（`fonts.googleapis.com`, `fonts.gstatic.com`, `unpkg.com`, `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`）；④ 扫描 `dist/**/*.html` 内部路径链接目标文件 100% 存在。
  4. **全局单点配置 `src/config/site.ts`**：强类型定义品牌代号（默认「章法 ZHANGFA」）、Slogan、实名模式开关（默认 `false`）、联系渠道（邮箱、GitHub、RSS 开关、默认 `false` 的微信二维码开关）、统计开关与长短版法律免责声明。
  5. **Obsidian 库预设**：创建 `content/.obsidian/app.json`（`"attachmentFolderPath": "assets"`）及 `< 1KB` 的 `public/favicon.svg`。
- **客观验收标准（通过即合并与部署）**：
  - 本地 `npm run verify` 退出码 `0`；PR 触发 GitHub Actions `verify` 绿灯后由 GitHub 自动合并至 `main`，并自动完成首次 GitHub Pages 线上部署。

---

### T02：极简博客风 CSS 体系、公共布局骨架与免责页脚
- **前置依赖**：`T01`（可与 `T03` 并行）
- **涉及文件（Owned Files）**：
  - `src/styles/global.css`
  - `src/layouts/BaseLayout.astro`
  - `src/pages/404.astro`
- **实现规格**：
  1. 严格以 `ui-concepts/06-minimal-blog.html` 为基准编写 `src/styles/global.css`：
     - 色彩变量：`--bg: #fdfdfc`、`--ink: #252525`、`--secondary: #666666`、`--muted: #888888`、`--light: #999999`、`--line: #e8e8e6`、`--accent: #345d52`。
     - 纯系统字体栈：衬线标题与表达性文字用宋体栈（`"Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", Georgia, serif`）；导航、日期与辅助说明用黑体栈（`"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, sans-serif`）。
     - 版心与可读字号校准：桌面端 `width: min(760px, calc(100% - 48px))`，移动端 `calc(100% - 36px)`；正文 `17px`（移动端 `16px`，行高 `1.95`），导航与列表摘要 `14px`，元信息与页脚 `12～13px`，首页主标题桌面 `38px` / 移动 `30px`。
     - `.prose` 文章排版：标题层级、细线表格、引用块、图片图注以及 Obsidian Callouts（`.callout` 极简左细线提示框）样式。
  2. 实现 `BaseLayout.astro`：输出 SEO / Open Graph Meta、读取 `site.ts` 渲染顶部文字导航（品牌名 + `文章 / 工具 / 关于`）与页脚完整法律免责声明、按需渲染非阻塞统计脚本。
  3. 实现极简风格的 `src/pages/404.astro`。
- **客观验收标准（通过即合并）**：
  - `npm run verify` 退出码 `0`（生成 `dist/404.html`，零外部字体/CDN，CSS 体积轻巧）+ GitHub Actions CI 全绿。

---

### T03：内容集合 Schema 与 Obsidian 语法解析管线
- **前置依赖**：`T01`（可与 `T02` 并行）
- **涉及文件（Owned Files）**：
  - `src/content.config.ts`
  - `src/lib/remark-obsidian.ts`
  - `src/lib/content-utils.ts`
  - `astro.config.mjs`（挂载 Markdown 插件）
- **实现规格**：
  1. 在 `src/content.config.ts` 定义 `tools` 与 `notes` 两个 Zod 严格校验集合（基于 Astro 5 `glob` loader）：
     - `tools` 字段：`title`, `order`, `summary`, `category`（枚举：`境内资本市场 | 境外资本市场 | 投资并购 | 常法与公司治理 | 通用工具`）, `formatLabel`, `ruleBaseline`（必填，规则基准日期标注）, `updatedAt`, `featured`, `webUrl`（可选）, `downloadUrl`（可选）, `repoUrl`（可选）, `draft`（默认 `false`）。
     - `notes` 字段：`title`, `date`, `updatedAt`（可选）, `category`（枚举：`实务笔记 | SOP 与工具志 | 随笔感悟`）, `summary`（可选）, `tags`, `toc`（默认 `true`）, `draft`（默认 `false`）。
  2. 实现 `src/lib/remark-obsidian.ts`：
     - 解析 Obsidian 双链图片 `![[file.ext]]`、`![[file.ext|图注]]`、`![[file.ext|600]]`，自动映射 `content/assets/`（或同目录）本地图片路径供 Astro 静态打包，附带图注时渲染语义化 `<figure>` + `<figcaption>`。
     - 解析 Obsidian Callouts `> [!NOTE] 标题` / `> [!WARNING]` / `> [!IMPORTANT]` / `> [!TIP]`，输出 `.callout.callout-{type}` 结构。
  3. 实现 `src/lib/content-utils.ts`：统一封装强制过滤 `draft === true` 的查询函数 `getPublishedTools()` / `getPublishedNotes()`、中文阅读时长估算函数 `getReadingTimeMinutes()` 与日期格式化函数。
- **客观验收标准（通过即合并）**：
  - `npm run verify`（含 `astro check` 严格类型校验）退出码 `0` + GitHub Actions CI 全绿。

---

### T04：独立单页 HTML 工具、下载包与 Obsidian 示例内容种子
- **前置依赖**：`T03`
- **涉及文件（Owned Files）**：
  - `public/sops/share-reduction.html`, `public/sops/agm-witness.html`, `public/sops/h-share-bringdown.html`
  - `public/downloads/agm-witness-checklist-sample.zip`
  - `content/assets/sop-flow-demo.svg`, `content/assets/tool-interaction-demo.gif`
  - `content/tools/01-share-reduction.md`, `content/tools/02-agm-witness.md`, `content/tools/03-h-share-bringdown.md`
  - `content/notes/2026-11-26-standardization-and-judgment.md`, `content/notes/2026-11-12-agm-witness-web-sop.md`, `content/notes/2026-10-28-value-of-flowchart.md`, `content/notes/draft-example.md`
- **实现规格**：
  1. 在 `public/sops/` 下制作 3 个真实可交互、零外部依赖、单文件 `< 25KB` 的极简纸感单页 HTML 工具（《A 股股份减持合规速查指引》《股东大会律师见证全流程 SOP》《H 股上市加期核查流程清单》），均带返回总站链接与免责声明。
  2. 在 `public/downloads/` 下生成脱敏核查清单示例压缩包 `agm-witness-checklist-sample.zip`。
  3. 在 `content/` 下放入示例矢量流程图 `.svg`、轻量演示动图 `.gif`、3 个工具说明 Markdown、3 篇公开文章（覆盖 `![[...gif|图注]]`、`![[...svg|图注]]`、Callouts、表格）以及 1 篇标记 `draft: true` 的草稿测试文档。
- **客观验收标准（通过即合并）**：
  - 所有 Markdown 100% 通过 Content Schema 校验，`npm run verify` 退出码 `0` + GitHub Actions CI 全绿。

---

### T05：工具与 SOP 库模块（分类筛选 + 双入口列表 + 详情页）
- **前置依赖**：`T02, T03, T04`（可与 `T06` 并行）
- **涉及文件（Owned Files）**：
  - `src/components/ToolRow.astro`
  - `src/components/CategoryFilter.astro`
  - `src/pages/tools/index.astro`
  - `src/pages/tools/[slug].astro`
- **实现规格**：
  1. `ToolRow.astro` 落地「双入口兼顾」交互：点击**工具标题**进入 `/tools/[slug]` 详情说明页；行末右侧根据资源配置直接渲染纯文字快捷入口 `打开网页 ↗`（新标签直开 `/sops/*.html` 或外链）与 `下载 ↓`（直接触发文件包下载），中部展示摘要、产物形态及必填的 `ruleBaseline`（规则基准日期）。
  2. `CategoryFilter.astro`：纯文字分类筛选行，`< 1KB` 原生脚本即时筛选零延迟。
  3. 实现 `/tools/index.astro` 列表页与 `/tools/[slug].astro` 详情页（含返回链接、规则基准时效、核心获取按钮栏、Markdown 图文/动图说明与底部单品免责声明）。
- **客观验收标准（通过即合并）**：
  - `dist/tools/index.html` 及 3 个工具详情页成功生成，列表快捷链接指向的 `/sops/*.html` 与 `/downloads/*.zip` 全部通过 `verify-build.mjs` 死链校验，`npm run verify` 退出码 `0` + CI 全绿。

---

### T06：文章专栏模块（分类筛选 + 阅读页 + TOC + 图片灯箱）
- **前置依赖**：`T02, T03, T04`（可与 `T05` 并行）
- **涉及文件（Owned Files）**：
  - `src/components/NoteRow.astro`
  - `src/components/ImageLightbox.astro`
  - `src/pages/notes/index.astro`
  - `src/pages/notes/[slug].astro`
- **实现规格**：
  1. `NoteRow.astro`：纯文字行（发布日期 + 标题链接 + 分类与预计阅读时长），无缩略图。
  2. `ImageLightbox.astro`：原生 `<dialog>` 轻量点击放大预览组件，支持点击关闭与 `Esc` 退出。
  3. 实现 `/notes/index.astro` 列表筛选页与 `/notes/[slug].astro` 沉浸阅读页（支持章节 TOC 锚点导航、Obsidian 双链动图与静态图展示、灯箱放大、上一篇/下一篇导航；严禁输出 `draft: true` 文章）。
- **客观验收标准（通过即合并）**：
  - 3 篇公开文章静态页面生成且内部图片/锚点零死链，`draft-example` 未生成 HTML，`npm run verify` 退出码 `0` + CI 全绿。

---

### T07：首页聚合门户、极简版关于页与 RSS 订阅源
- **前置依赖**：`T05, T06`
- **涉及文件（Owned Files）**：
  - `src/pages/index.astro`
  - `src/pages/about.astro`
  - `src/pages/rss.xml.ts`
- **实现规格**：
  1. `src/pages/index.astro`：按 `06-minimal-blog.html` 顺序组织「个人介绍 → 精选工具（复用 `ToolRow`）→ 最近写下（复用 `NoteRow`）→ 关于与联系双栏摘要」，全部个人文案与开关读取自 `src/config/site.ts`。
  2. `src/pages/about.astro`：落实「极简建站说明版」（建站初衷、脱敏个人工作档案边界、邮箱地址及一键复制轻交互、由 `site.ts` 驱动的 GitHub / RSS / 可选微信二维码与实名预留区块）。
  3. `src/pages/rss.xml.ts`：基于 `@astrojs/rss` 生成仅含非草稿公开文章的标准 `/rss.xml`。
- **客观验收标准（通过即合并）**：
  - 四大核心路由（`/`、`/tools`、`/notes`、`/about`）与 `/rss.xml` 全部生成且互链零 404，首页首屏总体积 `< 50KB`，`npm run verify` 退出码 `0` + CI 全绿。

---

### T08：全量客观验收门禁断言升级（草稿隐私/合规字段/全站死链）
- **前置依赖**：`T07`
- **涉及文件（Owned Files）**：
  - `scripts/verify-build.mjs`
- **实现规格**：
  将 `scripts/verify-build.mjs` 升级为覆盖全部业务与合规红线的终极确定性门禁，新增并固化以下自动化断言：
  1. **全核心列表页首屏预算断言**：不仅 `dist/index.html`，同时校验 `dist/tools/index.html`、`dist/notes/index.html`、`dist/about/index.html` 各自 HTML + 同步 CSS/JS 均 `< 50KB`。
  2. **物理隔离断言**：校验上述主站页面未内联或 `<link rel="preload/prefetch">` 任何 `/sops/` 或 `/downloads/` 资源，且 `dist/sops/*.html` 与 `dist/downloads/*` 完整存在。
  3. **草稿零泄露断言**：断言 `dist/` 任意路径及 `dist/rss.xml` 中均不包含 `draft: true` 测试文档的 slug 或专属标题文本。
  4. **律师合规要素存在性断言**：自动检查全站页面页脚及每个 `dist/tools/*/index.html` 详情页均包含免责声明核心字样与规则基准标注。
  5. **Obsidian 渲染产物断言**：检查示例文章 HTML 中 `![[...]]` 原始双链语法已 100% 转化为合法 `<img>` 标签（零残留未解析的 `![[` 字符串），且 Callout 容器正常生成。
- **客观验收标准（通过即合并）**：
  - `npm run verify` 输出完整分项体检指标且退出码为 `0` + GitHub Actions CI 全绿。

---

### T09：《3 分钟日常维护指南》与双平台自动部署配置收尾
- **前置依赖**：`T08`
- **涉及文件（Owned Files）**：
  - `MAINTENANCE.md`
- **实现规格**：
  编写面向律师站长的极简操作手册 [MAINTENANCE.md](./MAINTENANCE.md)，清晰说明：
  1. 如何用 **Obsidian** 打开 `content/` 写文章、直接粘贴图片/GIF 动图、使用 `draft: true` 存草稿，以及 `git push` 后全自动构建发布的日常闭环。
  2. 如何 3 步上架新的单页 HTML 可视化工具（放入 `public/sops/`）或文件包（放入 `public/downloads/`）。
  3. 如何修改 `src/config/site.ts` 一处切换品牌名、开启微信二维码或切换实名信息。
  4. **阶段一自动部署（Cloudflare Pages）**：控制台连接 GitHub 仓库 `main` 分支（构建命令 `npm run build`、目录 `dist`）、绑定自有域名与查看原生免费访问统计的 3 分钟配置步骤。
  5. **阶段二平滑迁移（国内腾讯云）**：备案完成后如何零代码改动将 `dist/` 同步至腾讯云 COS+CDN 或轻量云服务器 Nginx。
- **客观验收标准（通过即合并）**：
  - `npm run verify` 退出码 `0` + `DEVELOPMENT.md` 全部 `T01`～`T09` 勾选为 `[x]` + GitHub Actions CI 全绿自动合并上线。
