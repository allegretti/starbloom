import { useEffect, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import InspectorSidebar, { InspectorItem } from '@/components/dom/InspectorSidebar';
import { SidebarFile } from '@/components/dom/FileSidebar';
import { useLiveScan } from '@/hooks/useLiveScan';
import { GetStaticProps } from 'next';
import HomeTree from '@/components/canvas/HomeTree';

interface PageProps {
  title: string;
}

/**
 * Home page DOM shell. Owns the inspection sidebar because it must live in
 * the DOM tree, not inside the R3F canvas (where HomeTree renders).
 */
export default function Page() {
  const [inspectorItem, setInspectorItem] = useState<InspectorItem | null>(null);

  useEffect(() => {
    const inspectHandler = (event: Event) => {
      const detail = (event as CustomEvent<InspectorItem>).detail;
      if (detail) setInspectorItem(detail);
    };
    const openHandler = (event: Event) => {
      const detail = (event as CustomEvent<SidebarFile>).detail;
      if (detail) setInspectorItem({ type: 'file', path: detail.path, ref: detail.ref });
    };
    const branchHandler = () => setInspectorItem(null);
    const nodeSelectHandler = (event: Event) => {
      const detail = (event as CustomEvent<{ nodeId: string | null }>).detail;
      if (detail && detail.nodeId === null) {
        setInspectorItem(null);
      }
    };

    window.addEventListener('grove:inspect', inspectHandler);
    window.addEventListener('grove:fileopen', openHandler);
    window.addEventListener('grove:branchchange', branchHandler);
    window.addEventListener('grove:nodeselect', nodeSelectHandler);
    return () => {
      window.removeEventListener('grove:inspect', inspectHandler);
      window.removeEventListener('grove:fileopen', openHandler);
      window.removeEventListener('grove:branchchange', branchHandler);
      window.removeEventListener('grove:nodeselect', nodeSelectHandler);
  const { lastScan } = useLiveScan(3042);  // eslint-disable-react-hooks/rules-of-hooks
    };
  }, []);

  const handleClose = () => {
    setInspectorItem(null);
    window.dispatchEvent(new CustomEvent('grove:nodeselect', { detail: { nodeId: null } }));
  };

  return (
    <div>
      <Instructions>
        Interactive 3D structural visualization of Node projects. Created by{' '}
        <a href='https://www.github.com/allegretti' target={'_blank'} rel='noreferrer'>
          Daniel Allegretti
        </a>
        . Original idea by Juan Bernabó.
      </Instructions>
      {inspectorItem && (
        <InspectorSidebar
          item={inspectorItem}
          onClose={handleClose}
          onSelectScript={(name, command) => setInspectorItem({ type: 'script', name, command })}
        />
      )}
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Grove' } };
};

Page.canvas = () => <HomeTree />;
