import React from 'react';
import styled from 'styled-components';
import { useTranslation } from '@/i18n/I18nContext';

const SliderContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;

  input[type='range'] {
    flex: 1;
    -webkit-appearance: none;
    appearance: none;
    height: 4px;
    background: rgba(255, 255, 255, 0.15);
    border-radius: 9999px;
    outline: none;
    cursor: pointer;
    accent-color: #38bdf8;
    transition: background 0.15s ease;

    &:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    &::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #38bdf8;
      box-shadow: 0 0 8px rgba(56, 189, 248, 0.6);
      cursor: pointer;
      transition: transform 0.1s ease;

      &:hover {
        transform: scale(1.2);
      }
    }
  }

  span.value-badge {
    min-width: 44px;
    text-align: right;
    font-size: 0.75rem;
    font-family: monospace;
    font-weight: 600;
    color: #38bdf8;
    background: rgba(56, 189, 248, 0.1);
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid rgba(56, 189, 248, 0.2);
  }
`;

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
    <SliderContainer>
      <input
        type='range'
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      <span className='value-badge'>
        {value}
        {unit}
      </span>
    </SliderContainer>
  );
}

const SwitchButton = styled.button<{ $checked: boolean }>`
  position: relative;
  width: 40px;
  height: 22px;
  background-color: ${({ $checked }) => ($checked ? '#0284c7' : 'rgba(255, 255, 255, 0.15)')};
  border-radius: 9999px;
  border: 1px solid ${({ $checked }) => ($checked ? '#38bdf8' : 'rgba(255, 255, 255, 0.1)')};
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  padding: 0;

  &::after {
    content: '';
    position: absolute;
    top: 2px;
    left: ${({ $checked }) => ($checked ? '20px' : '2px')};
    width: 16px;
    height: 16px;
    background-color: #ffffff;
    border-radius: 50%;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
    transition: left 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  &:hover {
    background-color: ${({ $checked }) => ($checked ? '#0369a1' : 'rgba(255, 255, 255, 0.22)')};
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }
`;

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
}

export function ToggleSwitch({ checked, onChange, ariaLabel }: ToggleSwitchProps) {
  return (
    <SwitchButton
      type='button'
      role='switch'
      aria-checked={checked}
      aria-label={ariaLabel}
      $checked={checked}
      onClick={() => onChange(!checked)}
    />
  );
}

const SegmentedGroup = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  width: 100%;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 3px;
  gap: 4px;
`;

const SegmentButton = styled.button<{ $active: boolean }>`
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 500;
  border: none;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-sizing: border-box;
  background: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.2)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#38bdf8' : 'rgba(255, 255, 255, 0.65)')};
  border: 1px solid ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.5)' : 'transparent')};
  transition: all 0.15s ease;

  &:hover {
    color: #ffffff;
    background: ${({ $active }) => ($active ? 'rgba(56, 189, 248, 0.25)' : 'rgba(255, 255, 255, 0.05)')};
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
  }
`;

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
    <SegmentedGroup>
      {options.map((opt) => (
        <SegmentButton
          key={opt.value}
          type='button'
          $active={opt.value === value}
          onClick={() => onChange(opt.value)}
          title={opt.label}
        >
          {opt.label}
        </SegmentButton>
      ))}
    </SegmentedGroup>
  );
}

const SwatchesContainer = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  width: 100%;
`;

const SwatchButton = styled.button<{ $color: string; $active: boolean }>`
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: ${({ $color }) => $color};
  border: 2px solid ${({ $active }) => ($active ? '#ffffff' : 'transparent')};
  box-shadow: ${({ $active, $color }) => ($active ? `0 0 10px ${$color}` : 'none')};
  cursor: pointer;
  transition: transform 0.15s ease;

  &:hover {
    transform: scale(1.15);
  }

  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
  }
`;

const HexInput = styled.input`
  width: 80px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: #ffffff;
  font-family: monospace;
  font-size: 0.75rem;
  padding: 3px 6px;
  text-align: center;

  &:focus {
    outline: 2px solid #38bdf8;
    border-color: transparent;
  }
`;

const SWATCH_PRESETS = ['#38bdf8', '#34d399', '#a855f7', '#fbbf24', '#f43f5e', '#e2e8f0'];

export function ColorSwatches({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { t } = useTranslation();

  return (
    <SwatchesContainer>
      {SWATCH_PRESETS.map((hex) => (
        <SwatchButton
          key={hex}
          type='button'
          $color={hex}
          $active={value.toLowerCase() === hex.toLowerCase()}
          aria-label={`Color ${hex}`}
          onClick={() => onChange(hex)}
        />
      ))}
      <HexInput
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
      />
    </SwatchesContainer>
  );
}
