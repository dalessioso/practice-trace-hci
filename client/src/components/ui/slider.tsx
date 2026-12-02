import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '@/lib/utils';

export const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & { thumbLabel?: string; dark?: boolean }
>(({ className, thumbLabel, dark, ...props }, ref) => (
  <SliderPrimitive.Root ref={ref} className={cn('relative flex h-4 w-full touch-none select-none items-center', className)} {...props}>
    <SliderPrimitive.Track className={cn('relative h-[6px] w-full grow overflow-hidden rounded-full', dark ? 'bg-white' : 'bg-chip')}>
      <SliderPrimitive.Range className="absolute h-full bg-brand" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      aria-label={thumbLabel}
      className="block h-[14px] w-[14px] rounded-full border-2 border-white bg-brand shadow-[0_1px_4px_rgb(0_0_0/0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-200"
    />
  </SliderPrimitive.Root>
));
Slider.displayName = 'Slider';
