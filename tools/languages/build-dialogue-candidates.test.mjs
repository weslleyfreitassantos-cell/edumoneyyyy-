import { describe, expect, it } from 'vitest';

import { courses as legacyCourses } from '../../content/languages/tec-idiomas-v3.mjs';
import { buildDialogueCandidates } from './build-dialogue-candidates.mjs';

describe('dialogue curriculum candidates', () => {
  it('copies authored legacy dialogue verbatim and keeps it pending review without inventing audio', () => {
    const [course] = legacyCourses;
    const [unit] = course.units;
    const [lesson] = unit.lessons;
    const [candidate] = buildDialogueCandidates([course]);

    expect(candidate).toMatchObject({
      status: 'DRAFT', reviewStatus: 'PEDAGOGICAL_REVIEW_PENDING',
      locale: course.course.languageCode, courseCode: course.course.code,
      unitId: unit.id, lessonId: lesson.id, lessonTitle: lesson.title,
      turns: [{ speaker: lesson.dialogueSpeaker, text: lesson.dialogueQuestion, translation: null }],
      options: lesson.dialogueOptions, acceptedAnswers: [lesson.dialogueAnswer],
      audioAsset: null, source: 'AUTHORED_CURRICULUM_EXACT_COPY',
    });
  });

  it('preserves reviewed structured fields as draft candidates and skips lessons without dialogue', () => {
    const courses = [{ code: 'sample', locale: 'es-ES', units: [{ id: 'u', lessons: [
      { id: 'l1', title: 'Conversation', activities: [{ prompt: 'Choose a reply', options: ['A', 'B'], accepted: ['A'], dialogue_context: [{ speaker: 'Marta', text: 'Hola', translation: 'Olá' }] }] },
      { id: 'l2', title: 'Words', activities: [{ type: 'MATCHING', prompt: 'Match', options: [] }] },
    ] }] }];
    const [candidate] = buildDialogueCandidates(courses);

    expect(candidate).toMatchObject({ status: 'DRAFT', locale: 'es-ES', turns: [{ speaker: 'Marta', text: 'Hola', translation: 'Olá' }], options: ['A', 'B'], acceptedAnswers: ['A'] });
    expect(buildDialogueCandidates(courses)).toHaveLength(1);
  });
});
