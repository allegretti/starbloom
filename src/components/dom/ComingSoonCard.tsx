import React from 'react';
import styled from 'styled-components';
import Link from 'next/link';

const CardContainer = styled.div`
  position: fixed;
  top: 100px;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  pointer-events: none;
  z-index: 10;
`;

const GlassCard = styled.div`
  max-width: 32rem;
  width: 100%;
  padding: 2.25rem;
  background-color: rgba(24, 24, 27, 0.78);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 1rem;
  box-shadow:
    0 24px 48px -12px rgba(0, 0, 0, 0.6),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  pointer-events: auto;
  text-align: left;
  animation: cardFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);

  @keyframes cardFadeIn {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (max-width: 640px) {
    padding: 1.5rem;
  }
`;

const Badge = styled.div<{ $color?: string }>`
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 4px 10px;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${({ $color }) => $color ?? '#34d399'};
  background-color: ${({ $color }) => ($color ? `${$color}18` : 'rgba(52, 211, 153, 0.12)')};
  border: 1px solid ${({ $color }) => ($color ? `${$color}33` : 'rgba(52, 211, 153, 0.25)')};
  margin-bottom: 1rem;
`;

const Title = styled.h1`
  font-size: 1.5rem;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: -0.02em;
  margin: 0 0 0.5rem 0;
  line-height: 1.25;
`;

const Description = styled.p`
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.65);
  line-height: 1.5;
  margin: 0 0 1.5rem 0;
`;

const FeatureList = styled.ul`
  list-style: none;
  margin: 0 0 1.75rem 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const FeatureItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  font-size: 0.8125rem;
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.4;

  span.icon {
    flex-shrink: 0;
    margin-top: 1px;
    color: #34d399;
  }

  strong {
    color: #ffffff;
    font-weight: 600;
  }
`;

const BackButton = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #ffffff;
  background-color: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  text-decoration: none;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background-color: rgba(255, 255, 255, 0.15);
    border-color: rgba(255, 255, 255, 0.25);
    transform: translateX(-2px);
  }

  &:focus-visible {
    outline: 2px solid #34d399;
    outline-offset: 2px;
  }
`;

export interface FeaturePreview {
  title: string;
  desc: string;
}

export interface ComingSoonCardProps {
  badgeLabel: string;
  badgeColor?: string;
  BadgeIcon: (props: { size?: number; className?: string }) => JSX.Element;
  title: string;
  description: string;
  features: FeaturePreview[];
}

export function ComingSoonCard({
  badgeLabel,
  badgeColor,
  BadgeIcon,
  title,
  description,
  features,
}: ComingSoonCardProps) {
  return (
    <CardContainer>
      <GlassCard>
        <Badge $color={badgeColor}>
          <BadgeIcon size={13} />
          <span>{badgeLabel}</span>
        </Badge>

        <Title>{title}</Title>
        <Description>{description}</Description>

        <FeatureList>
          {features.map((feature, idx) => (
            <FeatureItem key={idx}>
              <span className='icon'>✦</span>
              <div>
                <strong>{feature.title}: </strong>
                <span>{feature.desc}</span>
              </div>
            </FeatureItem>
          ))}
        </FeatureList>

        <Link href='/' passHref legacyBehavior>
          <BackButton>← Return to Explore</BackButton>
        </Link>
      </GlassCard>
    </CardContainer>
  );
}

export default ComingSoonCard;
