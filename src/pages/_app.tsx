import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { AppProps } from 'next/app';
import { useRouter } from 'next/router';
import Header from '@/config';
import Layout from '@/components/dom/Layout';
import { AppHeader } from '@/components/dom/AppHeader';
import { StatusBar } from '@/components/dom/StatusBar';
import { SpotlightSearch } from '@/components/dom/SpotlightSearch';
import { KeyboardShortcutsModal } from '@/components/dom/KeyboardShortcutsModal';
import { Minimap } from '@/components/dom/Minimap';
import { Navigator } from '@/components/dom/Navigator';
import { ViewportControls } from '@/components/dom/ViewportControls';
import { InteractionProvider } from '@/context/InteractionContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { DiagnosticsProvider } from '@/context/DiagnosticsContext';
import { AppLoader } from '@/components/dom/AppLoader';
import { I18nProvider } from '@/i18n/I18nContext';
import { recordNavigation } from '@/lib/navigationHistory';
import '@/styles/index.css';

import { useSettings } from '@/context/SettingsContext';

const Scene = dynamic(() => import('@/components/canvas/Scene'), { ssr: true });

function AppShell({
  Comp,
  pageProps,
  layoutRef,
}: {
  Comp: React.ComponentType<PageProps> & { canvas?: (props: PageProps) => React.ReactElement };
  pageProps: PageProps;
  layoutRef: React.MutableRefObject<HTMLDivElement | undefined>;
}) {
  const { settings } = useSettings();
  const router = useRouter();
  const routeSupports2D =
    router.pathname === '/' || router.pathname === '/settings' || router.pathname === '/diagnostics';
  const is2D = settings.viewMode === '2d' && routeSupports2D;

  return (
    // @ts-ignore
    <Layout ref={layoutRef}>
      {/* @ts-ignore */}
      <Comp {...pageProps} />
      {/* Zero WebGL in 2D mode: Scene is strictly unmounted when in 2D, saving 100% GPU */}
      {Comp.canvas && !is2D && (
        // @ts-ignore
        <Scene
          className='pointer-events-none'
          eventSource={layoutRef}
          eventPrefix='client'
          controlsLocked={router?.pathname === '/video'}
          videoStageMode={router?.pathname === '/video'}>
          {Comp.canvas(pageProps)}
        </Scene>
      )}
    </Layout>
  );
}

/**
 * Route-aware spatial overlays.
 *
 * The radar Minimap is a 3D aid and stays on the timeline; the Project and
 * Settings pages use the 2D {@link Navigator} when their D3 tree is mounted.
 * Project 3D has no radar anymore, as the tree has no spatial radar metaphor.
 */
function AppOverlays() {
  const { settings } = useSettings();
  const router = useRouter();

  const supports2D =
    router?.pathname === '/' || router?.pathname === '/settings' || router?.pathname === '/diagnostics';
  if (settings.viewMode === '2d' && supports2D) return <Navigator />;
  return (
    <>
      {router?.pathname !== '/video' && <ViewportControls />}
      {router?.pathname === '/timeline' && <Minimap />}
    </>
  );
}

/**
 * Page props interface for static generation.
 *
 * @interface PageProps
 * @property {string} title - Label shown in the browser tab (this app is never crawled)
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
  const router = useRouter();

  useEffect(() => {
    if (router?.asPath) {
      recordNavigation(router.asPath);
    }
  }, [router?.asPath]);

  useEffect(() => {
    const events = router?.events;
    if (!events) return;
    const handleRouteChange = (url: string) => {
      recordNavigation(url);
    };

    events.on('routeChangeStart', handleRouteChange);
    return () => {
      events.off('routeChangeStart', handleRouteChange);
    };
  }, [router]);

  // @ts-ignore - Next.js AppProps Component type issue
  const Comp = Component as React.ComponentType<PageProps> & {
    canvas?: (props: PageProps) => React.ReactElement;
  };
  return (
    <I18nProvider>
      <Header title={pageProps.title} />
      <SettingsProvider>
        <InteractionProvider>
          <DiagnosticsProvider>
            <AppShell Comp={Comp} pageProps={pageProps} layoutRef={ref} />
            <AppHeader />
            <StatusBar />
            <AppOverlays />
            <SpotlightSearch />
            <KeyboardShortcutsModal />
            <AppLoader />
          </DiagnosticsProvider>
        </InteractionProvider>
      </SettingsProvider>
    </I18nProvider>
  );
}
