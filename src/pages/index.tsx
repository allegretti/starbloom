import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';
import { techIconMap, TechConfig } from '@/config/techIcons';

/**
 * Home page component - renders DOM instructions and provides 3D Tree canvas.
 *
 * @component
 * @param {PageProps} props - Page props from getStaticProps
 * @returns {JSX.Element} Instructions with project description
 */
const Tree = dynamic(() => import('@/components/canvas/Tree'), { ssr: false });

/**
 * Page props interface for static generation.
 *
 * @interface PageProps
 * @property {string} title - Page title for SEO/meta tags
 */
interface PageProps {
  title: string;
}

/**
 * Wrapper that injects project data and navigation into the generic Tree component.
 * Keeps Next.js router coupling in the page layer, not in the 3D tree.
 * Fetches live scan data from /api/scan; falls back to the static map on error.
 */
function HomeTree() {
  const router = useRouter();
  const [data, setData] = useState<Record<string, TechConfig> | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Dev-only: ?scan=<path> forwards to the API for testing other projects
    const scanQuery =
      typeof router.query['scan'] === 'string' ? `?path=${encodeURIComponent(router.query['scan'])}` : '';
    fetch(`/api/scan${scanQuery}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`scan ${res.status}`))))
      .then((json) => {
        if (!cancelled) setData(json as Record<string, TechConfig>);
      })
      .catch(() => {
        if (!cancelled) setData(techIconMap);
      });
    return () => {
      cancelled = true;
    };
  }, [router.query]);

  if (!data) return null;

  return (
    // @ts-ignore - dynamic import type mismatch with React types
    <Tree
      scale={0.5}
      positionY={-4}
      data={data}
      onNodeClick={(id) => router.push(id === 'package.json' ? '/' : '/blob')}
    />
  );
}

/**
 * Home page - DOM content only.
 * The 3D content is provided via Page.canvas static property.
 *
 * @param {PageProps} props - Page props
 * @returns {JSX.Element} Instructions component with project info
 */
export default function Page({ title }: PageProps) {
  return (
    <Instructions>
      Interactive 3D structural visualization of Node projects. Created by{' '}
      <a href='https://www.github.com/allegretti' target={'_blank'} rel='noreferrer'>
        Daniel Allegretti
      </a>
      , based on an original idea by Juan Bernabó.
    </Instructions>
  );
}

/**
 * Canvas content for home page - renders the Tree atom visualization.
 * This static property is called by _app.tsx to render 3D content inside the persistent Scene.
 * Receives same props as the Page component (from getStaticProps).
 */
// @ts-ignore - dynamic import static property type issue
Page.canvas = (props: PageProps) => <HomeTree />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Garden' } };
};
