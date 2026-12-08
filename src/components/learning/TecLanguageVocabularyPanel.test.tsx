// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const vocabularyApi = vi.hoisted(() => ({
  getVocabulary: vi.fn(),
  getVocabularyReviewHistory: vi.fn(),
  saveVocabulary: vi.fn(),
  reviewVocabulary: vi.fn(),
  deleteVocabulary: vi.fn(),
}));

vi.mock('../../services/tecEnglishService', () => ({ tecEnglishService: vocabularyApi }));

import TecLanguageVocabularyPanel from './TecLanguageVocabularyPanel';
import type { TecLanguageVocabularyEntry } from '../../services/tecEnglishService';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function makeEntry(overrides: Partial<TecLanguageVocabularyEntry> = {}): TecLanguageVocabularyEntry {
  return {
    id: 'vocab-1', locale: 'en-US', word: 'harvest', translation: 'colheita', definition: null,
    part_of_speech: null, phonetic: null, examples: [], synonyms: [], variants: [], grammatical_gender: null,
    plural: null, difficulty_level: null, cefr_level: null, status: 'NEW', exposures: 0, correct_count: 0,
    incorrect_count: 0, correct_streak: 0, interval_days: 0, ease_factor: 2.5, mastery_score: 0,
    next_review_at: '2026-12-07T12:00:00.000Z', last_reviewed_at: null, modality_stats: {},
    created_at: '2026-12-07T12:00:00.000Z', updated_at: '2026-12-07T12:00:00.000Z', ...overrides,
  };
}

describe('TecLanguageVocabularyPanel', () => {
  it('loads on demand, saves a student word, reveals its meaning, and records spaced recall', async () => {
    const saved = makeEntry();
    vocabularyApi.getVocabulary.mockResolvedValue([]);
    vocabularyApi.saveVocabulary.mockResolvedValue(saved);
    vocabularyApi.reviewVocabulary.mockResolvedValue(makeEntry({ status: 'FAMILIAR', exposures: 2, correct_count: 2, mastery_score: 60, interval_days: 1 }));
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);

    expect(vocabularyApi.getVocabulary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    expect(await screen.findByText('Seu caderno ainda está vazio.')).toBeTruthy();
    expect(vocabularyApi.getVocabulary).toHaveBeenCalledWith('institution-a', 'en-US');

    fireEvent.change(screen.getByLabelText('Palavra ou expressão'), { target: { value: 'harvest' } });
    fireEvent.change(screen.getByLabelText('Tradução'), { target: { value: 'colheita' } });
    fireEvent.change(screen.getByLabelText(/Exemplos/), { target: { value: 'We harvest apples in autumn. | Colhemos maçãs no outono.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar palavra' }));

    expect(await screen.findByText('harvest')).toBeTruthy();
    expect(screen.queryByText('colheita')).toBeNull();
    expect(vocabularyApi.saveVocabulary).toHaveBeenCalledWith('institution-a', expect.objectContaining({
      locale: 'en-US', word: 'harvest', translation: 'colheita',
      examples: [{ sentence: 'We harvest apples in autumn.', translation: 'Colhemos maçãs no outono.' }],
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei facilmente' }));

    await waitFor(() => expect(vocabularyApi.reviewVocabulary).toHaveBeenCalledWith('institution-a', 'vocab-1', 5, 'READING', false));
    expect(await screen.findByText(/Revisão registrada\. Próxima revisão/)).toBeTruthy();
    expect(screen.getByText('colheita')).toBeTruthy();
  });

  it('shows review history scoped to the current language and reloads after a new review', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    vocabularyApi.getVocabularyReviewHistory
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'review-1', word: 'harvest', translation: 'colheita', quality: 5, modality: 'LISTENING', used_hint: false, created_at: '2026-12-07T12:00:00.000Z' }]);
    vocabularyApi.reviewVocabulary.mockResolvedValue(makeEntry({ status: 'LEARNING', exposures: 1 }));
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');

    fireEvent.click(screen.getByRole('button', { name: 'Ver histórico de revisões' }));
    expect(await screen.findByText('Nenhuma revisão registrada neste idioma ainda.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei facilmente' }));
    expect(await screen.findByText(/percepção 5\/5/)).toBeTruthy();
    expect(vocabularyApi.getVocabularyReviewHistory).toHaveBeenCalledWith('institution-a', 'en-US');
  });

  it('keeps saved progress visible when loading fails instead of reporting an empty notebook', async () => {
    vocabularyApi.getVocabulary.mockRejectedValue(new Error('offline'));
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="es-ES" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));

    expect(await screen.findByText(/Não foi possível carregar o vocabulário/)).toBeTruthy();
    expect(screen.queryByText('Seu caderno ainda está vazio.')).toBeNull();
    expect(vocabularyApi.getVocabulary).toHaveBeenCalledWith('institution-a', 'es-ES');
  });

  it('records the selected practice modality and asks before removing a word', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry(), makeEntry({ id: 'vocab-2', word: 'orchard', translation: 'pomar' })]);
    vocabularyApi.reviewVocabulary.mockResolvedValue(makeEntry({ status: 'LEARNING', exposures: 1 }));
    vocabularyApi.deleteVocabulary.mockResolvedValue(true);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');

    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'LISTENING' } });
    const harvestRow = screen.getAllByText('Ouça a palavra e lembre o significado.')[0].closest('li')!;
    fireEvent.click(within(harvestRow).getByRole('button', { name: 'Lembrei com esforço' }));
    await waitFor(() => expect(vocabularyApi.reviewVocabulary).toHaveBeenCalledWith('institution-a', 'vocab-1', 3, 'LISTENING', false));

    const orchardRow = screen.getAllByText('Ouça a palavra e lembre o significado.')[1].closest('li')!;
    fireEvent.click(within(orchardRow).getByRole('button', { name: 'Ver tradução sem revisar' }));
    fireEvent.click(within(orchardRow).getByRole('button', { name: 'Registrar com facilidade' }));
    await waitFor(() => expect(vocabularyApi.reviewVocabulary).toHaveBeenLastCalledWith('institution-a', 'vocab-2', 5, 'LISTENING', true));

    fireEvent.click(screen.getByRole('button', { name: 'Remover harvest' }));
    expect(screen.getByText('Remover esta palavra e seu histórico?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
    await waitFor(() => expect(vocabularyApi.deleteVocabulary).toHaveBeenCalledWith('institution-a', 'vocab-1'));
    await waitFor(() => expect(screen.queryByText('harvest')).toBeNull());
  });

  it('starts listening practice with audio instead of showing the target word', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');
    const entry = screen.getByText('harvest').closest('li')!;
    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'LISTENING' } });

    expect(within(entry).queryByText('harvest')).toBeNull();
    expect(within(entry).getByText('Ouça a palavra e lembre o significado.')).toBeTruthy();
    fireEvent.click(within(entry).getByRole('button', { name: 'Mostrar palavra' }));
    expect(within(entry).getByText('harvest')).toBeTruthy();
  });

  it('resets revealed translations when switching into listening practice', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    const word = await screen.findByText('harvest');
    const entry = word.closest('li')!;
    fireEvent.click(within(entry).getByRole('button', { name: 'Ver tradução sem revisar' }));
    expect(within(entry).getByText('colheita')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'LISTENING' } });

    expect(within(entry).queryByText('harvest')).toBeNull();
    expect(within(entry).queryByText('colheita')).toBeNull();
  });

  it('loads vocabulary in pages without replacing earlier words', async () => {
    const firstPage = Array.from({ length: 50 }, (_, index) => makeEntry({ id: `word-${index}`, word: `word-${index}` }));
    vocabularyApi.getVocabulary.mockResolvedValueOnce(firstPage).mockResolvedValueOnce([makeEntry({ id: 'word-50', word: 'word-50' })]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('word-0');
    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais palavras' }));
    await screen.findByText('word-50');
    expect(screen.getByText('word-0')).toBeTruthy();
    expect(vocabularyApi.getVocabulary).toHaveBeenLastCalledWith('institution-a', 'en-US', 50, 50);
  });

  it('searches by saved word or translation without losing the persisted list', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([
      makeEntry(), makeEntry({ id: 'vocab-2', word: 'orchard', translation: 'pomar' }),
    ]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('orchard');
    fireEvent.change(screen.getByLabelText('Pesquisar vocabulário'), { target: { value: 'pomar' } });
    expect(screen.getByText('orchard')).toBeTruthy();
    expect(screen.queryByText('harvest')).toBeNull();
  });

  it('runs a quick flashcard session through the existing spaced-review service and retries failures in place', async () => {
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    vocabularyApi.reviewVocabulary
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(makeEntry({ status: 'LEARNING', exposures: 1, mastery_score: 30, interval_days: 1 }));
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');
    fireEvent.click(screen.getByRole('button', { name: 'Sessão rápida' }));

    const session = screen.getByRole('region', { name: 'harvest' });
    expect(within(session).getByText('harvest')).toBeTruthy();
    expect(within(session).queryByText('colheita')).toBeNull();
    fireEvent.click(within(session).getByRole('button', { name: 'Revelar significado' }));
    expect(within(session).getByText('colheita')).toBeTruthy();
    fireEvent.click(within(session).getByRole('button', { name: 'Lembrei facilmente' }));
    expect(await screen.findByText('Não foi possível registrar a revisão. Seu progresso anterior foi preservado.')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'harvest' })).getByText('harvest')).toBeTruthy();

    fireEvent.click(within(screen.getByRole('region', { name: 'harvest' })).getByRole('button', { name: 'Lembrei facilmente' }));
    await waitFor(() => expect(vocabularyApi.reviewVocabulary).toHaveBeenCalledTimes(2));
    expect(vocabularyApi.reviewVocabulary).toHaveBeenLastCalledWith('institution-a', 'vocab-1', 5, 'READING', true);
    expect(await screen.findByText('Sessão rápida concluída. Seu calendário de revisões foi atualizado.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'harvest' })).toBeNull();
  });

  it('compares speech recognition text with the target without presenting it as phonetic scoring', async () => {
    let recognition: { lang: string; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void } | undefined;
    class MockRecognition {
      lang = '';
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn();
      constructor() { recognition = this; }
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: MockRecognition });
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');
    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'SPEAKING' } });
    fireEvent.click(screen.getByRole('button', { name: 'Praticar fala' }));
    expect(recognition?.lang).toBe('en-US');
    expect(recognition?.start).toHaveBeenCalledOnce();
    recognition?.onresult?.({ results: [[{ transcript: 'harvest' }]] });
    expect(await screen.findByText(/O navegador reconheceu:/)).toBeTruthy();
    expect(screen.getByText(/O texto corresponde à palavra-alvo/)).toBeTruthy();
    expect(screen.getByText(/não a qualidade fonética/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Parar microfone' }));
    expect(recognition?.stop).toHaveBeenCalledOnce();
  });

  it('reports when the recognized text differs from the target word', async () => {
    let recognition: { onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; start: () => void } | undefined;
    class MockRecognition {
      lang = '';
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn();
      constructor() { recognition = this; }
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: MockRecognition });
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');
    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'SPEAKING' } });
    fireEvent.click(screen.getByRole('button', { name: 'Praticar fala' }));
    recognition?.onresult?.({ results: [[{ transcript: 'heart' }]] });
    expect(await screen.findByText(/O texto não corresponde à palavra-alvo/)).toBeTruthy();
  });

  it('stops microphone capture and allows another attempt after collapsing the panel', async () => {
    const recognitions: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
    class MockRecognition {
      lang = '';
      onresult: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn();
      constructor() { recognitions.push(this); }
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: MockRecognition });
    vocabularyApi.getVocabulary.mockResolvedValue([makeEntry()]);
    render(<TecLanguageVocabularyPanel institutionId="institution-a" locale="en-US" />);
    const panelToggle = screen.getByRole('button', { name: /Meu vocabulário/ });
    fireEvent.click(panelToggle);
    await screen.findByText('harvest');
    fireEvent.change(screen.getByLabelText('Modo de revisão'), { target: { value: 'SPEAKING' } });
    fireEvent.click(screen.getByRole('button', { name: 'Praticar fala' }));
    expect(recognitions).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Parar microfone' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    expect(recognitions[0].stop).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: /Meu vocabulário/ }));
    await screen.findByText('harvest');
    fireEvent.click(screen.getByRole('button', { name: 'Praticar fala' }));

    expect(recognitions).toHaveLength(2);
    expect(recognitions[1].start).toHaveBeenCalledOnce();
  });
});
