'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useOnlineCount } from '@/hooks/useOnlineCount';

interface FloatBubbleProps {
  className: string;
  mine?: boolean;
  children: ReactNode;
}

function FloatBubble({ className, mine = false, children }: FloatBubbleProps) {
  return (
    <div className={`absolute animate-floaty rounded-2xl px-3.5 py-2 text-sm font-medium shadow-xl ${mine ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md bg-white text-slate-800'} ${className}`}>
      {children}
    </div>
  );
}

export function Hero() {
  const online = useOnlineCount();
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/20" />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
        <div>
          <span className="eyebrow">Anonymous text chat</span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Same campus.
            <br />
            <span className="bg-gradient-to-r from-brand-500 to-fuchsia-500 bg-clip-text text-transparent">Say hi to a stranger.</span>
          </h1>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/chat?autostart=1" className="btn btn-primary !px-7 !py-3.5 text-base">
              Start Chatting
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
            </Link>
            <Link href="/#how" className="btn btn-ghost !px-5 !py-3.5">How it works</Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            <li>Anonymous</li><li aria-hidden>·</li><li>No sign-up</li><li aria-hidden>·</li><li>Text only</li>
          </ul>
          <p className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300" aria-live="polite">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            {online === null ? 'Connecting…' : `${online.toLocaleString()} ${online === 1 ? 'person' : 'people'} online`}
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-lg md:max-w-none">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-white/60 shadow-2xl shadow-brand-500/20 dark:border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/campus.jpg" alt="Daffodil International University campus building and lawn" width={1600} height={1067} fetchPriority="high" className="h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-brand-900/55 via-transparent to-transparent" />
          </div>
          <FloatBubble className="-left-2 top-6 sm:-left-5" ><span aria-hidden>👋 </span>hey! kon dept?</FloatBubble>
          <FloatBubble mine className="-right-1 bottom-10 [animation-delay:-2s] sm:-right-4">SWE, 5th sem 😄</FloatBubble>
        </div>
      </div>
    </section>
  );
}
