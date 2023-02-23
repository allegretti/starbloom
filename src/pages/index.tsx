import dynamic from 'next/dynamic';
import Instructions from '@/components/dom/Instructions';

// Dynamic import is used to prevent a payload when the website starts, that includes threejs, r3f etc..
// WARNING ! errors might get obfuscated by using dynamic import.
// If something goes wrong go back to a static import to show the error.
// https://github.com/pmndrs/react-three-next/issues/49
const Logo = dynamic(() => import('@/components/canvas/Logo'), { ssr: false });

// Dom components go here
export default function Page(props) {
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
// @ts-ignore
Page.canvas = (props) => <Logo scale={0.5} route='/blob' position-y={-4} />;

export async function getStaticProps() {
  return { props: { title: 'Node Garden' } };
}
