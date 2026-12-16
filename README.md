<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**在 DeepSeek Harness 小窗里旁问、追问，把整窗已完成的问答贴回主会话草稿。**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[更新日志](CHANGELOG.zh-CN.md) · [Apache-2.0](LICENSE)

[![许可证：Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> DSH BTW 是社区维护的 DeepSeek Harness 插件，并非 DeepSeek AI 官方产品。在当前会话中输入 `/btw 问题`，即可基于已有上下文获得独立气泡回答，不打断主任务。支持 DSH Web 及集成 DSH Web 的桌面应用。`1.0.0` 起，不在支持列表中的宿主会被版本门拒绝，插件不会运行；已安装配置和主会话记录仍保留。

## 功能概览

- **上下文旁问**：根据当前会话内容解释概念、回顾结论或回答临时问题。
- **默认只做问答，按需执行**：一般只依据已有上下文回答；只有当你在本窗明确要求执行操作（例如运行命令、调用 skill、读写文件）时，才会调用相应工具。
- **独立答案气泡**：支持 Markdown、公式、复制、折叠、展开和关闭，可同时查看多条旁问。
- **同窗追问**：每个小窗续用自己的子会话；再用 `/btw` 会另开小窗，不带入其他小窗的问答。
- **整窗贴回草稿**：点「贴到主会话」将本窗已完成的问答按顺序追加到主会话草稿，不覆盖、不自动发送。也可以逐条复制回答。
- **停止本轮，保留话题**：停止一条追问不会删除之前已完成的问答；关闭小窗才移除整个话题。
- **全量国际化与主题**：跟随 DSH 浅色、深色主题；完整原生支持官方 8 门内置语言（中文、英语、日语、西班牙语、法语、德语、俄语、葡萄牙语）。

## 界面预览

### 原生 DSH 中的旁问

主会话保留在原来的位置，旁问答案位于输入框上方。

![原生 DSH 会话中的 BTW 独立答案气泡](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### 命令入口

输入 `/` 后，可在「指令」中选择 `btw`，也可以直接输入 `/btw 问题`。

![官方指令菜单中的 btw 入口](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### 独立答案气泡

每个气泡对应一个话题。同一话题的追问和回答依次显示，气泡可以折叠或关闭。

![多条旁问气泡及复制、折叠和关闭操作](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### 旁问配置

打开 **插件**，选中 `@michengai/dsh-btw`，可在详情页配置可选的放行工具白名单与回答风格。提示词框已预填内置回答风格，可以直接修改。

![插件详情页上的旁问配置表单](assets/screenshots/btw-settings-panel.png)

### 在旁问里画图

旁问默认不限制工具，只有你明确要求时才调用。在旁问里明确要求画图即可调用 `pele_draw`，也可以把它填进白名单来限定可用工具。图显示在旁问面板里，主对话不受影响。

![旁问调用 pele_draw 渲染流程图](assets/screenshots/btw-pele-draw.png)

## DSH 产品生态

想使用桌面工作台，可下载 [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases)；已有 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 环境，可按各项目 README 按需安装。以下列出 11 个自研插件；桌面端实际随附范围以对应版本的发行说明和内置清单为准。

| 插件 | 你可以用它做什么 |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | 整理项目与会话、搜索任务、跳转对话轮次 |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | 按任务选择并召唤专业角色 |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | 统一查找、启停、创建和导入本机技能 |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | 搜索、恢复或清理已归档会话 |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | 从消息平台下任务、收回复 |
| [Automation](https://github.com/MichengAI/dsh-automation) | 按计划执行任务，查看每次运行的结果 |
| [BTW](https://github.com/MichengAI/dsh-btw) | 在当前上下文中临时旁问，不打断主任务 |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | 用 `/simplify` 整理 Git 改动范围内的代码 |
| [PUA](https://github.com/MichengAI/dsh-pua) | 引导 Agent 在失败时换方法、查原因，并在完成前验证结果 |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | 用 `/review` 发起独立 Agent 代码审查，在当前会话接收报告 |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | 通过桌面宠物查看会话提醒、处理工具审批和问题回答 |

## 前置条件

- 已安装 DeepSeek Harness。
- 宿主支持范围：DeepSeek Harness `0.2.2-rc.1` 起（`>=0.2.2-rc.1 <0.4.0-0`），已验证兼容 `0.2.2-rc.1`、`0.2.2-rc.5`、`0.3.0-rc.1`、`0.3.0-rc.2`，并自动支持后续 `0.2.x` 与 `0.3.x` 的全部版本，同代宿主升级无需重复等待发版。0.3.x 宿主改由 subagent 运行时自行选择继承历史（仅已完成轮次），旁问因此把父会话进行中的轮次作为只读参考文本随提问注入，行为与旧宿主一致。
- 语言支持范围：原生可选全部 8 门内置语言（中文、英语、日语、西班牙语、法语、德语、俄语、葡萄牙语）。
- 不再支持 `0.2.2-rc.1` 之前的早期宿主（如 `0.2.0` 与 `0.2.1` 全系），遇到低于支持范围的宿主或 `0.4.0` 代际破坏性更新时将被版本门安全拦截。仍在使用早期宿主的用户请停留在插件 `1.3.12`，使用 `0.1.x` 的用户请安装插件 `0.1.24`。
- Node.js 22+，可在终端执行 `dsh`。

## 安装

以下命令使用 `web` profile，请按实际环境替换。安装前停用其他提供 `/btw` 命令的插件。

### 从源码安装

在仓库根目录（含 `package.json`）运行：

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

也可在 DSH 的「插件 → 添加插件」中输入构建后的项目目录。`@latest` 安装 npm 发行版，不包含尚未发布的本地改动。

### 安装 npm 发行版：让 Agent 帮你安装

把下面这段话发给任意能够执行本机终端命令的 Agent。将 `web` 替换为实际使用的 profile；安装完成后，在 DSH 中使用本插件。

```text
请将 DSH 插件 @michengai/dsh-btw 安装到本机 web profile，执行：dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/。安装后执行 dsh --profile web --dump-config，确认配置包含 michengai-btw，并告诉我如何重新加载 DSH 和开始使用。
```

### 安装 npm 发行版：手动安装

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### 重新加载

请在当前任务结束后安装或更新，桌面应用可能自动重载。若未生效，使用桌面应用的“重新加载”，或重启 `dsh web` 服务；仅刷新浏览器不够。

`0.2.2-rc.1` 之前的宿主（如 `0.2.0` 与 `0.2.1` 全系），安装 `@latest` 会被版本门拒绝，插件不会运行。早期 0.2.x 宿主请停留在 `1.3.12`，`0.1.x` 请改装 `0.1.24`。拒绝不会删除已有配置或主会话记录。

## 使用

### 划词旁问

在会话单条正文中选中文字，在选区上方的横条选择「旁问」，输入问题后按 Enter 发送，或点击「解释一下」。Shift+Enter 换行，Esc 取消。回答仍显示在独立 BTW 气泡中，引用原文可展开查看。

- 支持普通段落、列表和代码块文字；一次引用最多 8000 个 UTF-16 代码单元（包括空白），超限会提示，不会截断。
- 引用在划词时固定，正文继续生成不会改变它；其他背景来自发送时主会话可提供的上下文。
- 不占用或清空主输入框草稿；跨消息选区、输入框和工具输出不提供该菜单。
- 横条还提供「添加到对话」，将引用追加到已有草稿并聚焦输入框，不自动发送；消息提交期间暂停添加。右键保留浏览器原有菜单。
- 支持焦点位于正文元素内的键盘选区，释放 Shift 后聚焦横条。不支持 Popover API 的浏览器使用 fixed 浮层降级，可能受到宿主布局裁切。
- 与 `dsh-better-sidebar` 分区域处理：BTW 仅处理会话正文，文件预览与编辑器保留侧边栏插件原有「添加到对话」选项，不重复弹出工具条。
- 新入口依赖宿主正文 DOM 标记。无法识别的布局保留原有右键行为，仍可使用 `/btw`。

### 命令旁问

在已有上下文的会话中输入：

```text
/btw 用一句话总结刚才的方案
```

在支持快捷键的 DSH 中，macOS 默认按 **⌘⌥Y**（Command + Option + Y）打开独立旁问输入。Enter 提交，Shift+Enter 换行，Esc 取消，不会改动主草稿。在「快捷键」设置中搜索 `BTW` 可更改或分配按键。

| 目标 | 操作 |
| --- | --- |
| 开一个新话题 | 输入 `/btw 问题` 并提交，或从 `/` 菜单选择 `btw`。 |
| 查看答案 | 等待输入框上方的独立气泡返回回答。 |
| 同窗追问 | 在原气泡底部输入问题，按 Enter 或点「追问」发送；Shift+Enter 换行。 |
| 复制答案 | 点击回答的复制按钮。 |
| 贴回主会话草稿 | 点小窗顶部的「贴到主会话」。只追加已完成的问答，原草稿保留，可编辑后再手动发送。 |
| 收起或展开 | 点击气泡右上角的折叠或展开图标。 |
| 停止本轮 | 点「停止回答」。若已有成功问答，确认停止后可查看旧回答并继续追问；停止尚无回答的首轮会直接关窗。停止失败时可点「重试停止」。 |
| 移除整个话题 | 关闭对应气泡。 |

贴回时，按提问顺序排列，每对问答分别在原文上方加粗体「问题」和「回答」标题。未回答、失败或停止的轮次不贴入，单独显示的引用也不贴入。小窗折叠时仍可贴回。

BTW 默认只做文字问答，不会主动调用工具；如果在旁窗里明确要求执行操作（例如运行命令、调用 skill、读写文件），旁问会调用相应工具并在本窗完成。继续主任务仍请在普通会话中进行。

BTW 只接受文字。输入框中附带图片或普通文件时会拒绝旁问，并保留输入和附件，请移除附件后重试。

### 追问的上下文与刷新恢复

- **如何续聊？** 新小窗的首问使用 DSH 原生 fork，以首问时的主会话为起点，建立一个有固定 ID 的持久子会话。追问时，宿主的 Agent 工厂按原 ID 恢复子会话日志，答完释放本轮运行，不重新从主会话 fork，也不重复发送最近几轮问答。原始引用随小窗保留；追问不会自动看到之后的主会话进展，也不会读到其他小窗的问答，仍受宿主常规上下文窗口限制。
- **模型会收到什么？** 首问用「当前用户的旁问：」标明实际问题。恢复同一子会话时，用户消息只包含本次追问的原文。固定旁问规则、回答风格和工具权限通过子会话的运行时上下文单独提供，不改动继承的主会话历史、系统提示词或工具定义。
- **记录太长怎么办？** 达到 50 轮成功问答或累计 100 万个 UTF-16 代码单元时，保留这个小窗，另用 `/btw` 开始新话题。
- **刷新后还能找回吗？** 在同一浏览器标签页回到同一会话时，可从 `sessionStorage` 恢复已完成的问答。备份容量有限，优先保留近期回答过的未关闭小窗。刷新不会重发进行中的请求，关闭小窗会清除该窗备份。这不是跨设备同步，重要回答请另行保存。
- **子会话无法恢复怎么办？** 小窗的子会话需要宿主启用会话持久化。已建立的子会话若无法恢复，BTW 不会用浏览器里的片段另开一个子会话。原问答仍可贴到草稿，请另用 `/btw` 开新窗继续。
- **旧试用版的小窗怎么办？** 如果小窗只有旧版缓存、尚无持久子会话，升级后首次追问会把有限的近期成功问答（最多 8 轮、共 16,000 个 UTF-16 代码单元）作为参考迁移到新子会话。此后继续使用这个子会话的日志，不再重传这些问答。

## 配置

下面两项均可留空。默认使用内置回答风格，不限制工具（`send_message` 始终禁用）；旁问一般只做问答，只有用户明确要求执行操作时才调用工具。

打开 **插件**，找到 `@michengai/dsh-btw`，点击该行的 **配置**。配置页位置与 `dsh-subagent-default-model` 的配置页相同。

| 配置项 | 作用 |
| --- | --- |
| **放行工具** | 可选的白名单，每行一个工具名（例如 `pele_draw`）。留空时不限制工具；非空时只有白名单中的工具可以调用。 |
| **自定义提示词** | 只替换内置的回答风格。可以直接修改预填文案，也可以保存原文以恢复默认。 |

说明：

- 白名单只影响旁问，不限制主会话；写入不存在的工具名不会让该工具可用。
- 旁问默认不限制工具，但一般只做文字问答，不会主动调用工具；只有用户在本窗明确要求执行操作时，才会调用相应工具。
- 任何一轮都禁止调用 `send_message`，即使填入白名单也不放行。BTW 不会自动回传；要将已完成的问答带回主会话，由用户点「贴到主会话」追加到草稿，再自行发送。
- 自定义提示词不能覆盖固定旁问规则或工具白名单限制。
- 改完对下一次旁问生效，不需要重新加载插件。

### 示例：让旁问画图

[`dsh-pele`](https://github.com/hesheng01/dsh-pele) 提供 `pele_draw` 工具，把 Mermaid 源码渲染成会话里的 SVG 图表卡片。旁问默认不限制工具，在旁问里明确要求画图即可调用 `pele_draw`；也可以把它填进 **放行工具** 作为白名单。

> 注意：`dsh-pele` 是最近新出的插件，还没有发布到 npm，也暂时没上架插件市场，因此在插件市场里搜不到。安装方式是从 GitHub 克隆仓库，把其中的 `plugin` 目录装进 profile：
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <绝对路径>/dsh-pele/plugin
> ```
>
> 首次接入需要重启 Host。

## 卸载

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

重新加载 DSH 后生效。停用或升级不会删除主会话记录。

## 本地开发

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
npm ci --ignore-scripts
npm run check
```

`npm run check` 执行类型检查、测试和构建。

开发与构建基线为 `0.3.0-rc.2`。`npm run test:compat` 用该基线编译，再在各隔离宿主版本中分别运行测试集，模型使用测试适配器。DOM 组件测试不替代真实浏览器验收。

GitHub 与 npm 都包含可直接运行的 `lib`；改了源码后，提交前运行 `npm run build`。

## 许可证

[Apache-2.0](LICENSE) © 2026 MichengAI。
