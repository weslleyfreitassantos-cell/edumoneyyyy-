export interface LanguageSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

export interface LanguageSpeechRecognition {
  lang: string;
  onresult: ((event: LanguageSpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type LanguageSpeechRecognitionConstructor = new () => LanguageSpeechRecognition;
type SpeechWindow = Window & {
  SpeechRecognition?: LanguageSpeechRecognitionConstructor;
  webkitSpeechRecognition?: LanguageSpeechRecognitionConstructor;
};

export function getLanguageSpeechRecognition(): LanguageSpeechRecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  const speechWindow = window as SpeechWindow;
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
}

export function normalizeLanguageSpeechComparison(value: string, locale: string): string {
  const normalized = value.normalize('NFC');
  let lowercased: string;
  try { lowercased = normalized.toLocaleLowerCase(locale); } catch { lowercased = normalized.toLowerCase(); }
  return lowercased.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
