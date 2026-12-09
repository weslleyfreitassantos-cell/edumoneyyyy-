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
    expect(screen.getAllByText('ponte').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Cross the bridge.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir bridge' }));
    expect(audio.playLanguageAudio).toHaveBeenCalledWith(expect.objectContaining({ text: 'bridge', locale: 'en-US', rate: 1, voiceId: 'voice-en' }));
    fireEvent.click(screen.getByRole('button', { name: 'Praticar associação' }));
    fireEvent.click(screen.getByRole('button', { name: 'ponte' }));
    expect(screen.getByRole('status').textContent).toContain('associou a palavra corretamente');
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

  it('checks recognition with lesson translations and records a missed answer as reading practice', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    const wordsWithDuplicateTranslation = [
      ...words,
      { ...words[1], id: 'word-3', word: 'stream' },
      { id: 'word-4', locale: 'en-US' as const, word: 'stone', translation: 'pedra', definition: null, part_of_speech: null, phonetic: null, examples: [] },
    ];
    render(<TecLanguageWordIntroduction words={wordsWithDuplicateTranslation} onSelfAssessment={assess} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Praticar associação' }));
    const options = screen.getAllByRole('button').filter((button) => ['ponte', 'rio', 'pedra'].includes(button.textContent ?? ''));
    expect(options).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'rio' }));

    expect(screen.getByRole('alert').textContent).toContain('A tradução correta é “ponte”');
    expect(screen.getAllByText('ponte').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Quero praticar' }));
    await waitFor(() => expect(assess).toHaveBeenCalledWith('word-1', 2, 'READING', true));
    expect(screen.getByRole('button', { name: 'Próxima palavra' })).toBeTruthy();
  });

  it('offers a listening challenge without revealing the source word before the answer', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    render(<TecLanguageWordIntroduction words={words} onSelfAssessment={assess} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escutar e responder' }));
    expect(screen.getByText('Escute e descubra')).toBeTruthy();
    expect(screen.queryByText('bridge')).toBeNull();
    expect(screen.getByRole('button', { name: 'ponte' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir palavra' }));
    expect(screen.getByRole('button', { name: 'ponte' }).hasAttribute('disabled')).toBe(false);
    expect(audio.playLanguageAudio).toHaveBeenCalledWith(expect.objectContaining({ text: 'bridge', locale: 'en-US' }));
    fireEvent.click(screen.getByRole('button', { name: 'ponte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));

    await waitFor(() => expect(assess).toHaveBeenCalledWith('word-1', 5, 'LISTENING', false));
  });

  it('keeps listening choices locked on audio failure and provides a text-mode fallback', () => {
    audio.playLanguageAudio.mockReturnValueOnce(false);
    render(<TecLanguageWordIntroduction words={words} onSelfAssessment={vi.fn()} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escutar e responder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir palavra' }));

    expect(screen.getByRole('alert').textContent).toContain('Não foi possível reproduzir o áudio');
    expect(screen.getByRole('button', { name: 'ponte' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Usar associação escrita' }));
    expect(screen.getByRole('button', { name: 'ponte' }).hasAttribute('disabled')).toBe(false);
  });

  it('keeps accented Spanish words intact through listening recognition and review persistence', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    const spanishWords: TecLanguageLessonWord[] = [
      { ...words[0], id: 'es-word-1', locale: 'es-ES', word: 'árbol', translation: 'árvore' },
      { ...words[1], id: 'es-word-2', locale: 'es-ES', word: 'río', translation: 'rio' },
    ];
    render(<TecLanguageWordIntroduction words={spanishWords} onSelfAssessment={assess} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escutar e responder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir palavra' }));
    expect(audio.playLanguageAudio).toHaveBeenCalledWith(expect.objectContaining({ text: 'árbol', locale: 'es-ES' }));
    fireEvent.click(screen.getByRole('button', { name: 'árvore' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));

    await waitFor(() => expect(assess).toHaveBeenCalledWith('es-word-1', 5, 'LISTENING', false));
  });

  it('lets the student write a word from audio and records the written review modality', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    render(<TecLanguageWordIntroduction words={words} onSelfAssessment={assess} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Escrever palavra' }));
    expect(screen.queryByText('bridge')).toBeNull();
    expect((screen.getByLabelText('Escreva a palavra que ouviu') as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir palavra' }));
    fireEvent.change(screen.getByLabelText('Escreva a palavra que ouviu'), { target: { value: 'Bridge' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferir palavra' }));

    expect(screen.getByRole('status').textContent).toContain('Grafia correta');
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));
    await waitFor(() => expect(assess).toHaveBeenCalledWith('word-1', 5, 'WRITTEN', false));
  });

  it('lets the student use the revealed word in their own sentence before reviewing it', async () => {
    const assess = vi.fn().mockResolvedValue(undefined);
    render(<TecLanguageWordIntroduction words={words} onSelfAssessment={assess} onComplete={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Usar em uma frase' }));
    const sentence = screen.getByLabelText('Escreva uma frase com a palavra bridge');
    fireEvent.change(sentence, { target: { value: 'The river is wide.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferir frase' }));
    expect(screen.getByRole('alert').textContent).toContain('Inclua a palavra bridge');

    fireEvent.change(sentence, { target: { value: 'We crossed the bridge today.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferir frase' }));
    expect(screen.getByRole('status').textContent).toContain('A palavra foi usada');
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));
    await waitFor(() => expect(assess).toHaveBeenCalledWith('word-1', 5, 'WRITTEN', false));
  });
});
