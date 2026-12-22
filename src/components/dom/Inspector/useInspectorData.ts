import { useEffect, useMemo, useRef, useState } from 'react';
import type { TechConfig } from '@/config/techIcons';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import type { AuditReport } from '@/lib/auditTypes';
import type { ComplexityReport } from '@/lib/complexityTypes';
import { emit, useStarBloomEvent } from '@/lib/starbloomEvents';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import { getNodeHierarchyInfo } from '@/lib/treeGraph';
import type { InspectorItem, PackageInfoData, PackageJsonShape } from './InspectorShared';

export interface ScriptRunResult {
  ok: boolean;
  script: string;
  command?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  durationMs?: number;
  error?: string;
}

export interface InspectorFileData {
  content?: string;
  isImage?: boolean;
  dataUrl?: string;
  sizeBytes?: number;
  linesCount?: number;
  error?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === 'string');
}

function extractScanPayload(raw: unknown): Record<string, TechConfig> | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = (raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw;
  return candidate && typeof candidate === 'object' ? (candidate as Record<string, TechConfig>) : null;
}

// Module-level cache to ensure scanData is immediately available even if InspectorSidebar mounts late
let latestScanData: Record<string, TechConfig> = {};

if (typeof window !== 'undefined') {
  const cacheScan = (e: Event) => {
    const parsed = extractScanPayload((e as CustomEvent).detail);
    if (parsed) latestScanData = parsed;
  };
  window.addEventListener('starbloom:scandata', cacheScan);
  window.addEventListener('starbloom:livescandata', cacheScan);
}

export function useInspectorData({
  item,
  initialScanData,
  onClose,
}: {
  item: InspectorItem;
  initialScanData?: Record<string, TechConfig>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const {
    auditReport: contextAuditReport,
    outdatedReport: contextOutdatedReport,
    complexityReport: contextComplexityReport,
  } = useDiagnostics();

  const [packageInfo, setPackageInfo] = useState<PackageInfoData | null>(null);
  const [packageLoading, setPackageLoading] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const [scriptRunning, setScriptRunning] = useState(false);
  const [scriptResult, setScriptResult] = useState<ScriptRunResult | null>(null);
  const terminalRef = useRef<HTMLPreElement | null>(null);

  const [searchFilter, setSearchFilter] = useState('');

  const [fileContent, setFileContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileData, setFileData] = useState<InspectorFileData | null>(null);
  const [showRawCode, setShowRawCode] = useState(false);
  const [openingEditor, setOpeningEditor] = useState(false);
  const [editorStatus, setEditorStatus] = useState<string | null>(null);

  const [aggregatorFilter, setAggregatorFilter] = useState('');

  const [eventAuditReport, setEventAuditReport] = useState<AuditReport | null>(null);
  const auditReport = eventAuditReport ?? contextAuditReport;
  useStarBloomEvent<AuditReport>('starbloom:auditreport', (detail) => {
    if (detail) setEventAuditReport(detail);
  });

  const [eventOutdatedReport, setEventOutdatedReport] = useState<OutdatedReport | null>(null);
  const outdatedReport = eventOutdatedReport ?? contextOutdatedReport;
  useStarBloomEvent<OutdatedReport>('starbloom:outdatedreport', (detail) => {
    if (detail) setEventOutdatedReport(detail);
  });

  const [eventComplexityReport, setEventComplexityReport] = useState<ComplexityReport | null>(null);
  const complexityReport = eventComplexityReport ?? contextComplexityReport;
  useStarBloomEvent<ComplexityReport>('starbloom:complexityreport', (detail) => {
    if (detail) setEventComplexityReport(detail);
  });

  const [scanData, setScanData] = useState<Record<string, TechConfig>>(() =>
    initialScanData && Object.keys(initialScanData).length > 0 ? initialScanData : latestScanData,
  );

  useEffect(() => {
    if (initialScanData && Object.keys(initialScanData).length > 0) {
      latestScanData = initialScanData;
      setScanData(initialScanData);
    }
  }, [initialScanData]);

  useStarBloomEvent<unknown>('starbloom:scandata', (raw) => {
    const parsed = extractScanPayload(raw);
    if (parsed) {
      latestScanData = parsed;
      setScanData(parsed);
    }
  });

  useStarBloomEvent<unknown>('starbloom:livescandata', (raw) => {
    const parsed = extractScanPayload(raw);
    if (parsed) {
      latestScanData = parsed;
      setScanData(parsed);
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
    emit('starbloom:selectnode', { nodeId: targetId });
    emit('starbloom:nodeselect', { nodeId: targetId });
    const targetConfig = hierarchyScanData[targetId];
    if (!targetConfig) return;

    const currentRef = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
    if (targetConfig.kind === 'dep' || targetConfig.kind === 'devDep') {
      emit('starbloom:inspect', {
        type: 'package',
        name: targetId,
        kind: targetConfig.kind,
        version: targetConfig.version,
        label: targetConfig.label,
      });
    } else if (targetConfig.kind === 'file' || targetConfig.kind === 'config') {
      emit('starbloom:inspect', { type: 'file', path: targetId, ref: currentRef });
    } else if (targetConfig.kind === 'folder' || targetConfig.kind === 'group') {
      emit('starbloom:inspect', {
        type: 'aggregator',
        id: targetId,
        label: targetConfig.label || targetId,
        kind: targetConfig.kind,
        ref: currentRef,
      });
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
      if (isStringRecord(parsed['engines'])) packageJson.engines = parsed['engines'];
      if (isStringRecord(parsed['dependencies'])) packageJson.dependencies = parsed['dependencies'];
      if (isStringRecord(parsed['devDependencies'])) packageJson.devDependencies = parsed['devDependencies'];
      if (isStringRecord(parsed['scripts'])) packageJson.scripts = parsed['scripts'];
      return packageJson;
    } catch {
      return null;
    }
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
    emit('starbloom:selectnode', { nodeId: groupId });
    if (groupId === 'npm-scripts') {
      emit('starbloom:inspect', {
        type: 'scripts-group',
        scripts: packageJsonData?.scripts ?? {},
      });
      return;
    }
    const config = scanData[groupId];
    const ref = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
    emit('starbloom:inspect', {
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
        headers: { 'Content-Type': 'application/json' },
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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

  useEffect(() => {
    if (item.type !== 'file') return;

    let cancelled = false;
    setFileLoading(true);
    setFileContent('');
    setFileData(null);
    setShowRawCode(false);
    setEditorStatus(null);

    const safeRef = item.ref || 'WORKTREE';
    fetch(`/api/git/show?path=${encodeURIComponent(item.path)}&ref=${encodeURIComponent(safeRef)}`)
      .then((res) => res.json())
      .then((data: InspectorFileData) => {
        if (cancelled) return;
        setFileData(data);
        setFileContent(data.content ?? t('inspector.noContent', { error: data.error ?? t('common.unknownError') }));
        setFileLoading(false);
      })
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

  const handleRunScript = async (scriptName: string) => {
    if (scriptRunning) return;
    setScriptRunning(true);
    setScriptResult(null);

    try {
      const res = await fetch('/api/scripts/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  return {
    auditReport,
    outdatedReport,
    complexityReport,
    scanData,
    nodeDeps,
    hierarchyInfo,
    filteredChildren,
    aggregatorFilter,
    setAggregatorFilter,
    packageInfo,
    packageLoading,
    copySuccess,
    setCopySuccess,
    copyToClipboard,
    scriptRunning,
    scriptResult,
    terminalRef,
    handleRunScript,
    searchFilter,
    setSearchFilter,
    fileContent,
    fileLoading,
    fileData,
    showRawCode,
    setShowRawCode,
    openingEditor,
    editorStatus,
    isPackageJson,
    packageJsonData,
    packageJsonCounts,
    handleNavigateToNode,
    handleNavigateToGroup,
    handleOpenFileInEditor,
  };
}
