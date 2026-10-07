import dynamic from 'next/dynamic';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';

/**
 * Blob page component - renders DOM instructions and provides interactive Blob canvas.
 * 
 * @component
 * @param {PageProps} props - Page props from getStaticProps
 * @returns {JSX.Element} Instructions with blob page description
 */
const Blob = dynamic(() => import('@/components/canvas/Blob'), { ssr: false, loading: () => null });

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
 * Blob page - DOM content only.
 * The 3D content is provided via Page.canvas static property.
 * 
 * @param {PageProps} props - Page props
 * @returns {JSX.Element} Instructions component with blob page info
 */
export default function Page({ title }: PageProps) {
  return (
    <Instructions>
      This is the <span className='text-green-200'>/blob</span> route. Click on the blob to navigate back. The canvas
      was not unmounted between route changes, only its contents. If you want scene contents to persist, put them into{' '}
      <span className='text-green-200'>@/components/canvas/Scene</span>.
    </Instructions>
  );
}

/**
 * Canvas content for blob page - renders interactive Blob sphere.
 * This static property is called by _app.tsx to render 3D content inside the persistent Scene.
 * Clicking the blob navigates back to home route.
 */
// @ts-ignore - dynamic import static property type issue
Page.canvas = (props: PageProps) => <Blob route='/' positionY={-0.75} />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Blob' } };
};