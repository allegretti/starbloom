import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { emit } from '@/lib/starbloomEvents';
import {
  resolveEffectiveAccentColor,
  resolveEffectiveBackground,
  resolveSurfaceMode,
  type SurfaceMode,
} from '@/lib/themeSurface';

export type ThemePreset =
  | 'deep-space'
  | 'obsidian'
  | 'midnight-emerald'
  | 'minimal-slate'
  | 'light-studio'
  | 'tokyo-night'
  | 'catppuccin'
  | 'nord'
  | 'gruvbox'
  | 'rose-pine'
  | 'dracula';
export type GridMode = 'off' | 'floor' | 'room';
import type { TimelineIdleSkipHours, TimelinePlaybackMode, TimelineTimePacing } from '@/lib/timelineSchedule';

export type { TimelineIdleSkipHours, TimelinePlaybackMode, TimelineTimePacing };

export type IconStyle = 'sandwich' | 'extrude' | 'flat' | 'wireframe' | 'tetrahedron' | 'cube';
export type LabelMode = 'proximity' | 'always' | 'hidden';
export type BadgeMode = 'full' | 'simple' | 'hidden';
export type ViewMode = '3d' | '2d' | 'isometric';
export type D3NodeStyle = 'deluxe' | 'classic';
export type D3Layout = 'force' | 'radial';
export type TimeFormat = 'auto' | '12h' | '24h';
export type LodMode = 'off' | 'balanced' | 'aggressive';
export type FitMode = 'auto' | 'manual';

export interface StarBloomSettings {
  // Theme & Cosmos
  themePreset: ThemePreset;
  backgroundColor: string;
  gridMode: GridMode;
  gridColor: string;
  accentColor: string;
  showStars: boolean;
  starCount: number;
  starSize: number;
  starSpeed: number;
  uiGlassBlur: number;

  // Icons & Logos
  iconStyle: IconStyle;
  iconScale: number;
  iconInheritance: boolean;

  // Proportional Node Sizing (File Weight)
  proportionalSizing: boolean;
  minNodeScale: number;
  maxNodeScale: number;

  // 2D View & D3 Settings
  d3NodeStyle: D3NodeStyle;
  d3Layout: D3Layout;

  // Physics Engine
  repulsionStrength: number;
  springStrength: number;
  springRestLength: number;
  damping: number;
  centerForce: number;
  sproutStrength: number;
  autoFreeze: boolean;
  boxContained: boolean;
  boxSize: number;

  // Visual Animation & Timing
  cinematicFlightDuration: number;
  diffTransitionDuration: number;
  diffStaggerMs: number;
  assemblyDelay: number;
  assemblyBatchSize: number;
  showSparkles: boolean;
  showDiffHalos: boolean;

  // Visualization & Render Quality
  labelMode: LabelMode;
  labelDistance: number;
  addedLabelFadeIn: number;
  addedLabelHold: number;
  addedLabelFadeOut: number;
  showLines: boolean;
  connectionLineIntensity: number;
  connectionLineColor: string;
  connectionLineWidth: number;
  showArchitectureMesh: boolean;
  architectureMeshIntensity: number;
  badgeMode: BadgeMode;
  highQualityMaterials: boolean;
  rotateOrbitals: boolean;
  cameraFov: number;
  harmonicPalette: boolean;

  // Camera View Mode
  viewMode: ViewMode;

  // Timeline & Avatars
  showTimelineAvatar: boolean;
  loadRemoteAvatars: boolean;
  timelineCameraFollow: boolean;
  timelineBeamDuration: number;
  timelineMode: TimelinePlaybackMode;
  timelineDurationSec: number;
  timelineDurationAuto: boolean;
  timelineTimePacing: TimelineTimePacing;
  timelineIdleSkip: boolean;
  timelineIdleSkipHours: TimelineIdleSkipHours;

  // Diagnostics & Halos
  showAuditHalos: boolean;
  showOutdatedHalos: boolean;
  showComplexityHalos: boolean;
  treatHighComplexityAsError: boolean;
  complexityStrictness: number;
  devMode: boolean;

  // Auto Quality (real-time FPS optimizer)
  autoQuality: boolean;
  showAutoQualityStatusBar: boolean;
  autoQualityTargetFps: number;
  /** Percentage of the target below which a feature is relaxed. */
  autoQualityDegradationTolerance: number;
  /** Percentage of the target above which a feature is restored. */
  autoQualityRestorationTolerance: number;
  /** Seconds FPS must stay stable before restoring the next feature. */
  autoQualityObservationSeconds: number;

  // Auto Fit to Screen
  autoFitToScreen: boolean;
  autoFitMaxZoom: number;
  cameraFollowNewNodes: boolean;

  // Occlusion Culling
  occlusionCulling: boolean;
  occlusionCullingDistance: number;

  // Large Repo & Game-Engine Optimizations
  lodMode: LodMode;
  virtualizeLabels: boolean;
  fastPhysics: boolean;

  // Time & Localization
  timeFormat: TimeFormat;

  // Video Studio
  videoStageSnap: boolean;
  videoStageSnapThresholdPx: number;
}

export const DEFAULT_SETTINGS: StarBloomSettings = {
  themePreset: 'deep-space',
  backgroundColor: '',
  gridMode: 'off',
  gridColor: '',
  accentColor: '#38bdf8',
  showStars: true,
  starCount: 1000,
  starSize: 16,
  starSpeed: 0.5,
  uiGlassBlur: 14,

  iconStyle: 'sandwich',
  iconScale: 1.0,
  iconInheritance: true,

  proportionalSizing: true,
  minNodeScale: 0.7,
  maxNodeScale: 2.2,

  d3NodeStyle: 'classic',
  d3Layout: 'force',

  repulsionStrength: 40,
  springStrength: 0.5,
  springRestLength: 5,
  damping: 0.92,
  centerForce: 0.02,
  sproutStrength: 1.6,
  autoFreeze: true,
  boxContained: false,
  boxSize: 150,

  cinematicFlightDuration: 2.0,
  diffTransitionDuration: 0.45,
  diffStaggerMs: 300,
  assemblyDelay: 150,
  assemblyBatchSize: 5,
  showSparkles: true,
  showDiffHalos: true,

  labelMode: 'proximity',
  labelDistance: 35,
  addedLabelFadeIn: 250,
  addedLabelHold: 1000,
  addedLabelFadeOut: 1000,
  showLines: true,
  connectionLineIntensity: 0.35,
  connectionLineColor: '#ffffff',
  connectionLineWidth: 0.025,
  showArchitectureMesh: false,
  architectureMeshIntensity: 0.1,
  badgeMode: 'full',
  highQualityMaterials: true,
  rotateOrbitals: true,
  cameraFov: 45,
  harmonicPalette: true,

  viewMode: '3d',
  showTimelineAvatar: true,
  loadRemoteAvatars: true,
  timelineCameraFollow: true,
  timelineBeamDuration: 1.8,
  timelineMode: 'time',
  timelineDurationSec: 120,
  timelineDurationAuto: true,
  timelineTimePacing: 'even',
  timelineIdleSkip: true,
  timelineIdleSkipHours: 1,
  showAuditHalos: true,
  showOutdatedHalos: true,
  showComplexityHalos: true,
  treatHighComplexityAsError: true,
  complexityStrictness: 100,
  devMode: false,
  // Auto-quality is on by default: it is the single owner of FPS-driven
  // degradation, including the lazy-label step, so a heavy scene adapts
  // without the user having to discover the control.
  autoQuality: true,
  showAutoQualityStatusBar: true,
  autoQualityTargetFps: 30,
  autoQualityDegradationTolerance: 80,
  autoQualityRestorationTolerance: 110,
  autoQualityObservationSeconds: 5,
  autoFitToScreen: true,
  autoFitMaxZoom: 400,
  cameraFollowNewNodes: true,
  occlusionCulling: false,
  occlusionCullingDistance: 500,
  lodMode: 'off',
  virtualizeLabels: false,
  fastPhysics: false,
  timeFormat: 'auto',
  videoStageSnap: true,
  videoStageSnapThresholdPx: 8,
};

export type PresetKey = 'default' | 'performance' | 'ultra' | 'minimal' | 'gource' | 'lightStudio';

export const SETTINGS_PRESETS: Record<
  PresetKey,
  { name: string; description: string; settings: Partial<StarBloomSettings> }
> = {
  default: {
    name: 'Default Balanced',
    description: 'Deep Space theme, standard physics and high-definition icons.',
    settings: { ...DEFAULT_SETTINGS },
  },
  performance: {
    name: 'Performance 60fps',
    description: 'Reduced particle counts, static orbitals and lightweight materials for low-power devices.',
    settings: {
      starCount: 250,
      starSpeed: 0.2,
      uiGlassBlur: 6,
      showSparkles: false,
      rotateOrbitals: false,
      highQualityMaterials: false,
      autoFreeze: true,
      lodMode: 'balanced',
      virtualizeLabels: true,
      fastPhysics: true,
    },
  },
  ultra: {
    name: 'Ultra Cinematic',
    description: 'Dense cosmos, extended camera flights, vivid sparkles and full glassmorphism.',
    settings: {
      starCount: 2500,
      starSpeed: 0.8,
      uiGlassBlur: 20,
      cinematicFlightDuration: 2.8,
      showSparkles: true,
      rotateOrbitals: true,
      highQualityMaterials: true,
    },
  },
  minimal: {
    name: 'Minimalist Zen',
    description: 'Zero stars, monochrome accents, simplified badges and maximum graph readability.',
    settings: {
      themePreset: 'obsidian',
      accentColor: '#94a3b8',
      showStars: false,
      starCount: 0,
      uiGlassBlur: 8,
      badgeMode: 'simple',
      showSparkles: false,
    },
  },
  gource: {
    name: 'Gource Heritage',
    description: 'Calibrated Gource-style physics, fluid damping, spring elasticity, and continuous organic blossom.',
    settings: {
      repulsionStrength: 45,
      springStrength: 0.65,
      springRestLength: 4.5,
      damping: 0.88,
      centerForce: 0.035,
      sproutStrength: 2.0,
      autoFreeze: false,
      showDiffHalos: true,
      showSparkles: true,
    },
  },
  lightStudio: {
    name: 'Light Studio',
    description: 'Clean bright background, automatic light UI, floor reference grid and zero stars for presentations.',
    settings: {
      themePreset: 'light-studio',
      backgroundColor: '',
      accentColor: '#0284c7',
      gridMode: 'floor',
      showStars: false,
      starCount: 0,
      showSparkles: false,
      uiGlassBlur: 14,
    },
  },
};

const STORAGE_KEY = 'starbloom:settings:v1';
const PROFILE_STORAGE_KEY = 'starbloom:settings:profile:v1';
type ProfileState = { baseline: PresetKey; customizedKeys: (keyof StarBloomSettings)[] };

function settingsMatch(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.0001;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  return a === b;
}

function getPresetSettings(presetKey: PresetKey): StarBloomSettings {
  return { ...DEFAULT_SETTINGS, ...SETTINGS_PRESETS[presetKey].settings };
}

function getCustomizedKeys(settings: StarBloomSettings, baseline: PresetKey): (keyof StarBloomSettings)[] {
  const baselineSettings = getPresetSettings(baseline);
  return (Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[]).filter(
    (key) => !settingsMatch(settings[key], baselineSettings[key]),
  );
}

function findClosestPreset(settings: StarBloomSettings): PresetKey {
  return PRESET_ORDER.reduce((closest, candidate) => {
    const candidateSettings = getPresetSettings(candidate);
    const closestSettings = getPresetSettings(closest);
    const candidateDistance = (Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[]).filter(
      (key) => !settingsMatch(settings[key], candidateSettings[key]),
    ).length;
    const closestDistance = (Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[]).filter(
      (key) => !settingsMatch(settings[key], closestSettings[key]),
    ).length;
    return candidateDistance < closestDistance ? candidate : closest;
  }, 'default');
}

function saveProfileState(profileState: ProfileState): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profileState));
  } catch {
    // Ignore storage quota errors.
  }
}

export function hexToRgbTriplet(hex: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0]! + clean[0]!, 16);
    const g = parseInt(clean[1]! + clean[1]!, 16);
    const b = parseInt(clean[2]! + clean[2]!, 16);
    return `${r} ${g} ${b}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r} ${g} ${b}`;
  }
  return '56 189 248';
}

const PRESET_ORDER: PresetKey[] = ['default', 'performance', 'ultra', 'minimal', 'gource', 'lightStudio'];

export function detectActivePreset(current: StarBloomSettings): PresetKey | 'custom' {
  const keys = Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[];
  for (const presetKey of PRESET_ORDER) {
    const fullPreset: StarBloomSettings = { ...DEFAULT_SETTINGS, ...SETTINGS_PRESETS[presetKey].settings };
    const matches = keys.every((k) => {
      const a = current[k];
      const b = fullPreset[k];
      if (typeof a === 'number' && typeof b === 'number') {
        return Math.abs(a - b) < 0.0001;
      }
      if (typeof a === 'string' && typeof b === 'string') {
        return a.toLowerCase() === b.toLowerCase();
      }
      return a === b;
    });
    if (matches) return presetKey;
  }
  return 'custom';
}

export function countModifiedFromDefault(current: StarBloomSettings): number {
  const keys = Object.keys(DEFAULT_SETTINGS) as (keyof StarBloomSettings)[];
  let count = 0;
  for (const k of keys) {
    const a = current[k];
    const b = DEFAULT_SETTINGS[k];
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) >= 0.0001) count++;
    } else if (typeof a === 'string' && typeof b === 'string') {
      if (a.toLowerCase() !== b.toLowerCase()) count++;
    } else if (a !== b) {
      count++;
    }
  }
  return count;
}

interface SettingsContextValue {
  settings: StarBloomSettings;
  surfaceMode: SurfaceMode;
  effectiveBackground: string;
  updateSetting: <K extends keyof StarBloomSettings>(key: K, value: StarBloomSettings[K]) => void;
  updateMultiple: (partial: Partial<StarBloomSettings>) => void;
  applyPreset: (presetKey: PresetKey, mode?: 'merge' | 'replace') => void;
  resetDefaults: (persist?: boolean) => void;
  exportJson: () => string;
  importJson: (jsonString: string) => boolean;
}

const defaultEffectiveBackground = resolveEffectiveBackground(
  DEFAULT_SETTINGS.themePreset,
  DEFAULT_SETTINGS.backgroundColor,
);

export const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  surfaceMode: resolveSurfaceMode(defaultEffectiveBackground),
  effectiveBackground: defaultEffectiveBackground,
  updateSetting: () => {},
  updateMultiple: () => {},
  applyPreset: () => {},
  resetDefaults: () => {},
  exportJson: () => JSON.stringify(DEFAULT_SETTINGS),
  importJson: () => false,
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<StarBloomSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<StarBloomSettings>(settings);
  settingsRef.current = settings;
  const [profileState, setProfileState] = useState<ProfileState>({ baseline: 'default', customizedKeys: [] });

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return;

      const storedProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
      let nextProfile: ProfileState | null = null;
      if (storedProfile) {
        try {
          const parsedProfile = JSON.parse(storedProfile) as Partial<ProfileState>;
          if (
            typeof parsedProfile.baseline === 'string' &&
            PRESET_ORDER.includes(parsedProfile.baseline as PresetKey) &&
            Array.isArray(parsedProfile.customizedKeys)
          ) {
            const validKeys = new Set(Object.keys(DEFAULT_SETTINGS));
            nextProfile = {
              baseline: parsedProfile.baseline as PresetKey,
              customizedKeys: parsedProfile.customizedKeys.filter(
                (key): key is keyof StarBloomSettings => typeof key === 'string' && validKeys.has(key),
              ),
            };
          }
        } catch {
          nextProfile = null;
        }
      }

      const parsed = JSON.parse(stored);
      let migrated = false;
      if (parsed.labelMode === 'hover') {
        parsed.labelMode = 'proximity';
        migrated = true;
      }
      // Versions before the "Default (By Zoom)" mode existed defaulted to
      // "Show All". Adopt the new default for those settings unless the profile
      // records a deliberate label-mode customization.
      if (parsed.labelMode === 'always' && !(nextProfile?.customizedKeys ?? []).includes('labelMode')) {
        parsed.labelMode = 'proximity';
        migrated = true;
      }
      if (parsed.labelDistance === 50) {
        parsed.labelDistance = 35;
        migrated = true;
      }
      if (parsed.d3Layout !== undefined && parsed.d3Layout !== 'force' && parsed.d3Layout !== 'radial') {
        parsed.d3Layout = 'force';
        migrated = true;
      }

      const loadedSettings = { ...DEFAULT_SETTINGS, ...parsed };
      if (parsed.showStars === undefined && parsed.starCount === 0) {
        loadedSettings.showStars = false;
        migrated = true;
      }
      if (typeof loadedSettings.videoStageSnapThresholdPx === 'number') {
        loadedSettings.videoStageSnapThresholdPx = Math.max(
          2,
          Math.min(24, Math.round(loadedSettings.videoStageSnapThresholdPx)),
        );
      } else {
        loadedSettings.videoStageSnapThresholdPx = DEFAULT_SETTINGS.videoStageSnapThresholdPx;
      }
      settingsRef.current = loadedSettings;
      setSettings(loadedSettings);
      if (migrated) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(loadedSettings));
        } catch {
          // Keep the in-memory migration even if storage is unavailable.
        }
      }
      nextProfile ??= {
        baseline: findClosestPreset(loadedSettings),
        customizedKeys: [],
      };
      nextProfile.customizedKeys = getCustomizedKeys(loadedSettings, nextProfile.baseline);
      setProfileState(nextProfile);
      saveProfileState(nextProfile);
    } catch {
      // Ignore storage parse errors
    }
  }, []);

  const effectiveBackground = resolveEffectiveBackground(settings.themePreset, settings.backgroundColor);
  const surfaceMode = resolveSurfaceMode(effectiveBackground);
  const effectiveAccent = resolveEffectiveAccentColor(settings.accentColor, surfaceMode);

  // Synchronize data-theme, data-surface, and custom properties to document element
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = settings.themePreset;
      document.documentElement.dataset['surface'] = surfaceMode;
      document.documentElement.style.setProperty('--starbloom-theme-bg', effectiveBackground);
      document.documentElement.style.setProperty('--starbloom-accent', effectiveAccent);
      document.documentElement.style.setProperty('--starbloom-accent-rgb', hexToRgbTriplet(effectiveAccent));
      document.documentElement.style.setProperty('--starbloom-glass-blur', `${settings.uiGlassBlur}px`);
    }
  }, [settings.themePreset, effectiveBackground, surfaceMode, effectiveAccent, settings.uiGlassBlur]);

  // Save to localStorage and notify global listeners
  const persistAndNotify = useCallback((newSettings: StarBloomSettings) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
    } catch {
      // Ignore quota errors
    }
    emit('starbloom:settingschange', newSettings);
  }, []);

  const updateProfileState = useCallback(
    (nextSettings: StarBloomSettings, baseline = profileState.baseline) => {
      const nextProfile = { baseline, customizedKeys: getCustomizedKeys(nextSettings, baseline) };
      setProfileState(nextProfile);
      saveProfileState(nextProfile);
    },
    [profileState.baseline],
  );

  const updateSetting = useCallback(
    <K extends keyof StarBloomSettings>(key: K, value: StarBloomSettings[K]) => {
      const prev = settingsRef.current;
      const next: StarBloomSettings =
        key === 'viewMode' && value === '2d' && prev.viewMode !== '2d'
          ? { ...prev, [key]: value, d3NodeStyle: 'classic' }
          : { ...prev, [key]: value };
      settingsRef.current = next;
      setSettings(next);
      updateProfileState(next);
      persistAndNotify(next);
    },
    [persistAndNotify, updateProfileState],
  );

  const updateMultiple = useCallback(
    (partial: Partial<StarBloomSettings>) => {
      const prev = settingsRef.current;
      const switchingTo2d = partial.viewMode === '2d' && prev.viewMode !== '2d' && partial.d3NodeStyle === undefined;
      const next: StarBloomSettings = switchingTo2d
        ? { ...prev, ...partial, d3NodeStyle: 'classic' }
        : { ...prev, ...partial };
      settingsRef.current = next;
      setSettings(next);
      updateProfileState(next);
      persistAndNotify(next);
    },
    [persistAndNotify, updateProfileState],
  );

  const applyPreset = useCallback(
    (presetKey: PresetKey, mode: 'merge' | 'replace' = 'replace') => {
      const target = SETTINGS_PRESETS[presetKey];
      if (!target) return;
      const prev = settingsRef.current;
      const baseline = getPresetSettings(presetKey);
      const customizedKeys = mode === 'merge' ? profileState.customizedKeys : [];
      const next: StarBloomSettings = { ...baseline };
      for (const key of customizedKeys) Object.assign(next, { [key]: prev[key] });
      settingsRef.current = next;
      setSettings(next);
      updateProfileState(next, presetKey);
      persistAndNotify(next);
    },
    [persistAndNotify, profileState.customizedKeys, updateProfileState],
  );

  const resetDefaults = useCallback(
    (persist = true) => {
      const defaultsCopy = { ...DEFAULT_SETTINGS };
      settingsRef.current = defaultsCopy;
      setSettings(defaultsCopy);
      const defaultProfile: ProfileState = { baseline: 'default', customizedKeys: [] };
      setProfileState(defaultProfile);
      if (persist) {
        saveProfileState(defaultProfile);
        persistAndNotify(DEFAULT_SETTINGS);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        emit('starbloom:settingschange', DEFAULT_SETTINGS);
      }
    },
    [persistAndNotify],
  );

  const exportJson = useCallback(() => {
    return JSON.stringify(settings, null, 2);
  }, [settings]);

  const importJson = useCallback(
    (jsonString: string) => {
      try {
        const parsed = JSON.parse(jsonString);
        if (typeof parsed !== 'object' || parsed === null) return false;
        const next = { ...settingsRef.current, ...parsed };
        settingsRef.current = next;
        setSettings(next);
        updateProfileState(next);
        persistAndNotify(next);
        return true;
      } catch {
        return false;
      }
    },
    [persistAndNotify, updateProfileState],
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        surfaceMode,
        effectiveBackground,
        updateSetting,
        updateMultiple,
        applyPreset,
        resetDefaults,
        exportJson,
        importJson,
      }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
