import { useEffect, useState } from 'react';
import { useTranslation } from '@/i18n/I18nContext';

export interface SidebarFile {
  /** Path of the file within the repository (e.g. `src/pages/index.tsx`). */
  path: string;
  /** Git ref the file should be read at (branch, tag or SHA). */
  ref: string;
}

interface FileSidebarProps {
  file: SidebarFile;
  onClose: () => void;
}

/**
 * Slide-in panel that shows the raw contents of a file at a given git ref.
 *
 * Content is fetched from `GET /api/git/show`, which responds with JSON
 * `{ content }` (not raw text), so the response is parsed accordingly.
 */
export default function FileSidebar({ file, onClose }: FileSidebarProps) {
  const { t } = useTranslation();
  const [content, setContent] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);

    fetch(`/api/git/show?path=${encodeURIComponent(file.path)}&ref=${encodeURIComponent(file.ref)}`)
      .then((res) => res.json())
      .then((result: { content?: string; error?: string }) => {
        if (cancelled) return;
        setContent(result.content ?? t('file.noContent', { error: result.error ?? t('common.unknownError') }));
        setLoaded(true);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setContent(t('file.error', { message: err.message }));
        setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [file.path, file.ref, t]);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        right: 0,
        top: '50px',
        bottom: '38px',
        width: '380px',
        maxWidth: 'calc(100vw - 20px)',
        background: 'rgba(10, 14, 26, 0.94)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        color: '#e2e8f0',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        padding: '1.25rem',
        borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.6)',
        overflowY: 'auto',
        overflowX: 'hidden',
        zIndex: 90,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '0.85rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              alignSelf: 'flex-start',
              padding: '2px 8px',
              borderRadius: '9999px',
              background: 'rgba(52, 211, 153, 0.15)',
              color: '#34d399',
              border: '1px solid rgba(52, 211, 153, 0.3)',
              fontSize: '0.7rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            {t('file.badge')}
          </span>
          <h1
            style={{
              color: '#f8fafc',
              margin: '0',
              fontSize: '1.15rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              wordBreak: 'break-all',
            }}
          >
            {t('file.title', { path: file.path })}
          </h1>
        </div>
        <button
          onClick={onClose}
          aria-label={t('file.close')}
          style={{
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#94a3b8',
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.15rem',
            lineHeight: 1,
            cursor: 'pointer',
            transition: 'all 0.18s ease',
            flexShrink: 0,
          }}
        >
          ×
        </button>
      </div>

      <p
        style={{
          color: '#94a3b8',
          margin: 0,
          fontSize: '0.78rem',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        }}
      >
        {t('file.ref', { ref: file.ref })}
        {file.ref !== 'HEAD' && <span style={{ color: '#64748b', fontSize: '0.78rem' }}> {t('file.notHead')}</span>}
      </p>

      {loaded ? (
        <div
          style={{
            background: '#080c14',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '8px',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.85)',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.72rem',
              color: '#94a3b8',
            }}
          >
            <span>{file.path.split('/').pop()}</span>
            <span>{t('common.lineCount', { count: content.split('\n').length })}</span>
          </div>
          <div
            style={{
              height: '50vh',
              overflow: 'auto',
              padding: '12px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '0.78rem',
              lineHeight: 1.55,
              color: '#cbd5e1',
            }}
          >
            <pre style={{ margin: '0', color: '#cbd5e1', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
              {content}
            </pre>
          </div>
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: '8px',
            padding: '1.25rem',
            textAlign: 'center',
            color: '#94a3b8',
            fontSize: '0.82rem',
          }}
        >
          {t('file.loading')}
        </div>
      )}

      <div style={{ marginTop: '0.5rem' }}>
        <button
          type='button'
          onClick={onClose}
          aria-label={t('file.back')}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#60a5fa',
            textDecoration: 'none',
            fontSize: '0.82rem',
            fontWeight: 500,
            cursor: 'pointer',
            fontFamily: 'inherit',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            transition: 'color 0.15s ease',
          }}
        >
          {t('file.back')}
        </button>
      </div>
    </div>
  );
}
