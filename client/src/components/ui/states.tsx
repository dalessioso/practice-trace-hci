import type { ReactNode } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { ApiError, errorMessage } from '@/lib/api';

/** Shimmering placeholder block. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-chip', className)} />;
}

/** Full-card loading placeholder announced to screen readers. */
export function LoadingCard({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn('card p-6', className)}>
      <span className="sr-only">{label}…</span>
      <Skeleton className="mb-3 h-3 w-24" />
      <Skeleton className="mb-6 h-6 w-64" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function ErrorState({ error, onRetry, className, title = 'We couldn’t load this' }: { error: unknown; onRetry?: () => void; className?: string; title?: string }) {
  return (
    <div role="alert" className={cn('card flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-danger-50 text-danger">
        <AlertTriangle size={18} aria-hidden />
      </span>
      <div>
        <p className="text-[14px] font-bold">{title}</p>
        <p className="mt-1 text-[12px] text-muted">{errorMessage(error)}</p>
      </div>
      {onRetry && !(error instanceof ApiError && error.status >= 400 && error.status < 500) && (
        <Button size="sm" onClick={onRetry}>
          <RotateCw size={13} aria-hidden /> Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-10 text-center', className)}>
      {icon && <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand">{icon}</span>}
      <div>
        <p className="text-[14px] font-bold">{title}</p>
        {body && <p className="mx-auto mt-1 max-w-[360px] text-[12px] text-muted">{body}</p>}
      </div>
      {action}
    </div>
  );
}
