export interface LanguageAudioRequest {
  text: string;
  locale: string;
  rate?: number;
  onError?: () => void;
  onEnd?: () => void;
}

function supportsSpeechSynthesis(): boolean {
  return typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopLanguageAudio(): void {
  if (supportsSpeechSynthesis()) window.speechSynthesis.cancel();
}

export function playLanguageAudio({ text, locale, rate = 1, onError, onEnd }: LanguageAudioRequest): boolean {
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
}
