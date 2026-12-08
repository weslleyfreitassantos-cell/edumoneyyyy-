// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import TecLanguageWordIntroduction from './TecLanguageWordIntroduction';
import type { TecLanguageLessonWord } from '../../services/tecEnglishService';

const audio = vi.hoisted(() => ({
  getLanguageAudioRate: vi.fn(() => 1),
  getLanguageAudioVoice: vi.fn(() => 'voice-en'),
  playLanguageAudio: vi.fn(() => true),
}));

vi.mock('../../lib/tecLanguageAudio', () => audio);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const words: TecLanguageLessonWord[] = [
  { id: 'word-1', locale: 'en-US', word: 'bridge', translation: 'ponte', definition: 'Uma estrutura sobre um obstáculo.', part_of_speech: 'substantivo', phonetic: null, examples: [{ sentence: 'Cross the bridge.', translation: 'Atravesse a ponte.' }] },
  { id: 'word-2', locale: 'en-US', word: 'river', translation: 'rio', definition: null, part_of_speech: null, phonetic: null, examples: [] },
];

describe('TecLanguageWordIntroduction', () => {
  it('introduces sourced meaning and example, honors the chosen voice, and persists listening self-assessment', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    render(<TecLanguageWordIntroduction words={words} onSelfAssessment={assess} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    expect(screen.getByText('ponte')).toBeTruthy();
    expect(screen.getByText('Cross the bridge.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir bridge' }));
    expect(audio.playLanguageAudio).toHaveBeenCalledWith(expect.objectContaining({ text: 'bridge', locale: 'en-US', rate: 1, voiceId: 'voice-en' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));

    await waitFor(() => expect(assess).toHaveBeenCalledWith('word-1', 5, 'LISTENING', false));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima palavra' }));
    expect(screen.getByText('river')).toBeTruthy();
  });

  it('does not advance when saving a review fails and allows a safe retry', async () => {
    const assess = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    const onComplete = vi.fn();
    render(<TecLanguageWordIntroduction words={[words[0]]} onSelfAssessment={assess} onComplete={onComplete} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quero praticar' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Concluir apresentação' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Quero praticar' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Concluir apresentação' })).toBeTruthy());
    expect(assess).toHaveBeenLastCalledWith('word-1', 2, 'READING', true);
    fireEvent.click(screen.getByRole('button', { name: 'Concluir apresentação' }));
    expect(onComplete).toHaveBeenCalledOnce();
  });
});
