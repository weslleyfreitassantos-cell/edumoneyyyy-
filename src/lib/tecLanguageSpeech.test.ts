// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { getLanguageSpeechRecognition } from './tecLanguageSpeech';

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
});
