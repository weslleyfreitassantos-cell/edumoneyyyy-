// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { playLanguageAudio, stopLanguageAudio } from './tecLanguageAudio';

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
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', { configurable: true, value: originalUtterance });
});

describe('Tec Idiomas audio provider', () => {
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
