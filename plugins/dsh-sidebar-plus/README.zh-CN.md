# @vamdawn/dsh-sidebar-plus

[English](README.md) | 简体中文

[![npm version](https://img.shields.io/npm/v/@vamdawn/dsh-sidebar-plus.svg)](https://www.npmjs.com/package/@vamdawn/dsh-sidebar-plus)

Sidebar Plus 为 DeepSeek Harness 会话侧边栏增加状态分组和可配置的快捷分组。

本插件处于实验阶段（`0.x`），需要 Cordis `^4.0.4`。自动化测试使用 DeepSeek Harness Client 包 `0.2.0-rc.2` 和 Cordis `4.0.4`。`0.x` 版本不附带任何稳定性承诺，而本插件的公开接口就是它所依赖的 Host slot 合约——随产品发布的工作区浏览器自己的 slot——因此 Host 升级可能使其失效。更早的版本以 `@vamdawn/dsh-astrolabe` 发布，下面的命令使用新的包名。

## 安装

### 从 npm 安装

```sh
dsh plugin --profile desktop add @vamdawn/dsh-sidebar-plus
```

Web `profile` 请使用 `--profile web`。

### 从源码检出安装

```sh
cd plugins/dsh-sidebar-plus
npm ci --ignore-scripts
npm run build
```

然后把该目录安装到当前启用的 `profile`，通常是 `desktop` 或 `web`：

```sh
dsh plugin --profile <profile> add "$PWD/plugins/dsh-sidebar-plus"
```

安装会以链接方式引用该目录，因此请保持目录及其 `dist/` 可用，并在改动源文件后重新构建。如果 macOS 桌面端 CLI 不在 PATH 中，请使用：

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
```

### 安装之后

重新加载 Client 页面。Host 会加载 bundle，但浏览器只在页面加载时才会执行 Client 部分。

### 升级

`0.x` 的版本范围不跨 minor，因此安装在 `0.3.0` 的 profile 会一直运行该版本，直到显式安装新版本：

```sh
dsh plugin --profile desktop add @vamdawn/dsh-sidebar-plus
```

### 卸载

```sh
dsh plugin --profile <profile> remove @vamdawn/dsh-sidebar-plus
```

更早的 `@vamdawn/dsh-astrolabe` 安装用同一条命令卸载。请在安装本包之前先卸载它，因为两者抢占同一个侧边栏 slot。

## 用法

- 打开**视图选项 → 分组方式**，可选择工作区、工作区树、单列表或状态。三种原生分组沿用宿主浏览器及其保存的排序和归档筛选。**状态**分为 Working／进行中（会话或子智能体正在处理当前轮次）、Waiting／待输入（等待人工输入或审批）、Done／已完成（本轮结束且结果未读）和 Idle／空闲（暂无待关注事项）。人工请求优先，打开已完成会话后会话移到空闲。
- 状态视图在各活动分区之前显示**已置顶**会话。
- 状态分组使用与会话行左侧图标列对齐的半粗体标题和更大的组间留白，不显示分组图标或收起控件。仅工作中的会话行有动效，空白会话的前导单元格留空。
- 在**设置 → Sidebar Plus → 状态图标**中，可选择圆点风格（默认：蓝色脉冲圆点、橙色实心圆点、绿色实心圆点、空闲留空）或环形图标风格（蓝色开口圆环、橙色圆圈叹号、绿色圆圈对勾、空闲留空）。四种状态均可独立配置，待输入还支持橙色带静态外环的圆点。选择会即时预览并保存，应用于 Sidebar Plus 会话行及悬停卡片，动效遵循减少动态效果偏好。
- Workspace 分区的展开、更多会话和菜单行为沿用官方浏览器，并共用已保存的视图状态。Status 分区始终展开，包含 Idle；每组首次显示 50 行，每次继续显示最多 50 行，全部显示后不提供收起操作。
- 搜索先即时匹配标题与 Workspace 名称，随后加入防抖的对话内容匹配及片段。它沿用 Host 的 `session.search` 绑定（默认 ⌘K / Ctrl+K，也支持自定义按键）；插件不注册重复的快捷键。归档结果通过所在行的操作恢复。
- Status 中的 subagent 会话用竖线和折角线连接到父会话，按最近活动排序。点击即可打开，标题取委派标签，行尾显示各自的时间。
- 父会话正在工作、等待输入或存在未查看的完成时才展开这一层，最多补足五行；正在运行或等待输入的子代理始终保留。
- Status 会话行沿用 Workspaces 的时间、待处理短标签、置顶标记和悬停操作。宿主提供共享会话菜单时，可通过右键或省略号打开。具备权限时可双击标题重命名。悬停卡片显示会话工作目录、相对时间和实时状态，支持复制标题。
- 四种分组使用同一个工具栏，默认快捷入口为工作区和状态。在**设置 → Sidebar Plus** 中选择和排序最多两个快捷分组。所有可用分组均可从视图选项菜单切换。
- 在 Workspaces 中可拖拽排序会话与工作区分组。Status 自动排序，行移动动画遵循减少动态效果偏好。
- 侧边栏折叠时渲染 56px 图标栏。
- 插件文案提供中文和英文两种。

## 限制

- 原生浏览器接入依赖宿主注册入口和工具栏结构，已在 `0.2.0-rc.2` 上运行自动化测试，并在 `0.2.2-rc.2` 的 Web 宿主上验证。入口缺失或浏览器渲染失败时，Workspaces 回退到视图选项较少的插件列表。
- 搜索结果中的归档会话需要恢复后才能打开。原生分组内的搜索遵循其归档筛选。
- 回退列表支持工作区和状态分组。回退的工作区列表支持在组内拖拽切换到手动排序。
- Workspaces 沿用宿主每组五个空闲会话的配额，关闭分组后重置；Status 分区在组件挂载期间保留已展开的数量。
- 嵌套层列出子智能体会话。会话的悬停卡片会统计该会话及其直接子智能体所属的运行中或正在停止的后台任务，定时提醒不计入。
- 每个会话一次最多显示五行嵌套子会话，更多的委派只能在会话头部的官方子代理菜单里查看。
- 折叠后的图标栏显示已配置的快捷分组。
- 已在 macOS 的 Web 端验证搜索、视图选项、目录选择和工作区分组拖放排序。会话拖放、桌面应用及其系统目录选择器、非 macOS 平台仍待实机验证。

## 开发

```sh
cd plugins/dsh-sidebar-plus
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

`npm test` 会构建真实的 Client bundle，并运行交互、model、motion 与 mirror 测试。源码：Client 部分在 `src/client.tsx`，其投影、动画与镜像辅助模块就在旁边；回归检查在 `tests/`。

## 链接

- [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md) — 发布说明。
- [Issues](https://github.com/Vamdawn/ai-forge/issues) — 缺陷反馈与提问。
- [仓库发布规则](https://github.com/Vamdawn/ai-forge/blob/main/docs/versioning-and-release.md) — 版本与标签的发布方式。
- [LICENSE](LICENSE) — MIT。
