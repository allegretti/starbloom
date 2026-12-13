import React, { useEffect, useRef } from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import type { ThemePreset } from '@/context/SettingsContext';
import { cn } from '@/lib/cn';

export interface SliderControlProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue?: number;
  minLabel?: string;
  maxLabel?: string;
  disabled?: boolean;
  onChange: (val: number) => void;
  onRelease?: () => void;
  ariaLabel: string;
  formatValue?: (val: number) => string;
}

export function SliderControl({
  value,
  min,
  max,
  step = 1,
  unit = '',
  defaultValue,
  minLabel,
  maxLabel,
  disabled = false,
  onChange,
  onRelease,
  ariaLabel,
  formatValue,
}: SliderControlProps) {
  const displayValue = formatValue ? formatValue(value) : `${value}${unit}`;
  const span = Math.max(max - min, 0.0001);
  const defaultPercent =
    defaultValue !== undefined ? Math.max(0, Math.min(100, ((defaultValue - min) / span) * 100)) : null;

  const containerRef = useRef<HTMLDivElement | null>(null);

  // Strict native event isolation so adjusting sliders never manipulates 3D canvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const stopBubble = (e: Event) => e.stopPropagation();
    el.addEventListener('pointerdown', stopBubble);
    el.addEventListener('mousedown', stopBubble);
    el.addEventListener('touchstart', stopBubble);
    return () => {
      el.removeEventListener('pointerdown', stopBubble);
      el.removeEventListener('mousedown', stopBubble);
      el.removeEventListener('touchstart', stopBubble);
    };
  }, []);

  const sliderVars = {
    '--attr-min': String(min),
    '--attr-max': String(max),
    '--control-value': String(value),
  } as React.CSSProperties;

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn('flex w-full flex-col gap-1', disabled && 'pointer-events-none opacity-45')}>
      <div className='flex w-full items-center gap-3'>
        <div className='relative flex flex-1 items-center'>
          {defaultPercent !== null && (
            <span
              aria-hidden='true'
              style={{ left: `${defaultPercent}%` }}
              className='pointer-events-none absolute top-1/2 z-0 h-2.5 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30'
            />
          )}
          <input
            type='range'
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-valuetext={displayValue}
            style={sliderVars}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            onPointerUp={onRelease}
            onKeyUp={onRelease}
            className='starbloom-slider relative z-10 flex-1'
          />
        </div>
        <span className='min-w-[52px] rounded-md border border-starbloom-accent/25 bg-starbloom-accent/10 px-1.5 py-0.5 text-right font-mono text-[0.75rem] font-semibold tabular-nums text-starbloom-accent'>
          {displayValue}
        </span>
      </div>
      {(minLabel || maxLabel) && (
        <div className='flex items-center justify-between pr-[64px] text-[10.5px] font-medium text-white/40'>
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onChange, ariaLabel, disabled = false }: ToggleSwitchProps) {
  return (
    <button
      type='button'
      role='switch'
      disabled={disabled}
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-[22px] w-10 flex-shrink-0 cursor-pointer rounded-full border p-0 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45',
        checked
          ? 'border-starbloom-accent bg-starbloom-accent/85 hover:bg-starbloom-accent'
          : 'border-white/12 bg-white/15 hover:bg-white/20',
        'after:absolute after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgba(0,0,0,0.45)] after:transition-[left] after:duration-200',
        checked ? 'after:left-5' : 'after:left-[2px]',
      )}
    />
  );
}

export interface SegmentOption<T extends string> {
  label: string;
  value: T;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  disabled?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      className={cn(
        'grid w-full grid-cols-[repeat(auto-fit,minmax(88px,1fr))] gap-1 rounded-lg border border-white/10 bg-black/35 p-[3px]',
        disabled && 'pointer-events-none opacity-45',
      )}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type='button'
          disabled={disabled}
          onClick={() => onChange(opt.value)}
          title={opt.label}
          className={cn(
            'box-border w-full min-w-0 cursor-pointer truncate whitespace-nowrap rounded-md border px-2 py-1.5 text-center text-[0.75rem] font-medium transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-1',
            opt.value === value
              ? 'border-starbloom-accent/55 bg-starbloom-accent/20 text-starbloom-accent shadow-[0_0_12px_rgb(var(--starbloom-accent-rgb)/0.14)]'
              : 'border-transparent bg-transparent text-white/65 hover:bg-white/[0.06] hover:text-white',
          )}>
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const SWATCH_PRESETS = ['#ffffff', '#38bdf8', '#34d399', '#a855f7', '#fbbf24', '#f43f5e', '#94a3b8'];

export function ColorSwatches({
  value,
  onChange,
  disabled = false,
  swatches = SWATCH_PRESETS,
  showPicker = false,
  pickerAriaLabel,
}: {
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
  swatches?: string[];
  showPicker?: boolean;
  pickerAriaLabel?: string;
}) {
  const { t } = useTranslation();
  const validSixHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#070a18';

  return (
    <div className={cn('flex w-full flex-wrap items-center gap-2', disabled && 'pointer-events-none opacity-40')}>
      {swatches.map((hex) => {
        const isSwatchActive = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type='button'
            data-preserve-contrast='true'
            disabled={disabled}
            aria-label={`Color ${hex}`}
            onClick={() => onChange(hex)}
            style={{
              backgroundColor: hex,
              boxShadow: isSwatchActive ? `0 0 10px ${hex}` : undefined,
            }}
            className={cn(
              'h-5 w-5 cursor-pointer rounded-full border-2 transition-transform duration-150 hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
              isSwatchActive ? 'scale-110 border-starbloom-accent' : 'border-slate-500/35',
              disabled && 'cursor-not-allowed',
            )}
          />
        );
      })}
      {showPicker && (
        <input
          type='color'
          disabled={disabled}
          value={validSixHex}
          aria-label={pickerAriaLabel ?? t('settings.aria.customColor')}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent p-0.5',
            disabled && 'cursor-not-allowed opacity-50',
          )}
        />
      )}
      <input
        type='text'
        maxLength={7}
        disabled={disabled}
        value={value}
        aria-label={pickerAriaLabel ?? t('settings.aria.customColor')}
        onChange={(e) => {
          const val = e.target.value;
          if (val.startsWith('#') || val === '') {
            onChange(val);
          } else {
            onChange(`#${val}`);
          }
        }}
        className={cn(
          'w-20 rounded-md border border-white/12 bg-black/40 px-1.5 py-[3px] text-center font-mono text-[0.75rem] text-white outline-none focus:border-transparent focus:outline-2 focus:outline-starbloom-accent',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      />
    </div>
  );
}

export interface ThemePresetOption {
  value: ThemePreset;
  label: string;
  bg: string;
  glow: string;
  dot: string;
}

export function ThemePresetCards({
  options,
  value,
  onChange,
}: {
  options: ThemePresetOption[];
  value: ThemePreset;
  onChange: (preset: ThemePreset) => void;
}) {
  return (
    <div className='grid w-full grid-cols-2 gap-2 sm:grid-cols-4'>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type='button'
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={cn(
              'group flex cursor-pointer flex-col gap-1.5 rounded-lg border p-2 text-left transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-starbloom-accent focus-visible:outline-offset-1',
              active
                ? 'border-starbloom-accent/60 bg-starbloom-accent/15 shadow-[0_0_14px_rgb(var(--starbloom-accent-rgb)/0.16)]'
                : 'border-white/10 bg-black/30 hover:border-white/20 hover:bg-white/[0.05]',
            )}>
            <div
              style={{
                background: `radial-gradient(circle at 75% 25%, ${opt.glow}, ${opt.bg} 72%)`,
              }}
              className='relative h-7 w-full overflow-hidden rounded border border-white/12'>
              <span
                style={{ backgroundColor: opt.dot, boxShadow: `0 0 6px ${opt.dot}` }}
                className='absolute bottom-1.5 left-2 h-2 w-2 rounded-full'
              />
              <span className='absolute bottom-1.5 left-5 h-1.5 w-6 rounded-full bg-white/25' />
            </div>
            <span
              className={cn(
                'truncate text-[11.5px] font-semibold',
                active ? 'text-starbloom-accent' : 'text-white/75 group-hover:text-white',
              )}>
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface SettingRowProps {
  label: string;
  description: string;
  isModified?: boolean;
  onReset?: () => void;
  resetTitle?: string;
  action?: React.ReactNode;
  inlineControl?: React.ReactNode;
  indented?: boolean;
  disabled?: boolean;
  disabledHint?: React.ReactNode;
  children?: React.ReactNode;
}

export function SettingRow({
  label,
  description,
  isModified = false,
  onReset,
  resetTitle = 'Reset',
  action,
  inlineControl,
  indented = false,
  disabled = false,
  disabledHint,
  children,
}: SettingRowProps) {
  return (
    <div
      className={cn(
        'relative flex flex-col gap-2 px-3.5 py-3 transition-colors duration-150',
        indented && 'border-l-2 border-l-starbloom-accent/40 bg-white/[0.015] pl-7',
        disabled ? 'opacity-70' : 'hover:bg-white/[0.02]',
      )}>
      <div className='flex items-start justify-between gap-3'>
        <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
          <div className='flex flex-wrap items-center gap-1.5'>
            <span className={cn('text-[0.83rem] font-semibold', disabled ? 'text-white/55' : 'text-white/92')}>
              {label}
            </span>
            {isModified && (
              <span
                aria-hidden='true'
                className='h-1.5 w-1.5 flex-shrink-0 rounded-full bg-starbloom-accent shadow-[0_0_5px_var(--starbloom-accent)]'
              />
            )}
            {isModified && onReset && (
              <button
                type='button'
                onClick={onReset}
                title={resetTitle}
                aria-label={`${resetTitle}: ${label}`}
                className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-white/10 bg-white/[0.05] text-[11px] text-white/65 transition-colors hover:border-starbloom-accent/40 hover:bg-starbloom-accent/15 hover:text-starbloom-accent focus-visible:outline focus-visible:outline-1 focus-visible:outline-starbloom-accent'>
                ↺
              </button>
            )}
          </div>
          <span className='text-[0.74rem] leading-[1.35] text-white/50'>{description}</span>
        </div>

        {(action || inlineControl) && (
          <div className='flex flex-shrink-0 items-center gap-2 pt-0.5'>
            {action}
            {inlineControl}
          </div>
        )}
      </div>

      {children}

      {disabled && disabledHint && (
        <div className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.07] px-2.5 py-1.5 text-[11.5px] text-amber-200/90'>
          {disabledHint}
        </div>
      )}
    </div>
  );
}
