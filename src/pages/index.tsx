import { useRouter } from 'next/router';
import { useEffect, useMemo, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import FileSidebar, { SidebarFile } from '@/components/dom/FileSidebar';
import { GetStaticProps } from 'next';
import { TechConfig } from '@/config/techIcons';
import Tree, { TreeDiff } from '@/components/canvas/Tree';
import { diffScans } from '@/lib/gitDiff';

interface PageProps {
  title: string;
}

interface DiffResultDetail {
  baseRef: string;
  added: number;
  removed: number;
  modified: number;
}

/**
 * Canvas-side tree for the home route.
 *
 * Lives inside the persistent R3F <Scene>, so it can only render 3D content.
 * It fetches the scan data, keeps the current git ref in sync with the URL and
 * the `grove:branchchange` event, owns the optional diff base scan, and forwards
 * node clicks to the DOM layer:
 * - file/config atoms → `grove:fileopen` (handled by <FileSidebar> in the DOM)
 * - package.json atom → navigation back to `/`
 */
function HomeTree() {
  const router = useRouter();
  const [ref, setRef] = useState<string>('WORKTREE');
  const [data, setData] = useState<Record<string, TechConfig> | null>(null);
  const [diffBase, setDiffBase] = useState<string | null>(null);
  const [diffBaseData, setDiffBaseData] = useState<Record<string, TechConfig> | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const urlRef = router.query['ref'] as string | undefined;
    setRef(urlRef || 'WORKTREE');
  }, [router.query]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    fetch('/api/git/scan?ref=' + encodeURIComponent(ref), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('scan ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) setData(result.scan);
      })
      .catch((err) => {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        console.error('Failed to fetch scan for history:', err);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ref, revision]);

  // A finished fetch moves the remote-tracking refs, so a scan of e.g.
  // `origin/main` (or a diff against it) is out of date.
  useEffect(() => {
    const handler = () => setRevision((value) => value + 1);
    window.addEventListener('grove:gitrefresh', handler);
    return () => window.removeEventListener('grove:gitrefresh', handler);
  }, []);

  // The branch is the source of truth for the diff: switching it invalidates
  // any comparison against the previous branch.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ ref?: string }>).detail;
      if (detail?.ref) setRef(detail.ref);
      setDiffBase(null);
      setDiffBaseData(null);
    };
    window.addEventListener('grove:branchchange', handler);
    return () => window.removeEventListener('grove:branchchange', handler);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ base?: string | null }>).detail;
      setDiffBase(detail?.base ?? null);
      setDiffBaseData(null);
    };
    window.addEventListener('grove:diffbasechange', handler);
    return () => window.removeEventListener('grove:diffbasechange', handler);
  }, []);

  // Fetch the base scan only once per selected ref.
  useEffect(() => {
    if (!diffBase) return;
    let cancelled = false;
    const controller = new AbortController();
    fetch('/api/git/scan?ref=' + encodeURIComponent(diffBase), { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('diff scan ' + res.status);
        return res.json();
      })
      .then((result) => {
        if (!cancelled) setDiffBaseData(result.scan);
      })
      .catch((err) => {
        if (cancelled || (err instanceof Error && err.name === 'AbortError')) return;
        // Keep the previous base scan: a failed refetch (a remote that went
        // away, a ref deleted upstream) must not tear down a working diff.
        // With no previous scan the diff stays null and the badge stays hidden.
        console.error('Failed to fetch diff scan:', err);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [diffBase, revision]);

  const diff = useMemo<TreeDiff | null>(
    () => (diffBase && diffBaseData ? { baseRef: diffBase, base: diffBaseData } : null),
    [diffBase, diffBaseData],
  );

  // Publish the counts so the header legend does not have to scan again.
  useEffect(() => {
    if (!diff || !data) {
      window.dispatchEvent(new CustomEvent<DiffResultDetail | null>('grove:diffresult', { detail: null }));
      return;
    }
    const result = diffScans(diff.base, data, diff.baseRef);
    window.dispatchEvent(
      new CustomEvent<DiffResultDetail>('grove:diffresult', {
        detail: {
          baseRef: diff.baseRef,
          added: result.added.size,
          removed: result.removed.size,
          modified: result.modified.size,
        },
      }),
    );
  }, [diff, data]);

  const handleNodeClick = (id: string) => {
    const config = data?.[id];
    if (config?.kind === 'file' || config?.kind === 'config') {
      window.dispatchEvent(new CustomEvent<SidebarFile>('grove:fileopen', { detail: { path: id, ref } }));
    } else if (id === 'package.json') {
      router.push('/');
    }
  };

  if (!data) return null;

  return <Tree scale={0.5} positionY={-4} data={data} onNodeClick={handleNodeClick} diff={diff} />;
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
