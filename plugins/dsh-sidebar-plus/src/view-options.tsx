import { createElement as h, useState } from 'react';
import type { ChangeEvent, ReactElement } from 'react';
import {
  IconArchiveCheckOutlineRegular, IconArchiveOffOutlineRegular, IconChevronsUpDownOutlineRegular,
  IconClockOutlineRegular, IconFlatListOutlineRegular, IconFolderCloseRegular, IconQueueOutlineRegular,
  IconSlidersTwoOutlineRegular, IconWorkspaceTreeOutlineRegular, Menu, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives';
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives';
import type { InjectFace, PropsLocale } from '@deepseek-ai/dsh-client-ui-slots';
import { GROUPINGS, GROUP_LABELS } from './grouping.js';
import type { Grouping, GroupingPreferences, NativeView, NativeViewStore, ShortcutPosition } from './grouping.js';
import type { LocaleKey } from './locales.js';
import { presetOf, resolveStatusIcons, STATUS_ICON_OPTIONS, STATUS_ICON_PRESET_NAMES, STATUS_ICON_STATES, StatusMark } from './status-icons.js';
import type { StatusIconPreset, StatusIcons, StatusIconState } from './status-icons.js';

type Translate = PropsLocale<'sidebar-plus'>['t'];

export const GROUP_ICONS = {
  workspace: IconFolderCloseRegular,
  'workspace-tree': IconWorkspaceTreeOutlineRegular,
  flat: IconFlatListOutlineRegular,
  status: IconClockOutlineRegular,
};

const ARCHIVE_OPTIONS = {
  default: IconArchiveOffOutlineRegular,
  show: IconQueueOutlineRegular,
  only: IconArchiveCheckOutlineRegular,
} as const;

type ArchiveFilter = keyof typeof ARCHIVE_OPTIONS;

export function ViewOptions({ t, grouping, nativeView, onGrouping, setOrder, setArchived }: {
  t: Translate;
  grouping: Grouping;
  nativeView: NativeView | null;
  onGrouping(grouping: Grouping): void;
  setOrder(order: NativeView['orderBy']): void;
  setArchived: NativeViewStore['actions']['setArchivedFilter'];
}): ReactElement {
  const [open, setOpen] = useState(false);
  const groupings = nativeView === null ? ['workspace', 'status'] as const : GROUPINGS;
  const items: MenuEntry[] = [
    { type: 'label', id: 'group-by', text: t('groupBy.label') },
    ...groupings.map(id => ({ id, label: t(GROUP_LABELS[id]), icon: h(GROUP_ICONS[id], {}) })),
  ];
  const selectedIds: string[] = [grouping];
  if (nativeView !== null && grouping !== 'status') {
    items.push(
      { type: 'separator', id: 'order-by-separator' },
      { type: 'label', id: 'order-by', text: t('orderBy.label') },
      { id: 'manual', label: t('orderBy.manual'), icon: h(IconChevronsUpDownOutlineRegular, {}) },
      { id: 'updated', label: t('orderBy.updated'), icon: h(IconClockOutlineRegular, {}) },
      { type: 'separator', id: 'archive-separator' },
      { type: 'label', id: 'archive', text: t('archive.label') },
      ...Object.entries(ARCHIVE_OPTIONS).map(([filter, Icon]) => ({
        id: `archive.${filter}`, label: t(`archive.${filter as ArchiveFilter}`), icon: h(Icon, {}),
      })),
    );
    selectedIds.push(nativeView.orderBy, `archive.${nativeView.archivedFilter ?? 'default'}`);
  }
  return h(Menu, {
    open, items, selectedIds, align: 'end', dense: true, portal: true,
    onClose: () => setOpen(false),
    onSelect: id => {
      const group = groupings.find(group => group === id);
      if (group) onGrouping(group);
      if (id === 'manual' || id === 'updated') setOrder(id);
      const archive = (Object.keys(ARCHIVE_OPTIONS) as ArchiveFilter[]).find(filter => `archive.${filter}` === id);
      if (archive) setArchived(archive);
      setOpen(false);
    },
    anchor: h(Tooltip, {
      label: t('viewOptions.label'), side: 'bottom', delayMs: 500,
      children: h('button', {
        type: 'button', className: 'dwt-iconbutton',
        'aria-label': t('viewOptions.label'), 'aria-haspopup': 'menu', 'aria-expanded': open,
        onClick: () => setOpen(value => !value),
      }, h(IconSlidersTwoOutlineRegular, { size: 16 })),
    }),
  });
}

export interface SidebarSettingsInjected {
  hooks: {
    groupingPreferences: {
      getSnapshot(): GroupingPreferences;
      subscribe(listener: () => void): () => void;
    };
    statusIcons: {
      getSnapshot(): StatusIcons;
      subscribe(listener: () => void): () => void;
    };
  };
  setShortcut(position: ShortcutPosition, group: Grouping | null): void;
  setIconPreset(preset: StatusIconPreset): void;
  setStatusIcon(state: StatusIconState, icon: string): void;
}

export function SidebarSettings({ t, useGroupingPreferences, setShortcut, useStatusIcons, setIconPreset, setStatusIcon }:
PropsLocale<'sidebar-plus'> & InjectFace<SidebarSettingsInjected>): ReactElement {
  const shortcuts = useGroupingPreferences(value => value.shortcuts);
  const icons = resolveStatusIcons(useStatusIcons(value => value));
  const preset = presetOf(icons);
  const groupingSettings = h('fieldset', { className: 'dwt-settings-group' },
    h('legend', null, t('groupBy.shortcuts')),
    ([0, 1] as const).map(position => h('label', { key: position },
      t(position === 0 ? 'settings.first' : 'settings.second'),
      h('select', {
        value: shortcuts[position] ?? '',
        onChange: (event: ChangeEvent<HTMLSelectElement>) => {
          const value = event.target.value;
          setShortcut(position, GROUPINGS.find(group => group === value) ?? null);
        },
      },
      h('option', { value: '' }, t('settings.none')),
      GROUPINGS.map(group => h('option', { key: group, value: group }, t(GROUP_LABELS[group])))))));
  const iconSettings = h('fieldset', { className: 'dwt-settings-group' },
    h('legend', null, t('settings.statusIcons')),
    h('label', null, t('settings.iconPreset'),
      h('select', {
        value: preset,
        'aria-label': t('settings.iconPreset'),
        onChange: (event: ChangeEvent<HTMLSelectElement>) => {
          const selected = STATUS_ICON_PRESET_NAMES.find(name => name === event.target.value);
          if (selected) setIconPreset(selected);
        },
      }, STATUS_ICON_PRESET_NAMES.map(name => h('option', { key: name, value: name }, t(`settings.iconPreset.${name}`))),
      preset === 'custom' ? h('option', { value: 'custom', disabled: true }, t('settings.iconPreset.custom')) : null)),
    STATUS_ICON_STATES.map(state => h('label', { key: state }, t(`settings.${state}Icon`),
      h('span', { className: 'dwt-icon-setting' },
        h(StatusMark, { state, icons }),
        h('select', {
          value: icons[state],
          'aria-label': t(`settings.${state}Icon`),
          onChange: (event: ChangeEvent<HTMLSelectElement>) => setStatusIcon(state, event.target.value),
        }, STATUS_ICON_OPTIONS[state].map(value => h('option', { key: value, value }, t(`settings.${state}Icon.${value}` as LocaleKey))))))));
  return h('div', { className: 'dwt-settings' }, groupingSettings, iconSettings);
}
