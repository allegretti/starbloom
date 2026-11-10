/**
 * Accent palette for the shared {@link StudioPanel} drawer.
 *
 * Each section of the app owns a colour so the resize handle (and any other
 * accents a caller renders) matches the context: blue for Project, orange for
 * Timeline, pink for Video, green for Diagnostics and purple for Settings.
 */
export type StudioPanelColor = 'blue' | 'orange' | 'pink' | 'green' | 'purple';

export interface StudioPanelColorClasses {
  /** Hover background for the whole drag strip. */
  hoverBg: string;
  /** Background while the user is dragging. */
  draggingBg: string;
  /** Hover colour for the inner handle bar. */
  barHover: string;
  /** Colour of the inner handle bar while dragging. */
  barDragging: string;
}

export const STUDIO_PANEL_COLORS: Record<StudioPanelColor, StudioPanelColorClasses> = {
  blue: {
    hoverBg: 'hover:bg-sky-500/20',
    draggingBg: 'bg-sky-500/35',
    barHover: 'group-hover:bg-sky-400',
    barDragging: 'bg-sky-400',
  },
  orange: {
    hoverBg: 'hover:bg-orange-500/20',
    draggingBg: 'bg-orange-500/35',
    barHover: 'group-hover:bg-orange-400',
    barDragging: 'bg-orange-400',
  },
  pink: {
    hoverBg: 'hover:bg-pink-500/20',
    draggingBg: 'bg-pink-500/35',
    barHover: 'group-hover:bg-pink-400',
    barDragging: 'bg-pink-400',
  },
  green: {
    hoverBg: 'hover:bg-emerald-500/20',
    draggingBg: 'bg-emerald-500/35',
    barHover: 'group-hover:bg-emerald-400',
    barDragging: 'bg-emerald-400',
  },
  purple: {
    hoverBg: 'hover:bg-purple-500/20',
    draggingBg: 'bg-purple-500/35',
    barHover: 'group-hover:bg-purple-400',
    barDragging: 'bg-purple-400',
  },
};
