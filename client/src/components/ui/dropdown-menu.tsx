import * as React from 'react';
import * as DM from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export const DropdownMenuGroup = DM.Group;
export const DropdownMenuSub = DM.Sub;

export const DropdownMenuContent = React.forwardRef<React.ElementRef<typeof DM.Content>, React.ComponentPropsWithoutRef<typeof DM.Content>>(
  ({ className, sideOffset = 6, align = 'end', ...props }, ref) => (
    <DM.Portal>
      <DM.Content
        ref={ref}
        sideOffset={sideOffset}
        align={align}
        className={cn('z-50 min-w-[220px] rounded-[12px] border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]', className)}
        {...props}
      />
    </DM.Portal>
  ),
);
DropdownMenuContent.displayName = 'DropdownMenuContent';

const itemCls =
  'flex cursor-default select-none items-center gap-2 rounded-md px-2.5 py-2 text-[12px] font-medium text-ink outline-none data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700 data-[disabled]:opacity-50';

export const DropdownMenuItem = React.forwardRef<React.ElementRef<typeof DM.Item>, React.ComponentPropsWithoutRef<typeof DM.Item>>(
  ({ className, ...props }, ref) => <DM.Item ref={ref} className={cn(itemCls, className)} {...props} />,
);
DropdownMenuItem.displayName = 'DropdownMenuItem';

export const DropdownMenuSubTrigger = React.forwardRef<React.ElementRef<typeof DM.SubTrigger>, React.ComponentPropsWithoutRef<typeof DM.SubTrigger>>(
  ({ className, ...props }, ref) => <DM.SubTrigger ref={ref} className={cn(itemCls, 'data-[state=open]:bg-brand-50', className)} {...props} />,
);
DropdownMenuSubTrigger.displayName = 'DropdownMenuSubTrigger';

export const DropdownMenuSubContent = React.forwardRef<React.ElementRef<typeof DM.SubContent>, React.ComponentPropsWithoutRef<typeof DM.SubContent>>(
  ({ className, ...props }, ref) => (
    <DM.Portal>
      <DM.SubContent ref={ref} className={cn('z-50 min-w-[200px] rounded-[12px] border border-line bg-white p-1.5 shadow-[var(--shadow-pop)]', className)} {...props} />
    </DM.Portal>
  ),
);
DropdownMenuSubContent.displayName = 'DropdownMenuSubContent';

export const DropdownMenuLabel = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof DM.Label>) => (
  <DM.Label className={cn('px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted', className)} {...props} />
);
export const DropdownMenuSeparator = () => <DM.Separator className="my-1 h-px bg-line" />;
