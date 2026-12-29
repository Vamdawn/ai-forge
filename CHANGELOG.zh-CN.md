# Releases

[English](CHANGELOG.md) | 简体中文

本文件是全局发布索引：每次资产发版追加一行摘要，变更细节见各资产自己的 `CHANGELOG.md`。资产版本约定见[版本与发布规则](docs/versioning-and-release.md)。

- `dsh-rename-session@0.1.0` (2026-10-13) — 首次发布 `@vamdawn/dsh-rename-session`，支持根据会话上下文生成名称与中英文界面 → [详情](plugins/dsh-rename-session/CHANGELOG.zh-CN.md)
- `dsh-appearance-plus@0.1.0` (2026-10-15) — 首次发布 `@vamdawn/dsh-appearance-plus`，支持自定义界面字体、代码字体与背景图片 → [详情](plugins/dsh-appearance-plus/CHANGELOG.zh-CN.md)
- `dsh-astrolabe@0.1.0` (2026-10-16) — 首次发布 `@vamdawn/dsh-astrolabe`，提供工作区/状态双轴侧栏、搜索、目录选择与会话换位动画 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-astrolabe@0.2.0` (2026-10-16) — 让会话行的每种标记只有一种含义、把正在运行的子代理归入进行中状态，为嵌套的 subagent 行补上委派标签与时间，悬停卡片补充 Workspace 信息，并随包发布简体中文 README 与 CHANGELOG → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-astrolabe@0.3.0` (2026-10-16) — 进行中分区改用宿主那枚静止的加载弧，分区标题不再重复行内那枚会旋转的 loader → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-astrolabe@0.4.0` (2026-10-17) — 每个分区只用一个折叠控件，标签承诺的是这一次按压会展开的行数，外观取自官方浏览器自己的溢出按钮；README 围绕安装与升级路径重写 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)

- `noticeflow@0.1.0` (2026-10-31) — 远程 MCP 通知服务首个实验版本，支持 OAuth、持久化 Topic 路由，以及企业微信和飞书群机器人投递 → [详情](https://github.com/Vamdawn/ai-forge/releases/tag/noticeflow%400.1.0)
- `dsh-sidebar-plus@0.5.0` (2026-11-13) — 由 `@vamdawn/dsh-astrolabe` 更名后的版本，名字直接说明它重构的是会话侧边栏；持久化视图键与插件自有的 locale、slot 命名空间随之迁移 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.6.0` (2026-11-16) — 接入官方 Workspaces 浏览器及其已保存的视图设置，Status 划分为四个分组并以树形结构展示子代理会话 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.7.0` (2026-11-16) — 在分组菜单中新增 Status，统一工具栏并支持最多两个可配置的分组快捷入口 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.8.0` (2026-11-17) — 将 Status 会话行的操作、悬停卡片和长标题滚动对齐 Workspaces → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-appearance-plus@0.1.1` (2026-11-17) — 将英文设置页改名为 Appearance Plus，并在 npm 包中加入简体中文文档 → [详情](plugins/dsh-appearance-plus/CHANGELOG.zh-CN.md)
- `dsh-rename-session@0.1.1` (2026-11-17) — 更新安装与使用指南，并在 npm 包中加入简体中文文档 → [详情](plugins/dsh-rename-session/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.8.1` (2026-11-17) — 验证 Sidebar Plus 的 npm Trusted Publishing 和产物核对流程 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.8.2` (2026-12-14) — 恢复 DeepSeek Harness 桌面端 0.3.0-rc.1 中 Status 会话行「更多」按钮的紧凑样式 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.8.3` (2026-12-16) — 本轮会话结束且结果未读时，即使后台任务仍在运行，也会立即进入「已完成」。悬停卡片单独显示进行中的后台任务数量。 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.8.4` (2026-12-16) — 扩大 Cordis 的 peer 依赖范围，覆盖 DeepSeek Harness 桌面版内置的 `4.2.1` 运行时。 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-sidebar-plus@0.9.0` (2026-12-18) — 四种会话状态均可选择圆点风格（默认）、环形图标风格，或独立配置，支持即时预览并保存。待输入新增橙色实心圆点及带静态外环的橙色圆点。Sidebar Plus 会话行、搜索结果和悬停卡片共用图标配置。 → [详情](plugins/dsh-sidebar-plus/CHANGELOG.zh-CN.md)
- `dsh-appearance-plus@0.2.0` (2026-12-28) — 支持 DSH `^0.4.0-rc.1`，升级后 Host 可加载外观+设置页，并应用已有的字体与背景偏好。 → [详情](plugins/dsh-appearance-plus/CHANGELOG.zh-CN.md)
- `dsh-rename-session@0.2.0` (2026-12-28) — 支持 DSH `^0.4.0-rc.1`，升级后 Host 可加载「根据上下文重命名」，并通过新版会话存储保存生成的标题。 → [详情](plugins/dsh-rename-session/CHANGELOG.zh-CN.md)

## Repository milestones

- 2026-11-17 npm 发布流水线加入可重跑的 SHA-512 验收，通过后自动推送发版注解标签。
- 2026-11-17 将 npm 发布迁到手动触发的 GitHub Actions workflow，通过 OIDC 认证。npm 下载的包与流水线产物核对一致后才推送发版标签。
- 2026-11-16 将可复用的规则模板并入 `prompts/`，统一使用提示词文件头和索引约定。
- 2026-11-13：`plugins/dsh-astrolabe` 更名为 `plugins/dsh-sidebar-plus`，以 `@vamdawn/dsh-sidebar-plus` 发布，让插件名直接说明它重构的是会话侧边栏；更早的发布记录保留 `dsh-astrolabe@X.Y.Z` 的 tag 文本，链接指向更名后的资产 CHANGELOG。
- 2026-10-17: 提交由版本化的 pre-commit 钩子把关（经 `core.hooksPath` 接入）：对暂存区涉及的资产跑 typecheck 与测试，再跑文档校验；`verify-docs.py` 现在还会要求双语对具有相同的标题层级、各分节列表条目数与代码块——比对的是命令，翻译可以改写的注释除外。
- 2026-10-16: 发版规则新增 Publishing 一节：npm 的双因素 web 认证需要交互式终端，因此 `scripts/npm-publish-pty.py` 在伪终端下运行 `npm publish` 并把认证链接写到人能打开的文件里；该节还记录了 registry 的传播延迟、发布产物核对，以及 `0.x` caret 所需的 profile 重装步骤。
- 2026-10-16: 每份 README 与 CHANGELOG 都补齐中文对照，文档体系统一遵循 [documentation-standard.md](docs/documentation-standard.md)；插件 README 精简为用户向内容；`AGENTS.md` 与规则按 DeepSeek Harness 模板改写为英文，`agents/` 层拆解为 `docs/`（规则）与 `scripts/`（校验）；`scripts/verify-docs.py` 做基础校验，`scripts/verify-docs.spec.py` 覆盖这些校验。
- 2026-10-13: 统一 skills、prompts、rules、tools、plugins 五类资产的目录口径，将归属与文档职责集中到 `agents/rules/asset-layout.md`；补齐插件版本约定，资产索引增加用途与直接入口，Harness 说明区分现有目录与按需扩展。
- 2026-10-12: 统一 `prompts/` 的 frontmatter（必填 `title`、`type`、`language`，第三方来源另有 `source`、`author`），并新增 `agents/rules/prompt-assets.md` 固化该约定。现行规则见 [prompt-template-standard.md](docs/prompt-template-standard.md)。
- 2026-10-12: 新增 `rules/deepseek-harness-inspired-agents-md.md`（受 deepseek-ai/deepseek-harness 的 AGENTS.md 启发的项目规则模板），并明确 `rules/` 的判定标准：常驻加载的规则片段或整文件模板；与 `prompts/`（手动触发的一次性提示词）、`skills/`（按需触发或带资源）区分。
- 2026-10-12: 移除 `docs/`（设计与计划文档），并清理 README 与 `agents/` 中的相关引用；版本与发布约定以 `agents/rules/versioning-and-release.md` 为准。
- 2026-10-09: 收敛执行文件归属：将 statusline 归入 `tools/claude-statusline/`，仅维护本仓库的执行文件统一归 `agents/tools/`；设计与计划分别归入 `docs/specs/`、`docs/plans/`，补充产品与文档链接索引。
- 2026-07-29: 确立目标架构：产品层/Harness 层分离（`agents/` 为 Harness 真源）、资产级独立版本化（tag 格式 `<name>@X.Y.Z`）、根 CHANGELOG 转为发布索引。

## Pre-versioning history

以下为资产级版本化约定确立之前的日期式变更记录，已随中英对照翻译，不再更新。

---

## 2026-06-05

### 📝 Documentation

- 新增 HTML PR Review Artifact 提示词模板，用于生成带真实 diff、边注和严重程度标注的 PR 审查 HTML 产物
- 新增 `AGENTS.md` 项目规则文档，沉淀 Markdown frontmatter 与正文编辑边界规则

## 2026-06-03

### ♻️ Refactoring

- **顶层结构收缩**：删除空壳目录 `agents/`、`hooks/`、`mcp-servers/`、`plugins/`、`shared/`、`workflows/`，仅保留当前真实使用的能力资产目录
- **文档与测试目录清理**：删除项目级 `docs/` 与顶层 `tests/`，外部参考资料和局部测试不再作为顶层占位结构保留
- **目录 README 清理**：删除空泛的 `skills/README.md` 与 `prompts/README.md`，由根 README 承担项目总览职责

### 📝 Documentation

- **README 定位更新**：将项目描述收敛为个人 Agent 能力资产库，明确 `skills/`、`prompts/`、`rules/`、`scripts/` 的顶层职责
- **CHANGELOG 恢复维护**：补齐 2026-03-03 之后的主要能力演进记录

### 🔧 Chores

- **Skill Casebook 命名格式调整**：将 casebook 文件名改为以日期开头，便于按时间排序和检索

## 2026-05-18

### ✨ New Features

- **Skill 使用反馈分析模板**：新增用于分析 skill 实际使用反馈、触发质量和改进机会的提示词模板
- **Skill 错误复盘模板**：新增用于记录 skill 失败案例、根因、修复方式和可复用教训的文档模板

## 2026-04-27

### 🔧 Chores

- `.gitignore` 新增临时文件目录排除

### 📝 Documentation

- 删除过时 planning 文档，避免保留失效治理材料

## 2026-04-20

### 📝 Documentation

- 新增 SVPino interview-to-spec 提示词模板，用于通过逐轮访谈收敛规格说明

## 2026-03-29

### ✨ New Features

- **E2E Run**：新增运行现有 e2e 资产、保存执行证据并分析失败原因的 skill

## 2026-03-28

### ✨ New Features

- **E2E Find**：新增基于代码分析 Web 应用交互链路并沉淀 e2e 用例规格的 skill

## 2026-03-23

### ✨ New Features

- **Req Code Review**：新增基于实现方案和当前代码发起系统性代码审查的 skill
- **Ack Code Review**：新增消费审查报告、判断采纳与增量修复 review 问题的 skill

### ♻️ Refactoring

- **Claude Code Status Line**：新增 MiniMax 用量显示、超时保护和脚本清理

## 2026-03-19

### ✨ New Features

- **Retrospect Session 治理流**：补充规则沉淀、体系重整触发条件、治理动作和抽象标准
- **Retrospect Session Evals**：新增复盘规则治理场景的评测样例

### ♻️ Refactoring

- **Review Skill 规范对齐**：优先加载 Agent Skills Specification，并将参考文档迁移到 skill 内部
- **Retrospect Session 重组**：将复盘流程改造为规则治理工作流

### 📝 Documentation

- 补充 retrospect-session 治理设计与实施计划

## 2026-03-17

### 📝 Documentation

- Handoff 会话提示词的输出文件名增加 slug，提升交接文档可读性

## 2026-03-16

### ✨ New Features

- **Handoff Session**：新增面向下一位 AI Agent 的会话交接摘要提示词

### 📝 Documentation

- Retrospect Session 文档强化项目级提示词与规则索引同步要求

## 2026-03-13

### ✨ New Features

- **Retrospect Session**：新增会话复盘 skill，用于提炼可复用教训并沉淀为长期规则

## 2026-03-10

### ✨ New Features

- **Content Summarizer Twitter 支持增强**：新增 Twitter/X mirror 抓取流程及脚本测试

### 📝 Documentation

- Content Summarizer 模板 frontmatter 字段标准化
- Git Commit 文档将 heredoc 示例替换为直接 `-m` 参数示例

## 2026-03-07

### ♻️ Refactoring

- **Git Commit**：移除 `$ARGUMENTS` 模板变量引用，降低误触发和解析歧义

## 2026-03-06

### ✨ New Features

- **Session Summary**：新增会话摘要 skill，支持结构化记录会话概要和逐轮明细

### ♻️ Refactoring

- **Review Skill**：迁移到顶层 `skills/` 并扩展检查表覆盖范围
- **Session Summary**：拆分起止时间和 token 用量，默认输出文件化会话摘要

## 2026-03-03

### ✨ New Features

- **Review Context**：新增 `/review-context` 命令，从 context engineering 角度审查代码、架构文档、Prompt 和设计文档。自动识别内容类型，选择 3-5 个最相关的 CE 维度，生成含严重等级和改进建议的结构化审查报告。蒸馏了 context-engineering-marketplace 全部 13 个 skill 的知识为可操作检查清单
- **Content Summarizer 多 URL 支持**：支持一次性输入多个 URL 并合并处理；文章抓取新增 agent-browser → WebFetch 回退链；Twitter/X 支持 headed 模式绕过 TLS 检测

### ♻️ Refactoring

- **Content Summarizer 架构重组**：将 content-types.md 拆分为独立的 fetcher 文件（common/github-repo/reddit/hn/twitter），模板迁移至 `references/templates/` 并本地化为中文

### 🔧 Chores

- review-skill 修正文档引用路径，简化参数提示

## 2026-03-02

### ✨ New Features

- **Claude Code Status Line 脚本**：双行状态栏，实时展示模型名称、context window 用量进度条（三色阈值：绿 <60%、黄 60-83%、红 ≥84% 对齐 auto-compact）、API 费用和会话耗时、完整工作目录及 Git 分支

### ♻️ Refactoring

- **Content Summarizer**：MOC 索引列表长度改为遵循文档定义的限制，而非硬编码

### 📝 Documentation

- 参考文档重组至 `docs/references/` 子目录
- Status Line 设计文档及实施计划

## 2026-02-28

- **Content Summarizer**：网页抓取工具从 playwright-cli 迁移至 agent-browser，移除 WebFetch 回退逻辑

## 2026-02-27

- **Content Summarizer**：笔记模板新增 `date_saved` 属性，便于追踪内容归档时间

## 2026-02-26

### ✨ New Features

- **Content Summarizer 多内容类型支持**：从单一文章摘要扩展为支持文章、GitHub Repo、论坛讨论/Thread 三种内容类型，每种类型有独立的笔记模板和分析策略
- **URL 内容类型自动检测**：新增检测脚本，根据 URL 自动判断内容类型并路由到对应处理流程
- **内容类型注册表**：新增 content types registry，定义各类型的抓取与分析策略
- **SKILL.md 重写为多类型调度器**：将 content-summarizer 的主指令改写为多内容类型分发架构
- **GitHub Repo 笔记模板**：新增针对 GitHub 仓库的结构化笔记模板
- **Thread/Discussion 笔记模板**：新增针对论坛讨论的结构化笔记模板
- **MOC 索引维护**：在 Step 5 中自动维护 Obsidian 的 Map of Content 索引文件
- **护栏与工作流优化**：增加内容处理的质量保障机制，细化各步骤执行规范
- **PRD 实施计划模板**：4 维并行 SubAgent 分析（架构、数据/API、风险、代码审计），输出符合 TDD 的细粒度任务
- **AI 多维评分**（article-summarizer）：对内容从新颖性、质量、可操作性三个维度进行 AI 打分
- **阅读元数据估算**（article-summarizer）：自动估算字数、阅读时间和难度等级，给出建议阅读方式
- **评分质量检查清单**（article-summarizer）：更新质量检查项，覆盖评分和元数据校验

### ♻️ Refactoring

- 将 article-summarizer 重命名为 content-summarizer，反映其更广泛的内容处理能力
- 评分字段从嵌套结构扁平化为顶层中文属性，提升 Obsidian 兼容性

### 📝 Documentation

- Content Summarizer 扩展设计文档，字段值本地化为中文（难度等级、推荐操作等）
- Content Summarizer 扩展实施计划（8 项任务）
- Article Summarizer 评分与阅读元数据设计文档及实施计划

### 🐛 Bug Fixes

- 修复 content-summarizer 的 review-skill 合规问题

### 🔧 Chores

- 清理 article 笔记模板的 frontmatter 格式
- .gitignore 新增 playwright-cli 目录排除

## 2026-02-25

- **大文档并行审查模式**：超过 300 行的文档自动按标题拆分为 2-5 个分块，由并行 Agent 分别审查后合并去重
- 新增 Boris 工作流编排规则

## 2026-02-23

- **产品路线图分析提示词**：从 PM 视角进行多维并行审计，覆盖成熟度、用户价值、竞争定位和生态可扩展性

## 2026-02-22

### ✨ New Features

- **article-summarizer**：将网页文章转化为 Obsidian Markdown 结构化笔记，支持教程/观点/研究/新闻/对比等类型识别，含双向 Wikilink 和分类索引自动维护
- **semver-release**：自动化语义版本管理技能，包含预检查、BREAKING CHANGE 检测、语义化标签创建和失败恢复

### 🔧 Improvements

- review-skill 提取 30 项检查清单为独立引用文件，增加歧义场景的判断原则和示例
- review-doc 增加参数提示、工具声明和错误处理（文件未找到、SubAgent 失败等）
- plan-executor 增加空参数处理、模板变量语法修正和触发词补充
- semver-release 补充具体命令示例、失败恢复文件清单和生态发布命令
- 统一 review-skill 和 article-summarizer 的 YAML frontmatter 格式

### 📝 Documentation

- 添加 Claude Skill 构建指南（从 PDF 转换为 LLM 友好的 Markdown 格式）

## 2026-02-21

- 添加 Claude Code 权限配置指南，覆盖权限层级、模式、通配符规则、工具配置和 Hooks 集成
- git-commit 启用模型调用能力

## 2026-02-20

### ✨ New Features

- **review-doc**：结构化文档审查技能，支持对照参考标准（PRD、设计文档、风格指南）进行系统化审查
- **plan-executor**：多 Agent 编排执行技能，将实施计划拆解为并行子任务分发执行
- **git-commit**：原子化 Git 提交技能，含 5 步结构化工作流、60+ Emoji 映射和变更集拆分决策规则
- **review-skill**：Skill 合规审查技能，对照 27 项检查清单审查 SKILL.md，输出含严重程度分级的结构化报告

### 📝 Documentation

- 添加 Claude Code Skills 官方文档
- 添加交互设计审查提示词模板
- 添加提示词优化模板（带迭代审查工作流）

### 🐛 Bug Fixes

- 修复 plan-executor 缺少 Edit 和 Write 工具权限，导致并行 SubAgent 执行失败的问题

## 2026-02-18

- **review-doc**：新增结构化文档审查技能

## 2026-02-17

- 🎉 **仓库初始化**：搭建 ai-forge 项目结构，包含 agents、skills、hooks、plugins、prompts、mcp-servers、workflows 和 shared utilities 目录
