import { supabase } from '../lib/supabaseClient';
import { isPlacementRecord, type PlacementRecord } from '../lib/tecIdiomasPlacement';
import type { TecLanguageLocale } from '../lib/tecLanguage';
export { tecLanguageDisplayName, tecLanguageLocale, tecLanguageName } from '../lib/tecLanguage';

export type EnglishLessonStatus = 'AVAILABLE' | 'IN_PROGRESS' | 'COMPLETED' | 'LOCKED' | 'REVIEW_PENDING';
export type EnglishExerciseType = 'MULTIPLE_CHOICE' | 'WORD_ORDER' | 'TRANSLATION' | 'LISTENING' | 'MATCHING' | 'FILL_BLANK' | 'SPEAKING';

export interface EnglishLessonSummary {
  id: string;
  course_code?: string;
  position: number;
  title: string;
  status: EnglishLessonStatus;
  exercise_count: number;
  xp_reward: number;
  active_session_id: string | null;
  completed_at: string | null;
}

export interface EnglishUnitSummary {
  id: string;
  position: number;
  title: string;
  description: string;
  lessons: EnglishLessonSummary[];
}

export interface EnglishCourseMap {
  course: {
    code: string;
    title: string;
    description: string;
    version: number;
    publication_status: 'STAGING' | 'PUBLISHED' | 'ARCHIVED';
    review_status: 'PEDAGOGICAL_REVIEW_PENDING' | 'PEDAGOGICAL_REVIEWED' | 'CHANGES_REQUESTED';
  };
  units: EnglishUnitSummary[];
  stats: {
    xp: number;
    current_streak: number;
    longest_streak: number;
    last_study_date: string | null;
  };
  completed_lessons: number;
  total_lessons: number;
  continue_lesson_id: string | null;
  additional_courses?: EnglishCourseMap[];
  additional_courses_error?: boolean;
}

export interface EnglishExercise {
  id: string;
  position: number;
  type: EnglishExerciseType;
  instruction: string;
  prompt: string;
  options: string[];
  word_bank: string[];
  left_items: string[];
  right_items: string[];
  audio_text: string | null;
  skill_code?: string;
  difficulty_level?: number;
  dialogue_speaker?: string | null;
  dialogue_context?: Array<{ speaker: string; text: string }>;
}

export interface EnglishMasterySkill {
  skill_code: string;
  label: string;
  mastery_score: number;
  difficulty_level: number;
  next_review_at?: string;
}

export interface EnglishLearningHome {
  due_reviews: number;
  due_skills: EnglishMasterySkill[];
  weak_skills: EnglishMasterySkill[];
  stats: EnglishCourseMap['stats'];
}

export interface TecLanguageAchievement {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  progress: number;
  target: number;
}

export function getTecLanguageAchievements(progress: { completedLessons: number; xp: number; currentStreak: number; longestStreak: number }): TecLanguageAchievement[] {
  const bounded = (value: number, target: number) => Math.min(target, Math.max(0, value));
  return [
    { id: 'first-lesson', title: 'Primeiro passo', description: 'Concluir uma lição', progress: bounded(progress.completedLessons, 1), target: 1, achieved: progress.completedLessons >= 1 },
    { id: 'five-lessons', title: 'Ritmo de estudo', description: 'Concluir 5 lições', progress: bounded(progress.completedLessons, 5), target: 5, achieved: progress.completedLessons >= 5 },
    { id: 'hundred-xp', title: '100 XP', description: 'Acumular 100 XP de aprendizagem', progress: bounded(progress.xp, 100), target: 100, achieved: progress.xp >= 100 },
    { id: 'three-day-streak', title: 'Constância', description: 'Estudar por 3 dias seguidos', progress: bounded(progress.currentStreak, 3), target: 3, achieved: progress.currentStreak >= 3 },
    { id: 'seven-day-record', title: 'Uma semana', description: 'Alcançar recorde de 7 dias de estudo', progress: bounded(progress.longestStreak, 7), target: 7, achieved: progress.longestStreak >= 7 },
  ];
}

export type TecLanguageVocabularyStatus = 'NEW' | 'LEARNING' | 'FAMILIAR' | 'LEARNED' | 'NEEDS_REVIEW';
export type TecLanguageVocabularyModality = 'READING' | 'LISTENING' | 'WRITTEN' | 'SPEAKING';

export interface TecLanguageVocabularyEntry {
  id: string;
  locale: TecLanguageLocale;
  word: string;
  translation: string;
  definition: string | null;
  part_of_speech: string | null;
  phonetic: string | null;
  examples: Array<{ sentence?: string; translation?: string }>;
  synonyms: string[];
  variants: string[];
  grammatical_gender: string | null;
  plural: string | null;
  difficulty_level: number | null;
  cefr_level: string | null;
  status: TecLanguageVocabularyStatus;
  exposures: number;
  correct_count: number;
  incorrect_count: number;
  correct_streak: number;
  interval_days: number;
  ease_factor: number;
  mastery_score: number;
  next_review_at: string;
  last_reviewed_at: string | null;
  modality_stats: Record<string, number>;
  created_at: string;
  updated_at: string;
}

export interface SaveTecLanguageVocabularyInput {
  locale: TecLanguageLocale;
  word: string;
  translation: string;
  definition?: string;
  part_of_speech?: string;
  phonetic?: string;
  examples?: Array<{ sentence: string; translation?: string }>;
  synonyms?: string[];
  variants?: string[];
  grammatical_gender?: string;
  plural?: string;
  difficulty_level?: number;
  cefr_level?: string;
}

export type TecLanguageLessonWord = Pick<TecLanguageVocabularyEntry, 'id' | 'locale' | 'word' | 'translation' | 'definition' | 'part_of_speech' | 'phonetic' | 'examples'>;

export interface TecLanguageVocabularyReviewEvent {
  id: string;
  word: string;
  translation: string;
  quality: number;
  modality: TecLanguageVocabularyModality;
  used_hint: boolean;
  created_at: string;
}

export interface EnglishSkillReview {
  skill_code: string;
  label: string;
  mastery_score: number;
  difficulty_level: number;
  exercise: EnglishExercise;
}

export interface EnglishSkillReviewResult {
  is_correct: boolean;
  feedback: string;
  explanation: string;
  skill_code: string;
  mastery_score: number;
  difficulty_level: number;
  next_review_at: string;
}

export interface EnglishLessonSession {
  session_id: string;
  lesson_id: string;
  course_code?: string;
  lesson_title: string;
  lesson_intro: string;
  unit_title: string;
  status: 'IN_PROGRESS' | 'COMPLETED';
  current_position: number;
  total_exercises: number;
  exercise: EnglishExercise | null;
}

export interface TecLanguageCourseResetResult {
  reset: true;
  locale: TecLanguageLocale;
  course_codes: string[];
  sessions_removed: number;
  progress_removed: number;
  answer_attempts_removed: number;
  global_xp_removed: number;
  course_xp_removed: true;
  placement_removed: true;
  replayed: boolean;
}

export interface EnglishAnswerResult {
  is_correct: boolean;
  feedback: string;
  explanation: string;
  session_complete: boolean;
  next_position: number;
  total_exercises: number;
  xp_awarded: number;
  total_xp: number;
  current_streak: number;
  next_exercise: EnglishExercise | null;
}

export const TEC_IDIOMAS_V3_COURSES = [
  'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION',
  'TEC_SPANISH_FOUNDATIONS_V1',
  'TEC_KOREAN_FOUNDATIONS_V1',
] as const;

export const TEC_IDIOMAS_V4_COURSES = [
  'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
  'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER',
  'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER',
] as const;

export interface TecLanguagePlacement {
  attemptId: string | null;
  record: PlacementRecord | null;
}

export function tecLanguagePlacementCourseCode(locale: TecLanguageLocale): typeof TEC_IDIOMAS_V4_COURSES[number] | null {
  switch (locale) {
    case 'en-US': return 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER';
    case 'es-ES': return 'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER';
    case 'ko-KR': return 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER';
    default: return null;
  }
}

const TEC_IDIOMAS_RUNTIME_COURSES = [...TEC_IDIOMAS_V4_COURSES, ...TEC_IDIOMAS_V3_COURSES];
const TEC_IDIOMAS_COURSE_PAIRS = [
  ['TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', 'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION'],
  ['TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 'TEC_SPANISH_FOUNDATIONS_V1'],
  ['TEC_KOREAN_FOUNDATIONS_V2_BEGINNER', 'TEC_KOREAN_FOUNDATIONS_V1'],
] as const;

const COURSE_MAP_CACHE_TTL_MS = 15 * 60_000;
const COURSE_MAP_PERSISTED_MAX_AGE_MS = 24 * 60 * 60_000;
const COURSE_MAP_STORAGE_PREFIX = 'tec-escola:tec-idiomas:course-map:v1:';
type CourseMapUpdateListener = (data: EnglishCourseMap) => void;
type CourseMapCacheEntry = {
  data?: EnglishCourseMap;
  expiresAt: number;
  cachedAt?: number;
  partial?: boolean;
  request?: Promise<EnglishCourseMap>;
  listeners?: Set<CourseMapUpdateListener>;
};
type PersistedCourseMap = {
  cachedAt: number;
  data: EnglishCourseMap;
  version: 1;
};
const courseMapCache = new Map<string, CourseMapCacheEntry>();

function courseMapStorageKey(cacheScope: string): string {
  return `${COURSE_MAP_STORAGE_PREFIX}${encodeURIComponent(cacheScope)}`;
}

function readPersistedCourseMap(cacheScope: string): PersistedCourseMap | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(courseMapStorageKey(cacheScope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedCourseMap>;
    if (parsed.version !== 1 || typeof parsed.cachedAt !== 'number' || !parsed.data) return null;
    if (Date.now() - parsed.cachedAt > COURSE_MAP_PERSISTED_MAX_AGE_MS) return null;
    return parsed as PersistedCourseMap;
  } catch {
    return null;
  }
}

function persistCourseMap(cacheScope: string, data: EnglishCourseMap): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedCourseMap = { version: 1, cachedAt: Date.now(), data };
    window.localStorage.setItem(courseMapStorageKey(cacheScope), JSON.stringify(payload));
  } catch {
    // Cache persistence is optional and must never block the learning flow.
  }
}

function unwrap<T>(data: T | null, error: { message: string } | null, operation: string): T {
  if (error) throw new Error(error.message || operation);
  if (data === null) throw new Error(operation);
  return data;
}

export function isMissingTecEnglishRpc(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return candidate.code === 'PGRST202'
    || (typeof candidate.message === 'string' && candidate.message.includes('Could not find the function'));
}

function isExpectedCourseUnavailable(error: { code?: string; message?: string } | null): boolean {
  return error?.code === '42501' && error.message?.includes('TEC_ENGLISH_COURSE_NOT_AVAILABLE') === true;
}

function attachCourseCode(course: EnglishCourseMap): EnglishCourseMap {
  const courseCode = course.course.code;
  return {
    ...course,
    units: course.units.map((unit) => ({
      ...unit,
      lessons: unit.lessons.map((lesson) => ({ ...lesson, course_code: courseCode })),
    })),
  };
}

function isTecIdiomasRuntimeCourse(courseCode: string): boolean {
  return (TEC_IDIOMAS_RUNTIME_COURSES as readonly string[]).includes(courseCode);
}

function hasCourseActivity(course: EnglishCourseMap): boolean {
  return course.completed_lessons > 0 || course.stats.xp > 0
    || course.units.some((unit) => unit.lessons.some((lesson) => Boolean(lesson.active_session_id)));
}

async function loadRuntimeCourse(
  institutionId: string,
  courseCode: string,
): Promise<{ course: EnglishCourseMap | null; courseLoadError: boolean; runtimeMissing: boolean }> {
  try {
    const response = await supabase.rpc('get_tec_language_course_map_v1', {
      p_institution_id: institutionId,
      p_course_code: courseCode,
    });
    if (response.error) {
      if (isMissingTecEnglishRpc(response.error)) {
        return { course: null, courseLoadError: false, runtimeMissing: true };
      }
      if (isExpectedCourseUnavailable(response.error)) {
        return { course: null, courseLoadError: false, runtimeMissing: false };
      }
      return { course: null, courseLoadError: true, runtimeMissing: false };
    }
    return {
      course: response.data ? attachCourseCode(response.data as EnglishCourseMap) : null,
      courseLoadError: false,
      runtimeMissing: false,
    };
  } catch {
    return { course: null, courseLoadError: true, runtimeMissing: false };
  }
}

function lockUnstartedLegacyCourse(course: EnglishCourseMap): EnglishCourseMap {
  return {
    ...course,
    units: course.units.map((unit) => ({
      ...unit,
      lessons: unit.lessons.map((lesson) => lesson.status === 'AVAILABLE' || lesson.status === 'IN_PROGRESS'
        ? { ...lesson, status: 'LOCKED' }
        : lesson),
    })),
    continue_lesson_id: null,
  };
}

export function orderTecLanguageCourses(courses: EnglishCourseMap[]): EnglishCourseMap[] {
  const byCode = new Map(courses.map((course) => [course.course.code, course]));
  const ordered: EnglishCourseMap[] = [];
  const pairedCodes = new Set<string>(TEC_IDIOMAS_COURSE_PAIRS.flat());
  for (const [beginnerCode, legacyCode] of TEC_IDIOMAS_COURSE_PAIRS) {
    const beginner = byCode.get(beginnerCode);
    const legacy = byCode.get(legacyCode);
    if (!beginner && legacy) { ordered.push(legacy); continue; }
    if (!legacy && beginner) { ordered.push(beginner); continue; }
    if (!beginner || !legacy) continue;
    if (hasCourseActivity(legacy)) {
      ordered.push(legacy, beginner);
      continue;
    }
    ordered.push(beginner);
    const beginnerComplete = beginner.total_lessons > 0 && beginner.completed_lessons >= beginner.total_lessons;
    ordered.push(beginnerComplete ? legacy : lockUnstartedLegacyCourse(legacy));
  }
  for (const course of courses) if (!pairedCodes.has(course.course.code)) ordered.push(course);
  return ordered;
}

export const tecEnglishService = {
  async getPlacement(institutionId: string, courseCode: string): Promise<TecLanguagePlacement> {
    const { data, error } = await supabase.rpc('get_tec_language_placement_v1', {
      p_institution_id: institutionId,
      p_course_code: courseCode,
    });
    const payload = unwrap(data as { attemptId?: unknown; record?: unknown } | null, error, 'Não foi possível recuperar seu resultado inicial.');
    if (payload.record === null || payload.record === undefined) return { attemptId: null, record: null };
    if (typeof payload.attemptId !== 'string' || !isPlacementRecord(payload.record)) {
      throw new Error('TEC_IDIOMAS_PLACEMENT_INVALID_RESPONSE');
    }
    return { attemptId: payload.attemptId, record: payload.record };
  },

  async savePlacement(institutionId: string, courseCode: string, attemptId: string, record: PlacementRecord): Promise<TecLanguagePlacement> {
    const { data, error } = await supabase.rpc('save_tec_language_placement_v1', {
      p_institution_id: institutionId,
      p_course_code: courseCode,
      p_attempt_id: attemptId,
      p_record: record,
    });
    const payload = unwrap(data as { attemptId?: unknown; record?: unknown } | null, error, 'Não foi possível sincronizar seu resultado inicial.');
    if (typeof payload.attemptId !== 'string' || !isPlacementRecord(payload.record)) {
      throw new Error('TEC_IDIOMAS_PLACEMENT_INVALID_RESPONSE');
    }
    return { attemptId: payload.attemptId, record: payload.record };
  },

  async getLegacyMap(institutionId: string): Promise<EnglishCourseMap> {
    const { data, error } = await supabase.rpc('get_tec_english_map_v1', { p_institution_id: institutionId });
    const base = attachCourseCode(unwrap(data as EnglishCourseMap | null, error, 'Não foi possível carregar seu caminho de inglês.'));
    let v2: EnglishCourseMap | null = null;
    let additionalCoursesError = false;
    for (const courseCode of ['TEC_ENGLISH_FOUNDATIONS_V2', 'TEC_ENGLISH_FOUNDATIONS_V2_TEST']) {
      try {
        const response = await supabase.rpc('get_tec_english_course_map_v2', {
          p_institution_id: institutionId,
          p_course_code: courseCode,
        });
        if (isExpectedCourseUnavailable(response.error)) continue;
        if (response.error) {
          if (!isMissingTecEnglishRpc(response.error)) additionalCoursesError = true;
          break;
        }
        if (response.data) {
          v2 = attachCourseCode(response.data as EnglishCourseMap);
          break;
        }
      } catch {
        additionalCoursesError = true;
        break;
      }
    }
    return { ...base, additional_courses: v2 ? [v2] : [], additional_courses_error: additionalCoursesError };
  },

  getCachedMap(cacheScope: string): EnglishCourseMap | null {
    const now = Date.now();
    const cached = courseMapCache.get(cacheScope);
    if (cached?.data && (!cached.partial || cached.request)) {
      const cachedAt = cached.cachedAt ?? cached.expiresAt - COURSE_MAP_CACHE_TTL_MS;
      if (now - cachedAt <= COURSE_MAP_PERSISTED_MAX_AGE_MS) return cached.data;
    }

    const persisted = readPersistedCourseMap(cacheScope);
    if (!persisted) return null;

    courseMapCache.set(cacheScope, {
      ...cached,
      data: persisted.data,
      cachedAt: persisted.cachedAt,
      expiresAt: persisted.cachedAt + COURSE_MAP_CACHE_TTL_MS,
    });
    return persisted.data;
  },

  async getMap(
    institutionId: string,
    forceRefresh = false,
    cacheScope = institutionId,
    onUpdate?: CourseMapUpdateListener,
  ): Promise<EnglishCourseMap> {
    const cached = courseMapCache.get(cacheScope);
    if (!forceRefresh && cached?.data && cached.expiresAt > Date.now()) return cached.data;
    if (!forceRefresh && cached?.request) {
      if (onUpdate) {
        if (cached.partial && cached.data) onUpdate(cached.data);
        else cached.listeners?.add(onUpdate);
      }
      return cached.request;
    }

    if (!forceRefresh) {
      const persisted = readPersistedCourseMap(cacheScope);
      if (persisted) {
        const expiresAt = persisted.cachedAt + COURSE_MAP_CACHE_TTL_MS;
        courseMapCache.set(cacheScope, { data: persisted.data, cachedAt: persisted.cachedAt, expiresAt });
        if (expiresAt > Date.now()) return persisted.data;
      }
    }

    const listeners = new Set<CourseMapUpdateListener>(onUpdate ? [onUpdate] : []);
    const request = (async () => {
      const courseRequests = TEC_IDIOMAS_RUNTIME_COURSES.map((courseCode) => loadRuntimeCourse(institutionId, courseCode));
      const allResults = Promise.all(courseRequests);
      const buildMap = (results: Awaited<(typeof courseRequests)[number]>[]): EnglishCourseMap | null => {
        const courses = results.flatMap((result) => result.course ? [result.course] : []);
        const courseLoadError = results.some((result) => result.courseLoadError);
        const runtimeMissing = results.some((result) => result.runtimeMissing);
        const [primary, ...additionalCourses] = orderTecLanguageCourses(courses);
        return primary
          ? { ...primary, additional_courses: additionalCourses, additional_courses_error: courseLoadError || runtimeMissing }
          : null;
      };

      const primaryMap = buildMap(await Promise.all(courseRequests.slice(0, 2)));
      if (primaryMap) {
        const current = courseMapCache.get(cacheScope);
        if (current?.request === request) {
          courseMapCache.set(cacheScope, { ...current, data: primaryMap, cachedAt: Date.now(), expiresAt: 0, partial: true });
          for (const listener of current.listeners ?? []) {
            try {
              listener(primaryMap);
            } catch {
              // UI observers must not interrupt the underlying course request.
            }
          }
        }
      }

      const results = await allResults;
      const completeMap = buildMap(results);
      if (completeMap) return completeMap;
      const runtimeMissing = results.some((result) => result.runtimeMissing);
      const courseLoadError = results.some((result) => result.courseLoadError);
      throw new Error(runtimeMissing
        ? 'O percurso Tec Idiomas ainda não está instalado no serviço da escola.'
        : courseLoadError
        ? 'Não foi possível carregar os percursos de idiomas. Tente novamente.'
        : 'Os percursos de idiomas não estão disponíveis para esta instituição no momento.');
    })();

    courseMapCache.set(cacheScope, {
      ...cached,
      expiresAt: 0,
      request,
      listeners,
      partial: false,
    });
    try {
      const data = await request;
      if (courseMapCache.get(cacheScope)?.request === request) {
        const cachedAt = Date.now();
        courseMapCache.set(cacheScope, { data, cachedAt, expiresAt: cachedAt + COURSE_MAP_CACHE_TTL_MS });
        persistCourseMap(cacheScope, data);
      }
      return data;
    } catch (error) {
      if (courseMapCache.get(cacheScope)?.request === request) {
        if (cached?.data) {
          courseMapCache.set(cacheScope, { ...cached, expiresAt: 0, request: undefined });
        } else {
          courseMapCache.delete(cacheScope);
        }
      }
      throw error;
    }
  },

  clearMapCache(cacheScope?: string): void {
    if (cacheScope) {
      courseMapCache.delete(cacheScope);
      if (typeof window !== 'undefined') {
        try { window.localStorage.removeItem(courseMapStorageKey(cacheScope)); } catch { /* optional cache */ }
      }
    } else {
      courseMapCache.clear();
    }
  },

  async startLesson(institutionId: string, lessonId: string, courseCode = 'TEC_ENGLISH_FOUNDATIONS'): Promise<EnglishLessonSession> {
    const isV2 = courseCode.startsWith('TEC_ENGLISH_FOUNDATIONS_V2');
    const { data, error } = isTecIdiomasRuntimeCourse(courseCode)
      ? await supabase.rpc('start_tec_language_lesson_v1', { p_institution_id: institutionId, p_course_code: courseCode, p_lesson_id: lessonId })
      : isV2
        ? await supabase.rpc('start_tec_english_lesson_v2', { p_institution_id: institutionId, p_course_code: courseCode, p_lesson_id: lessonId })
        : await supabase.rpc('start_tec_english_lesson_v1', { p_institution_id: institutionId, p_lesson_id: lessonId });
    const session = unwrap(data as EnglishLessonSession | null, error, 'Não foi possível abrir esta lição.');
    return { ...session, course_code: courseCode };
  },

  async getSession(institutionId: string, sessionId: string, courseCode = 'TEC_ENGLISH_FOUNDATIONS'): Promise<EnglishLessonSession> {
    const isV2 = courseCode.startsWith('TEC_ENGLISH_FOUNDATIONS_V2');
    const { data, error } = isTecIdiomasRuntimeCourse(courseCode)
      ? await supabase.rpc('get_tec_language_session_v1', { p_institution_id: institutionId, p_course_code: courseCode, p_session_id: sessionId })
      : isV2
        ? await supabase.rpc('get_tec_english_session_v2', { p_institution_id: institutionId, p_course_code: courseCode, p_session_id: sessionId })
        : await supabase.rpc('get_tec_english_session_v1', { p_institution_id: institutionId, p_session_id: sessionId });
    const session = unwrap(data as EnglishLessonSession | null, error, 'Não foi possível retomar esta lição.');
    return { ...session, course_code: courseCode };
  },

  async submitAnswer(
    institutionId: string,
    sessionId: string,
    exerciseId: string,
    response: Record<string, unknown>,
    idempotencyKey: string,
    courseCode = 'TEC_ENGLISH_FOUNDATIONS',
  ): Promise<EnglishAnswerResult> {
    const isV2 = courseCode.startsWith('TEC_ENGLISH_FOUNDATIONS_V2');
    const { data, error } = isTecIdiomasRuntimeCourse(courseCode)
      ? await supabase.rpc('submit_tec_language_answer_v1', { p_institution_id: institutionId, p_course_code: courseCode, p_session_id: sessionId, p_exercise_id: exerciseId, p_response: response, p_idempotency_key: idempotencyKey })
      : isV2
        ? await supabase.rpc('submit_tec_english_answer_v2', { p_institution_id: institutionId, p_course_code: courseCode, p_session_id: sessionId, p_exercise_id: exerciseId, p_response: response, p_idempotency_key: idempotencyKey })
        : await supabase.rpc('submit_tec_english_answer_v1', { p_institution_id: institutionId, p_session_id: sessionId, p_exercise_id: exerciseId, p_response: response, p_idempotency_key: idempotencyKey });
    return unwrap(data as EnglishAnswerResult | null, error, 'Não foi possível conferir sua resposta.');
  },

  async resetActivity(institutionId: string, courseCode: string, lessonId: string, sessionId: string): Promise<EnglishLessonSession> {
    const { data, error } = await supabase.rpc('reset_tec_language_activity_v1', {
      p_institution_id: institutionId,
      p_course_code: courseCode,
      p_lesson_id: lessonId,
      p_session_id: sessionId,
    });
    const session = unwrap(data as EnglishLessonSession | null, error, 'Não foi possível recomeçar esta atividade.');
    return { ...session, course_code: courseCode };
  },

  async resetCourse(institutionId: string, locale: TecLanguageLocale): Promise<TecLanguageCourseResetResult> {
    const { data, error } = await supabase.rpc('reset_tec_language_course_v1', {
      p_institution_id: institutionId,
      p_locale: locale.startsWith('es') ? 'es' : locale.startsWith('ko') ? 'ko' : 'en',
    });
    return unwrap(data as TecLanguageCourseResetResult | null, error, 'Não foi possível zerar seu progresso neste idioma.');
  },

  async getLearningHome(institutionId: string): Promise<EnglishLearningHome> {
    const { data, error } = await supabase.rpc('get_tec_english_learning_home_v2', { p_institution_id: institutionId });
    return unwrap(data as EnglishLearningHome | null, error, 'Não foi possível carregar seu resumo de aprendizagem.');
  },

  async getVocabulary(institutionId: string, locale: TecLanguageLocale, limit = 50, offset = 0): Promise<TecLanguageVocabularyEntry[]> {
    const { data, error } = await supabase.rpc('get_tec_language_vocabulary_v1', {
      p_institution_id: institutionId, p_locale: locale, p_status: null, p_limit: limit, p_offset: offset,
    });
    return unwrap(data as TecLanguageVocabularyEntry[] | null, error, 'Não foi possível carregar seu vocabulário.');
  },

  async prepareLessonVocabulary(institutionId: string, sessionId: string): Promise<TecLanguageLessonWord[]> {
    const { data, error } = await supabase.rpc('prepare_tec_language_lesson_vocabulary_v1', {
      p_institution_id: institutionId, p_session_id: sessionId,
    });
    return unwrap(data as TecLanguageLessonWord[] | null, error, 'Não foi possível preparar as palavras desta etapa.');
  },

  async getVocabularyReviewHistory(institutionId: string, locale: TecLanguageLocale, limit = 20): Promise<TecLanguageVocabularyReviewEvent[]> {
    const { data, error } = await supabase.rpc('get_tec_language_vocabulary_history_v1', {
      p_institution_id: institutionId, p_locale: locale, p_limit: limit,
    });
    return unwrap(data as TecLanguageVocabularyReviewEvent[] | null, error, 'Não foi possível carregar o histórico de revisões.');
  },

  async saveVocabulary(institutionId: string, entry: SaveTecLanguageVocabularyInput): Promise<TecLanguageVocabularyEntry> {
    const { data, error } = await supabase.rpc('save_tec_language_vocabulary_v1', {
      p_institution_id: institutionId,
      p_locale: entry.locale,
      p_word: entry.word,
      p_translation: entry.translation,
      p_definition: entry.definition ?? null,
      p_part_of_speech: entry.part_of_speech ?? null,
      p_phonetic: entry.phonetic ?? null,
      p_examples: entry.examples ?? [],
      p_synonyms: entry.synonyms ?? [],
      p_variants: entry.variants ?? [],
      p_grammatical_gender: entry.grammatical_gender ?? null,
      p_plural: entry.plural ?? null,
      p_difficulty_level: entry.difficulty_level ?? null,
      p_cefr_level: entry.cefr_level ?? null,
    });
    return unwrap(data as TecLanguageVocabularyEntry | null, error, 'Não foi possível salvar esta palavra.');
  },

  async reviewVocabulary(institutionId: string, vocabularyId: string, quality: number, modality: TecLanguageVocabularyModality, usedHint = false): Promise<TecLanguageVocabularyEntry> {
    const { data, error } = await supabase.rpc('record_tec_language_vocabulary_review_v1', {
      p_institution_id: institutionId,
      p_vocabulary_id: vocabularyId,
      p_quality: quality,
      p_modality: modality,
      p_used_hint: usedHint,
    });
    return unwrap(data as TecLanguageVocabularyEntry | null, error, 'Não foi possível registrar esta revisão.');
  },

  async deleteVocabulary(institutionId: string, vocabularyId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc('delete_tec_language_vocabulary_v1', {
      p_institution_id: institutionId, p_vocabulary_id: vocabularyId,
    });
    return unwrap(data as boolean | null, error, 'Não foi possível excluir esta palavra.');
  },

  async getSkillReviewQueue(institutionId: string): Promise<EnglishMasterySkill[]> {
    const { data, error } = await supabase.rpc('get_tec_english_skill_review_queue_v2', { p_institution_id: institutionId });
    return unwrap(data as EnglishMasterySkill[] | null, error, 'Não foi possível carregar suas revisões.');
  },

  async startSkillReview(institutionId: string, skillCode: string): Promise<EnglishSkillReview> {
    const { data, error } = await supabase.rpc('start_tec_english_skill_review_v2', { p_institution_id: institutionId, p_skill_code: skillCode });
    return unwrap(data as EnglishSkillReview | null, error, 'Não foi possível iniciar esta revisão.');
  },

  async submitSkillReview(institutionId: string, skillCode: string, response: Record<string, unknown>, idempotencyKey: string): Promise<EnglishSkillReviewResult> {
    const { data, error } = await supabase.rpc('submit_tec_english_skill_review_v2', {
      p_institution_id: institutionId, p_skill_code: skillCode, p_response: response, p_idempotency_key: idempotencyKey,
    });
    return unwrap(data as EnglishSkillReviewResult | null, error, 'Não foi possível conferir esta revisão.');
  },

};
