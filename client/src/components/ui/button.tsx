import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white hover:bg-brand-600 shadow-[var(--shadow-brand)]',
        soft: 'bg-brand-50 text-brand-700 border border-brand-100 hover:bg-brand-100',
        outline: 'bg-white text-ink border border-line hover:bg-page',
        ghost: 'text-ink-2 hover:bg-chip',
        link: 'text-brand font-bold hover:underline underline-offset-2 px-0',
        danger: 'bg-danger text-white hover:bg-danger/90',
        'danger-ghost': 'text-danger hover:bg-danger-50',
      },
      size: {
        sm: 'h-8 px-3 text-[12px]',
        md: 'h-[37px] px-4 text-[12px]',
        lg: 'h-10 px-4 text-[13px]',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...(asChild ? {} : { type: props.type ?? 'button' })} {...props} />;
});
Button.displayName = 'Button';
export { buttonVariants };
