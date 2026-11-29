# AGENTS.md — AI Agent 开发宪章与持续协作规范

欢迎进入「律师个人品牌总站与法律工具门户」工作区。无论你是主控 Agent 还是并行子 Agent，在修改任何文件之前，**必须先阅读本文件**并严格遵守以下原则。

---

## 一、权威上下文索引（Single Source of Truth）

1. **产品需求基线**：[requirements.md](./requirements.md)（PRD v1.0 正式定稿版 —— 功能边界、合规要求与用户决策的最高依据）
2. **架构与任务看板**：[DEVELOPMENT.md](./DEVELOPMENT.md)（技术选型、目录结构、任务拆解 `T01`～`T09`、依赖关系与验收标准）
3. **唯一视觉基准**：[ui-concepts/06-minimal-blog.html](./ui-concepts/06-minimal-blog.html)（已锁定的「极简博客风 · 白纸黑字」视觉参考；`ui-concepts/` 下其余 01～05 号概念稿已废弃，请勿参考或误删归档）

---

## 二、六条不可逾越的开发红线（Hard Guardrails）

### 1. 100% 纯静态与跨平台零锁定红线（Portability First）
- 构建输出**必须**是 100% 自包含的标准纯静态目录 `dist/`（HTML / CSS / 静态资源）。
- **严禁**引入任何服务端运行时（SSR）、数据库、API 路由，或绑定特定云厂商能力（如 Cloudflare Workers / KV / D1、Vercel Serverless Functions）。
- 每一行代码都必须保证：同一份 `dist/` 产物既能部署在 Cloudflare Pages，也能零改动直接放入国内腾讯云 COS+CDN 或标准 Nginx 静态目录运行。

### 2. 极速访问与主站物理隔离红线（< 50KB & Zero External Blocking）
- **首屏体积硬预算**：首页及核心列表页的 HTML + 同步 CSS + 同步 JS 总体积必须严格 **`< 50KB`**。
- **零境外受限资源**：**严禁**在 HTML 或 CSS 中引用 `fonts.googleapis.com`、`unpkg.com`、`cdn.jsdelivr.net` 等任何外部公共 CDN 或远程字体（国内及国企内网极易超时卡死）。全站仅使用系统原生宋体与黑体字体栈。
- **工具物理隔离**：所有独立单页 HTML 可视化工具一律存放在 `public/sops/`，可下载文件包一律存放在 `public/downloads/`。严禁将工具产物打包进主站公共 Bundle 或在列表页做预加载（Preload/Prefetch 大文件）。

### 3. 极简博客风审美克制红线（Minimalist Editorial Restraint）
- 严格遵循 `ui-concepts/06-minimal-blog.html` 的气质：**暖白背景 `#FDFDFC`、近黑正文 `#252525`、深灰绿克制点缀 `#345D52`、窄栏 `760px` 居中、充足留白、宋体标题 + 黑体元信息、细分隔线纯文字列表**。
- **严禁自作主张“美化”**：禁止添加卡片墙、大圆角阴影、毛玻璃（Glassmorphism）、渐变背景、装饰性小图标、封面缩略图墙或滚动视差动画。
- **可读性校准**：保留概念稿版式比例的同时，真实屏幕正文须保持 `16～18px`（行高 `1.9～2.05`），辅助说明与元信息保持 `12～15px`，不得照搬缩略概念稿中的 `8～10px` 极小像素值。

### 4. 隐私安全与全局单点配置红线（Privacy & Single-Source Config）
- **禁止硬编码个人信息**：严禁在任何页面模板、组件或 Git 提交信息中硬编码真实人名、所在律所名称或私人微信号。
- 全站所有个人品牌标识（默认占位「章法」）、Slogan、实名开关（默认关）、联系邮箱、GitHub、微信二维码开关（默认关）、统计开关与免责文案，**必须统一从 `src/config/site.ts` 单点读取**。
- **草稿隐私隔离**：Frontmatter 中标记 `draft: true` 的未定稿文章/工具及其独有未引用配图，在生产构建时必须彻底过滤，严禁输出到 `dist/` 或 `rss.xml`。

### 5. 律师执业合规红线（Legal Profession Compliance）
- 全站页脚及每个工具详情页（`/tools/[slug]`）必须固定渲染标准法律免责声明（声明仅供同行交流参考，不构成正式法律意见或委托关系）。
- 所有工具条目与详情页必须展示 **「规则基准日期 / 更新日期」**，提示资本市场与商事法规的时效性。
- 所有示例工具、核查清单与示例文章必须基于公开法律法规抽象，严禁捏造或写入具体客户隐私及违反《律师执业行为规范》的绝对化宣传语。

### 6. Obsidian 一等公民兼容红线（Obsidian-Native Workflow）
- 站长日常使用 **Obsidian** 写作。`content/` 目录必须始终支持直接作为 Obsidian Vault 打开编辑。
- 构建管线必须原生兼容：**YAML Frontmatter 文档属性**、**本地图片与 GIF/WebP 动图**、**Obsidian 双链图片语法 `![[example.gif]]` / `![[diagram.png|图注]]`** 以及 **Obsidian Callouts 语法（`> [!NOTE]`、`> [!WARNING]` 等）**。严禁要求站长配置外部图床。

---

## 三、AI Agent 持续接力开发协议（Execution Protocol）

为保障多轮对话或多 Agent 协同持续推进时不返工、不冲突，请严格按以下闭环作业：

1. **开工前对齐进度**：
   - 运行 `git status` 与 `git log -n 5 --oneline` 确认工作区干净。
   - 阅读 [DEVELOPMENT.md 第三节「任务执行进度总表」](./DEVELOPMENT.md)，按依赖拓扑顺序认领**前置依赖（`Depends On`）已全部 `[x]` 完成**的下一个任务。
2. **遵守文件边界（Owned Files）**：
   - 严格在所认领任务声明的 `Owned Files` 范围内新建或修改文件。
   - 若处于并行开发阶段（如 `T02` 与 `T03` 并行，或 `T05` 与 `T06` 并行），严禁跨界修改并行伙伴负责的文件，避免合并冲突。
3. **验证驱动完成（Verify Before Marking Done）**：
   - 完成编码后，必须运行当前阶段的校验命令（`T01`～`T07` 运行 `npm run check && npm run build`；`T08` 及以后运行 `npm run verify`）。
   - 若构建、类型检查或门禁断言报错，必须当场修复至零错误，严禁带病流转给下一任务。
   - 除非用户明确要求打开浏览器调试，不要在后台遗留未关闭的 `astro dev` 常驻进程。
4. **状态回写与原子化 Git 提交**：
   - 校验通过后，更新 [DEVELOPMENT.md](./DEVELOPMENT.md) 中对应任务行的状态为 `[x]`。
   - 执行原子化 Git 提交，Commit Message 采用清晰前缀，例如：
     - `feat(T01): scaffold astro static project and single-source site config`
     - `feat(T03): add content schemas and obsidian markdown remark plugin`
     - `test(T08): add automated build verification for size, offline fonts, and dead links`
   - 提交后确认 `git status` 干净，以便后续 Agent 或新工作树（Worktree）随时无缝接手。
