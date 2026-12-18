import { Capacitor, PluginListenerHandle, registerPlugin } from '@capacitor/core';

export type VoiceSessionStatus = 'idle' | 'listening' | 'muted' | 'processing' | 'error';

export interface VoiceStatePayload {
  listening: boolean;
  muted: boolean;
  status: VoiceSessionStatus;
  error?: string;
}

interface NativeAgentVoicePlugin {
  startListening(options?: { locale?: string }): Promise<{ started: boolean }>;
  stopListening(options?: { reason?: string }): Promise<void>;
  setMuted(options: { muted: boolean }): Promise<void>;
  addListener(
    eventName: 'voiceState',
    listenerFunc: (data: VoiceStatePayload) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'voicePartial',
    listenerFunc: (data: { text: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'voiceResult',
    listenerFunc: (data: { text: string }) => void
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'voiceStoppedByUser',
    listenerFunc: (data: { reason: string }) => void
  ): Promise<PluginListenerHandle>;
}

const NativeAgentVoice = registerPlugin<NativeAgentVoicePlugin>('AgentVoice');

const STOP_PHRASES = [
  'থামো',
  'বন্ধ করো',
  'ভয়েস বন্ধ',
  'ভয়েস বন্ধ',
  'স্টপ',
  'stop voice',
  'stop listening',
  'stop',
  'cancel voice',
];

const SILENCE_TIMEOUT_MS = 28_000;

export function isVoiceStopPhrase(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return false;
  return STOP_PHRASES.some((phrase) => lower === phrase || lower.includes(phrase));
}

export interface AgentVoiceCallbacks {
  onStateChange: (state: VoiceStatePayload) => void;
  onPartialTranscript: (text: string) => void;
  onFinalTranscript: (text: string) => void;
  onStopped: (reason: string) => void;
}

interface WebSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface WebSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => WebSpeechRecognition;

function getWebSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

class AgentVoiceController {
  private nativeListeners: PluginListenerHandle[] = [];
  private webRecognition: WebSpeechRecognition | null = null;
  private webListening = false;
  private webMuted = false;
  private silenceTimer: number | null = null;
  private callbacks: AgentVoiceCallbacks | null = null;

  private isNativeAndroid(): boolean {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  }

  private clearSilenceTimer() {
    if (this.silenceTimer !== null) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  private bumpSilenceTimer() {
    this.clearSilenceTimer();
    this.silenceTimer = window.setTimeout(() => {
      void this.stop('timeout');
    }, SILENCE_TIMEOUT_MS);
  }

  private async cleanupNativeListeners() {
    const handles = [...this.nativeListeners];
    this.nativeListeners = [];
    for (const h of handles) {
      try {
        await h.remove();
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  async start(callbacks: AgentVoiceCallbacks, locale = 'bn-BD'): Promise<void> {
    await this.stop('restart', true);
    this.callbacks = callbacks;

    if (this.isNativeAndroid()) {
      this.nativeListeners.push(
        await NativeAgentVoice.addListener('voiceState', (payload) => {
          this.callbacks?.onStateChange(payload);
        }),
        await NativeAgentVoice.addListener('voicePartial', (payload) => {
          this.callbacks?.onPartialTranscript(payload.text || '');
        }),
        await NativeAgentVoice.addListener('voiceResult', (payload) => {
          const text = (payload.text || '').trim();
          if (!text) return;
          if (isVoiceStopPhrase(text)) {
            void this.stop('stop_phrase');
            return;
          }
          this.callbacks?.onFinalTranscript(text);
        }),
        await NativeAgentVoice.addListener('voiceStoppedByUser', (payload) => {
          void this.cleanupNativeListeners();
          this.callbacks?.onStateChange({ listening: false, muted: false, status: 'idle' });
          this.callbacks?.onStopped(payload.reason || 'user');
        })
      );

      await NativeAgentVoice.startListening({ locale });
      return;
    }

    const Ctor = getWebSpeechCtor();
    if (!Ctor) {
      const msg =
        'এই ব্রাউজারে লাইভ ভয়েস রিকগনিশন সাপোর্ট নেই। Android APK বা Chrome-এ ব্যবহার করুন।';
      callbacks.onStateChange({ listening: false, muted: false, status: 'error', error: msg });
      throw new Error(msg);
    }

    this.webListening = true;
    this.webMuted = false;
    this.bumpSilenceTimer();
    this.startWebRecognitionInstance(Ctor, locale);
    callbacks.onStateChange({ listening: true, muted: false, status: 'listening' });
  }

  private startWebRecognitionInstance(Ctor: SpeechRecognitionCtor, locale: string) {
    if (!this.webListening || this.webMuted) return;

    const rec = new Ctor();
    rec.lang = locale;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      if (!this.webListening || this.webMuted) return;
      this.bumpSilenceTimer();

      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interim += `${transcript} `;
        }
      }

      if (interim.trim()) {
        this.callbacks?.onPartialTranscript(interim.trim());
      }

      const cleanFinal = finalChunk.trim();
      if (cleanFinal) {
        this.callbacks?.onPartialTranscript('');
        if (isVoiceStopPhrase(cleanFinal)) {
          void this.stop('stop_phrase');
          return;
        }
        this.callbacks?.onFinalTranscript(cleanFinal);
      }
    };

    rec.onerror = (event) => {
      if (!this.webListening || this.webMuted) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        const msg = 'মাইক্রোফোন অনুমতি দেওয়া হয়নি। ব্রাউজার বা অ্যাপ পারমিশন চালু করুন।';
        this.callbacks?.onStateChange({ listening: false, muted: false, status: 'error', error: msg });
        void this.stop('permission_denied');
      }
    };

    rec.onend = () => {
      if (this.webListening && !this.webMuted) {
        window.setTimeout(() => {
          if (this.webListening && !this.webMuted) {
            try {
              this.startWebRecognitionInstance(Ctor, locale);
            } catch {
              void this.stop('ended');
            }
          }
        }, 250);
      }
    };

    this.webRecognition = rec;
    rec.start();
  }

  async setMuted(muted: boolean): Promise<void> {
    if (this.isNativeAndroid()) {
      await NativeAgentVoice.setMuted({ muted });
      return;
    }

    if (!this.webListening) return;
    this.webMuted = muted;
    if (muted) {
      this.clearSilenceTimer();
      try {
        this.webRecognition?.stop();
      } catch {
        // Ignore stop failure
      }
      this.webRecognition = null;
      this.callbacks?.onStateChange({ listening: true, muted: true, status: 'muted' });
    } else {
      const Ctor = getWebSpeechCtor();
      if (Ctor) {
        this.bumpSilenceTimer();
        this.startWebRecognitionInstance(Ctor, 'bn-BD');
        this.callbacks?.onStateChange({ listening: true, muted: false, status: 'listening' });
      }
    }
  }

  async stop(reason = 'user', silent = false): Promise<void> {
    this.clearSilenceTimer();
    this.webListening = false;
    this.webMuted = false;

    if (this.webRecognition) {
      try {
        this.webRecognition.onend = null;
        this.webRecognition.abort();
      } catch {
        // Ignore abort failure
      }
      this.webRecognition = null;
    }

    if (this.isNativeAndroid()) {
      try {
        await NativeAgentVoice.stopListening({ reason });
      } catch {
        // Ignore native stop failure if already idle
      }
      await this.cleanupNativeListeners();
    }

    if (!silent) {
      this.callbacks?.onStateChange({ listening: false, muted: false, status: 'idle' });
      this.callbacks?.onStopped(reason);
    }
  }
}

export const agentVoiceController = new AgentVoiceController();
