# 律师个人品牌总站与法律工具门户 — 开发架构与任务拆解文档（DEVELOPMENT.md）

> **基线依据**：[requirements.md（PRD v1.0 正式定稿版）](./requirements.md) · [06-minimal-blog.html（视觉基准稿）](./ui-concepts/06-minimal-blog.html)  
> **协作规范**：所有参与编码的 AI Agent 必须先阅读并严格遵守 [AGENTS.md](./AGENTS.md)。  
> **当前本地环境**：macOS · Git 2.50+ · Node.js v26.x（兼容 Node `>= 20`）· npm / pnpm

---

## 一、技术选型与架构设计

### 1.1 核心技术栈（轻量化、零锁定、十年稳定优先）

| 层级 | 技术选型 | 选型理由与约束说明 |
| :--- | :--- | :--- |
| **静态生成框架** | **Astro 5.x（`output: 'static'`）** + TypeScript | 默认零客户端框架运行时 JS，构建产物为 100% 纯标准 HTML/CSS（`dist/`），首屏轻松控制在 `< 25KB`；天然满足 Cloudflare Pages 免运维构建与未来腾讯云（COS+CDN / Nginx）零改动平滑迁移 |
| **样式体系** | **原生现代 CSS（CSS Variables + Scoped CSS）** | 不引入重型 UI 组件库，零外部字体请求；直接复刻 `06-minimal-blog.html` 的窄栏留白与色彩比例，全站 CSS `< 10KB`，长期维护零升级包袱 |
| **图片构建服务** | **Astro `passthroughImageService()` + 原生懒加载** | 避免 C++ 原生图像库（如 `sharp`）在高版本 Node（如 Node v26）或跨平台构建时出现二进制兼容问题，同时 100% 保留 GIF / 动态 WebP 动图帧完整性 |
| **Obsidian 解析链** | **轻量自研 Remark/Rehype 构建期插件** + `unified` 生态 | 构建期原生解析 Obsidian 双链贴图 `![[demo.gif]]` 与 Callouts 提示框 `> [!NOTE]`；草稿（`draft: true`）及其专属未引用资源在构建期自动剔除，防止隐私泄露 |
| **微交互脚本** | **原生浏览器 API（`<dialog>` 灯箱、Clipboard 复制、纯静态过滤）** | 不引入 React/Vue 运行时；仅在需要分类过滤、大图灯箱、邮箱复制或含 Mermaid 代码块的页面按需注入 `< 2KB` 原生内联脚本 |
| **订阅与索引** | `@astrojs/rss` + 静态 Sitemap / Open Graph | 开箱生成标准 `/rss.xml`，配置微信与社交分享预览卡片元数据 |

### 1.2 标准工程目录蓝图

```text
律师工作站/
├── AGENTS.md                     # AI Agent 开发原则、架构红线与接力作业协议
├── DEVELOPMENT.md                # 本文件：架构蓝图、任务拆解、依赖拓扑与进度看板
├── MAINTENANCE.md                # 《3 分钟日常维护指南》（T09 交付，面向站长日常使用）
├── requirements.md               # 产品需求文档（PRD v1.0 正式定稿版）
├── ui-concepts/                  # 早期视觉探索归档（以 06-minimal-blog.html 为唯一视觉基准）
├── astro.config.mjs              # Astro 纯静态配置（含 Obsidian Markdown 插件挂载）
├── package.json                  # 依赖清单与标准化构建/检查脚本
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
│   ├── vendor/                   # 如有按需本地化脚本（如可选本地 mermaid），严禁走境外 CDN
│   ├── sops/                     # 【L1 托管区】独立单页 HTML 可视化工具（如 share-reduction.html）
│   └── downloads/                # 【L2 托管区】可下载文件包（如 agm-witness-template.zip）
├── scripts/
│   └── verify-build.mjs          # 自动化验收门禁脚本（体积预算、零外链CDN、死链、草稿隔离校验）
└── src/
    ├── config/
    │   └── site.ts               # 【唯一全局单点配置】品牌代号、Slogan、联系开关、免责声明、统计开关
    ├── content.config.ts         # Astro Content Layer 集合定义与 Zod 严格字段校验
    ├── lib/
    │   ├── remark-obsidian.ts    # 构建期解析 ![[image.gif|图注]] 双链语法与 > [!NOTE] Callouts
    │   └── content-utils.ts      # 草稿过滤、排序、预计阅读时长（按中文阅读速率）与路径辅助函数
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

全量开发拆解为 **9 个原子化任务（`T01` ～ `T09`）**，划分为 **5 个推进阶段**。其中阶段二（`T02` $\parallel$ `T03`）与阶段四（`T05` $\parallel$ `T06`）文件边界完全正交，支持单 Agent 顺序执行或多 Agent 并行开发：

```mermaid
flowchart TD
    subgraph Stage1["阶段一：工程地基与全局配置"]
        T01["T01: 初始化 Astro 纯静态工程、全局单点配置 site.ts 与 Obsidian 库预设"]
    end

    subgraph Stage2["阶段二：视觉骨架与内容引擎（可并行）"]
        T02["T02: 极简博客风 CSS 设计系统、公共布局 BaseLayout 与 404 页"]
        T03["T03: Content Schema 校验、Obsidian 双链/Callouts 解析插件与工具函数"]
    end

    subgraph Stage3["阶段三：业务种子资产与示例内容"]
        T04["T04: 预置独立单页 HTML SOP、示例下载包与 Obsidian 示例图文/动图笔记"]
    end

    subgraph Stage4["阶段四：两大核心业务模块（可并行）"]
        T05["T05: 工具库列表页、双入口交互组件 ToolRow 与工具详情页"]
        T06["T06: 文章列表页、沉浸阅读页、TOC 目录与大图灯箱组件"]
    end

    subgraph Stage5["阶段五：总装集成、自动化门禁与维护文档"]
        T07["T07: 首页聚合门户、极简版关于页（含邮箱复制）与 RSS 订阅源"]
        T08["T08: 自动化质量门禁脚本（首屏<50KB/零外链CDN/死链/草稿隔离）与全站审计"]
        T09["T09: 编写《3 分钟日常维护指南》与 Cloudflare/腾讯云迁移清单"]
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

## 三、任务执行进度总表（Agent 实时更新区）

> **Agent 维护规则**：认领任务时将 `[ ]` 改为 `[-]`，验证通过提交 Git 后改为 `[x]` 并填写简短 Commit SHA。

| 任务 ID | 阶段 | 任务名称 | 前置依赖 | 可并行任务 | 当前状态 | 完成 Commit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | Stage 1 | Astro 静态底座初始化、全局单点配置与 Obsidian 库预设 | 无 | 无 | `[ ]` | — |
| **T02** | Stage 2 | 极简博客风 CSS 体系、公共布局骨架与免责页脚 | `T01` | `T03` | `[ ]` | — |
| **T03** | Stage 2 | 内容集合 Schema 与 Obsidian 语法解析管线 | `T01` | `T02` | `[ ]` | — |
| **T04** | Stage 3 | 独立单页 HTML 工具、下载包与 Obsidian 示例内容种子 | `T03` | 无 | `[ ]` | — |
| **T05** | Stage 4 | 工具与 SOP 库模块（分类筛选 + 双入口列表 + 详情页） | `T02, T03, T04` | `T06` | `[ ]` | — |
| **T06** | Stage 4 | 文章专栏模块（分类筛选 + 阅读页 + TOC + 图片灯箱） | `T02, T03, T04` | `T05` | `[ ]` | — |
| **T07** | Stage 5 | 首页聚合门户、极简版关于页与 RSS 订阅源 | `T05, T06` | 无 | `[ ]` | — |
| **T08** | Stage 5 | 自动化构建质量门禁（性能/零外链/死链/草稿隔离）与审计 | `T07` | 无 | `[ ]` | — |
| **T09** | Stage 5 | 《3 分钟日常维护指南》与双平台部署/迁移收尾 | `T08` | 无 | `[ ]` | — |

---

## 四、分任务详细实施规格与验收标准

### T01：Astro 静态底座初始化、全局单点配置与 Obsidian 库预设
- **前置依赖**：无
- **涉及文件（Owned Files）**：
  - `package.json`, `tsconfig.json`, `astro.config.mjs`
  - `src/config/site.ts`
  - `content/.obsidian/app.json`
  - `public/favicon.svg`, `public/robots.txt`, `public/sops/.gitkeep`, `public/downloads/.gitkeep`
  - `src/pages/index.astro`（仅最小可编译占位，供 T01 验证构建通过，后续由 T07 正式实现）
- **实现规格**：
  1. 初始化 Astro 5.x + TypeScript 项目，配置 `output: 'static'`、`image: { service: passthroughImageService() }`（确保高版本 Node 零原生编译故障且完美保留 GIF 动图帧）、构建输出目录 `dist/`。
  2. 配置标准化 `package.json` 脚本：`dev`、`build`、`preview`、`check`（运行 `astro check`）。
  3. 编写全局唯一身份与开关配置 `src/config/site.ts`，包含强类型定义与清晰中文注释：
     - `brand`: `{ name: '章法', subtitle: 'ZHANGFA', tagline: '一名商事律师的写作与工具', heroTitle: '让复杂法律工作，\n有章可循。', intro: '...' }`
     - `realIdentity`: `{ enabled: false, fullName: '', lawFirm: '', title: '' }`（实名模式开关，默认关闭）
     - `contacts`: `{ email: 'contact@example.com', github: 'https://github.com/', enableRss: true, wechat: { enabled: false, qrImage: '', label: '微信交流' } }`
     - `analytics`: `{ enabled: false, cloudflareBeaconToken: '', customScriptUrl: '' }`（注：Cloudflare Pages 后台开启原生 Web Analytics 无需填 Token 即可生效，此处同时保留可选配置开关）
     - `compliance`: `{ shortDisclaimer: '专业分享不构成正式法律意见。', fullDisclaimer: '本站所载文章、SOP 流程及工具仅供法律同行交流学习与实务参考……' }`
  4. 创建 `content/.obsidian/app.json`，预设 `"attachmentFolderPath": "assets"` 与 `"useMarkdownLinks": false`（兼容默认双链模式），使站长用 Obsidian 打开 `content/` 目录后粘贴图片自动归档至 `content/assets/`。
  5. 绘制极简克制的文字/印章风格 `public/favicon.svg`（< 1KB）。
- **验收标准**：
  - `npm run check && npm run build` 零错误通过，生成干净的 `dist/` 目录。

---

### T02：极简博客风 CSS 体系、公共布局骨架与免责页脚
- **前置依赖**：`T01`（可与 `T03` 并行）
- **涉及文件（Owned Files）**：
  - `src/styles/global.css`
  - `src/layouts/BaseLayout.astro`
  - `src/pages/404.astro`
- **实现规格**：
  1. 严格以 `ui-concepts/06-minimal-blog.html` 为视觉基准编写 `src/styles/global.css`：
     - 色彩变量：`--bg: #fdfdfc`、`--ink: #252525`、`--secondary: #666666`、`--muted: #888888`、`--light: #999999`、`--line: #e8e8e6`、`--accent: #345d52`。
     - 纯系统字体栈（**严禁 `@import` 任何外部网络字体**）：
       - 衬线栈 `--font-serif: "Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", Georgia, serif`
       - 无衬线栈 `--font-sans: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, sans-serif`
     - 版心与字号校准：桌面端主容器 `width: min(760px, calc(100% - 48px))`，移动端 `calc(100% - 36px)`；**修正概念缩略稿中 8～10px 的过小字号**：导航 `14px`、列表摘要 `14px`、元信息与页脚 `12～13px`、文章正文 `17px`（移动端 `16px`，行高 `1.95`）、首页主标题桌面 `38px` / 移动 `30px`。
     - 定义 Markdown 正文排版（`.prose`）：标题层级、引用块、细线表格、代码块、图片圆角与图注、以及 Obsidian Callouts（`.callout-note` / `.callout-warning` / `.callout-important`）的克制极简样式（暖灰底 + 左侧 `2px` `#345d52` 或暗赭石细线，不花哨）。
  2. 实现 `BaseLayout.astro`：
     - 接收页面 `title`、`description`、`ogType` 等属性，输出规范的 SEO Meta 与微信分享友好 Open Graph 标签。
     - 顶部导航栏：左侧品牌名 + 副标（读取 `site.ts`，点击回 `/`），右侧 `文章 (/notes)` · `工具 (/tools)` · `关于 (/about)`，支持当前路由高亮态（`--accent` 或 `--ink`）。
     - 页脚：读取 `site.ts` 展示版权年份、品牌名与**完整标准法律免责声明**。
     - 统计挂载点：仅当 `site.ts` 中显式启用自定义统计时输出非阻塞 `defer` 脚本。
  3. 实现延续同款极简气质的 `src/pages/404.astro`（温和提示链接可能已变更，引导返回首页或工具库）。
- **验收标准**：
  - `npm run check && npm run build` 通过；检查生成的 CSS 无任何外部 URL 引用，移动端（`375px` 宽）无横向滚动条，键盘 Tab 焦点环清晰可见。

---

### T03：内容集合 Schema 与 Obsidian 语法解析管线
- **前置依赖**：`T01`（可与 `T02` 并行）
- **涉及文件（Owned Files）**：
  - `src/content.config.ts`
  - `src/lib/remark-obsidian.ts`
  - `src/lib/content-utils.ts`
  - `astro.config.mjs`（挂载 Markdown 插件配置）
- **实现规格**：
  1. 在 `src/content.config.ts` 定义两个强类型集合（基于 Astro 5 `glob` loader 扫描 `content/tools` 与 `content/notes`）：
     - **`tools` 集合 Schema**：
       - `title` (`string`)：工具名称
       - `order` (`number`, 默认 `99`)：排序权重（用于编号 `01, 02...`）
       - `summary` (`string`)：列表一句话功能说明
       - `category` (`enum`: `'境内资本市场' | '境外资本市场' | '投资并购' | '常法与公司治理' | '通用工具'`)
       - `formatLabel` (`string`)：产物形态展示文案（如 `'可视化网页'`、`'网页 + 文件包'`、`'可下载文件包'`）
       - `ruleBaseline` (`string`)：**规则基准日期 / 法规版本标注**（如 `'规则基准 2026.11'`）
       - `updatedAt` (`coerce.date`)：最近更新日期
       - `featured` (`boolean`, 默认 `false`)：是否展示在首页精选区
       - `webUrl` (`string`, 可选)：在线可视化网页地址（如 `'/sops/share-reduction.html'` 或外部链接）
       - `downloadUrl` (`string`, 可选)：文件包直接下载路径（如 `'/downloads/agm-witness-sop.zip'` 或外部直链）
       - `repoUrl` (`string`, 可选)：GitHub 仓库主页链接
       - `draft` (`boolean`, 默认 `false`)：草稿隐藏开关
     - **`notes` 集合 Schema**：
       - `title` (`string`)
       - `date` (`coerce.date`)：发布日期
       - `updatedAt` (`coerce.date`, 可选)：最后修订日期
       - `category` (`enum`: `'实务笔记' | 'SOP 与工具志' | '随笔感悟'`)
       - `summary` (`string`, 可选)：摘要（用于 SEO 描述，列表默认不强制刷屏展示）
       - `tags` (`array of string`, 默认 `[]`)
       - `toc` (`boolean`, 默认 `true`)：长文是否显示章节目录
       - `draft` (`boolean`, 默认 `false`)：草稿隐藏开关
  2. 编写 `src/lib/remark-obsidian.ts` 构建期插件：
     - **Obsidian 双链贴图解析**：匹配 `![[filename.ext]]`、`![[filename.ext|图注说明]]`、`![[filename.ext|600]]`，自动定位 `../assets/filename.ext`（或同目录文件），转换为标准 Markdown `image` AST 节点供 Astro 静态打包，若附带图注则包裹语义化 `<figure> + <figcaption>`。
     - **Obsidian Callouts 解析**：匹配以 `> [!TYPE] 可选标题` 开头的 blockquote（支持 `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`），转换为带 `.callout .callout-{type}` 类名的语义容器。
     - **Mermaid 代码块处理**：将 `` ```mermaid `` 代码块标记为 `<pre class="mermaid">`，供阅读页按需渲染（或在页面检测到 `.mermaid` 时加载本地化 `public/vendor/mermaid.min.js`，若首期追求极致轻量也可同时支持 SVG 流程图图片推荐说明）。
  3. 编写 `src/lib/content-utils.ts`：
     - 统一封装 `getPublishedTools()` 与 `getPublishedNotes()`，**生产构建强制过滤 `draft === true` 的条目**。
     - 实现中文友好的 `getReadingTimeMinutes(markdownBody)`（按约 `400 字/分钟` 估算，最低显示 `1 分钟`）。
     - 格式化日期辅助函数（输出如 `2026.11.26` 或 `2026.11`）。
- **验收标准**：
  - 单元测试或通过示例 Markdown 构建验证：`![[test.gif|演示说明]]` 与 `> [!WARNING] 减持预披露提示` 能正确渲染为 HTML，且标记 `draft: true` 的文档不会出现在集合查询结果中。

---

### T04：独立单页 HTML 工具、下载包与 Obsidian 示例内容种子
- **前置依赖**：`T03`
- **涉及文件（Owned Files）**：
  - `public/sops/share-reduction.html`
  - `public/sops/agm-witness.html`
  - `public/sops/h-share-bringdown.html`
  - `public/downloads/agm-witness-checklist-sample.zip`（内含干净脱敏的示例 Markdown/CSV 清单说明文件）
  - `content/assets/sop-flow-demo.svg`（高清架构/流程示意图，供测试点击放大灯箱）
  - `content/assets/tool-interaction-demo.gif`（轻量几 KB 级极简演示动图，供测试 Obsidian `![[...gif]]` 动图语法）
  - `content/tools/01-share-reduction.md`, `content/tools/02-agm-witness.md`, `content/tools/03-h-share-bringdown.md`
  - `content/notes/2026-11-26-standardization-and-judgment.md`, `content/notes/2026-11-12-agm-witness-web-sop.md`, `content/notes/2026-10-28-value-of-flowchart.md`, `content/notes/draft-example.md`（`draft: true` 测试样本）
- **实现规格**：
  1. 在 `public/sops/` 下制作 **3 个真实可用、零外部依赖、自包含的单页 HTML 法律可视化示例工具**（每个 `< 25KB`，采用干净克制的纸感排版，顶部含返回总站 `← 返回章法工具库` 链接及免责提示）：
     - `share-reduction.html`：《A 股上市公司股份减持合规速查与路径指引》（支持按股东身份/股份来源交互筛选预披露、比例限制与窗口期要点）。
     - `agm-witness.html`：《A 股上市公司股东大会律师见证全流程 SOP》（会前通知核查 → 现场登记 → 表决计票 → 法律意见书出具可勾选核查清单）。
     - `h-share-bringdown.html`：《H 股上市项目加期核查（Bring-down DD）时间轴与清单》。
  2. 生成一个轻量的示例文件包 `public/downloads/agm-witness-checklist-sample.zip`（几 KB，内含脱敏核查清单模板文本），打通「网页 + 文件包」双形态真实下载体验。
  3. 编写 3 个对应的 `content/tools/*.md` 详情文档与 3 篇公开的 `content/notes/*.md` 示例文章（覆盖 `![[tool-interaction-demo.gif|工具交互演示动图]]`、`![[sop-flow-demo.svg|点击可放大查看完整流程]]`、Obsidian `> [!NOTE]` / `> [!WARNING]` 提示框、Markdown 规则对比表格），外加 1 篇 `draft: true` 的草稿用于自动化隔离验证。
  4. **合规自检**：全部示例内容严格基于公开监管规则抽象，不含任何真实公司/客户名称或虚构招揽表述。
- **验收标准**：
  - `npm run check` 100% 通过 Schema 校验；单独打开 `public/sops/*.html` 无任何外部网络请求、交互正常。

---

### T05：工具与 SOP 库模块（分类筛选 + 双入口列表 + 详情页）
- **前置依赖**：`T02, T03, T04`（可与 `T06` 并行）
- **涉及文件（Owned Files）**：
  - `src/components/ToolRow.astro`
  - `src/components/CategoryFilter.astro`
  - `src/pages/tools/index.astro`
  - `src/pages/tools/[slug].astro`
- **实现规格**：
  1. 实现 `ToolRow.astro`（供首页与 `/tools` 列表复用），严格落实 **PRD 已确认的「双入口兼顾」交互**：
     - 左侧：两位编号（`01`, `02`...，Georgia 衬线浅灰数字）。
     - 中部：**工具标题链接指向详情说明页 `/tools/[slug]`** + 一句话说明 + 元信息行（分类 · 产物形态 · `ruleBaseline` 规则基准日期）。
     - 右侧快捷直达区：根据该工具配置的 `webUrl` / `downloadUrl`，以克制的小号纯文字链接直接呈现 `打开网页 ↗`（新标签打开单页 HTML 或外部页）与/或 `下载 ↓`（直接触发文件包下载），熟客同行无需进详情页即可在列表一键秒开！
  2. 实现 `CategoryFilter.astro`：纯文字水平标签行（`全部` · `境内资本市场` · `境外资本市场` · `投资并购` · `常法与公司治理` · `通用工具`），使用 `< 1KB` 原生 `data-category` 客户端即时显隐切换（同步支持 URL Hash 或查询参数定位），无卡顿、无重绘闪烁。
  3. 实现 `/tools/index.astro`：页面标题与简短引言 + 分类筛选条 + 工具细线列表。
  4. 实现 `/tools/[slug].astro` 工具详情与分发页：
     - 面包屑返回链接 `← 全部工具`。
     - 宋体标题 + 醒目元信息条（**规则基准日期**、产物形态、最近更新日期）。
     - **核心动作栏**：清晰排列 `打开可视化网页 ↗`、`下载配套文件包 ↓`、`GitHub 项目页 ↗`（仅渲染该工具已配置的动作）。
     - Markdown 正文区（展示适用场景、界面截图/GIF 动图演示、核查说明；复用大图点击放大能力）。
     - 底部固定单品法律免责提示框。
- **验收标准**：
  - `/tools` 分类筛选即时生效；列表页点击标题进 `/tools/:slug`，点击右侧 `打开网页 ↗` 直接打开 `/sops/xxx.html`，点击 `下载 ↓` 直接下载 `.zip` 文件包。

---

### T06：文章专栏模块（分类筛选 + 阅读页 + TOC + 图片灯箱）
- **前置依赖**：`T02, T03, T04`（可与 `T05` 并行）
- **涉及文件（Owned Files）**：
  - `src/components/NoteRow.astro`
  - `src/components/ImageLightbox.astro`
  - `src/pages/notes/index.astro`
  - `src/pages/notes/[slug].astro`
- **实现规格**：
  1. 实现 `NoteRow.astro`（供首页与 `/notes` 复用）：左侧等宽/衬线发布日期（`2026.11.26`），右侧文章标题链接 + 下方浅灰元信息（`分类 · 预计 X 分钟阅读`），不设封面缩略图。
  2. 实现 `ImageLightbox.astro`：
     - 基于原生 `<dialog>` 实现极简白底/暗底点击放大灯箱，无任何第三方重型弹窗库。
     - 自动为文章/工具详情正文 `.prose img`（可排除超小图标，对静态图与流程图生效）绑定点击放大手势（`cursor: zoom-in`），支持点击遮罩或按 `Esc` 关闭，方便同行在手机/电脑上看清复杂交易架构图。
  3. 实现 `/notes/index.astro`：专栏标题 + 纯文字分类切换（`全部` · `实务笔记` · `SOP 与工具志` · `随笔感悟`，可直接复用 `CategoryFilter` 或同款极简过滤条）+ 时间倒序文章列表。
  4. 实现 `/notes/[slug].astro` 文章阅读页：
     - 顶部返回 `← 全部文章`、宋体文章大标题、发布日期 / 最后修订日期、分类与阅读时长。
     - 可选简洁可折叠/内嵌章节目录（TOC，当文章二级/三级标题 `>= 2` 个且 `toc !== false` 时渲染，纯锚点跳转）。
     - `.prose` 正文内容渲染（完美展现文字、表格、Obsidian Callouts、GIF 动图与点击放大静态图）。
     - 文末附上一篇 / 下一篇纯文字导航链接。
- **验收标准**：
  - `/notes` 与 `/notes/:slug` 构建与跳转正常；`draft-example.md` 未生成页面且未出现在列表；静态图点击可放大预览、Esc 关闭；GIF 动图流畅自动播放。

---

### T07：首页聚合门户、极简版关于页与 RSS 订阅源
- **前置依赖**：`T05, T06`
- **涉及文件（Owned Files）**：
  - `src/pages/index.astro`
  - `src/pages/about.astro`
  - `src/pages/rss.xml.ts`
- **实现规格**：
  1. 实现 `src/pages/index.astro`，1:1 还原 `ui-concepts/06-minimal-blog.html` 的顺序叙事神韵与留白节奏：
     - **个人介绍区（Intro）**：顶部深灰绿圆点状态提示语 + 宋体大标题（`让复杂法律工作，有章可循。`）+ 简短自我介绍（全部从 `site.ts` 读取）+ 两个细下划线引导链接（`看看这些工具 →` 指向 `/tools`，`从文章开始读` 指向 `/notes`）。
     - **精选工具区（Tools & SOP）**：展示 `featured: true`（或前 3～6 款）工具，直接复用 `ToolRow.astro`（保留编号、详情跳转与右侧快捷打开/下载入口），右上角或底部附 `查看全部工具 →`。
     - **最近写下（Notes）**：展示最新 3～5 篇已发布文章，直接复用 `NoteRow.astro`，附 `阅读全部文章 →`。
     - **底部双栏关于与联系区（About & Contact）**：左栏简述站点定位（个人工作档案、脱敏抽象），右栏根据 `site.ts` 开关动态渲染 `邮件交流` / `GitHub` / `RSS 订阅`（若 `wechat.enabled === true` 则额外渲染微信二维码触发链接）及简短免责提示。
  2. 实现 `src/pages/about.astro`（严格执行 **PRD 已确认的「极简建站说明版」**）：
     - 以博客散文式短文呈现：做法律 SOP 可视化与写作的初衷、工具与文章的使用说明与边界提示；**不铺陈个人履历、不出现真实姓名与律所**（但当 `site.ts` 中 `realIdentity.enabled` 被站长设为 `true` 时，自动优雅展示实名与执业机构区块！）。
     - 联系区域：提供邮箱地址与 **「一键复制邮箱」轻量按钮**（点击后文字短暂变为 `已复制 ✓`，无需跳转系统邮件客户端），以及根据 `site.ts` 开启的 GitHub / RSS / 可选微信二维码展示。
  3. 实现 `src/pages/rss.xml.ts`：使用 `@astrojs/rss` 输出全部非草稿公开文章的标准 RSS XML（当 `site.ts` 配置了正式域名后自动生成规范绝对链接，未配置前提供安全默认域名占位）。
- **验收标准**：
  - 全站四大一级路由（`/`、`/tools`、`/notes`、`/about`）及 `/rss.xml` 全部打通，所有身份文案与联系开关修改 `src/config/site.ts` 一处即全站生效。

---

### T08：自动化构建质量门禁（性能/零外链/死链/草稿隔离）与全站审计
- **前置依赖**：`T07`
- **涉及文件（Owned Files）**：
  - `scripts/verify-build.mjs`
  - `package.json`（新增 `"verify": "astro check && astro build && node scripts/verify-build.mjs"`）
- **实现规格**：
  编写零外部依赖的 Node 自动化校验脚本 `scripts/verify-build.mjs`，针对 `dist/` 构建产物执行 5 项硬指标断言（任一失败则退出码非 0）：
  1. **首屏轻量化预算断言**：计算首页 `dist/index.html` 及其引用的全部同步 CSS/JS 总字节数，断言严格 `< 50KB`（51,200 Bytes），并打印实际 KB 数值。
  2. **零境外阻塞外链断言**：扫描 `dist/` 下所有 `.html` 与 `.css`，确保不存在 `fonts.googleapis.com`、`fonts.gstatic.com`、`unpkg.com`、`cdn.jsdelivr.net`、`cdnjs.cloudflare.com` 等外部公共资源引用。
  3. **物理隔离断言**：确认 `dist/index.html`、`dist/tools/index.html`、`dist/notes/index.html` 未内联或预加载 `sops/` 与 `downloads/` 下的内容；同时确认 `dist/sops/*.html` 与 `dist/downloads/*` 原样存在。
  4. **全站内部链接完整性断言（Dead-Link Check）**：解析 `dist/**/*.html` 中所有站内相对链接（`href="/..."`、`src="/..."`），断言目标文件在 `dist/` 中 100% 真实存在，零 404 死链。
  5. **隐私与草稿隔离断言**：断言 `draft: true` 的测试草稿未生成在 `dist/notes/`、`dist/tools/` 及 `dist/rss.xml` 中。
- **验收标准**：
  - 运行 `npm run verify` 一次性全绿通过，输出清晰的体检报告。

---

### T09：《3 分钟日常维护指南》与双平台部署/迁移收尾
- **前置依赖**：`T08`
- **涉及文件（Owned Files）**：
  - `MAINTENANCE.md`
  - `DEVELOPMENT.md`（更新全表为 100% 已完成）
- **实现规格**：
  为忙碌的律师站长编写一份通俗直白、零废话的 [MAINTENANCE.md](./MAINTENANCE.md)《3 分钟日常维护与发布指南》，涵盖 5 个高频操作：
  1. **日常用 Obsidian 写随笔与贴动图**：如何用 Obsidian 直接打开 `content/` 文件夹、文档头部 4 行属性模板、如何直接粘贴图片或 GIF 动图（`![[xxx.gif]]`）、如何用 `draft: true` 暂存未写完的草稿。
  2. **3 步上架一个新法律工具**：如何把单页 `.html` 拖进 `public/sops/`、把文件包拖进 `public/downloads/`、复制一份 `content/tools/` 模板填好标题与规则基准日期。
  3. **1 分钟修改个人品牌信息或开启微信/实名**：打开 `src/config/site.ts` 改哪几行字。
  4. **阶段一上线指引（Cloudflare Pages + 绑定个人域名 + 查看免费访问统计）**：构建命令 `npm run build`、输出目录 `dist`、自定义域名 DNS CNAME 绑定与 Web Analytics 查看步骤。
  5. **阶段二平滑迁移至国内腾讯云指引**：备案完成后如何将同一份 `dist/` 托管至「腾讯云 COS 静态网站 + CDN」或「腾讯云轻量应用服务器 Nginx」的操作步骤（零代码改动）。
- **验收标准**：
  - `npm run verify` 通过，`git status` 干净，全套交付物闭环就绪。
