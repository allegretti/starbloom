import React, { useEffect, useRef, useState } from 'react';
import type {
  ProjectCameraPreset,
  StageHudType,
  TextAlign,
  VideoResolution,
  VideoSource,
  VideoStageLayer,
} from '@/lib/videoStudioTypes';
import { DEFAULT_HUD_BG_BLUR, DEFAULT_HUD_BG_OPACITY, VIDEO_RESOLUTION_DIMS } from '@/lib/videoStudioTypes';
import { isSvgFile, normalizeSvgLogoDataUrl } from '@/lib/svgLogo';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import { cn } from '@/lib/cn';

export interface VideoToolbarProps {
  source: VideoSource;
  onSourceChange: (source: VideoSource) => void;
  diffBase?: string;
  diffBaseOptions?: string[];
  onDiffBaseChange?: (base: string) => void;
  onCopySpec?: () => void;
  projectPreset?: ProjectCameraPreset;
  onProjectPresetChange?: (preset: ProjectCameraPreset) => void;
  onAddText: () => void;
  onAddBrandLogo: () => void;
  onUploadLogoDataUrl: (dataUrl: string, label: string) => void;
  hudVisibility: Record<StageHudType, boolean>;
  onToggleHud: (hudType: StageHudType) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onDeleteSelected?: () => void;
  selectedLayer: VideoStageLayer | null;
  onUpdateSelectedLayer: (patch: Partial<VideoStageLayer>) => void;
  resolution: VideoResolution;
  onResolutionChange: (res: VideoResolution) => void;
  fps: 30 | 60;
  onFpsChange: (fps: 30 | 60) => void;
  format: 'mp4' | 'webm';
  onFormatChange: (fmt: 'mp4' | 'webm') => void;
  hasFfmpeg: boolean;
  locked?: boolean;
  surfaceMode?: 'dark' | 'light';
}

const COLOR_SWATCHES = [
  '#f8fafc',
  '#f43f5e',
  '#ec4899',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#94a3b8',
  '#0f172a',
  '#fde047',
];

const FONT_FAMILIES = [
  { label: 'Inter', value: 'Inter, -apple-system, sans-serif' },
  { label: 'System Sans', value: '-apple-system, BlinkMacSystemFont, sans-serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', ui-monospace, monospace" },
  { label: 'Georgia', value: 'Georgia, serif' },
];

/**
 * Always-open, strictly single-row macOS Preview-style Video Studio toolbar.
 */
export function VideoToolbar({
  source,
  onSourceChange,
  diffBase = 'HEAD~1',
  diffBaseOptions = ['HEAD~1', 'main'],
  onDiffBaseChange,
  onCopySpec,
  onAddText,
  onAddBrandLogo,
  onUploadLogoDataUrl,
  hudVisibility,
  onToggleHud,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onDeleteSelected,
  selectedLayer,
  onUpdateSelectedLayer,
  resolution,
  onResolutionChange,
  fps,
  onFpsChange,
  format,
  onFormatChange,
  hasFfmpeg,
  locked = false,
  surfaceMode = 'dark',
}: VideoToolbarProps) {
  const { t } = useTranslation();
  const [openPopover, setOpenPopover] = useState<'logo' | 'color' | 'font' | 'opacity' | null>(null);
  const [fontSizeDraft, setFontSizeDraft] = useState('24');
  const [opacityDraft, setOpacityDraft] = useState('100%');
  const [isEditingOpacity, setIsEditingOpacity] = useState(false);

  const toolbarRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = toolbarRef.current;
    if (!el || typeof document === 'undefined') return;
    const syncHeight = () => {
      const h = Math.max(42, Math.round(el.getBoundingClientRect().height || el.offsetHeight || 42));
      document.documentElement.style.setProperty('--starbloom-video-toolbar-height', `${h}px`);
      emit('starbloom:chromeresize', { videoToolbarHeight: h });
    };
    syncHeight();
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        document.documentElement.style.removeProperty('--starbloom-video-toolbar-height');
        emit('starbloom:chromeresize', { videoToolbarHeight: 42 });
      };
    }
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--starbloom-video-toolbar-height');
      emit('starbloom:chromeresize', { videoToolbarHeight: 42 });
    };
  }, []);

  useEffect(() => {
    if (locked) setOpenPopover(null);
  }, [locked]);

  useEffect(() => {
    if (selectedLayer) {
      setFontSizeDraft(String(Math.round(selectedLayer.fontSize)));
      if (!isEditingOpacity) {
        setOpacityDraft(`${Math.round(selectedLayer.opacity)}%`);
      }
    }
  }, [selectedLayer, isEditingOpacity]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const isLight = surfaceMode === 'light';
  const barCls = isLight
    ? 'border-slate-900/10 bg-white/88 text-slate-900'
    : 'border-white/[0.08] bg-[var(--starbloom-bg,rgba(15,20,32,0.9))] text-slate-100';
  const pillGroupCls = isLight ? 'border-slate-900/12 bg-slate-100/90' : 'border-white/10 bg-[#0b101b]';
  const btnCls = isLight
    ? 'border-slate-900/12 bg-slate-100/80 hover:bg-slate-200/80 text-slate-800'
    : 'border-white/10 bg-white/5 hover:bg-white/15 text-slate-100';
  const popoverCls = isLight
    ? 'border-slate-900/15 bg-white/98 text-slate-900'
    : 'border-white/15 bg-[#12192b]/98 text-slate-100';
  const activePinkCls = isLight
    ? 'bg-pink-500/15 text-pink-700 border border-pink-500/45 font-medium'
    : 'bg-pink-500/20 text-pink-300 border border-pink-400/40 font-medium';
  const dividerCls = isLight ? 'bg-slate-900/10' : 'bg-white/10';

  const isTextSelected = selectedLayer?.kind === 'text';
  const isHudSelected = selectedLayer?.kind === 'hud';

  const commitFontSize = () => {
    if (!selectedLayer) return;
    const parsed = parseInt(fontSizeDraft, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(8, Math.min(96, parsed));
      onUpdateSelectedLayer({ fontSize: clamped });
      setFontSizeDraft(String(clamped));
    } else {
      setFontSizeDraft(String(Math.round(selectedLayer.fontSize)));
    }
  };

  const commitOpacity = () => {
    setIsEditingOpacity(false);
    if (!selectedLayer) return;
    const parsed = parseInt(opacityDraft.replace(/[^0-9]/g, ''), 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.max(10, Math.min(100, parsed));
      onUpdateSelectedLayer({ opacity: clamped });
      setOpacityDraft(`${clamped}%`);
    } else {
      setOpacityDraft(`${Math.round(selectedLayer.opacity)}%`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const label = file.name.replace(/\.[^/.]+$/, '') || 'Logo';
    const reader = new FileReader();
    if (isSvgFile(file)) {
      reader.onload = (ev) => {
        const raw = ev.target?.result;
        if (typeof raw === 'string' && raw) {
          const normalized = normalizeSvgLogoDataUrl(raw);
          if (normalized) {
            onUploadLogoDataUrl(normalized, label);
          }
        }
      };
      reader.readAsText(file);
    } else {
      reader.onload = (ev) => {
        const url = ev.target?.result;
        if (typeof url === 'string' && url) {
          onUploadLogoDataUrl(url, label);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
    setOpenPopover(null);
  };

  return (
    <section
      ref={toolbarRef}
      role='toolbar'
      aria-label={t('video.toolbarAria')}
      aria-disabled={locked || undefined}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'fixed top-[50px] left-0 right-0 z-[88] flex min-h-[42px] flex-wrap items-center gap-x-2 gap-y-1.5 border-b px-3 py-1 backdrop-blur-md shadow-sm select-none transition-opacity',
        locked && 'pointer-events-none opacity-45',
        barCls,
      )}>
      {/* 1. Content Source Switch */}
      <div
        className={cn('flex shrink-0 items-center rounded-md border p-0.5', pillGroupCls)}
        role='group'
        aria-label={t('video.sourceAria')}>
        <button
          type='button'
          data-testid='source-project-btn'
          onClick={() => onSourceChange('project')}
          className={cn(
            'rounded px-2.5 py-0.5 text-xs transition cursor-pointer',
            source === 'project' ? activePinkCls : 'text-slate-400 hover:text-current',
          )}>
          {t('video.sourceProject')}
        </button>
        <button
          type='button'
          data-testid='source-timeline-btn'
          onClick={() => onSourceChange('timeline')}
          className={cn(
            'rounded px-2.5 py-0.5 text-xs transition cursor-pointer',
            source === 'timeline' ? activePinkCls : 'text-slate-400 hover:text-current',
          )}>
          {t('video.sourceTimeline')}
        </button>
        <button
          type='button'
          data-testid='source-diff-btn'
          onClick={() => onSourceChange('diff')}
          className={cn(
            'rounded px-2.5 py-0.5 text-xs transition cursor-pointer',
            source === 'diff' ? activePinkCls : 'text-slate-400 hover:text-current',
          )}>
          {t('video.sourceDiff')}
        </button>
      </div>

      {source === 'diff' && onDiffBaseChange && (
        <select
          aria-label={t('video.diffBaseAria')}
          data-testid='diff-base-select'
          value={diffBase}
          onChange={(e) => onDiffBaseChange(e.target.value)}
          className={cn(
            'h-7 max-w-[120px] shrink-0 rounded-md border px-2 text-[11px] font-medium outline-none cursor-pointer',
            pillGroupCls,
          )}>
          {diffBaseOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}

      <div className={cn('h-4 w-px shrink-0', dividerCls)} />

      {/* 2. Markup Tools (Icons + Tooltips) */}
      <div className='flex shrink-0 items-center gap-1'>
        <button
          type='button'
          data-testid='toolbar-add-text'
          title={t('video.addText')}
          aria-label={t('video.addText')}
          onClick={onAddText}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer',
            btnCls,
          )}>
          <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='M4 7V4h16v3M9 20h6M12 4v16' />
          </svg>
        </button>

        <div className='relative shrink-0'>
          <button
            type='button'
            data-testid='toolbar-add-logo'
            title={t('video.addLogo')}
            aria-label={t('video.addLogo')}
            onClick={() => setOpenPopover((p) => (p === 'logo' ? null : 'logo'))}
            className={cn('flex h-7 items-center gap-0.5 rounded-md border px-1.5 transition cursor-pointer', btnCls)}>
            <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <rect x='3' y='3' width='18' height='18' rx='2' />
              <circle cx='8.5' cy='8.5' r='1.5' />
              <path d='m21 15-5-5L5 21' />
            </svg>
            <svg
              className='h-2.5 w-2.5 opacity-70'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.2'>
              <path d='m6 9 6 6 6-6' />
            </svg>
          </button>

          <input
            ref={fileInputRef}
            data-testid='logo-upload-input'
            type='file'
            accept='image/*'
            onChange={handleFileChange}
            className='hidden'
          />

          {openPopover === 'logo' && (
            <div
              className={cn(
                'absolute left-0 top-[calc(100%+7px)] z-50 w-44 rounded-xl border p-1.5 shadow-2xl backdrop-blur-md',
                popoverCls,
              )}>
              <button
                type='button'
                data-testid='insert-brand-logo-btn'
                onClick={() => {
                  onAddBrandLogo();
                  setOpenPopover(null);
                }}
                className='flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10 transition cursor-pointer'>
                <span>{t('video.insertBrandLogo')}</span>
              </button>
              <button
                type='button'
                data-testid='upload-logo-btn'
                onClick={() => fileInputRef.current?.click()}
                className='flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-white/10 transition cursor-pointer'>
                <span>{t('video.uploadLogo')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={cn('h-4 w-px shrink-0', dividerCls)} />

      {/* 3. Individual Stage HUD Switch Icons */}
      <div className='flex shrink-0 items-center gap-1' role='group' aria-label={t('video.hudSwitchesAria')}>
        <button
          type='button'
          data-testid='hud-switch-date'
          aria-pressed={hudVisibility.date}
          title={t('video.toggleDateHud')}
          aria-label={t('video.toggleDateHud')}
          onClick={() => onToggleHud('date')}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer',
            hudVisibility.date ? activePinkCls : btnCls,
          )}>
          <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <rect x='3' y='4' width='18' height='18' rx='2' />
            <path d='M16 2v4M8 2v4M3 10h18' />
          </svg>
        </button>

        <button
          type='button'
          data-testid='hud-switch-contrib'
          aria-pressed={hudVisibility.contrib}
          title={t('video.toggleContribHud')}
          aria-label={t('video.toggleContribHud')}
          onClick={() => onToggleHud('contrib')}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer',
            hudVisibility.contrib ? activePinkCls : btnCls,
          )}>
          <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' />
            <circle cx='9' cy='7' r='4' />
            <path d='M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' />
          </svg>
        </button>

        <button
          type='button'
          data-testid='hud-switch-tech'
          aria-pressed={hudVisibility.tech}
          title={t('video.toggleTechHud')}
          aria-label={t('video.toggleTechHud')}
          onClick={() => onToggleHud('tech')}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer',
            hudVisibility.tech ? activePinkCls : btnCls,
          )}>
          <svg className='h-4 w-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='m12 2 9 4.9v10.2L12 22l-9-4.9V6.9L12 2z' />
            <path d='M12 22V12M21 6.9 12 12 3 6.9' />
          </svg>
        </button>
      </div>

      <div className={cn('h-4 w-px shrink-0', dividerCls)} />

      {/* 3.5. Undo / Redo */}
      <div className='flex shrink-0 items-center gap-1'>
        <button
          type='button'
          data-testid='toolbar-undo-btn'
          title={t('video.undo')}
          aria-label={t('video.undo')}
          disabled={!canUndo || !onUndo}
          onClick={() => onUndo?.()}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-35',
            btnCls,
          )}>
          <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='M3 7v6h6' strokeLinecap='round' strokeLinejoin='round' />
            <path d='M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13' strokeLinecap='round' strokeLinejoin='round' />
          </svg>
        </button>
        <button
          type='button'
          data-testid='toolbar-redo-btn'
          title={t('video.redo')}
          aria-label={t('video.redo')}
          disabled={!canRedo || !onRedo}
          onClick={() => onRedo?.()}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-35',
            btnCls,
          )}>
          <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='M21 7v6h-6' strokeLinecap='round' strokeLinejoin='round' />
            <path d='M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13' strokeLinecap='round' strokeLinejoin='round' />
          </svg>
        </button>
      </div>

      <div className={cn('h-4 w-px shrink-0', dividerCls)} />

      {/* 4. Contextual Selection Tools: Color (square + ▾), macOS Preview Aa ▾, Photoshop Opacity */}
      <div
        className={cn(
          'flex shrink-0 items-center gap-1.5 transition-opacity',
          !selectedLayer && 'pointer-events-none opacity-40',
        )}>
        {/* Collapsible Color Square + ▾ */}
        <div className='relative shrink-0'>
          <button
            type='button'
            data-testid='toolbar-color-trigger'
            title={t('video.elementColor')}
            aria-label={t('video.elementColor')}
            onClick={() => setOpenPopover((p) => (p === 'color' ? null : 'color'))}
            className={cn('flex h-7 items-center gap-1 rounded-md border px-1.5 transition cursor-pointer', btnCls)}>
            <span
              className='inline-block h-4 w-4 rounded-[3px] border border-white/40'
              style={{ background: selectedLayer?.color || '#f8fafc' }}
            />
            <svg className='h-3 w-3 opacity-75' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2'>
              <path d='m6 9 6 6 6-6' />
            </svg>
          </button>

          {openPopover === 'color' && selectedLayer && (
            <div
              className={cn(
                'absolute left-0 top-[calc(100%+7px)] z-50 w-44 rounded-xl border p-2.5 shadow-2xl backdrop-blur-md',
                popoverCls,
              )}>
              <div className='mb-2 grid grid-cols-5 gap-1.5'>
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type='button'
                    onClick={() => {
                      onUpdateSelectedLayer({ color: hex });
                      setOpenPopover(null);
                    }}
                    className='h-6 w-6 rounded-[4px] border border-white/25 transition hover:scale-105 cursor-pointer'
                    style={{ background: hex }}
                    aria-label={`Color ${hex}`}
                  />
                ))}
              </div>
              <label
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-2 border-t pt-2 text-xs',
                  dividerCls,
                )}>
                <span>Custom</span>
                <span className='flex items-center gap-1.5'>
                  <span className='font-mono text-[11px] opacity-70'>{selectedLayer.color.toLowerCase()}</span>
                  <input
                    type='color'
                    aria-label='Custom Color'
                    value={selectedLayer.color}
                    onChange={(e) => onUpdateSelectedLayer({ color: e.target.value })}
                    className='h-6 w-6 cursor-pointer border-0 bg-transparent p-0'
                  />
                </span>
              </label>
            </div>
          )}
        </div>

        {/* macOS Preview Aa ▾ Typography Popover */}
        <div className='relative shrink-0'>
          <button
            type='button'
            data-testid='toolbar-font-trigger'
            title='Typography & Alignment'
            aria-label='Typography & Alignment'
            onClick={() => setOpenPopover((p) => (p === 'font' ? null : 'font'))}
            className={cn(
              'flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition cursor-pointer',
              btnCls,
            )}>
            <span className='font-serif text-[13px] tracking-tight'>Aa</span>
            <svg className='h-3 w-3 opacity-75' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2'>
              <path d='m6 9 6 6 6-6' />
            </svg>
          </button>

          {openPopover === 'font' && selectedLayer && (
            <div
              className={cn(
                'absolute left-1/2 top-[calc(100%+9px)] z-50 w-[256px] -translate-x-1/2 space-y-2 rounded-xl border p-2.5 shadow-2xl backdrop-blur-md',
                popoverCls,
              )}>
              {/* Row 1: Font Family + Color Swatch */}
              <div className='flex items-center gap-2'>
                <select
                  aria-label='Font Family'
                  disabled={!isTextSelected}
                  value={isTextSelected ? selectedLayer.fontFamily : FONT_FAMILIES[0]!.value}
                  onChange={(e) => onUpdateSelectedLayer({ fontFamily: e.target.value })}
                  className={cn(
                    'h-7 flex-1 rounded-md border px-2 text-xs outline-none disabled:opacity-50',
                    pillGroupCls,
                  )}>
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <label
                  className='relative block h-7 w-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-white/25'
                  title='Text Color'>
                  <span className='block h-full w-full' style={{ background: selectedLayer.color }} />
                  <input
                    type='color'
                    value={selectedLayer.color}
                    onChange={(e) => onUpdateSelectedLayer({ color: e.target.value })}
                    className='absolute inset-0 h-full w-full cursor-pointer opacity-0'
                  />
                </label>
              </div>

              {/* Row 2: Editable pt input + vertical stepper + B/I/U */}
              <div className='flex items-center gap-1.5'>
                <div className={cn('flex h-7 flex-1 items-center rounded-md border px-2', pillGroupCls)}>
                  <input
                    type='text'
                    inputMode='numeric'
                    aria-label='Font Size pt'
                    value={fontSizeDraft}
                    onChange={(e) => setFontSizeDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitFontSize();
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    onBlur={commitFontSize}
                    className='w-full bg-transparent text-center font-mono text-xs outline-none'
                  />
                  <span className='ml-0.5 text-[11px] opacity-60'>pt</span>
                </div>

                <div className={cn('flex h-7 w-5 shrink-0 flex-col overflow-hidden rounded-md border', pillGroupCls)}>
                  <button
                    type='button'
                    aria-label='Increase Font Size'
                    onClick={() =>
                      onUpdateSelectedLayer({ fontSize: Math.min(96, Math.round(selectedLayer.fontSize) + 2) })
                    }
                    className={cn(
                      'flex flex-1 items-center justify-center border-b hover:bg-white/10 cursor-pointer',
                      dividerCls,
                    )}>
                    <svg
                      className='h-2.5 w-2.5'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2.6'>
                      <path d='m18 15-6-6-6 6' />
                    </svg>
                  </button>
                  <button
                    type='button'
                    aria-label='Decrease Font Size'
                    onClick={() =>
                      onUpdateSelectedLayer({ fontSize: Math.max(8, Math.round(selectedLayer.fontSize) - 2) })
                    }
                    className='flex flex-1 items-center justify-center hover:bg-white/10 cursor-pointer'>
                    <svg
                      className='h-2.5 w-2.5'
                      viewBox='0 0 24 24'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2.6'>
                      <path d='m6 9 6 6 6-6' />
                    </svg>
                  </button>
                </div>

                <div className={cn('flex h-7 shrink-0 items-center gap-0.5 rounded-md border p-0.5', pillGroupCls)}>
                  <button
                    type='button'
                    disabled={!isTextSelected}
                    aria-label='Bold'
                    onClick={() => isTextSelected && onUpdateSelectedLayer({ bold: !selectedLayer.bold })}
                    className={cn(
                      'h-full w-7 rounded text-xs font-bold transition disabled:opacity-40 cursor-pointer',
                      isTextSelected && selectedLayer.bold ? activePinkCls : 'hover:bg-white/10',
                    )}>
                    B
                  </button>
                  <button
                    type='button'
                    disabled={!isTextSelected}
                    aria-label='Italic'
                    onClick={() => isTextSelected && onUpdateSelectedLayer({ italic: !selectedLayer.italic })}
                    className={cn(
                      'h-full w-7 rounded font-serif text-xs italic transition disabled:opacity-40 cursor-pointer',
                      isTextSelected && selectedLayer.italic ? activePinkCls : 'hover:bg-white/10',
                    )}>
                    I
                  </button>
                  <button
                    type='button'
                    disabled={!isTextSelected}
                    aria-label='Underline'
                    onClick={() => isTextSelected && onUpdateSelectedLayer({ underline: !selectedLayer.underline })}
                    className={cn(
                      'h-full w-7 rounded text-xs underline transition disabled:opacity-40 cursor-pointer',
                      isTextSelected && selectedLayer.underline ? activePinkCls : 'hover:bg-white/10',
                    )}>
                    U
                  </button>
                </div>
              </div>

              {/* Row 3: 4-way Alignment */}
              <div
                className={cn('grid h-7 grid-cols-4 gap-0.5 rounded-md border p-0.5', pillGroupCls)}
                role='group'
                aria-label='Text alignment'>
                {(['left', 'center', 'right', 'justify'] as TextAlign[]).map((align) => {
                  const active = isTextSelected && selectedLayer.textAlign === align;
                  return (
                    <button
                      key={align}
                      type='button'
                      disabled={!isTextSelected}
                      aria-label={`Align ${align}`}
                      onClick={() => isTextSelected && onUpdateSelectedLayer({ textAlign: align })}
                      className={cn(
                        'flex items-center justify-center rounded transition disabled:opacity-40 cursor-pointer',
                        active ? activePinkCls : 'hover:bg-white/10',
                      )}>
                      <svg
                        className='h-3.5 w-3.5'
                        viewBox='0 0 24 24'
                        fill='none'
                        stroke='currentColor'
                        strokeWidth='2'>
                        {align === 'left' && <path d='M4 6h16M4 12h10M4 18h14' />}
                        {align === 'center' && <path d='M4 6h16M7 12h10M5 18h14' />}
                        {align === 'right' && <path d='M4 6h16M10 12h10M6 18h14' />}
                        {align === 'justify' && <path d='M4 6h16M4 12h16M4 18h16' />}
                      </svg>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Photoshop-style Opacity Pill: [droplet] [100%] [▾] + Collapsible Slider (+ HUD Backdrop Controls) */}
        <div className='relative shrink-0'>
          <div
            className={cn('flex h-7 items-center overflow-hidden rounded-md border', pillGroupCls)}
            title={isHudSelected ? 'Opacity, Background & Blur' : 'Opacity'}>
            <span className='flex items-center pl-2 pr-1 opacity-75'>
              <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
                <path d='M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z' />
              </svg>
            </span>
            <input
              type='text'
              inputMode='numeric'
              aria-label='Opacity percentage'
              value={opacityDraft}
              onFocus={(e) => {
                setIsEditingOpacity(true);
                setOpacityDraft(opacityDraft.replace('%', ''));
                requestAnimationFrame(() => e.target.select());
              }}
              onChange={(e) => setOpacityDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitOpacity();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              onBlur={commitOpacity}
              className='h-full w-10 bg-transparent text-center font-mono text-xs outline-none'
            />
            <button
              type='button'
              data-testid='toolbar-opacity-trigger'
              aria-label='Open Opacity Slider'
              onClick={() => setOpenPopover((p) => (p === 'opacity' ? null : 'opacity'))}
              className={cn(
                'flex h-full w-5 items-center justify-center border-l hover:bg-white/10 cursor-pointer',
                dividerCls,
              )}>
              <svg className='h-3 w-3' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2'>
                <path d='m6 9 6 6 6-6' />
              </svg>
            </button>
          </div>

          {openPopover === 'opacity' && selectedLayer && (
            <div
              className={cn(
                'absolute left-0 top-[calc(100%+7px)] z-50 rounded-xl border p-2.5 shadow-2xl backdrop-blur-md',
                isHudSelected ? 'w-56' : 'w-44',
                popoverCls,
              )}>
              <div className='mb-1.5 flex items-center justify-between text-xs'>
                <span>{t('video.opacity')}</span>
                <span className='font-mono text-pink-400'>{Math.round(selectedLayer.opacity)}%</span>
              </div>
              <input
                type='range'
                aria-label='Opacity slider'
                min={10}
                max={100}
                value={Math.round(selectedLayer.opacity)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateSelectedLayer({ opacity: val });
                  setOpacityDraft(`${val}%`);
                }}
                className='w-full cursor-pointer accent-pink-500'
              />

              {isHudSelected && (
                <>
                  <div className={cn('my-2 h-px w-full', dividerCls)} />
                  <div className='mb-1.5 flex items-center justify-between text-xs'>
                    <span>{t('video.bgOpacity')}</span>
                    <span className='font-mono text-pink-400'>
                      {Math.round(selectedLayer.bgOpacity ?? DEFAULT_HUD_BG_OPACITY)}%
                    </span>
                  </div>
                  <input
                    type='range'
                    aria-label='Background opacity slider'
                    min={0}
                    max={100}
                    value={Math.round(selectedLayer.bgOpacity ?? DEFAULT_HUD_BG_OPACITY)}
                    onChange={(e) => {
                      onUpdateSelectedLayer({ bgOpacity: Number(e.target.value) });
                    }}
                    className='w-full cursor-pointer accent-pink-500'
                  />

                  <div className='mb-1.5 mt-2 flex items-center justify-between text-xs'>
                    <span>{t('video.bgBlur')}</span>
                    <span className='font-mono text-pink-400'>
                      {Math.round(selectedLayer.bgBlur ?? DEFAULT_HUD_BG_BLUR)}px
                    </span>
                  </div>
                  <input
                    type='range'
                    aria-label='Background blur slider'
                    min={0}
                    max={24}
                    value={Math.round(selectedLayer.bgBlur ?? DEFAULT_HUD_BG_BLUR)}
                    onChange={(e) => {
                      onUpdateSelectedLayer({ bgBlur: Number(e.target.value) });
                    }}
                    className='w-full cursor-pointer accent-pink-500'
                  />
                </>
              )}
            </div>
          )}
        </div>

        <button
          type='button'
          data-testid='toolbar-delete-btn'
          title={selectedLayer?.kind === 'hud' ? t('video.hideHud') : t('video.deleteLayer')}
          aria-label={selectedLayer?.kind === 'hud' ? t('video.hideHud') : t('video.deleteLayer')}
          disabled={!selectedLayer || !onDeleteSelected}
          onClick={() => onDeleteSelected?.()}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-300 disabled:cursor-not-allowed',
            btnCls,
          )}>
          <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
            <path d='M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6' strokeLinecap='round' strokeLinejoin='round' />
          </svg>
        </button>
      </div>

      {/* 5. Right Export Specs (Copy Spec, Resolution Dropdown, FPS, Format) */}
      <div className='ml-auto flex shrink-0 items-center gap-1.5'>
        {onCopySpec && (
          <button
            type='button'
            data-testid='toolbar-copy-spec'
            title={t('video.copySpec')}
            aria-label={t('video.copySpec')}
            onClick={onCopySpec}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-md border transition cursor-pointer',
              btnCls,
            )}>
            <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
              <rect x='9' y='9' width='13' height='13' rx='2' />
              <path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' />
            </svg>
          </button>
        )}

        <select
          aria-label={t('video.resolutionAria')}
          data-testid='resolution-select'
          value={resolution}
          onChange={(e) => onResolutionChange(e.target.value as VideoResolution)}
          className={cn(
            'h-7 rounded-md border px-2 text-[11px] font-medium outline-none cursor-pointer',
            pillGroupCls,
          )}>
          {(Object.keys(VIDEO_RESOLUTION_DIMS) as VideoResolution[]).map((key) => (
            <option key={key} value={key}>
              {VIDEO_RESOLUTION_DIMS[key].label}
            </option>
          ))}
        </select>

        <div className={cn('flex items-center rounded-md border p-0.5 text-[11px]', pillGroupCls)}>
          <button
            type='button'
            data-testid='fps-30-btn'
            onClick={() => onFpsChange(30)}
            className={cn(
              'rounded px-1.5 py-0.5 transition cursor-pointer',
              fps === 30 ? activePinkCls : 'text-slate-400 hover:text-current',
            )}>
            30fps
          </button>
          <button
            type='button'
            data-testid='fps-60-btn'
            onClick={() => onFpsChange(60)}
            className={cn(
              'rounded px-1.5 py-0.5 transition cursor-pointer',
              fps === 60 ? activePinkCls : 'text-slate-400 hover:text-current',
            )}>
            60fps
          </button>
        </div>

        {hasFfmpeg && (
          <div className={cn('flex items-center rounded-md border p-0.5 text-[11px]', pillGroupCls)}>
            <button
              type='button'
              onClick={() => onFormatChange('mp4')}
              className={cn(
                'rounded px-1.5 py-0.5 transition cursor-pointer',
                format === 'mp4' ? activePinkCls : 'text-slate-400 hover:text-current',
              )}>
              MP4
            </button>
            <button
              type='button'
              onClick={() => onFormatChange('webm')}
              className={cn(
                'rounded px-1.5 py-0.5 transition cursor-pointer',
                format === 'webm' ? activePinkCls : 'text-slate-400 hover:text-current',
              )}>
              WebM
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default VideoToolbar;
