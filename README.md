# AI Forge

English | [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A personal monorepo of reusable agent capability assets including skills, prompt templates, CLI tools, host-application plugins, and MCP products. Versioned assets have their own changelogs and releases. The repository carries no global version.

## Repository layout

| Directory | Contents | Entry point |
|-----------|----------|-------------|
| `skills/` | Skills an agent loads on demand | `SKILL.md` |
| `prompts/` | Manually invoked prompts and reusable rule templates | the `.md` file |
| `tools/` | Standalone CLI tools | the asset's `README.md` |
| `plugins/` | Plugins loaded by a host application | the asset's `README.md` |
| `mcp/` | MCP products and their related components | the asset's `README.md` |
| `docs/` | Harness rules for this repository, one topic per file | `docs/asset-layout.md` |
| `scripts/` | Checks and repository-only tooling | `scripts/verify-docs.py` |

## Usage

Pick an asset from the index below and open its entry point. Use a skill together with the resources in its directory; follow each tool, plugin, or MCP product's README for its status and usage.

To use a rule template, copy its body into the consuming project's instruction file.

## Asset index

### Skills

- [ack-code-review](skills/ack-code-review/SKILL.md) — consume a review report, decide each finding, and incrementally fix the ones you adopt.
- [agent-friendly-cli](skills/agent-friendly-cli/SKILL.md) — design and review CLIs that agents call.
- [content-summarizer](skills/content-summarizer/SKILL.md) — fetch and analyze web content, then save it as an Obsidian note.
- [e2e-find](skills/e2e-find/SKILL.md) — analyze a web app's interaction paths, then generate or update end-to-end case specs.
- [e2e-run](skills/e2e-run/SKILL.md) — run existing end-to-end test assets, save the evidence, and analyze failures.
- [git-commit](skills/git-commit/SKILL.md) — split a change set into atomic Git commits.
- [optimize-prompt](skills/optimize-prompt/SKILL.md) — rewrite general and coding prompts into directly usable instructions.
- [plan-executor](skills/plan-executor/SKILL.md) — execute a structured plan across multiple agents, with test and review gates.
- [req-code-review](skills/req-code-review/SKILL.md) — run a multi-role code review against a design and the current implementation.
- [retrospect-session](skills/retrospect-session/SKILL.md) — review a session, distill reusable rules, and keep the entry points in sync.
- [review-context](skills/review-context/SKILL.md) — review code, documents, and prompts from a context-engineering angle.
- [review-doc](skills/review-doc/SKILL.md) — review a document's quality, optionally against a reference standard.
- [review-skill](skills/review-skill/SKILL.md) — check a skill's metadata, instructions, and resource references against the spec.
- [semver-release](skills/semver-release/SKILL.md) — semantic-version release flow, for the whole repository or for a single asset.
- [session-summary](skills/session-summary/SKILL.md) — record a session summary and turn-by-turn detail in a fixed format.

### Prompts

- [accept-skill-casebook](prompts/accept-skill-casebook.md) — analyze skill usage feedback and propose improvements.
- [claude-md-from-boris](prompts/claude-md-from-boris.md) — workflow rules for planning, verification, and retrospectives.
- [deepseek-harness-inspired-agents-md](prompts/deepseek-harness-inspired-agents-md.md) — a project `AGENTS.md` template inspired by DeepSeek Harness.
- [handoff-session](prompts/handoff-session.md) — produce a handoff summary for the next session.
- [html-pr-review-artifact](prompts/html-pr-review-artifact.md) — generate an HTML report with the diff and review annotations.
- [interaction-design-review](prompts/interaction-design-review.md) — review an interaction design through parallel multi-role passes.
- [let-the-layout-explain](prompts/let-the-layout-explain.md) — use layout to communicate structure and reduce unnecessary secondary labels and descriptions.
- [prd-implementation-plan](prompts/prd-implementation-plan.md) — turn a PRD into an executable plan with test steps.
- [product-roadmap-analysis](prompts/product-roadmap-analysis.md) — analyze the product's current state and opportunities, then propose a roadmap.
- [prompt-optimizer](prompts/prompt-optimizer.md) — improve a prompt through iterative review.
- [prune-unit-tests](prompts/prune-unit-tests.md) — remove low-value unit tests while preserving protection against regressions.
- [svpino-interview-to-spec](prompts/svpino-interview-to-spec.md) — pin down requirements through a turn-by-turn interview, then write a spec.
- [write-skill-casebook](prompts/write-skill-casebook.md) — record a skill failure, its root cause, and a fix proposal.

### Tools

- [claude-statusline](tools/claude-statusline/README.md) — a two-line status bar showing Claude Code session and usage information.

### Plugins

- [@vamdawn/dsh-appearance-plus](plugins/dsh-appearance-plus/README.md) — customize the DeepSeek Harness interface font, code font, and background image.
- [@vamdawn/dsh-rename-session](plugins/dsh-rename-session/README.md) — generate a DeepSeek Harness session name from the conversation context.
- [@vamdawn/dsh-sidebar-plus](plugins/dsh-sidebar-plus/README.md) — a tabbed session sidebar for DeepSeek Harness: a Workspaces tab and a status-grouped Sessions tab, with search, pinned groups, and row actions.

### Independent MCP project

- [Noticeflow](https://github.com/Vamdawn/noticeflow) sends notifications to WeCom and Feishu. Its source, documentation, issues and releases now live in its own repository.

## Versioning and releases

- Skills, tools, plugins, and MCP products are versioned independently and tagged `<asset-name>@X.Y.Z`. Prompt templates track changes through Git history.
- [CHANGELOG.md](CHANGELOG.md) indexes every release; details live in the asset's own changelog.
- The repository has no global version. The convention is in [versioning-and-release.md](docs/versioning-and-release.md).

## Repository maintenance

The maintenance entry point is [AGENTS.md](AGENTS.md); the rules it points to live in [docs/](docs/asset-layout.md) and the checks in [scripts/verify-docs.py](scripts/verify-docs.py). Asset classification, resource ownership, and documentation responsibilities live in [asset-layout.md](docs/asset-layout.md).

## License

[MIT](LICENSE)
