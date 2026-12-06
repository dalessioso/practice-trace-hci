import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-10 w-full rounded-lg border border-line bg-white px-3 text-[14px] text-ink placeholder:text-subtle',
      'focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-0 aria-[invalid=true]:border-danger',
      'disabled:opacity-60',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-lg border border-line bg-white px-3 py-2.5 text-[14px] leading-relaxed text-ink placeholder:text-subtle resize-none',
      'focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-0',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
