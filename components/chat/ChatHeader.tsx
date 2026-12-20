'use client';
import { useEffect, useRef, useState } from 'react';
import { DotsIcon, ExitIcon, FlagIcon, SkipIcon, SoundOffIcon, SoundOnIcon } from './Icons';
import type { ChatStatus } from '@/lib/types';

interface ChatHeaderProps {
  status: ChatStatus;
  connected: boolean;
  online: number | null;
  onNext: () => void;
  onStop: () => void;
  onReport: () => void;
  notificationSoundEnabled: boolean;
  onToggleNotificationSound: () => void;
}

export function ChatHeader({ status, connected, online, onNext, onStop, onReport, notificationSoundEnabled, onToggleNotificationSound }: ChatHeaderProps) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (e.target instanceof Node && ref.current && !ref.current.contains(e.target)) setMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const left = status === 'partner_left';
  const reconnecting = status === 'reconnecting' || status === 'partner_reconnecting' || !connected;
  const label = reconnecting
    ? status === 'partner_reconnecting' ? 'Stranger reconnecting…' : 'Reconnecting…'
    : left ? 'Disconnected' : 'Connected';
  const dot = reconnecting ? 'bg-amber-400' : left ? 'bg-slate-400' : 'bg-emerald-500';

  return (
    <div className="flex items-center gap-3 border-b border-slate-200/70 px-3 py-2.5 dark:border-white/10 sm:px-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-300 to-brand-600 text-sm font-extrabold text-white" aria-hidden>?</div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold leading-tight">Stranger</p>
        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400" role="status">
          <span className={`h-2 w-2 rounded-full ${dot}`} />
          {label}
          {online !== null && <span className="hidden sm:inline"> · {online.toLocaleString()} online</span>}
        </p>
      </div>
      <button className="btn btn-primary !px-3 !py-2" onClick={onNext}><SkipIcon /><span>{left ? "New" : "Next"}</span></button>
      <button className="btn btn-ghost !px-3 !py-2" onClick={onStop}><ExitIcon /><span className="hidden sm:inline">End Chat</span></button>
      <button
        className="btn btn-ghost !p-2.5"
        type="button"
        aria-label={`Notification sound ${notificationSoundEnabled ? 'on' : 'off'}`}
        aria-pressed={notificationSoundEnabled}
        title={`Notification sound ${notificationSoundEnabled ? 'on' : 'off'}`}
        onClick={onToggleNotificationSound}
      >
        {notificationSoundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
      </button>
      <div className="relative" ref={ref}>
        <button className="btn btn-ghost !p-2.5" aria-label="More options" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><DotsIcon /></button>
        {menu && (
          <div className="absolute right-0 top-full z-20 mt-2 w-48 animate-pop rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#1a1626]">
            <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10" onClick={() => { setMenu(false); onReport(); }}>
              <FlagIcon /> Report stranger
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
