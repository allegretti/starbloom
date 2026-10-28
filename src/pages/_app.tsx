import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { AppProps } from 'next/app';
import Header from '@/config';
import Layout from '@/components/dom/Layout';
import { AppHeader } from '@/components/dom/AppHeader';
import { GitToolbar } from '@/components/dom/GitToolbar';
import { StatusBar } from '@/components/dom/StatusBar';
import { SpotlightSearch } from '@/components/dom/SpotlightSearch';
import { Minimap } from '@/components/dom/Minimap';
import { TimeMachineDock } from '@/components/dom/TimeMachine';
import { InteractionProvider } from '@/context/InteractionContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { I18nProvider } from '@/i18n/I18nContext';
import '@/styles/index.css';

const Scene = dynamic(() => import('@/components/canvas/Scene'), { ssr: true });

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
 * Custom App component - integrates DOM layout with persistent 3D Canvas.
 *
 * KEY PATTERN: Each page exports a `.canvas` static property returning 3D content.
 * This component renders both:
 * 1. DOM content: `<Component {...pageProps} />` (standard Next.js page)
 * 2. 3D content: `<Scene>{Component.canvas(pageProps)}</Scene>` (persistent canvas)
 *
 * Event handling:
 * - Layout ref is shared as eventSource with Scene
 * - Canvas has pointer-events-none to allow DOM events through
 * - eventPrefix='client' normalizes event coordinates
 *
 * @component
 * @param {AppProps<PageProps>} props - Next.js App props with typed pageProps
 * @returns {JSX.Element} App wrapper with Header, Layout, and conditional Scene
 *
 * @example
 * ```tsx
 * // Page defines:
 * Page.canvas = (props) => <Tree {...props} />
 *
 * // _app renders:
 * <Comp {...pageProps} />                    // DOM
 * <Scene>{Comp.canvas(pageProps)}</Scene>    // 3D
 * ```
 */
export default function App({ Component, pageProps }: AppProps<PageProps>) {
  const ref = useRef();

  // Unregister any previously installed service workers (PWA disabled)
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => registration.unregister());
      });
    }
  }, []);

  // @ts-ignore - Next.js AppProps Component type issue
  const Comp = Component as React.ComponentType<PageProps> & {
    canvas?: (props: PageProps) => React.ReactElement;
  };
  return (
    <I18nProvider>
      <Header title={pageProps.title} />
      <SettingsProvider>
        <InteractionProvider>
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
          <AppHeader />
          <GitToolbar />
          <StatusBar />
          <Minimap />
          <TimeMachineDock />
          <SpotlightSearch />
        </InteractionProvider>
      </SettingsProvider>
    </I18nProvider>
  );
}
