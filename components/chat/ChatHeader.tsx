'use client';
import { ExitIcon, SkipIcon, SoundOffIcon, SoundOnIcon } from './Icons';
import type { ChatStatus } from '@/lib/types';

interface ChatHeaderProps {
  status: ChatStatus;
  connected: boolean;
  online: number | null;
  onNext: () => void;
  onStop: () => void;
  notificationSoundEnabled: boolean;
  onToggleNotificationSound: () => void;
}

export function ChatHeader({ status, connected, online, onNext, onStop, notificationSoundEnabled, onToggleNotificationSound }: ChatHeaderProps) {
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
    </div>
  );
}
