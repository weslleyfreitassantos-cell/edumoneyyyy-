// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { TecLanguageLessonWord } from '../../services/tecEnglishService';
import type { LanguageSpeechRecognition, LanguageSpeechRecognitionEvent } from '../../lib/tecLanguageSpeech';
import TecLanguagePracticeRound from './TecLanguagePracticeRound';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const words: TecLanguageLessonWord[] = [
  { id: 'car', locale: 'en-US', word: 'car', translation: 'carro', definition: null, part_of_speech: null, phonetic: null, examples: [] },
  { id: 'water', locale: 'en-US', word: 'water', translation: 'água', definition: null, part_of_speech: null, phonetic: null, examples: [] },
];

it('checks pairs immediately, then practices speech in the lesson locale', () => {
  let recognizer: LanguageSpeechRecognition | undefined;
  class MockSpeech implements LanguageSpeechRecognition {
    lang = '';
    onresult: ((event: LanguageSpeechRecognitionEvent) => void) | null = null;
    onerror: (() => void) | null = null;
    onend: (() => void) | null = null;
    start() { recognizer = this; }
    stop() {}
  }
  vi.stubGlobal('SpeechRecognition', MockSpeech);
  render(<TecLanguagePracticeRound words={words} seed="test" />);
  fireEvent.click(screen.getByRole('button', { name: 'Começar treino de cards e fala' }));
  expect(screen.getByRole('button', { name: 'Treinar significado: carro' }).textContent).toBe('carro');
  expect(screen.getByRole('button', { name: 'Treinar palavra: car' }).textContent).toBe('car');
  expect(screen.getByRole('button', { name: 'Treinar palavra: car' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Treinar significado: água' }));
  fireEvent.click(screen.getByRole('button', { name: 'Treinar palavra: car' }));
  expect(screen.getByText('Esse par não combina. Tente outra associação.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Treinar significado: carro' }));
  fireEvent.click(screen.getByRole('button', { name: 'Treinar palavra: car' }));
  expect(screen.getByRole('button', { name: 'Treinar palavra: car' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Treinar significado: água' }));
  fireEvent.click(screen.getByRole('button', { name: 'Treinar palavra: water' }));
  fireEvent.click(screen.getByRole('button', { name: 'Agora pratique a fala' }));
  fireEvent.click(screen.getByRole('button', { name: 'Falar palavra' }));
  expect(recognizer?.lang).toBe('en-US');
  act(() => {
    recognizer?.onresult?.({ results: [[{ transcript: 'car' }]] });
    recognizer?.onend?.();
  });
  expect(screen.getByText('Palavra reconhecida!')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Próxima palavra' }));
  expect(screen.getByText('Fale a palavra 2 de 2')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Avançar sem validar a fala' }));
  expect(screen.getByText('Treino concluído!')).toBeTruthy();
});