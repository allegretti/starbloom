/**
 * StarBloom mark: an atom (the app's visual language) with one orbiting
 * satellite node. Rendered with `currentColor` so it inherits the header text
 * colour; the satellite keeps its emerald accent.
 */
export function StarBloomLogo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 32 32'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      focusable='false'>
      <g stroke='currentColor' strokeWidth='1.75' strokeLinecap='round'>
        <ellipse
          cx='16'
          cy='16'
          rx='12'
          ry='5.25'
          transform='rotate(-30 16 16)'
          color='var(--starbloom-logo-accent, #38f878)'
        />
        <ellipse
          cx='16'
          cy='16'
          rx='12'
          ry='5.25'
          transform='rotate(30 16 16)'
          color='var(--starbloom-logo-accent, #38f878)'
        />
      </g>
      <circle cx='16' cy='16' r='3.5' fill='currentColor' color='var(--starbloom-logo-accent, #38f878)' />
    </svg>
  );
}

export default StarBloomLogo;
