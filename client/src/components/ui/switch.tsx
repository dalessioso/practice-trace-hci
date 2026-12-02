import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '@/lib/utils';

export const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitive.Root>, React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(
  ({ className, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        'inline-flex h-[18px] w-[30px] shrink-0 items-center rounded-full border border-line bg-chip transition-colors data-[state=checked]:border-brand data-[state=checked]:bg-brand',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block h-[14px] w-[14px] translate-x-[1px] rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[13px]" />
    </SwitchPrimitive.Root>
  ),
);
Switch.displayName = 'Switch';
