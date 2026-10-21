import React from 'react';
import { GetStaticProps } from 'next';
import { ComingSoonCard } from '@/components/dom/ComingSoonCard';
import { SettingsIcon } from '@/components/dom/NavIcons';

interface PageProps {
  title: string;
}

export default function SettingsPage() {
  return (
    <ComingSoonCard
      badgeLabel='Coming Soon'
      badgeColor='#38bdf8'
      BadgeIcon={SettingsIcon}
      title='Settings & Preferences'
      description='Configure physical simulation constants, custom technology icons, rendering themes, and Git sync behavior.'
      features={[
        {
          title: 'Physics & Layout Engine',
          desc: 'Tune repulsion coefficients, spring tension, and sprout velocity bursts.',
        },
        {
          title: 'Custom Tech Icons',
          desc: 'Map custom npm dependencies, scripts, and file patterns to specialized 3D atom models.',
        },
        {
          title: 'Rendering & Performance',
          desc: 'Adjust device pixel ratio (DPR), toggle post-processing effects, and manage auto-freeze thresholds.',
        },
      ]}
    />
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Settings — Node Grove' } };
};

// Keeps the persistent 3D canvas mounted with ambient cosmos
SettingsPage.canvas = () => null;
