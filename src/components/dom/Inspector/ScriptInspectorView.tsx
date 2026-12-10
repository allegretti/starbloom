import React, { type MutableRefObject } from 'react';
import type { TechConfig } from '@/config/techIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { cn } from '@/lib/cn';
import { emit } from '@/lib/starbloomEvents';
import { Badge, type InspectorItem } from './InspectorShared';
import type { ScriptRunResult } from './useInspectorData';

export function ScriptInspectorView({
  item,
  scanData,
  copySuccess,
  scriptRunning,
  scriptResult,
  terminalRef,
  onRunScript,
  onCopyToClipboard,
  onSelectScript,
}: {
  item: Extract<InspectorItem, { type: 'script' }>;
  scanData: Record<string, TechConfig>;
  copySuccess: boolean;
  scriptRunning: boolean;
  scriptResult: ScriptRunResult | null;
  terminalRef: MutableRefObject<HTMLPreElement | null>;
  onRunScript: (scriptName: string) => void;
  onCopyToClipboard: (text: string) => void;
  onSelectScript?: (name: string, command?: string) => void;
}) {
  const { t } = useTranslation();

  return (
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
              onClick={() => onCopyToClipboard(item.command ?? '')}
              className='shrink-0 cursor-pointer rounded border border-white/10 bg-white/[0.06] px-2 py-[3px] text-[0.72rem] text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-white'>
              {copySuccess ? t('common.copied') : t('common.copy')}
            </button>
          </div>
        </div>
      )}

      <button
        type='button'
        onClick={() => onRunScript(item.name)}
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
                onClick={() => onCopyToClipboard(`${scriptResult.stdout ?? ''}\n${scriptResult.stderr ?? ''}`.trim())}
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
            emit('starbloom:inspect', { type: 'scripts-group', scripts });
          }}
          className='mt-1 inline-flex cursor-pointer items-center gap-1.5 border-none bg-transparent p-0 text-[0.8rem] text-blue-400 hover:text-blue-300 hover:underline'>
          {t('inspector.viewAllScripts')}
        </button>
      )}
    </>
  );
}

export function ScriptsGroupInspectorView({
  item,
  searchFilter,
  setSearchFilter,
  onSelectScript,
}: {
  item: Extract<InspectorItem, { type: 'scripts-group' }>;
  searchFilter: string;
  setSearchFilter: (next: string) => void;
  onSelectScript?: (name: string, command?: string) => void;
}) {
  const { t } = useTranslation();

  return (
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
  );
}
