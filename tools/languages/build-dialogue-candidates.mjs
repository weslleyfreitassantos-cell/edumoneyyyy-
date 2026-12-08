import { pathToFileURL } from 'node:url';

import { courses as legacyCourses } from '../../content/languages/tec-idiomas-v3.mjs';
import { courses as currentCourses } from '../../content/languages/tec-idiomas-v4.mjs';

function courseInfo(course) {
  const source = course.course ?? course;
  return {
    code: source.code,
    locale: source.languageCode ?? source.locale,
    version: source.version ?? course.version ?? null,
  };
}

export function buildDialogueCandidates(courses) {
  return courses.flatMap((course) => {
    const info = courseInfo(course);
    return (course.units ?? []).flatMap((unit) => (unit.lessons ?? []).flatMap((lesson) => {
      if (Array.isArray(lesson.activities)) {
        return lesson.activities.flatMap((activity, index) => {
          const turns = Array.isArray(activity.dialogue_context) ? activity.dialogue_context : [];
          if (!turns.length || !activity.prompt || !Array.isArray(activity.options) || !activity.options.length) return [];
          return [{
            id: `${info.code}:${lesson.id}:${index + 1}`,
            status: 'DRAFT',
            reviewStatus: 'PEDAGOGICAL_REVIEW_PENDING',
            locale: info.locale,
            courseCode: info.code,
            courseVersion: info.version,
            unitId: unit.id,
            lessonId: lesson.id,
            lessonTitle: lesson.title,
            turns: turns.map((turn) => ({ speaker: turn.speaker, text: turn.text, translation: turn.translation ?? null })),
            prompt: activity.prompt,
            options: [...activity.options],
            acceptedAnswers: [...(activity.accepted ?? [])],
            explanation: activity.explanation ?? null,
            audioAsset: null,
            source: 'AUTHORED_CURRICULUM_EXACT_COPY',
          }];
        });
      }

      if (!lesson.dialogueSpeaker || !lesson.dialogueQuestion || !Array.isArray(lesson.dialogueOptions) || !lesson.dialogueOptions.length) return [];
      return [{
        id: `${info.code}:${lesson.id}:dialogue`,
        status: 'DRAFT',
        reviewStatus: 'PEDAGOGICAL_REVIEW_PENDING',
        locale: info.locale,
        courseCode: info.code,
        courseVersion: info.version,
        unitId: unit.id,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        turns: [{ speaker: lesson.dialogueSpeaker, text: lesson.dialogueQuestion, translation: null }],
        prompt: lesson.objective ?? lesson.title,
        options: [...lesson.dialogueOptions],
        acceptedAnswers: lesson.dialogueAnswer ? [lesson.dialogueAnswer] : [],
        explanation: null,
        audioAsset: null,
        source: 'AUTHORED_CURRICULUM_EXACT_COPY',
      }];
    }));
  });
}

async function runCli() {
  const candidates = buildDialogueCandidates([...legacyCourses, ...currentCourses]);
  process.stdout.write(`${JSON.stringify({ status: 'DRAFT_NOT_PUBLISHABLE', candidateCount: candidates.length, candidates }, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await runCli();
