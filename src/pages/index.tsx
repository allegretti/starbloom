import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import FileSidebar, { SidebarFile } from '@/components/dom/FileSidebar';
import { GetStaticProps } from 'next';
import { TechConfig } from '@/config/techIcons';
import Tree from '@/components/canvas/Tree';

interface PageProps {
  title: string;
}

/**
 * Canvas-side tree for the home route.
 *
 * Lives inside the persistent R3F <Scene>, so it can only render 3D content.
 * It fetches the scan data, keeps the current git ref in sync with the URL and
 * the `grove:branchchange` event, and forwards node clicks to the DOM layer:
 * - file/config atoms → `grove:fileopen` (handled by <FileSidebar> in the DOM)
 * - package.json atom → navigation back to `/`
 */
function HomeTree() {
  const router = useRouter();
  const [ref, setRef] = useState<string>('HEAD');
  const [data, setData] = useState<Record<string, TechConfig> | null>(null);

  useEffect(() => {
    const urlRef = router.query['ref'] as string | undefined;
    setRef(urlRef || 'HEAD');
  }, [router.query]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/git/scan?ref=' + encodeURIComponent(ref))
      .then((res) => {
        if (!res.ok) throw new Error('scan ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) setData(result.scan);
      })
      .catch((err) => {
        if (!cancelled) console.error('Failed to fetch scan for history:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [ref]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setRef(detail.ref);
    };
    window.addEventListener('grove:branchchange', handler);
    return () => window.removeEventListener('grove:branchchange', handler);
  }, []);

  const handleNodeClick = (id: string) => {
    const config = data?.[id];
    if (config?.kind === 'file' || config?.kind === 'config') {
      window.dispatchEvent(new CustomEvent<SidebarFile>('grove:fileopen', { detail: { path: id, ref } }));
    } else if (id === 'package.json') {
      router.push('/');
    }
  };

  if (!data) return null;

  return <Tree scale={0.5} positionY={-4} data={data} onNodeClick={handleNodeClick} />;
}

/**
 * Home page DOM shell. Owns the file-inspection sidebar because it must live in
 * the DOM tree, not inside the R3F canvas (where HomeTree renders).
 */
export default function Page() {
  const [sidebarFile, setSidebarFile] = useState<SidebarFile | null>(null);

  useEffect(() => {
    const openHandler = (event: Event) => {
      const detail = (event as CustomEvent<SidebarFile>).detail;
      if (detail) setSidebarFile(detail);
    };
    const branchHandler = () => setSidebarFile(null);

    window.addEventListener('grove:fileopen', openHandler);
    window.addEventListener('grove:branchchange', branchHandler);
    return () => {
      window.removeEventListener('grove:fileopen', openHandler);
      window.removeEventListener('grove:branchchange', branchHandler);
    };
  }, []);

  return (
    <div>
      <Instructions>
        Interactive 3D structural visualization of Node projects. Created by{' '}
        <a href='https://www.github.com/allegretti' target={'_blank'} rel='noreferrer'>
          Daniel Allegretti
        </a>
        . Original idea by Juan Bernabó.
      </Instructions>
      {sidebarFile && <FileSidebar file={sidebarFile} onClose={() => setSidebarFile(null)} />}
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Grove' } };
};

Page.canvas = () => <HomeTree />;
