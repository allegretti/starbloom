import React from 'react';
import { GetStaticProps } from 'next';
import { ComingSoonCard } from '@/components/dom/ComingSoonCard';
import { TimelineIcon } from '@/components/dom/NavIcons';

interface PageProps {
  title: string;
}

export default function TimelinePage() {
  return (
    <ComingSoonCard
      badgeLabel='Coming Soon'
      badgeColor='#a78bfa'
      BadgeIcon={TimelineIcon}
      title='Timeline & Evolution'
      description="Inspect your codebase's history through time, replay git commits, and watch structural changes bloom in 3D space."
      features={[
        {
          title: 'Commit Scrubbing',
          desc: 'Step forward and backward through commit history with interactive playback slider.',
        },
        {
          title: 'Cinematic Recording',
          desc: 'Export smooth 60fps orbital camera recordings as WebM or MP4 videos.',
        },
        {
          title: 'Growth Heatmap',
          desc: 'Visualize architectural churn and identify rapidly evolving cluster hubs.',
        },
      ]}
    />
  );
}

export const getStaticProps: GetStaticProps<PageProps> = async () => {
  return { props: { title: 'Timeline — Node Grove' } };
};

// Keeps the persistent 3D canvas mounted with ambient cosmos
TimelinePage.canvas = () => null;
