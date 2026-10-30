import React from 'react';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';

export interface SliderControlProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
  ariaLabel: string;
}

export function SliderControl({ value, min, max, step = 1, unit = '', onChange, ariaLabel }: SliderControlProps) {
  return (
    <div className='flex w-full items-center gap-3'>
      <input
        type='range'
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className='h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 outline-none accent-sky-400 transition-colors hover:bg-white/25 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400 [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(56,189,248,0.6)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-125'
      />
      <span className='min-w-[44px] rounded border border-sky-400/20 bg-sky-400/10 px-1.5 py-0.5 text-right font-mono text-[0.75rem] font-semibold text-sky-400'>
        {value}
        {unit}
      </span>
    </div>
  );
}

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
}

export function ToggleSwitch({ checked, onChange, ariaLabel }: ToggleSwitchProps) {
  return (
    <button
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-[22px] w-10 cursor-pointer rounded-full border p-0 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-2',
        checked ? 'border-sky-400 bg-sky-600 hover:bg-sky-700' : 'border-white/10 bg-white/15 hover:bg-white/20',
        'after:absolute after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgba(0,0,0,0.4)] after:transition-[left] after:duration-200',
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
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <div className='grid w-full grid-cols-[repeat(auto-fit,minmax(96px,1fr))] gap-1 rounded-lg border border-white/10 bg-black/35 p-[3px]'>
      {options.map((opt) => (
        <button
          key={opt.value}
          type='button'
          onClick={() => onChange(opt.value)}
          title={opt.label}
          className={cn(
            'box-border w-full min-w-0 cursor-pointer truncate whitespace-nowrap rounded-md border px-2 py-1.5 text-center text-[0.75rem] font-medium transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 focus-visible:outline-offset-1',
            opt.value === value
              ? 'border-sky-400/50 bg-sky-400/20 text-sky-400'
              : 'border-transparent bg-transparent text-white/65 hover:bg-white/[0.05] hover:text-white',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const SWATCH_PRESETS = ['#38bdf8', '#34d399', '#a855f7', '#fbbf24', '#f43f5e', '#e2e8f0'];

export function ColorSwatches({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { t } = useTranslation();

  return (
    <div className='flex w-full flex-wrap items-center gap-2'>
      {SWATCH_PRESETS.map((hex) => {
        const isSwatchActive = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type='button'
            aria-label={`Color ${hex}`}
            onClick={() => onChange(hex)}
            style={{
              backgroundColor: hex,
              boxShadow: isSwatchActive ? `0 0 10px ${hex}` : undefined,
            }}
            className={cn(
              'h-5 w-5 cursor-pointer rounded-full border-2 transition-transform duration-150 hover:scale-115 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2',
              isSwatchActive ? 'border-white' : 'border-transparent',
            )}
          />
        );
      })}
      <input
        type='text'
        maxLength={7}
        value={value}
        aria-label={t('settings.aria.customColor')}
        onChange={(e) => {
          const val = e.target.value;
          if (val.startsWith('#') || val === '') {
            onChange(val);
          } else {
            onChange(`#${val}`);
          }
        }}
        className='w-20 rounded-md border border-white/12 bg-black/40 px-1.5 py-[3px] text-center font-mono text-[0.75rem] text-white outline-none focus:border-transparent focus:outline-2 focus:outline-sky-400'
      />
    </div>
  );
}
