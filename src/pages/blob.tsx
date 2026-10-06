import dynamic from 'next/dynamic';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';

// Use dynamic import with noSSR to avoid SSR issues
const Blob = dynamic(() => import('@/components/canvas/Blob'), { ssr: false, loading: () => null });

interface PageProps {
  title: string;
}

export default function Page({ title }: PageProps) {
  return (
    <Instructions>
      This is the <span className='text-green-200'>/blob</span> route. Click on the blob to navigate back. The canvas
      was not unmounted between route changes, only its contents. If you want scene contents to persist, put them into{' '}
      <span className='text-green-200'>@/components/canvas/Scene</span>.
    </Instructions>
  );
}

// @ts-ignore
Page.canvas = (props: PageProps) => <Blob route='/' positionY={-0.75} />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Blob' } };
};