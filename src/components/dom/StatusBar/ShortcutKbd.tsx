import React, { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Tiny keycap hint. `className` lets a caller hide it on narrow screens. */
export function ShortcutKbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex items-center justify-center rounded-[3px] border border-white/[0.12] bg-white/[0.06] px-1 py-px font-mono text-[9px] font-semibold text-slate-400 group-hover:border-white/25 group-hover:text-slate-200',
        className,
      )}>
      {children}
    </kbd>
  );
}
