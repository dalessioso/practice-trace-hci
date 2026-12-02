import { INSTRUMENT_ORDER, INSTRUMENTS } from '@/lib/members';
import type { Instrument } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { MemberShape } from './MemberShape';

/** Instrument picker showing each instrument's identity shape. */
export function InstrumentSelect({
  value,
  onChange,
  id,
  disabled,
  extra,
  className,
  ...aria
}: {
  value: string;
  onChange: (v: Instrument) => void;
  id?: string;
  disabled?: boolean;
  extra?: { value: string; label: string }[];
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Instrument)} disabled={disabled}>
      <SelectTrigger id={id} className={className} {...aria}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {INSTRUMENT_ORDER.map((i) => (
          <SelectItem key={i} value={i}>
            <span className="flex items-center gap-2">
              <MemberShape instrument={i} size={12} />
              {INSTRUMENTS[i].label}
            </span>
          </SelectItem>
        ))}
        {extra?.map((x) => (
          <SelectItem key={x.value} value={x.value}>
            {x.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
