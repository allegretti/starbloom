import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type InteractionType = 'rotate' | 'zoom' | 'move';

interface InteractionState {
  rotated: boolean;
  zoomed: boolean;
  moved: boolean;
}

interface InteractionContextValue extends InteractionState {
  markInteraction: (type: InteractionType) => void;
  resetInteractions: () => void;
}

const defaultState: InteractionContextValue = {
  rotated: false,
  zoomed: false,
  moved: false,
  markInteraction: () => {},
  resetInteractions: () => {},
};

const InteractionContext = createContext<InteractionContextValue>(defaultState);

export function InteractionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<InteractionState>({ rotated: false, zoomed: false, moved: false });

  const markInteraction = useCallback((type: InteractionType) => {
    setState((prev) => {
      const key = type === 'rotate' ? 'rotated' : type === 'zoom' ? 'zoomed' : 'moved';
      return prev[key] ? prev : { ...prev, [key]: true };
    });
  }, []);

  const resetInteractions = useCallback(() => {
    setState({ rotated: false, zoomed: false, moved: false });
  }, []);

  return (
    <InteractionContext.Provider value={{ ...state, markInteraction, resetInteractions }}>
      {children}
    </InteractionContext.Provider>
  );
}

export function useInteractions(): InteractionContextValue {
  return useContext(InteractionContext) ?? defaultState;
}
