import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { SlotCore } from '@deepseek-ai/dsh-client-ui-slots';

const source = await readFile(new URL('../dist/client.js', import.meta.url), 'utf8');
const primitives = new Proxy({}, { get: (_, name) => {
  if (name === 'Menu') return ({ anchor, open, children }) => React.createElement('div', null, anchor, open ? children : null);
  if (name === 'Tooltip') return ({ children }) => children;
  if (name === 'HoverCard') return ({ anchor, content, ...props }) =>
    React.createElement('div', { 'data-hover-card': true, ...props }, anchor, content);
  if (name === 'relativeTime') return () => ({ unit: 'minutes', n: 5 });
  if (name === 'Modal') return ({ open, title, description, children, footer, onClose }) => open
    ? React.createElement('div', { role: 'dialog', 'aria-label': title, onClose }, description, children, footer) : null;
  if (name === 'StateDot') return ({ state }) => React.createElement('span', { className: 'dwt-state-dot', 'data-state': state });
  // Tag product icons with their export name: a mark is only meaningful if the
  // test can tell which glyph it drew.
  if (typeof name === 'string' && name.startsWith('Icon')) return props => React.createElement('span', { ...props, 'data-icon': name });
  return ({ children, ...props }) => React.createElement(name === 'Button' || name === 'MenuItemButton' ? 'button' : 'span', props, children);
} });
const summary = (id, updatedAt = 1) => ({ title: id, displayTitle: id, updatedAt, running: false, blank: false, retainedBy: {} });
const workspace = (id, sessionIds) => ({ workspaceId: id, title: id, path: `/${id}`, sessionIds });
const keyEvent = (target = {}) => ({ key: 'Enter', target, currentTarget: {}, preventDefault() {}, nativeEvent: { isComposing: false } });

async function mount(t, overrides = {}, setupSlots = () => {}, browser = {}) {
  let plugin;
  const cleanups = [];
  const store = (initial, options) => {
    const key = options?.persist?.name;
    let value = browser.persisted?.get(key) ?? initial;
    const listeners = new Set();
    return { getSnapshot: () => value, set: next => { value = next; if (key) browser.persisted?.set(key, next); for (const listener of listeners) listener(); }, subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); } };
  };
  runInNewContext(source, {
    window: { __ModuleLoader__: { load: value => { plugin = value; } }, setTimeout, clearTimeout, ...browser.window },
    document: { createElement: () => ({ remove() {} }), head: { append() {} }, addEventListener() {}, removeEventListener() {} },
    Error, AbortController, setTimeout, clearTimeout, setInterval, clearInterval,
  });
  const client = plugin.factory(id => {
    if (id === 'react') return React;
    if (id === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
    if (id === '@deepseek-ai/dsh-client-store') return { createSnapshotStore: store, defineStore: options => options };
    throw new Error(`Unexpected import: ${id}`);
  });
  const slots = new SlotCore();
  slots.register({ name: 'root', children: {
    'sidebar.workspaces': { kind: 'single', scope: 'root' },
    'settings.section': { kind: 'list', scope: 'root' },
  } }, () => null);
  setupSlots(slots, store);
  const ctx = {
    slots: Object.assign(slots, { inject: (_, callback) => { cleanups.push(callback()); } }),
    effect: callback => { cleanups.push(callback()); },
    locale: { register: () => () => {} },
    shortcuts: { platform: 'macos', catalog: store([]) },
    jobs: { state: store({ rows: {}, observed: {} }), watchRows: () => () => {} },
  };
  client.apply(ctx);
  const entry = slots.entriesOfSlot('sidebar.workspaces')[0];
  const injected = entry.inject();
  const useSource = source => React.useSyncExternalStore(source.subscribe, source.getSnapshot);
  const props = {
    wide: true, expandSidebar() {}, t: key => key, openSession() {}, startSession() {},
    unarchiveSession: async () => {}, insertWorkspaceBefore: async () => {},
    createWorkspace: async () => ({ workspaceId: 'created' }), searchSessions: async () => ({ items: [], hasMore: false }),
    renameWorkspace: async () => {}, deleteWorkspace: async () => {}, renderSlot: () => null,
    useDirectoryFlow: () => false, useNativeBrowser: () => false,
    useSearchRequest: () => useSource(injected.hooks.searchRequest),
    useAddRequest: () => useSource(injected.hooks.addRequest),
    useGroupingPreferences: () => useSource(injected.hooks.groupingPreferences),
    useStatusIcons: selector => selector(useSource(injected.hooks.statusIcons)),
    useNativeView: () => null,
    useNativeSessionRow: () => useSource(injected.hooks.nativeSessionRow),
    selectGrouping: injected.selectGrouping, setNativeOrder: injected.setNativeOrder,
    setNativeArchiveFilter: injected.setNativeArchiveFilter,
    useShortcuts: () => [],
    useJobs: () => ({ rows: {}, observed: {} }), watchJobRows: () => () => {},
    useSessions: () => ({ ids: ['a', 'b'], byId: { a: summary('a'), b: summary('b', 2) }, phase: 'ready' }),
    useSessionStatus: () => new Map(),
    useWorkspaces: () => ({ items: [workspace('one', ['a']), workspace('two', ['b'])], pinnedSessionIds: [], archivedSessionIds: [] }),
    useStore: () => ({ orderBy: 'updated', sessionOrder: {}, groupExpansion: { 'workspaces:one': true, 'workspaces:two': true } }),
    actions: { setSessionOrder() {}, setOrderBy() {}, setGroupExpanded() {} }, ...overrides,
  };
  let renderer;
  await act(async () => { renderer = create(React.createElement(entry.component, props), { createNodeMock: browser.createNodeMock }); });
  t.after(() => { act(() => renderer.unmount()); cleanups.reverse().forEach(dispose => dispose?.()); });
  return { renderer, props, settings: slots.entriesOfSlot('settings.section')[0].inject(), update: async () => { await act(async () => renderer.update(React.createElement(entry.component, props))); } };
}

const findClass = (renderer, className) => renderer.root.findAll(node => node.props.className === className && typeof node.type === 'string');
const statusMarks = (renderer, state) => findClass(renderer, 'dwt-status-mark').filter(node => node.props['data-state'] === state);
const rowMarks = (renderer, state) => findClass(renderer, 'dwt-row-mark').flatMap(row =>
  row.findAll(node => node.type === 'span' && node.props.className === 'dwt-status-mark' && node.props['data-state'] === state));

test('Status reveals long titles at 30 pixels per second with fades on the clipped sides', async t => {
  const title = { clientWidth: 110, scrollWidth: 200, scrollLeft: 0, dataset: {} };
  const frames = new Map();
  let sequence = 0;
  const tick = now => {
    const [id, callback] = frames.entries().next().value;
    frames.delete(id);
    callback(now);
  };
  const { renderer } = await mount(t, {}, undefined, {
    window: {
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      requestAnimationFrame: callback => { frames.set(++sequence, callback); return sequence; },
      cancelAnimationFrame: id => frames.delete(id),
    },
    createNodeMock: element => element.props.className === 'dwt-row-title' ? title : null,
  });
  await openStatusTab(renderer);
  const row = findClass(renderer, 'dwt-row')[0];
  row.props.onPointerEnter({ pointerType: 'mouse' });
  tick(100);
  assert.equal(title.scrollLeft, 0);
  assert.deepEqual(title.dataset, { titleClipped: '' });
  tick(1100);
  assert.equal(title.scrollLeft, 30);
  assert.deepEqual(title.dataset, { titleScrolled: '', titleClipped: '' });
  tick(3100);
  assert.equal(title.scrollLeft, 90);
  assert.deepEqual(title.dataset, { titleScrolled: '' });
  assert.equal(frames.size, 0);

  row.props.onPointerLeave();
  assert.equal(title.scrollLeft, 0);
  assert.deepEqual(title.dataset, {});
  row.props.onPointerEnter({ pointerType: 'mouse' });
  assert.equal(frames.size, 1);
  row.props.onPointerLeave();
  assert.equal(frames.size, 0);
});

test('Status reveals the end immediately with reduced motion and skips tiny overflows', async t => {
  const title = { clientWidth: 110, scrollWidth: 200, scrollLeft: 0, dataset: {} };
  const { renderer } = await mount(t, {}, undefined, {
    window: {
      matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
      requestAnimationFrame: () => assert.fail('reduced motion must not schedule scrolling frames'),
    },
    createNodeMock: element => element.props.className === 'dwt-row-title' ? title : null,
  });
  await openStatusTab(renderer);
  const row = findClass(renderer, 'dwt-row')[0];
  row.props.onPointerEnter({ pointerType: 'touch' });
  assert.equal(title.scrollLeft, 0);
  row.props.onPointerEnter({ pointerType: 'mouse' });
  assert.equal(title.scrollLeft, 90);
  assert.deepEqual(title.dataset, { titleScrolled: '' });
  row.props.onPointerLeave();
  assert.equal(title.scrollLeft, 0);
  assert.deepEqual(title.dataset, {});

  title.scrollWidth = title.clientWidth + 8;
  row.props.onPointerEnter({ pointerType: 'mouse' });
  assert.equal(title.scrollLeft, 0);
  assert.deepEqual(title.dataset, {});
});

test('native and Status lists share the same toolbar and directory flow', async t => {
  const calls = [];
  const { renderer } = await mount(t, {
    useNativeBrowser: () => true,
    renderSlot: (key, owner) => { calls.push([key, owner]); return null; },
  });
  assert.ok(calls.some(([key, owner]) => key === 'sidebar-plus.nativeWorkspaces' && owner.wide === true));
  assert.equal(findClass(renderer, 'dwt-native-host').length, 1);
  assert.equal(findClass(renderer, 'dwt-group').length, 0);
  const header = findClass(renderer, 'dwt-head')[0];
  assert.equal(findClass(renderer, 'dwt-iconbutton').length, 2, 'the common toolbar supplies search and view options');
  assert.ok(calls.some(([key]) => key === 'sidebar-plus.directoryFlow'));

  await openStatusTab(renderer);
  assert.equal(findClass(renderer, 'dwt-head')[0], header);
  assert.equal(findClass(renderer, 'dwt-native-host').length, 0);
  assert.equal(findClass(renderer, 'dwt-status-title').length, 1);
  assert.equal(findClass(renderer, 'dwt-row').length, 2);
  await act(async () => findClass(renderer, 'dwt-tabs')[0].props.onKeyDown({ key: 'Home', preventDefault() {} }));
  assert.equal(findClass(renderer, 'dwt-native-host').length, 1);
  assert.equal(findClass(renderer, 'dwt-group').length, 0);
});

test('keyboard activation of row controls does not navigate the parent session', async t => {
  const opened = [];
  const { renderer } = await mount(t, { openSession: id => opened.push(id) });
  const row = findClass(renderer, 'dwt-row')[0];
  act(() => row.props.onKeyDown(keyEvent()));
  assert.deepEqual(opened, []);
});

test('cross-workspace drops do not write a foreign session into saved ordering', async t => {
  const writes = [];
  const { renderer } = await mount(t, { actions: { setSessionOrder: (...args) => writes.push(args), setOrderBy() {} } });
  const event = { dataTransfer: { setData() {} }, preventDefault() {}, clientY: 1, currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 10 }) } };
  act(() => findClass(renderer, 'dwt-row')[0].props.onDragStart(event));
  act(() => findClass(renderer, 'dwt-row')[1].props.onDrop(event));
  assert.equal(writes.length, 0);
});

test('new query immediately discards previous content hits, including after a failed request', async t => {
  const { renderer } = await mount(t, { searchSessions: async query => {
    if (query === 'first') return { items: [{ sessionId: 'a', snippet: 'old result' }], hasMore: false };
    throw new Error('offline');
  } });
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.open').props.onClick());
  const change = async value => { await act(async () => findClass(renderer, 'dwt-search')[0].props.onChange({ target: { value } })); };
  await change('first');
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 280)); });
  assert.equal(findClass(renderer, 'dwt-hit').length, 1);
  await change('second');
  assert.equal(findClass(renderer, 'dwt-hit').length, 0);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 280)); });
  assert.equal(findClass(renderer, 'dwt-hit').length, 0);
});

test('directory adoption starts a session in the created workspace', async t => {
  let flow;
  const started = [];
  await mount(t, { startSession: id => started.push(id), renderSlot: (name, owner) => { if (name === 'sidebar-plus.directoryFlow') flow = owner; return null; } });
  await act(async () => flow.onPicked('/new'));
  assert.deepEqual(started, ['created']);
});

/** One parent above `children` (`[id, label, updatedAt]`), running unless told otherwise. */
const nested = (children, parentRunning = true) => ({
  list: {
    ids: ['p'],
    phase: 'ready',
    byId: {
      p: { ...summary('p'), running: parentRunning },
      ...Object.fromEntries(children.map(([id, , updatedAt]) => [id, { ...summary(id, updatedAt), origin: 'subagent' }])),
    },
    projectionsBySession: { p: { values: { subagentCatalog: children.map(([id, label]) => ({
      id, createdAt: 1, mode: 'continuable', label,
    })) } } },
  },
  workspaces: { items: [workspace('one', ['p'])], pinnedSessionIds: [], archivedSessionIds: [] },
});

test('a nested list keeps every running row and fills the rest to five', async t => {
  const { list, workspaces } = nested([
    ['r1', 'Running one', 90], ['r2', 'Running two', 89], ['r3', 'Running three', 88],
    ['s1', 'Stopped one', 80], ['s2', 'Stopped two', 79], ['s3', 'Stopped three', 78],
  ]);
  const { renderer } = await mount(t, {
    useSessions: () => list,
    useWorkspaces: () => workspaces,
    useSessionStatus: () => new Map(['r1', 'r2', 'r3'].map(id => [id, { running: true }])),
  });
  assert.deepEqual(findClass(renderer, 'dwt-child-title').map(node => node.children.join('')),
    ['Running one', 'Running two', 'Running three', 'Stopped one', 'Stopped two']);
  assert.equal(findClass(renderer, 'dwt-more').length, 0);
});

test('a nested row carries the loader only while it runs, plus its own time', async t => {
  const { list, workspaces } = nested([['c1', 'Running child', 100], ['c2', 'Stopped child', 200]]);
  const { renderer } = await mount(t, {
    useSessions: () => list,
    useWorkspaces: () => workspaces,
    useSessionStatus: () => new Map([['c1', { running: true }]]),
  });
  assert.deepEqual(findClass(renderer, 'dwt-child-title').map(node => node.children.join('')),
    ['Stopped child', 'Running child']);
  // Only the nested rows' own marks: the parent row carries the working
  // aggregate that this child gives it.
  assert.deepEqual(findClass(renderer, 'dwt-child').flatMap(row => row
    .findAll(node => node.props.className === 'dwt-status-mark' && typeof node.type === 'string'))
    .map(node => node.props['data-state']), ['idle', 'running']);
  assert.equal(rowMarks(renderer, 'idle')[0].children.length, 0);
  assert.deepEqual(findClass(renderer, 'dwt-child-time').map(node => node.children.join('')), ['time.day', 'time.day']);
});

test('a Session row marks only what needs attention, keeping the leading cell', async t => {
  const { renderer } = await mount(t, {
    useSessions: () => ({ ids: ['run', 'done', 'wait', 'idle'], phase: 'ready', byId: {
      run: { ...summary('run'), running: true },
      done: summary('done'),
      wait: summary('wait'),
      idle: summary('idle'),
    } }),
    useWorkspaces: () => ({ items: [workspace('one', ['run', 'done', 'wait', 'idle'])], pinnedSessionIds: [], archivedSessionIds: [] }),
    useSessionStatus: () => new Map([
      ['done', { completionUnread: true }],
      ['wait', { pendingInteraction: { kind: 'question' } }],
    ]),
  });
  assert.equal(rowMarks(renderer, 'running')[0].props['data-style'], 'pulse');
  assert.equal(rowMarks(renderer, 'done')[0].props['data-style'], 'dot');
  assert.equal(rowMarks(renderer, 'waiting')[0].props['data-style'], 'dot');
  assert.equal(rowMarks(renderer, 'idle')[0].children.length, 0);
  assert.equal(findClass(renderer, 'dwt-row-mark').length, 4);
});

test('Status uses plain headings, ignores saved collapse state and clears acknowledged unread marks', async t => {
  let unread = true;
  const groupExpansion = { 'status:running': false, 'status:input': false, 'status:done': false, 'status:idle': false, 'status:__pinned__': false };
  const { renderer, update } = await mount(t, {
    useSessions: () => ({ ids: ['run', 'wait', 'done', 'idle', 'pin'], phase: 'ready', byId: Object.fromEntries(
      ['run', 'wait', 'done', 'idle', 'pin'].map(id => [id, summary(id)])) }),
    useWorkspaces: () => ({ items: [], archivedSessionIds: [], pinnedSessionIds: ['pin'] }),
    useSessionStatus: () => new Map([['run', { running: true }], ['wait', { pendingInteraction: { kind: 'question' } }], ['done', { completionUnread: unread }]]),
    useStore: () => ({ orderBy: 'updated', sessionOrder: {}, groupExpansion }),
  });
  await openStatusTab(renderer);
  const headings = () => findClass(renderer, 'dwt-status-title');
  assert.equal(headings().length, 5);
  assert.ok(headings().every(node => node.type === 'h3' && node.props.onClick === undefined && node.props['aria-expanded'] === undefined));
  assert.equal(findClass(renderer, 'dwt-group-header').length, 0);
  assert.equal(findClass(renderer, 'dwt-group-mark').length, 0);
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.equal(rowMarks(renderer, 'done').length, 1);

  unread = false;
  await update();
  assert.equal(headings().length, 4);
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.equal(rowMarks(renderer, 'done').length, 0);
});

test('the Working section has no icon, leaving the loader to the rows', async t => {
  const { renderer } = await mount(t, {
    useSessions: () => ({ ids: ['run'], phase: 'ready', byId: { run: { ...summary('run'), running: true } } }),
    useWorkspaces: () => ({ items: [workspace('one', ['run'])], pinnedSessionIds: [], archivedSessionIds: [] }),
  });
  act(() => findClass(renderer, 'dwt-tab')[1].props.onClick());
  assert.equal(findClass(renderer, 'dwt-group-mark').length, 0);
  const row = findClass(renderer, 'dwt-row-mark')[0];
  assert.deepEqual(row.findAll(node => node.props.className === 'dwt-status-mark').map(node => node.props['data-state']),
    ['running']);
});

test('running icon defaults to pulse and changes across rows, hover cards and search', async t => {
  const { list, workspaces } = nested([['c1', 'Running child', 100]]);
  const persisted = new Map();
  const overrides = {
    useSessions: () => list,
    useWorkspaces: () => workspaces,
    useSessionStatus: () => new Map([['c1', { running: true }]]),
  };
  const { renderer, settings } = await mount(t, overrides, undefined, { persisted });
  await openStatusTab(renderer);
  const marks = () => statusMarks(renderer, 'running');
  assert.ok(marks().length >= 3, 'parent, child and hover card');
  assert.ok(marks().every(node => node.props['data-style'] === 'pulse'));
  for (const style of ['native', 'ring', 'dots', 'pulse']) {
    await act(async () => settings.setStatusIcon('running', style));
    assert.ok(marks().every(node => node.props['data-style'] === style));
  }
  await act(async () => settings.setStatusIcon('running', 'ring'));
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.open').props.onClick());
  await act(async () => findClass(renderer, 'dwt-search')[0].props.onChange({ target: { value: 'p' } }));
  assert.ok(findClass(renderer, 'dwt-hit').length > 0);
  assert.ok(marks().length > 0);
  assert.ok(marks().every(node => node.props['data-style'] === 'ring'));
  const restored = await mount(t, overrides, undefined, { persisted });
  assert.ok(statusMarks(restored.renderer, 'running').length > 0);
  assert.ok(statusMarks(restored.renderer, 'running').every(node => node.props['data-style'] === 'ring'));
  await act(async () => restored.settings.setStatusIcon('running', 'unknown'));
  assert.ok(statusMarks(restored.renderer, 'running').every(node => node.props['data-style'] === 'pulse'));
});

test('presets and custom icons apply to every session state in rows, cards and search', async t => {
  const ids = ['run', 'wait', 'done', 'idle'];
  const persisted = new Map([['dsh-sidebar-plus/running-icon', 'native']]);
  const overrides = {
    useSessions: () => ({ ids, phase: 'ready', byId: Object.fromEntries(ids.map(id => [id, summary(id)])) }),
    useWorkspaces: () => ({ items: [workspace('one', ids)], pinnedSessionIds: [], archivedSessionIds: [] }),
    useSessionStatus: () => new Map([
      ['run', { running: true }],
      ['wait', { running: true, pendingInteraction: { kind: 'question' } }],
      ['done', { completionUnread: true }],
    ]),
  };
  const { renderer, settings } = await mount(t, overrides, undefined, { persisted });
  await openStatusTab(renderer);
  const expectStyles = (target, styles) => {
    for (const [state, style] of Object.entries(styles)) {
      const marks = statusMarks(target, state);
      assert.ok(marks.length > 0, state);
      assert.ok(marks.every(node => node.props['data-style'] === style), state);
    }
  };
  expectStyles(renderer, { running: 'native', waiting: 'dot', done: 'dot', idle: 'empty' });
  await act(async () => settings.setIconPreset('rings'));
  expectStyles(renderer, { running: 'ring', waiting: 'warning', done: 'check-circle', idle: 'empty' });
  await act(async () => settings.setStatusIcon('waiting', 'halo'));
  await act(async () => settings.setStatusIcon('done', 'check'));
  await act(async () => settings.setStatusIcon('idle', 'hollow'));
  const custom = { running: 'ring', waiting: 'halo', done: 'check', idle: 'hollow' };
  expectStyles(renderer, custom);
  assert.ok(statusMarks(renderer, 'waiting').every(node =>
    node.findAllByType('circle').some(circle => circle.props.className === 'dwt-waiting-halo')));
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.open').props.onClick());
  await act(async () => findClass(renderer, 'dwt-search')[0].props.onChange({ target: { value: 'one' } }));
  assert.equal(findClass(renderer, 'dwt-hit').length, 4);
  expectStyles(renderer, custom);
  const restored = await mount(t, overrides, undefined, { persisted });
  expectStyles(restored.renderer, custom);
  await act(async () => restored.settings.setIconPreset('dots'));
  expectStyles(restored.renderer, { running: 'pulse', waiting: 'dot', done: 'dot', idle: 'empty' });
});

test('the hover card prints the Workspace the Session is accounted to', async t => {
  const { renderer } = await mount(t, {
    useWorkspaces: () => ({ items: [{
      workspaceId: 'one', title: 'ai-forge', path: '/repo/ai-forge',
      createdAt: '2026-10-16T06:05:00.000Z', sessionIds: ['a'],
    }], pinnedSessionIds: [], archivedSessionIds: [] }),
  });
  await act(async () => findClass(renderer, 'dwt-row')[0]
    .props.onMouseEnter({ currentTarget: { getBoundingClientRect: () => ({ top: 0, right: 10 }) } }));
  assert.deepEqual(findClass(renderer, 'dwt-card-meta').map(node => node.children.join('')),
    ['ai-forge · status.idle · time.day']);
  assert.deepEqual(findClass(renderer, 'dwt-card-path').map(node => node.children.join('')), ['/repo/ai-forge']);
  assert.deepEqual(findClass(renderer, 'dwt-card-created').map(node => node.children.join('')), ['card.created']);
});

test('a pinned Status row uses compact time and previews its completed session with the native card', async t => {
  const { renderer } = await mount(t, {
    useSessions: () => ({ ids: ['a', 'b'], byId: { a: { ...summary('a'), cwd: '/repo/session' },
      b: { ...summary('b'), title: undefined, displayTitle: 'Workspace fallback' } }, phase: 'ready' }),
    useSessionStatus: () => new Map([['a', { completionUnread: true }]]),
    useWorkspaces: () => ({ items: [workspace('one', ['a'])], pinnedSessionIds: ['a'], archivedSessionIds: [] }),
    t: (key, values) => key === 'time.compact.minutes' ? `${values.n}分钟`
      : key === 'time.ago' ? `${values.time}前` : key,
  });
  await openStatusTab(renderer);
  const row = findClass(renderer, 'dwt-row')[0];
  assert.equal(row.findByProps({ 'aria-label': 'row.pinned' }).props.role, 'img');
  assert.equal(row.findByProps({ className: 'dwt-trailing' }).children.join(''), '5分钟');
  const cards = renderer.root.findAllByProps({ 'data-hover-card': true });
  const [card, untitled] = cards;
  assert.equal(card.props.openDelayMs, 800);
  assert.equal(card.props.copyText, 'a');
  const text = nodes => nodes.map(node => typeof node === 'string' ? node : text(node.children)).join(' ');
  assert.match(text(card.children), /\/repo\/session/);
  assert.match(text(card.children), /5分钟前/);
  assert.match(text(card.children), /status\.completed/);
  assert.equal(untitled.props.copyText, undefined);
  assert.match(text(untitled.children), /row\.untitled/);
});

test('Status opens the host session menu and rename dialog from the row', async t => {
  const menus = [];
  const renames = [];
  const opened = [];
  let active;
  const showMenu = target => {
    menus.push([target.kind, target.value.sessionId]);
    active.set(target);
  };
  const { renderer } = await mount(t, {
    openSession: id => opened.push(id),
    useContextMenu: () => ({
      getTriggerProps: (target, handlers) => ({ ...handlers, onContextMenu: () => showMenu(target) }),
    }),
    renderFactorySlot: (name, { target, label, size, className }) => {
      assert.equal(name, 'contextMenu.button');
      assert.equal(size, 'row', 'current hosts use the row variant for compact styling');
      assert.equal(className, 'dwt-trigger', 'older hosts use the supplied class');
      return React.createElement('button', { 'aria-label': label, onClick: () => showMenu(target) });
    },
    useSessionAccess: id => id === 'a',
  }, (slots, store) => {
    active = store(null);
    slots.register({ name: 'sidebar.workspaces', children: {
      'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' },
    }, inject: () => ({
      requestSessionRename: (...args) => renames.push(args),
      hooks: { workspaceShortcuts: store({ searchRequest: 0 }), contextMenuTarget: active },
    }) }, () => null);
  });
  await openStatusTab(renderer);
  const row = id => findClass(renderer, 'dwt-row').find(node => node.props['data-motion-id'] === id);
  await act(async () => row('a').findByProps({ 'aria-label': 'row.sessionMenu' }).props.onClick());
  assert.equal(row('a').props['data-menu'], 'open');
  assert.ok(renderer.root.findAllByProps({ 'data-hover-card': true }).some(node => node.props.copyText === 'a' && node.props.disabled));
  await act(async () => row('b').props.onContextMenu());
  assert.deepEqual(menus, [['session', 'a'], ['session', 'b']]);
  await act(async () => row('a').findByProps({ className: 'dwt-row-title' }).props.onDoubleClick({ stopPropagation() {} }));
  assert.deepEqual(renames, [['a', 'a']]);
  assert.equal(row('b').findByProps({ className: 'dwt-row-title' }).props.onDoubleClick, undefined);
  assert.equal(row('a').props.draggable, undefined);
  assert.deepEqual(opened, []);
});

test('the blank New Session row carries no mark', async t => {
  const { renderer } = await mount(t, {
    useSessions: () => ({ ids: ['blank'], phase: 'ready', byId: {
      blank: { ...summary('blank'), blank: true, retainedBy: { mainView: 1 } },
    } }),
    useWorkspaces: () => ({ items: [workspace('one', ['blank'])], pinnedSessionIds: [], archivedSessionIds: [] }),
  });
  assert.equal(findClass(renderer, 'dwt-row').length, 1);
  assert.equal(findClass(renderer, 'dwt-state-dot').length, 0);
  assert.equal(findClass(renderer, 'dwt-status-mark').length, 0);
  assert.equal(findClass(renderer, 'dwt-row-mark').length, 1);
});

test('failed restore stays actionable and reports the failure', async t => {
  const { renderer } = await mount(t, {
    useWorkspaces: () => ({ items: [], pinnedSessionIds: [], archivedSessionIds: ['a'] }),
    unarchiveSession: async () => { throw new Error('restore refused'); },
  });
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.open').props.onClick());
  await act(async () => findClass(renderer, 'dwt-search')[0].props.onChange({ target: { value: 'a' } }));
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.unarchive').props.onClick({ stopPropagation() {} }));
  assert.ok(renderer.root.findAll(node => node.props.role === 'alert').some(node => node.children.includes('restore refused')));
});

test('same-workspace drop saves the complete order, including quota-hidden rows', async t => {
  const writes = [];
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  const { renderer } = await mount(t, {
    useSessions: () => ({ ids, byId: Object.fromEntries(ids.map(id => [id, summary(id)])), phase: 'ready' }),
    useWorkspaces: () => ({ items: [workspace('one', ids)], pinnedSessionIds: [], archivedSessionIds: [] }),
    actions: { setSessionOrder: (account, order) => writes.push([account, [...order]]), setOrderBy() {} },
  });
  const event = { dataTransfer: { setData() {} }, preventDefault() {}, clientY: 9, currentTarget: { getBoundingClientRect: () => ({ top: 0, height: 10 }) } };
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  act(() => findClass(renderer, 'dwt-row')[0].props.onDragStart(event));
  act(() => findClass(renderer, 'dwt-row')[1].props.onDrop(event));
  assert.deepEqual(writes, [['one', ['b', 'a', 'c', 'd', 'e', 'f']]]);
});

test('a superseded request cannot overwrite the newest search results', async t => {
  const requests = [];
  const { renderer } = await mount(t, { searchSessions: (query, signal) => new Promise(resolve => requests.push({ query, signal, resolve })) });
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'search.open').props.onClick());
  const search = async value => {
    await act(async () => findClass(renderer, 'dwt-search')[0].props.onChange({ target: { value } }));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 280)); });
  };
  await search('first');
  await search('second');
  assert.equal(requests[0].signal.aborted, true);
  await act(async () => requests[1].resolve({ items: [{ sessionId: 'b', snippet: 'latest' }], hasMore: false }));
  await act(async () => requests[0].resolve({ items: [{ sessionId: 'a', snippet: 'stale' }], hasMore: false }));
  assert.deepEqual(findClass(renderer, 'dwt-hit-snippet').map(node => node.children.join('')), ['latest']);
});

test('the row itself still opens with Enter', async t => {
  const opened = [];
  const { renderer } = await mount(t, { openSession: id => opened.push(id) });
  const target = {};
  act(() => findClass(renderer, 'dwt-row')[0].props.onKeyDown({ ...keyEvent(target), currentTarget: target }));
  assert.deepEqual(opened, ['a']);
});

test('native search requests from the shadowed workspace browser reach Sidebar Plus', async t => {
  let requests;
  const { renderer } = await mount(t, {}, (slots, store) => {
    requests = store({ searchRequest: 0 });
    slots.register({ name: 'sidebar.workspaces',
      children: { 'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' } },
      inject: () => ({ hooks: { workspaceShortcuts: requests } }),
    }, () => null);
  });
  assert.equal(findClass(renderer, 'dwt-search').length, 0);
  await act(async () => requests.set({ searchRequest: 1 }));
  assert.equal(findClass(renderer, 'dwt-search').length, 1);
});


test('search bridge ignores other host actions and rebinds a replaced browser', async t => {
  let requests, oldRequests, replace;
  const { renderer } = await mount(t, {}, (slots, store) => {
    const register = () => {
      requests = store({ searchRequest: 0 });
      return slots.register({
        name: 'sidebar.workspaces',
        children: { 'sidebar.workspaces.directoryFlow': { kind: 'single', scope: 'root' } },
        inject: () => ({ hooks: { workspaceShortcuts: requests } }),
      }, () => null);
    };
    let dispose = register();
    replace = () => { oldRequests = requests; dispose(); dispose = register(); };
  });
  await act(async () => requests.set({ searchRequest: 0, addRequested: true }));
  assert.equal(findClass(renderer, 'dwt-search').length, 0);
  await act(async () => replace());
  await act(async () => oldRequests.set({ searchRequest: 1 }));
  assert.equal(findClass(renderer, 'dwt-search').length, 0);
  await act(async () => requests.set({ searchRequest: 1 }));
  assert.equal(findClass(renderer, 'dwt-search').length, 1);
});

test('host updates during drag keep targets stable and apply latest order on release', async t => {
  const { renderer, props, update } = await mount(t, {
    useWorkspaces: () => ({ items: [workspace('one', ['a', 'b'])], pinnedSessionIds: [], archivedSessionIds: [] }),
  });
  const ids = () => findClass(renderer, 'dwt-row').map(node => node.props['data-motion-id']);
  assert.deepEqual(ids(), ['b', 'a']);
  await act(async () => findClass(renderer, 'dwt-row')[0].props.onDragStart({ dataTransfer: { setData() {} } }));
  props.useSessions = () => ({ ids: ['a', 'b'], byId: { a: summary('a', 5), b: summary('b', 2) }, phase: 'ready' });
  await update();
  assert.deepEqual(ids(), ['b', 'a']);
  await act(async () => findClass(renderer, 'dwt-row')[0].props.onDragEnd());
  assert.deepEqual(ids(), ['a', 'b']);
});

test('an open row menu holds cross-group movement until it closes', async t => {
  const { renderer, props, update } = await mount(t);
  const menu = renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'row.menu');
  assert.ok(menu);
  await act(async () => menu.props.onClick());
  props.useWorkspaces = () => ({ items: [workspace('one', []), workspace('two', ['a', 'b'])], pinnedSessionIds: [], archivedSessionIds: [] });
  await update();
  const membership = () => findClass(renderer, 'dwt-group').map(group => group.findAll(node => node.props.className === 'dwt-row').map(row => row.props['data-motion-id']));
  assert.deepEqual(membership(), [['a'], ['b']]);
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'row.menu').props.onClick());
  assert.deepEqual(membership(), [[], ['b', 'a']]);
});


test('an idle transition during dragging cannot remove a quota-exempt target', async t => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  let running = true;
  const { renderer, update } = await mount(t, {
    useSessions: () => ({ ids, byId: Object.fromEntries(ids.map((id, i) => [id, summary(id, 10 - i)])), phase: 'ready' }),
    useWorkspaces: () => ({ items: [workspace('one', ids)], pinnedSessionIds: [], archivedSessionIds: [] }),
    useSessionStatus: () => new Map([['f', { running }]]),
  });
  const visible = () => findClass(renderer, 'dwt-row');
  assert.equal(visible().length, 6);
  await act(async () => visible()[5].props.onDragStart({ dataTransfer: { setData() {} } }));
  running = false;
  await update();
  assert.equal(visible().length, 6);
  await act(async () => visible()[5].props.onDragEnd());
  assert.equal(visible().length, 5);
});

/** Records the interpolation, so a fold label can be read back with its count. */
const counting = (key, params) => params?.n === undefined ? key : `${key}(${params.n})`;

/** `count` idle Sessions in one Workspace, newest first. */
const idleWorkspace = count => {
  const ids = Array.from({ length: count }, (_, index) => `s${index}`);
  return {
    t: counting,
    useSessions: () => ({ ids, byId: Object.fromEntries(ids.map((id, index) => [id, summary(id, 100 - index)])), phase: 'ready' }),
    useWorkspaces: () => ({ items: [workspace('one', ids)], pinnedSessionIds: [], archivedSessionIds: [] }),
    useStore: () => ({ orderBy: 'updated', sessionOrder: {}, groupExpansion: { 'workspaces:one': true, 'status:idle': true } }),
  };
};

/** `count` completed Sessions in the Status tab, with its Completed section open. */
const completedStatus = count => {
  const ids = Array.from({ length: count }, (_, index) => `s${index}`);
  return {
    t: counting,
    useSessions: () => ({ ids, byId: Object.fromEntries(ids.map((id, index) => [id, summary(id, 100 - index)])), phase: 'ready' }),
    useWorkspaces: () => ({ items: [], pinnedSessionIds: [], archivedSessionIds: [] }),
    useStore: () => ({ orderBy: 'updated', sessionOrder: {}, groupExpansion: { 'status:idle': true } }),
  };
};

/** Switch the browser to the Status tab. */
const openStatusTab = async renderer => act(async () => renderer.root
  .findAll(node => node.props.className === 'dwt-tab' && node.props['aria-label'] === 'tab.status')[0].props.onClick());

const foldLabels = renderer => findClass(renderer, 'dwt-more').map(node => node.children.join(''));
const foldPress = async renderer => act(async () => findClass(renderer, 'dwt-more')[0].props.onClick());

test('the fold control offers one direction at a time', async t => {
  const { renderer } = await mount(t, idleWorkspace(12));
  const button = () => findClass(renderer, 'dwt-more');
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.deepEqual(foldLabels(renderer), ['showMore(5)']);
  assert.equal(button()[0].props['aria-expanded'], false);
  // The shipped control is not one of the host Button's variants, so the fold
  // carries its own appearance and none of the Button classes.
  assert.equal(button()[0].props.className, 'dwt-more');
  assert.deepEqual(button()[0].props.size, undefined);

  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 10);
  assert.deepEqual(foldLabels(renderer), ['showMore(2)']);

  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 12);
  assert.deepEqual(foldLabels(renderer), ['showLess']);
  assert.equal(button()[0].props['aria-expanded'], true);

  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.deepEqual(foldLabels(renderer), ['showMore(5)']);
});

test('the fold label promises exactly the rows its press reveals', async t => {
  const { renderer } = await mount(t, completedStatus(179));
  await openStatusTab(renderer);
  const promised = [];
  let shown = findClass(renderer, 'dwt-row').length;
  assert.equal(shown, 50);
  while (foldLabels(renderer).length > 0) {
    const promise = Number(/^showMore\((\d+)\)$/.exec(foldLabels(renderer)[0])[1]);
    await foldPress(renderer);
    const next = findClass(renderer, 'dwt-row').length;
    assert.equal(next - shown, promise, `label promised ${promise}, the press revealed ${next - shown}`);
    promised.push(promise);
    shown = next;
  }
  assert.deepEqual(promised, [50, 50, 29]);
  assert.equal(shown, 179);
});

test('a remainder that fits in one step is taken whole', async t => {
  const { renderer } = await mount(t, idleWorkspace(7));
  assert.deepEqual(foldLabels(renderer), ['showMore(2)']);
  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 7);
  assert.deepEqual(foldLabels(renderer), ['showLess']);
});

test('Status loads 50 at a time and never offers to collapse revealed rows', async t => {
  const { renderer } = await mount(t, completedStatus(55));
  await openStatusTab(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 50);
  assert.deepEqual(foldLabels(renderer), ['showMore(5)']);
  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 55);
  assert.deepEqual(foldLabels(renderer), []);
});

test('a section whose rows all fit carries no fold control', async t => {
  const { renderer } = await mount(t, idleWorkspace(5));
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.deepEqual(foldLabels(renderer), []);
});

test('reopening a Workspace resets its idle quota like the shipped browser', async t => {
  let groupExpansion = { 'workspaces:one': true };
  const { renderer, update } = await mount(t, {
    ...idleWorkspace(12),
    useStore: () => ({ orderBy: 'updated', sessionOrder: {}, groupExpansion }),
  });
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  await foldPress(renderer);
  assert.equal(findClass(renderer, 'dwt-row').length, 10);

  groupExpansion = { 'workspaces:one': false };
  await update();
  assert.equal(findClass(renderer, 'dwt-row').length, 0);

  groupExpansion = { 'workspaces:one': true };
  await update();
  assert.equal(findClass(renderer, 'dwt-row').length, 5);
  assert.deepEqual(foldLabels(renderer), ['showMore(5)']);
});

test('workspace removal uses a modal and preserves the list while confirming', async t => {
  const deleted = [];
  const { renderer } = await mount(t, { deleteWorkspace: async id => deleted.push(id) });
  await act(async () => renderer.root.findAllByType('button').find(node => node.props['aria-label'] === 'ws.menu').props.onClick());
  await act(async () => renderer.root.findAllByType('button').find(node => node.children.includes('ws.delete')).props.onSelect());
  assert.equal(renderer.root.findAll(node => node.props.role === 'dialog').length, 1);
  assert.equal(findClass(renderer, 'dwt-confirm').length, 0);
  assert.equal(findClass(renderer, 'dwt-row').length, 2);
  await act(async () => renderer.root.findAllByType('button').find(node => node.children.includes('ws.delete')).props.onClick());
  assert.deepEqual(deleted, ['one']);
});

test('every Status bucket opens with 50 rows and reveals the remainder', async t => {
  for (const kind of ['running', 'input', 'done', 'idle', 'pinned']) {
    const options = completedStatus(55);
    const ids = options.useSessions().ids;
    const status = kind === 'running' ? { running: true }
      : kind === 'input' ? { pendingInteraction: { kind: 'question' } }
        : kind === 'done' ? { completionUnread: true } : {};
    const { renderer } = await mount(t, { ...options,
      useSessionStatus: () => new Map(ids.map(id => [id, status])),
      useWorkspaces: () => ({ items: [], archivedSessionIds: [], pinnedSessionIds: kind === 'pinned' ? ids : [] }),
    });
    await openStatusTab(renderer);
    assert.equal(findClass(renderer, 'dwt-row').length, 50, kind);
    assert.deepEqual(foldLabels(renderer), ['showMore(5)']);
    await foldPress(renderer);
    assert.equal(findClass(renderer, 'dwt-row').length, 55, kind);
  }
});

test('job roster watches survive list updates and release removed and unmounted Sessions', async t => {
  const started = [], released = [];
  const state = nested([['child', 'Task', 1]], false);
  const { renderer, props, update } = await mount(t, {
    useSessions: () => state.list,
    useWorkspaces: () => state.workspaces,
    watchJobRows: id => { started.push(id); return () => released.push(id); },
  });
  assert.deepEqual(started, ['p', 'child']);
  props.useSessions = () => ({ ...state.list });
  await update();
  assert.deepEqual(started, ['p', 'child']);
  assert.deepEqual(released, []);
  props.useWorkspaces = () => ({ ...state.workspaces, archivedSessionIds: ['p'] });
  await update();
  assert.deepEqual(released, ['p', 'child']);
  props.useWorkspaces = () => state.workspaces;
  await update();
  act(() => renderer.unmount());
  assert.deepEqual(released, ['p', 'child', 'p', 'child']);
});

test('Status shows completion and clears the unread mark while a background job continues', async t => {
  let jobs = { rows: { a: [{ owner: 'a', status: 'running' }] }, observed: {} };
  let status = { running: true, completionUnread: false };
  const list = { ids: ['a'], byId: { a: { ...summary('a'), running: true } }, phase: 'ready' };
  const { renderer, update } = await mount(t, {
    useSessions: () => list,
    useJobs: () => jobs,
    useSessionStatus: () => new Map([['a', status]]),
  });
  await openStatusTab(renderer);
  const heading = () => findClass(renderer, 'dwt-group-title').map(node => node.children.join(''));
  const previewStatuses = () => findClass(renderer, 'dwt-session-preview-status')
    .map(node => node.findAllByType('span').at(-1).children.join(''));
  assert.deepEqual(heading(), ['group.working']);

  status = { running: false, completionUnread: true };
  await update();
  assert.deepEqual(heading(), ['group.done']);
  assert.equal(rowMarks(renderer, 'done').length, 1);
  assert.deepEqual(previewStatuses(), ['status.completed', 'status.jobs.one']);

  status = { running: false, completionUnread: false };
  await update();
  assert.deepEqual(heading(), ['group.idle']);
  assert.equal(rowMarks(renderer, 'done').length, 0);
  assert.deepEqual(previewStatuses(), ['status.idle', 'status.jobs.one']);

  jobs = { rows: { a: [{ owner: 'a', status: 'completed' }] }, observed: {} };
  await update();
  assert.deepEqual(heading(), ['group.idle']);
  assert.deepEqual(previewStatuses(), ['status.idle']);
});

// The fold replaced the host Button, and Button.module.css is what declared
// `box-sizing: border-box` on it. Without the declaration this rule's 100% width
// and its 39px of horizontal padding add up instead of overlapping, and the
// control paints 39px past the column it is aligned to.
test('the fold control sizes its own border box', () => {
  const css = /var CSS = `([\s\S]*?)`;/.exec(source)[1];
  assert.match(/\.dwt-more \{([^}]*)\}/.exec(css)[1], /box-sizing: border-box;/);
});

test('settings previews and selects share fixed grid columns', () => {
  const css = /var CSS = `([\s\S]*?)`;/.exec(source)[1];
  const label = /\.dwt-settings-group label \{([^}]*)\}/.exec(css)[1];
  const select = /\.dwt-settings-group select \{([^}]*)\}/.exec(css)[1];
  const preview = /\.dwt-settings-group \.dwt-status-mark \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(label, /grid-template-columns: minmax\(0, 1fr\) 14px min\(220px, 52%\);/);
  assert.match(select, /grid-column: 3;/);
  assert.match(select, /width: 100%;/);
  assert.match(select, /box-sizing: border-box;/);
  assert.match(preview, /grid-column: 2;/);
});

test('Status headings and the leading Session icon column share a horizontal inset', () => {
  const css = /var CSS = `([\s\S]*?)`;/.exec(source)[1];
  const leftPadding = selector => {
    const rule = css.split(`${selector} {`)[1].split('}')[0];
    const [, right, , left = right] = /padding: ([^;]+);/.exec(rule)[1].trim().split(/\s+/);
    return left;
  };
  assert.equal(leftPadding('.dwt-status-title'), leftPadding('.dwt-row'));
});

test('Status heading text cannot be selected', () => {
  const css = /var CSS = `([\s\S]*?)`;/.exec(source)[1];
  assert.match(/\.dwt-status-title \{([^}]*)\}/.exec(css)[1], /\buser-select: none;/);
});

test('the first Status heading uses only the common toolbar gap', () => {
  const css = /var CSS = `([\s\S]*?)`;/.exec(source)[1];
  const toolbar = /\.dwt-head \{([^}]*)\}/.exec(css)[1];
  assert.doesNotMatch(toolbar, /\bborder-bottom:/);
  assert.match(toolbar, /\bmargin-bottom: 6px;/);
  assert.match(css, /\.dwt-body:has\(> \.dwt-group\[data-status='true'\]\) \{ padding-top: 0; \}/);
  assert.match(css, /\.dwt-group\[data-status='true'\]:first-child \{ margin-top: 0; \}/);
  assert.match(/\.dwt-status-title \{([^}]*)\}/.exec(css)[1], /\bheight: 32px;/);
});
