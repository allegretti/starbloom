import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ControlGroup, ControlLabel, ControlSelect, ControlStatus } from './Controls';
import { GitBranchIcon } from './NavIcons';
import { useTranslation } from '@/i18n/I18nContext';
import { emit } from '@/lib/starbloomEvents';
import type { BranchLists } from '../../../server/git.mjs';

interface BranchSelectorProps {
  branches: BranchLists | null;
  offline?: boolean;
  defaultRef?: string;
}

/**
 * Persistent git ref selector.
 *
 * It owns ONLY the ref selection: the header fetches the branch lists once and
 * the tree is the single owner of the scan fetch (`starbloom:branchchange` carries
 * just `{ ref }`).
 */
export function BranchSelector({ branches, offline = false, defaultRef }: BranchSelectorProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const queryRef = router.query['ref'] as string | undefined;

  const [ref, setRef] = useState<string>(
    () => defaultRef ?? (queryRef && queryRef !== 'WORKTREE' ? queryRef : 'WORKTREE'),
  );

  // Keep the select in sync with deep links (`?ref=<branch>`).
  useEffect(() => {
    if (queryRef) setRef(queryRef);
  }, [queryRef]);

  const options = [
    { value: 'WORKTREE', label: t('branch.worktree') },
    { value: 'HEAD', label: t('branch.head') },
    ...(branches?.local ?? []).map((branch) => ({ value: branch, label: branch })),
    ...(branches?.remote ?? []).map((branch) => ({ value: branch, label: branch })),
  ];

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRef = e.target.value;
    setRef(newRef);
    // Announce the change; the tree fetches the scan for this ref exactly once.
    emit('starbloom:branchchange', { ref: newRef });
    router.push(window.location.pathname + '?ref=' + encodeURIComponent(newRef));
  };

  return (
    <ControlGroup>
      <ControlLabel htmlFor='branch-select'>
        <GitBranchIcon size={12} />
        {t('branch.label')}
      </ControlLabel>
      <ControlSelect id='branch-select' value={ref} onChange={handleChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </ControlSelect>
      {offline && <ControlStatus title={t('branch.offlineTitle')}>{t('common.offline')}</ControlStatus>}
    </ControlGroup>
  );
}

export default BranchSelector;
