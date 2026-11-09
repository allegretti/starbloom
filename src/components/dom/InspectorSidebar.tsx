import React, { useEffect, useState, useRef, useMemo } from 'react';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useSettings } from '@/context/SettingsContext';
import { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import { getNodeHierarchyInfo } from '@/lib/treeGraph';
import { getNodeDiagnosticLevel } from '@/lib/haloColors';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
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

function formatBytes(bytes?: number): string {
  if (bytes === undefined || bytes === null || isNaN(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getChildEmoji(kind: string, id: string): string {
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

function getModeTagClasses(variant?: 'package' | 'script' | 'file' | 'group' | 'aggregator'): string {
  switch (variant) {
    case 'package':
      return 'border-sky-500/30 bg-sky-500/15 text-sky-400';
    case 'script':
      return 'border-amber-500/30 bg-amber-500/15 text-amber-400';
    case 'aggregator':
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400';
    case 'group':
      return 'border-purple-500/30 bg-purple-500/15 text-purple-400';
    case 'file':
    default:
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400';
  }
}

function Badge({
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

function InfoCell({ label, value, title }: { label: string; value?: string | number | null; title?: string }) {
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

interface PackageJsonShape {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === 'string');
}

interface PackageInfoData {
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

interface ScriptRunResult {
  ok: boolean;
  script: string;
  command?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  durationMs?: number;
  error?: string;
}

export interface InspectorSidebarProps {
  item: InspectorItem;
  onClose: () => void;
  onSelectScript?: (name: string, command?: string) => void;
  scanData?: Record<string, TechConfig>;
  /** When true, plays the drawer exit animation instead of the entry one. */
  exiting?: boolean;
}

// Module-level cache to ensure scanData is immediately available even if InspectorSidebar mounts late
let latestScanData: Record<string, TechConfig> = {};

if (typeof window !== 'undefined') {
  const cacheScan = (e: Event) => {
    const raw = (e as CustomEvent).detail;
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') {
      latestScanData = data;
    }
  };
  window.addEventListener('grove:scandata', cacheScan);
  window.addEventListener('grove:livescandata', cacheScan);
}

export default function InspectorSidebar({
  item,
  onClose,
  onSelectScript,
  scanData: initialScanData,
  exiting = false,
}: InspectorSidebarProps) {
  const { t } = useTranslation();
  const { complexityReport: contextComplexityReport } = useDiagnostics();
  const { settings } = useSettings();

  // --- Panel Element Ref (event isolation from the 3D canvas) ---
  const panelRef = useRef<HTMLElement | null>(null);

  // --- Package Mode State ---
  const [packageInfo, setPackageInfo] = useState<PackageInfoData | null>(null);
  const [packageLoading, setPackageLoading] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // --- Script Mode State ---
  const [scriptRunning, setScriptRunning] = useState(false);
  const [scriptResult, setScriptResult] = useState<ScriptRunResult | null>(null);
  const terminalRef = useRef<HTMLPreElement | null>(null);

  // --- Scripts Group Mode State ---
  const [searchFilter, setSearchFilter] = useState('');

  // --- File Mode State ---
  const [fileContent, setFileContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileData, setFileData] = useState<{
    content?: string;
    isImage?: boolean;
    dataUrl?: string;
    sizeBytes?: number;
    linesCount?: number;
    error?: string;
  } | null>(null);
  const [showRawCode, setShowRawCode] = useState(false);
  const [openingEditor, setOpeningEditor] = useState(false);
  const [editorStatus, setEditorStatus] = useState<string | null>(null);

  // --- Aggregator Mode State ---
  const [aggregatorFilter, setAggregatorFilter] = useState('');

  // --- Audit Report State ---
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);

  useEffect(() => {
    const handleAudit = (e: Event) => {
      const detail = (e as CustomEvent<AuditReport>).detail;
      if (detail) setAuditReport(detail);
    };
    window.addEventListener('grove:auditreport', handleAudit);
    return () => window.removeEventListener('grove:auditreport', handleAudit);
  }, []);

  // --- Outdated Report State ---
  const [outdatedReport, setOutdatedReport] = useState<OutdatedReport | null>(null);

  useEffect(() => {
    const handleOutdated = (e: Event) => {
      const detail = (e as CustomEvent<OutdatedReport>).detail;
      if (detail) setOutdatedReport(detail);
    };
    window.addEventListener('grove:outdatedreport', handleOutdated);
    return () => window.removeEventListener('grove:outdatedreport', handleOutdated);
  }, []);

  // --- Complexity Report State ---
  const [eventComplexityReport, setEventComplexityReport] = useState<ComplexityReport | null>(null);
  const complexityReport = eventComplexityReport ?? contextComplexityReport;

  useEffect(() => {
    const handleComplexity = (e: Event) => {
      const detail = (e as CustomEvent<ComplexityReport>).detail;
      if (detail) setEventComplexityReport(detail);
    };
    window.addEventListener('grove:complexityreport', handleComplexity);
    return () => window.removeEventListener('grove:complexityreport', handleComplexity);
  }, []);

  // Strict event isolation: scroll/pointer interactions inside the inspector must
  // never reach the 3D canvas behind it (otherwise scrolling the panel zooms).
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const stopBubble = (e: Event) => e.stopPropagation();
    el.addEventListener('wheel', stopBubble, { passive: true });
    el.addEventListener('pointerdown', stopBubble);
    el.addEventListener('mousedown', stopBubble);
    el.addEventListener('touchstart', stopBubble);
    return () => {
      el.removeEventListener('wheel', stopBubble);
      el.removeEventListener('pointerdown', stopBubble);
      el.removeEventListener('mousedown', stopBubble);
      el.removeEventListener('touchstart', stopBubble);
    };
  }, []);

  // --- Scan Data State for Architecture Mesh & Hierarchy ---
  const [scanData, setScanData] = useState<Record<string, TechConfig>>(() =>
    initialScanData && Object.keys(initialScanData).length > 0 ? initialScanData : latestScanData,
  );

  useEffect(() => {
    if (initialScanData && Object.keys(initialScanData).length > 0) {
      latestScanData = initialScanData;
      setScanData(initialScanData);
    }
  }, [initialScanData]);

  useGroveEvent<unknown>('grove:scandata', (raw) => {
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') {
      latestScanData = data;
      setScanData(data);
    }
  });

  useGroveEvent<unknown>('grove:livescandata', (raw) => {
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') {
      latestScanData = data;
      setScanData(data);
    }
  });

  const nodeDeps = useMemo(() => {
    const nodeId = item.type === 'file' ? item.path : item.type === 'package' ? item.name : null;
    if (!nodeId || !scanData || Object.keys(scanData).length === 0) return { imports: [], dependents: [] };
    return getNodeArchitectureLinks(nodeId, scanData);
  }, [item, scanData]);

  const currentItemId = useMemo(() => {
    if (item.type === 'file') return item.path;
    if (item.type === 'aggregator') return item.id;
    if (item.type === 'package') return item.name;
    return null;
  }, [item]);

  const hierarchyScanData = item.type === 'aggregator' ? (item.scanData ?? scanData) : scanData;

  const hierarchyInfo = useMemo(() => {
    if (!currentItemId || !hierarchyScanData || Object.keys(hierarchyScanData).length === 0) {
      return { parentId: null, parentLabel: null, children: [] };
    }
    return getNodeHierarchyInfo(currentItemId, hierarchyScanData);
  }, [currentItemId, hierarchyScanData]);

  const filteredChildren = useMemo(() => {
    if (!aggregatorFilter.trim()) return hierarchyInfo.children;
    const q = aggregatorFilter.toLowerCase();
    return hierarchyInfo.children.filter((c) => c.label.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  }, [hierarchyInfo.children, aggregatorFilter]);

  const handleNavigateToNode = (targetId: string) => {
    emit('grove:selectnode', { nodeId: targetId });
    emit('grove:nodeselect', { nodeId: targetId });
    const targetConfig = hierarchyScanData[targetId];
    if (targetConfig) {
      if (targetConfig.kind === 'dep' || targetConfig.kind === 'devDep') {
        emit('grove:inspect', {
          type: 'package',
          name: targetId,
          kind: targetConfig.kind,
          version: targetConfig.version,
          label: targetConfig.label,
        });
      } else if (targetConfig.kind === 'file' || targetConfig.kind === 'config') {
        const currentRef = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
        emit('grove:inspect', { type: 'file', path: targetId, ref: currentRef });
        emit('grove:fileopen', { path: targetId, ref: currentRef });
      } else if (targetConfig.kind === 'folder' || targetConfig.kind === 'group') {
        const currentRef = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
        emit('grove:inspect', {
          type: 'aggregator',
          id: targetId,
          label: targetConfig.label || targetId,
          kind: targetConfig.kind,
          ref: currentRef,
        });
      }
    }
  };

  const isPackageJson = item.type === 'file' && item.path.split('/').pop() === 'package.json';

  const packageJsonData = useMemo<PackageJsonShape | null>(() => {
    if (!isPackageJson || !fileData?.content) return null;
    try {
      const parsed: unknown = JSON.parse(fileData.content);
      if (!isRecord(parsed)) return null;

      const packageJson: PackageJsonShape = {};
      for (const key of ['name', 'version', 'description', 'license', 'type', 'packageManager'] as const) {
        const value = parsed[key];
        if (typeof value === 'string') packageJson[key] = value;
      }
      if (typeof parsed['private'] === 'boolean') packageJson.private = parsed['private'];

      const engines = parsed['engines'];
      if (isStringRecord(engines)) packageJson.engines = engines;
      const dependencies = parsed['dependencies'];
      if (isStringRecord(dependencies)) packageJson.dependencies = dependencies;
      const devDependencies = parsed['devDependencies'];
      if (isStringRecord(devDependencies)) packageJson.devDependencies = devDependencies;
      const scripts = parsed['scripts'];
      if (isStringRecord(scripts)) packageJson.scripts = scripts;

      return packageJson;
    } catch {
      return null;
    }
    return null;
  }, [isPackageJson, fileData?.content]);

  const packageJsonCounts = useMemo(
    () => ({
      deps: Object.keys(packageJsonData?.dependencies ?? {}).length,
      devDeps: Object.keys(packageJsonData?.devDependencies ?? {}).length,
      scripts: Object.keys(packageJsonData?.scripts ?? {}).length,
    }),
    [packageJsonData],
  );

  const handleNavigateToGroup = (groupId: 'deps' | 'devDeps' | 'npm-scripts') => {
    emit('grove:selectnode', { nodeId: groupId });
    if (groupId === 'npm-scripts') {
      emit('grove:inspect', {
        type: 'scripts-group',
        scripts: packageJsonData?.scripts ?? {},
      });
      return;
    }
    const config = scanData[groupId];
    const ref = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
    emit('grove:inspect', {
      type: 'aggregator',
      id: groupId,
      label: config?.label || (groupId === 'deps' ? t('inspector.groupDeps') : t('inspector.groupDevDeps')),
      kind: 'group',
      ref,
    });
  };

  const handleOpenFileInEditor = async () => {
    if (item.type !== 'file' || openingEditor) return;
    setOpeningEditor(true);
    setEditorStatus(null);
    try {
      const res = await fetch('/api/file/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ path: item.path }),
      });
      const data = await res.json();
      if (data.ok) {
        setEditorStatus(t('inspector.openEditorOk'));
        setTimeout(() => setEditorStatus(null), 3500);
      } else {
        setEditorStatus(data.error || t('inspector.openEditorError'));
        setTimeout(() => setEditorStatus(null), 4000);
      }
    } catch {
      setEditorStatus(t('inspector.connectionError'));
      setTimeout(() => setEditorStatus(null), 4000);
    } finally {
      setOpeningEditor(false);
    }
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Handle Package Info Fetching
  useEffect(() => {
    if (item.type !== 'package') return;

    let cancelled = false;
    setPackageLoading(true);
    setPackageInfo(null);

    fetch(`/api/package/info?name=${encodeURIComponent(item.name)}`)
      .then((res) => res.json())
      .then((data: PackageInfoData) => {
        if (cancelled) return;
        setPackageInfo(data);
        setPackageLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setPackageInfo({
          name: item.name,
          installed: false,
          error: err.message,
          requestedVersion: item.version,
          npmUrl: `https://www.npmjs.com/package/${item.name}`,
        });
        setPackageLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

  // Handle File Content Fetching
  useEffect(() => {
    if (item.type !== 'file') return;

    let cancelled = false;
    setFileLoading(true);
    setFileContent('');
    setFileData(null);
    setShowRawCode(false);
    setEditorStatus(null);

    fetch(`/api/git/show?path=${encodeURIComponent(item.path)}&ref=${encodeURIComponent(item.ref)}`)
      .then((res) => res.json())
      .then(
        (data: {
          content?: string;
          isImage?: boolean;
          dataUrl?: string;
          sizeBytes?: number;
          linesCount?: number;
          error?: string;
        }) => {
          if (cancelled) return;
          setFileData(data);
          setFileContent(data.content ?? t('inspector.noContent', { error: data.error ?? t('common.unknownError') }));
          setFileLoading(false);
        },
      )
      .catch((err: Error) => {
        if (cancelled) return;
        setFileContent(t('inspector.errorPrefix', { message: err.message }));
        setFileData({ error: err.message, isImage: false });
        setFileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item, t]);

  // Execute Script
  const handleRunScript = async (scriptName: string) => {
    if (scriptRunning) return;
    setScriptRunning(true);
    setScriptResult(null);

    try {
      const res = await fetch('/api/scripts/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ script: scriptName }),
      });
      const data: ScriptRunResult = await res.json();
      setScriptResult(data);
    } catch (err) {
      setScriptResult({
        ok: false,
        script: scriptName,
        stderr: err instanceof Error ? err.message : t('inspector.executionFailed'),
        exitCode: 1,
        durationMs: 0,
      });
    } finally {
      setScriptRunning(false);
      // Auto-scroll terminal to bottom
      setTimeout(() => {
        if (terminalRef.current) {
          terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
        }
      }, 50);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  return (
    <aside
      ref={panelRef}
      data-testid='inspector-sidebar'
      data-settings-panel
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={cn(
        'fixed top-[50px] bottom-[38px] right-0 z-[95] flex w-[380px] max-w-[calc(100vw-20px)] flex-col gap-4 overflow-x-hidden overflow-y-auto border-l border-white/[0.08] bg-[#0a0e1a]/95 p-5 font-sans text-slate-200 shadow-[-8px_0_32px_rgba(0,0,0,0.6)] backdrop-blur-[20px] [scrollbar-width:thin]',
        exiting ? 'animate-slide-drawer-out pointer-events-none' : 'animate-slide-drawer',
      )}>
      <div className='flex flex-col gap-[0.45rem] border-b border-white/[0.08] pb-[0.85rem]'>
        <div className='flex items-center justify-between gap-2'>
          <span
            className={cn(
              'inline-flex items-center gap-[0.35rem] rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold tracking-[0.06em] uppercase',
              getModeTagClasses(
                item.type === 'package'
                  ? 'package'
                  : item.type === 'script'
                    ? 'script'
                    : item.type === 'scripts-group'
                      ? 'group'
                      : item.type === 'aggregator'
                        ? 'aggregator'
                        : 'file',
              ),
            )}>
            {item.type === 'package'
              ? t('inspector.modePackage')
              : item.type === 'script'
                ? t('inspector.modeScript')
                : item.type === 'scripts-group'
                  ? t('inspector.modeScriptsGroup')
                  : item.type === 'aggregator'
                    ? item.id === 'deps' || item.id === 'devDeps'
                      ? t('inspector.modeDependencies')
                      : item.kind === 'folder'
                        ? t('inspector.modeFolder')
                        : t('inspector.modeAggregator')
                    : t('inspector.modeFile')}
          </span>
          <button
            type='button'
            onClick={onClose}
            aria-label={t('inspector.close')}
            title={t('inspector.closeShort')}
            className='flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-transparent text-[1.15rem] leading-none text-slate-400 transition-all duration-200 hover:scale-105 hover:border-white/25 hover:bg-white/10 hover:text-white'>
            ×
          </button>
        </div>

        <h2 className='m-0 font-mono text-[1.25rem] font-bold leading-[1.3] text-white break-all'>
          {item.type === 'package'
            ? item.name
            : item.type === 'script'
              ? item.name
              : item.type === 'scripts-group'
                ? t('inspector.projectScripts')
                : item.type === 'aggregator'
                  ? item.label || item.id
                  : item.path}
        </h2>

        {item.type === 'package' && item.label && item.label !== item.name && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {t('inspector.label', { label: item.label })}
          </p>
        )}
        {item.type === 'file' && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {t('inspector.ref', { ref: item.ref })}
          </p>
        )}
        {item.type === 'aggregator' && (
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {item.id === 'devDeps'
              ? t('inspector.devDepsMeta')
              : item.id === 'deps'
                ? t('inspector.depsMeta')
                : item.kind === 'folder'
                  ? t('inspector.folderMeta', { id: item.id })
                  : t('inspector.aggregatorMeta', { id: item.id })}
          </p>
        )}
      </div>

      {/* =========================================================================
          MODE 1: PACKAGE INSPECTION
          ========================================================================= */}
      {item.type === 'package' && (
        <>
          <div className='flex flex-wrap items-center gap-[0.45rem]'>
            <Badge
              bg={item.kind === 'dep' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(192, 132, 252, 0.15)'}
              color={item.kind === 'dep' ? '#38bdf8' : '#c084fc'}>
              {item.kind === 'dep' ? t('inspector.prodDep') : t('inspector.devDep')}
            </Badge>
            {(packageInfo?.version || item.version) && (
              <Badge bg='rgba(255, 255, 255, 0.08)' color='#f1f5f9'>
                v{packageInfo?.version ?? item.version}
              </Badge>
            )}
            {packageInfo?.license && (
              <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
                {packageInfo.license}
              </Badge>
            )}
          </div>

          {packageLoading ? (
            <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
              <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
                {t('inspector.loadingPackage')}
              </p>
            </div>
          ) : (
            <>
              {packageInfo?.description && (
                <p className='m-0 border-l-2 border-sky-400/40 pl-2.5 text-[0.85rem] italic leading-[1.5] text-slate-300'>
                  {packageInfo.description}
                </p>
              )}

              {(() => {
                const pkgAudit = auditReport?.packages[item.name];
                const depAudit = auditReport?.directDependencies[item.name];
                if (!pkgAudit && !depAudit) return null;

                const sev = pkgAudit?.highestSeverity ?? depAudit?.highestSeverity ?? 'low';
                const sevColor = sev === 'critical' ? '#ef4444' : sev === 'high' ? '#f97316' : '#eab308';

                return (
                  <div
                    style={{ borderColor: `${sevColor}55`, background: `${sevColor}12` }}
                    className='flex flex-col gap-[0.7rem] rounded-[10px] border p-[0.9rem]'>
                    <div className='mb-1.5 flex items-center justify-between'>
                      <span
                        style={{ color: sevColor }}
                        className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase'>
                        {t('inspector.securityAdvisory')}
                      </span>
                      <Badge bg={`${sevColor}33`} color={sevColor}>
                        {sev.toUpperCase()}
                      </Badge>
                    </div>
                    {pkgAudit?.advisories[0] && (
                      <div className='mb-1.5 text-[0.8rem] text-slate-200'>{pkgAudit.advisories[0].title}</div>
                    )}
                    {depAudit && !pkgAudit && (
                      <div className='mb-1.5 text-[0.8rem] text-slate-300'>
                        {t('inspector.transitiveVulns', { count: depAudit.count })}
                      </div>
                    )}
                    <button
                      type='button'
                      onClick={() => emit('grove:openauditmodal')}
                      style={{
                        background: `${sevColor}22`,
                        borderColor: `${sevColor}44`,
                        color: sevColor,
                      }}
                      className='mt-1 w-full cursor-pointer rounded-md border px-2.5 py-1 text-[0.74rem] font-semibold'>
                      {t('inspector.viewReport')}
                    </button>
                  </div>
                );
              })()}

              {(() => {
                const pkgOutdated = outdatedReport?.packages[item.name];
                if (!pkgOutdated) return null;

                const isMajor = pkgOutdated.updateType === 'major';
                const badgeColor = isMajor ? '#f59e0b' : '#eab308';
                const updateLabel = isMajor
                  ? t('outdated.majorUpdate')
                  : pkgOutdated.updateType === 'minor'
                    ? t('outdated.minorUpdate')
                    : t('outdated.patchUpdate');

                return (
                  <div
                    data-testid='inspector-outdated-card'
                    style={{ borderColor: `${badgeColor}55`, background: `${badgeColor}12` }}
                    className='flex flex-col gap-[0.7rem] rounded-[10px] border p-[0.9rem]'>
                    <div className='mb-1 flex items-center justify-between'>
                      <span
                        style={{ color: badgeColor }}
                        className='flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.05em]'>
                        <span>📦</span> {t('outdated.updateAvailable')}
                      </span>
                      <Badge bg={`${badgeColor}33`} color={badgeColor}>
                        {updateLabel.toUpperCase()}
                      </Badge>
                    </div>
                    <div className='flex items-center gap-2 font-mono text-xs text-slate-200'>
                      <span className='text-slate-400'>{pkgOutdated.current}</span>
                      <span className='text-amber-400'>➔</span>
                      <span className='font-semibold text-white'>{pkgOutdated.latest}</span>
                    </div>
                    <button
                      type='button'
                      onClick={() => {
                        const isDev = item.kind === 'devDep';
                        const cmd = `yarn add ${isDev ? '-D ' : ''}${item.name}@latest`;
                        copyToClipboard(cmd);
                      }}
                      style={{
                        background: `${badgeColor}22`,
                        borderColor: `${badgeColor}44`,
                        color: badgeColor,
                      }}
                      className='mt-0.5 w-full cursor-pointer rounded-md border px-2.5 py-1 text-[0.74rem] font-semibold transition hover:brightness-110'>
                      {copySuccess
                        ? t('outdated.copied')
                        : `Copy: yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}@latest`}
                    </button>
                  </div>
                );
              })()}

              <div className='grid grid-cols-2 gap-2.5'>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.installed')}
                  </span>
                  <span
                    title={packageInfo?.version ?? t('inspector.notInstalled')}
                    className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.installed ? `v${packageInfo.version}` : t('inspector.notInstalled')}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.requested')}
                  </span>
                  <span
                    title={packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}
                    className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.dependencies')}
                  </span>
                  <span className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {t('inspector.directCount', { count: packageInfo?.dependenciesCount ?? 0 })}
                  </span>
                </div>
                <div className='flex flex-col gap-1 rounded-md border border-white/[0.04] bg-black/25 p-[0.55rem_0.65rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.sizeOnDisk')}
                  </span>
                  <span className='overflow-hidden font-mono text-[0.82rem] font-semibold text-slate-100 text-ellipsis whitespace-nowrap'>
                    {packageInfo?.sizeFormatted ?? t('inspector.na')}
                  </span>
                </div>
              </div>

              {packageInfo?.dependencies && packageInfo.dependencies.length > 0 && (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                  <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                    {t('inspector.directDeps', { count: packageInfo.dependencies.length })}
                  </span>
                  <div className='flex flex-wrap items-center gap-[0.45rem]'>
                    {packageInfo.dependencies.map((dep) => (
                      <Badge key={dep} bg='rgba(0,0,0,0.3)'>
                        {dep}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {nodeDeps.dependents.length > 0 && (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-amber-400/30 bg-white/[0.03] p-[0.9rem]'>
                  <div className='mt-1 flex flex-col gap-2.5'>
                    <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                      <span>{t('inspector.importedBy')}</span>
                      <Badge bg='rgba(251, 191, 36, 0.2)' color='#fbbf24'>
                        {t('inspector.filesCount', { count: nodeDeps.dependents.length })}
                      </Badge>
                    </div>
                    <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                      {nodeDeps.dependents.map((dep) => (
                        <button
                          key={dep}
                          type='button'
                          onClick={() => handleNavigateToNode(dep)}
                          title={t('inspector.focusIn3d', { id: dep })}
                          className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-yellow-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-400/20 hover:shadow-[0_2px_8px_rgba(251,191,36,0.25)]'>
                          <span>📄</span>
                          <span>{dep.split('/').pop()}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                  {t('inspector.installCommand')}
                </span>
                <div className='flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#070a12] p-[0.7rem_0.85rem]'>
                  <code className='font-mono text-[0.8rem] text-sky-400 break-all'>
                    {`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`}
                  </code>
                  <button
                    type='button'
                    onClick={() => copyToClipboard(`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`)}
                    className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                    {copySuccess ? t('common.copied') : t('common.copy')}
                  </button>
                </div>
              </div>

              <div className='flex flex-wrap gap-2'>
                <a
                  href={packageInfo?.npmUrl ?? `https://www.npmjs.com/package/${item.name}`}
                  target='_blank'
                  rel='noreferrer'
                  className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                  {t('inspector.npmPackage')}
                </a>
                {packageInfo?.repository && (
                  <a
                    href={packageInfo.repository}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                    {t('inspector.repository')}
                  </a>
                )}
                {packageInfo?.homepage && (
                  <a
                    href={packageInfo.homepage}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-flex items-center gap-1.5 rounded-md border border-blue-400/20 bg-white/[0.05] px-2.5 py-[5px] text-[0.78rem] font-medium text-blue-400 no-underline transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-400/40 hover:bg-blue-400/10 hover:text-blue-300'>
                    {t('inspector.homepage')}
                  </a>
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* =========================================================================
          MODE 2: SINGLE SCRIPT RUNNER
          ========================================================================= */}
      {item.type === 'script' && (
        <>
          <div className='flex flex-wrap items-center gap-[0.45rem]'>
            <Badge bg='rgba(245, 158, 11, 0.15)' color='#fbbf24'>
              {t('inspector.npmScript')}
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)'>$ yarn run {item.name}</Badge>
          </div>

          {item.command && (
            <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
              <span className='text-[0.68rem] font-semibold tracking-[0.05em] uppercase text-slate-500'>
                {t('inspector.executableCommand')}
              </span>
              <div className='flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#070a12] p-[0.7rem_0.85rem]'>
                <code className='font-mono text-[0.8rem] text-sky-400 break-all'>{item.command}</code>
                <button
                  type='button'
                  onClick={() => copyToClipboard(item.command ?? '')}
                  className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                  {copySuccess ? t('common.copied') : t('common.copy')}
                </button>
              </div>
            </div>
          )}

          <button
            type='button'
            onClick={() => handleRunScript(item.name)}
            aria-label={t('inspector.executeScript')}
            data-testid='run-script-button'
            className={cn(
              'inline-flex w-full items-center justify-center gap-2 rounded-lg border-none py-[9px] px-3.5 text-[0.88rem] font-semibold tracking-wide transition-all duration-200',
              scriptRunning
                ? 'cursor-not-allowed border border-amber-500/40 bg-amber-500/20 text-amber-400 animate-pulse'
                : 'cursor-pointer bg-gradient-to-br from-emerald-600 to-emerald-500 text-white shadow-[0_4px_14px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(16,185,129,0.45)] active:translate-y-0',
            )}>
            {scriptRunning ? (
              <>
                <span className='inline-block h-3.5 w-3.5 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin' />{' '}
                {t('inspector.runningScript', { name: item.name })}
              </>
            ) : scriptResult ? (
              <>{t('inspector.runAgain')}</>
            ) : (
              <>{t('inspector.runScript')}</>
            )}
          </button>

          <div className='mt-1 flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#080c14]'>
            <div className='flex items-center justify-between border-b border-white/[0.06] bg-slate-900 px-2.5 py-1.5'>
              <div className='flex gap-1.5'>
                <span className='h-[9px] w-[9px] rounded-full bg-[#ff5f56]' />
                <span className='h-[9px] w-[9px] rounded-full bg-[#ffbd2e]' />
                <span className='h-[9px] w-[9px] rounded-full bg-[#27c93f]' />
              </div>
              <span className='font-mono text-[0.72rem] text-slate-400'>
                {t('inspector.terminalTitle', { name: item.name })}
              </span>
              <div className='flex items-center gap-1.5'>
                {scriptResult && (
                  <Badge
                    bg={scriptResult.ok ? 'rgba(52, 211, 153, 0.2)' : 'rgba(239, 68, 68, 0.2)'}
                    color={scriptResult.ok ? '#34d399' : '#f87171'}>
                    {scriptResult.ok ? 'exit 0' : `exit ${scriptResult.exitCode ?? 1}`}
                  </Badge>
                )}
                {scriptResult && (
                  <button
                    type='button'
                    onClick={() => copyToClipboard(`${scriptResult.stdout ?? ''}\n${scriptResult.stderr ?? ''}`.trim())}
                    className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                    {t('common.copyOutput')}
                  </button>
                )}
              </div>
            </div>

            <pre
              ref={terminalRef}
              data-testid='terminal-output'
              className='m-0 h-[180px] max-h-[280px] overflow-y-auto p-2.5 font-mono text-[0.75rem] leading-[1.45] text-slate-300 whitespace-pre-wrap break-all [scrollbar-width:thin]'>
              {scriptRunning ? (
                `$ yarn run ${item.name}\n${t('inspector.executing')}\n`
              ) : scriptResult ? (
                <>
                  {`$ yarn run ${item.name}\n`}
                  {scriptResult.stdout ? scriptResult.stdout : ''}
                  {scriptResult.stderr ? `\n[stderr]\n${scriptResult.stderr}` : ''}
                  {`\n----------------------------------------\n${
                    scriptResult.ok
                      ? t('inspector.processExited', { ms: scriptResult.durationMs ?? 0 })
                      : t('inspector.processFailed', {
                          code: scriptResult.exitCode ?? 1,
                          ms: scriptResult.durationMs ?? 0,
                        })
                  }`}
                </>
              ) : (
                `$ yarn run ${item.name}\n${t('inspector.scriptReady')}`
              )}
            </pre>
          </div>

          {onSelectScript && (
            <button
              type='button'
              onClick={() => {
                emit('grove:inspect', { type: 'scripts-group', scripts: {} });
              }}
              className='mt-1 inline-flex cursor-pointer items-center gap-1.5 border-none bg-transparent p-0 text-[0.8rem] text-blue-400 hover:text-blue-300 hover:underline'>
              {t('inspector.viewAllScripts')}
            </button>
          )}
        </>
      )}

      {/* =========================================================================
          MODE 3: SCRIPTS GROUP LIST
          ========================================================================= */}
      {item.type === 'scripts-group' && (
        <>
          <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
            {t('inspector.scriptsDefined', { count: Object.keys(item.scripts).length })}
          </p>

          <input
            type='text'
            placeholder={t('inspector.filterScripts')}
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className='w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-[7px] text-[0.8rem] text-white outline-none transition-colors duration-150 placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20'
          />

          <div className='flex flex-col gap-2'>
            {Object.entries(item.scripts)
              .filter(
                ([name, cmd]) =>
                  name.toLowerCase().includes(searchFilter.toLowerCase()) ||
                  cmd.toLowerCase().includes(searchFilter.toLowerCase()),
              )
              .map(([name, cmd]) => (
                <div
                  key={name}
                  onClick={() => onSelectScript?.(name, cmd)}
                  title={t('inspector.inspectAndRun', { name })}
                  className='flex cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.03] p-[0.65rem_0.85rem] transition-all duration-150 hover:translate-x-0.5 hover:border-sky-400/30 hover:bg-white/[0.07]'>
                  <div className='flex flex-col gap-1 overflow-hidden'>
                    <span className='font-mono text-[0.85rem] font-semibold text-slate-50'>{name}</span>
                    <span className='overflow-hidden font-mono text-[0.72rem] text-slate-500 text-ellipsis whitespace-nowrap'>
                      {cmd}
                    </span>
                  </div>
                  <button
                    type='button'
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectScript?.(name, cmd);
                    }}
                    title={t('inspector.runThisScript')}
                    className='shrink-0 cursor-pointer rounded-md border border-emerald-400/30 bg-emerald-400/15 px-2 py-1 text-[0.75rem] font-semibold text-emerald-400 transition-all duration-150 hover:bg-emerald-400 hover:text-black'>
                    {t('common.run')}
                  </button>
                </div>
              ))}
          </div>
        </>
      )}

      {/* =========================================================================
          MODE 4: FILE VIEWER
          ========================================================================= */}
      {item.type === 'file' &&
        (() => {
          const isSvg = item.path.toLowerCase().endsWith('.svg');
          const isImgExt = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif)$/i.test(item.path);
          const isImage = Boolean(fileData?.isImage || isSvg || isImgExt);
          const previewDataUrl =
            fileData?.dataUrl ||
            (isSvg && fileData?.content ? `data:image/svg+xml;utf8,${encodeURIComponent(fileData.content)}` : null);
          const fileComplexity = complexityReport?.files?.[item.path];
          const diagnosticLevel =
            fileComplexity && complexityReport
              ? getNodeDiagnosticLevel(item.path, {
                  complexityReport,
                  treatHighComplexityAsError: settings.treatHighComplexityAsError,
                })
              : 'none';
          const threshold = complexityReport?.threshold || 15;
          const fileDiagnostics: Array<{ level: 'error' | 'warning'; message: string }> = [];

          if (fileComplexity && fileComplexity.cognitiveMax >= threshold) {
            fileDiagnostics.push({
              level: settings.treatHighComplexityAsError ? 'error' : 'warning',
              message: t('inspector.diagnosticCognitiveHigh', {
                score: fileComplexity.cognitiveMax,
                threshold,
              }),
            });
          } else if (fileComplexity && fileComplexity.cognitiveMax >= Math.round(threshold / 2)) {
            fileDiagnostics.push({
              level: 'warning',
              message: t('inspector.diagnosticCognitiveApproaching', {
                score: fileComplexity.cognitiveMax,
                threshold,
              }),
            });
          }

          if (fileComplexity && fileComplexity.hotspot >= 25) {
            fileDiagnostics.push({
              level: settings.treatHighComplexityAsError ? 'error' : 'warning',
              message: t('inspector.diagnosticHotspotHigh', { score: fileComplexity.hotspot }),
            });
          } else if (fileComplexity && fileComplexity.hotspot >= 10) {
            fileDiagnostics.push({
              level: 'warning',
              message: t('inspector.diagnosticHotspotWarning', { score: fileComplexity.hotspot }),
            });
          }

          return (
            <>
              <div className='flex flex-wrap items-center gap-[0.45rem]'>
                <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
                  {item.path.split('.').pop()?.toUpperCase() || t('inspector.fileFallback')}
                </Badge>
                {isPackageJson && (
                  <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                    {t('inspector.modePackage')}
                  </Badge>
                )}
                {isImage && (
                  <Badge bg='rgba(168, 85, 247, 0.15)' color='#c084fc'>
                    {isSvg ? t('inspector.vectorSvg') : t('inspector.image')}
                  </Badge>
                )}
                {fileData?.sizeBytes !== undefined && (
                  <Badge bg='rgba(255, 255, 255, 0.08)' color='#cbd5e1'>
                    {formatBytes(fileData.sizeBytes)}
                  </Badge>
                )}
              </div>

              {hierarchyInfo.parentId && (
                <button
                  type='button'
                  onClick={() => handleNavigateToNode(hierarchyInfo.parentId!)}
                  title={t('inspector.backToParent', {
                    label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
                  })}
                  data-testid='parent-back-button'
                  className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                  <span>←</span>
                  <span>
                    {t('inspector.backToParent', {
                      label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
                    })}
                  </span>
                </button>
              )}

              {isPackageJson && packageJsonData && (
                <div
                  data-testid='package-json-panel'
                  className='flex flex-col gap-[0.7rem] rounded-[10px] border border-sky-400/25 bg-white/[0.03] p-[0.9rem]'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <span className='font-mono text-[1rem] font-bold text-white break-all'>
                      {packageJsonData.name || t('inspector.unknownPackage')}
                    </span>
                    {packageJsonData.version && (
                      <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                        v{packageJsonData.version}
                      </Badge>
                    )}
                    {packageJsonData.private && (
                      <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                        {t('inspector.privatePackage')}
                      </Badge>
                    )}
                  </div>

                  {packageJsonData.description && (
                    <p className='m-0 text-[0.78rem] leading-[1.45] text-slate-300'>{packageJsonData.description}</p>
                  )}

                  <div className='grid grid-cols-2 gap-2'>
                    <InfoCell label={t('inspector.pkgLicense')} value={packageJsonData.license} />
                    <InfoCell label={t('inspector.pkgType')} value={packageJsonData.type} />
                    <InfoCell label={t('inspector.pkgManager')} value={packageJsonData.packageManager} />
                    <InfoCell label={t('inspector.pkgNode')} value={packageJsonData.engines?.['node']} />
                  </div>

                  <div className='flex flex-col gap-1.5'>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('deps')}
                      data-testid='go-to-deps'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupDeps'),
                          count: packageJsonCounts.deps,
                        })}
                      </span>
                    </button>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('devDeps')}
                      data-testid='go-to-dev-deps'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupDevDeps'),
                          count: packageJsonCounts.devDeps,
                        })}
                      </span>
                    </button>
                    <button
                      type='button'
                      onClick={() => handleNavigateToGroup('npm-scripts')}
                      data-testid='go-to-scripts'
                      className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
                      <span>←</span>
                      <span>
                        {t('inspector.goToGroup', {
                          label: t('inspector.groupScripts'),
                          count: packageJsonCounts.scripts,
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {fileLoading ? (
                <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-[0.9rem]'>
                  <p className='m-0 flex items-center gap-1.5 text-[0.8rem] text-slate-400'>
                    {t('inspector.loadingFile')}
                  </p>
                </div>
              ) : isImage && previewDataUrl ? (
                <>
                  <div
                    data-testid='image-preview-container'
                    className='flex flex-col items-center gap-2.5 rounded-lg border border-white/[0.08] bg-black/40 p-3'>
                    <div className='flex min-h-[120px] max-h-[240px] w-full items-center justify-center overflow-hidden rounded-md border border-white/[0.05] bg-[repeating-conic-gradient(rgba(255,255,255,0.04)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]'>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewDataUrl}
                        alt={item.path}
                        data-testid='image-preview-img'
                        className='block max-h-[240px] max-w-full object-contain'
                      />
                    </div>
                    <div className='flex w-full items-center justify-between font-mono text-[0.72rem] text-slate-400'>
                      <span>{item.path.split('/').pop()}</span>
                      <span>{formatBytes(fileData?.sizeBytes)}</span>
                    </div>
                  </div>

                  <div className='grid grid-cols-2 gap-2.5'>
                    <InfoCell
                      label={t('inspector.linesLabel')}
                      value={
                        fileData?.linesCount ?? (isSvg && fileData?.content ? fileData.content.split('\n').length : '-')
                      }
                    />
                    <InfoCell label={t('inspector.size')} value={formatBytes(fileData?.sizeBytes)} />
                  </div>

                  {isSvg && fileData?.content && (
                    <>
                      {showRawCode && (
                        <div
                          data-testid='file-code-container'
                          className='flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#080c14]'>
                          <div className='flex items-center justify-between border-b border-white/[0.06] bg-slate-900/85 px-2.5 py-1.5 font-mono text-[0.72rem] text-slate-400'>
                            <span>
                              {item.path.split('/').pop()} •{' '}
                              {t('common.lineCount', { count: fileData.content.split('\n').length })}
                            </span>
                            <button
                              type='button'
                              onClick={() => {
                                navigator.clipboard.writeText(fileData.content ?? '');
                                setCopySuccess(true);
                                setTimeout(() => setCopySuccess(false), 2000);
                              }}
                              title={t('inspector.copySvg')}
                              className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                              {copySuccess ? t('common.copiedShort') : t('common.copy')}
                            </button>
                          </div>
                          <pre className='m-0 h-[38vh] overflow-auto p-3 font-mono text-[0.78rem] leading-[1.55] text-slate-300 whitespace-pre-wrap break-all [scrollbar-width:thin]'>
                            {fileData.content}
                          </pre>
                        </div>
                      )}

                      <button
                        type='button'
                        onClick={() => setShowRawCode((prev) => !prev)}
                        data-testid='toggle-raw-code-button'
                        className='flex w-full cursor-pointer items-center justify-between rounded-md border border-dashed border-white/15 bg-transparent px-2.5 py-1.5 text-[0.75rem] text-slate-400 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.03] hover:text-slate-200'>
                        <span>{showRawCode ? t('inspector.hideSvgXml') : t('inspector.showSvgXml')}</span>
                        <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                      </button>
                    </>
                  )}

                  <button
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                    className='inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-[9px] text-[0.82rem] font-semibold text-sky-400 transition-all duration-150 hover:not-disabled:-translate-y-0.5 hover:not-disabled:border-sky-400/50 hover:not-disabled:bg-sky-400/20 hover:not-disabled:text-sky-300 hover:not-disabled:shadow-[0_4px_12px_rgba(56,189,248,0.2)] active:not-disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60'>
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <div className='grid grid-cols-2 gap-2.5'>
                    <InfoCell
                      label={t('inspector.linesLabel')}
                      value={fileData?.linesCount ?? (fileData?.content ? fileData.content.split('\n').length : 0)}
                    />
                    <InfoCell label={t('inspector.size')} value={formatBytes(fileData?.sizeBytes)} />
                  </div>

                  {fileComplexity && (
                    <div
                      data-testid='file-complexity-card'
                      className='flex flex-col gap-2.5 rounded-[10px] border border-cyan-500/25 bg-white/[0.03] p-[0.9rem]'>
                      {diagnosticLevel !== 'none' && fileDiagnostics.length > 0 && (
                        <div
                          data-testid='file-diagnostic-alerts'
                          className={cn(
                            'flex flex-col gap-2 rounded-lg border p-2.5',
                            diagnosticLevel === 'error'
                              ? 'border-rose-500/30 bg-rose-500/[0.08]'
                              : 'border-amber-500/30 bg-amber-500/[0.08]',
                          )}
                          role={diagnosticLevel === 'error' ? 'alert' : 'status'}>
                          <div
                            className={cn(
                              'flex items-center gap-1.5 text-[0.72rem] font-bold tracking-[0.06em] uppercase',
                              diagnosticLevel === 'error' ? 'text-rose-300' : 'text-amber-300',
                            )}>
                            <span aria-hidden='true'>{diagnosticLevel === 'error' ? '!' : '⚠'}</span>
                            {t('inspector.diagnosticSummary')}
                          </div>
                          <ul className='m-0 flex list-none flex-col gap-1 p-0 text-[0.72rem] leading-relaxed text-slate-300'>
                            {fileDiagnostics.map((diagnostic, index) => (
                              <li key={`${diagnostic.level}-${index}`} className='flex items-start gap-1.5'>
                                <span
                                  className={cn(
                                    'shrink-0 rounded px-1 py-0.5 text-[0.62rem] font-bold uppercase',
                                    diagnostic.level === 'error'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-amber-500/15 text-amber-300',
                                  )}>
                                  {diagnostic.level === 'error'
                                    ? t('inspector.diagnosticError')
                                    : t('inspector.diagnosticWarning')}
                                </span>
                                <span>{diagnostic.message}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                        <span className='flex items-center gap-1.5 text-cyan-300'>
                          <svg className='h-3.5 w-3.5' fill='none' viewBox='0 0 24 24' stroke='currentColor'>
                            <path
                              strokeLinecap='round'
                              strokeLinejoin='round'
                              strokeWidth={2}
                              d='M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'
                            />
                          </svg>
                          {t('inspector.codeQuality')}
                        </span>
                        <div className='flex items-center gap-1.5'>
                          <Badge
                            bg={
                              fileComplexity.cognitiveMax >= threshold
                                ? 'rgba(244, 63, 94, 0.2)'
                                : 'rgba(6, 182, 212, 0.15)'
                            }
                            color={fileComplexity.cognitiveMax >= threshold ? '#fb7185' : '#22d3ee'}>
                            {t('quality.maxComplexity', { score: fileComplexity.cognitiveMax })}
                          </Badge>
                          <Badge bg='rgba(255, 255, 255, 0.08)' color='#cbd5e1'>
                            {t('quality.hotspotScore', { score: fileComplexity.hotspot })}
                          </Badge>
                        </div>
                      </div>

                      <div className='grid grid-cols-2 gap-2 text-[0.73rem] font-mono'>
                        <div className='rounded bg-black/30 p-2'>
                          <span className='text-[0.65rem] text-slate-500 uppercase'>{t('inspector.cognitiveSum')}</span>
                          <p className='font-bold text-white'>{fileComplexity.cognitiveSum}</p>
                        </div>
                        <div className='rounded bg-black/30 p-2'>
                          <span className='text-[0.65rem] text-slate-500 uppercase'>{t('inspector.churnCommits')}</span>
                          <p className='font-bold text-white'>
                            {t('quality.commits', { count: fileComplexity.churn })}
                          </p>
                        </div>
                      </div>

                      {fileComplexity.functions.length > 0 && (
                        <div className='flex flex-col gap-1.5'>
                          <span className='text-[0.68rem] font-semibold text-slate-400'>
                            {t('inspector.functionsList', { count: fileComplexity.functions.length })}
                          </span>
                          <div className='max-h-[140px] space-y-1 overflow-y-auto [scrollbar-width:thin]'>
                            {fileComplexity.functions.map((fn, idx) => (
                              <div
                                key={`${fn.name}-${idx}`}
                                className='flex items-center justify-between rounded bg-white/[0.02] px-2 py-1 font-mono text-[0.7rem] text-slate-300'>
                                <span className='truncate font-medium text-cyan-300'>{fn.name}</span>
                                <div className='flex items-center gap-2 flex-shrink-0 text-[0.65rem]'>
                                  <span className='text-slate-400'>L{fn.start.line}</span>
                                  <span
                                    className={cn(
                                      'px-1 rounded',
                                      fn.cognitive >= 15
                                        ? 'bg-rose-500/20 text-rose-300 font-bold'
                                        : 'bg-white/5 text-slate-300',
                                    )}>
                                    Cog {fn.cognitive}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        type='button'
                        onClick={() => emit('grove:openqualitymodal')}
                        className='mt-1 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 py-1.5 text-[0.75rem] font-semibold text-cyan-300 transition-all hover:bg-cyan-500/20 active:scale-98'>
                        {t('inspector.openQualityModal')}
                      </button>
                    </div>
                  )}

                  {(nodeDeps.imports.length > 0 || nodeDeps.dependents.length > 0) && (
                    <div className='flex flex-col gap-[0.7rem] rounded-[10px] border border-sky-400/25 bg-white/[0.03] p-[0.9rem]'>
                      {nodeDeps.imports.length > 0 && (
                        <div className='mt-1 flex flex-col gap-2.5'>
                          <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                            <span>{t('inspector.imports', { count: nodeDeps.imports.length })}</span>
                            <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                              {t('inspector.outbound')}
                            </Badge>
                          </div>
                          <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                            {nodeDeps.imports.map((imp) => (
                              <button
                                key={imp}
                                type='button'
                                onClick={() => handleNavigateToNode(imp)}
                                title={t('inspector.focusInMap', { id: imp })}
                                className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-sky-400/25 bg-sky-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-sky-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-sky-400 hover:bg-sky-400/20 hover:shadow-[0_2px_8px_rgba(56,189,248,0.25)]'>
                                <span>{imp.includes('/') ? '📄' : '📦'}</span>
                                <span>{imp.split('/').pop()}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {nodeDeps.dependents.length > 0 && (
                        <div className={cn('flex flex-col gap-2.5', nodeDeps.imports.length > 0 ? 'mt-3' : 'mt-1')}>
                          <div className='flex items-center justify-between text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-slate-400'>
                            <span>{t('inspector.importedByShort', { count: nodeDeps.dependents.length })}</span>
                            <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                              {t('inspector.inbound')}
                            </Badge>
                          </div>
                          <div className='flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto py-1 [scrollbar-width:thin]'>
                            {nodeDeps.dependents.map((dep) => (
                              <button
                                key={dep}
                                type='button'
                                onClick={() => handleNavigateToNode(dep)}
                                title={t('inspector.focusInMap', { id: dep })}
                                className='inline-flex max-w-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-md border border-amber-400/25 bg-amber-400/[0.08] px-2 py-1 font-mono text-[0.73rem] whitespace-nowrap text-yellow-300 text-ellipsis transition-all duration-150 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-400/20 hover:shadow-[0_2px_8px_rgba(251,191,36,0.25)]'>
                                <span>📄</span>
                                <span>{dep.split('/').pop()}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {showRawCode && (
                    <div
                      data-testid='file-code-container'
                      className='flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-[#080c14]'>
                      <div className='flex items-center justify-between border-b border-white/[0.06] bg-slate-900/85 px-2.5 py-1.5 font-mono text-[0.72rem] text-slate-400'>
                        <span>
                          {item.path.split('/').pop()} •{' '}
                          {t('common.lineCount', {
                            count: fileData?.linesCount ?? fileContent.split('\n').length,
                          })}
                        </span>
                        <button
                          type='button'
                          onClick={() => {
                            navigator.clipboard.writeText(fileContent);
                            setCopySuccess(true);
                            setTimeout(() => setCopySuccess(false), 2000);
                          }}
                          title={t('inspector.copyContent')}
                          className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
                          {copySuccess ? t('common.copiedShort') : t('common.copy')}
                        </button>
                      </div>
                      <pre className='m-0 h-[38vh] overflow-auto p-3 font-mono text-[0.78rem] leading-[1.55] text-slate-300 whitespace-pre-wrap break-all [scrollbar-width:thin]'>
                        {fileContent}
                      </pre>
                    </div>
                  )}

                  <button
                    type='button'
                    onClick={() => setShowRawCode((prev) => !prev)}
                    data-testid='toggle-raw-code-button'
                    className='flex w-full cursor-pointer items-center justify-between rounded-md border border-dashed border-white/15 bg-transparent px-2.5 py-1.5 text-[0.75rem] text-slate-400 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.03] hover:text-slate-200'>
                    <span>{showRawCode ? t('inspector.hideCodePreview') : t('inspector.showCodePreview')}</span>
                    <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                  </button>

                  <button
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                    className='inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-[9px] text-[0.82rem] font-semibold text-sky-400 transition-all duration-150 hover:not-disabled:-translate-y-0.5 hover:not-disabled:border-sky-400/50 hover:not-disabled:bg-sky-400/20 hover:not-disabled:text-sky-300 hover:not-disabled:shadow-[0_4px_12px_rgba(56,189,248,0.2)] active:not-disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60'>
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </button>
                </>
              )}
            </>
          );
        })()}

      {/* =========================================================================
          MODE 5: AGGREGATOR (PURE FOLDER / GROUP)
          ========================================================================= */}
      {item.type === 'aggregator' && (
        <>
          <div className='flex flex-wrap items-center gap-[0.45rem]'>
            <Badge
              bg={item.id === 'deps' || item.id === 'devDeps' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(16, 185, 129, 0.15)'}
              color={item.id === 'deps' || item.id === 'devDeps' ? '#38bdf8' : '#34d399'}>
              {item.id === 'devDeps'
                ? t('common.devDependencies')
                : item.id === 'deps'
                  ? t('common.dependencies')
                  : item.kind === 'folder'
                    ? t('common.folder')
                    : t('common.aggregator')}
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)' color='#f1f5f9'>
              {item.id === 'deps' || item.id === 'devDeps'
                ? t('inspector.packagesCount', { count: hierarchyInfo.children.length })
                : t('common.itemsCount', { count: hierarchyInfo.children.length })}
            </Badge>
          </div>

          {hierarchyInfo.parentId && (
            <button
              type='button'
              onClick={() => handleNavigateToNode(hierarchyInfo.parentId!)}
              title={t('inspector.backToParent', {
                label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
              })}
              data-testid='parent-back-button'
              className='inline-flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-blue-400/20 bg-blue-400/[0.08] px-2.5 py-1.5 text-[0.78rem] font-medium text-blue-300 transition-all duration-150 hover:border-blue-400/40 hover:bg-blue-400/15 hover:text-blue-200'>
              <span>←</span>
              <span>{t('inspector.backToParent', { label: hierarchyInfo.parentLabel || hierarchyInfo.parentId })}</span>
            </button>
          )}

          <div className='flex flex-col gap-2.5'>
            {hierarchyInfo.children.length > 4 && (
              <input
                type='text'
                placeholder={
                  item.id === 'deps' || item.id === 'devDeps'
                    ? t('header.searchPlaceholder')
                    : t('inspector.filterChildren')
                }
                value={aggregatorFilter}
                onChange={(e) => setAggregatorFilter(e.target.value)}
                data-testid='aggregator-filter-input'
                className='w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-[7px] text-[0.8rem] text-white outline-none transition-colors duration-150 placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20'
              />
            )}

            <div
              data-testid='aggregator-children-list'
              className='flex max-h-[380px] flex-col gap-1.5 overflow-y-auto pr-0.5 [scrollbar-width:thin]'>
              {filteredChildren.length === 0 ? (
                <p className='m-0 flex items-center justify-center p-4 text-[0.8rem] text-slate-400'>
                  {hierarchyInfo.children.length === 0 ? t('inspector.noChildren') : t('inspector.noFilterMatch')}
                </p>
              ) : (
                filteredChildren.map((child) => (
                  <button
                    key={child.id}
                    type='button'
                    onClick={() => handleNavigateToNode(child.id)}
                    title={t('inspector.selectInMap', { label: child.label })}
                    data-testid={`child-node-${child.id}`}
                    className='flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.03] p-[0.55rem_0.75rem] text-left transition-all duration-150 hover:translate-x-0.5 hover:border-sky-400/30 hover:bg-sky-400/[0.08]'>
                    <div className='flex min-w-0 items-center gap-2'>
                      <span className='shrink-0 text-base'>{getChildEmoji(child.kind, child.id)}</span>
                      <span className='overflow-hidden font-mono text-[0.82rem] font-medium text-slate-100 text-ellipsis whitespace-nowrap'>
                        {child.label}
                      </span>
                    </div>
                    <Badge bg='rgba(255, 255, 255, 0.06)' color='#94a3b8'>
                      {child.kind}
                    </Badge>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
