import type { ReactNode } from 'react';
import { LogoMark } from '@/components/layout/Logo';
import { MemberShape } from '@/components/music/MemberShape';

/** Centered card layout for login / signup / invite pages. */
export function AuthLayout({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-page">
      <header className="flex h-[72px] items-center border-b border-line bg-white px-[33px]">
        <div className="flex items-center gap-[10px]">
          <LogoMark />
          <span className="text-[15.5px] font-bold tracking-[-0.01em]">Practice Trace</span>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-12 md:py-20">
        <div className="w-full max-w-[420px]">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="page-title mt-1">{title}</h1>
          {subtitle && <p className="mt-2 text-[13px] text-muted">{subtitle}</p>}
          <div className="card mt-6 p-6">{children}</div>
          <div className="mt-6 flex items-center justify-center gap-[6px]" aria-hidden>
            {(['GUITAR', 'BASS', 'DRUMS', 'KEYS'] as const).map((i) => (
              <MemberShape key={i} instrument={i} size={14} />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
