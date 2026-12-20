'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'dsc_notification_sound';

export function useNotificationSound(onError: (message: string) => void) {
  const [enabled, setEnabled] = useState(true);
  const enabledRef = useRef(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onErrorRef = useRef(onError);
  const playbackErrorReported = useRef(false);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    try {
      const savedPreference = localStorage.getItem(STORAGE_KEY);
      if (savedPreference === 'true' || savedPreference === 'false') {
        const isEnabled = savedPreference === 'true';
        enabledRef.current = isEnabled;
        setEnabled(isEnabled);
      }
    } catch {
      onErrorRef.current('Could not load your notification sound preference.');
    }

    const audio = new Audio('/message-notification.mp3');
    audio.preload = 'auto';
    audioRef.current = audio;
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
      audioRef.current = null;
    };
  }, []);

  const toggle = useCallback(() => {
    const isEnabled = !enabledRef.current;
    enabledRef.current = isEnabled;
    setEnabled(isEnabled);
    try {
      localStorage.setItem(STORAGE_KEY, String(isEnabled));
    } catch {
      onErrorRef.current('Could not save your notification sound preference.');
    }
  }, []);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!enabledRef.current || !audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      if (!playbackErrorReported.current) {
        playbackErrorReported.current = true;
        onErrorRef.current('Notification sound could not be played. Check your browser audio settings.');
      }
    });
  }, []);

  return { enabled, toggle, play };
}
