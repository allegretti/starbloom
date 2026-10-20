import Link from 'next/link';
import { HeaderBar, Brand, BrandName, HeaderActions } from './AppHeader.style';
import { NodeGroveLogo } from './NodeGroveLogo';
import { BranchSelector } from './BranchSelector';
import { DiffSelector } from './DiffSelector';

/**
 * Persistent top bar: brand on the left, global controls on the right.
 *
 * Lives in `_app.tsx` (not in a page) so it survives route changes and never
 * unmounts with the onboarding card.
 */
export function AppHeader() {
  return (
    <HeaderBar>
      <Link href='/' passHref legacyBehavior>
        <Brand aria-label='Node Grove home'>
          <NodeGroveLogo size={22} />
          <BrandName>node grove</BrandName>
        </Brand>
      </Link>

      <HeaderActions>
        <BranchSelector />
        <DiffSelector />
      </HeaderActions>
    </HeaderBar>
  );
}

export default AppHeader;
