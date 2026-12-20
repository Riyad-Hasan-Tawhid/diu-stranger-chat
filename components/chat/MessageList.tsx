'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DotsIcon, ShieldIcon } from './Icons';
import type { ChatMessage } from '@/lib/types';

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

interface BubbleProps {
  m: ChatMessage;
  onDeleteForMe?: (id: string) => void;
  onUnsendForEveryone?: (id: string) => void;
  onReport?: (id: string) => void;
}

function Bubble({ m, onDeleteForMe, onUnsendForEveryone, onReport }: BubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const mine = m.from === 'me';
  if (m.system) {
    return <p className="mx-auto w-fit rounded-full bg-slate-100 px-3 py-1 text-center text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">{m.text}</p>;
  }

  const canUnsend = mine && m.state !== 'sending' && m.state !== 'failed' && onUnsendForEveryone;
  return (
    <div className={`flex animate-pop ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug sm:max-w-[70%] ${
          mine
            ? 'rounded-br-md bg-brand-500 text-white'
            : 'rounded-bl-md bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-slate-100'
        } ${m.state === 'failed' ? 'opacity-60 ring-2 ring-rose-400' : ''} ${onDeleteForMe ? 'relative pr-10' : ''}`}
      >
        {(onDeleteForMe || onReport) && (
          <button
            type="button"
            className="absolute right-1 top-1 rounded-lg p-1 text-current/70 hover:bg-black/5 hover:text-current focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-white/10"
            aria-label="Message options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title="Message options"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <DotsIcon />
          </button>
        )}
        {m.strangerId && <p className={`mb-1 text-[11px] font-semibold ${mine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'}`}>{m.strangerId}</p>}
        {/* Rendered as a plain text node: React escapes it, so no HTML/script can execute. */}
        {m.text}
        <div className={`mt-1 text-[10.5px] ${mine ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'}`}>
          {time(m.ts)}
          {mine && (
            <span> · {m.state === 'sending' ? 'Sending…' : m.state === 'failed' ? 'Not sent' : m.state === 'seen' ? 'Seen' : 'Delivered'}</span>
          )}
        </div>
        {menuOpen && (
          <div className={`absolute right-1 top-9 z-20 w-48 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 text-left text-sm text-slate-700 shadow-xl dark:border-white/10 dark:bg-[#1a1626] dark:text-slate-200 ${mine ? '' : 'left-1 right-auto'}`} role="menu">
            {canUnsend && (
              <button
                type="button"
                role="menuitem"
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                onClick={() => { setMenuOpen(false); onUnsendForEveryone(m.id); }}
              >
                Unsend for Everyone
              </button>
            )}
            {onDeleteForMe && (
              <button
                type="button"
                role="menuitem"
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                onClick={() => { setMenuOpen(false); onDeleteForMe(m.id); }}
              >
                Delete for Me
              </button>
            )}
            {!mine && onReport && (
              <button
                type="button"
                role="menuitem"
                className="block w-full rounded-lg px-3 py-2 text-left text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                onClick={() => { setMenuOpen(false); onReport(m.id); }}
              >
                Report stranger
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface MessageListProps {
  messages: ChatMessage[];
  footer?: ReactNode;
  showSafetyNotice?: boolean;
  onDeleteForMe?: (id: string) => void;
  onUnsendForEveryone?: (id: string) => void;
  onReport?: (id: string) => void;
}

export function MessageList({ messages, footer, showSafetyNotice = true, onDeleteForMe, onUnsendForEveryone, onReport }: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, footer]);

  return (
    <div className="scroll-thin flex-1 space-y-2 overflow-y-auto px-4 py-4" role="log" aria-live="polite" aria-label="Conversation">
      {showSafetyNotice && (
        <div className="mx-auto flex max-w-sm items-start justify-center gap-1.5 pb-2 text-center text-xs text-slate-500 dark:text-slate-400">
          <span className="mt-0.5 shrink-0"><ShieldIcon /></span>
          <span>You are connected to a stranger. Keep personal details to yourself. Nothing is saved when this chat ends.</span>
        </div>
      )}
      {messages.map((m) => (
        <Bubble key={m.id} m={m} onDeleteForMe={onDeleteForMe} onUnsendForEveryone={onUnsendForEveryone} onReport={onReport} />
      ))}
      {footer}
      <div ref={endRef} />
    </div>
  );
}
