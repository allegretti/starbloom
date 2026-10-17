import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';
import { techIconMap, TechConfig } from '@/config/techIcons';
import Tree from '@/components/canvas/Tree';

interface PageProps {
  title: string;
}

function FileSidebar({ file, onClose }: { file: { path: string; ref: string }; onClose: () => void }) {
  const [content, setContent] = useState<string>('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`/api/git/show?path=${encodeURIComponent(file.path)}&ref=${encodeURIComponent(file.ref)}`)
      .then((res) => res.text())
      .then((text) => {
        setContent(text);
        setLoaded(true);
      })
      .catch((err) => {
        setContent('Error: ' + err.message);
        setLoaded(true);
      });
  }, [file.path, file.ref]);

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        width: '300px',
        background: '#0a0a0f',
        color: '#e0e0e0',
        fontFamily: 'sans-serif',
        padding: '20px',
        borderLeft: '1px solid #2a2a3a',
        overflow: 'auto',
        zIndex: 100,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '20px' }}>
        <h1 style={{ color: '#fff', margin: '0', fontSize: '18px' }}>File: {file.path}</h1>
        <button
          onClick={onClose}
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
        <a href={`/${file.ref || 'HEAD'}`} style={{ color: '#1976d2', textDecoration: 'none', fontSize: '13px' }}>
          ← Back to project
        </a>
      </div>
    </div>
  );
}

function HomeTree() {
  const router = useRouter();
  const [ref, setRef] = useState<string>('HEAD');
  const [data, setData] = useState<Record<string, TechConfig> | null>(null);
  const [sidebarFile, setSidebarFile] = useState<{ path: string; ref: string } | null>(null);

  useEffect(() => {
    const urlRef = router.query['ref'] as string | undefined;
    setRef(urlRef || 'HEAD');
  }, [router.query]);

  useEffect(() => {
    fetch('/api/git/scan?ref=' + encodeURIComponent(ref))
      .then((res) => {
        if (!res.ok) throw new Error('scan ' + res.status);
        res.json().then((result) => setData(result.scan));
      })
      .catch((err) => {
        console.error('Failed to fetch scan for history:', err);
      });
  }, [ref]);

  useEffect(() => {
    const handler = (event: any) => {
      if (event.detail && event.detail.ref) {
        setRef(event.detail.ref);
        if (sidebarFile) {
          const exists = data && data[sidebarFile.path];
          if (!exists) setSidebarFile(null);
        }
      }
    };
    window.addEventListener('grove:branchchange', handler);
    return () => window.removeEventListener('grove:branchchange', handler);
  }, [data, sidebarFile]);

  const handleNodeClick = (id: string) => {
    const config = data && data[id];
    if (config?.kind === 'file' || config?.kind === 'config') {
      setSidebarFile({ path: id, ref: ref });
    } else if (id === 'package.json') {
      router.push('/');
    }
  };

  if (!data) return null;

  return <Tree scale={0.5} positionY={-4} data={data} onNodeClick={handleNodeClick} />;
}

export default function Page({ title }: PageProps) {
  return (
    <div>
      <Instructions>
        Interactive 3D structural visualization of Node projects. Created by{' '}
        <a href='https://www.github.com/allegretti' target={'_blank'} rel='noreferrer'>
          Daniel Allegretti
        </a>
        . Original idea by Juan Bernabó.
      </Instructions>
      <mesh
        position={[-0.75, 0, 0]}
        onClick={() => console.log('blob clicked')}
        onPointerOver={() => console.log('hover')}
        onPointerOut={() => console.log('out')}
      >
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial color='#1fb2f5' />
      </mesh>
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Grove' } };
};

Page.canvas = (props: PageProps) => <HomeTree />;
