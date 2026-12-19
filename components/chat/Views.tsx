'use client';
import { useEffect, useState } from 'react';
import { LogoMark } from '../Logo';
import { HeroIllustration } from '../HeroIllustration';
import { ArrowLeft } from './Icons';
import type { EndReason } from '@/lib/types';

const count = (n: number | null) => (n === null ? '…' : n.toLocaleString());

interface IdleViewProps {
  online: number | null;
  onStart: () => void;
  disabled: boolean;
  connected: boolean;
}

export function IdleView({ online, onStart, disabled, connected }: IdleViewProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <HeroIllustration className="w-56 sm:w-64" />
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">Ready to meet someone?</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-300">You will be paired with a random stranger. Nothing is saved when the chat ends.</p>
      <button className="btn btn-primary mt-6 !px-8 !py-3.5 text-base" onClick={onStart} disabled={disabled}>Start Chatting</button>
      <p className="mt-4 text-xs text-slate-500">{connected ? `${count(online)} online` : 'Connecting to server…'}</p>
    </div>
  );
}

interface SearchingViewProps {
  online: number | null;
  onCancel: () => void;
}

export function SearchingView({ online, onCancel }: SearchingViewProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center" role="status" aria-live="polite">
      <div className="relative flex h-44 w-44 items-center justify-center">
        {[0, 0.8, 1.6].map((d) => (
          <span key={d} className="absolute inset-0 animate-ripple rounded-full border-2 border-brand-400" style={{ animationDelay: `${d}s` }} />
        ))}
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-xl dark:bg-[#1a1626]"><LogoMark size={52} /></div>
      </div>
      <h2 className="mt-8 text-3xl font-extrabold tracking-tight">Finding a stranger…</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Waiting for someone else to join. This can take a moment.</p>
      <button className="btn btn-ghost mt-6" onClick={onCancel}><ArrowLeft /> Cancel search</button>
      <p className="mt-5 text-xs text-slate-500">{count(online)} online</p>
    </div>
  );
}

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return <>{Math.floor(s / 60)}m {String(s % 60).padStart(2, '0')}s</>;
}

const ENDED_COPY: Record<Exclude<EndReason, null>, [string, string]> = {
  stopped: ['Conversation ended', 'You left the chat. Nothing was saved.'],
  timeout: ['Session timed out', 'You were inactive for a while, so we closed the session.'],
  connection_lost: ['Connection lost', 'Your connection dropped and the chat could not continue.'],
  blocked: ['Temporarily blocked', 'Too many reports or too much activity in a short time.'],
};

interface EndedViewProps {
  reason: EndReason;
  blockedUntil: number;
  onStart: () => void;
}

export function EndedView({ reason, blockedUntil, onStart }: EndedViewProps) {
  const [title, body] = ENDED_COPY[reason || 'stopped'];
  const stillBlocked = reason === 'blocked' && blockedUntil > Date.now();
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-400/10"><LogoMark size={36} /></div>
      <h2 className="mt-5 text-3xl font-extrabold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-300">{body}</p>
      {stillBlocked && <p className="mt-3 font-mono text-sm font-semibold text-rose-500">Try again in <Countdown until={blockedUntil} /></p>}
      <button className="btn btn-primary mt-6 !px-8 !py-3.5 text-base" onClick={onStart}>Start Again</button>
    </div>
  );
}
