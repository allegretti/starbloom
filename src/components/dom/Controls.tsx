import React, { HTMLAttributes, LabelHTMLAttributes, SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export function ControlGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'box-border flex w-full max-w-full items-center gap-1.5 overflow-hidden rounded-lg border border-white/[0.09] bg-white/[0.04] px-2 py-1 transition-all',
        'hover:border-white/15 hover:bg-white/[0.07] focus-within:border-sky-400 focus-within:shadow-[0_0_0_1px_#38bdf8,0_0_10px_rgba(56,189,248,0.15)]',
        className,
      )}
      {...props}
    />
  );
}

export function ControlLabel({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        'inline-flex flex-shrink-0 select-none items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400',
        className,
      )}
      {...props}
    />
  );
}

export function ControlSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full min-w-0 flex-1 cursor-pointer border-none bg-transparent px-1 py-0.5 font-mono text-xs font-medium text-slate-50 outline-none focus-visible:outline-none',
        '[&>option]:bg-slate-900 [&>option]:text-slate-50',
        className,
      )}
      {...props}
    />
  );
}

export function ControlStatus({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn('flex-shrink-0 text-[11px] font-medium text-rose-400', className)} {...props} />;
}
