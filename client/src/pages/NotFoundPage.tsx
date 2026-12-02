import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';

export function NotFoundPage({ title = 'Page not found', body = 'That page doesn’t exist, or you don’t have access to it.' }: { title?: string; body?: string }) {
  return (
    <div className="card mx-auto mt-6 max-w-[520px] px-6 py-12 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-2 text-[22px] font-extrabold tracking-[-0.02em]">{title}</h1>
      <p className="mt-2 text-[13px] text-muted">{body}</p>
      <Link to="/songs" className={buttonVariants({ variant: 'soft', className: 'mt-5' })}>
        Back to songs
      </Link>
    </div>
  );
}
