// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureLanguageAudioProvider, setLanguageAudioAutoPlay } from '../../lib/tecLanguageAudio';

const api = vi.hoisted(() => ({
  getCachedMap: vi.fn(),
  getMap: vi.fn(),
  clearMapCache: vi.fn(),
  getPlacement: vi.fn(),
  savePlacement: vi.fn(),
  startLesson: vi.fn(),
  getSession: vi.fn(),
  submitAnswer: vi.fn(),
  resetCourse: vi.fn(),
  resetActivity: vi.fn(),
  getLearningHome: vi.fn(),
  prepareLessonVocabulary: vi.fn(),
  reviewVocabulary: vi.fn(),
  startSkillReview: vi.fn(),
  submitSkillReview: vi.fn(),
}));

const identity = vi.hoisted(() => ({ profileId: 'student-1', institutionId: 'institution-1' }));
let restoreAudioProvider: (() => void) | null = null;

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: identity.profileId } }) }));
vi.mock('../../contexts/InstitutionContext', () => ({ useInstitution: () => ({ currentInstitutionId: identity.institutionId }) }));
vi.mock('../../services/tecEnglishService', () => ({
  tecEnglishService: api,
  getTecLanguageAchievements: ({ completedLessons, xp, currentStreak, longestStreak }: { completedLessons: number; xp: number; currentStreak: number; longestStreak: number }) => [
    { id: 'first-lesson', title: 'Primeiro passo', description: 'Concluir uma lição', progress: Math.min(completedLessons, 1), target: 1, achieved: completedLessons >= 1 },
    { id: 'five-lessons', title: 'Ritmo de estudo', description: 'Concluir 5 lições', progress: Math.min(completedLessons, 5), target: 5, achieved: completedLessons >= 5 },
    { id: 'hundred-xp', title: '100 XP', description: 'Acumular 100 XP de aprendizagem', progress: Math.min(xp, 100), target: 100, achieved: xp >= 100 },
    { id: 'three-day-streak', title: 'Constância', description: 'Estudar por 3 dias seguidos', progress: Math.min(currentStreak, 3), target: 3, achieved: currentStreak >= 3 },
    { id: 'seven-day-record', title: 'Uma semana', description: 'Alcançar recorde de 7 dias de estudo', progress: Math.min(longestStreak, 7), target: 7, achieved: longestStreak >= 7 },
  ],
  tecLanguagePlacementCourseCode: (locale: string) => locale === 'es-ES' ? 'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER' : locale === 'ko-KR' ? 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER' : 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
  tecLanguageDisplayName: (code?: string) => code?.includes('SPANISH') ? 'Espanhol' : code?.includes('KOREAN') ? 'Coreano' : 'Inglês',
  tecLanguageLocale: (code?: string) => code?.includes('SPANISH') ? 'es-ES' : code?.includes('KOREAN') ? 'ko-KR' : 'en-US',
}));

import EnglishLearningPage from './EnglishLearningPage';
import type { EnglishAnswerResult, EnglishCourseMap, EnglishLessonSession } from '../../services/tecEnglishService';

const COURSE_CODES = {
  english: 'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION',
  spanish: 'TEC_SPANISH_FOUNDATIONS_V1',
  korean: 'TEC_KOREAN_FOUNDATIONS_V1',
} as const;

function makeMap(
  courseCode: string = COURSE_CODES.english,
  firstStatus: EnglishCourseMap['units'][number]['lessons'][number]['status'] = 'AVAILABLE',
  metrics: { completedLessons?: number; xp?: number } = {},
): EnglishCourseMap {
  const isEnglish = courseCode === COURSE_CODES.english;
  const title = courseCode === COURSE_CODES.spanish ? 'Espanhol para começar'
    : courseCode === COURSE_CODES.korean ? 'Coreano para começar' : 'Inglês para começar';
  const unitCount = isEnglish ? 4 : 2;
  const lessonsPerUnit = 4;
  return {
    course: { code: courseCode, title, description: 'Frases para usar no dia a dia.', version: 1, publication_status: 'STAGING', review_status: 'PEDAGOGICAL_REVIEW_PENDING' },
    units: Array.from({ length: unitCount }, (_, unitIndex) => ({
      id: `${courseCode}-unit-${unitIndex + 1}`, position: unitIndex + 1, title: `Unidade ${unitIndex + 1}`, description: 'Prática de idiomas.',
      lessons: Array.from({ length: lessonsPerUnit }, (_, lessonIndex) => {
        const position = unitIndex * lessonsPerUnit + lessonIndex + 1;
        const status = position <= (metrics.completedLessons ?? 0)
          ? 'COMPLETED'
          : position === (metrics.completedLessons ?? 0) + 1 ? firstStatus : 'LOCKED';
        return {
          id: `${courseCode}-lesson-${position}`, course_code: courseCode,
          position: lessonIndex + 1, title: `Lição ${position}`,
          status, exercise_count: 7, xp_reward: 30,
          active_session_id: status === 'IN_PROGRESS' ? 'session-1' : null,
          completed_at: status === 'COMPLETED' ? '2026-10-27T12:00:00Z' : null,
        };
      }),
    })),
    stats: { xp: metrics.xp ?? 0, current_streak: 0, longest_streak: 0, last_study_date: null },
    completed_lessons: metrics.completedLessons ?? 0,
    total_lessons: unitCount * lessonsPerUnit,
    continue_lesson_id: `${courseCode}-lesson-1`,
  };
}

const exercise = { id: 'exercise-1', position: 1, type: 'MULTIPLE_CHOICE' as const, instruction: 'Escolha a frase correta.', prompt: 'Como dizer “Bom dia, turma.” em inglês?', options: ['Good morning, class.', 'Good night, class.'], word_bank: [], left_items: [], right_items: [], audio_text: null };

function makeSession(currentPosition = 1): EnglishLessonSession {
  return {
    session_id: 'session-1', lesson_id: `${COURSE_CODES.english}-lesson-1`, course_code: COURSE_CODES.english,
    lesson_title: 'Cumprimentos', lesson_intro: 'Aprenda a cumprimentar alguém.', unit_title: 'Primeiras palavras',
    status: 'IN_PROGRESS', current_position: currentPosition, total_exercises: 7,
    exercise: { ...exercise, position: currentPosition, id: `exercise-${currentPosition}`, type: currentPosition === 2 ? 'WORD_ORDER' : 'MULTIPLE_CHOICE', prompt: currentPosition === 2 ? 'Monte: “Meu nome é Ana.”' : exercise.prompt, word_bank: currentPosition === 2 ? ['Ana.', 'is', 'name', 'My'] : [] },
  };
}

function renderPage() {
  return render(<MemoryRouter initialEntries={['/student/study/idiomas']}><EnglishLearningPage /></MemoryRouter>);
}

function answerResult(overrides: Partial<EnglishAnswerResult> = {}): EnglishAnswerResult {
  return { is_correct: true, feedback: 'Muito bem! Você acertou.', explanation: 'Boa resposta.', session_complete: false, next_position: 2, total_exercises: 7, xp_awarded: 0, total_xp: 0, current_streak: 0, next_exercise: null, ...overrides };
}

function placementRecord(overrides: Partial<{ version: number; kind: 'START_FROM_ZERO' | 'ASSESSMENT'; score: number; questionCount: number; highestDifficulty: number; recommendedUnitPosition: number; completedAt: string }> = {}) {
  return { version: 1, kind: 'ASSESSMENT' as const, score: 4, questionCount: 5, highestDifficulty: 3, recommendedUnitPosition: 3, completedAt: '2026-10-29T12:00:00.000Z', ...overrides };
}

afterEach(() => {
  cleanup();
  restoreAudioProvider?.();
  restoreAudioProvider = null;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  identity.profileId = 'student-1';
  identity.institutionId = 'institution-1';
  window.localStorage.clear();
  api.getCachedMap.mockReturnValue(null);
  api.getMap.mockResolvedValue(makeMap());
  api.getPlacement.mockResolvedValue({ attemptId: null, record: null });
  api.savePlacement.mockImplementation(async (_institutionId: string, _courseCode: string, attemptId: string, record: ReturnType<typeof placementRecord>) => ({ attemptId, record }));
  api.startLesson.mockResolvedValue(makeSession());
  api.getSession.mockResolvedValue(makeSession());
  api.submitAnswer.mockResolvedValue(answerResult());
  api.resetCourse.mockResolvedValue({ reset: true, locale: 'en-US', course_codes: [COURSE_CODES.english], sessions_removed: 0, progress_removed: 0, answer_attempts_removed: 0, global_xp_removed: 0, course_xp_removed: true, placement_removed: true, replayed: false });
  api.resetActivity.mockResolvedValue({ ...makeSession(), session_id: 'session-restarted' });
  api.getLearningHome.mockResolvedValue({ due_reviews: 0, due_skills: [], weak_skills: [], stats: { xp: 0, current_streak: 0, longest_streak: 0, last_study_date: null } });
  api.prepareLessonVocabulary.mockResolvedValue([]);
  api.reviewVocabulary.mockResolvedValue({ id: 'word-1' });
  api.startSkillReview.mockResolvedValue({ skill_code: 'greetings', label: 'Cumprimentos', mastery_score: 35, difficulty_level: 1, exercise: { ...exercise, id: 'review-1', skill_code: 'greetings' } });
  api.submitSkillReview.mockResolvedValue({ is_correct: true, feedback: 'Muito bem!', explanation: 'Resposta correta.', skill_code: 'greetings', mastery_score: 60, difficulty_level: 2, next_review_at: '2026-12-08T12:00:00.000Z' });
});

describe('EnglishLearningPage · Tec Idiomas estudante', () => {
  it('offers server-backed spaced review and records a successful review', async () => {
    api.getLearningHome.mockResolvedValue({
      due_reviews: 1,
      due_skills: [{ skill_code: 'greetings', label: 'Cumprimentos', mastery_score: 35, difficulty_level: 1, next_review_at: '2026-12-06T10:00:00.000Z' }],
      weak_skills: [{ skill_code: 'greetings', label: 'Cumprimentos', mastery_score: 35, difficulty_level: 1 }],
      stats: { xp: 0, current_streak: 0, longest_streak: 0, last_study_date: null },
    });
    renderPage();

    expect(await screen.findByText('1 revisão para hoje')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar Cumprimentos' }));
    expect(await screen.findByRole('heading', { name: 'Cumprimentos' })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button').find((button) => button.getAttribute('aria-pressed') === 'false' && button.textContent?.includes('Good morning, class.'))!);
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    expect(await screen.findByText('Próxima revisão: 08/12/2026 · domínio 60%')).toBeTruthy();
    expect(api.startSkillReview).toHaveBeenCalledWith('institution-1', 'greetings');
    expect(api.submitSkillReview).toHaveBeenCalledWith('institution-1', 'greetings', { choice: 'Good morning, class.' }, expect.any(String));
  });

  it('distinguishes a review query failure from a confirmed empty queue', async () => {
    api.getLearningHome.mockRejectedValue(new Error('offline'));
    renderPage();

    expect(await screen.findByText(/Não foi possível consultar suas revisões/)).toBeTruthy();
    expect(screen.queryByText(/0 revisões para hoje/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Inglês' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(api.getLearningHome).toHaveBeenCalledTimes(2);
  });

  it('exibe o mapa salvo sem esperar a rede e o preserva quando a atualização falha', async () => {
    api.getCachedMap.mockReturnValue(makeMap());
    api.getMap.mockRejectedValue(new Error('offline'));

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    expect(screen.queryByText(/Carregando seus percursos de idiomas/)).toBeNull();
    expect(await screen.findByText(/Exibindo os dados salvos mais recentes/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Inglês' })).toBeTruthy();
    expect(api.getMap.mock.calls[0].slice(0, 3)).toEqual(['institution-1', false, 'institution-1:student-1']);
  });

  it('mostra o idioma principal enquanto os outros idiomas continuam carregando', async () => {
    let finishRequest: ((value: EnglishCourseMap) => void) | undefined;
    api.getMap.mockImplementation((_institutionId, _forceRefresh, _cacheScope, onUpdate) => new Promise((resolve) => {
      finishRequest = resolve;
      onUpdate?.(makeMap());
    }));

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    expect(screen.queryByText(/Carregando seus percursos de idiomas/)).toBeNull();
    finishRequest?.(makeMap());
  });

  it('mostra Tec Idiomas sem exigir aprovação/release e mantém o conteúdo íntegro em STAGING', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    const trigger = screen.getByRole('button', { name: 'Escolher idioma: Inglês' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Escolher idioma: Espanhol' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Escolher idioma: Coreano' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Como você quer começar?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Começar do zero/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descobrir meu nível/ })).toBeTruthy();
    expect(api.startLesson).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Começar' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Inglês para começar' })).toBeNull();
    expect(screen.queryByText('Frases para usar no dia a dia.')).toBeNull();
    expect(screen.queryByText(/revisão pedagógica|aprovação pedagógica|liberado quando o conteúdo/i)).toBeNull();
    expect(screen.queryByText(/Plano diário|Química|Biologia|Caderno de Erros|V9/i)).toBeNull();
  });

  it('troca o mapa e as métricas quando o estudante escolhe espanhol ou coreano', async () => {
    api.getMap.mockResolvedValue({
      ...makeMap(COURSE_CODES.english, 'AVAILABLE', { completedLessons: 2, xp: 35 }),
      additional_courses: [
        makeMap(COURSE_CODES.spanish, 'AVAILABLE', { completedLessons: 1, xp: 45 }),
        makeMap(COURSE_CODES.korean, 'IN_PROGRESS', { completedLessons: 2, xp: 90 }),
      ],
    });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    const trigger = screen.getByRole('button', { name: 'Escolher idioma: Inglês' });
    fireEvent.click(trigger);
    const spanishOption = screen.getByRole('option', { name: 'Espanhol, 1 concluídas · 45 XP' });
    const koreanOption = screen.getByRole('option', { name: 'Coreano, 2 concluídas · 90 XP' });
    expect(spanishOption).toBeTruthy();
    expect(koreanOption).toBeTruthy();
    expect(screen.queryByRole('option', { name: /lições/ })).toBeNull();
    fireEvent.click(spanishOption);
    expect(await screen.findByRole('heading', { name: 'Espanhol' })).toBeTruthy();
    expect(screen.getByText('1 de 8 lições · 45 XP')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Unidade 2' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Unidade 4' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Escolher idioma: Espanhol' }));
    fireEvent.click(screen.getByRole('option', { name: 'Coreano, 2 concluídas · 90 XP' }));
    expect(await screen.findByRole('heading', { name: 'Coreano' })).toBeTruthy();
    expect(screen.getByText('2 de 8 lições · 90 XP')).toBeTruthy();
  });

  it('exibe romanização no diagnóstico coreano e no feedback sem mudar a resposta original', async () => {
    api.getMap.mockResolvedValue({
      ...makeMap(COURSE_CODES.english),
      additional_courses: [makeMap(COURSE_CODES.korean)],
    });
    renderPage();

    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: 'Escolher idioma: Inglês' }));
    fireEvent.click(screen.getByRole('option', { name: /Coreano/ }));
    expect(await screen.findByRole('heading', { name: 'Como você quer começar?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Descobrir meu nível/ }));

    expect(screen.getAllByText('(annyeonghaseyo)').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('radio', { name: 'Olá — uma saudação educada' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    expect(screen.getAllByText('(annyeonghaseyo)').length).toBeGreaterThan(0);
    expect(api.savePlacement).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
  });

  it('não apresenta a aprovação pedagógica como motivo de bloqueio quando a API marca a lição indisponível', async () => {
    api.getMap.mockResolvedValue(makeMap(COURSE_CODES.english, 'REVIEW_PENDING'));
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Indisponível' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText(/em revisão pedagógica|aguardando revisão/i)).toBeNull();
  });

  it('adapta o diagnóstico, recomenda uma unidade sem alterar o progresso e salva por aluno, instituição e idioma', async () => {
    const initialView = renderPage();
    await screen.findByRole('heading', { name: 'Como você quer começar?' });
    fireEvent.click(screen.getByRole('button', { name: /Descobrir meu nível/ }));

    expect(screen.getByText('O que significa “Good morning”?')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Bom dia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima pergunta' }));
    expect(screen.getByText('Como você entende “My brother lives near the school”?')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Meu irmão está dentro da escola.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(screen.getByRole('status').textContent).toContain('A resposta esperada era');
    fireEvent.click(screen.getByRole('button', { name: 'Próxima pergunta' }));
    expect(screen.getByText('Qual é o sentido de “Thank you”?')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Obrigado(a)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima pergunta' }));
    expect(screen.getByText('O que a pessoa quer saber em “Where is the nearest station?”')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Onde fica a estação mais próxima?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Próxima pergunta' }));
    expect(screen.getByText('Qual é o sentido de “If it rains tomorrow, we’ll stay at home”?')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Se chover amanhã, ficaremos em casa.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver recomendação' }));

    expect(screen.getByText('Você acertou 4 de 5 perguntas.')).toBeTruthy();
    const resultHeading = screen.getByRole('heading', { name: 'Seu ponto de partida recomendado' });
    expect(resultHeading.closest('section')?.textContent).toContain('Recomendação: comece revisando a Unidade 3');
    expect(api.startLesson).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
    const recordKey = 'tec-escola:tec-idiomas:placement:v1:student-1:institution-1:en-US';
    expect(JSON.parse(window.localStorage.getItem(recordKey) ?? 'null')).toMatchObject({ kind: 'ASSESSMENT', score: 4, questionCount: 5, recommendedUnitPosition: 3 });

    initialView.unmount();
    renderPage();
    expect(await screen.findByRole('region', { name: 'Seu resultado inicial' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Como você quer começar?' })).toBeNull();
  }, 15_000);

  it('recupera o diagnóstico remoto em uma sessão sem cache local e mantém progresso e XP intactos', async () => {
    const savedRecord = placementRecord();
    api.getPlacement.mockResolvedValue({ attemptId: 'persisted-attempt', record: savedRecord });
    renderPage();

    expect(await screen.findByRole('region', { name: 'Seu resultado inicial' })).toBeTruthy();
    expect(api.getPlacement).toHaveBeenCalledWith('institution-1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER');
    expect(window.localStorage.getItem('tec-escola:tec-idiomas:placement:v1:student-1:institution-1:en-US')).toContain('"score":4');
    expect(screen.getByText(/sincronizado com sua conta e disponível nos seus dispositivos/i)).toBeTruthy();
    expect(screen.getByText('0 de 16 lições · 0 XP')).toBeTruthy();
    expect(api.startLesson).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
    expect(api.savePlacement).not.toHaveBeenCalled();
  });

  it('concilia cache local antigo para o servidor com chave estável de tentativa', async () => {
    const record = placementRecord();
    const recordKey = 'tec-escola:tec-idiomas:placement:v1:student-1:institution-1:en-US';
    window.localStorage.setItem(recordKey, JSON.stringify(record));
    window.localStorage.setItem(`${recordKey}:attempt-id`, '11111111-1111-4111-8111-111111111111');
    renderPage();

    expect(await screen.findByRole('region', { name: 'Seu resultado inicial' })).toBeTruthy();
    await waitFor(() => expect(api.savePlacement).toHaveBeenCalledTimes(1));
    expect(api.savePlacement).toHaveBeenCalledWith('institution-1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', '11111111-1111-4111-8111-111111111111', record);
    expect(await screen.findByText(/sincronizado com sua conta e disponível nos seus dispositivos/i)).toBeTruthy();
    expect(api.startLesson).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
  });

  it('preserva um diagnóstico local mais recente do que o último remoto e o sincroniza uma vez', async () => {
    const remoteRecord = placementRecord({ score: 2, recommendedUnitPosition: 1, completedAt: '2026-10-28T12:00:00.000Z' });
    const localRecord = placementRecord({ score: 5, recommendedUnitPosition: 4, completedAt: '2026-10-29T13:00:00.000Z' });
    const recordKey = 'tec-escola:tec-idiomas:placement:v1:student-1:institution-1:en-US';
    window.localStorage.setItem(recordKey, JSON.stringify(localRecord));
    window.localStorage.setItem(`${recordKey}:attempt-id`, '22222222-2222-4222-8222-222222222222');
    api.getPlacement.mockResolvedValue({ attemptId: 'older-remote-attempt', record: remoteRecord });
    renderPage();

    expect(await screen.findByRole('region', { name: 'Seu resultado inicial' })).toBeTruthy();
    await waitFor(() => expect(api.savePlacement).toHaveBeenCalledTimes(1));
    expect(api.savePlacement).toHaveBeenCalledWith('institution-1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', '22222222-2222-4222-8222-222222222222', localRecord);
    expect(screen.getByText(/Recomendação: Unidade 4/)).toBeTruthy();
    expect(api.startLesson).not.toHaveBeenCalled();
    expect(api.submitAnswer).not.toHaveBeenCalled();
  });

  it('não mostra a autoavaliação quando o estudante já tem progresso no idioma', async () => {
    api.getMap.mockResolvedValue(makeMap(COURSE_CODES.english, 'AVAILABLE', { completedLessons: 1, xp: 30 }));
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Como você quer começar?' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Próxima lição' })).toBeTruthy();
  });

  it('afasta Continuar e Refazer diagnóstico e zera somente o idioma selecionado após confirmação explícita', async () => {
    const maps = {
      ...makeMap(COURSE_CODES.english, 'AVAILABLE', { completedLessons: 1, xp: 30 }),
      additional_courses: [makeMap(COURSE_CODES.spanish, 'AVAILABLE', { completedLessons: 2, xp: 60 })],
    };
    api.getMap.mockResolvedValue(maps);
    const englishPlacement = 'tec-escola:tec-idiomas:placement:v1:student-1:institution-1:en-US';
    const spanishPlacement = 'tec-escola:tec-idiomas:placement:v1:student-1:institution-1:es-ES';
    window.localStorage.setItem(englishPlacement, JSON.stringify(placementRecord()));
    window.localStorage.setItem(`${englishPlacement}:attempt-id`, 'english-attempt');
    window.localStorage.setItem(spanishPlacement, JSON.stringify(placementRecord({ score: 3 })));
    window.localStorage.setItem(`${spanishPlacement}:attempt-id`, 'spanish-attempt');

    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    const continueButton = screen.getByRole('button', { name: 'Próxima lição' });
    const redoButton = screen.getByRole('button', { name: 'Refazer diagnóstico' });
    expect(continueButton.parentElement).toBe(redoButton.parentElement);
    expect(continueButton.parentElement?.className).toContain('gap-x-5');

    fireEvent.click(screen.getByRole('button', { name: 'Configurações do curso' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resetar curso' }));
    const dialog = screen.getByRole('dialog', { name: 'Resetar Inglês?' });
    const confirm = within(dialog).getByRole('button', { name: 'Resetar curso' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    expect(api.resetCourse).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('textbox', { name: 'Confirmação' }), { target: { value: 'RECOMEÇAR' } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);

    await waitFor(() => expect(api.resetCourse).toHaveBeenCalledWith('institution-1', 'en-US'));
    expect(api.clearMapCache).toHaveBeenCalledWith('institution-1:student-1');
    expect(window.localStorage.getItem(englishPlacement)).toBeNull();
    expect(window.localStorage.getItem(`${englishPlacement}:attempt-id`)).toBeNull();
    expect(window.localStorage.getItem(spanishPlacement)).not.toBeNull();
    expect(window.localStorage.getItem(`${spanishPlacement}:attempt-id`)).toBe('spanish-attempt');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('permite descartar somente a tentativa atual e reabrir a mesma atividade do começo', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Cumprimentos' });
    fireEvent.click(screen.getByRole('button', { name: 'Começar os desafios' }));
    expect(await screen.findByText('Desafio 1 de 7')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Resetar atividade' }));
    const activityDialog = screen.getByRole('dialog', { name: 'Resetar atividade?' });
    expect(activityDialog).toBeTruthy();
    expect(screen.getByText(/O progresso das outras lições continuará salvo/)).toBeTruthy();
    fireEvent.click(within(activityDialog).getByRole('button', { name: 'Resetar atividade' }));

    await waitFor(() => expect(api.resetActivity).toHaveBeenCalledWith('institution-1', COURSE_CODES.english, `${COURSE_CODES.english}-lesson-1`, 'session-1'));
    expect(await screen.findByText('Desafio 1 de 7')).toBeTruthy();
    expect(api.submitAnswer).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abre uma lição e mostra seus exercícios originais', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));

    expect(await screen.findByRole('heading', { name: 'Cumprimentos' })).toBeTruthy();
    expect(screen.getByText('Aprenda a cumprimentar alguém.')).toBeTruthy();
    expect(screen.getByText('7 desafios curtos')).toBeTruthy();
    expect(api.startLesson).toHaveBeenCalledWith('institution-1', `${COURSE_CODES.english}-lesson-1`, COURSE_CODES.english);
  });

  it('apresenta palavras revisadas antes dos exercícios e permite ouvir devagar', async () => {
    const play = vi.fn(() => true);
    restoreAudioProvider = configureLanguageAudioProvider({ play, stop: vi.fn() });
    api.prepareLessonVocabulary.mockResolvedValue([{
      id: 'word-1', locale: 'en-US', word: 'Good morning', translation: 'Bom dia', definition: null,
      part_of_speech: 'expressão', phonetic: null, examples: [{ sentence: 'Good morning, Ana.', translation: 'Bom dia, Ana.' }],
    }]);
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Cumprimentos' });

    expect(await screen.findByRole('heading', { name: 'Conheça antes de praticar' })).toBeTruthy();
    expect(screen.getByText('Good morning')).toBeTruthy();
    expect(screen.queryByText('Bom dia')).toBeNull();
    expect(screen.getByRole('button', { name: 'Começar os desafios' }).hasAttribute('disabled')).toBe(true);
    expect(api.prepareLessonVocabulary).toHaveBeenCalledWith('institution-1', 'session-1');
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir Good morning' }));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ text: 'Good morning', locale: 'en-US', rate: 1, voiceId: '' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir Good morning devagar' }));
    expect(play).toHaveBeenCalledWith(expect.objectContaining({ text: 'Good morning', locale: 'en-US', rate: 0.75, voiceId: '' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    expect(screen.getByText('Bom dia')).toBeTruthy();
    expect(screen.getByText('Good morning, Ana.')).toBeTruthy();
    expect(screen.getByText('expressão')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));
    await waitFor(() => expect(api.reviewVocabulary).toHaveBeenCalledWith('institution-1', 'word-1', 5, 'LISTENING', false));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir apresentação' }));
    expect(screen.getByRole('button', { name: 'Começar os desafios' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Começar os desafios' }));
    expect(await screen.findByText('Desafio 1 de 7')).toBeTruthy();
  });

  it('plays introduced words sequentially only when automatic audio is enabled', async () => {
    const play = vi.fn((request: { text: string; onEnd?: () => void }) => {
      queueMicrotask(() => request.onEnd?.());
      return true;
    });
    const stop = vi.fn();
    restoreAudioProvider = configureLanguageAudioProvider({ play, stop });
    setLanguageAudioAutoPlay(true);
    api.prepareLessonVocabulary.mockResolvedValue([
      { id: 'word-1', locale: 'en-US', word: 'Good morning', translation: 'Bom dia', definition: null, part_of_speech: null, phonetic: null, examples: [] },
      { id: 'word-2', locale: 'en-US', word: 'Good night', translation: 'Boa noite', definition: null, part_of_speech: null, phonetic: null, examples: [] },
    ]);
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Conheça antes de praticar' });
    await waitFor(() => expect(play).toHaveBeenCalledTimes(2));
    expect(play.mock.calls.map(([request]) => request.text)).toEqual(['Good morning', 'Good night']);

    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Praticar associação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Bom dia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lembrei' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Próxima palavra' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Próxima palavra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Revelar significado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Praticar associação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Boa noite' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quero praticar' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Concluir apresentação' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Concluir apresentação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Começar os desafios' }));
    expect(await screen.findByText('Desafio 1 de 7')).toBeTruthy();
    expect(stop).toHaveBeenCalled();
  });

  it('permite iniciar a atividade se a consulta de apresentação de palavras não responder', async () => {
    api.prepareLessonVocabulary.mockReturnValue(new Promise(() => {}));
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Cumprimentos' });
    expect(await screen.findByText('Preparando as palavras desta etapa…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pular apresentação e iniciar' }));
    expect(await screen.findByText('Desafio 1 de 7')).toBeTruthy();
  });

  it('intercala associação e fala entre os desafios sem enviar respostas extras ao servidor', async () => {
    api.prepareLessonVocabulary.mockResolvedValue([
      { id: 'car', locale: 'en-US', word: 'car', translation: 'carro', definition: null, part_of_speech: null, phonetic: null, examples: [] },
      { id: 'water', locale: 'en-US', word: 'water', translation: 'água', definition: null, part_of_speech: null, phonetic: null, examples: [] },
    ]);
    api.submitAnswer
      .mockResolvedValueOnce(answerResult({ next_position: 2, next_exercise: makeSession(2).exercise }))
      .mockResolvedValueOnce(answerResult({ next_position: 3, next_exercise: makeSession(3).exercise }))
      .mockResolvedValueOnce(answerResult({ next_position: 4, next_exercise: makeSession(4).exercise }));
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Conheça antes de praticar' });
    fireEvent.click(screen.getByRole('button', { name: 'Pular apresentação e iniciar' }));
    fireEvent.click(await screen.findByRole('button', { name: /Good morning, class\./ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Próximo desafio' }));
    expect(await screen.findByRole('heading', { name: 'Associe as palavras' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Conferir resposta' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Treinar significado: carro' }));
    fireEvent.click(screen.getByRole('button', { name: 'Treinar palavra: car' }));
    fireEvent.click(screen.getByRole('button', { name: 'Treinar significado: água' }));
    fireEvent.click(screen.getByRole('button', { name: 'Treinar palavra: water' }));
    fireEvent.click(screen.getByRole('button', { name: 'Concluir associação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar lição' }));
    expect(api.submitAnswer).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Monte: “Meu nome é Ana.”')).toBeTruthy();
    for (const token of ['My', 'name', 'is', 'Ana.']) {
      fireEvent.click(screen.getByRole('button', { name: token, exact: true }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Próximo desafio' }));
    fireEvent.click(await screen.findByRole('button', { name: /Good morning, class\./ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Próximo desafio' }));
    expect(await screen.findByRole('heading', { name: 'Pratique a fala' })).toBeTruthy();
    expect(screen.getByText('Fale a palavra 1 de 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pular treino e continuar' }));
    expect(await screen.findByText('Desafio 4 de 7')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Conferir resposta' })).toBeTruthy();
    expect(api.submitAnswer).toHaveBeenCalledTimes(3);
    expect(api.prepareLessonVocabulary).toHaveBeenCalledTimes(1);
  });

  it('mantém idempotência por resposta, permite corrigir erro e concluir o percurso', async () => {
    const randomUUID = vi.fn().mockReturnValueOnce('placement-attempt-key').mockReturnValueOnce('wrong-attempt-key').mockReturnValueOnce('correct-attempt-key');
    vi.stubGlobal('crypto', { randomUUID });
    api.submitAnswer
      .mockResolvedValueOnce(answerResult({ is_correct: false, feedback: 'Quase! Revise a dica e tente novamente.' }))
      .mockResolvedValueOnce(answerResult({ session_complete: true, xp_awarded: 30, total_xp: 30 }));
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Cumprimentos' });
    fireEvent.click(screen.getByRole('button', { name: 'Começar os desafios' }));

    fireEvent.click(await screen.findByRole('button', { name: /Good night, class\./ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(await screen.findByText('Quase! Revise a dica e tente novamente.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    fireEvent.click(screen.getByRole('button', { name: /Good morning, class\./ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    await waitFor(() => expect(api.submitAnswer).toHaveBeenCalledTimes(2));
    expect(api.submitAnswer.mock.calls.map((call) => call[4])).toEqual(['wrong-attempt-key', 'correct-attempt-key']);
    expect(await screen.findByText('+30 XP')).toBeTruthy();
  });

  it('reutiliza a chave idempotente quando a primeira resposta falha na rede', async () => {
    const randomUUID = vi.fn().mockReturnValueOnce('placement-attempt-key').mockReturnValue('retry-safe-key');
    vi.stubGlobal('crypto', { randomUUID });
    api.submitAnswer.mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce(answerResult());
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: /Começar do zero/ }));
    await screen.findByRole('heading', { name: 'Cumprimentos' });
    fireEvent.click(screen.getByRole('button', { name: 'Começar os desafios' }));
    fireEvent.click(await screen.findByRole('button', { name: /Good morning, class\./ }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Conferir resposta' }));

    await waitFor(() => expect(api.submitAnswer).toHaveBeenCalledTimes(2));
    expect(api.submitAnswer.mock.calls[0][4]).toBe('retry-safe-key');
    expect(api.submitAnswer.mock.calls[1][4]).toBe('retry-safe-key');
    expect(randomUUID).toHaveBeenCalledTimes(2);
  });

  it('apresenta palavras antes de retomar a posição persistida da lição', async () => {
    api.getMap.mockResolvedValue(makeMap(COURSE_CODES.english, 'IN_PROGRESS'));
    api.startLesson.mockResolvedValue(makeSession(2));
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('heading', { name: 'Cumprimentos' })).toBeTruthy();
    expect(screen.getByText('Retomando do desafio 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retomar desafio atual' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retomar desafio atual' }));
    expect(await screen.findByText('Desafio 2 de 7')).toBeTruthy();
    expect(screen.getByText('Monte: “Meu nome é Ana.”')).toBeTruthy();
  });

  it('abre por teclado, percorre opções, fecha com Escape e clique externo', async () => {
    api.getMap.mockResolvedValue({
      ...makeMap(), additional_courses: [makeMap(COURSE_CODES.spanish), makeMap(COURSE_CODES.korean)],
    });
    renderPage();
    await screen.findByRole('heading', { name: 'Inglês' });

    const trigger = screen.getByRole('button', { name: 'Escolher idioma: Inglês' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const englishOption = screen.getByRole('option', { name: /^Inglês,/ });
    await waitFor(() => expect(document.activeElement).toBe(englishOption));
    fireEvent.keyDown(englishOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('option', { name: /^Espanhol,/ }));

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
    expect(screen.queryByRole('listbox', { name: 'Meus idiomas' })).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    expect(await screen.findByRole('listbox', { name: 'Meus idiomas' })).toBeTruthy();
    fireEvent.click(trigger);
    expect(screen.queryByRole('listbox', { name: 'Meus idiomas' })).toBeNull();

    fireEvent.click(trigger);
    expect(await screen.findByRole('listbox', { name: 'Meus idiomas' })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'Meus idiomas' })).toBeNull());
  });

  it('persiste idioma por estudante e instituição sem vazar a preferência entre contas', async () => {
    api.getMap.mockResolvedValue({
      ...makeMap(), additional_courses: [makeMap(COURSE_CODES.spanish), makeMap(COURSE_CODES.korean)],
    });
    window.localStorage.setItem('tec-escola:tec-idiomas:language:student-1:institution-1', 'es-ES');
    const firstRender = renderPage();
    expect(await screen.findByRole('heading', { name: 'Espanhol' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Escolher idioma: Espanhol' }));
    fireEvent.click(screen.getByRole('option', { name: /^Coreano,/ }));
    await waitFor(() => expect(window.localStorage.getItem('tec-escola:tec-idiomas:language:student-1:institution-1')).toBe('ko-KR'));

    firstRender.unmount();
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Coreano' })).toBeTruthy();

    cleanup();
    identity.profileId = 'student-2';
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Inglês' })).toBeTruthy();
  });
});
