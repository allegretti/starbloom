import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type InteractionType = 'rotate' | 'zoom' | 'move';

interface InteractionState {
  rotated: boolean;
  zoomed: boolean;
  moved: boolean;
}

interface InteractionContextValue extends InteractionState {
  markInteraction: (type: InteractionType) => void;
}

const InteractionContext = createContext<InteractionContextValue | null>(null);

export function InteractionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InteractionState>({ rotated: false, zoomed: false, moved: false });

  const markInteraction = useCallback((type: InteractionType) => {
    setState((prev) => {
      const key = type === 'rotate' ? 'rotated' : type === 'zoom' ? 'zoomed' : 'moved';
      return prev[key] ? prev : { ...prev, [key]: true };
    });
  }, []);

  return <InteractionContext.Provider value={{ ...state, markInteraction }}>{children}</InteractionContext.Provider>;
}

export function useInteractions(): InteractionContextValue {
  const ctx = useContext(InteractionContext);
  if (!ctx) throw new Error('useInteractions must be used within an InteractionProvider');
  return ctx;
}
