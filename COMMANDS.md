# 本地常用命令速查（COMMANDS.md）

> **用途说明**：本文件集中存放「章法」工作站日常维护、同步外部工具、本地预览、体检与一键发布所需的本地终端命令。使用时在终端进入本工作区根目录，按场景直接复制执行即可。

```bash
# 每次打开新终端，先进入工作区根目录
cd "/Users/harold/Documents/法律项目工作区/律师工作站"
```

---

## 一、同步独立工具模块并发布上线（最高频）

**适用场景**：当旁侧项目（`../减持自动化项目/减持合规可视化系统`）完成规则更新或功能迭代并测试通过后，把新版网页端和离线压缩包同步回「章法」主站并部署上线。

### 标准一键同步 + 体检 + 推送

```bash
npm run sync:tools && npm run verify
git add -A && git commit -m "chore(tools): sync share-reduction tool" && git push
```

- **命令拆解说明**：
  1. `npm run sync:tools`：调用 [`scripts/sync-tools.mjs`](scripts/sync-tools.mjs)，自动完成三件事（**不会修改上游原仓库**）：
     - 复制网页运行文件至 `public/sops/share-reduction/`（自动剔除 `tests/` 与 `.DS_Store`，并在页面底部自动注入「← 返回章法 · 工具说明」与「免责提示」）；
     - 打包 Windows 11 离线可用压缩包至 `public/downloads/share-reduction-tool.zip`；
     - 自动将 `content/tools/01-share-reduction.md` 的 `updatedAt` 更新为当天日期。
  2. `npm run verify`：依次执行 `astro check`（类型检查）、`astro build`（构建静态目录 `dist/`）与 `node scripts/verify-build.mjs`（校验首屏 `< 50KB`、零外链 CDN、零死链、草稿未泄露、免责声明齐全）。**退出码为 `0` 才算体检通过**。
  3. `git add -A && git commit ... && git push`：提交变更并推送至远端 `main` 分支，GitHub Actions 会自动再次核验并部署上线。

### 常用可选参数

```bash
# 1. 仅同步代码文件，不自动改动 content/tools/01-share-reduction.md 的 updatedAt 日期
npm run sync:tools -- --no-date

# 2. 如果本地工具源文件夹挪动了位置，临时指定源目录路径
npm run sync:tools -- --source "/你的绝对路径/减持合规可视化系统"
```

> **提示**：若本次法规口径有重大版本变化（如基准日期调整），同步完后可顺手检查 `content/tools/01-share-reduction.md` 中的 `ruleBaseline`（规则基准日期）和简介文案后再提交推送。

---

## 二、Obsidian 写完文章 / 修改配置后发布

**适用场景**：在 Obsidian（打开 `content/` 目录）新增或修改了文章、贴了动图，或修改了 `src/config/site.ts` 全局品牌/开关配置。

```bash
npm run verify
git add -A && git commit -m "docs: publish new note" && git push
```

- **注意事项**：
  - 未定稿文章在 YAML Frontmatter 中保留 `draft: true`，构建时会自动屏蔽，不会泄露到 `dist/` 或 `rss.xml`。
  - 每次提交前跑一次 `npm run verify` 可提前拦截 Obsidian 双链图路径拼写错误或死链。

---

## 三、本地预览网站效果

**适用场景**：在推送上线前，自己先在电脑浏览器里打开检查排版、工具页面或链接跳转是否正常。

```bash
# 方式 A：开发模式实时预览（修改 Markdown/代码后浏览器自动刷新）
npm run dev
```

```bash
# 方式 B：模拟线上最终纯静态产物预览（先构建再启动本地静态预览服务）
npm run build && npm run preview
```

- 启动后按终端提示在浏览器打开本地地址（通常为 `http://localhost:4321`）；看完后在终端按 **`Ctrl + C`** 即可停止预览服务。

---

## 四、Git 同步与日常排查命令

### 1. 开始操作前先拉取远端最新代码

如果你刚在网页端或通过 AI 合并过 PR，本地执行一次拉取，避免冲突：

```bash
git checkout main && git pull --ff-only
```

### 2. 查看当前修改状态 / 撤销未提交改动

```bash
# 查看工作区有哪些文件被改动
git status

# 放弃某个文件尚未提交的修改（谨慎：会丢弃该文件本次未保存的改动）
git restore <文件路径>
```

### 3. 安装依赖与高级构建验证

```bash
# 国内网络安装/更新 npm 依赖（统一使用国内镜像源避免超时）
npm install --registry=https://registry.npmmirror.com

# 仅做 TypeScript / Astro 类型检查（不生成 dist/）
npm run check

# 模拟 GitHub Pages 子路径构建与门禁校验（与线上 CI 完全一致）
ASTRO_BASE=/zhangfa-site npm run build && ASTRO_BASE=/zhangfa-site node scripts/verify-build.mjs
```
