import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { courses as v3Courses } from '../../content/languages/tec-idiomas-v3.mjs';
import { courses as v4Courses } from '../../content/languages/tec-idiomas-v4.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function normalize(value, locale) {
  let normalized = String(value ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ');
  try { normalized = normalized.toLocaleLowerCase(locale); } catch { normalized = normalized.toLowerCase(); }
  return normalized;
}

function exerciseTypesFor(lesson) {
  if (Array.isArray(lesson.activities)) return lesson.activities.map((activity) => activity.type).filter(Boolean);
  return [
    lesson.orderPt && 'WORD_ORDER',
    lesson.translationPt && 'TRANSLATION',
    lesson.dialogueQuestion && 'DIALOGUE',
    lesson.listeningText && 'LISTENING',
    lesson.pairs && 'MATCHING',
    lesson.fillPrompt && 'FILL_BLANK',
  ].filter(Boolean);
}

function lessonsFor(courses) {
  return courses.flatMap((course) => (course.units ?? []).flatMap((unit) => (unit.lessons ?? []).map((lesson) => {
    const vocabulary = Array.isArray(lesson.vocabulary)
      ? lesson.vocabulary
      : lesson.pairs && typeof lesson.pairs === 'object'
        ? Object.entries(lesson.pairs)
        : [];
    return ({
    courseCode: course.code ?? course.course?.code,
    locale: course.locale ?? course.course?.languageCode,
    unitId: unit.id,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    vocabulary,
    exerciseTypes: exerciseTypesFor(lesson),
    dialogueCount: Array.isArray(lesson.activities)
      ? lesson.activities.filter((activity) => activity.dialogue_context?.length || activity.dialogue_speaker).length
      : lesson.dialogueQuestion ? 1 : 0,
    hasStructuredStory: Boolean(lesson.story && Array.isArray(lesson.story.scenes)),
    });
  })));
}

export function analyzeVocabularyCoverage(courses, audioManifest) {
  const lessons = lessonsFor(courses);
  const allEntries = lessons.flatMap((lesson) => lesson.vocabulary.map((sourceValues, index) => ({
    ...lesson,
    position: index + 1,
    sourceValues: Array.isArray(sourceValues) ? sourceValues.map((value) => String(value ?? '').trim()) : [],
  })));
  const approvedAudio = new Set();
  const draftAudio = new Set();
  for (const asset of Array.isArray(audioManifest?.assets) ? audioManifest.assets : []) {
    const key = `${String(asset.locale ?? '').toLowerCase()}|${normalize(asset.text, asset.locale)}`;
    if (asset.status === 'APPROVED') approvedAudio.add(key);
    else if (asset.status === 'DRAFT') draftAudio.add(key);
  }

  const byCourse = new Map();
  const terms = new Map();
  const incomplete = [];
  for (const lesson of lessons) {
    const course = byCourse.get(lesson.courseCode) ?? {
      courseCode: lesson.courseCode,
      locale: lesson.locale,
      lessonCount: 0,
      lessonsWithoutVocabulary: 0,
      occurrenceCount: 0,
      uniqueTerms: new Set(),
      duplicateOccurrences: 0,
      missingTranslations: 0,
      approvedAudioCount: 0,
      draftAudioCount: 0,
      missingAudioCount: 0,
      exerciseTypes: {},
      exerciseCount: 0,
      dialogueCount: 0,
      structuredStoryLessons: 0,
    };
    course.lessonCount += 1;
    if (lesson.vocabulary.length === 0) course.lessonsWithoutVocabulary += 1;
    course.dialogueCount += lesson.dialogueCount;
    if (lesson.hasStructuredStory) course.structuredStoryLessons += 1;
    for (const type of lesson.exerciseTypes) {
      course.exerciseTypes[type] = (course.exerciseTypes[type] ?? 0) + 1;
      course.exerciseCount += 1;
    }
    byCourse.set(lesson.courseCode, course);
  }
  for (const entry of allEntries) {
    const [term = '', ...rest] = entry.sourceValues;
    const translation = rest.at(-1) ?? '';
    const course = byCourse.get(entry.courseCode) ?? {
      courseCode: entry.courseCode,
      locale: entry.locale,
      lessonCount: 0,
      lessonsWithoutVocabulary: 0,
      occurrenceCount: 0,
      uniqueTerms: new Set(),
      duplicateOccurrences: 0,
      missingTranslations: 0,
      approvedAudioCount: 0,
      draftAudioCount: 0,
      missingAudioCount: 0,
      exerciseTypes: {},
      exerciseCount: 0,
      dialogueCount: 0,
      structuredStoryLessons: 0,
    };
    course.occurrenceCount += 1;
    const normalizedTerm = normalize(term, entry.locale);
    const audioKey = `${String(entry.locale ?? '').toLowerCase()}|${normalizedTerm}`;
    if (!term || !translation) {
      course.missingTranslations += 1;
      incomplete.push({ courseCode: entry.courseCode, lessonId: entry.lessonId, term, translation, reason: !term ? 'MISSING_TERM' : 'MISSING_TRANSLATION' });
    }
    if (normalizedTerm) {
      const known = terms.get(`${entry.locale}|${normalizedTerm}`) ?? { locale: entry.locale, term, occurrences: [], translations: new Set() };
      known.occurrences.push({ courseCode: entry.courseCode, lessonId: entry.lessonId });
      if (translation) known.translations.add(normalize(translation, entry.locale));
      if (known.occurrences.length > 1) course.duplicateOccurrences += 1;
      terms.set(`${entry.locale}|${normalizedTerm}`, known);
      course.uniqueTerms.add(normalizedTerm);
    }
    if (approvedAudio.has(audioKey)) course.approvedAudioCount += 1;
    else if (draftAudio.has(audioKey)) course.draftAudioCount += 1;
    else course.missingAudioCount += 1;
    byCourse.set(entry.courseCode, course);
  }

  return {
    reportStatus: 'ANALYSIS_ONLY_NOT_PUBLISHABLE',
    totals: {
      courseCount: byCourse.size,
      lessonCount: lessons.length,
      lessonsWithoutVocabulary: lessons.filter((lesson) => lesson.vocabulary.length === 0).length,
      vocabularyOccurrences: allEntries.length,
      exerciseOccurrences: lessons.reduce((sum, lesson) => sum + lesson.exerciseTypes.length, 0),
      dialogueActivities: lessons.reduce((sum, lesson) => sum + lesson.dialogueCount, 0),
      structuredStoryLessons: lessons.filter((lesson) => lesson.hasStructuredStory).length,
      uniqueLocaleTerms: terms.size,
      incompleteEntries: incomplete.length,
      termsWithTranslationConflicts: [...terms.values()].filter((term) => term.translations.size > 1).length,
    },
    courses: [...byCourse.values()].map((course) => ({
      courseCode: course.courseCode,
      locale: course.locale,
      lessonCount: course.lessonCount,
      lessonsWithoutVocabulary: course.lessonsWithoutVocabulary,
      vocabularyOccurrences: course.occurrenceCount,
      uniqueTerms: course.uniqueTerms.size,
      repeatedOccurrences: course.duplicateOccurrences,
      missingTranslations: course.missingTranslations,
      exerciseCount: course.exerciseCount,
      exerciseTypes: course.exerciseTypes,
      dialogueActivities: course.dialogueCount,
      structuredStoryLessons: course.structuredStoryLessons,
      audioCoverage: {
        approved: course.approvedAudioCount,
        draft: course.draftAudioCount,
        missing: course.missingAudioCount,
      },
    })).sort((left, right) => left.courseCode.localeCompare(right.courseCode)),
    translationConflicts: [...terms.values()]
      .filter((term) => term.translations.size > 1)
      .map((term) => ({ locale: term.locale, term: term.term, translations: [...term.translations].sort(), occurrences: term.occurrences }))
      .sort((left, right) => `${left.locale}:${left.term}`.localeCompare(`${right.locale}:${right.term}`)),
    incompleteEntries: incomplete,
  };
}

async function runCli() {
  const manifestPath = path.resolve(process.argv[2] ?? path.join(root, 'content/languages/audio-assets.v1.json'));
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  console.log(JSON.stringify(analyzeVocabularyCoverage([...v3Courses, ...v4Courses], manifest), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await runCli();
}
