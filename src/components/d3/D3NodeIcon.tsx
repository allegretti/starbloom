import React from 'react';
import type { TechConfig } from '@/config/techIcons';
import { TECH_CATALOG } from '@/config/techCatalog';

export interface D3NodeIconProps {
  icon?: string | null;
  config?: TechConfig;
  size?: number;
  x?: number;
  y?: number;
  className?: string;
}

export function D3NodeIcon({ icon, config, size = 20, x = 0, y = 0, className }: D3NodeIconProps) {
  const iconKey = (icon || config?.icon || '').toLowerCase();
  const color = config?.color || '#38bdf8';

  // 1. Check if the icon has an SVG logo in TECH_CATALOG
  const techDef = TECH_CATALOG[iconKey];
  if (techDef?.svgPath) {
    return (
      <image
        href={techDef.svgPath}
        x={x}
        y={y}
        width={size}
        height={size}
        preserveAspectRatio='xMidYMid meet'
        className={className}
      />
    );
  }

  // 2. Inline vector SVG icons for Node Grove core nodes
  switch (iconKey) {
    case 'react':
      return (
        <g transform={`translate(${x + size / 2}, ${y + size / 2}) scale(${size / 24})`}>
          <ellipse rx='10' ry='3.8' fill='none' stroke='#61dafb' strokeWidth='1.5' />
          <ellipse rx='10' ry='3.8' fill='none' stroke='#61dafb' strokeWidth='1.5' transform='rotate(60)' />
          <ellipse rx='10' ry='3.8' fill='none' stroke='#61dafb' strokeWidth='1.5' transform='rotate(120)' />
          <circle r='2.2' fill='#61dafb' />
        </g>
      );

    case 'package.json':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <path d='M12 2L3 7v10l9 5 9-5V7l-9-5z' fill='none' stroke={color} strokeWidth='1.8' strokeLinejoin='round' />
          <path d='M12 22V12M12 12L21 7M12 12L3 7' stroke={color} strokeWidth='1.5' strokeLinecap='round' />
        </g>
      );

    case 'deps':
    case 'devdeps':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <rect
            x='3'
            y='4'
            width='18'
            height='6'
            rx='1.5'
            fill={color}
            fillOpacity='0.3'
            stroke={color}
            strokeWidth='1.5'
          />
          <rect
            x='3'
            y='13'
            width='18'
            height='6'
            rx='1.5'
            fill={color}
            fillOpacity='0.5'
            stroke={color}
            strokeWidth='1.5'
          />
          <line x1='8' y1='4' x2='8' y2='10' stroke={color} strokeWidth='1.2' />
          <line x1='16' y1='4' x2='16' y2='10' stroke={color} strokeWidth='1.2' />
          <line x1='8' y1='13' x2='8' y2='19' stroke={color} strokeWidth='1.2' />
          <line x1='16' y1='13' x2='16' y2='19' stroke={color} strokeWidth='1.2' />
        </g>
      );

    case 'npm-scripts':
    case 'scripts':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <path d='M6 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2' fill='none' stroke={color} strokeWidth='1.5' opacity='0.65' />
          <rect x='2' y='7' width='17' height='13' rx='2.2' fill='none' stroke={color} strokeWidth='1.8' />
          <line x1='2' y1='11' x2='19' y2='11' stroke={color} strokeWidth='1.4' opacity='0.7' />
          <path
            d='m6 14 3 2.2-3 2.2'
            fill='none'
            stroke={color}
            strokeWidth='1.7'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <line x1='11' y1='18.2' x2='15' y2='18.2' stroke={color} strokeWidth='1.8' strokeLinecap='round' />
        </g>
      );

    case 'script':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <rect x='2' y='4' width='20' height='16' rx='2.5' fill='none' stroke={color} strokeWidth='1.8' />
          <line x1='2' y1='8.5' x2='22' y2='8.5' stroke={color} strokeWidth='1.4' opacity='0.75' />
          <circle cx='5.2' cy='6.3' r='0.8' fill={color} />
          <circle cx='7.8' cy='6.3' r='0.8' fill={color} opacity='0.7' />
          <path
            d='m7 12 3.5 2.5L7 17'
            fill='none'
            stroke={color}
            strokeWidth='1.8'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <line x1='12.5' y1='17' x2='17' y2='17' stroke={color} strokeWidth='2' strokeLinecap='round' />
        </g>
      );

    case 'configs':
      return (
        <g transform={`translate(${x + size / 2}, ${y + size / 2}) scale(${size / 24})`}>
          <path
            d='M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
            fill='none'
            stroke={color}
            strokeWidth='1.8'
            transform='translate(-12, -12)'
          />
          <path
            d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
            fill='none'
            stroke={color}
            strokeWidth='1.5'
            strokeLinejoin='round'
            transform='translate(-12, -12)'
          />
        </g>
      );

    case 'folder':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <path
            d='M2 6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6z'
            fill={color}
            fillOpacity='0.25'
            stroke={color}
            strokeWidth='1.8'
            strokeLinejoin='round'
          />
        </g>
      );

    case 'root':
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <circle cx='12' cy='12' r='9' fill={color} fillOpacity='0.25' stroke={color} strokeWidth='1.8' />
          <path d='M12 6v12M6 12h12' stroke={color} strokeWidth='1.8' strokeLinecap='round' />
        </g>
      );

    default:
      // Fallback clean document/dot icon
      return (
        <g transform={`translate(${x}, ${y}) scale(${size / 24})`}>
          <path
            d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'
            fill={color}
            fillOpacity='0.2'
            stroke={color}
            strokeWidth='1.8'
          />
          <polyline points='14 2 14 8 20 8' fill='none' stroke={color} strokeWidth='1.8' />
        </g>
      );
  }
}
