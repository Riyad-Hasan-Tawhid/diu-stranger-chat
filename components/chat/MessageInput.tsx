'use client';
import { useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { LIMITS } from '@/lib/constants';
import type { MessageReply } from '@/lib/types';
import { SendIcon, SmileIcon } from './Icons';

interface MessageInputProps {
  disabled: boolean;
  replyTo: MessageReply | null;
  onCancelReply: () => void;
  onSend: (text: string, replyTo?: MessageReply) => boolean;
  onTyping: () => void;
  onBlur: () => void;
}

const EMOJIS = ['😀', '😂', '🥹', '😍', '😎', '🤔', '😅', '🙃', '😭', '🥳', '👍', '🙏', '👋', '🔥', '❤️', '🎉', '😴', '🤝', '☕', '📚'];

export function MessageInput({ disabled, replyTo, onCancelReply, onSend, onTyping, onBlur }: MessageInputProps) {
  const [value, setValue] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const resize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const submit = () => {
    if (disabled || !value.trim()) return;
    if (onSend(value, replyTo ?? undefined)) {
      setValue('');
      onCancelReply();
      requestAnimationFrame(resize);
    }
  };

  const insertEmoji = (emoji: string) => {
    setValue((v) => (v + emoji).slice(0, LIMITS.MAX_MESSAGE_LENGTH));
    setShowEmoji(false);
    ref.current?.focus();
  };

  return (
    <div className="relative border-t border-slate-200/70 bg-white/60 px-3 py-3 dark:border-white/10 dark:bg-white/[0.02]">
      {showEmoji && (
        <div className="absolute bottom-full left-3 mb-2 grid w-64 animate-pop grid-cols-5 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#1a1626]">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => insertEmoji(e)} className="rounded-lg p-1.5 text-xl hover:bg-slate-100 dark:hover:bg-white/10" aria-label={`Insert ${e}`}>{e}</button>
          ))}
        </div>
      )}
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 rounded-xl border-l-2 border-brand-500 bg-slate-100/80 px-3 py-2 text-sm dark:bg-white/5" role="status" aria-label="Reply preview">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-brand-700 dark:text-brand-300">
              Replying to {replyTo.from === 'me' ? 'you' : replyTo.strangerId || 'stranger'}
            </p>
            <p className="max-h-10 overflow-hidden whitespace-pre-wrap break-words text-xs text-slate-600 dark:text-slate-300">{replyTo.text}</p>
          </div>
          <button type="button" onClick={onCancelReply} className="shrink-0 rounded-full p-1 text-slate-500 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10" aria-label="Cancel reply" title="Cancel reply">×</button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <button type="button" disabled={disabled} onClick={() => setShowEmoji((s) => !s)} className="btn btn-ghost !rounded-full !p-2.5" aria-label="Emoji">
          <SmileIcon />
        </button>
        <textarea
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          maxLength={LIMITS.MAX_MESSAGE_LENGTH}
          placeholder={disabled ? 'Chat unavailable' : 'Write a message'}
          aria-label="Message"
          className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[15px] outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-300/40 disabled:opacity-60 dark:border-white/10 dark:bg-white/5"
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
            setValue(e.target.value);
            resize();
            if (e.target.value) onTyping();
          }}
          onBlur={onBlur}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            // isComposing: do not send while an IME (e.g. Bangla keyboards) is composing text.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="button" onClick={submit} disabled={disabled || !value.trim()} className="btn btn-primary !rounded-full !p-3" aria-label="Send message">
          <SendIcon />
        </button>
      </div>
      {value.length > LIMITS.MAX_MESSAGE_LENGTH * 0.8 && (
        <p className="mt-1 text-right text-[11px] text-slate-500">{value.length}/{LIMITS.MAX_MESSAGE_LENGTH}</p>
      )}
    </div>
  );
}
