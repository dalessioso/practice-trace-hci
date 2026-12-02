/** Vertical tick lines, one per bar, as a single repeating background. */
export function BarTicks({ barCount, className, color = 'rgb(31 32 51 / 0.07)' }: { barCount: number; className?: string; color?: string }) {
  return (
    <div
      aria-hidden
      className={className}
      style={{
        backgroundImage: `repeating-linear-gradient(to right, ${color} 0, ${color} 1px, transparent 1px, transparent calc(100% / ${barCount}))`,
        backgroundPosition: `calc(50% / ${barCount}) 0`,
      }}
    />
  );
}
