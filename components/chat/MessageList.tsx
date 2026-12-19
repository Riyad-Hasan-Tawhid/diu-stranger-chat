'use client';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { ShieldIcon } from './Icons';
import type { ChatMessage } from '@/lib/types';

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.from === 'me';
  return (
    <div className={`flex animate-pop ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug sm:max-w-[70%] ${
          mine
            ? 'rounded-br-md bg-brand-500 text-white'
            : 'rounded-bl-md bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-slate-100'
        } ${m.state === 'failed' ? 'opacity-60 ring-2 ring-rose-400' : ''}`}
      >
        {/* Rendered as a plain text node: React escapes it, so no HTML/script can execute. */}
        {m.text}
        <div className={`mt-1 text-[10.5px] ${mine ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'}`}>
          {time(m.ts)}
          {mine && (
            <span> · {m.state === 'sending' ? 'Sending…' : m.state === 'failed' ? 'Not sent' : m.state === 'seen' ? 'Seen' : 'Delivered'}</span>
          )}
        </div>
      </div>
    </div>
  );
}

interface MessageListProps {
  messages: ChatMessage[];
  footer?: ReactNode;
}

export function MessageList({ messages, footer }: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, footer]);

  return (
    <div className="scroll-thin flex-1 space-y-2 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation">
      <div className="mx-auto flex max-w-sm items-start justify-center gap-1.5 pb-2 text-center text-xs text-slate-500 dark:text-slate-400">
        <span className="mt-0.5 shrink-0"><ShieldIcon /></span>
        <span>You are connected to a stranger. Keep personal details to yourself. Nothing is saved when this chat ends.</span>
      </div>
      {messages.map((m) => (
        <Bubble key={m.id} m={m} />
      ))}
      {footer}
      <div ref={endRef} />
    </div>
  );
}
