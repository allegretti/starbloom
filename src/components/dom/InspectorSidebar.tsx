import { useEffect, useState, useRef, useMemo } from 'react';
import {
  SidebarWrapper,
  SidebarHeader,
  HeaderTopRow,
  ModeTag,
  CloseButton,
  ItemTitle,
  ItemSubtitle,
  BadgeRow,
  Badge,
  ContentCard,
  DescriptionText,
  SpecsGrid,
  SpecItem,
  SpecLabel,
  SpecValue,
  CodeBlock,
  CodeText,
  CopyButton,
  LinksRow,
  LinkButton,
  PlayButton,
  SpinnerIcon,
  TerminalContainer,
  TerminalHeader,
  TerminalDots,
  TerminalDot,
  TerminalTitle,
  TerminalActions,
  TerminalBody,
  ScriptRow,
  ScriptInfo,
  ScriptName,
  ScriptCommand,
  SmallPlayButton,
  SearchInput,
  BackButton,
  MeshSection,
  MeshSubTitle,
  MeshChipsGrid,
  MeshChip,
  FileCodeContainer,
  FileCodeHeader,
  FileCodeBody,
  EditorActionButton,
  ImagePreviewContainer,
  ImagePreviewBox,
  ImagePreviewImg,
  ImagePreviewMeta,
  AggregatorChildrenSection,
  ChildrenList,
  ChildItemRow,
  ChildItemLeft,
  ChildIcon,
  ChildName,
  RawCodeToggle,
  ParentBackButton,
} from './InspectorSidebar.style';
import type { AuditReport } from '@/lib/auditTypes';
import { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import { getNodeHierarchyInfo } from '@/lib/treeGraph';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';

export type InspectorItem =
  | { type: 'file'; path: string; ref: string }
  | { type: 'package'; name: string; kind: 'dep' | 'devDep'; version?: string; label?: string }
  | { type: 'script'; name: string; command?: string }
  | { type: 'scripts-group'; scripts: Record<string, string> }
  | { type: 'aggregator'; id: string; label: string; kind: 'folder' | 'group'; ref?: string };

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
}

export default function InspectorSidebar({ item, onClose, onSelectScript }: InspectorSidebarProps) {
  const { t } = useTranslation();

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

  // --- Scan Data State for Architecture Mesh & Hierarchy ---
  const [scanData, setScanData] = useState<Record<string, TechConfig>>({});

  useEffect(() => {
    const handleScanData = (e: Event) => {
      const raw = (e as CustomEvent<any>).detail;
      if (!raw) return;
      const data = (raw.scan ? raw.scan : raw) as Record<string, TechConfig>;
      if (data && typeof data === 'object') {
        setScanData(data);
      }
    };
    window.addEventListener('grove:scandata', handleScanData);
    return () => window.removeEventListener('grove:scandata', handleScanData);
  }, []);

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

  const hierarchyInfo = useMemo(() => {
    if (!currentItemId || !scanData || Object.keys(scanData).length === 0) {
      return { parentId: null, parentLabel: null, children: [] };
    }
    return getNodeHierarchyInfo(currentItemId, scanData);
  }, [currentItemId, scanData]);

  const filteredChildren = useMemo(() => {
    if (!aggregatorFilter.trim()) return hierarchyInfo.children;
    const q = aggregatorFilter.toLowerCase();
    return hierarchyInfo.children.filter((c) => c.label.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  }, [hierarchyInfo.children, aggregatorFilter]);

  const handleNavigateToNode = (targetId: string) => {
    window.dispatchEvent(new CustomEvent('grove:selectnode', { detail: { nodeId: targetId } }));
    window.dispatchEvent(new CustomEvent('grove:nodeselect', { detail: { nodeId: targetId } }));
    const targetConfig = scanData[targetId];
    if (targetConfig) {
      if (targetConfig.kind === 'dep' || targetConfig.kind === 'devDep') {
        window.dispatchEvent(
          new CustomEvent('grove:inspect', {
            detail: {
              type: 'package',
              name: targetId,
              kind: targetConfig.kind,
              version: targetConfig.version,
              label: targetConfig.label,
            },
          }),
        );
      } else if (targetConfig.kind === 'file' || targetConfig.kind === 'config') {
        const currentRef = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
        window.dispatchEvent(
          new CustomEvent('grove:inspect', {
            detail: { type: 'file', path: targetId, ref: currentRef },
          }),
        );
        window.dispatchEvent(
          new CustomEvent('grove:fileopen', {
            detail: { path: targetId, ref: currentRef },
          }),
        );
      } else if (targetConfig.kind === 'folder' || targetConfig.kind === 'group') {
        const currentRef = item.type === 'file' || item.type === 'aggregator' ? (item.ref ?? 'HEAD') : 'HEAD';
        window.dispatchEvent(
          new CustomEvent('grove:inspect', {
            detail: {
              type: 'aggregator',
              id: targetId,
              label: targetConfig.label || targetId,
              kind: targetConfig.kind,
              ref: currentRef,
            },
          }),
        );
      }
    }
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
    <SidebarWrapper
      data-testid='inspector-sidebar'
      data-settings-panel
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <SidebarHeader>
        <HeaderTopRow>
          <ModeTag
            variant={
              item.type === 'package'
                ? 'package'
                : item.type === 'script'
                  ? 'script'
                  : item.type === 'scripts-group'
                    ? 'group'
                    : item.type === 'aggregator'
                      ? 'aggregator'
                      : 'file'
            }
          >
            {item.type === 'package'
              ? t('inspector.modePackage')
              : item.type === 'script'
                ? t('inspector.modeScript')
                : item.type === 'scripts-group'
                  ? t('inspector.modeScriptsGroup')
                  : item.type === 'aggregator'
                    ? item.kind === 'folder'
                      ? t('inspector.modeFolder')
                      : t('inspector.modeAggregator')
                    : t('inspector.modeFile')}
          </ModeTag>
          <CloseButton onClick={onClose} aria-label={t('inspector.close')} title={t('inspector.closeShort')}>
            ×
          </CloseButton>
        </HeaderTopRow>

        <ItemTitle>
          {item.type === 'package'
            ? item.name
            : item.type === 'script'
              ? item.name
              : item.type === 'scripts-group'
                ? t('inspector.projectScripts')
                : item.type === 'aggregator'
                  ? item.label || item.id
                  : item.path}
        </ItemTitle>

        {item.type === 'package' && item.label && item.label !== item.name && (
          <ItemSubtitle>{t('inspector.label', { label: item.label })}</ItemSubtitle>
        )}
        {item.type === 'file' && <ItemSubtitle>{t('inspector.ref', { ref: item.ref })}</ItemSubtitle>}
        {item.type === 'aggregator' && (
          <ItemSubtitle>
            {item.kind === 'folder'
              ? t('inspector.folderMeta', { id: item.id })
              : t('inspector.aggregatorMeta', { id: item.id })}
          </ItemSubtitle>
        )}
      </SidebarHeader>

      {/* =========================================================================
          MODE 1: PACKAGE INSPECTION
          ========================================================================= */}
      {item.type === 'package' && (
        <>
          <BadgeRow>
            <Badge
              bg={item.kind === 'dep' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(192, 132, 252, 0.15)'}
              color={item.kind === 'dep' ? '#38bdf8' : '#c084fc'}
            >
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
          </BadgeRow>

          {packageLoading ? (
            <ContentCard>
              <ItemSubtitle>{t('inspector.loadingPackage')}</ItemSubtitle>
            </ContentCard>
          ) : (
            <>
              {packageInfo?.description && <DescriptionText>{packageInfo.description}</DescriptionText>}

              {(() => {
                const pkgAudit = auditReport?.packages[item.name];
                const depAudit = auditReport?.directDependencies[item.name];
                if (!pkgAudit && !depAudit) return null;

                const sev = pkgAudit?.highestSeverity ?? depAudit?.highestSeverity ?? 'low';
                const sevColor = sev === 'critical' ? '#ef4444' : sev === 'high' ? '#f97316' : '#eab308';

                return (
                  <ContentCard style={{ borderColor: `${sevColor}55`, background: `${sevColor}12` }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 6,
                      }}
                    >
                      <SpecLabel style={{ color: sevColor, fontWeight: 600 }}>
                        {t('inspector.securityAdvisory')}
                      </SpecLabel>
                      <Badge bg={`${sevColor}33`} color={sevColor}>
                        {sev.toUpperCase()}
                      </Badge>
                    </div>
                    {pkgAudit?.advisories[0] && (
                      <div style={{ fontSize: '0.8rem', color: '#e2e8f0', marginBottom: 6 }}>
                        {pkgAudit.advisories[0].title}
                      </div>
                    )}
                    {depAudit && !pkgAudit && (
                      <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginBottom: 6 }}>
                        {t('inspector.transitiveVulns', { count: depAudit.count })}
                      </div>
                    )}
                    <button
                      type='button'
                      onClick={() => window.dispatchEvent(new CustomEvent('grove:openauditmodal'))}
                      style={{
                        background: `${sevColor}22`,
                        border: `1px solid ${sevColor}44`,
                        color: sevColor,
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        padding: '5px 10px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        width: '100%',
                        marginTop: 4,
                      }}
                    >
                      {t('inspector.viewReport')}
                    </button>
                  </ContentCard>
                );
              })()}

              <SpecsGrid>
                <SpecItem>
                  <SpecLabel>{t('inspector.installed')}</SpecLabel>
                  <SpecValue title={packageInfo?.version ?? t('inspector.notInstalled')}>
                    {packageInfo?.installed ? `v${packageInfo.version}` : t('inspector.notInstalled')}
                  </SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>{t('inspector.requested')}</SpecLabel>
                  <SpecValue title={packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}>
                    {packageInfo?.requestedVersion ?? item.version ?? t('inspector.latest')}
                  </SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>{t('inspector.dependencies')}</SpecLabel>
                  <SpecValue>{t('inspector.directCount', { count: packageInfo?.dependenciesCount ?? 0 })}</SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>{t('inspector.sizeOnDisk')}</SpecLabel>
                  <SpecValue>{packageInfo?.sizeFormatted ?? t('inspector.na')}</SpecValue>
                </SpecItem>
              </SpecsGrid>

              {packageInfo?.dependencies && packageInfo.dependencies.length > 0 && (
                <ContentCard>
                  <SpecLabel>{t('inspector.directDeps', { count: packageInfo.dependencies.length })}</SpecLabel>
                  <BadgeRow>
                    {packageInfo.dependencies.map((dep) => (
                      <Badge key={dep} bg='rgba(0,0,0,0.3)'>
                        {dep}
                      </Badge>
                    ))}
                  </BadgeRow>
                </ContentCard>
              )}

              {nodeDeps.dependents.length > 0 && (
                <ContentCard style={{ borderColor: 'rgba(251, 191, 36, 0.3)' }}>
                  <MeshSection>
                    <MeshSubTitle>
                      <span>{t('inspector.importedBy')}</span>
                      <Badge bg='rgba(251, 191, 36, 0.2)' color='#fbbf24'>
                        {t('inspector.filesCount', { count: nodeDeps.dependents.length })}
                      </Badge>
                    </MeshSubTitle>
                    <MeshChipsGrid>
                      {nodeDeps.dependents.map((dep) => (
                        <MeshChip
                          key={dep}
                          type='button'
                          $variant='inbound'
                          onClick={() => handleNavigateToNode(dep)}
                          title={t('inspector.focusIn3d', { id: dep })}
                        >
                          <span>📄</span>
                          <span>{dep.split('/').pop()}</span>
                        </MeshChip>
                      ))}
                    </MeshChipsGrid>
                  </MeshSection>
                </ContentCard>
              )}

              <ContentCard>
                <SpecLabel>{t('inspector.installCommand')}</SpecLabel>
                <CodeBlock>
                  <CodeText>{`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`}</CodeText>
                  <CopyButton
                    onClick={() => copyToClipboard(`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`)}
                  >
                    {copySuccess ? t('common.copied') : t('common.copy')}
                  </CopyButton>
                </CodeBlock>
              </ContentCard>

              <LinksRow>
                <LinkButton
                  href={packageInfo?.npmUrl ?? `https://www.npmjs.com/package/${item.name}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  {t('inspector.npmPackage')}
                </LinkButton>
                {packageInfo?.repository && (
                  <LinkButton href={packageInfo.repository} target='_blank' rel='noreferrer'>
                    {t('inspector.repository')}
                  </LinkButton>
                )}
                {packageInfo?.homepage && (
                  <LinkButton href={packageInfo.homepage} target='_blank' rel='noreferrer'>
                    {t('inspector.homepage')}
                  </LinkButton>
                )}
              </LinksRow>
            </>
          )}
        </>
      )}

      {/* =========================================================================
          MODE 2: SINGLE SCRIPT RUNNER
          ========================================================================= */}
      {item.type === 'script' && (
        <>
          <BadgeRow>
            <Badge bg='rgba(245, 158, 11, 0.15)' color='#fbbf24'>
              {t('inspector.npmScript')}
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)'>$ yarn run {item.name}</Badge>
          </BadgeRow>

          {item.command && (
            <ContentCard>
              <SpecLabel>{t('inspector.executableCommand')}</SpecLabel>
              <CodeBlock>
                <CodeText>{item.command}</CodeText>
                <CopyButton onClick={() => copyToClipboard(item.command ?? '')}>
                  {copySuccess ? t('common.copied') : t('common.copy')}
                </CopyButton>
              </CodeBlock>
            </ContentCard>
          )}

          <PlayButton
            running={scriptRunning}
            onClick={() => handleRunScript(item.name)}
            aria-label={t('inspector.executeScript')}
            data-testid='run-script-button'
          >
            {scriptRunning ? (
              <>
                <SpinnerIcon /> {t('inspector.runningScript', { name: item.name })}
              </>
            ) : scriptResult ? (
              <>{t('inspector.runAgain')}</>
            ) : (
              <>{t('inspector.runScript')}</>
            )}
          </PlayButton>

          <TerminalContainer>
            <TerminalHeader>
              <TerminalDots>
                <TerminalDot color='#ff5f56' />
                <TerminalDot color='#ffbd2e' />
                <TerminalDot color='#27c93f' />
              </TerminalDots>
              <TerminalTitle>{t('inspector.terminalTitle', { name: item.name })}</TerminalTitle>
              <TerminalActions>
                {scriptResult && (
                  <Badge
                    bg={scriptResult.ok ? 'rgba(52, 211, 153, 0.2)' : 'rgba(239, 68, 68, 0.2)'}
                    color={scriptResult.ok ? '#34d399' : '#f87171'}
                  >
                    {scriptResult.ok ? 'exit 0' : `exit ${scriptResult.exitCode ?? 1}`}
                  </Badge>
                )}
                {scriptResult && (
                  <CopyButton
                    onClick={() => copyToClipboard(`${scriptResult.stdout ?? ''}\n${scriptResult.stderr ?? ''}`.trim())}
                  >
                    {t('common.copyOutput')}
                  </CopyButton>
                )}
              </TerminalActions>
            </TerminalHeader>

            <TerminalBody ref={terminalRef} data-testid='terminal-output'>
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
            </TerminalBody>
          </TerminalContainer>

          {onSelectScript && (
            <BackButton
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('grove:inspect', { detail: { type: 'scripts-group', scripts: {} } }),
                );
              }}
            >
              {t('inspector.viewAllScripts')}
            </BackButton>
          )}
        </>
      )}

      {/* =========================================================================
          MODE 3: SCRIPTS GROUP LIST
          ========================================================================= */}
      {item.type === 'scripts-group' && (
        <>
          <ItemSubtitle>{t('inspector.scriptsDefined', { count: Object.keys(item.scripts).length })}</ItemSubtitle>

          <SearchInput
            type='text'
            placeholder={t('inspector.filterScripts')}
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {Object.entries(item.scripts)
              .filter(
                ([name, cmd]) =>
                  name.toLowerCase().includes(searchFilter.toLowerCase()) ||
                  cmd.toLowerCase().includes(searchFilter.toLowerCase()),
              )
              .map(([name, cmd]) => (
                <ScriptRow
                  key={name}
                  onClick={() => onSelectScript?.(name, cmd)}
                  title={t('inspector.inspectAndRun', { name })}
                >
                  <ScriptInfo>
                    <ScriptName>{name}</ScriptName>
                    <ScriptCommand>{cmd}</ScriptCommand>
                  </ScriptInfo>
                  <SmallPlayButton
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectScript?.(name, cmd);
                    }}
                    title={t('inspector.runThisScript')}
                  >
                    {t('common.run')}
                  </SmallPlayButton>
                </ScriptRow>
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

          return (
            <>
              <BadgeRow>
                <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
                  {item.path.split('.').pop()?.toUpperCase() || t('inspector.fileFallback')}
                </Badge>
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
              </BadgeRow>

              {hierarchyInfo.parentId && (
                <ParentBackButton
                  type='button'
                  onClick={() => handleNavigateToNode(hierarchyInfo.parentId!)}
                  title={t('inspector.backToParent', {
                    label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
                  })}
                  data-testid='parent-back-button'
                >
                  <span>←</span>
                  <span>
                    {t('inspector.backToParent', {
                      label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
                    })}
                  </span>
                </ParentBackButton>
              )}

              {fileLoading ? (
                <ContentCard>
                  <ItemSubtitle>{t('inspector.loadingFile')}</ItemSubtitle>
                </ContentCard>
              ) : isImage && previewDataUrl ? (
                <>
                  <ImagePreviewContainer data-testid='image-preview-container'>
                    <ImagePreviewBox>
                      <ImagePreviewImg src={previewDataUrl} alt={item.path} data-testid='image-preview-img' />
                    </ImagePreviewBox>
                    <ImagePreviewMeta>
                      <span>{item.path.split('/').pop()}</span>
                      <span>{formatBytes(fileData?.sizeBytes)}</span>
                    </ImagePreviewMeta>
                  </ImagePreviewContainer>

                  <EditorActionButton
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    $loading={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                  >
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </EditorActionButton>

                  <SpecsGrid>
                    <SpecItem>
                      <SpecLabel>{t('inspector.format')}</SpecLabel>
                      <SpecValue>{item.path.split('.').pop()?.toUpperCase() || t('inspector.imgFallback')}</SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.size')}</SpecLabel>
                      <SpecValue>{formatBytes(fileData?.sizeBytes)}</SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.gitRef')}</SpecLabel>
                      <SpecValue title={item.ref}>{item.ref}</SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.linesLabel')}</SpecLabel>
                      <SpecValue>
                        {fileData?.linesCount ??
                          (isSvg && fileData?.content ? fileData.content.split('\n').length : '-')}
                      </SpecValue>
                    </SpecItem>
                  </SpecsGrid>

                  {isSvg && fileData?.content && (
                    <>
                      <RawCodeToggle
                        type='button'
                        onClick={() => setShowRawCode((prev) => !prev)}
                        data-testid='toggle-raw-code-button'
                      >
                        <span>{showRawCode ? t('inspector.hideSvgXml') : t('inspector.showSvgXml')}</span>
                        <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                      </RawCodeToggle>

                      {showRawCode && (
                        <FileCodeContainer data-testid='file-code-container'>
                          <FileCodeHeader>
                            <span>
                              {item.path.split('/').pop()} •{' '}
                              {t('common.lineCount', { count: fileData.content.split('\n').length })}
                            </span>
                            <CopyButton
                              type='button'
                              onClick={() => {
                                navigator.clipboard.writeText(fileData.content ?? '');
                                setCopySuccess(true);
                                setTimeout(() => setCopySuccess(false), 2000);
                              }}
                              title={t('inspector.copySvg')}
                            >
                              {copySuccess ? t('common.copiedShort') : t('common.copy')}
                            </CopyButton>
                          </FileCodeHeader>
                          <FileCodeBody>{fileData.content}</FileCodeBody>
                        </FileCodeContainer>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <EditorActionButton
                    type='button'
                    onClick={handleOpenFileInEditor}
                    disabled={openingEditor}
                    $loading={openingEditor}
                    data-testid='open-editor-button'
                    title={t('inspector.openInEditorTitle')}
                  >
                    <span>
                      {openingEditor ? t('inspector.openingEditor') : (editorStatus ?? t('inspector.openInEditor'))}
                    </span>
                  </EditorActionButton>

                  <SpecsGrid>
                    <SpecItem>
                      <SpecLabel>{t('inspector.extension')}</SpecLabel>
                      <SpecValue>.{item.path.split('.').pop() || '-'}</SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.linesLabel')}</SpecLabel>
                      <SpecValue>
                        {fileData?.linesCount ?? (fileData?.content ? fileData.content.split('\n').length : 0)}
                      </SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.size')}</SpecLabel>
                      <SpecValue>{formatBytes(fileData?.sizeBytes)}</SpecValue>
                    </SpecItem>
                    <SpecItem>
                      <SpecLabel>{t('inspector.gitRef')}</SpecLabel>
                      <SpecValue title={item.ref}>{item.ref}</SpecValue>
                    </SpecItem>
                  </SpecsGrid>

                  {(nodeDeps.imports.length > 0 || nodeDeps.dependents.length > 0) && (
                    <ContentCard style={{ borderColor: 'rgba(56, 189, 248, 0.25)' }}>
                      {nodeDeps.imports.length > 0 && (
                        <MeshSection>
                          <MeshSubTitle>
                            <span>{t('inspector.imports', { count: nodeDeps.imports.length })}</span>
                            <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                              {t('inspector.outbound')}
                            </Badge>
                          </MeshSubTitle>
                          <MeshChipsGrid>
                            {nodeDeps.imports.map((imp) => (
                              <MeshChip
                                key={imp}
                                type='button'
                                $variant='outbound'
                                onClick={() => handleNavigateToNode(imp)}
                                title={t('inspector.focusInMap', { id: imp })}
                              >
                                <span>{imp.includes('/') ? '📄' : '📦'}</span>
                                <span>{imp.split('/').pop()}</span>
                              </MeshChip>
                            ))}
                          </MeshChipsGrid>
                        </MeshSection>
                      )}

                      {nodeDeps.dependents.length > 0 && (
                        <MeshSection style={{ marginTop: nodeDeps.imports.length > 0 ? '0.75rem' : 0 }}>
                          <MeshSubTitle>
                            <span>{t('inspector.importedByShort', { count: nodeDeps.dependents.length })}</span>
                            <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                              {t('inspector.inbound')}
                            </Badge>
                          </MeshSubTitle>
                          <MeshChipsGrid>
                            {nodeDeps.dependents.map((dep) => (
                              <MeshChip
                                key={dep}
                                type='button'
                                $variant='inbound'
                                onClick={() => handleNavigateToNode(dep)}
                                title={t('inspector.focusInMap', { id: dep })}
                              >
                                <span>📄</span>
                                <span>{dep.split('/').pop()}</span>
                              </MeshChip>
                            ))}
                          </MeshChipsGrid>
                        </MeshSection>
                      )}
                    </ContentCard>
                  )}

                  <RawCodeToggle
                    type='button'
                    onClick={() => setShowRawCode((prev) => !prev)}
                    data-testid='toggle-raw-code-button'
                  >
                    <span>{showRawCode ? t('inspector.hideCodePreview') : t('inspector.showCodePreview')}</span>
                    <span>{showRawCode ? t('common.collapse') : t('common.expand')}</span>
                  </RawCodeToggle>

                  {showRawCode && (
                    <FileCodeContainer data-testid='file-code-container'>
                      <FileCodeHeader>
                        <span>
                          {item.path.split('/').pop()} •{' '}
                          {t('common.lineCount', {
                            count: fileData?.linesCount ?? fileContent.split('\n').length,
                          })}
                        </span>
                        <CopyButton
                          type='button'
                          onClick={() => {
                            navigator.clipboard.writeText(fileContent);
                            setCopySuccess(true);
                            setTimeout(() => setCopySuccess(false), 2000);
                          }}
                          title={t('inspector.copyContent')}
                        >
                          {copySuccess ? t('common.copiedShort') : t('common.copy')}
                        </CopyButton>
                      </FileCodeHeader>
                      <FileCodeBody>{fileContent}</FileCodeBody>
                    </FileCodeContainer>
                  )}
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
          <BadgeRow>
            <Badge bg='rgba(16, 185, 129, 0.15)' color='#34d399'>
              {item.kind === 'folder' ? t('common.folder') : t('common.aggregator')}
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)' color='#f1f5f9'>
              {t('common.itemsCount', { count: hierarchyInfo.children.length })}
            </Badge>
          </BadgeRow>

          {hierarchyInfo.parentId && (
            <ParentBackButton
              type='button'
              onClick={() => handleNavigateToNode(hierarchyInfo.parentId!)}
              title={t('inspector.backToParent', {
                label: hierarchyInfo.parentLabel || hierarchyInfo.parentId,
              })}
              data-testid='parent-back-button'
            >
              <span>←</span>
              <span>{t('inspector.backToParent', { label: hierarchyInfo.parentLabel || hierarchyInfo.parentId })}</span>
            </ParentBackButton>
          )}

          <AggregatorChildrenSection>
            {hierarchyInfo.children.length > 4 && (
              <SearchInput
                type='text'
                placeholder={t('inspector.filterChildren')}
                value={aggregatorFilter}
                onChange={(e) => setAggregatorFilter(e.target.value)}
                data-testid='aggregator-filter-input'
              />
            )}

            <ChildrenList data-testid='aggregator-children-list'>
              {filteredChildren.length === 0 ? (
                <ItemSubtitle style={{ padding: '1rem', textAlign: 'center' }}>
                  {hierarchyInfo.children.length === 0 ? t('inspector.noChildren') : t('inspector.noFilterMatch')}
                </ItemSubtitle>
              ) : (
                filteredChildren.map((child) => (
                  <ChildItemRow
                    key={child.id}
                    type='button'
                    onClick={() => handleNavigateToNode(child.id)}
                    title={t('inspector.selectInMap', { label: child.label })}
                    data-testid={`child-node-${child.id}`}
                  >
                    <ChildItemLeft>
                      <ChildIcon>{getChildEmoji(child.kind, child.id)}</ChildIcon>
                      <ChildName>{child.label}</ChildName>
                    </ChildItemLeft>
                    <Badge bg='rgba(255, 255, 255, 0.06)' color='#94a3b8'>
                      {child.kind}
                    </Badge>
                  </ChildItemRow>
                ))
              )}
            </ChildrenList>
          </AggregatorChildrenSection>
        </>
      )}

      <BackButton type='button' onClick={onClose} aria-label={t('inspector.backAria')}>
        {t('inspector.back')}
      </BackButton>
    </SidebarWrapper>
  );
}
