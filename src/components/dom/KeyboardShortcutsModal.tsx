import React, { useEffect, useState } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { useStarBloomEvent } from '@/lib/starbloomEvents';
import type { MessageKey } from '@/i18n';

interface ShortcutEntry {
  keys: string[];
  labelKey: MessageKey;
}

interface ShortcutGroup {
  titleKey: MessageKey;
  items: ShortcutEntry[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    titleKey: 'shortcuts.group.navigation',
    items: [
      { keys: ['⌘', 'K'], labelKey: 'shortcuts.spotlight' },
      { keys: ['⌘', ','], labelKey: 'shortcuts.settings' },
      { keys: ['?'], labelKey: 'shortcuts.help' },
      { keys: ['Esc'], labelKey: 'shortcuts.close' },
    ],
  },
  {
    titleKey: 'shortcuts.group.camera',
    items: [
      { keys: ['2'], labelKey: 'shortcuts.mode2d' },
      { keys: ['3'], labelKey: 'shortcuts.mode3d' },
      { keys: ['F'], labelKey: 'shortcuts.fit' },
      { keys: ['+', '−'], labelKey: 'shortcuts.zoom' },
      { keys: ['Shift', 'Drag'], labelKey: 'shortcuts.pan' },
    ],
  },
  {
    titleKey: 'shortcuts.group.project',
    items: [
      { keys: ['A'], labelKey: 'shortcuts.mesh' },
      { keys: ['P'], labelKey: 'shortcuts.presentation' },
      { keys: ['I'], labelKey: 'shortcuts.isolateDiff' },
      { keys: ['M'], labelKey: 'shortcuts.minimap' },
    ],
  },
  {
    titleKey: 'shortcuts.group.timelineVideo',
    items: [
      { keys: ['Space'], labelKey: 'shortcuts.playPause' },
      { keys: ['H'], labelKey: 'shortcuts.history' },
      { keys: ['⌘', 'Z'], labelKey: 'shortcuts.undo' },
      { keys: ['⌘', '⇧', 'Z'], labelKey: 'shortcuts.redo' },
      { keys: ['Del'], labelKey: 'shortcuts.deleteLayer' },
    ],
  },
];

/**
 * Global `?` keyboard shortcuts reference modal.
 */
export function KeyboardShortcutsModal() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  useStarBloomEvent('starbloom:openshortcuts', () => setOpen(true));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setOpen(false);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || target?.isContentEditable) return;

      if (e.key === '?') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [open]);

  if (!open) return null;

  return (
    <div
      data-testid='shortcuts-modal-backdrop'
      onClick={() => setOpen(false)}
      className='fixed inset-0 z-[160] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in'>
      <div
        role='dialog'
        aria-modal='true'
        aria-labelledby='shortcuts-modal-title'
        data-testid='shortcuts-modal'
        onClick={(e) => e.stopPropagation()}
        className='w-full max-w-2xl rounded-2xl border border-white/15 bg-[rgba(13,17,28,0.96)] p-5 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.75)] backdrop-blur-xl'>
        <div className='mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3'>
          <div className='flex flex-col'>
            <h2 id='shortcuts-modal-title' className='m-0 text-sm font-semibold text-white'>
              {t('shortcuts.title')}
            </h2>
            <p className='m-0 text-[11.5px] text-slate-400'>{t('shortcuts.subtitle')}</p>
          </div>
          <button
            type='button'
            onClick={() => setOpen(false)}
            aria-label={t('common.close')}
            className='flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-base leading-none text-slate-400 transition hover:border-white/25 hover:bg-white/10 hover:text-white'>
            ×
          </button>
        </div>

        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {SHORTCUT_GROUPS.map((group) => (
            <section
              key={group.titleKey}
              className='flex flex-col gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3'>
              <h3 className='m-0 mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400'>
                {t(group.titleKey)}
              </h3>
              {group.items.map((item) => (
                <div key={item.labelKey} className='flex items-center justify-between gap-2 text-xs'>
                  <span className='text-slate-200'>{t(item.labelKey)}</span>
                  <span className='flex flex-shrink-0 items-center gap-1'>
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className='inline-flex min-w-[20px] items-center justify-center rounded border border-white/15 bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-100'>
                        {key}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

export default KeyboardShortcutsModal;
