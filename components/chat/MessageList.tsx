'use client';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { DotsIcon, ReplyIcon, ShieldIcon } from './Icons';
import type { ChatMessage, MessageReply } from '@/lib/types';

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const REPLY_SWIPE_THRESHOLD = 64;
const MAX_REPLY_SWIPE = 80;

interface BubbleProps {
  m: ChatMessage;
  onReply?: (reply: MessageReply) => void;
  onDeleteForMe?: (id: string) => void;
  onUnsendForEveryone?: (id: string) => void;
  onReport?: (id: string) => void;
}

function replyAuthor(reply: MessageReply) {
  return reply.from === 'me' ? 'You' : reply.strangerId || 'Stranger';
}

function ReplyQuote({ reply, mine }: { reply: MessageReply; mine: boolean }) {
  return (
    <div className={`mb-2 max-h-14 overflow-hidden rounded-lg border-l-2 px-2 py-1 text-xs ${mine ? 'border-white/70 bg-black/10 text-white/85' : 'border-brand-500 bg-black/5 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}>
      <p className="font-semibold">{replyAuthor(reply)}</p>
      <p className="whitespace-pre-wrap break-words">{reply.text}</p>
    </div>
  );
}

function Bubble({ m, onReply, onDeleteForMe, onUnsendForEveryone, onReport }: BubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const swipeOffsetRef = useRef(0);
  const horizontalSwipe = useRef(false);
  const mine = m.from === 'me';
  if (m.system) {
    return <p className="mx-auto w-fit rounded-full bg-slate-100 px-3 py-1 text-center text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">{m.text}</p>;
  }

  const canReply = !!onReply && m.state !== 'sending' && m.state !== 'failed';
  const resetSwipe = () => {
    swipeStart.current = null;
    horizontalSwipe.current = false;
    swipeOffsetRef.current = 0;
    setSwipeOffset(0);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!canReply || event.pointerType !== 'touch' || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('button,[role="menu"]')) return;
    swipeStart.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (!horizontalSwipe.current) {
      if (Math.abs(deltaY) > 10 && Math.abs(deltaY) > Math.abs(deltaX)) {
        swipeStart.current = null;
        return;
      }
      if (deltaX < -8 && Math.abs(deltaX) > Math.abs(deltaY)) {
        swipeStart.current = null;
        return;
      }
      if (deltaX < 8 || deltaX <= Math.abs(deltaY)) return;
      horizontalSwipe.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setMenuOpen(false);
    }
    if (event.cancelable) event.preventDefault();
    const nextOffset = Math.max(0, Math.min(deltaX, MAX_REPLY_SWIPE));
    swipeOffsetRef.current = nextOffset;
    setSwipeOffset(nextOffset);
  };
  const onPointerUp = () => {
    if (horizontalSwipe.current && swipeOffsetRef.current >= REPLY_SWIPE_THRESHOLD && canReply) {
      onReply?.({ id: m.id, text: m.text, from: m.from, strangerId: m.strangerId });
    }
    resetSwipe();
  };

  const canUnsend = mine && m.state !== 'sending' && m.state !== 'failed' && onUnsendForEveryone;
  return (
    <div
      className={`flex animate-pop touch-pan-y ${mine ? 'justify-end' : 'justify-start'}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={resetSwipe}
    >
      <div
        className={`relative max-w-[82%] transition-transform duration-150 ease-out sm:max-w-[70%] ${mine ? 'ml-auto' : 'mr-auto'}`}
        style={{ transform: `translateX(${swipeOffset}px)` }}
      >
        {canReply && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-7 top-1/2 -translate-y-1/2 transition-all duration-150 ${swipeOffset >= REPLY_SWIPE_THRESHOLD ? 'scale-110 text-brand-600 opacity-100 dark:text-brand-300' : swipeOffset > 0 ? 'text-slate-400 opacity-70 dark:text-slate-500' : '-translate-x-1 text-slate-400 opacity-0 dark:text-slate-500'}`}
          >
            <ReplyIcon />
          </span>
        )}
        <div className={`relative w-fit max-w-full whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${
          mine
            ? 'rounded-br-md bg-brand-500 text-white'
            : 'rounded-bl-md bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-slate-100'
        } ${m.state === 'failed' ? 'opacity-60 ring-2 ring-rose-400' : ''} ${onDeleteForMe ? 'pr-10' : ''}`}>
          {(onReply || onDeleteForMe || onUnsendForEveryone || onReport) && (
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
          {m.replyTo && <ReplyQuote reply={m.replyTo} mine={mine} />}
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
              {canReply && (
                <button
                  type="button"
                  role="menuitem"
                  className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10"
                  onClick={() => {
                    setMenuOpen(false);
                    onReply?.({ id: m.id, text: m.text, from: m.from, strangerId: m.strangerId });
                  }}
                >
                  Reply
                </button>
              )}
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
    </div>
  );
}

interface MessageListProps {
  messages: ChatMessage[];
  footer?: ReactNode;
  showSafetyNotice?: boolean;
  onReply?: (reply: MessageReply) => void;
  onDeleteForMe?: (id: string) => void;
  onUnsendForEveryone?: (id: string) => void;
  onReport?: (id: string) => void;
}

export function MessageList({ messages, footer, showSafetyNotice = true, onReply, onDeleteForMe, onUnsendForEveryone, onReport }: MessageListProps) {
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
        <Bubble key={m.id} m={m} onReply={onReply} onDeleteForMe={onDeleteForMe} onUnsendForEveryone={onUnsendForEveryone} onReport={onReport} />
      ))}
      {footer}
      <div ref={endRef} />
    </div>
  );
}
