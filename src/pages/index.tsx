import dynamic from 'next/dynamic';
import Instructions from '@/components/dom/Instructions';
import { GetStaticProps } from 'next';

// Dynamic import is used to prevent a payload when the website starts, that includes threejs, r3f etc..
// WARNING ! errors might get obfuscated by using dynamic import.
// If something goes wrong go back to a static import to show the error.
// https://github.com/pmndrs/react-three-next/issues/49
const Tree = dynamic(() => import('@/components/canvas/Tree'), { ssr: false });

interface PageProps {
  title: string;
}

// Dom components go here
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

// Canvas components go here
// It will receive same props as the Page component (from getStaticProps, etc.)
// @ts-ignore - dynamic import type issue
Page.canvas = (props: PageProps) => <Tree scale={0.5} route="/blob" positionY={-4} />;

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Garden' } };
};