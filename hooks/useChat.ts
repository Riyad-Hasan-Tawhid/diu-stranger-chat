'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket, requireSocket } from '@/lib/socketClient';
import { EVENTS, ERROR_CODES, LIMITS } from '@/lib/constants';
import type { ChatMessage, ChatStatus, EndReason, Notice, PublicConfig, ReportReason, ReportResult } from '@/lib/types';

const MAX_MESSAGES = 500;
let localId = 0;
type SearchEvent = typeof EVENTS.FIND | typeof EVENTS.NEXT;

/**
 * Client state machine. The server is the source of truth: the client only
 * reacts to events and never decides who is matched with whom.
 * status: idle | searching | connected | partner_left | reconnecting | ended
 */
export function useChat() {
  const [status, setStatusState] = useState<ChatStatus>('idle');
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState(true);
  const [endReason, setEndReason] = useState<EndReason>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [online, setOnline] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [appConfig, setAppConfig] = useState<PublicConfig>({ maintenance: false, announcement: '' });
  const [notice, setNotice] = useState<Notice | null>(null);

  const statusRef = useRef<ChatStatus>('idle');
  const pendingStart = useRef(false);
  const resumeFrom = useRef<ChatStatus | null>(null);
  const typingOffTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const partnerTypingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingSeenIds = useRef(new Set<string>());
  const typingSent = useRef(false);
  const lastTypingEmit = useRef(0);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notificationSoundEnabledRef = useRef(true);
  const notificationAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioErrorReported = useRef(false);

  const setStatus = useCallback((s: ChatStatus) => {
    statusRef.current = s;
    setStatusState(s);
  }, []);

  const flash = useCallback((text: string, tone: Notice['tone'] = 'info') => {
    setNotice({ text, tone, id: ++localId });
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
  }, []);

  useEffect(() => {
    try {
      const savedPreference = localStorage.getItem('dsc_notification_sound');
      if (savedPreference === 'true' || savedPreference === 'false') {
        const enabled = savedPreference === 'true';
        notificationSoundEnabledRef.current = enabled;
        setNotificationSoundEnabled(enabled);
      }
    } catch {
      flash('Could not load your notification sound preference.', 'warn');
    }

    const audio = new Audio('/message-notification.mp3');
    audio.preload = 'auto';
    notificationAudioRef.current = audio;
    audio.load();

    const unlockAudio = () => {
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('keydown', unlockAudio);
      audio.muted = true;
      const playback = audio.play();
      if (playback) {
        void playback.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
        }).catch(() => {
          audio.muted = false;
        });
      } else {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }
    };
    document.addEventListener('pointerdown', unlockAudio);
    document.addEventListener('keydown', unlockAudio);

    return () => {
      document.removeEventListener('pointerdown', unlockAudio);
      document.removeEventListener('keydown', unlockAudio);
      audio.pause();
      notificationAudioRef.current = null;
    };
  }, [flash]);

  const resetConversation = useCallback(() => {
    setMessages([]);
    setPartnerTyping(false);
    pendingSeenIds.current.clear();
    clearTimeout(partnerTypingTimer.current);
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const markVisibleMessagesSeen = () => {
      if (document.visibilityState !== 'visible' || !socket.connected) return;
      for (const id of pendingSeenIds.current) socket.emit(EVENTS.SEEN, { id });
      pendingSeenIds.current.clear();
    };
    const onConnect = () => {
      setConnected(true);
      markVisibleMessagesSeen();
      if (pendingStart.current) {
        pendingStart.current = false;
        socket.emit(EVENTS.FIND);
        return;
      }
      const prev = resumeFrom.current;
      resumeFrom.current = null;
      if (prev === 'searching') {
        socket.emit(EVENTS.FIND); // we were only searching: just search again
      } else if (prev === 'connected' || prev === 'partner_left') {
        setEndReason('connection_lost'); // the old room is gone for good
        setStatus('ended');
      }
    };
    const onDisconnect = (reason: string) => {
      setConnected(false);
      setPartnerTyping(false);
      const s = statusRef.current;
      if (s === 'searching' || s === 'connected' || s === 'partner_left') {
        resumeFrom.current = s;
        if (reason === 'io server disconnect') {
          resumeFrom.current = null;
          setEndReason((r) => r || 'connection_lost');
          setStatus('ended');
        } else {
          setStatus('reconnecting');
        }
      }
    };
    const onSearching = () => {
      resetConversation();
      setStatus('searching');
    };
    const onMatched = () => {
      resetConversation();
      setStatus('connected');
    };
    const onMessage = (m: { id: string; text: string; ts: number }) => {
      if (statusRef.current !== 'connected') return;
      if (notificationSoundEnabledRef.current && notificationAudioRef.current) {
        const audio = notificationAudioRef.current;
        audio.currentTime = 0;
        void audio.play().catch(() => {
          if (!audioErrorReported.current) {
            audioErrorReported.current = true;
            flash('Notification sound could not be played. Check your browser audio settings.', 'warn');
          }
        });
      }
      clearTimeout(partnerTypingTimer.current);
      setPartnerTyping(false);
      setMessages((prev) => [...prev, { id: m.id, from: 'stranger' as const, text: m.text, ts: m.ts }].slice(-MAX_MESSAGES));
      pendingSeenIds.current.add(m.id);
      requestAnimationFrame(markVisibleMessagesSeen);
    };
    const onSeen = ({ id }: { id: string }) => {
      setMessages((prev) => prev.map((message) =>
        message.id === id && message.from === 'me' ? { ...message, state: 'seen' } : message
      ));
    };
    const onTyping = ({ isTyping }: { isTyping: boolean }) => {
      if (statusRef.current !== 'connected') return;
      setPartnerTyping(!!isTyping);
      clearTimeout(partnerTypingTimer.current);
      if (isTyping) partnerTypingTimer.current = setTimeout(() => setPartnerTyping(false), 6000);
    };
    const onPartnerLeft = () => {
      setPartnerTyping(false);
      setStatus('partner_left');
    };
    const onStopped = ({ reason }: { reason: 'stopped' | 'timeout' }) => {
      setEndReason(reason || 'stopped');
      setStatus('ended');
    };
    const onBlocked = ({ until }: { until: number; reason: string }) => {
      setBlockedUntil(until);
      setEndReason('blocked');
      setStatus('ended');
    };
    const onError = ({ code }: { code: string; retryAfterMs?: number }) => {
      if (code === ERROR_CODES.RATE_LIMITED) flash('You are going too fast. Please slow down.', 'warn');
      else if (code === ERROR_CODES.MAINTENANCE) {
        setStatus('idle');
        flash('We are in maintenance mode. Please try again soon.', 'warn');
      } else flash('Something went wrong. Please try again.', 'warn');
    };
    const onOnline = ({ count }: { count: number }) => setOnline(count);
    const onConfig = (config: PublicConfig) => setAppConfig(config);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(EVENTS.SEARCHING, onSearching);
    socket.on(EVENTS.MATCHED, onMatched);
    socket.on(EVENTS.MESSAGE, onMessage);
    socket.on(EVENTS.SEEN, onSeen);
    socket.on(EVENTS.TYPING, onTyping);
    socket.on(EVENTS.PARTNER_LEFT, onPartnerLeft);
    socket.on(EVENTS.STOPPED, onStopped);
    socket.on(EVENTS.BLOCKED, onBlocked);
    socket.on(EVENTS.ERROR, onError);
    socket.on(EVENTS.ONLINE, onOnline);
    socket.on(EVENTS.CONFIG, onConfig);
    document.addEventListener('visibilitychange', markVisibleMessagesSeen);
    setConnected(socket.connected);
    if (!socket.connected) socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(EVENTS.SEARCHING, onSearching);
      socket.off(EVENTS.MATCHED, onMatched);
      socket.off(EVENTS.MESSAGE, onMessage);
      socket.off(EVENTS.SEEN, onSeen);
      socket.off(EVENTS.TYPING, onTyping);
      socket.off(EVENTS.PARTNER_LEFT, onPartnerLeft);
      socket.off(EVENTS.STOPPED, onStopped);
      socket.off(EVENTS.BLOCKED, onBlocked);
      socket.off(EVENTS.ERROR, onError);
      socket.off(EVENTS.ONLINE, onOnline);
      socket.off(EVENTS.CONFIG, onConfig);
      document.removeEventListener('visibilitychange', markVisibleMessagesSeen);
      // Leaving the page ends any active search/chat.
      if (socket.connected && ['searching', 'connected', 'partner_left'].includes(statusRef.current)) {
        socket.emit(EVENTS.STOP);
      }
      pendingStart.current = false;
      statusRef.current = 'idle';
      if (typingOffTimer.current) clearTimeout(typingOffTimer.current);
      if (partnerTypingTimer.current) clearTimeout(partnerTypingTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, [flash, resetConversation, setStatus]);

  const begin = useCallback(
    (event: SearchEvent) => {
      const socket = requireSocket();
      resetConversation();
      setEndReason(null);
      setBlockedUntil(0);
      setStatus('searching');
      if (socket.connected) socket.emit(event);
      else {
        pendingStart.current = true;
        socket.connect();
      }
    },
    [resetConversation, setStatus]
  );

  const start = useCallback(() => begin(EVENTS.FIND), [begin]);
  const next = useCallback(() => begin(EVENTS.NEXT), [begin]);

  const stop = useCallback(() => {
    const socket = requireSocket();
    pendingStart.current = false;
    if (socket.connected) socket.emit(EVENTS.STOP);
    setEndReason('stopped');
    setStatus('ended');
    setPartnerTyping(false);
  }, [setStatus]);

  const toggleNotificationSound = useCallback(() => {
    const enabled = !notificationSoundEnabledRef.current;
    notificationSoundEnabledRef.current = enabled;
    setNotificationSoundEnabled(enabled);
    try {
      localStorage.setItem('dsc_notification_sound', String(enabled));
    } catch {
      flash('Could not save your notification sound preference.', 'warn');
    }
  }, [flash]);

  const setTypingOff = useCallback(() => {
    if (typingOffTimer.current) clearTimeout(typingOffTimer.current);
    if (typingSent.current) {
      typingSent.current = false;
      requireSocket().emit(EVENTS.TYPING, { isTyping: false });
    }
  }, []);

  const notifyTyping = useCallback(() => {
    const socket = requireSocket();
    if (statusRef.current !== 'connected' || !socket.connected) return;
    const now = Date.now();
    if (!typingSent.current || now - lastTypingEmit.current > 2500) {
      typingSent.current = true;
      lastTypingEmit.current = now;
      socket.emit(EVENTS.TYPING, { isTyping: true });
    }
    if (typingOffTimer.current) clearTimeout(typingOffTimer.current);
    typingOffTimer.current = setTimeout(setTypingOff, 4500);
  }, [setTypingOff]);

  const send = useCallback(
    (raw: string) => {
      const socket = requireSocket();
      const text = raw.trim();
      if (!text || statusRef.current !== 'connected' || !socket.connected) return false;
      if ([...text].length > LIMITS.MAX_MESSAGE_LENGTH) return false;
      setTypingOff();
      const id = crypto.randomUUID();
      const ts = Date.now();
      setMessages((prev) => [...prev, { id, from: 'me' as const, text, ts, state: 'sending' as const }].slice(-MAX_MESSAGES));
      const patch = (state: 'sent' | 'failed') => setMessages((prev) => prev.map((message) =>
        message.id === id
          ? { ...message, state: message.state === 'seen' && state === 'sent' ? 'seen' : state }
          : message
      ));
      void socket.timeout(8000).emitWithAck(EVENTS.MESSAGE, { id, text }).then((res) => {
        if (!res?.ok) {
          patch('failed');
          if (res?.error === ERROR_CODES.RATE_LIMITED) flash('Too fast. Message not sent.', 'warn');
          else if (res?.error === ERROR_CODES.DUPLICATE_MESSAGE) flash('Please do not repeat the same message.', 'warn');
          else if (res?.error === ERROR_CODES.NOT_IN_CHAT) flash('The chat has already ended.', 'warn');
          else flash('Message could not be sent.', 'warn');
        } else patch('sent');
      }).catch(() => {
        patch('failed');
        flash('Message could not be sent.', 'warn');
      });
      return true;
    },
    [flash, setTypingOff]
  );

  const report = useCallback((reason: ReportReason, detail: string): Promise<ReportResult> => {
    const socket = requireSocket();
    return socket.timeout(8000).emitWithAck(EVENTS.REPORT, { reason, detail }).catch(() => ({ ok: false }));
  }, []);

  return {
    status,
    endReason,
    messages,
    partnerTyping,
    online,
    connected,
    blockedUntil,
    appConfig,
    notice,
    notificationSoundEnabled,
    toggleNotificationSound,
    flash,
    start,
    next,
    stop,
    send,
    notifyTyping,
    stopTyping: setTypingOff,
    report,
  };
}
