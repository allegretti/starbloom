import { useRef } from 'react';
import dynamic from 'next/dynamic';
import { AppProps } from 'next/app';
import Header from '@/config';
import Layout from '@/components/dom/Layout';
import '@/styles/index.css';

const Scene = dynamic(() => import('@/components/canvas/Scene'), { ssr: true });

interface PageProps {
  title: string;
}

export default function App({ Component, pageProps }: AppProps<PageProps>) {
  const ref = useRef();
  // @ts-ignore - Next.js AppProps Component type issue
  const Comp = Component as React.ComponentType<PageProps> & {
    canvas?: (props: PageProps) => React.ReactElement;
  };
  return (
    <>
      <Header title={pageProps.title} />
      {/* @ts-ignore */}
      <Layout ref={ref}>
        {/* @ts-ignore */}
        <Comp {...pageProps} />
        {/* The canvas can either be in front of the dom or behind. If it is in front it can overlay contents.
         * Setting the event source to a shared parent allows both the dom and the canvas to receive events.
         * Since the event source is now shared, the canvas would block events, we prevent that with pointerEvents: none. */}
        {Comp.canvas && (
          <>
            {/* @ts-ignore */}
            <Scene className='pointer-events-none' eventSource={ref} eventPrefix='client'>
              {Comp.canvas(pageProps)}
            </Scene>
          </>
        )}
      </Layout>
    </>
  );
}