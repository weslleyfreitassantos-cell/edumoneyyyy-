// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { getLanguageSpeechRecognition, normalizeLanguageSpeechComparison } from './tecLanguageSpeech';

const originalSpeechRecognition = Object.getOwnPropertyDescriptor(window, 'SpeechRecognition');
const originalWebkitSpeechRecognition = Object.getOwnPropertyDescriptor(window, 'webkitSpeechRecognition');

afterEach(() => {
  if (originalSpeechRecognition) Object.defineProperty(window, 'SpeechRecognition', originalSpeechRecognition);
  else Reflect.deleteProperty(window, 'SpeechRecognition');
  if (originalWebkitSpeechRecognition) Object.defineProperty(window, 'webkitSpeechRecognition', originalWebkitSpeechRecognition);
  else Reflect.deleteProperty(window, 'webkitSpeechRecognition');
});

describe('Tec Idiomas speech capability', () => {
  it('prefers the standard browser API and falls back to the WebKit API', () => {
    class StandardRecognition {}
    class WebKitRecognition {}
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: StandardRecognition });
    Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: WebKitRecognition });
    expect(getLanguageSpeechRecognition()).toBe(StandardRecognition);

    Reflect.deleteProperty(window, 'SpeechRecognition');
    expect(getLanguageSpeechRecognition()).toBe(WebKitRecognition);
  });

  it('returns unavailable rather than fabricating a result when no recognition API exists', () => {
    Reflect.deleteProperty(window, 'SpeechRecognition');
    Reflect.deleteProperty(window, 'webkitSpeechRecognition');
    expect(getLanguageSpeechRecognition()).toBeUndefined();
  });

  it('normalizes casing and punctuation without erasing meaningful accents', () => {
    expect(normalizeLanguageSpeechComparison('Olá, MUNDO!', 'pt-BR')).toBe('olá mundo');
    expect(normalizeLanguageSpeechComparison('sí', 'es-ES')).not.toBe(normalizeLanguageSpeechComparison('si', 'es-ES'));
  });

  it('uses locale-aware casing and Unicode NFC for Turkish and Korean', () => {
    expect(normalizeLanguageSpeechComparison('İSTANBUL', 'tr-TR')).toBe(normalizeLanguageSpeechComparison('istanbul', 'tr-TR'));
    expect(normalizeLanguageSpeechComparison('한글', 'ko-KR')).toBe(normalizeLanguageSpeechComparison('한글', 'ko-KR'));
  });

  it('handles case and punctuation for all eight course locales', () => {
    const samples = [
      ['HELLO!', 'en-US', 'hello'],
      ['¡SÍ!', 'es-ES', 'sí'],
      ['한글!', 'ko-KR', '한글'],
      ['ÉCOLE!', 'fr-FR', 'école'],
      ['ÄPFEL!', 'de-DE', 'äpfel'],
      ['CITTÀ!', 'it-IT', 'città'],
      ['こんにちは！', 'ja-JP', 'こんにちは'],
      ['你好，世界！', 'zh-CN', '你好 世界'],
    ] as const;

    for (const [input, locale, expected] of samples) {
      expect(normalizeLanguageSpeechComparison(input, locale)).toBe(expected);
    }
  });
});
