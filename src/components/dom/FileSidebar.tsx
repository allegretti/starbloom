import { useEffect, useState } from 'react';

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
  const [content, setContent] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);

    fetch(`/api/git/show?path=${encodeURIComponent(file.path)}&ref=${encodeURIComponent(file.ref)}`)
      .then((res) => res.json())
      .then((result: { content?: string; error?: string }) => {
        if (cancelled) return;
        setContent(result.content ?? `// No content (${result.error ?? 'unknown error'})`);
        setLoaded(true);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setContent('Error: ' + err.message);
        setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [file.path, file.ref]);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        right: 0,
        top: '100px',
        bottom: '38px',
        width: '300px',
        background: '#0a0a0f',
        color: '#e0e0e0',
        fontFamily: 'sans-serif',
        padding: '20px',
        borderLeft: '1px solid #2a2a3a',
        overflow: 'auto',
        // Below the header (z-index 100) and below its 56px, so the branch,
        // diff and fetch controls stay clickable while a file is open.
        zIndex: 90,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ color: '#fff', margin: '0', fontSize: '18px' }}>File: {file.path}</h1>
        <button
          onClick={onClose}
          aria-label='Close file panel'
          style={{ color: '#888', background: 'transparent', border: 'none', fontSize: '18px', cursor: 'pointer' }}
        >
          ×
        </button>
      </div>
      <p style={{ color: '#888', marginBottom: '10px', fontSize: '12px' }}>
        Ref: {file.ref}
        {file.ref !== 'HEAD' && <span style={{ color: '#666', fontSize: '12px' }}> (not HEAD)</span>}
      </p>
      {loaded ? (
        <div
          style={{
            height: '50vh',
            overflow: 'auto',
            background: '#1a1a24',
            padding: '10px',
            borderRadius: '8px',
            fontFamily: 'monospace',
            fontSize: '13px',
            lineHeight: 1.5,
            color: '#c0c0c0',
          }}
        >
          <pre style={{ margin: '0', color: '#c0c0c0' }}>{content}</pre>
        </div>
      ) : (
        <div>Loading file content...</div>
      )}
      <div style={{ marginTop: '10px' }}>
        <button
          type='button'
          onClick={onClose}
          aria-label='Back to project'
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: '#60a5fa',
            textDecoration: 'none',
            fontSize: '13px',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          ← Back to project
        </button>
      </div>
    </div>
  );
}
