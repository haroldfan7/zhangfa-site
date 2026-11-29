# AGENTS.md — AI Agent 开发宪章与全自动交付规范

欢迎进入「律师个人品牌总站与法律工具门户」工作区。无论你是主控 Agent 还是并行子 Agent，在修改任何文件之前，**必须先阅读本文件**并严格遵守以下红线与自动化交付协议。

---

## 一、权威上下文索引（Single Source of Truth）

1. **产品需求基线**：[requirements.md](./requirements.md)（PRD v1.0 正式定稿版 —— 功能边界、合规要求与用户决策的最高依据）
2. **架构与任务看板**：[DEVELOPMENT.md](./DEVELOPMENT.md)（技术选型、目录结构、任务拆解 `T01`～`T09`、客观验收脚本与依赖拓扑）
3. **唯一视觉基准**：[ui-concepts/06-minimal-blog.html](./ui-concepts/06-minimal-blog.html)（已锁定的「极简博客风 · 白纸黑字」视觉参考；`ui-concepts/` 下其余 01～05 号概念稿已废弃，请勿参考或误删归档）

---

## 二、六条不可逾越的开发红线（Hard Guardrails）

### 1. 100% 纯静态与跨平台零锁定红线（Portability First）
- 构建输出**必须**是 100% 自包含的标准纯静态目录 `dist/`（HTML / CSS / 静态资源）。
- **严禁**引入任何服务端运行时（SSR）、数据库、API 路由，或绑定特定云厂商能力（如 Cloudflare Workers / KV / D1、Vercel Serverless Functions）。
- 同一份 `dist/` 产物必须既能自动部署在 Cloudflare Pages，也能零改动直接放入国内腾讯云 COS+CDN 或标准 Nginx 静态目录运行。

### 2. 极速访问与主站物理隔离红线（< 50KB & Zero External Blocking）
- **首屏体积硬预算**：首页及核心列表页的 HTML + 同步 CSS + 同步 JS 总体积必须严格 **`< 50KB`**。
- **零境外受限资源**：**严禁**在 HTML 或 CSS 中引用 `fonts.googleapis.com`、`unpkg.com`、`cdn.jsdelivr.net` 等任何外部公共 CDN 或远程字体。全站仅使用系统原生宋体与黑体字体栈。
- **工具物理隔离**：所有独立单页 HTML 可视化工具一律存放在 `public/sops/`，可下载文件包一律存放在 `public/downloads/`。严禁将工具产物打包进主站公共 Bundle 或在列表页预加载。

### 3. 极简博客风审美克制红线（Minimalist Editorial Restraint）
- 严格遵循 `ui-concepts/06-minimal-blog.html` 的气质：**暖白背景 `#FDFDFC`、近黑正文 `#252525`、深灰绿克制点缀 `#345D52`、窄栏 `760px` 居中、充足留白、宋体标题 + 黑体元信息、细分隔线纯文字列表**。
- **严禁自作主张“美化”**：禁止添加卡片墙、大圆角阴影、毛玻璃、渐变背景、装饰性小图标、封面缩略图墙或滚动视差动画。
- **可读性校准**：保留概念稿版式比例的同时，真实屏幕正文须保持 `16～18px`（行高 `1.9～2.05`），辅助说明与元信息保持 `12～15px`，不得照搬缩略概念稿中的 `8～10px` 极小像素值。

### 4. 隐私安全与全局单点配置红线（Privacy & Single-Source Config）
- **禁止硬编码个人信息**：严禁在任何页面模板、组件、文档或 Git 提交信息中硬编码真实人名、所在律所名称或私人微信号。
- 全站所有个人品牌标识（默认占位「章法」）、Slogan、实名开关（默认关）、联系邮箱、GitHub、微信二维码开关（默认关）、统计开关与免责文案，**必须统一从 `src/config/site.ts` 单点读取**。
- **草稿隐私隔离**：Frontmatter 中标记 `draft: true` 的未定稿文章/工具及其独有未引用配图，在生产构建时必须彻底过滤，严禁输出到 `dist/` 或 `rss.xml`。

### 5. 律师执业合规红线（Legal Profession Compliance）
- 全站页脚及每个工具详情页（`/tools/[slug]`）必须固定渲染标准法律免责声明。
- 所有工具条目与详情页必须展示 **「规则基准日期 / 更新日期」**。
- 所有示例工具、核查清单与示例文章必须基于公开法律法规抽象，严禁写入具体客户隐私或违反《律师执业行为规范》的绝对化用语。

### 6. Obsidian 一等公民兼容红线（Obsidian-Native Workflow）
- `content/` 目录必须始终支持直接作为 **Obsidian Vault** 打开编辑。
- 构建管线必须原生兼容：**YAML Frontmatter**、**本地图片与 GIF/WebP 动图**、**Obsidian 双链图片语法 `![[example.gif]]` / `![[diagram.png|图注]]`** 以及 **Obsidian Callouts 语法（`> [!NOTE]`、`> [!WARNING]` 等）**。严禁要求站长配置外部图床。

---

## 三、反内耗与 Token 效率铁律（Zero Adversarial Review & Token Discipline）

为杜绝无意义的 Token 浪费与流程空转，所有 Agent 必须严格执行以下效率准则：

1. **客观机器核验为唯一合并准绳（Objective Gates Only）**：
   - 任务是否合格，**100% 以客观、确定性的自动化核验结果为准**（本地 `npm run verify` 退出码 `0` + 远端 GitHub Actions CI 全绿）。
   - **只要客观验收标准全部通过，立即放行进入合并与部署流程**，无需任何额外主观审批。
2. **严禁 AI 之间对抗式审查（No Adversarial AI Code Review）**：
   - **严禁**派生独立的“Code Reviewer / 审查 Agent / 挑刺子 Agent”对已通过客观核验的代码进行主观代码风格挑剔、吹毛求疵的审美争论或打回重写。
   - **严禁**主 Agent 与子 Agent 之间陷入“提主观修改意见 $\rightarrow$ 返工辩解 $\rightarrow$ 再审查”的多轮拉锯（Ping-Pong Review Loops）。
   - **严禁**在未产生新代码修改的情况下重复运行已通过的构建、类型检查或测试命令。
3. **缺陷沉淀为确定性脚本**：
   - 如确需防范某类真实错误（如死链、体积超标、外链字体泄露），一律将其写进 `scripts/verify-build.mjs` 作为客观机器断言，绝不引入主观审查环节。

---

## 四、全自动 GitOps 持续交付闭环（End-to-End Automated Pipeline）

每个任务遵循 **「客观核验通过 $\rightarrow$ 自动 Commit $\rightarrow$ 自动 Push $\rightarrow$ 自动开 PR $\rightarrow$ CI 绿灯自动 Merge $\rightarrow$ 自动 Deploy」** 的无人值守全流程：

```mermaid
flowchart LR
    Branch["1. 切出任务分支<br/>feat/T0x-..."] --> Code["2. 编码实现<br/>并勾选 DEVELOPMENT.md"]
    Code --> Verify["3. 本地客观核验<br/>npm run verify (Exit 0)"]
    Verify --> PushPR["4. 自动 Commit & Push<br/>gh pr create 自动开 PR"]
    PushPR --> CI["5. GitHub Actions CI<br/>客观门禁全绿"]
    CI --> Merge["6. 自动 Squash Merge<br/>并自动清理分支"]
    Merge --> Deploy["7. 自动触发 Deploy<br/>Cloudflare Pages / 静态发布"]
```

### 标准自动化执行步骤

1. **远端仓库与部署环境基线（已就绪）**：
   - 远端 GitHub 公开仓库（`origin`：`zhangfa-site`，Public）已创建并绑定，已开启仓库级 `Allow auto-merge`、`Automatically delete head branches`、**GitHub Pages（GitHub Actions 免密部署源）** 以及 `main` 分支保护规则（仅要求客观 CI 检查 `verify` 通过，零人工审批）。
   - **本地装包镜像加速**：本机执行 `npm install` 时统一附加 `--registry=https://registry.npmmirror.com` 避免官方源超时（同时确保 `ci.yml` 的必检 Job `name` 严格命名为 `verify` 以匹配分支保护规则）。
2. **认领任务与分支隔离**：
   - 在最新 `main` 上按 [DEVELOPMENT.md](./DEVELOPMENT.md) 依赖拓扑认领前置依赖已全部 `[x]` 的下一个任务，切出分支（如 `git checkout -b feat/T01-scaffold`）。
   - 严格在该任务声明的 `Owned Files` 范围内编码，并在同一分支内将 `DEVELOPMENT.md` 对应任务状态更新为 `[x]`（避免合并后再产生多余的文档更新提交）。
3. **单次客观核验（Verify Once）**：
   - 运行 `npm run verify`（串联 `astro check` + `astro build` + `node scripts/verify-build.mjs` 客观指标断言）。
   - 若失败则直接定位修复直至退出码为 `0`；一旦通过，**立即进入自动提交流程，不做任何主观复审**。
4. **自动 Commit、Push 与创建 PR**：
   - 自动提交：`git add -A && git commit -m "feat(T0x): <concise summary>"`
   - 自动推送：`git push -u origin HEAD`
   - 自动创建 PR：`gh pr create --base main --fill`（在 T3 Code 环境中同步调用 `link_pull_request` 关联 PR）。
5. **CI 绿灯后服务端自动 Merge 与自动 Deploy（GitHub Pages）**：
   - 创建 PR 后立即执行：`gh pr merge --auto --squash --delete-branch`。
   - GitHub Actions 自动运行 `verify` 门禁，变绿瞬间由 GitHub 服务端自动 Squash Merge 入 `main` 并清理分支（如需等待合并完成以推进下一依赖任务，使用环境原生 `watch_pull_request`，**严禁使用 `sleep` 循环或 `gh pr checks --watch` 阻塞轮询**）。
   - `main` 合入后，`.github/workflows/ci.yml` 中的 `deploy` 任务自动将纯静态 `dist/` 免密发布至 **GitHub Pages**（开发验收完后可随时零代码改动接入 Cloudflare Pages 与腾讯云）。本地执行 `git checkout main && git pull --ff-only` 后无缝推进下一任务。
