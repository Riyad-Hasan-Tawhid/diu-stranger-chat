'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { MessageInput } from '@/components/chat/MessageInput';
import { MessageList } from '@/components/chat/MessageList';
import { ReportModal } from '@/components/chat/ReportModal';
import { ExitIcon, SoundOffIcon, SoundOnIcon } from '@/components/chat/Icons';
import { useGroupChat } from '@/hooks/useGroupChat';
import { GROUP_LIMITS } from '@/lib/constants';
import type { MessageReply, ReportReason } from '@/lib/types';

export default function GroupChatPage() {
  const group = useGroupChat();
  const [reportingMessageId, setReportingMessageId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<MessageReply | null>(null);

  useEffect(() => {
    if (!group.joined) setReplyTo(null);
  }, [group.joined]);

  useEffect(() => {
    if (replyTo && !group.messages.some((message) => message.id === replyTo.id)) setReplyTo(null);
  }, [group.messages, replyTo]);

  const submitReport = (reason: ReportReason, detail: string) => (
    reportingMessageId ? group.reportMessage(reportingMessageId, reason, detail) : Promise.resolve({ ok: false })
  );

  return (
    <div className="flex h-dvh flex-col">
      <Navbar minimal />
      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-3 py-3 sm:my-4 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-slate-200/80 sm:bg-white/50 sm:px-0 sm:py-0 sm:shadow-sm dark:sm:border-white/10 dark:sm:bg-white/[0.03]">
        <div className="flex items-center gap-3 border-b border-slate-200/70 px-4 py-3 dark:border-white/10">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold">Public Group Chat</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400" role="status">
              {group.connected ? `${group.participants.length}/${GROUP_LIMITS.MAX_PARTICIPANTS} participants online` : 'Connecting to server…'}
              {group.strangerId && <span> · You are {group.strangerId}</span>}
            </p>
          </div>
          <button
            className="btn btn-ghost !p-2.5"
            type="button"
            aria-label={`Notification sound ${group.notificationSoundEnabled ? 'on' : 'off'}`}
            aria-pressed={group.notificationSoundEnabled}
            title={`Notification sound ${group.notificationSoundEnabled ? 'on' : 'off'}`}
            onClick={group.toggleNotificationSound}
          >
            {group.notificationSoundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
          </button>
          {group.joined ? (
            <button type="button" className="btn btn-ghost !px-3 !py-2" onClick={group.leave}>
              <ExitIcon /><span className="hidden sm:inline">Leave Group</span>
            </button>
          ) : (
            <Link href="/chat" className="btn btn-ghost !px-3 !py-2 text-xs sm:text-sm">Random Chat</Link>
          )}
        </div>

        <div className="border-b border-slate-200/70 px-4 py-2 dark:border-white/10">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Participants</p>
          {group.participants.length ? (
            <div className="scroll-thin flex gap-1.5 overflow-x-auto pb-1" aria-label="Group participants">
              {group.participants.map((participant) => (
                <span key={participant.strangerId} className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${participant.strangerId === group.strangerId ? 'bg-brand-100 text-brand-700 dark:bg-brand-400/15 dark:text-brand-200' : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300'}`}>
                  {participant.strangerId}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">No participants yet</p>
          )}
        </div>

        {group.notice && <p className="px-4 pt-2 text-sm text-amber-700 dark:text-amber-300" role="alert">{group.notice}</p>}

        {group.joined ? (
          <>
            {!group.canChat && (
              <p className="border-b border-slate-200/70 px-4 py-2 text-center text-xs text-slate-500 dark:border-white/10 dark:text-slate-400" role="status">
                Waiting for at least {GROUP_LIMITS.MIN_PARTICIPANTS} participants to start chatting ({group.participants.length}/{GROUP_LIMITS.MIN_PARTICIPANTS}).
              </p>
            )}
            <MessageList
              messages={group.messages}
              showSafetyNotice={false}
              onReply={setReplyTo}
              onDeleteForMe={group.deleteMessageForMe}
              onUnsendForEveryone={group.unsendMessageForEveryone}
              onReport={setReportingMessageId}
            />
            <MessageInput
              disabled={!group.connected || !group.canChat}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onSend={group.send}
              onTyping={() => {}}
              onBlur={() => {}}
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <h2 className="text-2xl font-extrabold tracking-tight">Join the conversation</h2>
            <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-300">
              Messages are shared with everyone in this group. Keep personal details private and use Report if needed.
              {' '}Chat starts when at least {GROUP_LIMITS.MIN_PARTICIPANTS} participants have joined and allows up to {GROUP_LIMITS.MAX_PARTICIPANTS}.
            </p>
            <button className="btn btn-primary mt-6 !px-7 !py-3" type="button" onClick={group.join} disabled={!group.connected || group.joining || group.groupFull}>
              {group.joining ? 'Joining…' : group.groupFull ? 'Group Full' : 'Join Group Chat'}
            </button>
            {group.groupFull && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300" role="status">All {GROUP_LIMITS.MAX_PARTICIPANTS} places are currently occupied.</p>}
            <p className="mt-3 text-xs text-slate-500">{group.participants.length}/{GROUP_LIMITS.MAX_PARTICIPANTS} participants online</p>
          </div>
        )}
      </main>

      {reportingMessageId && (
        <ReportModal
          onSubmit={submitReport}
          onClose={() => setReportingMessageId(null)}
        />
      )}
    </div>
  );
}
