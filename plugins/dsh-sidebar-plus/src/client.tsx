import { createElement as h, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent as ReactChangeEvent, DragEvent as ReactDragEvent, MouseEvent as ReactMouseEvent, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement, RefObject } from 'react';
import type { PropsStore } from '@deepseek-ai/dsh-client-store';
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store';
// The host's own controls: hand-rolled buttons drifted from the native look
// (radius, height, hover fill), and this package owns those decisions.
import {
  Button, HoverCard, IconChevronRightOutlineRegular, IconCloseFillRegular,
  IconEditOutlineRegular, IconEllipsisOutlineRegular, IconFlatListOutlineRegular,
  IconFolderCloseRegular, IconFolderOpenRegular,
  IconNewChatOutlineRegular, IconPinFillRegular, IconPinOutlineRegular,
  IconProjectAddOutlineRegular, IconSearchOutlineRegular, IconTrashOutlineRegular,
  IconUnarchiveOutlineRegular, Menu, MenuItemButton, Modal, Tooltip,
  relativeTime as nativeRelativeTime,
} from '@deepseek-ai/dsh-client-ui-primitives';
import type { Context } from '@deepseek-ai/cordis';
import type { SessionId } from '@deepseek-ai/dsh-session/types';
import type { WorkspaceId, WorkspaceView } from '@deepseek-ai/dsh-api-workspace-controller/client';
import type { IJobs } from '@deepseek-ai/dsh-api-job-controller/client';
import type { HostObservable, InjectFace, PropsLocale, PropsRenderFactories, PropsRenderSlots, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
// These imports provide service type augmentations; the Desktop loader owns the runtime services.
import type {} from '@deepseek-ai/dsh-client-locale/client';
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client';
import type {} from '@deepseek-ai/dsh-client-ui-layout/client';
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client';
import type {} from '@deepseek-ai/dsh-client-ui-settings/client';
import type { WorkspaceBrowserInjected } from '@deepseek-ai/dsh-client-ui-workspace/client';
import type {} from '@deepseek-ai/dsh-client-shortcuts/client';
import type { StoredEntry } from '@deepseek-ai/dsh-client-ui-slots';
import { DICTIONARIES } from './locales.js';
import { FLOW_SLOT, MENU_SLOT, ROW_ACTION_SLOT, ROW_HOVER_SLOT, ROW_TRAILING_SLOT, menuOpenStateFactory } from './contract.js';
import type { SessionContextMenu, SessionMenuTarget, UseSectionScroller } from './contract.js';
import { createMirror, createNativeBrowser, NATIVE_SLOT } from './mirror.js';
import { createViewStore } from './store.js';
import { CSS } from './styles.js';
import { AnimatedList } from './motion.js';
import { DEFAULT_STATUS_ICONS, resolveStatusIcons, STATUS_ICON_PRESETS, StatusIconContext, StatusMark } from './status-icons.js';
import type { StatusIcons, StatusIconState } from './status-icons.js';
import { PINNED_ACCOUNT, UNGROUPED_ACCOUNT, relativeTime, topRows, mainSessionId, workspaceGroups, statusGroups, layoutKeys, searchHits } from './model.js';
import type { ActivityChild, ContentHits, Group, Row, RowState, SearchHit, TabId } from './model.js';
import type { ViewStoreHandle } from './store.js';
import { DEFAULT_SHORTCUTS, GROUP_LABELS, setGroupingShortcut } from './grouping.js';
import type { Grouping, GroupingPreferences, NativeView, NativeViewStore } from './grouping.js';
import { GROUP_ICONS, SidebarSettings, ViewOptions } from './view-options.js';
import type { SidebarSettingsInjected } from './view-options.js';

export const name = 'dsh-sidebar-plus-client';
export const inject = ['slots', 'locale', 'uiWorkspace', 'workspaces', 'sessions', 'shortcuts', 'jobs'];

const NS = 'sidebar-plus' as const;
const STYLE_ID = 'dsh-sidebar-plus-style';
/** Rows each Status section opens with, and the step each press adds. */
const REVEAL_STEP = 50;
/**
 * Idle Sessions one Workspace section folds to, and the step each press adds.
 * Running Sessions and the selected blank New Session row stay visible without
 * using this quota, matching the shipped browser.
 */
const IDLE_QUOTA = 5;
/** Pause between the latest keystroke and a Host content-search request. */
const SEARCH_DEBOUNCE_MS = 250;
/** The wire bound the Host applies; the merged result list is capped to match. */
const SEARCH_LIMIT = 20;
/** Nothing found yet, and nothing more to ask for. */
const EMPTY_CONTENT_HITS: ContentHits = { items: [], hasMore: false };
/** How often relative times re-render. */
const CLOCK_MS = 30_000;

interface Injected {
  selectGrouping(group: Grouping): void;
  setNativeOrder(order: NativeView['orderBy']): void;
  setNativeArchiveFilter: NativeViewStore['actions']['setArchivedFilter'];
  watchJobRows: IJobs['watchRows'];
  openSession: (sessionId: SessionId) => void;
  /** Start a fresh Session inside one Workspace, the shell's own New Session path. */
  startSession: (workspaceId: WorkspaceId) => void;
  /** Restore an archived Session, offered on its own search result row. */
  unarchiveSession: (sessionId: SessionId) => Promise<void>;
  /** Move a Workspace in the Host-durable registry order; the list re-reads it. */
  insertWorkspaceBefore: (workspaceId: WorkspaceId, beforeWorkspaceId: WorkspaceId) => Promise<void>;
  /** Adopt a picked host directory as a real Workspace. */
  createWorkspace: (input: { path: string }) => Promise<{ readonly workspaceId: WorkspaceId }>;
  /** Rename a Workspace; rejects on a name conflict. */
  renameWorkspace: (workspaceId: WorkspaceId, title: string) => Promise<unknown>;
  /** Delete one Workspace registration; its directory and Session logs remain. */
  deleteWorkspace: (workspaceId: WorkspaceId) => Promise<unknown>;
  /** Ranked current-conversation matches; a refusal resolves to an empty list. */
  searchSessions: (query: string, signal: AbortSignal) => Promise<ContentHits>;
  hooks: {
    jobs: IJobs['state'];
    /** Whether the directory-picking hole has an occupant; an empty hole offers no trigger. */
    directoryFlow: { getSnapshot(): boolean; subscribe(listener: () => void): () => void };
    /** Native browser is available after its registration and child aliases are ready. */
    nativeBrowser: { getSnapshot(): boolean; subscribe(listener: () => void): () => void };
    nativeView: { getSnapshot(): NativeView | null; subscribe(listener: () => void): () => void };
    nativeSessionRow: HostObservable<NativeSessionRow>;
    groupingPreferences: SidebarSettingsInjected['hooks']['groupingPreferences'];
    statusIcons: SidebarSettingsInjected['hooks']['statusIcons'];
    addRequest: { getSnapshot(): number; subscribe(listener: () => void): () => void };
    shortcuts: WorkspaceBrowserInjected['hooks']['shortcuts'];
    /** Monotonic counter forwarded from the host's search command. */
    searchRequest: { getSnapshot(): number; subscribe(listener: () => void): () => void };
  };
}

interface NativeSessionRow {
  readonly home?: string;
  readonly menuSessionId?: SessionId;
  readonly requestRename?: WorkspaceBrowserInjected['requestSessionRename'];
}

type UseSessionAccess = (id: SessionId, action: 'session/rename') => boolean;

interface StatusRowOptions {
  readonly host: NativeSessionRow;
  readonly menu?: SessionContextMenu & PropsRenderFactories;
}

const allowLegacySessionAccess: UseSessionAccess = () => true;
const noContextMenu = (): undefined => undefined;

/** One transient hover card, positioned from the hovered row's box. */
interface HoverInfo {
  readonly row: Row;
  readonly top: number;
  readonly left: number;
}

/** Per-row drag wiring, built once per section. */
interface RowDnd {
  readonly enabled: boolean;
  readonly dragging: SessionId | undefined;
  readonly hint: (id: SessionId) => 'before' | 'after' | undefined;
  readonly start: (id: SessionId) => void;
  readonly over: (id: SessionId, after: boolean) => void;
  readonly drop: (id: SessionId, after: boolean) => void;
  readonly end: () => void;
}

/** Per-section drag wiring for reordering the Workspace groups themselves. */
interface GroupDnd {
  readonly enabled: boolean;
  readonly hint: boolean;
  readonly start: () => void;
  readonly over: () => void;
  readonly drop: () => void;
  readonly end: () => void;
}

type Props = PropsRuntime<'sidebar.workspaces'>
  & PropsRenderSlots<typeof MENU_SLOT | typeof ROW_ACTION_SLOT | typeof ROW_TRAILING_SLOT | typeof ROW_HOVER_SLOT | typeof FLOW_SLOT | typeof NATIVE_SLOT>
  & PropsStore<ViewStoreHandle>
  & PropsLocale<typeof NS>
  & InjectFace<Injected>
  & Partial<PropsRenderFactories>
  & {
    useSectionScroller?: UseSectionScroller;
    useContextMenu?: () => SessionContextMenu;
    useSessionAccess?: UseSessionAccess;
  };

/**
 * A Workspace's absolute creation instant, in the shipped hover card's own
 * shape: a locale-ordered date followed by a padded 24-hour time.
 */
function createdLabel(createdAt: string, t: Props['t']): string {
  const at = new Date(createdAt);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const date = t('date.ymd', { y: at.getFullYear(), m: at.getMonth() + 1, d: at.getDate() });
  return t('card.created', { time: `${date} ${pad(at.getHours())}:${pad(at.getMinutes())}` });
}

/** Human requests and active turns take precedence over unread completions. */
function SessionMark({ state, unread = false }: { readonly state: RowState; readonly unread?: boolean }): ReactElement {
  return h(StatusMark, { state: state === 'input' ? 'waiting' : state === 'running' ? 'running' : unread ? 'done' : 'idle' });
}

/** The nested subagent layer, newest first; active children retain their own mark and time. */
function ActivityList(props: {
  readonly children: readonly ActivityChild[];
  readonly openSession: Injected['openSession'];
  readonly now: number;
  readonly t: Props['t'];
}): ReactElement {
  const { children, openSession, now, t } = props;
  return h('div', { className: 'dwt-children' }, children.map(child => h('div', {
    key: child.key,
    className: 'dwt-child',
    // A nested row animates on its own: it is a sibling of the row carrying
    // the Session id, so the two position transforms never compound.
    'data-motion-id': `child:${child.key}`,
    'data-openable': true,
    role: 'button',
    tabIndex: 0,
    onClick: () => {
      openSession(child.openable);
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openSession(child.openable);
      }
    },
  },
  h('span', { className: 'dwt-row-mark' },
    h(SessionMark, { state: child.state === 'ongoing' ? 'running' : child.state })),
  h('span', { className: 'dwt-child-title' }, child.title),
  h('span', { className: 'dwt-child-time' }, relativeTime(child.updatedAt, now, t)))));
}

const PENDING_LABELS = {
  approval: { short: 'pending.compact.approval', full: 'pending.approval' },
  'plan-review': { short: 'pending.compact.plan-review', full: 'pending.planReview' },
  question: { short: 'pending.compact.question', full: 'pending.question' },
} as const;

function StatusHoverContent({ row, time, home, renderSlot, t }: {
  row: Row; time: string; home: string | undefined; renderSlot: Props['renderSlot']; t: Props['t'];
}): ReactElement {
  const statuses: { state: StatusIconState; label: string }[] = [];
  if (row.pending !== undefined) {
    statuses.push({ state: 'waiting', label: t(PENDING_LABELS[row.pending].full) });
  } else if (row.selfRunning) {
    statuses.push({ state: 'running', label: t('status.running') });
  }
  if (row.runningSubagents > 0) {
    statuses.push({
      state: 'running',
      label: t(row.runningSubagents === 1 ? 'status.subagents.one' : 'status.subagents.other', { n: row.runningSubagents }),
    });
  }
  if (statuses.length === 0) {
    statuses.push(row.unread ? { state: 'done', label: t('status.completed') } : { state: 'idle', label: t('status.idle') });
  }
  if (row.activeJobs > 0) {
    statuses.push({
      state: 'running',
      label: t(row.activeJobs === 1 ? 'status.jobs.one' : 'status.jobs.other', { n: row.activeJobs }),
    });
  }
  const root = home?.startsWith('/') ? home.replace(/\/+$/, '') : '';
  const cwd = root === '' || row.cwd === undefined ? row.cwd
    : row.cwd.replace(/\/+$/, '') === root ? '~'
    : row.cwd.startsWith(`${root}/`) ? `~${row.cwd.slice(root.length)}` : row.cwd;
  return h('div', { className: 'dwt-session-preview' },
    h('div', { className: 'dwt-session-preview-title' }, row.sessionTitle || t('row.untitled')),
    cwd === undefined ? null : h('div', { className: 'dwt-session-preview-path' }, cwd),
    h('div', { className: 'dwt-session-preview-time' }, time),
    renderSlot(ROW_HOVER_SLOT, { sessionId: row.id }),
    statuses.map(({ state, label }) => h('div', { key: label, className: 'dwt-session-preview-status' },
      h(StatusMark, { state }), h('span', null, label))));
}

// Workspaces reveals titles at 30px/s and ignores the last few pixels of clipping.
const MIN_TITLE_OVERFLOW = 8;
const TITLE_SCROLL_PX_PER_MS = 0.03;

function useTitleMarquee(titleRef: RefObject<HTMLSpanElement>, enabled: boolean, menuOpen: boolean) {
  const rowRef = useRef<HTMLDivElement>(null);
  const frame = useRef<number>();
  const revealing = useRef(false);

  const leave = useCallback((): void => {
    revealing.current = false;
    if (frame.current !== undefined) {
      window.cancelAnimationFrame(frame.current);
      frame.current = undefined;
    }
    const title = titleRef.current;
    if (title === null) return;
    title.scrollLeft = 0;
    delete title.dataset.titleScrolled;
    delete title.dataset.titleClipped;
  }, [titleRef]);

  const enter = useCallback((): void => {
    const title = titleRef.current;
    if (title === null || revealing.current) return;
    revealing.current = true;
    const overflow = title.scrollWidth - title.clientWidth;
    if (overflow <= MIN_TITLE_OVERFLOW) return;

    const scrollTo = (left: number): void => {
      title.scrollLeft = left;
      if (left > 0) title.dataset.titleScrolled = '';
      if (left < overflow) title.dataset.titleClipped = '';
      else delete title.dataset.titleClipped;
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scrollTo(overflow);
      return;
    }
    let startedAt: number | undefined;
    const scrollFrame = (now: number): void => {
      startedAt ??= now;
      const left = Math.min((now - startedAt) * TITLE_SCROLL_PX_PER_MS, overflow);
      scrollTo(left);
      frame.current = left < overflow ? window.requestAnimationFrame(scrollFrame) : undefined;
    };
    frame.current = window.requestAnimationFrame(scrollFrame);
  }, [titleRef]);

  useEffect(() => {
    if (!enabled) return;
    if (menuOpen || rowRef.current?.matches(':hover')) enter();
    else leave();
  }, [enabled, menuOpen, enter, leave]);
  useEffect(() => enabled ? leave : undefined, [enabled, leave]);

  return { rowRef, enter, leave };
}

function SessionRow(props: {
  readonly row: Row;
  readonly t: Props['t'];
  readonly now: number;
  readonly openSession: Injected['openSession'];
  readonly renderSlot: Props['renderSlot'];
  readonly dnd: RowDnd;
  readonly onHover: (hover: HoverInfo | null) => void;
  readonly onInteraction: (key: string, active: boolean) => void;
  readonly statusRow: StatusRowOptions | undefined;
  readonly useSessionAccess: UseSessionAccess;
  readonly pinned: boolean;
}): ReactElement {
  const { row, t, now, openSession, renderSlot, dnd, onHover, onInteraction, statusRow, useSessionAccess, pinned } = props;
  const statusView = statusRow !== undefined;
  const [legacyMenuOpen, setMenuOpen] = useState(false);
  const menu = statusRow?.menu;
  const menuOpen = menu === undefined ? legacyMenuOpen : statusRow?.host.menuSessionId === row.id;
  const renamable = useSessionAccess(row.id, 'session/rename');
  const rename = renamable && !row.blank ? statusRow?.host.requestRename : undefined;
  const owner = { sessionId: row.id, displayTitle: statusView ? row.sessionTitle : row.title };
  const menuTarget: SessionMenuTarget = { kind: 'session', value: owner };
  useEffect(() => {
    onInteraction(row.id, menuOpen);
    return () => onInteraction(row.id, false);
  }, [row.id, menuOpen, onInteraction]);
  const titleRef = useRef<HTMLSpanElement | null>(null);
  const clipRef = useRef<HTMLSpanElement | null>(null);
  const marquee = useTitleMarquee(titleRef, statusView, menuOpen);
  /**
   * Scroll a clipped title to its far edge while the row is hovered, so a long
   * generated title can be read without opening anything. The shift is measured
   * per hover because the clip amount changes with the column width, and it is
   * read against the wrapper — the title's own box is content-sized while
   * hovered, so its client width is not the space the text is clipped to.
   */
  const shiftTitle = (): void => {
    const node = titleRef.current;
    const clip = clipRef.current;
    if (node === null || clip === null) {
      return;
    }
    const overflow = node.scrollWidth - clip.clientWidth;
    node.style.setProperty('--dwt-shift', overflow > 0 ? `-${overflow}px` : '0px');
  };
  const resetTitle = (): void => {
    titleRef.current?.style.setProperty('--dwt-shift', '0px');
  };
  const open = (): void => {
    // Opening can unmount this row without a mouseleave, so drop the card here.
    onHover(null);
    openSession(row.id);
  };
  const distance = statusView ? nativeRelativeTime(row.updatedAt, now) : undefined;
  const compactTime = distance === undefined || distance.unit === 'now'
    ? t('time.compact.now') : t(`time.compact.${distance.unit}`, { n: distance.n });
  const pendingLabel = row.pending === undefined ? undefined : PENDING_LABELS[row.pending];
  const trailing = pendingLabel === undefined
    ? statusView ? compactTime : relativeTime(row.updatedAt, now, t)
    : t(statusView ? pendingLabel.short : pendingLabel.full);
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')
      && !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)) {
      event.preventDefault();
      open();
    }
  };
  const triggerProps = menu !== undefined && !row.blank
    ? menu.getTriggerProps(menuTarget, { onKeyDown }) : { onKeyDown };
  /**
   * The one leading mark a Session row earns: something waiting on you,
   * something working — its own turn or a delegation it started — or a
   * completion to look at. Idle rows use the configured idle mark and every
   * row reserves the same 16px cell.
   */
  const anchor = h('div', {
      className: 'dwt-row',
      ref: statusView ? marquee.rowRef : undefined,
      'data-status-row': statusView || undefined,
      'data-motion-id': row.id,
      role: 'button',
      tabIndex: 0,
      title: statusView ? undefined : row.title,
      'data-current': row.current,
      'data-menu': menuOpen ? 'open' : undefined,
      'data-drop': dnd.hint(row.id),
      'data-dragging': dnd.dragging === row.id,
      onPointerEnter: statusView ? (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'touch') marquee.enter();
      } : undefined,
      onPointerLeave: statusView ? () => {
        if (!menuOpen) marquee.leave();
      } : undefined,
      onMouseEnter: statusView ? undefined : (event: ReactMouseEvent<HTMLDivElement>) => {
        shiftTitle();
        const box = event.currentTarget.getBoundingClientRect();
        onHover({ row, top: box.top, left: box.right + 8 });
      },
      onMouseLeave: statusView ? undefined : () => {
        resetTitle();
        onHover(null);
      },
      ...dnd.enabled && !row.blank ? {
        draggable: true,
        onDragStart: (event: ReactDragEvent<HTMLDivElement>) => {
          event.dataTransfer.setData('text/plain', row.id);
          event.dataTransfer.effectAllowed = 'move';
          dnd.start(row.id);
        },
        onDragOver: (event: ReactDragEvent<HTMLDivElement>) => {
          event.preventDefault();
          const box = event.currentTarget.getBoundingClientRect();
          dnd.over(row.id, event.clientY > box.top + box.height / 2);
        },
        onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
          event.preventDefault();
          const box = event.currentTarget.getBoundingClientRect();
          dnd.drop(row.id, event.clientY > box.top + box.height / 2);
        },
        onDragEnd: () => {
          dnd.end();
        },
      } : {},
      onClick: open,
      ...triggerProps,
    },
    h('span', { className: 'dwt-row-mark' }, row.blank ? null : h(SessionMark, { state: row.state, unread: row.unread })),
    h('span', {
      className: 'dwt-row-clip',
      ref: statusView ? undefined : clipRef,
    }, h('span', {
      className: 'dwt-row-title',
      onDoubleClick: rename === undefined ? undefined : (event: ReactMouseEvent<HTMLSpanElement>) => {
        event.stopPropagation();
        rename(row.id, row.sessionTitle);
      },
      ref: titleRef,
    }, row.blank ? t('row.newSession') : row.title)),
    row.blank ? null : h('span', { className: 'dwt-row-resting' },
      h('span', { className: 'dwt-trailing', 'data-tone': !statusView && pendingLabel !== undefined ? 'warn' : undefined,
        'data-time': pendingLabel === undefined }, trailing),
      statusView ? renderSlot(ROW_TRAILING_SLOT, { sessionId: row.id }) : null,
      statusView && pinned ? h('span', { className: 'dwt-row-pin', role: 'img', 'aria-label': t('row.pinned'), title: t('row.pinned') },
        h(IconPinFillRegular, { size: 14 })) : null),
    // The strip's clicks stay in the strip: neither the trigger nor a row.action
    // entry may reach the row's own click. The strip is hidden at rest, so the
    // relative time holds the trailing cell on its own.
    row.blank ? null : h('span', {
      className: 'dwt-rowbar',
      onClick: (event: MouseEvent) => {
        event.stopPropagation();
      },
    },
    menu !== undefined ? menu.renderFactorySlot('contextMenu.button', {
      target: menuTarget, label: t('row.sessionMenu', { name: row.title }), size: 'row', className: 'dwt-trigger',
    }) : h(Menu, {
      open: menuOpen,
      onClose: () => {
        setMenuOpen(false);
      },
      // Portalled and fixed-positioned from the trigger's rect: an in-place list
      // would be in flow (pushing every later row down) and cropped by the
      // sidebar's scroll container.
      portal: true,
      closeOnPointerLeave: true,
      anchor: h('button', {
        className: 'dwt-trigger',
        type: 'button',
        'aria-label': t('row.menu'),
        onClick: () => {
          setMenuOpen(value => !value);
          // The menu is the interaction now; a hover card behind it just stacks
          // two surfaces on the same row.
          onHover(null);
        },
      }, h(IconEllipsisOutlineRegular, { size: 14 })),
    }, renderSlot(MENU_SLOT, owner, {
      hookContext: [menuOpen, setMenuOpen] as const,
    })),
    renderSlot(ROW_ACTION_SLOT, owner)));
  return h('div', null,
    statusView && !row.blank ? h(HoverCard, {
      anchor,
      content: h(StatusHoverContent, { row, home: statusRow.host.home, renderSlot,
        time: distance?.unit === 'now' ? compactTime : t('time.ago', { time: compactTime }), t }),
      openDelayMs: 800,
      // Newer hosts share the dwell behavior between adjacent session cards.
      ...{ grouped: true },
      disabled: menuOpen,
      copyText: row.sessionTitle || undefined,
      copyLabel: t('card.copy'),
      copiedLabel: t('card.copied'),
    }) : anchor,
    row.children.length === 0 ? null : h(ActivityList, { children: row.children, openSession, now, t }));
}

/**
 * Leading mark of a Workspaces section. Its 16px cell keeps the header labels
 * aligned. Workspace folders open and the Pinned mark fills in with the fold
 * state. The workspace axis is keyed by a
 * `WorkspaceId`, and the two synthetic accounts stand for Pinned and for the
 * Sessions no Workspace accounts for.
 * @param props - the section and whether it is expanded.
 * @returns the mark cell.
 */
function GroupMark({ group, open }: { readonly group: Group; readonly open: boolean }): ReactElement {
  const mark = (kind: string, icon: ReactElement): ReactElement =>
    h('span', { className: 'dwt-group-mark', 'data-kind': kind }, icon);
  if (group.workspaceId !== undefined) {
    return mark('workspace', h('span', { className: 'dwt-folder-mark', 'data-open': open },
      h('span', { className: 'dwt-folder' }, open
      ? h(IconFolderOpenRegular, { size: 14 })
      : h(IconFolderCloseRegular, { size: 14 })),
      h(IconChevronRightOutlineRegular, { className: 'dwt-chevron', size: 14 })));
  }
  switch (group.key) {
    case PINNED_ACCOUNT:
      return mark('pinned', open
        ? h(IconPinFillRegular, { size: 14 })
        : h(IconPinOutlineRegular, { size: 14 }));
    default:
      return mark('loose', h(IconFlatListOutlineRegular, { size: 14 }));
  }
}

function Section(props: {
  readonly group: Group;
  readonly statusView: boolean;
  readonly statusRow: StatusRowOptions | undefined;
  readonly useSessionAccess: UseSessionAccess;
  readonly holdLayout: boolean;
  readonly t: Props['t'];
  readonly now: number;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly openSession: Injected['openSession'];
  readonly startSession: Injected['startSession'];
  readonly renderSlot: Props['renderSlot'];
  readonly rowDnd: RowDnd;
  readonly groupDnd: GroupDnd;
  readonly onHover: (hover: HoverInfo | null) => void;
  readonly onInteraction: (key: string, active: boolean) => void;
  readonly renameWorkspace: Injected['renameWorkspace'];
  readonly deleteWorkspace: Injected['deleteWorkspace'];
}): ReactElement {
  const {
    group, statusView, statusRow, useSessionAccess, holdLayout, t, now, open, onToggle, openSession, startSession, renderSlot, rowDnd, groupDnd, onHover,
    renameWorkspace, deleteWorkspace, onInteraction,
  } = props;
  const workspacePath = group.path;
  const [revealed, setRevealed] = useState(REVEAL_STEP);
  const [quota, setQuota] = useState(IDLE_QUOTA);
  useEffect(() => {
    if (!open && group.quota) setQuota(IDLE_QUOTA);
  }, [open, group.quota]);
  // One fold per section, on the shipped browser's contract: a Workspace keeps
  // running rows and the New Session row outside its idle quota and preserves
  // the section's own order, while the Status sections slice their own ordered
  // list. Either way the single control below reads the fold, so the two never
  // disagree about how much is left.
  const idleRows = group.quota ? group.rows.filter(row => !row.blank && row.state === 'idle') : [];
  const foldStep = group.revealable === true ? REVEAL_STEP : IDLE_QUOTA;
  const foldTotal = group.revealable === true ? group.rows.length : idleRows.length;
  const limit = group.revealable === true ? revealed : quota;
  const folded = Math.min(limit, foldTotal);
  const foldHidden = foldTotal - folded;
  let rows = group.rows;
  if (group.revealable === true) {
    rows = rows.slice(0, folded);
  }
  if (group.quota) {
    const allowed = new Set<SessionId>(idleRows.slice(0, folded).map(row => row.id));
    rows = group.rows.filter(row => row.blank || row.state !== 'idle' || allowed.has(row.id));
  }
  const visibleRows = useRef(rows);
  if (holdLayout) {
    const latest = new Map(group.rows.map(row => [row.id, row]));
    rows = visibleRows.current.flatMap(row => latest.has(row.id) ? [latest.get(row.id)!] : []);
  }
  useLayoutEffect(() => { if (!holdLayout) visibleRows.current = rows; }, [holdLayout, rows]);
  const title = group.title === '' ? t('ungrouped') : group.title;
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const key = `group:${group.key}`;
    onInteraction(key, menuOpen || renaming || confirming);
    return () => onInteraction(key, false);
  }, [group.key, menuOpen, renaming, confirming, onInteraction]);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  /** Copy the directory from the section menu; the label is the feedback. */
  const copyPath = (path: string): void => {
    void navigator.clipboard.writeText(path).then(() => {
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => {
        setCopied(false);
      }, 1200);
    }).catch(() => {
      // A denied clipboard leaves the menu unchanged; the path stays readable.
    });
  };
  useEffect(() => () => { window.clearTimeout(copyTimer.current); }, []);
  const workspaceId = group.workspaceId;

  const commitRename = (): void => {
    const next = draft.trim();
    // Enter commits and then the input unmounts, which blurs it: without this
    // guard the same rename would be written twice.
    if (busy || workspaceId === undefined || next === '' || next === group.title) {
      setRenaming(false);
      return;
    }
    setBusy(true);
    void renameWorkspace(workspaceId, next)
      .then(() => {
        setBusy(false);
        setRenaming(false);
      })
      .catch((reason: unknown) => {
        setBusy(false);
        setError(reason instanceof Error ? reason.message : String(reason));
      });
  };

  const commitDelete = (): void => {
    if (busy || workspaceId === undefined) {
      return;
    }
    setBusy(true);
    void deleteWorkspace(workspaceId)
      .then(() => {
        setBusy(false);
        setConfirming(false);
      })
      .catch((reason: unknown) => {
        setBusy(false);
        setError(reason instanceof Error ? reason.message : String(reason));
      });
  };

  // The fold's one press. A half-revealed section steps once more, a section
  // whose remainder fits in one step takes all of it, and a fully revealed one
  // goes back to the rows it opened with — so the control never shows an
  // expanding and a collapsing action at the same time.
  // Status exposes this control only while more rows remain to be loaded.
  const pressFold = (): void => {
    const next = foldHidden === 0 ? foldStep : foldHidden <= foldStep ? Infinity : limit + foldStep;
    if (group.revealable === true) {
      setRevealed(next);
    } else {
      setQuota(next);
    }
  };

  return h('section', { className: 'dwt-group', 'data-motion-group': group.key, 'data-status': statusView },
    h('div', { className: 'dwt-group-head', 'data-motion-id': `group:${group.key}`, 'data-menu': menuOpen ? 'open' : undefined,
      'data-current': group.rows.some(row => row.current) },
      statusView
        ? h('h3', { className: 'dwt-status-title' }, h('span', { className: 'dwt-group-title', title }, title))
        : renaming
        ? h('input', {
          className: 'dwt-rename',
          type: 'text',
          value: draft,
          'aria-label': t('ws.rename'),
          autoFocus: true,
          onChange: (event: ReactChangeEvent<HTMLInputElement>) => {
            setDraft(event.target.value);
          },
          onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
            if (event.nativeEvent.isComposing) {
              return;
            }
            if (event.key === 'Enter') {
              commitRename();
            } else if (event.key === 'Escape') {
              setRenaming(false);
            }
          },
          onBlur: commitRename,
        })
        : h('button', {
          className: 'dwt-group-header',
          type: 'button',
          'data-open': open,
          'data-drop': groupDnd.hint ? 'group' : undefined,
          'aria-expanded': open,
          onClick: onToggle,
          ...groupDnd.enabled ? {
            draggable: true,
            onDragStart: (event: ReactDragEvent<HTMLButtonElement>) => {
              event.dataTransfer.setData('text/plain', group.key);
              event.dataTransfer.effectAllowed = 'move';
              groupDnd.start();
            },
            onDragOver: (event: ReactDragEvent<HTMLButtonElement>) => {
              event.preventDefault();
              groupDnd.over();
            },
            onDrop: (event: ReactDragEvent<HTMLButtonElement>) => {
              event.preventDefault();
              groupDnd.drop();
            },
            onDragEnd: () => {
              groupDnd.end();
            },
          } : {},
        },
        h(GroupMark, { group, open }),
        h('span', { className: 'dwt-group-title', title }, title)),
      workspaceId === undefined || renaming
        ? null
        : h('div', { className: 'dwt-group-actions' },
          h(Button, {
            size: 'sm',
            variant: 'ghost',
            title: t('ws.newSession'),
            'aria-label': t('ws.newSession'),
            onClick: () => {
              startSession(workspaceId);
            },
          }, h(IconNewChatOutlineRegular, { size: 16 })),
          // The section's own menu. Portalled like the Session row's, so opening
          // it cannot push the sections below it down the column.
          h(Menu, {
            open: menuOpen,
            onClose: () => {
              setMenuOpen(false);
            },
            portal: true,
            closeOnPointerLeave: true,
            anchor: h(Button, {
              size: 'sm',
              variant: 'ghost',
              title: t('ws.menu'),
              'aria-label': t('ws.menu'),
              onClick: () => {
                setMenuOpen(value => !value);
                onHover(null);
              },
            }, h(IconEllipsisOutlineRegular, { size: 16 })),
          },
          // Codex's project card, in this palette: what the section is, how much
          // is in it, where it lives, then the actions.
          h('div', { className: 'dwt-menu-head' },
            workspaceId === undefined ? null : h(IconFolderCloseRegular, { size: 14 }),
            h('span', { className: 'dwt-menu-name' }, group.title)),
          h('div', { className: 'dwt-menu-stat' },
            t('ws.sessions', { n: group.rows.length }),
            group.unreadCount === undefined || group.unreadCount === 0
              ? null
              : ` · ${group.unreadCount} ${t('unread')}`),
          workspacePath === undefined
            ? null
            : h('button', {
              className: 'dwt-menu-path',
              type: 'button',
              title: copied ? t('ws.pathCopied') : t('ws.path'),
              onClick: () => {
                void copyPath(workspacePath);
              },
            }, h(IconFolderCloseRegular, { size: 14 }), h('span', null, copied ? t('ws.pathCopied') : workspacePath)),
          workspaceId === undefined ? null : h(MenuItemButton, {
            icon: h(IconEditOutlineRegular, { size: 14 }),
            children: t('ws.rename'),
            onSelect: () => {
              setMenuOpen(false);
              setDraft(group.title);
              setRenaming(true);
            },
          }),
          workspaceId === undefined ? null : h(MenuItemButton, {
            icon: h(IconTrashOutlineRegular, { size: 14 }),
            children: t('ws.delete'),
            danger: true,
            onSelect: () => {
              setMenuOpen(false);
              setError(null);
              setConfirming(true);
            },
          })))),
    h(Modal, {
      open: confirming,
      title: t('ws.delete'),
      closeLabel: t('dismiss'),
      description: t('ws.deleteConfirm'),
      onClose: () => { if (!busy) setConfirming(false); },
      footer: h('div', { className: 'dwt-dialog-actions' },
        h(Button, { variant: 'ghost', disabled: busy, onClick: () => setConfirming(false) }, t('common.cancel')),
        h(Button, { className: 'dwt-delete-action', disabled: busy, onClick: commitDelete }, t('ws.delete'))),
    }, error === null ? null : h('div', { role: 'alert' }, error)),
    error === null || confirming ? null : h('div', { className: 'dwt-alert', role: 'alert' },
      error,
      h(Button, {
        size: 'sm',
        variant: 'ghost',
        onClick: () => {
          setError(null);
        },
      }, t('dismiss'))),
    open ? rows.map(row => h(SessionRow, {
      key: row.id,
      row,
      t,
      now,
      openSession,
      renderSlot,
      dnd: rowDnd,
      onHover,
      onInteraction,
      statusRow,
      useSessionAccess,
      pinned: group.key === PINNED_ACCOUNT,
    })) : null,
    open && (group.revealable === true || group.quota === true) && foldTotal > foldStep && (!statusView || foldHidden > 0)
      ? h('button', {
        className: 'dwt-more',
        type: 'button',
        'data-motion-id': `more:${group.key}`,
        'aria-expanded': statusView ? undefined : foldHidden === 0,
        onClick: pressFold,
      }, foldHidden === 0 ? t('showLess') : t('showMore', { n: Math.min(foldHidden, foldStep) }))
      : null);
}

/**
 * One search result, in the shipped browser's two-line shape: a leading 16px
 * marker cell and the title on top, the owning Workspace and the matching
 * snippet below. An archived match stays listed but cannot be opened — its row
 * carries the restore control instead, and the row reads as inactive.
 * @param props - the hit, whether it is the current Session, and the actions.
 * @returns the result row.
 */
function SearchHitRow(props: {
  readonly hit: SearchHit;
  readonly current: boolean;
  readonly t: Props['t'];
  readonly openSession: Injected['openSession'];
  readonly unarchiveSession: Injected['unarchiveSession'];
}): ReactElement {
  const { hit, current, t, openSession, unarchiveSession } = props;
  const openable = !hit.archived;
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  return h('div', {
    className: 'dwt-hit',
    role: 'treeitem',
    'aria-selected': current,
    'data-current': current,
    'data-archived': hit.archived,
    'aria-description': hit.archived ? t('search.archived') : undefined,
    ...openable ? {
      tabIndex: 0,
      onClick: () => {
        openSession(hit.id);
      },
      onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          openSession(hit.id);
        }
      },
    } : {},
  },
  h('span', { className: 'dwt-hit-head' },
    // The leading cell owns every row marker; an archived row keeps it blank
    // because the greyed row already carries that meaning.
    h('span', { className: 'dwt-hit-slot' },
      openable ? h(SessionMark, { state: hit.state, unread: hit.unread }) : null),
    h('span', { className: 'dwt-hit-title' }, hit.title),
    openable ? null : h('span', { className: 'dwt-hit-actions' },
      h(Tooltip, {
        label: t('search.unarchive'),
        side: 'bottom',
        align: 'end',
        delayMs: 500,
        children: h('button', {
          className: 'dwt-iconbutton',
          type: 'button',
          'aria-label': t('search.unarchive'),
          disabled: restoring,
          onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            if (restoring) return;
            setRestoring(true);
            setRestoreError(null);
            void unarchiveSession(hit.id).catch((reason: unknown) => {
              setRestoreError(reason instanceof Error ? reason.message : String(reason));
            }).finally(() => {
              setRestoring(false);
            });
          },
        }, h(IconUnarchiveOutlineRegular, { size: 14 })),
      }))),
  h('span', { className: 'dwt-hit-meta' },
    h('span', { className: 'dwt-hit-ws' }, hit.workspace),
    hit.snippet === undefined ? null : h('span', { className: 'dwt-hit-snippet' }, hit.snippet)),
  restoreError === null ? null : h('span', { role: 'alert' }, restoreError));
}

/**
 * Shared toolbar for every native grouping and the Status list.
 * @param props - the active mode, its attention flag, and the search and add
 * state the body owns.
 * @returns the header row.
 */
function Header(props: {
  readonly grouping: Grouping;
  readonly shortcuts: readonly Grouping[];
  readonly nativeView: NativeView | null;
  readonly setNativeOrder: Injected['setNativeOrder'];
  readonly setNativeArchiveFilter: Injected['setNativeArchiveFilter'];
  readonly attention: boolean;
  readonly t: Props['t'];
  readonly onSelect: (group: Grouping) => void;
  readonly query: string;
  readonly onQuery: (value: string) => void;
  readonly searchOpen: boolean;
  readonly onSearchOpen: (open: boolean) => void;
  readonly searchRef: (node: HTMLInputElement | null) => void;
  readonly canAdd: boolean;
  readonly onAdd: () => void;
  readonly searchKeys: readonly string[];
  /** Put the caret back in the open field (the trigger doubles as its glyph). */
  readonly onSearchFocus: () => void;
  /** The header box, so an outside click can be told from one inside it. */
  readonly rootRef: (node: HTMLDivElement | null) => void;
}): ReactElement {
  const {
    grouping, shortcuts, nativeView, setNativeOrder, setNativeArchiveFilter,
    attention, t, onSelect, query, onQuery, searchOpen, onSearchOpen, searchRef, canAdd, onAdd,
    searchKeys, rootRef, onSearchFocus,
  } = props;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectAt = (index: number): void => {
    const group = shortcuts[index];
    if (!group) return;
    onSelect(group);
    refs.current[index]?.focus();
  };
  return h('div', { className: 'dwt-head', 'data-search': searchOpen, ref: rootRef },
    shortcuts.length === 0 ? h('span', { className: 'dwt-current-group' }, t(GROUP_LABELS[grouping])) : h('div', {
      className: 'dwt-tabs',
      role: 'tablist',
      'aria-label': t('groupBy.shortcuts'),
      onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
        const index = refs.current.indexOf(event.target as HTMLButtonElement);
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const delta = event.key === 'ArrowRight' ? 1 : -1;
          selectAt((Math.max(0, index) + delta + shortcuts.length) % shortcuts.length);
        } else if (event.key === 'Home') {
          event.preventDefault();
          selectAt(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          selectAt(shortcuts.length - 1);
        }
      },
    }, shortcuts.map((id, index) => h('button', {
      key: id,
      ref: (node: HTMLButtonElement | null): void => {
        refs.current[index] = node;
      },
      className: 'dwt-tab',
      type: 'button',
      role: 'tab',
      tabIndex: grouping === id || (index === 0 && !shortcuts.includes(grouping)) ? 0 : -1,
      'aria-label': t(GROUP_LABELS[id]),
      title: t(GROUP_LABELS[id]),
      'data-active': grouping === id,
      'aria-selected': grouping === id,
      onClick: () => {
        onSelect(id);
      },
    },
    h('span', { className: 'dwt-tab-label' }, t(GROUP_LABELS[id])),
    id === 'status' && attention ? h('span', { className: 'dwt-badge' }) : null))),
    h('div', { className: searchOpen ? 'dwt-searchslot dwt-searchslot-open' : 'dwt-searchslot' },
      // The trigger stays mounted while the field is open: it shrinks into the
      // capsule's leading glyph, the way the shipped header keeps its own. It
      // must not be replaced — the click that opened the search is still
      // bubbling when the field mounts, and a detached target reads as an
      // outside click, which would close the search again immediately.
      h(Tooltip, {
        label: t('search.open'),
        shortcutKeys: searchKeys,
        side: 'bottom',
        delayMs: 500,
        disabled: searchOpen,
        children: h('button', {
          className: 'dwt-iconbutton',
          type: 'button',
          'aria-label': t('search.open'),
          'aria-expanded': searchOpen,
          onClick: () => {
            if (searchOpen) {
              onSearchFocus();
              return;
            }
            onSearchOpen(true);
          },
        }, h(IconSearchOutlineRegular, { size: searchOpen ? 11 : 14 })),
      }),
      searchOpen
        ? [
          h('input', {
            className: 'dwt-search',
            key: 'field',
            type: 'text',
            value: query,
            placeholder: t('search.placeholder'),
            'aria-label': t('search.open'),
            ref: searchRef,
            onChange: (event: ReactChangeEvent<HTMLInputElement>) => {
              onQuery(event.target.value);
            },
            onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => {
              if (event.key === 'Escape') {
                onQuery('');
                onSearchOpen(false);
              }
            },
          }),
          // Inside the capsule, the way the shipped header carries it: it never
          // reflows the row, and the field keeps the tabs' edge clear.
          h('button', {
            className: 'dwt-searchclear',
            key: 'clear',
            type: 'button',
            'aria-label': t('dismiss'),
            onClick: () => {
              onQuery('');
              onSearchOpen(false);
            },
          }, h(IconCloseFillRegular, { size: 12 })),
        ]
        : null),
    h('div', { className: searchOpen ? 'dwt-headactions dwt-headactions-hidden' : 'dwt-headactions' },
      h(ViewOptions, {
        t, grouping, nativeView, onGrouping: onSelect, setOrder: setNativeOrder, setArchived: setNativeArchiveFilter,
      }),
      canAdd
        ? h(Tooltip, {
          label: t('addWorkspace'),
          side: 'bottom',
          delayMs: 500,
          children: h('button', {
            className: 'dwt-iconbutton',
            type: 'button',
            'aria-label': t('addWorkspace'),
            onClick: onAdd,
          }, h(IconProjectAddOutlineRegular, { size: 16 })),
        })
        : null));
}

function WorkspaceTabs(props: Props): ReactElement {
  const {
    wide, expandSidebar, useSectionScroller, t, openSession, startSession, unarchiveSession, renderSlot,
    insertWorkspaceBefore,
    createWorkspace, searchSessions, useDirectoryFlow, useSearchRequest, useShortcuts, useNativeBrowser,
    useNativeView, useGroupingPreferences, useStatusIcons, selectGrouping, setNativeOrder, setNativeArchiveFilter, useAddRequest,
    renameWorkspace, deleteWorkspace,
    useSessions, useSessionStatus, useWorkspaces, useStore, actions, useJobs, watchJobRows,
  } = props;
  const nativeAvailable = useNativeBrowser(value => value);
  const nativeView = useNativeView(value => value);
  const sectionScroller = useSectionScroller?.();
  const preferences = useGroupingPreferences(value => value);
  const storedIcons = useStatusIcons(value => value);
  const statusIcons = useMemo(() => resolveStatusIcons(storedIcons), [storedIcons]);
  const grouping = preferences.statusSelected ? 'status' : nativeView?.groupBy ?? 'workspace';
  const tab: TabId = grouping === 'status' ? 'status' : 'workspaces';
  const { useContextMenu = noContextMenu, useSessionAccess = allowLegacySessionAccess, useNativeSessionRow, renderFactorySlot } = props;
  const contextMenu = useContextMenu();
  const sessionRowHost = useNativeSessionRow(value => value);
  const statusRow: StatusRowOptions | undefined = tab === 'status' ? {
    host: sessionRowHost,
    menu: contextMenu !== undefined && renderFactorySlot !== undefined ? { ...contextMenu, renderFactorySlot } : undefined,
  } : undefined;
  const shortcuts = preferences.shortcuts.filter((group): group is Grouping =>
    group !== null && (group === 'status' || group === 'workspace' || nativeView !== null));
  const [now, setNow] = useState(() => Date.now());
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [contentHits, setContentHits] = useState<ContentHits>(EMPTY_CONTENT_HITS);
  const [searching, setSearching] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowBusy, setFlowBusy] = useState(false);
  const [flowError, setFlowError] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchRootRef = useRef<HTMLDivElement | null>(null);
  const searchRequest = useSearchRequest(value => value);
  const addRequest = useAddRequest(value => value);
  const searchKeys = useShortcuts(entries => entries.find(entry => entry.id === 'session.search')?.keys ?? []);
  useEffect(() => {
    if (searchRequest === 0) {
      return;
    }
    // The rail has no header to expand a field into, so a request from the
    // collapsed layout asks the shell for the wide one first. Deliberately not a
    // dependency of this effect: the shell rebuilds that callback every render,
    // and it is idempotent while the sidebar is already wide.
    expandSidebar();
    setSearchOpen(true);
  }, [searchRequest]);
  useEffect(() => {
    if (addRequest === 0) return;
    expandSidebar();
    setFlowOpen(true);
  }, [addRequest]);
  /**
   * The field only exists once the slot has expanded, so focus follows the open
   * state instead of the request that asked for it — focusing from the request
   * itself would run before React renders the input.
   */
  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen, searchRequest, wide]);
  /**
   * Opening a result ends the search: the query clears and the header returns to
   * its tabs, so the row the Session appears in is what the list shows next.
   */
  const openHit = (sessionId: SessionId): void => {
    setQuery('');
    setContentHits(EMPTY_CONTENT_HITS);
    setSearchOpen(false);
    openSession(sessionId);
  };
  /**
   * Clicking away from the header dismisses an untouched search but leaves a
   * query standing: its results are what the click was reading.
   */
  useEffect(() => {
    if (!searchOpen) {
      return;
    }
    const onClick = (event: MouseEvent): void => {
      if (!(event.target instanceof Node) || !event.target.isConnected
        || searchRootRef.current?.contains(event.target) === true) {
        // A target that already left the document is the trigger this very click
        // just replaced, not a click outside.
        return;
      }
      searchInputRef.current?.blur();
      if (query.trim() !== '') {
        return;
      }
      setSearchOpen(false);
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
    };
  }, [searchOpen, query]);
  const [dragging, setDragging] = useState<{ readonly sessionId: SessionId; readonly account: string } | null>(null);
  const [dropAt, setDropAt] = useState<{ readonly id: SessionId; readonly after: boolean } | null>(null);
  const [draggingGroup, setDraggingGroup] = useState<string | null>(null);
  const [dropGroup, setDropGroup] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);

  const list = useSessions(state => state);
  const statuses = useSessionStatus(state => state);
  const jobs = useJobs(state => state);
  const snapshot = useWorkspaces(state => state);
  const view = useStore(state => state);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, CLOCK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);

  /**
   * Host content search, debounced and superseded: every keystroke aborts the
   * request before it, and a failure resolves to "no content matches" so the
   * metadata matches already on screen stay put.
   */
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === '') {
      setContentHits(EMPTY_CONTENT_HITS);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setContentHits(EMPTY_CONTENT_HITS);
    setSearching(true);
    const timer = setTimeout(() => {
      searchSessions(trimmed, controller.signal)
        .then(page => {
          if (!controller.signal.aborted) {
            setContentHits(page);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearching(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchSessions]);

  const archived = useMemo(() => new Set<SessionId>(snapshot.archivedSessionIds), [snapshot.archivedSessionIds]);
  const directoryFlow = useDirectoryFlow(value => value);
  /** Workspace titles by Session, for search matching and the row's place. */
  const workspaceTitles = useMemo(() => {
    const titles = new Map<SessionId, string>();
    for (const item of snapshot.items) {
      for (const id of item.sessionIds) {
        titles.set(id, item.title);
      }
    }
    return titles;
  }, [snapshot.items]);
  /** The Workspace each Session is accounted to, for the hover card's own three lines. */
  const workspaceBySession = useMemo(() => {
    const byId = new Map<SessionId, WorkspaceView>();
    for (const item of snapshot.items) {
      for (const id of item.sessionIds) {
        byId.set(id, item);
      }
    }
    return byId;
  }, [snapshot.items]);
  const current = useMemo(() => mainSessionId(list), [list]);
  // Roster watches are shared with the host's viewers and own no Session retain.
  // Diff the catalog instead of restarting every stream on a status update.
  const jobWatches = useRef(new Map<SessionId, () => void>());
  useEffect(() => {
    const ids = new Set<SessionId>();
    for (const id of list.ids) {
      if (list.byId[id]?.blank || archived.has(id) || list.byId[id]?.origin === 'subagent') continue;
      ids.add(id);
      const values = list.projectionsBySession?.[id]?.values;
      for (const child of values?.subagentCatalog ?? []) ids.add(child.id);
    }
    for (const [id, release] of jobWatches.current) {
      if (!ids.has(id)) { release(); jobWatches.current.delete(id); }
    }
    for (const id of ids) {
      if (!jobWatches.current.has(id)) jobWatches.current.set(id, watchJobRows(id));
    }
  }, [list, archived, watchJobRows]);
  useEffect(() => () => {
    for (const release of jobWatches.current.values()) release();
    jobWatches.current.clear();
  }, [watchJobRows]);
  const rows = useMemo(() => topRows(list, statuses, archived, current, jobs), [list, statuses, archived, current, jobs]);
  const nextGroups = useMemo(() => tab === 'workspaces'
    ? workspaceGroups(snapshot, rows, current, t('group.pinned'), t('ungrouped'), view)
    : statusGroups(rows, t, snapshot.pinnedSessionIds ?? [], t('group.pinned')),
  [tab, snapshot, rows, current, t, view.sessionOrder, view.orderBy]);
  const [interactions, setInteractions] = useState<ReadonlySet<string>>(() => new Set());
  const onInteraction = useCallback((key: string, active: boolean): void => {
    setInteractions(previous => {
      if (previous.has(key) === active) return previous;
      const next = new Set(previous);
      if (active) next.add(key); else next.delete(key);
      return next;
    });
  }, []);
  const heldGroups = useRef(nextGroups);
  const heldTab = useRef(tab);
  const locked = dragging !== null || draggingGroup !== null || interactions.size > 0;
  const groups = useMemo(() => {
    if (!locked || heldTab.current !== tab) return nextGroups;
    const latest = new Map(rows.map(row => [row.id, row]));
    return heldGroups.current.map(group => ({ ...group,
      rows: group.rows.flatMap(row => latest.has(row.id) ? [latest.get(row.id)!] : []),
    }));
  }, [locked, nextGroups, rows, tab]);
  useLayoutEffect(() => {
    if (!locked || heldTab.current !== tab) {
      heldGroups.current = nextGroups;
      heldTab.current = tab;
    }
  }, [locked, nextGroups, tab]);
  const layout = useMemo(() => layoutKeys(groups), [groups]);
  useEffect(() => { setHover(null); }, [layout.rows]);
  const attention = rows.some(row => row.state === 'input');

  const isOpen = (group: Group): boolean => tab === 'status' || (view.groupExpansion[`${tab}:${group.key}`] ?? group.defaultOpen);
  const toggle = (group: Group): void => {
    const key = `${tab}:${group.key}`;
    actions.setGroupExpanded(key, !(view.groupExpansion[key] ?? group.defaultOpen));
  };

  /**
   * Commit a row drop as the account's complete manual order. The saved list is
   * the whole account, not just the visible slice, so a later drag cannot drop
   * rows it never saw.
   */
  const reorderSessions = (account: string, targetId: SessionId, after: boolean): void => {
    const source = dragging?.sessionId;
    setDragging(null);
    setDropAt(null);
    if (source === undefined || source === targetId || dragging?.account !== account) {
      return;
    }
    const order = (groups.find(group => group.key === account)?.rows ?? [])
      .map(row => row.id)
      .filter(id => id !== source);
    const at = order.indexOf(targetId);
    if (at < 0) {
      return;
    }
    order.splice(after ? at + 1 : at, 0, source);
    actions.setSessionOrder(account, order);
    actions.setOrderBy('manual');
  };

  const rowDndFor = (account: string, enabled: boolean): RowDnd => ({
    enabled,
    dragging: dragging?.sessionId,
    hint: id => (dragging?.account === account && dropAt?.id === id ? (dropAt.after ? 'after' : 'before') : undefined),
    start: id => {
      setDragging({ sessionId: id, account });
    },
    over: (id, after) => {
      if (dragging?.account !== account) return;
      setDropAt(current => (current?.id === id && current.after === after ? current : { id, after }));
    },
    drop: (id, after) => {
      reorderSessions(account, id, after);
    },
    end: () => {
      setDragging(null);
      setDropAt(null);
    },
  });

  /** Workspace order is Host-durable, so a drop is a registry write, not local state. */
  const moveWorkspace = (beforeKey: string): void => {
    const source = draggingGroup;
    setDraggingGroup(null);
    setDropGroup(null);
    if (source === null || source === beforeKey || beforeKey === UNGROUPED_ACCOUNT) {
      return;
    }
    void insertWorkspaceBefore(source as WorkspaceId, beforeKey as WorkspaceId).catch(() => {
      // A refused move leaves the Host order as it was; there is nothing local to undo.
    });
  };

  const groupDndFor = (group: Group): GroupDnd => ({
    enabled: group.workspaceId !== undefined,
    hint: draggingGroup !== null && dropGroup === group.key && draggingGroup !== group.key,
    start: () => {
      setDraggingGroup(group.key);
    },
    over: () => {
      setDropGroup(current => (current === group.key ? current : group.key));
    },
    drop: () => {
      moveWorkspace(group.key);
    },
    end: () => {
      setDraggingGroup(null);
      setDropGroup(null);
    },
  });

  if (!wide) {
    return h('div', { className: 'dwt-rail' },
      shortcuts.length === 0 ? h('button', {
        className: 'dwt-rail-button', type: 'button', title: t('viewOptions.label'), onClick: expandSidebar,
      }, h(GROUP_ICONS[grouping], { size: 18 })) : shortcuts.map(group => h('button', {
        key: group,
        className: 'dwt-rail-button',
        type: 'button',
        title: t(GROUP_LABELS[group]),
        'data-active': grouping === group,
        'data-attention': group === 'status' && attention,
        onClick: () => {
          selectGrouping(group);
          expandSidebar();
        },
      }, h(GROUP_ICONS[group], { size: 18 }))));
  }

  const needle = query.trim().toLowerCase();
  const showNative = tab === 'workspaces' && nativeAvailable && needle === '';
  /**
   * Metadata matches first (immediate, by recency), then the Host content page
   * (de-duplicated, keeping that page's snippet). The merged list is capped, and
   * either source having more than the cap is what the footer notice reports.
   */
  const search = needle === '' ? { hits: [] as SearchHit[], hasMore: false }
    : searchHits(list, statuses, archived, workspaceTitles, needle, contentHits, t('ungrouped'), SEARCH_LIMIT,
      tab === 'workspaces' && nativeView !== null ? nativeView.archivedFilter ?? 'default' : 'show');

  /** Two skeleton rows on an empty list, one when local matches already show. */
  const skeleton = (): ReactElement => h('div', {
    key: 'pending',
    className: 'dwt-skeleton',
    role: 'status',
    'aria-label': t('search.pending'),
  }, (search.hits.length === 0 ? [0, 1] : [0]).map(index => h('div', {
    key: index,
    className: 'dwt-skeleton-row',
    'aria-hidden': true,
  },
  h('span', { className: 'dwt-skeleton-dot' }),
  h('span', { className: 'dwt-skeleton-bars' },
    h('span', { className: 'dwt-skeleton-bar' }),
    h('span', { className: 'dwt-skeleton-bar dwt-skeleton-bar-wide' })))));

  const body = needle !== ''
    ? [
      h('div', {
        key: 'hits',
        className: 'dwt-hits',
        role: 'tree',
        'aria-label': t('search.results'),
      }, search.hits.map(hit => h(SearchHitRow, {
        key: hit.id,
        hit,
        current: hit.id === current,
        t,
        openSession: openHit,
        unarchiveSession,
      }))),
      searching ? skeleton() : null,
      !searching && search.hits.length === 0
        ? h('div', { key: 'none', className: 'dwt-empty' }, t('search.empty'))
        : null,
      search.hasMore
        ? h('div', { key: 'more', className: 'dwt-hits-note' }, t('search.hasMore', { n: SEARCH_LIMIT }))
        : null,
    ]
    : list.phase === 'pending' && rows.length === 0
      ? h('div', { className: 'dwt-empty' }, t('loading'))
      : groups.length === 0
        ? h('div', { className: 'dwt-empty' }, t('empty'), h('br'), t('emptyHint'))
        : groups.map(group => h(Section, {
          key: group.key,
          group,
          statusView: tab === 'status',
          statusRow,
          useSessionAccess,
          holdLayout: locked,
          t,
          now,
          open: isOpen(group),
          onToggle: () => {
            toggle(group);
          },
          openSession,
          startSession,
          renderSlot,
          rowDnd: rowDndFor(group.key, group.draggable),
          groupDnd: groupDndFor(group),
          onHover: setHover,
          onInteraction,
          renameWorkspace,
          deleteWorkspace,
        }));

  /** The Workspace of the hovered Session, whose facts the card prints. */
  const hoveredWorkspace = hover === null ? undefined : workspaceBySession.get(hover.row.id);

  return h(StatusIconContext.Provider, { value: statusIcons }, h('div', { className: 'dwt-root' },
    h(Header, {
      grouping,
      shortcuts,
      nativeView,
      setNativeOrder,
      setNativeArchiveFilter,
      attention,
      t,
      onSelect: selectGrouping,
      query,
      onQuery: setQuery,
      searchOpen,
      onSearchOpen: setSearchOpen,
      searchRef: (node: HTMLInputElement | null): void => {
        searchInputRef.current = node;
      },
      canAdd: directoryFlow,
      onAdd: () => {
        setFlowOpen(true);
      },
      searchKeys,
      onSearchFocus: () => {
        searchInputRef.current?.focus();
      },
      rootRef: (node: HTMLDivElement | null): void => {
        searchRootRef.current = node;
      },
    }),
    flowError === null ? null : h('div', { className: 'dwt-alert', role: 'alert' },
      t('addFailed'), ': ', flowError,
      h(Button, {
        size: 'sm',
        variant: 'ghost',
        onClick: () => {
          setFlowError(null);
        },
      }, t('dismiss'))),
    showNative ? h('div', { className: 'dwt-native-host' }, renderSlot(NATIVE_SLOT, {
      wide, expandSidebar,
      ...useSectionScroller === undefined ? {} : { useSectionScroller },
    })) : h(AnimatedList, {
      context: `${tab}:${wide}:${needle !== ''}:${JSON.stringify(view.groupExpansion)}`,
      layout: layout.nested,
      dragging: dragging !== null || draggingGroup !== null,
      bindScrollerRef: sectionScroller?.bindScrollerRef,
    }, body),
    // The picking interaction fills our own hole; the trigger above only shows
    // while it has an occupant, so an empty hole leaves no dead add affordance.
    renderSlot(FLOW_SLOT, {
      open: flowOpen,
      busy: flowBusy,
      onPicked: (path: string) => {
        setFlowBusy(true);
        void createWorkspace({ path })
          .then(workspace => {
            setFlowBusy(false);
            setFlowOpen(false);
            startSession(workspace.workspaceId);
          })
          .catch((reason: unknown) => {
            setFlowBusy(false);
            setFlowOpen(false);
            setFlowError(reason instanceof Error ? reason.message : String(reason));
          });
      },
      onCancel: () => {
        setFlowOpen(false);
      },
      onError: (message: string) => {
        setFlowOpen(false);
        setFlowError(message);
      },
    }),
    // The card is fixed-positioned from the hovered row's box, so the sidebar's
    // scroll container cannot clip it.
    showNative || hover === null ? null : h('div', {
      className: 'dwt-card',
      role: 'tooltip',
      style: { top: `${hover.top}px`, left: `${hover.left}px` },
    },
    h('div', { className: 'dwt-card-title' }, hover.row.blank ? t('row.newSession') : hover.row.title),
    h('div', { className: 'dwt-card-meta' },
      hoveredWorkspace === undefined ? null : `${hoveredWorkspace.title} · `,
      hover.row.pending !== undefined
        ? t(hover.row.pending === 'approval'
          ? 'pending.approval'
          : hover.row.pending === 'plan-review' ? 'pending.planReview' : 'pending.question')
        : t(hover.row.state === 'running' ? 'status.running' : 'status.idle'),
      ' · ',
      relativeTime(hover.row.updatedAt, now, t)),
    // The shipped card's own three lines for a Workspace: title, directory, and
    // the absolute creation instant. A Session row carries the Workspace it is
    // accounted to, which is the only creation time the client holds.
    hoveredWorkspace === undefined ? null : h('div', { className: 'dwt-card-path' }, hoveredWorkspace.path),
    hoveredWorkspace === undefined ? null : h('div', { className: 'dwt-card-created' },
      createdLabel(hoveredWorkspace.createdAt, t)))));
}

/**
 * The lower-priority entry wins the shell slot, hosting the official browser
 * for native groupings and our own rows for Status. Each owns private child
 * seats: the native adapter remaps the official browser's declarations, and
 * the Status mirrors retain the shipped and third-party Session actions.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.append(style);
    return () => style.remove();
  });
  ctx.effect(() => ctx.locale.register(NS, DICTIONARIES));

  // Our registration declares the two Session-row seats below, but the shipped
  // entries that belong in them live in a slot only the entry we shadow may
  // render. `createMirror` re-registers those components into our own seats, so
  // the shipped actions, their dialogs, and third-party rows all keep working.
  let hostReady = false;
  /** Published occupancy of our directory-flow hole; the add trigger reads it. */
  const directoryFlowStore = createSnapshotStore(false);
  const nativeBrowserStore = createSnapshotStore(false);
  const nativeView = createSnapshotStore<NativeView | null>(null);
  const nativeSessionRow = createSnapshotStore<NativeSessionRow>({});
  const groupingPreferences = createSnapshotStore<GroupingPreferences>({
    statusSelected: false, shortcuts: DEFAULT_SHORTCUTS,
  }, { persist: { name: 'dsh-sidebar-plus/grouping' } });
  // New profiles use the dot preset; the running-only preference seeds upgrades.
  const previousRunningIcon = createSnapshotStore<StatusIcons['running']>(DEFAULT_STATUS_ICONS.running, {
    persist: { name: 'dsh-sidebar-plus/running-icon' },
  }).getSnapshot();
  const statusIcons = createSnapshotStore<StatusIcons>(resolveStatusIcons({ running: previousRunningIcon }), {
    persist: { name: 'dsh-sidebar-plus/status-icons' },
  });
  const setShortcut: SidebarSettingsInjected['setShortcut'] = (position, group) => {
    const current = groupingPreferences.getSnapshot();
    groupingPreferences.set({ ...current, shortcuts: setGroupingShortcut(current.shortcuts, position, group) });
  };
  let hostView: NativeViewStore | null = null;
  let stopHostView: (() => void) | undefined;
  const bindHostView = (store: NativeViewStore | null): void => {
    stopHostView?.();
    hostView = store;
    const sync = (): void => nativeView.set(store?.getSnapshot() ?? null);
    stopHostView = store?.subscribe(sync);
    sync();
  };
  const selectGrouping = (group: Grouping): void => {
    const statusSelected = group === 'status';
    if (group !== 'status') hostView?.actions.setGroupBy(group);
    const current = groupingPreferences.getSnapshot();
    if (current.statusSelected !== statusSelected) {
      groupingPreferences.set({ ...current, statusSelected });
    }
  };
  /** Bumped by the host search command; the component opens and focuses the box. */
  const searchRequests = createSnapshotStore(0);
  const addRequests = createSnapshotStore(0);
  const mirrors = [
    createNativeBrowser(ctx, () => hostReady, ready => nativeBrowserStore.set(ready), bindHostView),
    createMirror(ctx, 'sidebar.workspaces.session.menu.item', MENU_SLOT, () => hostReady),
    createMirror(ctx, 'sidebar.workspaces.session.row.action', ROW_ACTION_SLOT, () => hostReady),
    createMirror(ctx, 'sidebar.session.row.trailing', ROW_TRAILING_SLOT, () => hostReady),
    createMirror(ctx, 'sidebar.session.row.hover', ROW_HOVER_SLOT, () => hostReady),
    createMirror(ctx, 'sidebar.workspaces.directoryFlow', FLOW_SLOT, () => hostReady, count => {
      directoryFlowStore.set(count > 0);
    }),
  ];
  const syncMirrors = (): void => {
    // A mirror failure must degrade to "no mirrored rows", never take the
    // registration (and with it the whole region) down.
    try {
      for (const mirror of mirrors) {
        mirror.sync();
      }
    } catch {
      // createMirror already guards its own body; this is the last resort.
    }
  };
  ctx.effect(() => {
    const stops = [
      ctx.slots.subscribe('sidebar.workspaces', syncMirrors),
      ctx.slots.subscribe('sidebar.workspaces.session.menu.item', syncMirrors),
      ctx.slots.subscribe('sidebar.workspaces.session.row.action', syncMirrors),
      ctx.slots.subscribe('sidebar.session.row.trailing', syncMirrors),
      ctx.slots.subscribe('sidebar.session.row.hover', syncMirrors),
      ctx.slots.subscribe('sidebar.workspaces.directoryFlow', syncMirrors),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
      for (const mirror of mirrors) {
        mirror.dispose();
      }
    };
  });

  // Persisted viewing state: expansion and manual session order survive a
  // reload, and the store seat is what lets the component read and write it.
  const viewStore = createViewStore();
  // Desktop dispatches native shortcuts through the host command registry.
  // Observe the shadowed browser's request source so custom bindings work too.
  ctx.effect(() => {
    let source: StoredEntry | undefined;
    let subscriptions: (() => void)[] = [];
    const unsubscribe = (): void => {
      for (const stop of subscriptions) stop();
      subscriptions = [];
    };
    const sync = (): void => {
      const next = ctx.slots.entries('sidebar.workspaces').find(entry =>
        entry.children?.['sidebar.workspaces.directoryFlow'] !== undefined);
      if (next === source) return;
      unsubscribe();
      source = next;
      if (!next?.inject) {
        nativeSessionRow.set({});
        return;
      }
      const browser = next.inject() as unknown as WorkspaceBrowserInjected & {
        hooks: {
          contextMenuTarget?: HostObservable<{ kind: string; value: { sessionId?: SessionId } } | null>;
        };
      };
      const { hostInfo, contextMenuTarget } = browser.hooks;
      const syncRowHost = (): void => {
        const target = contextMenuTarget?.getSnapshot();
        nativeSessionRow.set({
          home: hostInfo?.getSnapshot().home,
          requestRename: browser.requestSessionRename,
          menuSessionId: target?.kind === 'session' ? target.value.sessionId : undefined,
        });
      };
      syncRowHost();
      if (hostInfo !== undefined) subscriptions.push(hostInfo.subscribe(syncRowHost));
      if (contextMenuTarget !== undefined) subscriptions.push(contextMenuTarget.subscribe(syncRowHost));
      const requests = browser.hooks.workspaceShortcuts;
      let seen = requests.getSnapshot().searchRequest;
      subscriptions.push(requests.subscribe(() => {
        const request = requests.getSnapshot();
        if (request.searchRequest !== seen) {
          seen = request.searchRequest;
          searchRequests.set(searchRequests.getSnapshot() + 1);
        }
        if (request.addRequested && browser.closeAddWorkspace) {
          browser.closeAddWorkspace();
          addRequests.set(addRequests.getSnapshot() + 1);
        }
      }));
    };
    sync();
    const stop = ctx.slots.subscribe('sidebar.workspaces', sync);
    return () => { stop(); unsubscribe(); };
  });

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section',
    id: 'dsh-sidebar-plus',
    order: 11,
    label: () => ctx.locale.bind(NS)('settings.sidebarPlus'),
    locale: NS,
    inject: (): SidebarSettingsInjected => ({
      hooks: { groupingPreferences, statusIcons },
      setShortcut,
      setIconPreset: preset => statusIcons.set(STATUS_ICON_PRESETS[preset]),
      setStatusIcon: (state, icon) => statusIcons.set(resolveStatusIcons({ ...statusIcons.getSnapshot(), [state]: icon })),
    }),
  }, SidebarSettings));

  ctx.slots.inject('sidebar.workspaces', () => {
    const dispose = ctx.slots.register({
      name: 'sidebar.workspaces',
      priority: -1,
      locale: NS,
      store: viewStore,
      children: {
        [NATIVE_SLOT]: { kind: 'single', scope: 'root' },
        [MENU_SLOT]: {
          kind: 'list',
          scope: 'root',
          // The shipped rows read `useMenuOpenState` and `useShortcuts`, so the
          // seat must declare the same factories the shipped slot declared.
          inject: {
            hooks: {
              menuOpenState: menuOpenStateFactory,
              shortcuts: ctx.shortcuts.catalog,
            },
          },
        },
        [ROW_ACTION_SLOT]: { kind: 'list', scope: 'root' },
        [ROW_TRAILING_SLOT]: { kind: 'list', scope: 'root', inline: true },
        [ROW_HOVER_SLOT]: { kind: 'list', scope: 'root' },
        [FLOW_SLOT]: { kind: 'single', scope: 'root' },
      },
      inject: (): Injected => ({
        selectGrouping,
        // The host reconciles unseen manual rows in recency order until the
        // first drag saves the account's placement.
        setNativeOrder: order => hostView?.actions.setOrderBy(order, {}),
        setNativeArchiveFilter: filter => hostView?.actions.setArchivedFilter(filter),
        watchJobRows: sessionId => ctx.jobs.watchRows(sessionId),
        openSession: sessionId => ctx.uiWorkspace.openSession(sessionId),
        startSession: workspaceId => ctx.uiWorkspace.startSession(workspaceId),
        unarchiveSession: sessionId => ctx.uiWorkspace.unarchiveSession(sessionId),
        insertWorkspaceBefore: (workspaceId, beforeWorkspaceId) =>
          ctx.workspaces.insertBefore(workspaceId, beforeWorkspaceId),
        createWorkspace: input => ctx.workspaces.create(input),
        renameWorkspace: (workspaceId, title) => ctx.workspaces.rename(workspaceId, title),
        deleteWorkspace: workspaceId => ctx.workspaces.delete(workspaceId),
        searchSessions: async (query, signal) => {
          const result = await ctx.sessions.search(query, signal);
          return result.ok
            ? { items: result.value.items, hasMore: result.value.hasMore }
            : { items: [], hasMore: false };
        },
        hooks: {
          jobs: ctx.jobs.state, directoryFlow: directoryFlowStore, nativeBrowser: nativeBrowserStore,
          nativeView, nativeSessionRow, groupingPreferences, statusIcons, addRequest: addRequests, searchRequest: searchRequests,
          shortcuts: ctx.shortcuts.catalog,
        },
      }),
    }, WorkspaceTabs);
    hostReady = true;
    syncMirrors();
    return () => {
      hostReady = false;
      for (const mirror of mirrors) {
        mirror.dispose();
      }
      dispose();
    };
  });
}
