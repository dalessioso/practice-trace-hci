import { INSTRUMENTS } from '@/lib/members';
import type { Instrument } from '@/lib/types';

type Props = {
  instrument: Instrument;
  size?: number;
  /** soft = tinted fill with coloured outline (identity chips); solid = filled marker with white ring (traces) */
  variant?: 'soft' | 'solid';
  /** Stretch horizontally (swimlane markers are slightly wider than tall). */
  wide?: boolean;
  className?: string;
  title?: string;
  /** Position when nested inside another SVG. */
  x?: number;
  y?: number;
};

/**
 * A member's identity shape. Each instrument has both a colour and a distinct shape,
 * so identity never relies on colour alone.
 */
export function MemberShape({ instrument, size = 16, variant = 'soft', wide, className, title, x, y }: Props) {
  const { shape, color, soft } = INSTRUMENTS[instrument];
  const w = wide ? size * 1.45 : size;
  const fill = variant === 'solid' ? color : soft;
  const stroke = variant === 'solid' ? '#fff' : color;
  const sw = variant === 'solid' ? 1.6 : 1.4;
  // Triangle in the prototype is always solid orange.
  const triFill = variant === 'soft' ? color : fill;
  const vb = 20;
  const vw = wide ? vb * 1.45 : vb;
  let el;
  switch (shape) {
    case 'circle':
      el = <ellipse cx={vw / 2} cy={10} rx={vw / 2 - 1.5} ry={8.5} fill={fill} stroke={stroke} strokeWidth={sw} />;
      break;
    case 'square':
      el = <rect x={1.5} y={2.5} width={vw - 3} height={15} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} />;
      break;
    case 'triangle':
      el = wide ? (
        <path d={`M${vw * 0.3} 3 L${vw * 0.7} 3 L${vw - 1.5} 17.5 L1.5 17.5 Z`} fill={triFill} stroke={variant === 'solid' ? '#fff' : triFill} strokeWidth={sw} strokeLinejoin="round" />
      ) : (
        <path d={`M${vw / 2} 2 L${vw - 1.5} 17.5 L1.5 17.5 Z`} fill={triFill} stroke={variant === 'solid' ? '#fff' : triFill} strokeWidth={sw} strokeLinejoin="round" />
      );
      break;
    case 'diamond':
      el = <path d={`M${vw / 2} 1.5 L${vw - 1.5} 10 L${vw / 2} 18.5 L1.5 10 Z`} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
      break;
    default:
      el = <path d={`M${vw * 0.27} 2 H${vw * 0.73} L${vw - 1.5} 10 L${vw * 0.73} 18 H${vw * 0.27} L1.5 10 Z`} fill={fill} stroke={stroke} strokeWidth={sw} />;
  }
  return (
    <svg x={x} y={y} width={w} height={size} viewBox={`0 0 ${vw} ${vb}`} className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {title && x !== undefined ? <title>{title}</title> : null}
      {el}
    </svg>
  );
}
