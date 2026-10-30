import React, { ReactNode } from 'react';

export function ShortcutKbd({ children }: { children: ReactNode }) {
  return (
    <kbd className='inline-flex items-center justify-center rounded-[3px] border border-white/[0.12] bg-white/[0.06] px-1 py-px font-mono text-[9px] font-semibold text-slate-400 group-hover:border-white/25 group-hover:text-slate-200'>
      {children}
    </kbd>
  );
}

