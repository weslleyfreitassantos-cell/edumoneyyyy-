import { describe, expect, it } from 'vitest';

import { analyzeVocabularyCoverage } from './analyze-vocabulary-coverage.mjs';

describe('language vocabulary coverage analysis', () => {
  it('reports lesson links, repeated terms, translation conflicts, and audio coverage without publishing', () => {
    const courses = [{
      code: 'TEC_ENGLISH_CANDIDATES', locale: 'en-US', units: [{ id: 'unit-1', lessons: [
        { id: 'lesson-1', title: 'Greetings', vocabulary: [['Hello', 'Olá'], ['Bye', 'Tchau']], activities: [
          { type: 'WORD_ORDER' }, { type: 'LISTENING', dialogue_context: [{ speaker: 'A', text: 'Hello.' }] },
        ] },
        { id: 'lesson-2', title: 'More greetings', vocabulary: [['hello', 'Oi'], ['Thanks', 'Obrigado']] },
        { id: 'lesson-3', title: 'No list', vocabulary: [] },
      ] }],
    }];
    const report = analyzeVocabularyCoverage(courses, { assets: [
      { locale: 'en-US', text: 'Hello', status: 'APPROVED' },
      { locale: 'en-US', text: 'Bye', status: 'DRAFT' },
    ] });

    expect(report.reportStatus).toBe('ANALYSIS_ONLY_NOT_PUBLISHABLE');
    expect(report.totals).toMatchObject({ courseCount: 1, lessonCount: 3, lessonsWithoutVocabulary: 1, vocabularyOccurrences: 4, exerciseOccurrences: 2, dialogueActivities: 1, structuredStoryLessons: 0, uniqueLocaleTerms: 3, termsWithTranslationConflicts: 1 });
    expect(report.courses[0]).toMatchObject({ lessonsWithoutVocabulary: 1, repeatedOccurrences: 1, exerciseCount: 2, exerciseTypes: { WORD_ORDER: 1, LISTENING: 1 }, dialogueActivities: 1, audioCoverage: { approved: 2, draft: 1, missing: 1 } });
    expect(report.translationConflicts[0]).toMatchObject({ term: 'Hello', translations: ['oi', 'olá'] });
  });

  it('flags missing terms or translations and treats empty source content safely', () => {
    const report = analyzeVocabularyCoverage([{ code: 'empty', locale: 'es-ES', units: [{ id: 'unit', lessons: [
      { id: 'lesson', vocabulary: [['', 'traducción'], ['palabra', '']] },
    ] }] }], { assets: [] });

    expect(report.totals.incompleteEntries).toBe(2);
    expect(report.incompleteEntries.map((entry) => entry.reason)).toEqual(['MISSING_TERM', 'MISSING_TRANSLATION']);
    expect(analyzeVocabularyCoverage([], { assets: [] }).totals.vocabularyOccurrences).toBe(0);
  });

  it('reads legacy course envelopes and structured matching pairs', () => {
    const report = analyzeVocabularyCoverage([{
      course: { code: 'TEC_ENGLISH_LEGACY', languageCode: 'en-US' },
      units: [{ id: 'legacy-unit', lessons: [{ id: 'legacy-lesson', orderPt: 'Monte a frase', dialogueQuestion: 'How are you?', listeningText: 'Good morning', pairs: { 'Good morning': 'Bom dia' } }] }],
    }], { assets: [] });

    expect(report.courses[0]).toMatchObject({ courseCode: 'TEC_ENGLISH_LEGACY', locale: 'en-US', vocabularyOccurrences: 1, exerciseTypes: { WORD_ORDER: 1, DIALOGUE: 1, LISTENING: 1 }, dialogueActivities: 1 });
    expect(report.incompleteEntries).toEqual([]);
  });
});
