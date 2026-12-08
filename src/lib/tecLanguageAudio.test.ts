// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { configureLanguageAudioProvider, createPersistentMediaLanguageAudioProvider, getLanguageAudioAutoPlay, getLanguageAudioRate, getLanguageAudioVoice, getLanguageAudioVoices, languageAudioCacheKey, playLanguageAudio, preloadLanguageAudio, setLanguageAudioAutoPlay, setLanguageAudioRate, setLanguageAudioVoice, stopLanguageAudio } from './tecLanguageAudio';

class MockUtterance {
  lang = '';
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  onerror: (() => void) | null = null;
  onend: (() => void) | null = null;

  constructor(readonly text: string) {}
}

const originalUtterance = globalThis.SpeechSynthesisUtterance;

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: originalUtterance });
});

describe('Tec Idiomas audio provider', () => {
  it('preloads licensed public audio into persistent cache and plays the cached asset', async () => {
    const url = '/language-audio/en-us/hello.mp3';
    let response: Response;
    response = {
      ok: true,
      clone: () => response,
      blob: async () => ({} as Blob),
    } as Response;
    let cachedResponse: Response | undefined;
    const cache = {
      match: vi.fn(async () => cachedResponse),
      put: vi.fn(async (_url: string, value: Response) => { cachedResponse = value; }),
    };
    const audio = { play: vi.fn(async () => undefined), pause: vi.fn(), currentTime: 0, playbackRate: 1, onended: null as HTMLAudioElement['onended'], onerror: null as HTMLAudioElement['onerror'] };
    const fallback = { play: vi.fn(() => true), stop: vi.fn() };
    const provider = createPersistentMediaLanguageAudioProvider(
      () => url,
      {
        openCache: async () => cache,
        fetchAudio: vi.fn(async () => response),
        createAudio: vi.fn(() => audio),
        createObjectUrl: vi.fn(() => 'blob:tec-language-audio'),
        revokeObjectUrl: vi.fn(),
      },
      fallback,
    );
    const request = { text: 'Hello', locale: 'en-US', rate: 0.75 };

    await expect(provider.preload?.(request)).resolves.toBe(true);
    expect(cache.put).toHaveBeenCalledWith(url, response);
    expect(provider.play(request)).toBe(true);
    await vi.waitFor(() => expect(audio.play).toHaveBeenCalledOnce());
    expect(audio.playbackRate).toBe(0.75);
    expect(cache.match).toHaveBeenCalledWith(url);
    expect(fallback.stop).toHaveBeenCalledOnce();
    expect(fallback.play).not.toHaveBeenCalled();
  });

  it('falls back to browser speech when a reviewed asset cannot be fetched', async () => {
    const fallback = { play: vi.fn(() => true), stop: vi.fn() };
    const provider = createPersistentMediaLanguageAudioProvider(
      () => '/language-audio/en-us/hello.mp3',
      { openCache: async () => undefined, fetchAudio: async () => { throw new Error('offline'); } },
      fallback,
    );
    const request = { text: 'Hello', locale: 'en-US' };

    expect(provider.play(request)).toBe(true);
    await vi.waitFor(() => expect(fallback.play).toHaveBeenCalledWith(request));
  });

  it('uses browser speech when no reviewed media asset exists', () => {
    const fallback = { play: vi.fn(() => true), stop: vi.fn() };
    const provider = createPersistentMediaLanguageAudioProvider(() => null, {}, fallback);
    const request = { text: 'Hola', locale: 'es-ES' };

    expect(provider.play(request)).toBe(true);
    expect(fallback.play).toHaveBeenCalledWith(request);
  });

  it('passes the saved regional voice to the media resolver', () => {
    setLanguageAudioVoice('es-ES', 'voice-latam');
    const resolveAsset = vi.fn(() => null);
    const fallback = { play: vi.fn(() => true), stop: vi.fn() };
    const provider = createPersistentMediaLanguageAudioProvider(resolveAsset, {}, fallback);

    provider.play({ text: 'Hola', locale: 'es-ES' });

    expect(resolveAsset).toHaveBeenCalledWith({ text: 'Hola', locale: 'es-ES', voiceId: 'voice-latam' });
  });

  it('dispatches audio through a replaceable provider and derives stable media keys', async () => {
    const provider = { play: vi.fn(() => true), stop: vi.fn(), preload: vi.fn(async () => true) };
    const restore = configureLanguageAudioProvider(provider);
    const request = { text: '  Olá   mundo ', locale: 'pt-BR' };
    expect(playLanguageAudio(request)).toBe(true);
    stopLanguageAudio();
    await expect(preloadLanguageAudio(request)).resolves.toBe(true);
    expect(provider.play).toHaveBeenCalledWith(request);
    expect(provider.stop).toHaveBeenCalledOnce();
    expect(provider.preload).toHaveBeenCalledWith(request);
    expect(languageAudioCacheKey(request)).toBe(languageAudioCacheKey({ text: 'Olá mundo', locale: 'pt-br' }));
    expect(languageAudioCacheKey({ ...request, mediaVersion: '2' })).not.toBe(languageAudioCacheKey(request));
    restore();
  });

  it('keeps automatic playback opt-in and stores the preference locally', () => {
    window.localStorage.clear();
    expect(getLanguageAudioAutoPlay()).toBe(false);
    setLanguageAudioAutoPlay(true);
    expect(getLanguageAudioAutoPlay()).toBe(true);
    setLanguageAudioAutoPlay(false);
    expect(getLanguageAudioAutoPlay()).toBe(false);
  });

  it('persists playback speed independently for each locale and clamps invalid values', () => {
    expect(getLanguageAudioRate('fr-FR')).toBe(1);
    setLanguageAudioRate('fr-FR', 1.25);
    setLanguageAudioRate('es-ES', 5);
    setLanguageAudioRate('ja-JP', Number.NaN);

    expect(getLanguageAudioRate('fr-FR')).toBe(1.25);
    expect(getLanguageAudioRate('es-ES')).toBe(2);
    expect(getLanguageAudioRate('ja-JP')).toBe(1);
    expect(getLanguageAudioRate('de-DE')).toBe(1);
  });

  it('persists the selected regional voice and honors it over automatic voice matching', () => {
    const voices = [
      { lang: 'es-MX', name: 'Voz latino-americana', voiceURI: 'es-mx-voice' },
      { lang: 'es-ES', name: 'Voz espanhola', voiceURI: 'es-es-voice' },
    ] as SpeechSynthesisVoice[];
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => voices };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
    setLanguageAudioVoice('es-ES', 'es-mx-voice');

    expect(getLanguageAudioVoice('es-ES')).toBe('es-mx-voice');
    expect(getLanguageAudioVoices('es-ES').map((voice) => voice.id)).toEqual(['es-mx-voice', 'es-es-voice']);
    playLanguageAudio({ text: 'Hola', locale: 'es-ES' });
    expect((synthesis.speak.mock.calls[0][0] as MockUtterance).voice?.voiceURI).toBe('es-mx-voice');
  });

  it('cancels previous audio and selects the exact regional voice', () => {
    const voices = [
      { lang: 'en-US' },
      { lang: 'es-MX' },
      { lang: 'es-ES' },
    ] as SpeechSynthesisVoice[];
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => voices };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });

    expect(playLanguageAudio({ text: 'Buenos días', locale: 'es-ES', rate: 0.75 })).toBe(true);

    expect(synthesis.cancel).toHaveBeenCalledOnce();
    const utterance = synthesis.speak.mock.calls[0][0] as MockUtterance;
    expect(utterance.lang).toBe('es-ES');
    expect(utterance.rate).toBe(0.75);
    expect(utterance.voice?.lang).toBe('es-ES');
  });

  it('falls back to a voice in the same language and clamps playback speed', () => {
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [{ lang: 'pt-BR' }] as SpeechSynthesisVoice[] };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });

    playLanguageAudio({ text: 'Olá', locale: 'pt-PT', rate: 3 });

    const utterance = synthesis.speak.mock.calls[0][0] as MockUtterance;
    expect(utterance.voice?.lang).toBe('pt-BR');
    expect(utterance.rate).toBe(2);
  });

  it('allows playback to be stopped and reports unsupported audio', () => {
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [] };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
    const error = vi.fn();

    expect(playLanguageAudio({ text: '', locale: 'en-US' })).toBe(false);
    expect(playLanguageAudio({ text: 'Hello', locale: 'en-US', onError: error })).toBe(true);
    stopLanguageAudio();

    expect(synthesis.cancel).toHaveBeenCalledTimes(2);
    expect(error).not.toHaveBeenCalled();
  });
});
