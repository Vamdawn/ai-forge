# Changelog

English | [简体中文](CHANGELOG.zh-CN.md)

All notable changes to this asset are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.9.0] - 2026-12-18

### Added

- Choose Dot style (default) or Ring icon style for the four session states, or customize them independently with live previews and saved choices. Waiting includes an orange solid dot and an orange dot with a static ring. Sidebar Plus rows, search results, and hover cards share the selection.

### Fixed

- Align icon previews in the settings page and keep all dropdowns the same width, including when a longer icon name is selected.

## [0.8.4] - 2026-12-16

### Fixed

- Expand the Cordis peer dependency range to include the `4.2.1` runtime bundled with DeepSeek Harness Desktop.

## [0.8.3] - 2026-12-16

### Fixed

- Show finished sessions with unseen results in Done as soon as the turn ends, even while background jobs continue. The hover card shows the active job count separately.

## [0.8.2] - 2026-12-14

### Fixed

- Restore the compact More button in Status session rows on DeepSeek Harness Desktop 0.3.0-rc.1.

## [0.8.1] - 2026-11-17

### Changed

- Publish this version through npm Trusted Publishing and verify the registry tarball before tagging the release.

## [0.8.0] - 2026-11-17

### Changed

- Status session rows now follow Workspaces for compact timestamps, waiting labels, pin indicators, and row actions. The shared menu restores host actions such as pinning and renaming, and the hover card shows live session details with a copyable title.
- Long Status titles scroll at the same speed as Workspaces and fade at the clipped edges. With reduced motion enabled, hovering reveals the end immediately.

## [0.7.0] - 2026-11-16

### Added

- Choose Status alongside the three native groupings in View options. All four share a toolbar, and Sidebar Plus settings let you choose and reorder up to two grouping shortcuts.

### Fixed

- Remove the toolbar divider and align the first Status heading with the first Workspaces row using the same gap.

## [0.6.0] - 2026-11-16

### Changed

- Reuse the official Workspaces browser and its view store. Its view options, search, grouping, ordering, archive filtering, folder actions, dialogs, and third-party decorations are available alongside the enhanced Status tab.
- Status groups use semibold headings aligned with the leading Session icon column, with more space between groups. All Status groups stay open and load 50 rows at a time. Subagent rows show tree connectors, and unseen completed Sessions use green dots again.
- Split Status into Working, Waiting, Done, and Idle so unseen results no longer mix with read history. Running/stopping background jobs and child work keep the parent active, human requests take precedence, and every Status section opens with 50 rows per reveal step.
- Align Workspaces row sizes, title truncation, hover controls, selected styling, and collapse resets with the shipped browser. Workspace removal now opens the host modal, keeping its confirmation out of the session list.

### Fixed

- Prevent accidental text selection when dragging across Status group headings.
- Returning to Workspaces keeps search closed until the next request. On narrow sidebars, the tabs sit above the host toolbar so all controls stay clickable.

## [0.5.0] - 2026-11-13

### Changed

- The package ships as `@vamdawn/dsh-sidebar-plus` in place of `@vamdawn/dsh-astrolabe`, so its name now states what it changes: the session sidebar. The directory, the plugin id, the persisted view key, and the plugin's own locale and slot namespaces move with it, so a saved section expansion and manual order start fresh once.

## [0.4.0] - 2026-10-17

### Changed

- Every section with rows to spare now carries one fold control instead of up to three: its label promises the rows that press will reveal, its last press takes the remainder whole, and only a fully revealed section offers to fold back. The label no longer counts what the section is still hiding — which promised more rows than one press delivered — and the control is drawn to match the shipped browser's own overflow button instead of as a centred button.
- The README documents the upgrade path it was missing: a `0.x` version range does not cross the minor, so moving onto a newer release takes an explicit `dsh plugin --profile <profile> add`. Its status line also no longer claims an older version than the package.

## [0.3.0] - 2026-10-16

### Changed

- Mark the Working section with the host's own still loading arc instead of a second copy of the animated loader its rows carry, so a collapsed section no longer keeps spinning.

## [0.2.0] - 2026-10-16

### Added

- Publish a Simplified Chinese README (`README.zh-CN.md`) next to the English one, and ship it in the package.
- Publish a Simplified Chinese changelog (`CHANGELOG.zh-CN.md`) next to the English one, and ship it in the package.

### Changed

- Rewrite the README around install, usage, limitations, and development. The slot-contract implementation notes, the route trade-off analysis, the source map, and the dated verification narrative are no longer part of it.
- Mark a Session row only where it needs attention: waiting on you, working — its own turn or a delegation it started — or a completed turn you have not opened. The working marks use the shipped ongoing loader, blank and idle rows keep the leading cell empty, and the separate unread dot beside the title is gone.
- Show the nested subagent layer while a Session is working, has a delegation running, or owes a look, instead of leaving it listed once everything stopped. Each row is titled by its delegation label, prints its own last-activity time, and carries the loader only while it runs; five rows show at a time, and a running delegation is never the one left out.
- Add the Workspace name, directory, and creation time to a Session's hover card: the three facts the shipped sidebar prints for a Workspace.

## [0.1.0] - 2026-10-16

### Added

- Experimental tabbed sidebar for DeepSeek Harness, grouping Sessions by Workspace or status (Needs input, Working, Completed), with a shared Pinned section and nested subagent Sessions.
- Collapsible sections, persisted viewing preferences, five-idle-session Workspace quotas, and incremental reveal of completed Sessions. Empty Workspace headers remain available for management.
- Inline search across Session titles, Workspace names, and conversation content, with snippets, capped results, loading states, and archived-session restoration. Search uses the host’s configured shortcut and expands a collapsed sidebar before focusing.
- Native directory picking to add Workspaces and start a Session, plus Workspace rename and remove actions. Removing a Workspace registration retains its directory and Session logs.
- Compatible host and third-party Session menu actions are mirrored into the sidebar, including pin/unpin and archive.
- Same-group Session drag ordering and Workspace drag ordering, with persisted manual order. Pinned and status sections retain their own ordering rules.
- Short automatic position transitions, including nearby cross-group moves and fades for distant or hidden destinations. Consecutive updates replace the active animation; dragging and open menus hold ordering and visible rows stable. Scrolling and reduced-motion preferences cancel movement.
- Current-session highlighting, pending-input indicators, title hover cards, relative times, a collapsed rail, keyboard navigation, and Chinese/English copy.

### Fixed

- Replaced menu and directory-picker registrations are mirrored even when their IDs and order remain unchanged; released hosts clean up mirrored entries.
- New search queries immediately discard old content matches. Metadata matches retain snippets and sort by recent activity; restore failures remain actionable and show an inline error.
- Row action keyboard events no longer open their parent Session; rename ignores Enter during IME composition.
- Cross-group Session drops are rejected, and Ungrouped does not attempt to reorder a nonexistent Workspace.
- Hover controls retain row height and timestamp alignment. Reordering dismisses outdated hover cards, and interrupted animations leave no interactive visual clones.
- Workspace grouping indexes Session rows and reuses projections instead of repeatedly scanning all Sessions.

See [README.md](README.md#limitations) for known limitations.
