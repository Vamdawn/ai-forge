# @vamdawn/dsh-sidebar-plus

English | [简体中文](README.zh-CN.md)

[![npm version](https://img.shields.io/npm/v/@vamdawn/dsh-sidebar-plus.svg)](https://www.npmjs.com/package/@vamdawn/dsh-sidebar-plus)

Sidebar Plus adds Status grouping and configurable grouping shortcuts to the DeepSeek Harness session sidebar.

This experimental plugin (`0.x`) requires Cordis `^4.0.4`. Its automated tests use DeepSeek Harness client packages `0.2.0-rc.2` and Cordis `4.0.4`. A `0.x` release carries no stability promise, and the plugin's public surface is the host slot contract it depends on — the shipped workspace browser's own slots — so a host update can break it. Earlier releases shipped as `@vamdawn/dsh-astrolabe`. The commands below use the new package name.

## Install

### From npm

```sh
dsh plugin --profile desktop add @vamdawn/dsh-sidebar-plus
```

Use `--profile web` for a Web profile.

### From a source checkout

```sh
cd plugins/dsh-sidebar-plus
npm ci --ignore-scripts
npm run build
```

Then install that directory into your active profile, typically `desktop` or `web`:

```sh
dsh plugin --profile <profile> add "$PWD/plugins/dsh-sidebar-plus"
```

The install links the directory, so keep it and its `dist/` in place and rebuild after changing source files. If the macOS Desktop CLI is not on PATH, use:

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
```

### After installing

Reload the client page. The Host loads the bundle, but a browser evaluates a Client half only on load.

### Upgrading

A `0.x` range does not cross the minor, so a profile installed at `0.3.0` keeps running it until the new version is installed explicitly:

```sh
dsh plugin --profile desktop add @vamdawn/dsh-sidebar-plus
```

### Uninstalling

```sh
dsh plugin --profile <profile> remove @vamdawn/dsh-sidebar-plus
```

The earlier `@vamdawn/dsh-astrolabe` install is removed the same way. Remove it before adding this package, because both claim the same sidebar slot.

## Usage

- Open **View options → Group by** to choose Workspaces, Workspace Tree, In one list, or Status. The native groupings share the host browser and its saved sorting and archive filters. **Status** shows Working for active session or subagent turns, Waiting for human input or approval, Done for finished turns with unseen results, and Idle for sessions with nothing to attend to. Human requests take precedence, and opening a completed session moves it from Done to Idle.
- Status shows pinned sessions in a **Pinned** section before the activity groups.
- Status group headings use semibold text aligned with the leading Session icon column, with extra space between groups and no heading icons or collapse controls. Only working rows animate, and blank sessions keep the leading cell empty.
- In **Settings → Sidebar Plus → Status icons**, select Dot style (default: blue pulsing dot, orange solid dot, green solid dot, empty idle) or Ring icon style (blue open ring, orange circled exclamation, green circled check, empty idle). Customize each of the four states independently, including an orange dot with a static ring for Waiting. Choices are saved, preview immediately in Sidebar Plus rows and hover cards, and respect reduced motion.
- Workspace expansion, overflow controls, and menus follow the official browser and share its saved viewing state. Status sections always stay open, including Idle; each starts with 50 rows and reveals up to 50 more per press until all rows are visible, without a fold-back action.
- Search matches titles and Workspace names immediately, then adds debounced conversation matches with snippets. It follows the host `session.search` binding (⌘K / Ctrl+K by default, including custom keys); the plugin registers no duplicate shortcut. Archived results restore from their row action.
- In Status, subagent sessions nest under their parent with vertical and elbow connectors, newest activity first. They open on click, use their delegation label, and show their own time.
- That layer appears while a Session is working, waiting on input, or owes a look, and fills up to five rows; running and waiting delegations are always retained.
- Status rows use the Workspaces time and waiting labels, pin indicator, and hover actions. On hosts with shared session menus, right-click or use the ellipsis for the same menu as Workspaces. Double-click the title to rename when permitted. The hover card shows the Session's working directory, relative time and live status, and lets you copy the title.
- All four groupings share the same toolbar. Workspaces and Status are the default shortcuts. In **Settings → Sidebar Plus**, pick up to two shortcuts and set their order. The View options menu lists every available grouping.
- Drag to reorder Sessions and Workspace groups in Workspaces. Status sorts automatically, and row movement respects reduced-motion preferences.
- The 56px rail renders when the sidebar is collapsed.
- Plugin copy ships in Chinese and English.

## Limitations

- Native browser reuse depends on the host registration and toolbar structure. It has automated coverage against `0.2.0-rc.2` and has been exercised in the Web host `0.2.2-rc.2`. Workspaces falls back to the plugin list with fewer view options when the native registration is unavailable or the browser fails to render.
- Archived search results must be restored before opening. Search in the native groupings follows their archive filter.
- The fallback list supports Workspaces and Status grouping. Dragging in fallback Workspaces switches to manual order within the group.
- Workspaces uses the host’s five-idle-session quota and resets it on closing a group. Status sections retain their revealed count while mounted.
- The nested layer lists subagent sessions. The session hover card counts running or stopping background jobs owned by the session or its direct subagents. Scheduled reminders are excluded from the count.
- A Session shows five nested rows at a time, so delegations beyond them are reachable only from the host's own subagent menu in the session header.
- The collapsed rail shows the configured grouping shortcuts as icons.
- Web on macOS has been verified for search, view options, directory selection, and Workspace group reordering. Session drag-and-drop, the Desktop app and its system directory picker, and non-macOS platforms remain unverified in a live host.

## Development

```sh
cd plugins/dsh-sidebar-plus
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

`npm test` builds the real Client bundle and runs the interaction, model, motion, and mirror suites. Sources: the Client half in `src/client.tsx` with its projection, motion, and mirror helpers beside it, and regression checks in `tests/`.

## Links

- [CHANGELOG.md](CHANGELOG.md) — release notes.
- [Issues](https://github.com/Vamdawn/ai-forge/issues) — bug reports and questions.
- [Repository release rules](https://github.com/Vamdawn/ai-forge/blob/main/docs/versioning-and-release.md) — how versions and tags are cut.
- [LICENSE](LICENSE) — MIT.
