import {
  StatusPillGroup,
  ShortcutKbd,
  StatusDivider,
  PhysicsButton,
  PhysicsPip,
  PresentationButton,
  MeshButton,
  RadarButton,
  TimeMachineButton,
  AuditBadgeButton,
} from '../StatusBar.style';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/groveEvents';
import type { AuditReport } from '@/lib/auditTypes';

interface ProjectToolsProps {
  isTimeMachineActive: boolean;
  isPresentationActive: boolean;
  isPhysicsFrozen: boolean;
  auditReport: AuditReport | null;
  isAuditing: boolean;
  onOpenAudit: () => void;
  onTogglePhysics: () => void;
}

/** Architecture mesh, radar, time machine, presentation, audit and physics. */
export function ProjectTools({
  isTimeMachineActive,
  isPresentationActive,
  isPhysicsFrozen,
  auditReport,
  isAuditing,
  onOpenAudit,
  onTogglePhysics,
}: ProjectToolsProps) {
  const { t } = useTranslation();
  const { settings, updateSetting } = useSettings();

  return (
    <>
      <StatusPillGroup aria-label={t('status.projectTools')}>
        <MeshButton
          type='button'
          $active={settings.showArchitectureMesh}
          onClick={() => {
            const next = !settings.showArchitectureMesh;
            updateSetting('showArchitectureMesh', next);
            emit('grove:togglemesh', { enabled: next });
          }}
          title={settings.showArchitectureMesh ? t('status.meshHide') : t('status.meshShow')}
          aria-label={t('status.meshToggle')}
          data-testid='architecture-mesh-button'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='18' cy='5' r='3' />
            <circle cx='6' cy='12' r='3' />
            <circle cx='18' cy='19' r='3' />
            <line x1='8.59' y1='13.51' x2='15.42' y2='17.49' />
            <line x1='15.41' y1='6.51' x2='8.59' y2='10.49' />
          </svg>
          <span>{t('status.mesh')}</span>
          <ShortcutKbd>A</ShortcutKbd>
        </MeshButton>

        <RadarButton
          type='button'
          onClick={() => emit('grove:minimaptoggle')}
          title={t('status.radarTitle')}
          aria-label={t('status.radarToggle')}
          data-testid='radar-minimap-button'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='12' cy='12' r='10' />
            <circle cx='12' cy='12' r='4' />
            <line x1='12' y1='2' x2='12' y2='12' />
            <line x1='12' y1='12' x2='19.07' y2='4.93' />
          </svg>
          <span>{t('status.radar')}</span>
          <ShortcutKbd>M</ShortcutKbd>
        </RadarButton>

        <TimeMachineButton
          type='button'
          $active={isTimeMachineActive}
          onClick={() => emit('grove:timemachinetoggle', { active: !isTimeMachineActive })}
          title={isTimeMachineActive ? t('status.timeMachineExitTitle') : t('status.timeMachineOpenTitle')}
          aria-label={isTimeMachineActive ? t('status.timeMachineExit') : t('status.timeMachine')}
          data-testid='time-machine-button'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <circle cx='12' cy='12' r='10' />
            <polyline points='12 6 12 12 16 14' />
          </svg>
          <span>{isTimeMachineActive ? t('status.historical') : t('status.history')}</span>
          <ShortcutKbd>T</ShortcutKbd>
        </TimeMachineButton>

        <PresentationButton
          type='button'
          $active={isPresentationActive}
          onClick={() => emit('grove:presentationtoggle', { active: !isPresentationActive })}
          title={isPresentationActive ? t('status.presentationStopTitle') : t('status.presentationStartTitle')}
          aria-label={isPresentationActive ? t('status.presentationStop') : t('status.presentation')}
          data-testid='presentation-mode-button'
        >
          <svg
            width='13'
            height='13'
            viewBox='0 0 24 24'
            fill={isPresentationActive ? '#818cf8' : 'none'}
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden='true'
          >
            <polygon points='5 3 19 12 5 21 5 3' />
          </svg>
          <span>{isPresentationActive ? t('status.touring') : t('status.presentation')}</span>
          <ShortcutKbd>P</ShortcutKbd>
        </PresentationButton>
      </StatusPillGroup>

      <StatusDivider />

      <AuditBadgeButton
        type='button'
        $severity={
          auditReport?.summary.critical
            ? 'critical'
            : auditReport?.summary.high
              ? 'high'
              : auditReport?.summary.total
                ? 'moderate'
                : auditReport
                  ? 'clean'
                  : undefined
        }
        onClick={onOpenAudit}
        title={
          auditReport
            ? t('status.auditTitle', {
                total: auditReport.summary.total,
                critical: auditReport.summary.critical,
                high: auditReport.summary.high,
              })
            : t('status.auditChecking')
        }
        aria-label={t('status.auditAria')}
        data-testid='audit-badge-button'
      >
        <svg
          width='12'
          height='12'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
          aria-hidden='true'
        >
          <path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' />
        </svg>
        <span>
          {isAuditing && !auditReport
            ? t('status.auditing')
            : auditReport?.summary.critical
              ? t('status.criticalCount', { count: auditReport.summary.critical })
              : auditReport?.summary.high
                ? t('status.highCount', { count: auditReport.summary.high })
                : auditReport?.summary.total
                  ? t('status.vulnsCount', { count: auditReport.summary.total })
                  : auditReport
                    ? t('status.secure')
                    : t('status.audit')}
        </span>
        <ShortcutKbd>U</ShortcutKbd>
      </AuditBadgeButton>

      <PhysicsButton
        type='button'
        onClick={onTogglePhysics}
        title={isPhysicsFrozen ? t('status.physicsFrozenTitle') : t('status.physicsActiveTitle')}
      >
        <PhysicsPip $active={!isPhysicsFrozen} />
        <span>{isPhysicsFrozen ? t('status.physicsSettled') : t('status.physicsActive')}</span>
      </PhysicsButton>
    </>
  );
}
