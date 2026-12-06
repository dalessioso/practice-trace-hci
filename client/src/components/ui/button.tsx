import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white hover:bg-brand-600 shadow-[var(--shadow-brand)]',
        soft: 'bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100',
        outline: 'bg-white text-ink border border-line hover:bg-page',
        ghost: 'text-ink-2 hover:bg-chip',
        link: 'text-brand font-bold hover:underline underline-offset-2 px-0',
        danger: 'bg-danger text-white hover:bg-danger/90',
        'danger-ghost': 'text-danger hover:bg-danger-50',
      },
      size: {
        sm: 'min-h-[36px] px-3 text-[13px]',
        md: 'min-h-[40px] px-4 text-[13.5px]',
        lg: 'min-h-[44px] px-5 text-[14px]',
        icon: 'min-h-[40px] min-w-[40px] p-0',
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
