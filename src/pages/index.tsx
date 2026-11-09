import { useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import InspectorSidebar from '@/components/dom/InspectorSidebar';
import type { InspectorItem } from '@/components/dom/InspectorSidebar';
import { SidebarFile } from '@/components/dom/FileSidebar';
import { GetStaticProps } from 'next';
import HomeTree from '@/components/canvas/HomeTree';
import HomeD3Tree from '@/components/d3/HomeD3Tree';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';
import { useInspectorPanel } from '@/hooks/useInspectorPanel';
import { TechConfig } from '@/config/techIcons';

interface PageProps {
  title: string;
}

/**
 * Home page DOM shell. Owns the inspection sidebar because it must live in
 * the DOM tree, not inside the R3F canvas (where HomeTree renders).
 */
export default function Page() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const {
    item: inspectorItem,
    exiting: inspectorExiting,
    open: openInspector,
    close: closeInspector,
  } = useInspectorPanel();
  const [scanData, setScanData] = useState<Record<string, TechConfig>>({});

  useGroveEvent<unknown>('grove:scandata', (raw) => {
    if (!raw) return;
    const data = ((raw as { scan?: unknown }).scan ? (raw as { scan: unknown }).scan : raw) as Record<
      string,
      TechConfig
    >;
    if (data && typeof data === 'object') setScanData(data);
  });

  useGroveEvent<InspectorItem>('grove:inspect', (detail) => {
    if (detail) openInspector(detail);
  });

  useGroveEvent<SidebarFile>('grove:fileopen', (detail) => {
    if (detail) openInspector({ type: 'file', path: detail.path, ref: detail.ref });
  });

  useGroveEvent('grove:branchchange', () => closeInspector());

  useGroveEvent<{ nodeId: string | null }>('grove:nodeselect', (detail) => {
    if (detail && detail.nodeId === null) {
      closeInspector();
    }
  });

  const handleClose = () => {
    closeInspector();
    emit('grove:selectnode', { nodeId: null });
    emit('grove:nodeselect', { nodeId: null });
  };

  return (
    <div>
      {settings.viewMode === '2d' && <HomeD3Tree />}
      <Instructions>
        {t('pages.home.introBefore')}{' '}
        <a href='https://www.github.com/allegretti' target='_blank' rel='noreferrer'>
          Daniel Allegretti
        </a>
        {t('pages.home.introAfter')} {t('pages.home.introInspired')}{' '}
        <a href='https://github.com/acaudwell/Gource' target='_blank' rel='noreferrer'>
          Gource
        </a>{' '}
        {t('pages.home.introAndCreator')}{' '}
        <a href='https://github.com/acaudwell' target='_blank' rel='noreferrer'>
          Andrew Caudwell
        </a>
        .
      </Instructions>
      {inspectorItem && (
        <InspectorSidebar
          item={inspectorItem}
          scanData={scanData}
          exiting={inspectorExiting}
          onClose={handleClose}
          onSelectScript={(name, command) => openInspector({ type: 'script', name, command })}
        />
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Grove' } };
};

Page.canvas = () => <HomeTree />;
