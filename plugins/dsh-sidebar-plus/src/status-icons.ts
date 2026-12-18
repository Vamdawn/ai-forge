import { createContext, createElement as h, useContext } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { IconWarningOutlineRegular, StateDot } from '@deepseek-ai/dsh-client-ui-primitives';

export const STATUS_ICON_OPTIONS = {
  running: ['pulse', 'native', 'ring', 'dots'],
  waiting: ['dot', 'halo', 'warning', 'bubble', 'pause'],
  done: ['dot', 'check-circle', 'check'],
  idle: ['empty', 'hollow', 'dash'],
} as const;
export const STATUS_ICON_STATES = ['running', 'waiting', 'done', 'idle'] as const;
export type StatusIconState = typeof STATUS_ICON_STATES[number];
export type StatusIcons = { readonly [State in StatusIconState]: typeof STATUS_ICON_OPTIONS[State][number] };
type StatusIcon = StatusIcons[StatusIconState];

export const STATUS_ICON_PRESETS = {
  dots: { running: 'pulse', waiting: 'dot', done: 'dot', idle: 'empty' },
  rings: { running: 'ring', waiting: 'warning', done: 'check-circle', idle: 'empty' },
} as const satisfies Record<string, StatusIcons>;
export const STATUS_ICON_PRESET_NAMES = ['dots', 'rings'] as const;
export type StatusIconPreset = typeof STATUS_ICON_PRESET_NAMES[number];
export const DEFAULT_STATUS_ICONS: StatusIcons = STATUS_ICON_PRESETS.dots;

function resolveChoice<T extends string>(choices: readonly T[], value: unknown, fallback: T): T {
  return choices.find(choice => choice === value) ?? fallback;
}

/** An old installation may have a running-only preference; damaged or newer fields fall back independently. */
export function resolveStatusIcons(value: unknown): StatusIcons {
  const icons = value !== null && typeof value === 'object' ? value as Partial<Record<StatusIconState, unknown>> : {};
  return {
    running: resolveChoice(STATUS_ICON_OPTIONS.running, icons.running, DEFAULT_STATUS_ICONS.running),
    waiting: resolveChoice(STATUS_ICON_OPTIONS.waiting, icons.waiting, DEFAULT_STATUS_ICONS.waiting),
    done: resolveChoice(STATUS_ICON_OPTIONS.done, icons.done, DEFAULT_STATUS_ICONS.done),
    idle: resolveChoice(STATUS_ICON_OPTIONS.idle, icons.idle, DEFAULT_STATUS_ICONS.idle),
  };
}

export function presetOf(icons: StatusIcons): StatusIconPreset | 'custom' {
  return STATUS_ICON_PRESET_NAMES.find(preset =>
    STATUS_ICON_STATES.every(state => STATUS_ICON_PRESETS[preset][state] === icons[state])) ?? 'custom';
}

export const StatusIconContext = createContext<StatusIcons>(DEFAULT_STATUS_ICONS);

const circle = (className: string, r = 9.5): ReactElement => h('circle', { className, cx: 12, cy: 12, r });
const dot = (): ReactElement => h('circle', { cx: 12, cy: 12, r: 5.14, fill: 'currentColor' });
const path = (d: string): ReactElement => h('path', { className: 'dwt-status-outline', d });

function iconShape(icon: StatusIcon): ReactNode {
  switch (icon) {
    case 'ring': return circle('dwt-running-arc');
    case 'pulse': return h('g', null, circle('dwt-running-halo'), dot());
    case 'dots': return [4, 12, 20].map(cx => h('circle', { key: cx, cx, cy: 12, r: 2.8, fill: 'currentColor' }));
    case 'dot': return dot();
    case 'halo': return h('g', null, circle('dwt-waiting-halo'), dot());
    case 'bubble': return h('g', null,
      path('M5 3.5h14a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2h-9l-5.5 3v-3.2a2 2 0 0 1-1.5-1.9V5.5a2 2 0 0 1 2-2Z'),
      [8, 12, 16].map(cx => h('circle', { key: cx, cx, cy: 10.75, r: 1.25, fill: 'currentColor' })));
    case 'pause': return h('g', null, circle('dwt-status-outline'), path('M9.5 8v8m5-8v8'));
    case 'check-circle': return h('g', null, circle('dwt-status-outline'), path('m7.5 12 3 3 6-6'));
    case 'check': return path('m4.8 12.2 4.5 4.5 9.9-9.9');
    case 'hollow': return circle('dwt-status-outline', 5);
    case 'dash': return path('M7.5 12h9');
    default: return null;
  }
}

/** One glyph for session rows, hover cards and the settings preview. */
export function StatusMark({ state, icons }: { readonly state: StatusIconState; readonly icons?: StatusIcons }): ReactElement {
  const preference = useContext(StatusIconContext);
  const style = (icons ?? preference)[state];
  let glyph: ReactNode = null;
  if (style === 'native') {
    glyph = h(StateDot, { state: 'ongoing' });
  } else if (style === 'warning') {
    glyph = h(IconWarningOutlineRegular, { size: 14 });
  } else if (style !== 'empty') {
    glyph = h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': true }, iconShape(style));
  }
  return h('span', {
    className: 'dwt-status-mark', 'data-state': state, 'data-style': style, 'aria-hidden': true,
  }, glyph);
}
