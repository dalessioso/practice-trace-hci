export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <rect width="28" height="28" rx="7" fill="var(--color-brand)" />
      <g fill="#fff">
        <rect x="8" y="10" width="2.6" height="8" rx="1.3" />
        <rect x="12.7" y="6.5" width="2.6" height="15" rx="1.3" />
        <rect x="17.4" y="9" width="2.6" height="10" rx="1.3" />
      </g>
    </svg>
  );
}
