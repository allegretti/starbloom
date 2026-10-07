import dynamic from 'next/dynamic';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';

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
      , based on an original idea by by Juan Bernabó.
    </Instructions>
  );
}

/**
 * Canvas content for home page - renders the Tree atom visualization.
 * This static property is called by _app.tsx to render 3D content inside the persistent Scene.
 * Receives same props as the Page component (from getStaticProps).
 */
// @ts-ignore - dynamic import static property type issue
Page.canvas = (props: PageProps) => <Tree scale={0.5} route="/blob" positionY={-4} />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Garden' } };
};