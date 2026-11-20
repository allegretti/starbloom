import React, { useEffect, useState, useRef, useMemo } from 'react';
import type { AuditReport } from '@/lib/auditTypes';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import { getNodeHierarchyInfo } from '@/lib/treeGraph';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { cn } from '@/lib/cn';
import { StudioPanel } from '@/components/dom/StudioPanel';
import type { StudioPanelColor } from '@/components/dom/StudioPanel';
import { Badge, type InspectorItem, type PackageJsonShape, type PackageInfoData } from './Inspector/InspectorShared';
import { PackageInspectorView } from './Inspector/PackageInspectorView';
import { FileInspectorView } from './Inspector/FileInspectorView';
import { AggregatorInspectorView } from './Inspector/AggregatorInspectorView';

export type { InspectorItem };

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === 'string');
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
  /** Accent colour for the resize handle (blue for Project, orange for Timeline). */
  color?: StudioPanelColor;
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
  color = 'blue',
}: InspectorSidebarProps) {
  const { t } = useTranslation();
  const {
    auditReport: contextAuditReport,
    outdatedReport: contextOutdatedReport,
    complexityReport: contextComplexityReport,
  } = useDiagnostics();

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
  const [eventAuditReport, setEventAuditReport] = useState<AuditReport | null>(null);
  const auditReport = eventAuditReport ?? contextAuditReport;

  useEffect(() => {
    const handleAudit = (e: Event) => {
      const detail = (e as CustomEvent<AuditReport>).detail;
      if (detail) setEventAuditReport(detail);
    };
    window.addEventListener('grove:auditreport', handleAudit);
    return () => window.removeEventListener('grove:auditreport', handleAudit);
  }, []);

  // --- Outdated Report State ---
  const [eventOutdatedReport, setEventOutdatedReport] = useState<OutdatedReport | null>(null);
  const outdatedReport = eventOutdatedReport ?? contextOutdatedReport;

  useEffect(() => {
    const handleOutdated = (e: Event) => {
      const detail = (e as CustomEvent<OutdatedReport>).detail;
      if (detail) setEventOutdatedReport(detail);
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
    <StudioPanel
      storageKey='grove:project:panel-width'
      color={color}
      defaultWidthRatio={0.33}
      variant='sidebar'
      dataTestId='inspector-sidebar'
      dataSettingsPanel
      className={cn(
        'gap-4 border-l border-white/[0.08] bg-[#0a0e1a]/95 p-5 font-sans text-slate-200 shadow-[-8px_0_32px_rgba(0,0,0,0.6)] backdrop-blur-[20px] [scrollbar-width:thin]',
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
        <PackageInspectorView
          item={item}
          packageInfo={packageInfo}
          packageLoading={packageLoading}
          copySuccess={copySuccess}
          auditReport={auditReport}
          outdatedReport={outdatedReport}
          nodeDeps={nodeDeps}
          handleNavigateToNode={handleNavigateToNode}
          copyToClipboard={copyToClipboard}
        />
      )}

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
                const scripts: Record<string, string> = {};
                for (const [id, cfg] of Object.entries(scanData)) {
                  if (id.startsWith('script:')) {
                    const scriptName = id.slice('script:'.length);
                    scripts[scriptName] = cfg.command || `yarn run ${scriptName}`;
                  }
                }
                emit('grove:inspect', { type: 'scripts-group', scripts });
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
      {item.type === 'file' && (
        <FileInspectorView
          item={item}
          fileContent={fileContent}
          fileLoading={fileLoading}
          fileData={fileData}
          showRawCode={showRawCode}
          setShowRawCode={setShowRawCode}
          openingEditor={openingEditor}
          editorStatus={editorStatus}
          copySuccess={copySuccess}
          setCopySuccess={setCopySuccess}
          complexityReport={complexityReport}
          nodeDeps={nodeDeps}
          hierarchyInfo={hierarchyInfo}
          handleNavigateToNode={handleNavigateToNode}
          isPackageJson={isPackageJson}
          packageJsonData={packageJsonData}
          packageJsonCounts={packageJsonCounts}
          handleNavigateToGroup={handleNavigateToGroup}
          handleOpenFileInEditor={handleOpenFileInEditor}
        />
      )}

      {item.type === 'aggregator' && (
        <AggregatorInspectorView
          item={item}
          aggregatorFilter={aggregatorFilter}
          setAggregatorFilter={setAggregatorFilter}
          hierarchyInfo={hierarchyInfo}
          filteredChildren={filteredChildren}
          handleNavigateToNode={handleNavigateToNode}
        />
      )}
    </StudioPanel>
  );
}
