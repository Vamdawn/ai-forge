import { createContext, createElement as h, useContext } from 'react';
import type { ReactElement } from 'react';
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives';

export const RUNNING_ICONS = ['pulse', 'native', 'ring', 'dots'] as const;
export type RunningIcon = typeof RUNNING_ICONS[number];
export const DEFAULT_RUNNING_ICON: RunningIcon = 'pulse';

export function resolveRunningIcon(value: unknown): RunningIcon {
  return RUNNING_ICONS.find(icon => icon === value) ?? DEFAULT_RUNNING_ICON;
}

export const RunningIconContext = createContext<RunningIcon>(DEFAULT_RUNNING_ICON);

/** One glyph for session rows, hover cards and the settings preview. */
export function RunningMark({ icon }: { readonly icon?: RunningIcon }): ReactElement {
  const preference = useContext(RunningIconContext);
  const style = icon ?? preference;
  const glyph = style === 'native' ? h(StateDot, { state: 'ongoing' }) : h('svg', {
    width: 14, height: 14, viewBox: '0 0 24 24', 'aria-hidden': true,
  }, style === 'ring'
    ? h('circle', { className: 'dwt-running-arc', cx: 12, cy: 12, r: 9.5 })
    : style === 'pulse'
      ? [
        h('circle', { key: 'halo', className: 'dwt-running-halo', cx: 12, cy: 12, r: 9.5 }),
        h('circle', { key: 'core', cx: 12, cy: 12, r: 5, fill: 'currentColor' }),
      ]
      : [4, 12, 20].map(cx => h('circle', { key: cx, cx, cy: 12, r: 2.8, fill: 'currentColor' })));
  return h('span', {
    className: 'dwt-running-mark', 'data-state': 'ongoing', 'data-style': style, 'aria-hidden': true,
  }, glyph);
}
