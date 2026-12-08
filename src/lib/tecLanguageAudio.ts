export interface LanguageAudioRequest {
  text: string;
  locale: string;
  rate?: number;
  voiceId?: string;
  onError?: () => void;
  onEnd?: () => void;
}

export interface LanguageAudioProvider {
  play: (request: LanguageAudioRequest) => boolean;
  stop: () => void;
  preload?: (request: LanguageAudioRequest) => Promise<boolean>;
}

interface PersistentAudioCache {
  match: (url: string) => Promise<Response | undefined>;
  put: (url: string, response: Response) => Promise<void>;
}

interface PersistentAudioElement {
  currentTime: number;
  playbackRate: number;
  onended: HTMLAudioElement['onended'];
  onerror: HTMLAudioElement['onerror'];
  pause: () => void;
  play: () => Promise<void> | void;
}

export interface PersistentMediaAudioDependencies {
  openCache?: () => Promise<PersistentAudioCache | undefined>;
  fetchAudio?: (url: string) => Promise<Response>;
  createAudio?: (source: string) => PersistentAudioElement;
  createObjectUrl?: (blob: Blob) => string;
  revokeObjectUrl?: (url: string) => void;
}

const AUTO_PLAY_KEY = 'tec-escola:tec-idiomas:audio-auto-play:v1';
const VOICE_KEY_PREFIX = 'tec-escola:tec-idiomas:audio-voice:v1:';
const RATE_KEY_PREFIX = 'tec-escola:tec-idiomas:audio-rate:v1:';

function normalizeAudioRate(rate: number): number {
  return Number.isFinite(rate) ? Math.min(2, Math.max(0.5, rate)) : 1;
}

export function getLanguageAudioRate(locale: string): number {
  try {
    if (typeof window === 'undefined') return 1;
    const stored = window.localStorage.getItem(`${RATE_KEY_PREFIX}${locale.toLowerCase()}`);
    return stored === null ? 1 : normalizeAudioRate(Number(stored));
  } catch {
    return 1;
  }
}

export function setLanguageAudioRate(locale: string, rate: number): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(`${RATE_KEY_PREFIX}${locale.toLowerCase()}`, String(normalizeAudioRate(rate)));
  } catch {
    // Playback remains available when local storage is unavailable.
  }
}

export interface LanguageAudioVoice {
  id: string;
  name: string;
  locale: string;
}

export function getLanguageAudioVoices(locale: string): LanguageAudioVoice[] {
  if (!supportsSpeechSynthesis()) return [];
  const language = locale.toLowerCase().split('-')[0];
  return window.speechSynthesis.getVoices()
    .filter((voice) => voice.lang.toLowerCase() === locale.toLowerCase() || voice.lang.toLowerCase().split('-')[0] === language)
    .map((voice) => ({ id: voice.voiceURI || voice.name, name: voice.name, locale: voice.lang }));
}

export function getLanguageAudioVoice(locale: string): string {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(`${VOICE_KEY_PREFIX}${locale.toLowerCase()}`) ?? '' : '';
  } catch {
    return '';
  }
}

export function setLanguageAudioVoice(locale: string, voiceId: string): void {
  try {
    if (typeof window === 'undefined') return;
    const key = `${VOICE_KEY_PREFIX}${locale.toLowerCase()}`;
    if (voiceId) window.localStorage.setItem(key, voiceId);
    else window.localStorage.removeItem(key);
  } catch {
    // Voice selection is an optional browser preference.
  }
}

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
  play({ text, locale, rate = 1, voiceId, onError, onEnd }) {
    if (!text.trim() || !supportsSpeechSynthesis()) return false;

    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    utterance.rate = Math.min(2, Math.max(0.5, rate));

    const language = locale.toLowerCase().split('-')[0];
    const voices = synthesis.getVoices();
    const preferredVoiceId = voiceId || getLanguageAudioVoice(locale);
    utterance.voice = voices.find((voice) => preferredVoiceId && (voice.voiceURI === preferredVoiceId || voice.name === preferredVoiceId))
      ?? voices.find((voice) => voice.lang.toLowerCase() === locale.toLowerCase())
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

const LANGUAGE_AUDIO_CACHE = 'tec-escola:tec-idiomas:audio-media:v1';

/**
 * Uses only URLs supplied by a reviewed asset manifest. Cache Storage contains public audio
 * responses; user text is never sent to an audio-generation service by this provider.
 */
export function createPersistentMediaLanguageAudioProvider(
  resolveAssetUrl: (request: LanguageAudioRequest) => string | null,
  dependencies: PersistentMediaAudioDependencies = {},
  fallback: LanguageAudioProvider = browserSpeechProvider,
): LanguageAudioProvider {
  const openCache = dependencies.openCache ?? (async () => {
    if (typeof caches === 'undefined') return undefined;
    try { return await caches.open(LANGUAGE_AUDIO_CACHE); } catch { return undefined; }
  });
  const fetchAudio = dependencies.fetchAudio ?? ((url: string) => fetch(url, { credentials: 'omit' }));
  const createAudio = dependencies.createAudio ?? ((source: string) => new Audio(source));
  const createObjectUrl = dependencies.createObjectUrl ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeObjectUrl = dependencies.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url));
  let playbackId = 0;
  let currentAudio: PersistentAudioElement | null = null;
  let currentObjectUrl = '';

  function clearMedia() {
    if (currentAudio) {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio = null;
    }
    if (currentObjectUrl) {
      revokeObjectUrl(currentObjectUrl);
      currentObjectUrl = '';
    }
  }

  async function loadResponse(url: string): Promise<Response> {
    const cache = await openCache();
    const cached = await cache?.match(url);
    if (cached) return cached;

    const response = await fetchAudio(url);
    if (!response.ok) throw new Error('Language audio asset request failed');
    if (cache) {
      try { await cache.put(url, response.clone()); } catch { /* Playback can proceed without persistent cache. */ }
    }
    return response;
  }

  function play({ text, ...request }: LanguageAudioRequest): boolean {
    if (!text.trim()) return false;
    const mediaRequest = { text, ...request, voiceId: request.voiceId || getLanguageAudioVoice(request.locale) };
    const url = resolveAssetUrl(mediaRequest);
    if (!url) return fallback.play({ text, ...request });

    playbackId += 1;
    const currentPlaybackId = playbackId;
    clearMedia();
    fallback.stop();
    const fullRequest = { text, ...request };
    const useFallback = () => {
      if (currentPlaybackId !== playbackId) return;
      clearMedia();
      if (!fallback.play(fullRequest)) fullRequest.onError?.();
    };

    void loadResponse(url).then(async (response) => {
      const blob = await response.blob();
      if (currentPlaybackId !== playbackId) return;
      currentObjectUrl = createObjectUrl(blob);
      const audio = createAudio(currentObjectUrl);
      audio.playbackRate = normalizeAudioRate(request.rate ?? 1);
      currentAudio = audio;
      audio.onended = () => {
        if (currentPlaybackId !== playbackId) return;
        clearMedia();
        fullRequest.onEnd?.();
      };
      audio.onerror = useFallback;
      try { await audio.play(); } catch { useFallback(); }
    }).catch(useFallback);
    return true;
  }

  return {
    play,
    stop() {
      playbackId += 1;
      clearMedia();
      fallback.stop();
    },
    async preload(request) {
      const url = resolveAssetUrl({ ...request, voiceId: request.voiceId || getLanguageAudioVoice(request.locale) });
      if (!url) return false;
      try {
        const response = await loadResponse(url);
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}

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
