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
} from './InspectorSidebar.style';
import type { AuditReport } from '@/lib/auditTypes';
import { getNodeArchitectureLinks } from '@/lib/architectureMesh';
import type { TechConfig } from '@/config/techIcons';

export type InspectorItem =
  | { type: 'file'; path: string; ref: string }
  | { type: 'package'; name: string; kind: 'dep' | 'devDep'; version?: string; label?: string }
  | { type: 'script'; name: string; command?: string }
  | { type: 'scripts-group'; scripts: Record<string, string> };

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

  // --- Scan Data State for Architecture Mesh ---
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

  const handleNavigateToNode = (targetId: string) => {
    window.dispatchEvent(new CustomEvent('grove:selectnode', { detail: { nodeId: targetId } }));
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
        const ref = item.type === 'file' ? item.ref : 'HEAD';
        window.dispatchEvent(
          new CustomEvent('grove:inspect', {
            detail: { type: 'file', path: targetId, ref },
          }),
        );
      }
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

    fetch(`/api/git/show?path=${encodeURIComponent(item.path)}&ref=${encodeURIComponent(item.ref)}`)
      .then((res) => res.json())
      .then((data: { content?: string; error?: string }) => {
        if (cancelled) return;
        setFileContent(data.content ?? `// No content (${data.error ?? 'unknown error'})`);
        setFileLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setFileContent('Error: ' + err.message);
        setFileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item]);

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
        stderr: err instanceof Error ? err.message : 'Execution failed',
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
                    : 'file'
            }
          >
            {item.type === 'package'
              ? '📦 Package'
              : item.type === 'script'
                ? '⚡ Script Runner'
                : item.type === 'scripts-group'
                  ? '⚡ npm Scripts'
                  : '📄 File'}
          </ModeTag>
          <CloseButton onClick={onClose} aria-label='Close inspector' title='Close (Esc)'>
            ×
          </CloseButton>
        </HeaderTopRow>

        <ItemTitle>
          {item.type === 'package'
            ? item.name
            : item.type === 'script'
              ? item.name
              : item.type === 'scripts-group'
                ? 'Project Scripts'
                : item.path}
        </ItemTitle>

        {item.type === 'package' && item.label && item.label !== item.name && (
          <ItemSubtitle>Label: {item.label}</ItemSubtitle>
        )}
        {item.type === 'file' && <ItemSubtitle>Ref: {item.ref}</ItemSubtitle>}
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
              {item.kind === 'dep' ? 'Production Dependency' : 'Dev Dependency'}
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
              <ItemSubtitle>Loading package metadata...</ItemSubtitle>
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
                      <SpecLabel style={{ color: sevColor, fontWeight: 600 }}>🛡️ Security Advisory</SpecLabel>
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
                        Transitive vulnerabilities in dependencies ({depAudit.count} total)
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
                      View Full Security Report ↗
                    </button>
                  </ContentCard>
                );
              })()}

              <SpecsGrid>
                <SpecItem>
                  <SpecLabel>Installed</SpecLabel>
                  <SpecValue title={packageInfo?.version ?? 'Not installed'}>
                    {packageInfo?.installed ? `v${packageInfo.version}` : 'Not installed'}
                  </SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>Requested</SpecLabel>
                  <SpecValue title={packageInfo?.requestedVersion ?? item.version ?? 'latest'}>
                    {packageInfo?.requestedVersion ?? item.version ?? 'latest'}
                  </SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>Dependencies</SpecLabel>
                  <SpecValue>{packageInfo?.dependenciesCount ?? 0} direct</SpecValue>
                </SpecItem>
                <SpecItem>
                  <SpecLabel>Size on Disk</SpecLabel>
                  <SpecValue>{packageInfo?.sizeFormatted ?? 'N/A'}</SpecValue>
                </SpecItem>
              </SpecsGrid>

              {packageInfo?.dependencies && packageInfo.dependencies.length > 0 && (
                <ContentCard>
                  <SpecLabel>Direct Dependencies ({packageInfo.dependencies.length})</SpecLabel>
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
                      <span>🕸️ Architecture Mesh — Imported By</span>
                      <Badge bg='rgba(251, 191, 36, 0.2)' color='#fbbf24'>
                        {nodeDeps.dependents.length} files
                      </Badge>
                    </MeshSubTitle>
                    <MeshChipsGrid>
                      {nodeDeps.dependents.map((dep) => (
                        <MeshChip
                          key={dep}
                          type='button'
                          $variant='inbound'
                          onClick={() => handleNavigateToNode(dep)}
                          title={`Focus ${dep} in 3D`}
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
                <SpecLabel>Install Command</SpecLabel>
                <CodeBlock>
                  <CodeText>{`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`}</CodeText>
                  <CopyButton
                    onClick={() => copyToClipboard(`yarn add ${item.kind === 'devDep' ? '-D ' : ''}${item.name}`)}
                  >
                    {copySuccess ? 'Copied! ✨' : 'Copy'}
                  </CopyButton>
                </CodeBlock>
              </ContentCard>

              <LinksRow>
                <LinkButton
                  href={packageInfo?.npmUrl ?? `https://www.npmjs.com/package/${item.name}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  npm package ↗
                </LinkButton>
                {packageInfo?.repository && (
                  <LinkButton href={packageInfo.repository} target='_blank' rel='noreferrer'>
                    Repository ↗
                  </LinkButton>
                )}
                {packageInfo?.homepage && (
                  <LinkButton href={packageInfo.homepage} target='_blank' rel='noreferrer'>
                    Homepage ↗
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
              npm script
            </Badge>
            <Badge bg='rgba(255, 255, 255, 0.08)'>$ yarn run {item.name}</Badge>
          </BadgeRow>

          {item.command && (
            <ContentCard>
              <SpecLabel>Executable Command</SpecLabel>
              <CodeBlock>
                <CodeText>{item.command}</CodeText>
                <CopyButton onClick={() => copyToClipboard(item.command ?? '')}>
                  {copySuccess ? 'Copied! ✨' : 'Copy'}
                </CopyButton>
              </CodeBlock>
            </ContentCard>
          )}

          <PlayButton
            running={scriptRunning}
            onClick={() => handleRunScript(item.name)}
            aria-label='Execute script'
            data-testid='run-script-button'
          >
            {scriptRunning ? (
              <>
                <SpinnerIcon /> Running yarn run {item.name}...
              </>
            ) : scriptResult ? (
              <>↻ Run Again</>
            ) : (
              <>▶ Run Script</>
            )}
          </PlayButton>

          <TerminalContainer>
            <TerminalHeader>
              <TerminalDots>
                <TerminalDot color='#ff5f56' />
                <TerminalDot color='#ffbd2e' />
                <TerminalDot color='#27c93f' />
              </TerminalDots>
              <TerminalTitle>Terminal — yarn run {item.name}</TerminalTitle>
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
                    Copy Output
                  </CopyButton>
                )}
              </TerminalActions>
            </TerminalHeader>

            <TerminalBody ref={terminalRef} data-testid='terminal-output'>
              {scriptRunning ? (
                `$ yarn run ${item.name}\nExecuting process in project directory...\n`
              ) : scriptResult ? (
                <>
                  {`$ yarn run ${item.name}\n`}
                  {scriptResult.stdout ? scriptResult.stdout : ''}
                  {scriptResult.stderr ? `\n[stderr]\n${scriptResult.stderr}` : ''}
                  {`\n----------------------------------------\n${
                    scriptResult.ok
                      ? `✔ Process exited with code 0 in ${scriptResult.durationMs ?? 0}ms`
                      : `✖ Process failed with code ${scriptResult.exitCode ?? 1} in ${scriptResult.durationMs ?? 0}ms`
                  }`}
                </>
              ) : (
                `$ yarn run ${item.name}\nReady. Click "Run Script" to execute this script in your project root.`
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
              ← View all scripts
            </BackButton>
          )}
        </>
      )}

      {/* =========================================================================
          MODE 3: SCRIPTS GROUP LIST
          ========================================================================= */}
      {item.type === 'scripts-group' && (
        <>
          <ItemSubtitle>{Object.keys(item.scripts).length} scripts defined in package.json</ItemSubtitle>

          <SearchInput
            type='text'
            placeholder='Filter scripts by name or command...'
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
                <ScriptRow key={name} onClick={() => onSelectScript?.(name, cmd)} title={`Inspect and run "${name}"`}>
                  <ScriptInfo>
                    <ScriptName>{name}</ScriptName>
                    <ScriptCommand>{cmd}</ScriptCommand>
                  </ScriptInfo>
                  <SmallPlayButton
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectScript?.(name, cmd);
                    }}
                    title='Run this script'
                  >
                    ▶ Run
                  </SmallPlayButton>
                </ScriptRow>
              ))}
          </div>
        </>
      )}

      {/* =========================================================================
          MODE 4: FILE VIEWER
          ========================================================================= */}
      {item.type === 'file' && (
        <>
          <BadgeRow>
            <Badge bg='rgba(52, 211, 153, 0.15)' color='#34d399'>
              File
            </Badge>
          </BadgeRow>

          {(nodeDeps.imports.length > 0 || nodeDeps.dependents.length > 0) && (
            <ContentCard style={{ borderColor: 'rgba(56, 189, 248, 0.25)' }}>
              {nodeDeps.imports.length > 0 && (
                <MeshSection>
                  <MeshSubTitle>
                    <span>🕸️ Imports ({nodeDeps.imports.length})</span>
                    <Badge bg='rgba(56, 189, 248, 0.15)' color='#38bdf8'>
                      Outbound
                    </Badge>
                  </MeshSubTitle>
                  <MeshChipsGrid>
                    {nodeDeps.imports.map((imp) => (
                      <MeshChip
                        key={imp}
                        type='button'
                        $variant='outbound'
                        onClick={() => handleNavigateToNode(imp)}
                        title={`Focus ${imp} in 3D`}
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
                    <span>🕸️ Imported By ({nodeDeps.dependents.length})</span>
                    <Badge bg='rgba(251, 191, 36, 0.15)' color='#fbbf24'>
                      Inbound
                    </Badge>
                  </MeshSubTitle>
                  <MeshChipsGrid>
                    {nodeDeps.dependents.map((dep) => (
                      <MeshChip
                        key={dep}
                        type='button'
                        $variant='inbound'
                        onClick={() => handleNavigateToNode(dep)}
                        title={`Focus ${dep} in 3D`}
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

          {fileLoading ? (
            <ContentCard>
              <ItemSubtitle>Loading file content...</ItemSubtitle>
            </ContentCard>
          ) : (
            <FileCodeContainer>
              <FileCodeHeader>
                <span>
                  {item.path.split('/').pop()} • {fileContent.split('\n').length} lines
                </span>
                <CopyButton
                  type='button'
                  onClick={() => {
                    navigator.clipboard.writeText(fileContent);
                    setCopySuccess(true);
                    setTimeout(() => setCopySuccess(false), 2000);
                  }}
                  title='Copy file content to clipboard'
                >
                  {copySuccess ? 'Copied!' : 'Copy'}
                </CopyButton>
              </FileCodeHeader>
              <FileCodeBody>{fileContent}</FileCodeBody>
            </FileCodeContainer>
          )}
        </>
      )}

      <BackButton type='button' onClick={onClose} aria-label='Back to project'>
        ← Back to project
      </BackButton>
    </SidebarWrapper>
  );
}
