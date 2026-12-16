<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**Ask a side question in DeepSeek Harness, follow up in the same bubble, and paste its completed exchanges into your main draft.**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[Changelog](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> DSH BTW is a community-maintained DeepSeek Harness plugin, not an official DeepSeek AI product. Type `/btw your question` in the current conversation to get a context-aware answer in an independent bubble without interrupting the main task. Supports DSH Web and desktop apps that include DSH Web. From `1.0.0`, hosts outside the supported list are rejected by the version gate and the plugin will not run; installed configuration and main-conversation records are kept.

## Features

- **Context-aware questions**: explain concepts, recap conclusions, or ask a quick question about the current conversation.
- **Questions first, actions on request**: answers come from existing context by default; BTW calls tools only when you explicitly ask it in the bubble to do something (for example run a command, use a skill, or read/write files).
- **Independent answer bubbles**: render Markdown and formulas, copy answers, collapse, expand, and close individual bubbles. Multiple answers can stay visible.
- **Follow up in place**: each bubble continues its own child session. Another `/btw` opens a separate bubble without the other bubbles’ exchanges.
- **Paste a thread into your draft**: **Paste thread into main chat** appends the completed exchanges in order without replacing your draft or sending it. You can still copy answers one by one.
- **Stop one turn**: stopping a follow-up keeps earlier completed answers. Close the bubble to dismiss the whole topic.
- **Full i18n & Themes**: follow DSH light and dark themes with complete native support for all 8 official DeepSeek Harness languages (English, Chinese, Japanese, Spanish, French, German, Russian, Portuguese).

## Screenshots

### Side questions in stock DSH

The main conversation stays in place, with the side answer above the composer.

![A BTW answer bubble in the stock DSH conversation](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### Command menu

Type `/` and select `btw` under Commands, or enter `/btw your question` directly.

![The official command menu with btw](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### Independent answer bubbles

Each bubble holds one topic. Follow-ups and answers appear in order; you can collapse or close the whole bubble.

![Multiple answer bubbles with copy, collapse, and close controls](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### Side-question settings

Open **Plugins** and select `@michengai/dsh-btw` to configure an optional tool allowlist and answer style on the detail page. The prompt box starts with the built-in answer style so you can edit it in place.

![The side-question settings form on the plugin detail page](assets/screenshots/btw-settings-panel.png)

### Drawing from a side question

BTW allows tools by default and calls them only when you explicitly ask. Ask it in the bubble to draw a diagram to use `pele_draw`, or add `pele_draw` to the allowlist to restrict available tools. It shows up inside the side-question panel, and the main conversation is untouched.

![A side question rendering a flowchart with pele_draw](assets/screenshots/btw-pele-draw.png)

## DSH product ecosystem

For a desktop workbench, download [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases). Existing [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) installations can add plugins as needed by following each project's README. Below are 11 first-party plugins; consult the corresponding desktop release notes and bundled catalog for what that version includes.

| Plugin | What you can do |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | Organize projects and conversations, search tasks, and navigate chat turns |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | Choose and summon specialists for your task |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | Find, enable, create, and import local skills |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | Search, restore, or clean up archived conversations |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | Send tasks and receive replies through messaging platforms |
| [Automation](https://github.com/MichengAI/dsh-automation) | Schedule tasks and review each run |
| [BTW](https://github.com/MichengAI/dsh-btw) | Ask side questions without interrupting the main task |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | Use `/simplify` to improve code within your Git changes |
| [PUA](https://github.com/MichengAI/dsh-pua) | Guide the Agent to try new approaches after failures, investigate causes, and verify results before completion |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | Use `/review` to request an independent Agent code review and receive the report in the current conversation |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | View conversation notifications and respond to tool approvals and questions through a desktop pet |

## Prerequisites

- An installed copy of DeepSeek Harness.
- Host compatibility: DeepSeek Harness `0.2.2-rc.1` onwards (`>=0.2.2-rc.1 <0.4.0-0`), verified with `0.2.2-rc.1`, `0.2.2-rc.5`, `0.3.0-rc.1`, and `0.3.0-rc.2`, and forwards-compatible with subsequent `0.2.x` and `0.3.x` releases without requiring routine plugin version bumps. On 0.3.x hosts the subagent runtime now selects the inherited history (completed turns only), so a side question carries the main conversation's still-running turn as read-only reference text — the behaviour matches older hosts.
- Language support: all 8 built-in languages (English, Chinese, Japanese, Spanish, French, German, Russian, Portuguese) are natively selectable.
- Legacy hosts prior to `0.2.2-rc.1` (including 0.2.0 and 0.2.1 series) are no longer supported. The version gate cleanly intercepts unsupported hosts and breaking changes in the `0.4.0` generation. Users on earlier hosts should remain on `1.3.12`, and `0.1.x` users should install `0.1.24`.
- Node.js 22+ and `dsh` available in your terminal.

## Installation

Examples use the `web` profile; replace it with your target profile. Disable other plugins that provide `/btw` before installing.

### Install from source

Run these commands from the repository root (the directory containing `package.json`):

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

You can also enter the built project’s absolute path under **Plugins → Add plugin** in DSH. Installing `@latest` gets the npm release, not unpublished local changes.

### Install from npm with an agent

Send the prompt below to any agent that can run terminal commands on your computer. Replace `web` with your actual profile. Once installed, use the plugin in DSH.

```text
Install the DSH plugin @michengai/dsh-btw into my local web profile by running: dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/. Then run dsh --profile web --dump-config, confirm the configuration includes michengai-btw, and explain how to reload DSH and start using the plugin.
```

### Install from npm manually

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### Reloading

Install or update after current tasks finish, as desktop apps may reload automatically. If the change has not taken effect, use the desktop app's reload action or restart the `dsh web` service. Refreshing the browser alone is not enough.

Installing `@latest` on a host before `0.2.2-rc.1` (including 0.2.0 and 0.2.1 series) is rejected by the version gate, and the plugin will not run. On earlier 0.2.x hosts, remain on `1.3.12`; on `0.1.x`, install `0.1.24` instead. Rejection does not delete existing configuration or main-conversation records.

## Usage

### Ask about selected text

Select text within a single conversation message, choose **Ask BTW** from the compact selection toolbar, and enter a question or choose **Explain this**. Enter sends, Shift+Enter inserts a newline, and Esc cancels. Answers use the existing BTW bubbles with an expandable quote.

- Supports prose, lists, and code text; quotes are limited to 8,000 UTF-16 code units including whitespace and are never silently truncated.
- The quote is frozen when the menu opens. Other context comes from the main conversation as it stands when you send the question.
- Main-composer drafts are preserved. Cross-message selections, editable fields, and tool output do not show the menu.
- **Add to conversation** appends a quote to the existing draft without sending. After insertion, focus returns to the composer; insertion is blocked while a message is being submitted. Right-click keeps the browser's native menu.
- Keyboard selection is supported inside focused message elements: release Shift to focus the toolbar. Browsers without the Popover API use a fixed-position fallback, which may be clipped by the host layout.
- Coexists with `dsh-better-sidebar`: BTW handles conversation text only; file previews and editors retain the sidebar plugin's own **Add to conversation** action without a duplicate toolbar.
- This entry uses host DOM markers. Unrecognized layouts keep their normal context menu; `/btw` remains available.

### Command entry

In a conversation with existing context, enter:

```text
/btw Summarize the proposed plan in one sentence.
```

On DSH hosts with keyboard shortcut settings, **⌘⌥Y** (Command + Option + Y) is the macOS default for opening a separate side-question input. Enter submits, Shift+Enter inserts a newline, and Esc cancels. The main draft stays intact. Search for `BTW` in keyboard shortcut settings to assign or change the shortcut.

| Goal | Action |
| --- | --- |
| Start a new topic | Submit `/btw your question`, or choose `btw` from the `/` menu. |
| Read the answer | Wait for the answer in the independent bubble above the composer. |
| Follow up | Type at the bottom of the same bubble. Press Enter or click **Follow up** to send; Shift+Enter inserts a newline. |
| Copy an answer | Use the answer’s copy button. |
| Paste the exchanges into the main draft | Click **Paste thread into main chat** at the top of the bubble. This only appends completed exchanges. Your draft stays intact and you can edit it before sending it yourself. |
| Collapse or expand | Click the collapse or expand icon. |
| Stop a turn | Click **Stop answering**. Once a follow-up stops, earlier successful exchanges remain and you can ask again. Stopping the first turn before it has an answer closes the bubble instead. If stopping fails, choose **Retry stopping**. |
| Dismiss a topic | Close its bubble. |

The pasted text follows the order of the questions. Each pair has bold **Question** and **Answer** labels above the original Markdown. Unanswered, failed, or stopped turns and separately displayed quotes are not pasted. Pasting also works with the bubble collapsed.

BTW answers in text by default and does not call tools on its own; if you explicitly ask it in the bubble to perform an action (for example run a command, use a skill, or read/write files), it calls the matching tools and works inside the bubble. Continue the main task in the regular conversation.

BTW accepts text only. Side questions with images or files are rejected without clearing the draft or attachments; remove the attachments before retrying.

### Follow-up context and recovery after a refresh

- **How do follow-ups work?** The first question in a new bubble uses DSH's native fork to start a persistent child session with a stable ID, based on the main chat at that moment. On a follow-up, the host's Agent factory restores the child session log by that same ID, and BTW releases the instance when the answer finishes. BTW does not fork the main chat again or resend recent exchanges. The bubble keeps its original quote; follow-ups do not automatically get newer messages from the main chat or other bubbles’ exchanges, and remain subject to the host’s normal context window.
- **What does the model see?** The first question is labeled **Current side question from the user:**. When the same child session resumes, the user message contains only the follow-up text as entered. BTW supplies the fixed rules, answer style, and tool permissions separately through the child’s runtime context, without changing the inherited main chat history, system prompt, or tool definitions.
- **What if the bubble is full?** After 50 successful turns or 1 million UTF-16 code units of questions and answers, keep the bubble open for reference and start a new one with `/btw`.
- **What survives a refresh?** In the same conversation and browser tab, BTW can restore completed exchanges from `sessionStorage`. Space is limited, so still-open bubbles with recent answers take priority. Refreshing never resubmits an in-flight request. Closing a bubble removes its backup. There is no cross-device sync; save important answers separately.
- **What if the child session cannot be restored?** Bubbles require session persistence on the DSH host. If an established child session cannot be restored, BTW does not start a replacement from the browser’s partial history. You can still paste earlier exchanges into your draft. Open a new bubble with `/btw` to continue.
- **What about bubbles cached by the old preview?** If a bubble has only an old cache and no persistent child session yet, the first follow-up after upgrading seeds a new child session with recent completed exchanges for reference (up to 8 turns and 16,000 UTF-16 code units total). After that, BTW resumes the child's log without resending those exchanges.

## Settings

Both fields are optional. By default, answers use the built-in style and tools are not restricted (`send_message` is always blocked); BTW normally answers in text and calls tools only when the user explicitly asks for an action.

Open **Plugins**, find `@michengai/dsh-btw`, and open **Configure** on its row. The page sits in the same place as the configuration page of `dsh-subagent-default-model`.

| Field | Effect |
| --- | --- |
| **Allowed tools** | Optional allowlist, one tool name per line (for example `pele_draw`). Leave blank to allow all tools; when set, only tools on the list can be called. |
| **Custom prompt** | Replaces only the built-in answer style. Edit the pre-filled text or save the original text to restore the default. |

Notes:

- The whitelist affects side questions only, never the main chat. Listing a nonexistent tool does not make it available.
- Tools are not restricted by default, but BTW normally answers in text and does not call tools proactively; it calls a tool only when the user explicitly asks it in the bubble to perform an action.
- `send_message` is blocked on every turn, even if it is on the whitelist. BTW never sends exchanges back automatically. To bring completed exchanges into the main chat, click **Paste thread into main chat** to add them to the draft, then send it yourself.
- A custom prompt cannot override the fixed side-question rules or a tool allowlist.
- Changes apply to the next side question without reloading the plugin.

### Example: let a side question draw diagrams

[`dsh-pele`](https://github.com/hesheng01/dsh-pele) provides the `pele_draw` tool, which renders Mermaid source into an SVG card inside the conversation. Tools are not restricted by default, so explicitly ask in the bubble to draw a diagram to use `pele_draw`; you can also add `pele_draw` to **Allowed tools** as an allowlist.

> Note: `dsh-pele` is a recent plugin that is not published to npm and not in the plugin marketplace yet, so it cannot be installed by searching the marketplace. Clone the repository and install its `plugin` directory into your profile:
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <absolute-path>/dsh-pele/plugin
> ```
>
> The first install needs a Host restart.

## Uninstallation

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

Reload DSH afterward. Disabling or updating the plugin does not delete the main conversation's records.

## Development

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

npm ci --ignore-scripts
npm run check
```

`npm run check` runs type checking, tests, and a build.

Development and builds target `0.3.0-rc.2`. `npm run test:compat` builds with that baseline and runs the test suite on each isolated host version, using a test model adapter. DOM component tests do not replace live-browser acceptance.

GitHub and npm both include a ready-to-run `lib`; after changing source, run `npm run build` before committing.

## License

[Apache-2.0](LICENSE). Copyright 2026 MichengAI.
