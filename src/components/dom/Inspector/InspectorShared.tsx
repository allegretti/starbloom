import React from 'react';
import type { TechConfig } from '@/config/techIcons';
import { cn } from '@/lib/cn';

export type InspectorItem =
  | { type: 'file'; path: string; ref: string }
  | { type: 'package'; name: string; kind: 'dep' | 'devDep'; version?: string; label?: string }
  | { type: 'script'; name: string; command?: string }
  | { type: 'scripts-group'; scripts: Record<string, string> }
  | {
      type: 'aggregator';
      id: string;
      label: string;
      kind: 'folder' | 'group';
      ref?: string;
      scanData?: Record<string, TechConfig>;
    };

export interface PackageJsonShape {
  name?: string;
  version?: string;
  description?: string;
  license?: string;
  private?: boolean;
  type?: string;
  packageManager?: string;
  engines?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts?: Record<string, string>;
}

export interface PackageInfoData {
  name: string;
  installed: boolean;
  version?: string;
  requestedVersion?: string | null;
  dependencyType?: string | null;
  description?: string;
  license?: string;
  homepage?: string | null;
  repository?: string | null;
  dependenciesCount?: number;
  dependencies?: string[];
  resolvedPath?: string;
  sizeFormatted?: string;
  sizeBytes?: number;
  npmUrl?: string;
  error?: string;
}

export interface FileInspectorData {
  isImage?: boolean;
  dataUrl?: string;
  mimeType?: string;
  sizeBytes?: number;
  linesCount?: number;
  content?: string;
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || bytes === null || isNaN(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getChildEmoji(kind: string, id: string): string {
  if (kind === 'folder') return '📁';
  if (kind === 'group') return '📦';
  if (kind === 'dep') return '📦';
  if (kind === 'devDep') return '🛠️';
  if (kind === 'config') return '⚙️';
  if (id.endsWith('.ts') || id.endsWith('.tsx') || id.endsWith('.js') || id.endsWith('.jsx')) return '📄';
  if (id.endsWith('.json')) return '📋';
  if (id.endsWith('.md')) return '📝';
  if (id.endsWith('.css') || id.endsWith('.scss')) return '🎨';
  if (/\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(id)) return '🖼️';
  return '📄';
}

export function Badge({
  bg,
  color,
  children,
  className,
}: {
  bg?: string;
  color?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      style={{ background: bg ?? 'rgba(255, 255, 255, 0.08)', color: color ?? '#cbd5e1' }}
      className={cn(
        'rounded-md border border-white/[0.06] px-2 py-[3px] font-mono text-[0.72rem] font-medium',
        className,
      )}>
      {children}
    </span>
  );
}

export function InfoCell({ label, value, title }: { label: string; value?: string | number | null; title?: string }) {
  const display = value === undefined || value === null || value === '' ? '-' : value;
  return (
    <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
      <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>{label}</span>
      <span
        title={title ?? String(display)}
        className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
        {display}
      </span>
    </div>
  );
}
