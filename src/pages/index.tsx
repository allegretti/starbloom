import { useEffect, useState } from 'react';
import Instructions from '@/components/dom/Instructions';
import FileSidebar, { SidebarFile } from '@/components/dom/FileSidebar';
import { GetStaticProps } from 'next';
import HomeTree from '@/components/canvas/HomeTree';

interface PageProps {
  title: string;
}

/**
 * Home page DOM shell. Owns the file-inspection sidebar because it must live in
 * the DOM tree, not inside the R3F canvas (where HomeTree renders).
 */
export default function Page() {
  const [sidebarFile, setSidebarFile] = useState<SidebarFile | null>(null);

  useEffect(() => {
    const openHandler = (event: Event) => {
      const detail = (event as CustomEvent<SidebarFile>).detail;
      if (detail) setSidebarFile(detail);
    };
    const branchHandler = () => setSidebarFile(null);

    window.addEventListener('grove:fileopen', openHandler);
    window.addEventListener('grove:branchchange', branchHandler);
    return () => {
      window.removeEventListener('grove:fileopen', openHandler);
      window.removeEventListener('grove:branchchange', branchHandler);
    };
  }, []);

  return (
    <div>
      <Instructions>
        Interactive 3D structural visualization of Node projects. Created by{' '}
        <a href='https://www.github.com/allegretti' target={'_blank'} rel='noreferrer'>
          Daniel Allegretti
        </a>
        . Original idea by Juan Bernabó.
      </Instructions>
      {sidebarFile && <FileSidebar file={sidebarFile} onClose={() => setSidebarFile(null)} />}
    </div>
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Node Grove' } };
};

Page.canvas = () => <HomeTree />;
