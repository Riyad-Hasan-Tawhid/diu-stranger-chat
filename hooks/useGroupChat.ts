'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { connectSocket, getSocket, requireSocket } from '@/lib/socketClient';
import { EVENTS, ERROR_CODES, GROUP_LIMITS, LIMITS } from '@/lib/constants';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import type { ChatMessage, MessageReply, ReportReason, ReportResult } from '@/lib/types';

const MAX_MESSAGES = 500;

export function useGroupChat() {
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [strangerId, setStrangerId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Array<{ strangerId: string }>>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const {
    enabled: notificationSoundEnabled,
    toggle: toggleNotificationSound,
    play: playNotificationSound,
  } = useNotificationSound(setNotice);
  const wantsJoin = useRef(false);
  const disconnected = useRef(false);
  const strangerIdRef = useRef<string | null>(null);
  const canChat = joined && participants.length >= GROUP_LIMITS.MIN_PARTICIPANTS;
  const groupFull = participants.length >= GROUP_LIMITS.MAX_PARTICIPANTS;

  const joinOnSocket = useCallback((socket: NonNullable<ReturnType<typeof getSocket>>) => {
    if (!wantsJoin.current || !socket.connected) return;
    setJoining(true);
    void socket.timeout(8000).emitWithAck(EVENTS.GROUP_JOIN).then((response) => {
      if (!response?.ok) {
        wantsJoin.current = false;
        setJoining(false);
        setNotice(response?.error === ERROR_CODES.GROUP_FULL
          ? `The group is full. Maximum ${GROUP_LIMITS.MAX_PARTICIPANTS} participants.`
          : 'Could not join the group. Please try again.');
      }
    }).catch(() => {
      if (wantsJoin.current) {
        setJoining(false);
        setNotice('Could not join the group. Please try again.');
      }
    });
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const onConnect = () => {
      setConnected(true);
      if (disconnected.current && !socket.recovered) {
        setMessages([]);
        strangerIdRef.current = null;
      }
      disconnected.current = false;
      joinOnSocket(socket);
    };
    const onDisconnect = () => {
      disconnected.current = true;
      setConnected(false);
      setJoining(wantsJoin.current);
      setJoined(false);
      setStrangerId(null);
      setParticipants([]);
    };
    const onJoined = ({ strangerId: assignedId }: { strangerId: string }) => {
      if (!wantsJoin.current) return;
      strangerIdRef.current = assignedId;
      setStrangerId(assignedId);
      setJoined(true);
      setJoining(false);
      setNotice(null);
    };
    const onParticipants = ({ participants: nextParticipants }: { participants: Array<{ strangerId: string }> }) => {
      setParticipants(nextParticipants);
    };
    const onMessage = (message: {
      id: string;
      strangerId: string;
      text: string;
      ts: number;
      replyTo?: { id: string; text: string; strangerId: string };
    }) => {
      if (!wantsJoin.current) return;
      const mine = message.strangerId === strangerIdRef.current;
      if (!mine) playNotificationSound();
      const replyTo: MessageReply | undefined = message.replyTo && {
        id: message.replyTo.id,
        text: message.replyTo.text,
        from: message.replyTo.strangerId === strangerIdRef.current ? 'me' : 'stranger',
        strangerId: message.replyTo.strangerId,
      };
      setMessages((previous) => [
        ...previous,
        { id: message.id, from: mine ? 'me' as const : 'stranger' as const, strangerId: message.strangerId, text: message.text, ts: message.ts, replyTo, state: mine ? 'sent' as const : undefined },
      ].slice(-MAX_MESSAGES));
    };
    const onSystem = (message: { id: string; text: string; ts: number }) => {
      if (!wantsJoin.current) return;
      setMessages((previous) => [...previous, { ...message, from: 'stranger' as const, system: true }].slice(-MAX_MESSAGES));
    };
    const onMessageUnsent = ({ id }: { id: string }) => {
      setMessages((previous) => previous
        .filter((message) => message.id !== id)
        .map((message) => message.replyTo?.id === id
          ? { ...message, replyTo: { ...message.replyTo, text: 'Message unsent' } }
          : message));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(EVENTS.GROUP_JOINED, onJoined);
    socket.on(EVENTS.GROUP_PARTICIPANTS, onParticipants);
    socket.on(EVENTS.GROUP_MESSAGE, onMessage);
    socket.on(EVENTS.GROUP_SYSTEM, onSystem);
    socket.on(EVENTS.GROUP_MESSAGE_UNSENT, onMessageUnsent);
    setConnected(socket.connected);
    connectSocket(socket);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(EVENTS.GROUP_JOINED, onJoined);
      socket.off(EVENTS.GROUP_PARTICIPANTS, onParticipants);
      socket.off(EVENTS.GROUP_MESSAGE, onMessage);
      socket.off(EVENTS.GROUP_SYSTEM, onSystem);
      socket.off(EVENTS.GROUP_MESSAGE_UNSENT, onMessageUnsent);
      if (wantsJoin.current && socket.connected) socket.emit(EVENTS.GROUP_LEAVE);
      wantsJoin.current = false;
    };
  }, [joinOnSocket, playNotificationSound]);

  const join = useCallback(() => {
    const socket = requireSocket();
    if (wantsJoin.current) return;
    wantsJoin.current = true;
    setMessages([]);
    setNotice(null);
    if (socket.connected) joinOnSocket(socket);
    else {
      setJoining(true);
      connectSocket(socket);
    }
  }, [joinOnSocket]);

  const leave = useCallback(() => {
    const socket = requireSocket();
    wantsJoin.current = false;
    setJoining(false);
    setJoined(false);
    setStrangerId(null);
    strangerIdRef.current = null;
    setParticipants([]);
    setMessages([]);
    if (socket.connected) {
      void socket.timeout(8000).emitWithAck(EVENTS.GROUP_LEAVE).catch(() => {
        setNotice('Could not leave the group cleanly. Disconnect and reconnect to leave.');
      });
    }
  }, []);

  const send = useCallback((raw: string, replyTo?: MessageReply) => {
    const text = raw.trim();
    if (!text || !canChat || !requireSocket().connected) return false;
    if ([...text].length > LIMITS.MAX_MESSAGE_LENGTH) return false;
    const socket = requireSocket();
    void socket.timeout(8000).emitWithAck(EVENTS.GROUP_MESSAGE_SEND, { text, replyToId: replyTo?.id }).then((response) => {
      if (!response?.ok) {
        if (response?.error === ERROR_CODES.RATE_LIMITED) setNotice('You are sending messages too quickly.');
        else if (response?.error === ERROR_CODES.DUPLICATE_MESSAGE) setNotice('Please do not repeat the same message.');
        else if (response?.error === ERROR_CODES.MESSAGE_NOT_FOUND) setNotice('The message you are replying to is no longer available.');
        else if (response?.error === ERROR_CODES.GROUP_NOT_READY) setNotice(`Group chat starts when at least ${GROUP_LIMITS.MIN_PARTICIPANTS} participants have joined.`);
        else setNotice('Message could not be sent.');
      }
    }).catch(() => setNotice('Message could not be sent.'));
    return true;
  }, [canChat]);

  const deleteMessageForMe = useCallback((id: string) => {
    setMessages((previous) => previous
      .filter((message) => message.id !== id)
      .map((message) => message.replyTo?.id === id
        ? { ...message, replyTo: { ...message.replyTo, text: 'Message deleted' } }
        : message));
  }, []);

  const unsendMessageForEveryone = useCallback((id: string) => {
    const socket = requireSocket();
    void socket.timeout(8000).emitWithAck(EVENTS.GROUP_MESSAGE_UNSEND, { id }).then((response) => {
      if (!response?.ok) setNotice('Message could not be unsent.');
    }).catch(() => setNotice('Message could not be unsent.'));
  }, []);

  const reportMessage = useCallback((messageId: string, reason: ReportReason, detail: string): Promise<ReportResult> => {
    return requireSocket().timeout(8000).emitWithAck(EVENTS.REPORT, { messageId, reason, detail }).catch(() => ({ ok: false }));
  }, []);

  return {
    connected,
    joined,
    joining,
    strangerId,
    participants,
    canChat,
    groupFull,
    messages,
    notice,
    notificationSoundEnabled,
    toggleNotificationSound,
    join,
    leave,
    send,
    deleteMessageForMe,
    unsendMessageForEveryone,
    reportMessage,
  };
}
