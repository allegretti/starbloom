import React from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { STUDIO_PANEL_COLORS, StudioPanelColor } from './colors';
import { useResizablePanel } from './useResizablePanel';

export type StudioPanelVariant = 'drawer' | 'sidebar';

export interface StudioPanelProps {
  /** localStorage key used to remember this panel's width. */
  storageKey: string;
  /** Accent colour used by the resize handle. */
  color: StudioPanelColor;
  /** Width on first mount as a fraction of `window.innerWidth`. Defaults to 0.5. */
  defaultWidthRatio?: number;
  /** SSR-safe initial width rendered before the mount effect runs. */
  initialWidth?: number;
  /** `drawer` floats inside a wrapper; `sidebar` is docked to the right edge. */
  variant?: StudioPanelVariant;
  /** Forwarded to the `<aside>` element. */
  dataTestId?: string;
  /** Marks the panel with `data-settings-panel="true"` (used by tests and CSS). */
  dataSettingsPanel?: boolean;
  /** Extra classes merged onto the `<aside>` shell. */
  className?: string;
  /** Accessible name for the `<aside>` landmark (role `complementary`). */
  ariaLabel?: string;
  children?: React.ReactNode;
}

const VARIANT_CLASSES: Record<StudioPanelVariant, string> = {
  drawer:
    'pointer-events-auto relative flex h-full max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl max-md:!w-full max-md:max-w-full',
  sidebar:
    'pointer-events-auto fixed top-[50px] bottom-[38px] right-0 z-[95] flex max-w-[calc(100vw-20px)] flex-col overflow-x-hidden overflow-y-auto max-md:max-w-full',
};

/**
 * Shared right-hand panel used by Project, Timeline, Diagnostics and Settings.
 *
 * Encapsulates the layout-syncing resize behaviour (so the 3D camera re-centres
 * on the visible area) and paints the drag handle with the given `color`.
 */
export function StudioPanel({
  storageKey,
  color,
  defaultWidthRatio = 0.5,
  initialWidth = 640,
  variant = 'drawer',
  dataTestId,
  dataSettingsPanel = false,
  className,
  ariaLabel,
  children,
}: StudioPanelProps) {
  const { t } = useTranslation();
  const { panelWidth, isDragging, drawerRef, resizerRef, handlePointerDown, handleDoubleClickResizer } =
    useResizablePanel({ storageKey, defaultWidthRatio, initialWidth });
  const palette = STUDIO_PANEL_COLORS[color];

  return (
    <aside
      ref={drawerRef}
      data-testid={dataTestId}
      aria-label={ariaLabel}
      data-settings-panel={dataSettingsPanel ? 'true' : undefined}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      style={{
        width: `${panelWidth}px`,
        transition: isDragging ? 'none' : 'width 0.16s ease',
      }}
      className={cn(VARIANT_CLASSES[variant], className)}>
      <div
        ref={resizerRef}
        data-settings-resizer='true'
        onPointerDown={handlePointerDown}
        onDoubleClick={handleDoubleClickResizer}
        title={t('settings.resizeTitle')}
        aria-label={t('settings.resizeAria')}
        className={cn(
          'group absolute bottom-0 left-0 top-0 z-20 flex w-3 cursor-col-resize select-none items-center justify-center transition-colors duration-150 max-md:hidden',
          palette.hoverBg,
          isDragging ? palette.draggingBg : 'bg-transparent',
        )}>
        <div
          className={cn(
            'h-9 w-[3px] rounded-sm transition-colors duration-150',
            palette.barHover,
            isDragging ? palette.barDragging : 'bg-white/20',
          )}
        />
      </div>
      {children}
    </aside>
  );
}

export default StudioPanel;
