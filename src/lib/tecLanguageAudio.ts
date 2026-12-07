export interface LanguageAudioRequest {
  text: string;
  locale: string;
  rate?: number;
  onError?: () => void;
  onEnd?: () => void;
}

export interface LanguageAudioProvider {
  play: (request: LanguageAudioRequest) => boolean;
  stop: () => void;
  preload?: (request: LanguageAudioRequest) => Promise<boolean>;
}

const AUTO_PLAY_KEY = 'tec-escola:tec-idiomas:audio-auto-play:v1';

export function getLanguageAudioAutoPlay(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(AUTO_PLAY_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLanguageAudioAutoPlay(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(AUTO_PLAY_KEY, String(enabled));
  } catch {
    // Audio preference is optional when storage is unavailable.
  }
}

function supportsSpeechSynthesis(): boolean {
  return typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && typeof SpeechSynthesisUtterance !== 'undefined';
}

const browserSpeechProvider: LanguageAudioProvider = {
  play({ text, locale, rate = 1, onError, onEnd }) {
    if (!text.trim() || !supportsSpeechSynthesis()) return false;

    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.rate = Math.min(2, Math.max(0.5, rate));

    const language = locale.toLowerCase().split('-')[0];
    const voices = synthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase())
      ?? voices.find((voice) => voice.lang.toLowerCase().split('-')[0] === language)
      ?? null;
    utterance.onerror = () => onError?.();
    utterance.onend = () => onEnd?.();

    try {
      synthesis.speak(utterance);
      return true;
    } catch {
      onError?.();
      return false;
    }
  },
  stop() {
    if (supportsSpeechSynthesis()) window.speechSynthesis.cancel();
  },
};

let activeProvider: LanguageAudioProvider = browserSpeechProvider;

export function configureLanguageAudioProvider(provider: LanguageAudioProvider): () => void {
  const previous = activeProvider;
  activeProvider = provider;
  return () => {
    if (activeProvider === provider) activeProvider = previous;
  };
}

export function languageAudioCacheKey({ text, locale, voiceId = 'default', mediaVersion = '1' }: {
  text: string;
  locale: string;
  voiceId?: string;
  mediaVersion?: string;
}): string {
  const normalizedText = text.normalize('NFC').trim().replace(/\s+/g, ' ');
  return [mediaVersion, locale.toLowerCase(), voiceId, normalizedText].map(encodeURIComponent).join(':');
}

export async function preloadLanguageAudio(request: LanguageAudioRequest): Promise<boolean> {
  return activeProvider.preload ? activeProvider.preload(request) : false;
}

export function stopLanguageAudio(): void {
  activeProvider.stop();
}

export function playLanguageAudio(request: LanguageAudioRequest): boolean {
  if (!request.text.trim()) return false;
  try {
    return activeProvider.play(request);
  } catch {
    request.onError?.();
    return false;
  }
}
