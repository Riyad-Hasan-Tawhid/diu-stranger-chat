'use client';
import { useEffect, useState } from 'react';
import type { MessageReply } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { useChat } from '@/hooks/useChat';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { MessageList } from '@/components/chat/MessageList';
import { MessageInput } from '@/components/chat/MessageInput';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { ReportModal } from '@/components/chat/ReportModal';
import { IdleView, SearchingView, EndedView } from '@/components/chat/Views';

export default function ChatPage() {
  const chat = useChat();
  const { status, start, next, stop, send, report, flash } = chat;
  const [reporting, setReporting] = useState(false);
  const [replyTo, setReplyTo] = useState<MessageReply | null>(null);

  // "Start Chatting" on the landing page links here with ?autostart=1.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      start();
      window.history.replaceState(null, '', '/chat');
    }
  }, [start]);

  useEffect(() => {
    if (status !== 'connected') setReplyTo(null);
  }, [status]);

  useEffect(() => {
    if (replyTo && !chat.messages.some((message) => message.id === replyTo.id)) setReplyTo(null);
  }, [chat.messages, replyTo]);

  const inConversation = status === 'connected' || status === 'partner_left'
    || status === 'partner_reconnecting' || status === 'reconnecting';
  const wasConnected = inConversation;
  const banner = chat.appConfig.maintenance
    ? 'Maintenance mode: new chats are paused.'
    : chat.appConfig.announcement || null;

  return (
    <div className="flex h-dvh flex-col">
      <Navbar minimal />
      {banner && <div className="bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">{banner}</div>}
      {(status === 'reconnecting' || (!chat.connected && status !== 'idle' && status !== 'ended')) && (
        <div className="bg-amber-500 px-4 py-1.5 text-center text-sm font-semibold text-white" role="status">Connection lost. Reconnecting…</div>
      )}

      <main className="relative mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col sm:my-4 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-slate-200/80 sm:bg-white/50 sm:shadow-sm dark:sm:border-white/10 dark:sm:bg-white/[0.03]">
        {status === 'idle' && (
          <IdleView online={chat.online} connected={chat.connected} disabled={chat.appConfig.maintenance} onStart={start} />
        )}
        {status === 'searching' && <SearchingView online={chat.online} onCancel={stop} />}
        {status === 'ended' && <EndedView reason={chat.endReason} blockedUntil={chat.blockedUntil} onStart={start} />}

        {wasConnected && (
          <>
            <ChatHeader
              status={status}
              connected={chat.connected}
              online={chat.online}
              onNext={next}
              onStop={stop}
              onReport={() => setReporting(true)}
              notificationSoundEnabled={chat.notificationSoundEnabled}
              onToggleNotificationSound={chat.toggleNotificationSound}
            />
            <MessageList
              messages={chat.messages}
              onReply={setReplyTo}
              onDeleteForMe={chat.deleteMessageForMe}
              onUnsendForEveryone={chat.unsendMessageForEveryone}
              footer={
                status === 'partner_left' && (
                  <div className="mx-auto mt-4 max-w-xs rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-white/10 dark:bg-white/5">
                    <p className="text-sm font-semibold">Stranger disconnected</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The chat has ended.</p>
                    <button className="btn btn-primary mt-3 w-full" onClick={next}>Find new stranger</button>
                  </div>
                )
              }
            />
            {chat.partnerTyping && status === 'connected' && <TypingIndicator />}
            <MessageInput
              disabled={status !== 'connected' || !chat.connected}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onSend={send}
              onTyping={chat.notifyTyping}
              onBlur={chat.stopTyping}
            />
          </>
        )}
      </main>

      {chat.notice && (
        <div className={`fixed bottom-24 left-1/2 z-40 -translate-x-1/2 animate-pop rounded-full px-4 py-2 text-sm font-medium shadow-lg ${chat.notice.tone === 'warn' ? 'bg-amber-500 text-white' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'}`} role="status">
          {chat.notice.text}
        </div>
      )}

      {reporting && (
        <ReportModal
          onSubmit={report}
          onClose={(sent) => {
            setReporting(false);
            if (sent) flash('Report sent. Thank you. You can press Next to move on.');
          }}
        />
      )}
    </div>
  );
}
