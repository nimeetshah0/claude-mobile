import { useState, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { initWhisper, WhisperContext } from 'whisper.rn';

interface UseSpeechRecognitionOptions {
  onResult: (text: string) => void;
}

let whisperPromise: Promise<WhisperContext> | null = null;

function getWhisperContext(): Promise<WhisperContext> {
  if (!whisperPromise) {
    whisperPromise = initWhisper({
      filePath: require('../assets/models/ggml-base.en.bin'),
      useGpu: Platform.OS === 'ios',
    }).catch((err) => {
      whisperPromise = null;
      throw err;
    });
  }
  return whisperPromise;
}

export function useSpeechRecognition({ onResult }: UseSpeechRecognitionOptions) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const stopRef = useRef<(() => Promise<void>) | null>(null);
  const busyRef = useRef(false);
  const latestTextRef = useRef('');

  const start = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const ctx = await getWhisperContext();
      const { stop, subscribe } = await ctx.transcribeRealtime({
        language: 'en',
        realtimeAudioSec: 60,
        realtimeAudioSliceSec: 25,
      });

      stopRef.current = stop;
      latestTextRef.current = '';
      setIsListening(true);

      subscribe((event) => {
        if (event.error) {
          // -999 is iOS cancellation (user tapped stop) — not a real error
          if (!event.error.includes('-999')) {
            console.warn('Whisper realtime error:', event.error);
          }
          // Deliver whatever text we accumulated
          const pending = latestTextRef.current;
          latestTextRef.current = '';
          setTranscript('');
          setIsListening(false);
          stopRef.current = null;
          busyRef.current = false;
          if (pending) {
            onResultRef.current(pending);
          }
          return;
        }

        const text = event.data?.result?.trim() ?? '';

        if (event.isCapturing) {
          latestTextRef.current = text;
          setTranscript(text);
        } else {
          latestTextRef.current = '';
          setTranscript('');
          if (text) {
            onResultRef.current(text);
          }
          busyRef.current = false;
          setIsListening(false);
          stopRef.current = null;
        }
      });
    } catch (err) {
      console.warn('Failed to start whisper realtime:', err);
      busyRef.current = false;
      setIsListening(false);
    }
  }, []);

  const stop = useCallback(async () => {
    if (stopRef.current) {
      await stopRef.current();
      stopRef.current = null;
      busyRef.current = false;
    }
  }, []);

  const cancel = useCallback(async () => {
    latestTextRef.current = '';
    if (stopRef.current) {
      await stopRef.current();
      stopRef.current = null;
    }
    busyRef.current = false;
    setIsListening(false);
    setTranscript('');
  }, []);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  return { isListening, transcript, toggle, cancel };
}
