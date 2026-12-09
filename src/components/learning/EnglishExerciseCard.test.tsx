// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import EnglishExerciseCard from './EnglishExerciseCard';
import type { EnglishExercise } from '../../services/tecEnglishService';
import { configureLanguageAudioProvider } from '../../lib/tecLanguageAudio';

const originalSpeechSynthesis = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');

afterEach(() => {
  cleanup();
  window.localStorage.removeItem('tec-escola:tec-idiomas:audio-auto-play:v1');
  vi.unstubAllGlobals();
  if (originalSpeechSynthesis) Object.defineProperty(window, 'speechSynthesis', originalSpeechSynthesis);
  else Reflect.deleteProperty(window, 'speechSynthesis');
});

describe('EnglishExerciseCard', () => {
  it('opens a contextual word hint without submitting, and hides answer-related hints', () => {
    const onSubmit = vi.fn();
    const vocabulary = [
      { id: 'w1', locale: 'en-US' as const, word: 'boarding pass', translation: 'cartão de embarque', definition: null, part_of_speech: 'substantivo', phonetic: null, examples: [] },
      { id: 'w2', locale: 'en-US' as const, word: 'gate', translation: 'portão', definition: null, part_of_speech: null, phonetic: null, examples: [] },
    ];
    const exercise: EnglishExercise = {
      id: 'hint', position: 1, type: 'MULTIPLE_CHOICE', instruction: 'Leia e escolha.',
      prompt: 'Show your boarding pass at the gate.', options: ['portão', 'balcão'], word_bank: [], left_items: [], right_items: [], audio_text: null,
    };
    const view = render(<EnglishExerciseCard exercise={exercise} vocabulary={vocabulary} resetToken={0} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'boarding pass: ver significado' }));
    expect(screen.getByText('cartão de embarque')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'gate: ver significado' })).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar significado' }));
    expect(screen.queryByText('cartão de embarque')).toBeNull();
    view.rerender(<EnglishExerciseCard exercise={{ ...exercise, type: 'TRANSLATION' }} vocabulary={vocabulary} resetToken={1} onSubmit={onSubmit} />);
    expect(screen.queryByRole('button', { name: 'boarding pass: ver significado' })).toBeNull();
  });

  it('does not reveal the expected response in the pre-answer conversation context', () => {
    const expected = 'A single ticket to Oxford, please.';
    const exercise: EnglishExercise = {
      id: 'dialogue-1', position: 1, type: 'MULTIPLE_CHOICE', instruction: 'Leia a conversa e escolha.',
      prompt: 'Você só vai a Oxford e não voltará. Como responde?', options: [expected, 'A return ticket to Oxford, please.', 'A single ticket to Cambridge, please.'],
      word_bank: [], left_items: [], right_items: [], audio_text: null,
      dialogue_context: [{ speaker: 'Ticket clerk', text: 'Would you like a single or return ticket?' }],
    };
    render(<EnglishExerciseCard exercise={exercise} resetToken={0} onSubmit={vi.fn()} />);

    const context = screen.getByRole('region', { name: 'Contexto da conversa' });
    expect(context.textContent).not.toContain(expected);
    expect(screen.getAllByRole('button').some((button) => button.textContent?.includes(expected))).toBe(true);
  });

  it('plays dialogue turns sequentially and uses the saved locale voice preference', async () => {
    window.localStorage.setItem('tec-escola:tec-idiomas:audio-voice:v1:en-us', 'voice-en');
    const requests: Array<{ text: string; locale: string; voiceId?: string }> = [];
    const restore = configureLanguageAudioProvider({
      play: (request) => { requests.push(request); queueMicrotask(() => request.onEnd?.()); return true; },
      stop: () => undefined,
    });
    const exercise: EnglishExercise = {
      id: 'dialogue-sequence', position: 1, type: 'MULTIPLE_CHOICE', instruction: 'Leia a conversa. Dígalo en inglés.',
      prompt: 'Qual resposta está correta?', options: ['Good morning', 'Good night'], word_bank: [], left_items: [], right_items: [], audio_text: null,
      dialogue_context: [{ speaker: 'A', text: 'Good morning.' }, { speaker: 'B', text: 'How are you?' }],
    };
    render(<EnglishExerciseCard exercise={exercise} resetToken={0} onSubmit={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir diálogo' }));

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests.map(({ text }) => text)).toEqual(['Good morning.', 'How are you?']);
    expect(requests.every(({ locale, voiceId }) => locale === 'en-US' && voiceId === 'voice-en')).toBe(true);
    expect(await screen.findByText('Diálogo concluído.')).toBeTruthy();
    restore();
  });

  it('shuffles options stably for the attempt and submits the selected answer text', () => {
    const onSubmit = vi.fn();
    const expected = 'A single ticket to Oxford, please.';
    const exercise: EnglishExercise = {
      id: 'dialogue-shuffle', position: 1, type: 'MULTIPLE_CHOICE', instruction: 'Leia e escolha.', prompt: 'Qual resposta usar?',
      options: [expected, 'A return ticket to Oxford, please.', 'A single ticket to Cambridge, please.'],
      word_bank: [], left_items: [], right_items: [], audio_text: null,
    };
    const props = { exercise, attemptSeed: 'lesson-session-1', resetToken: 0, onSubmit };
    const view = render(<EnglishExerciseCard {...props} />);
    const visibleOptions = () => screen.getAllByRole('button').filter((button) => button.getAttribute('type') === 'button').map((button) => button.textContent?.slice(1).trim());
    const firstOrder = visibleOptions();
    view.rerender(<EnglishExerciseCard {...props} />);
    expect(visibleOptions()).toEqual(firstOrder);

    fireEvent.click(screen.getAllByRole('button').find((button) => button.getAttribute('type') === 'button' && button.textContent?.includes(expected))!);
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(onSubmit).toHaveBeenCalledWith({ choice: expected });
  });

  it('preserves duplicate word tokens by index and submits them in the selected sentence order', () => {
    const onSubmit = vi.fn();
    const exercise: EnglishExercise = {
      id: 'word-order-duplicates', position: 2, type: 'WORD_ORDER', instruction: 'Organize as palavras.', prompt: 'Monte a frase.',
      options: [], word_bank: ['very', 'I', 'much', 'like', 'very'], left_items: [], right_items: [], audio_text: null,
    };
    render(<EnglishExerciseCard exercise={exercise} attemptSeed="lesson-session-2" resetToken={0} onSubmit={onSubmit} />);
    for (const word of ['I', 'like', 'very', 'very', 'much']) {
      const available = screen.getAllByRole('button', { name: word }).find((button) => button.getAttribute('type') === 'button');
      fireEvent.click(available!);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(onSubmit).toHaveBeenCalledWith({ tokens: ['I', 'like', 'very', 'very', 'much'] });
  });

  it('permite responder por texto quando o reconhecimento de voz não existe', () => {
    const onSubmit = vi.fn();
    const exercise: EnglishExercise = {
      id: 'speaking-1', position: 7, type: 'SPEAKING', instruction: 'Repita a frase.', prompt: 'Repita: “Are you a student?”',
      options: [], word_bank: [], left_items: [], right_items: [], audio_text: 'Are you a student?',
    };
    render(<EnglishExerciseCard exercise={exercise} resetToken={0} onSubmit={onSubmit} />);

    expect(screen.getByText('Seu navegador não oferece reconhecimento de voz. Digite a frase para continuar.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Tentar falar' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Sua frase em inglês'), { target: { value: 'Are you a student?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    expect(onSubmit).toHaveBeenCalledWith({ text: 'Are you a student?' });
  });

  it('exige completar os pares antes de enviar uma associação', () => {
    const onSubmit = vi.fn();
    const exercise: EnglishExercise = {
      id: 'matching-1', position: 5, type: 'MATCHING', instruction: 'Associe as palavras.', prompt: 'Encontre os pares.',
      options: [], word_bank: [], left_items: ['Hello', 'Goodbye'], right_items: ['Olá', 'Tchau'], audio_text: null,
    };
    render(<EnglishExerciseCard exercise={exercise} resetToken={0} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(screen.getByRole('alert').textContent).toContain('Associe todos os pares');
    fireEvent.click(screen.getByRole('button', { name: 'Significado: Olá' }));
    fireEvent.click(screen.getByRole('button', { name: 'Palavra: Hello' }));
    fireEvent.click(screen.getByRole('button', { name: 'Significado: Tchau' }));
    fireEvent.click(screen.getByRole('button', { name: 'Palavra: Goodbye' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    expect(onSubmit).toHaveBeenCalledWith({ pairs: { Hello: 'Olá', Goodbye: 'Tchau' } });
  });

  it('uses the matching course language for speech practice', () => {
    const exercise: EnglishExercise = {
      id: 'speaking-spanish', position: 7, type: 'SPEAKING', instruction: 'Pratique a frase.', prompt: 'Pratique: Hola.',
      options: [], word_bank: [], left_items: [], right_items: [], audio_text: 'Hola.', skill_code: 'es_v1_greetings_speaking',
    };
    render(<EnglishExerciseCard exercise={exercise} courseCode="TEC_SPANISH_FOUNDATIONS_V1" resetToken={0} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText('Sua frase em espanhol')).toBeTruthy();
  });

  it('plays exercise audio in the course locale and lets the learner stop it', () => {
    class MockUtterance {
      lang = '';
      rate = 1;
      voice = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;

      constructor(readonly text: string) {}
    }
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [{ lang: 'es-ES', name: 'Voz espanhola', voiceURI: 'es-voice' }] as SpeechSynthesisVoice[] };
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    const exercise: EnglishExercise = {
      id: 'audio-spanish', position: 1, type: 'LISTENING', instruction: 'Ouça e responda.', prompt: 'O que você ouviu?',
      options: [], word_bank: [], left_items: [], right_items: [], audio_text: 'Buenos días.',
    };
    render(<EnglishExerciseCard exercise={exercise} courseCode="TEC_SPANISH_FOUNDATIONS_V1" resetToken={0} onSubmit={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Voz do áudio'), { target: { value: 'es-voice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir novamente' }));
    expect(synthesis.speak).toHaveBeenCalledOnce();
    expect(synthesis.speak.mock.calls[0][0].lang).toBe('es-ES');
    expect(synthesis.speak.mock.calls[0][0].voice.voiceURI).toBe('es-voice');
    fireEvent.click(screen.getByRole('button', { name: 'Parar áudio' }));
    expect(synthesis.cancel).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Parar áudio' })).toBeNull();
  });

  it('keeps autoplay opt-in and starts speech only after the learner enables it', async () => {
    class MockUtterance {
      lang = '';
      rate = 1;
      voice = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      constructor(readonly text: string) {}
    }
    const synthesis = { cancel: vi.fn(), speak: vi.fn(), getVoices: () => [] };
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
    const exercise: EnglishExercise = {
      id: 'auto-audio', position: 1, type: 'LISTENING', instruction: 'Ouça.', prompt: 'O que você ouviu?',
      options: [], word_bank: [], left_items: [], right_items: [], audio_text: 'Good morning.',
    };
    render(<EnglishExerciseCard exercise={exercise} resetToken={0} onSubmit={vi.fn()} />);
    expect(synthesis.speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Reproduzir automaticamente'));
    await waitFor(() => expect(synthesis.speak).toHaveBeenCalledOnce());
    expect(window.localStorage.getItem('tec-escola:tec-idiomas:audio-auto-play:v1')).toBe('true');
  });

  it.each(['MULTIPLE_CHOICE', 'FILL_BLANK', 'WORD_ORDER', 'MATCHING', 'TRANSLATION', 'LISTENING', 'SPEAKING'] as const)(
    'shows Korean readings and submits original Hangul values for %s', (type) => {
      const onSubmit = vi.fn();
      const exercise: EnglishExercise = {
        id: `korean-${type}`, position: 1, type,
        instruction: '표현을 선택하세요.', prompt: '안녕하세요의 뜻은 무엇인가요?',
        options: ['안녕하세요', '감사합니다'], word_bank: ['안녕하세요'],
        left_items: ['안녕하세요'], right_items: ['Olá'], audio_text: '안녕하세요',
        skill_code: 'ko_v2_greetings',
      };
      render(<EnglishExerciseCard exercise={exercise} courseCode="TEC_KOREAN_FOUNDATIONS_V2_BEGINNER" resetToken={0} onSubmit={onSubmit} />);

      expect(screen.getAllByText('(annyeonghaseyo)').length).toBeGreaterThan(0);
      if (type === 'MULTIPLE_CHOICE' || type === 'FILL_BLANK') {
        fireEvent.click(screen.getAllByRole('button').find((button) => button.getAttribute('type') === 'button' && button.textContent?.includes('안녕하세요'))!);
        fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
        expect(onSubmit).toHaveBeenCalledWith({ choice: '안녕하세요' });
        return;
      }
      if (type === 'WORD_ORDER') {
        fireEvent.click(screen.getAllByRole('button').find((button) => button.getAttribute('type') === 'button' && button.textContent?.includes('안녕하세요'))!);
        fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
        expect(onSubmit).toHaveBeenCalledWith({ tokens: ['안녕하세요'] });
        return;
      }
      if (type === 'MATCHING') {
        fireEvent.click(screen.getByRole('button', { name: 'Significado: Olá' }));
        fireEvent.click(screen.getByRole('button', { name: 'Palavra: 안녕하세요' }));
        fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
        expect(onSubmit).toHaveBeenCalledWith({ pairs: { 안녕하세요: 'Olá' } });
        return;
      }

      const answerLabel = type === 'SPEAKING' ? 'Sua frase em coreano' : type === 'LISTENING' ? 'O que você ouviu?' : 'Sua tradução';
      fireEvent.change(screen.getByLabelText(answerLabel), { target: { value: '안녕하세요' } });
      fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
      expect(onSubmit).toHaveBeenCalledWith({ text: '안녕하세요' });
    },
  );
});
