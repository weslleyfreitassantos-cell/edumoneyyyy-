import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  new URL('./20261208100000_tec_idiomas_curriculum_expansion_v1.sql', import.meta.url),
  'utf8',
);
const canonicalV3Seed = readFileSync(
  new URL('./20261208090000_tec_idiomas_v3_canonical_seed.sql', import.meta.url),
  'utf8',
);
const followup = readFileSync(
  new URL('./20261208110000_tec_idiomas_curriculum_expansion_v2.sql', import.meta.url),
  'utf8',
);
const scaleUp = readFileSync(
  new URL('./20261208120000_tec_idiomas_curriculum_expansion_v3.sql', import.meta.url),
  'utf8',
);
const nextBatch = readFileSync(
  new URL('./20261208130000_tec_idiomas_curriculum_expansion_v4.sql', import.meta.url),
  'utf8',
);
const v5Batch = readFileSync(
  new URL('./20261208140000_tec_idiomas_curriculum_expansion_v5.sql', import.meta.url),
  'utf8',
);
const depthBatch = readFileSync(
  new URL('./20261208150000_tec_idiomas_unit_depth_v1.sql', import.meta.url),
  'utf8',
);
const finalExpansion = readFileSync(
  new URL('./20261208160000_tec_idiomas_curriculum_final_expansion_v1.sql', import.meta.url),
  'utf8',
);
const v8PublicationTest = readFileSync(
  new URL('../tests/tecIdiomasV8Publication.database.sql', import.meta.url),
  'utf8',
);
const ciWorkflow = readFileSync(
  new URL('../../.github/workflows/ci.yml', import.meta.url),
  'utf8',
);

function hasBalancedSqlParentheses(sql: string) {
  let depth = 0;
  let quoted = false;
  for (let index = 0; index < sql.length; index += 1) {
    if (sql[index] === "'") {
      if (quoted && sql[index + 1] === "'") {
        index += 1;
        continue;
      }
      quoted = !quoted;
      continue;
    }
    if (quoted) continue;
    if (sql[index] === '(') depth += 1;
    if (sql[index] === ')') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0 && !quoted;
}

describe('Tec Idiomas curriculum expansion', () => {
  it('versions the canonical V3 baseline before the additive expansion', () => {
    const rowCount = (table: string, nextBlock: string) => {
      const start = canonicalV3Seed.indexOf(`insert into _tec_lang_${table} values`);
      const end = canonicalV3Seed.indexOf(nextBlock, start);
      return canonicalV3Seed.slice(start, end).match(/^\('/gm)?.length ?? 0;
    };
    expect(rowCount('courses', 'create temporary table _tec_lang_units')).toBe(3);
    expect(rowCount('units', 'create temporary table _tec_lang_lessons')).toBe(8);
    expect(rowCount('lessons', 'create temporary table _tec_lang_exercises')).toBe(32);
    expect(rowCount('exercises', 'do $$ begin')).toBe(224);
    expect(canonicalV3Seed).toContain('insert into public.tec_english_courses');
    expect(canonicalV3Seed).toContain('insert into public.tec_english_units');
    expect(canonicalV3Seed).toContain('insert into public.tec_english_lessons');
    expect(canonicalV3Seed).toContain('insert into public.tec_english_exercises');
    expect(canonicalV3Seed).toContain('on conflict (course_code) do nothing');
    expect(canonicalV3Seed).toContain('TEC_LANGUAGE_COURSE_CONFLICT');
    expect(canonicalV3Seed).toContain('TEC_LANGUAGE_EXERCISE_CONFLICT');
    expect(canonicalV3Seed).toContain('create temporary table _tec_lang_existing_states');
    expect(canonicalV3Seed).toContain('TEC_LANGUAGE_EXISTING_STATE_CHANGED');
    expect(canonicalV3Seed).not.toContain('TEC_LANGUAGE_CONTENT_NOT_STAGING');
    expect(canonicalV3Seed).toContain("'PEDAGOGICAL_REVIEW_PENDING'");
    expect(canonicalV3Seed).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('adds original staged lessons across the six active V3/V4 course tracks', () => {
    const expectedByCourse = new Map([
      ['TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 7],
      ['TEC_SPANISH_FOUNDATIONS_V1', 7],
      ['TEC_KOREAN_FOUNDATIONS_V1', 7],
      ['TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', 5],
      ['TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 5],
      ['TEC_KOREAN_FOUNDATIONS_V2_BEGINNER', 5],
    ]);
    const contentSeed = migration.split('create or replace function private.tec_idiomas_v3_course_content_eligible')[0];
    for (const [code, expected] of expectedByCourse) {
      expect(contentSeed).toContain(`('${code}',`);
      const section = contentSeed.split(`('${code}',`)[1]?.split(/\n\('TEC_/)[0] ?? '';
      expect(section.match(/jsonb_build_object\('type'/g)).toHaveLength(expected);
    }
    expect(contentSeed.match(/'en-[^']+-u5-l1'|'es-[^']+-u3-l1'|'ko-[^']+-u3-l1'|'es-[^']+-u5-l1'|'ko-[^']+-u5-l1'/g)).toHaveLength(6);
    expect(migration.match(/jsonb_build_object\('type'/g)).toHaveLength(36);
    expect(migration.match(/^jsonb_build_array\($/gm)).toHaveLength(6);
    expect(migration).not.toMatch(/^jsonb_build_array\s*$/m);
    expect(migration).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(migration).toContain('on conflict (id) do nothing');
    expect(migration).not.toMatch(/TEC_ENGLISH_FOUNDATIONS_V2['),]/);
    expect(migration).not.toMatch(/TEC_ENGLISH_FOUNDATIONS['),]/);
  });

  it('keeps the existing runtime shape and refreshes V4 fingerprints for the new snapshot', () => {
    for (const total of [
      'count(*) = 17', 'count(*) = 119', 'count(*) = 9', 'count(*) = 63',
      'count(*) = 81', 'count(*) = 77',
    ]) expect(migration).toContain(total);
    expect(migration).toContain('then count(exercise.id) <> 7');
    expect(migration).toMatch(/count\(exercise\.id\) not between 4 and 5/);
    expect(migration).toContain('private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)');
    expect(migration).toContain("exercise.publication_status not in ('STAGING', 'PUBLISHED')");
    expect(migration).toContain('exercise.skill_code is null or exercise.difficulty_level not between 1 and 5');
    expect(migration).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('adds a second staged lesson to each track and validates the final course totals', () => {
    expect(followup.match(/jsonb_build_object\('type'/g)).toHaveLength(36);
    expect(followup.match(/^jsonb_build_array\($/gm)).toHaveLength(6);
    expect(followup).not.toMatch(/^jsonb_build_array\s*$/m);
    expect(followup.match(/^\('TEC_/gm)).toHaveLength(6);
    const followupRows = followup.split(/(?=^\('TEC_)/m)
      .filter((row) => row.startsWith("('TEC_"))
      .map((row) => row.split('\ninsert into public.tec_english_lessons')[0]);
    expect(followupRows).toHaveLength(6);
    for (const row of followupRows) {
      const courseCode = row.match(/^\('([^']+)'/)?.[1];
      const expectedExercises = ['TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 'TEC_SPANISH_FOUNDATIONS_V1', 'TEC_KOREAN_FOUNDATIONS_V1'].includes(courseCode ?? '') ? 7 : 5;
      expect(row.match(/^jsonb_build_array\($/gm)).toHaveLength(1);
      expect(row.match(/jsonb_build_object\('type'/g)).toHaveLength(expectedExercises);
      expect(row).toMatch(/difficulty_level',[1-5]\)\)\)\)[,;]\s*$/);
    }
    for (const id of [
      'en-v2x-u5-l2', 'es-v1-u3-l2', 'ko-v1-u3-l2',
      'en-v4-u5-l2', 'es-v2b-u5-l2', 'ko-v2b-u5-l2',
    ]) expect(followup).toContain(`'${id}'`);
    expect(followup).toContain('lesson.position = 2');
    expect(followup).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(followup).toContain('=\n          case when course.course_code');
    for (const total of ['then 10 else 18 end', 'then 126', 'then 70', 'then 86', 'then 82']) {
      expect(followup).toContain(total);
    }
    expect(followup).toContain('private.tec_idiomas_v4_manifest_matches(course.course_code, course.content_version)');
    expect(followup).toContain('private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)');
    expect(followup).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('adds a balanced, staged content batch to all six current tracks', () => {
    const unitSeed = [...scaleUp.matchAll(/insert into _idiomas_units values([\s\S]*?);/g)].map((match) => match[1]).join('\n');
    const lessonRowMatches = [...scaleUp.matchAll(/^\('TEC_[^']+','[^']+','[^']+-u\d+-l[12]'/gm)];
    const lessonRows = lessonRowMatches.map((match) => match[0]);
    const authoredContent = scaleUp.split('insert into public.tec_english_units')[0] ?? '';
    const lessonSqlRows = lessonRowMatches.map((match, index) => {
      const next = lessonRowMatches[index + 1]?.index ?? scaleUp.indexOf('insert into public.tec_english_units', match.index);
      return scaleUp.slice(match.index, next);
    });
    expect(unitSeed.match(/^\('TEC_/gm)).toHaveLength(24);
    expect(lessonRows).toHaveLength(48);
    expect(lessonSqlRows).toHaveLength(48);
    expect(lessonSqlRows.every(hasBalancedSqlParentheses)).toBe(true);
    expect(authoredContent.match(/jsonb_build_array\(jsonb_build_array/g)).toHaveLength(48);
    expect(authoredContent.match(/jsonb_build_object\('target'/g)).toHaveLength(480);

    const expectedPerCourse = new Map([
      ['TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 8],
      ['TEC_SPANISH_FOUNDATIONS_V1', 8],
      ['TEC_KOREAN_FOUNDATIONS_V1', 8],
      ['TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', 8],
      ['TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 8],
      ['TEC_KOREAN_FOUNDATIONS_V2_BEGINNER', 8],
    ]);
    for (const [course, expected] of expectedPerCourse) {
      expect(lessonRows.filter((row) => row.startsWith(`('${course}',`))).toHaveLength(expected);
      expect(unitSeed.match(new RegExp(`^\\('${course}',`, 'gm'))).toHaveLength(4);
    }
    const ids = lessonRows.map((row) => row.match(/,'([^']+-u\d+-l[12])'/)?.[1]);
    expect(new Set(ids).size).toBe(48);
    expect(scaleUp).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(scaleUp).toContain('on conflict (id) do nothing');
    expect(scaleUp).toContain('private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)');
    expect(scaleUp).toContain('then 182');
    expect(scaleUp).toContain('then 126');
    expect(scaleUp).toContain('then 122');
    expect(scaleUp).toContain("'type','LISTENING'");
    expect(scaleUp).toContain("'type','WORD_ORDER'");
    expect(scaleUp).toContain("'type','SPEAKING'");
    expect(scaleUp).toContain('jsonb_object_agg(word.value->>0,word.value->>1)');
    expect(scaleUp).toContain("'answer_key',jsonb_build_object('pairs',content.all_pairs)");
    expect(scaleUp).toContain('jsonb_array_elements(lesson.vocabulary)');
    expect(scaleUp).not.toMatch(/TEC_ENGLISH_FOUNDATIONS_V2['),]/);
    expect(scaleUp).not.toMatch(/TEC_ENGLISH_FOUNDATIONS['),]/);
    expect(scaleUp).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('continues all six tracks with a second balanced batch and existing exercise types', () => {
    const unitSeed = nextBatch.split('insert into _idiomas_next_units values')[1]?.split(';')[0] ?? '';
    const lessonSeed = nextBatch.split('insert into _idiomas_next_lessons values')[1]?.split('insert into public.tec_english_units')[0] ?? '';
    const unitRows = unitSeed.match(/^\('TEC_/gm) ?? [];
    const lessonRows = lessonSeed.match(/^\('TEC_[^']+','[^']+-unit-\d+','[^']+-u\d+-l[12]'/gm) ?? [];
    const contentSeed = nextBatch.split('insert into public.tec_english_units')[0] ?? '';
    expect(unitRows).toHaveLength(12);
    expect(lessonRows).toHaveLength(24);
    expect(contentSeed.match(/jsonb_build_array\(jsonb_build_array/g)).toHaveLength(24);
    expect(contentSeed.match(/jsonb_build_object\('target'/g)).toHaveLength(240);
    for (const course of [
      'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 'TEC_SPANISH_FOUNDATIONS_V1',
      'TEC_KOREAN_FOUNDATIONS_V1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
      'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER',
    ]) {
      expect(lessonRows.filter((row) => row.startsWith(`('${course}',`))).toHaveLength(4);
      expect(unitSeed.match(new RegExp(`^\\('${course}',`, 'gm'))).toHaveLength(2);
    }
    expect(nextBatch).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(nextBatch).toContain("'type','LISTENING'");
    expect(nextBatch).toContain("'type','WORD_ORDER'");
    expect(nextBatch).toContain("'type','TRANSLATION'");
    expect(nextBatch).toContain("'type','MATCHING'");
    expect(nextBatch).toContain("'type','SPEAKING'");
    expect(nextBatch).toContain('then 210');
    expect(nextBatch).toContain('then 154');
    expect(nextBatch).toContain('then 146');
    expect(nextBatch).toContain('then 142');
    expect(nextBatch).toContain('private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)');
    expect(nextBatch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS_V2['),]/);
    expect(nextBatch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS['),]/);
    expect(nextBatch).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('continues with balanced staged batches across all six course tracks', () => {
    const unitSeed = v5Batch.split('insert into _idiomas_v5_units values')[1]?.split(';')[0] ?? '';
    const lessonSeed = v5Batch.split('insert into public.tec_english_units')[0] ?? '';
    const unitRows = unitSeed.match(/^\('TEC_/gm) ?? [];
    const lessonRows = lessonSeed.match(/^\('TEC_[^']+','[^']+-unit-\d+','[^']+-u\d+-l[12]'/gm) ?? [];
    expect(unitRows).toHaveLength(36);
    expect(lessonRows).toHaveLength(72);
    expect(lessonSeed.match(/jsonb_build_array\(jsonb_build_array/g)).toHaveLength(72);
    expect(lessonSeed.match(/jsonb_build_object\('target'/g)).toHaveLength(720);
    for (const course of [
      'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 'TEC_SPANISH_FOUNDATIONS_V1',
      'TEC_KOREAN_FOUNDATIONS_V1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
      'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER',
    ]) {
      expect(unitSeed.match(new RegExp(`^\\('${course}',`, 'gm'))).toHaveLength(6);
      expect(lessonRows.filter((row) => row.startsWith(`('${course}',`))).toHaveLength(12);
    }
    expect(v5Batch).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(v5Batch).toContain("'type','LISTENING'");
    expect(v5Batch).toContain("'type','MATCHING'");
    expect(v5Batch).toContain("'type','WORD_ORDER'");
    expect(v5Batch).toContain("'type','TRANSLATION'");
    expect(v5Batch).toContain("'type','FILL_BLANK'");
    expect(v5Batch).toContain("'type','SPEAKING'");
    for (const total of ['then 294','then 238','then 206','then 202']) expect(v5Batch).toContain(total);
    expect(v5Batch).toContain('private.tec_english_course_fingerprint(manifest.course_code, manifest.content_version)');
    expect(v5Batch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS_V2['),]/);
    expect(v5Batch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS['),]/);
    expect(v5Batch).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('deepens one existing unit per track with a six-step learning sequence', () => {
    const lessonRows = depthBatch.match(/^\('TEC_[^']+','[^']+-unit-\d+','[^']+-u\d+-l[3-8]'/gm) ?? [];
    const seededRows = depthBatch.split(/\r?\n/).filter((line) => line.startsWith("('TEC_"));
    const courseIds = [
      'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 'TEC_SPANISH_FOUNDATIONS_V1',
      'TEC_KOREAN_FOUNDATIONS_V1', 'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',
      'TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 'TEC_KOREAN_FOUNDATIONS_V2_BEGINNER',
    ];
    expect(lessonRows).toHaveLength(108);
    expect(seededRows).toHaveLength(108);
    const phraseSeeds = Array.from(depthBatch.matchAll(/::jsonb,'(\[\[.*?\]\])'::jsonb,'/g), (match) => JSON.parse(match[1]));
    expect(phraseSeeds).toHaveLength(108);
    expect(phraseSeeds.every((phrases) => phrases.length === 10)).toBe(true);
    expect(phraseSeeds.reduce((total, phrases) => total + phrases.length, 0)).toBe(1080);
    for (const row of seededRows) {
      const parts = row.split('::jsonb,');
      const vocabularyText = parts[0].match(/'(\[\s*\[.*\]\s*\])'$/)?.[1];
      expect(vocabularyText).toBeDefined();
      const vocabulary = JSON.parse(vocabularyText!);
      expect(vocabulary).toHaveLength(5);
      expect(new Set(vocabulary.map(([term]: [string, string]) => term)).size).toBe(5);
    }
    for (const course of courseIds) {
      expect(lessonRows.filter((row) => row.startsWith(`('${course}',`))).toHaveLength(18);
    }
    for (const stage of ['Garden words in context','Listen for the garden plan','Build clear garden instructions','Grammar for plans and suggestions','Talk through a garden problem','Review the planting cycle','Library words','Listen at the library','Make a library request','Grammar: this, that, and where','Talk with the librarian','Review: find and borrow a book','날씨와 옷차림','Food words for a simple meal','Palabras para preparar la merienda','간식 재료를 말해요']) {
      expect(depthBatch).toContain(`'${stage}'`);
    }
    expect(depthBatch).toContain("case lesson.position when 3 then 1 when 4 then 2 when 5 then 3");
    expect(depthBatch).toContain("when 6 then 4 when 7 then 5 else 3 end");
    expect(depthBatch).toContain("'type','LISTENING'");
    expect(depthBatch).toContain("'type','WORD_ORDER'");
    expect(depthBatch).toContain("'type','SPEAKING'");
    expect(depthBatch).toContain('then 420');
    expect(depthBatch).toContain('then 364');
    expect(depthBatch).toContain('then 364');
    expect(depthBatch).toContain('then 296');
    expect(depthBatch).toContain('then 292');
    expect(depthBatch).toContain("'STAGING', 'PEDAGOGICAL_REVIEW_PENDING'");
    expect(depthBatch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS_V2['),]/);
    expect(depthBatch).not.toMatch(/TEC_ENGLISH_FOUNDATIONS['),]/);
    expect(depthBatch).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('completes the final staged curriculum balance across all six tracks', () => {
    const contentSeed = finalExpansion.split('insert into public.tec_english_units')[0] ?? '';
    const unitRows = contentSeed.match(/^\s*\('(en|es|ko)-[^']+-unit-\d+'/gm) ?? [];
    const lessonRows = contentSeed.match(/^\s*\('(TEC_[^']+)',\s*'[^']+-unit-\d+',\s*'[^']+-u\d+-l\d+'/gm) ?? [];
    const courseTotals = new Map([
      ['TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 24],
      ['TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', 24],
      ['TEC_SPANISH_FOUNDATIONS_V1', 22],
      ['TEC_SPANISH_FOUNDATIONS_V2_BEGINNER', 22],
      ['TEC_KOREAN_FOUNDATIONS_V1', 22],
      ['TEC_KOREAN_FOUNDATIONS_V2_BEGINNER', 22],
    ]);
    expect(unitRows).toHaveLength(22);
    expect(lessonRows).toHaveLength(136);
    const lessonIds = lessonRows.map((row) => row.match(/,\s*'([^']+-u\d+-l\d+)'/)?.[1]);
    expect(new Set(lessonIds).size).toBe(136);
    for (const [course, count] of courseTotals) {
      expect(lessonRows.filter((row) => row.includes(`('${course}',`))).toHaveLength(count);
    }
    expect(finalExpansion).toContain('sum(jsonb_array_length(vocabulary)) from _idiomas_final_lessons) <> 680');
    expect(finalExpansion).toContain('sum(jsonb_array_length(phrases)) from _idiomas_final_lessons) <> 1362');
    expect(finalExpansion).toContain("<> 22 or (select count(*) from _idiomas_final_lessons) <> 136");
    expect(finalExpansion).toContain('<>816 then raise exception');
    expect(finalExpansion).toContain("'audio_text',content.p3->>0");
    for (const type of ['LISTENING', 'WORD_ORDER', 'TRANSLATION', 'SPEAKING']) {
      expect(finalExpansion).toContain(`'type','${type}'`);
    }
    expect(finalExpansion).toContain("'STAGING','PEDAGOGICAL_REVIEW_PENDING'");
    expect(finalExpansion).toContain('private.tec_english_course_fingerprint(manifest.course_code,manifest.content_version)');
    expect(finalExpansion).toContain('count(exercise.id) not between 4 and 5');
    expect(finalExpansion).toContain('create or replace function private.tec_english_course_structure_valid_v2');
    expect(finalExpansion).toContain('private.tec_idiomas_v3_course_content_eligible(p_course_code,p_content_version)');
    expect(finalExpansion).toContain('insert into private.tec_idiomas_v4_content_manifest(course_code,content_version,content_fingerprint)');
    expect(finalExpansion).toContain("'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION','TEC_SPANISH_FOUNDATIONS_V1','TEC_KOREAN_FOUNDATIONS_V1'");
    expect(finalExpansion).toContain('on conflict (course_code) do nothing');
    expect(finalExpansion).toContain('create or replace function private.tec_idiomas_v8_course_fingerprint_valid');
    expect(finalExpansion).toContain("when 'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION' then '7364e2f7e460e0547b71d27fb802cf8a'");
    expect(finalExpansion).toContain('create or replace function private.tec_english_course_available');
    expect(finalExpansion).toContain('private.tec_idiomas_v3_course_content_eligible(course.course_code,course.content_version)');
    expect(finalExpansion).toContain('full-catalog fingerprint and structural scans');
    expect(finalExpansion).toContain('create or replace function public.get_tec_language_course_map_v1');
    expect(finalExpansion).toContain('not private.tec_english_course_available(p_institution_id,p_course_code,false)');
    const availability = finalExpansion.split('create or replace function private.tec_english_course_available(')[1]?.split('$$;')[0] ?? '';
    const expandedGate = availability.split('and case when course.course_code in (')[1]?.split('else private.tec_english_course_structure_valid_v2')[0] ?? '';
    expect(expandedGate).toContain('then private.tec_idiomas_v8_course_version_allowed');
    expect(expandedGate).toContain('and private.tec_idiomas_v8_course_fingerprint_valid');
    expect(availability.split('and case when course.course_code in (')[0]).not.toContain('tec_idiomas_v8_course_fingerprint_valid');
    const map = finalExpansion.split('create or replace function public.get_tec_language_course_map_v1(')[1]?.split('$$;')[0] ?? '';
    expect(map).toContain("lesson.publication_status='PUBLISHED'");
    expect(map).toContain("unit.publication_status='PUBLISHED'");
    expect(map).toContain("exercise.publication_status<>'PUBLISHED'");
    expect(finalExpansion).toContain('else private.tec_english_lesson_ready(lesson.id,false)');
    expect(finalExpansion).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });

  it('keeps the V8 event fingerprint immutable while validating expanded staged content', () => {
    expect(v8PublicationTest).toContain('V8 historical event fingerprint changed');
    expect(v8PublicationTest).toContain('private.tec_idiomas_v8_course_fingerprint_valid');
    expect(v8PublicationTest).toContain('private.tec_idiomas_v3_course_content_eligible');
    expect(v8PublicationTest).toContain('private.tec_idiomas_v4_manifest_matches');
    expect(v8PublicationTest).toContain("'TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION', 1, 21, 84, 588, 4, 16, 112");
    expect(v8PublicationTest).toContain("'TEC_SPANISH_FOUNDATIONS_V1', 1, 19, 74, 518, 2, 8, 56");
    expect(v8PublicationTest).toContain("'TEC_KOREAN_FOUNDATIONS_V1', 1, 19, 74, 518, 2, 8, 56");
    expect(v8PublicationTest).toContain("'TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER', 1, 21, 84, 416, 4, 16, 76");
    expect(v8PublicationTest).toContain('V8 staged expansion review state is invalid');
    expect(v8PublicationTest).toContain('V8 historical publication state changed');
  });

  it('defers the V8-dependent final expansion only during disposable startup', () => {
    const startup = ciWorkflow.split('      - name: Iniciar Supabase descartável')[1]?.split('      - name: Validar o escopo de revisão')[0] ?? '';
    expect(startup).toContain('20261030000200_tec_idiomas_explicit_institution_release.sql');
    expect(startup).toContain('20261208160000_tec_idiomas_curriculum_final_expansion_v1.sql');
    expect(ciWorkflow).toContain('      - name: Aplicar migration V8 após carregar o catálogo canônico');
    expect(ciWorkflow).toContain('if npx supabase migration up --local; then');
  });
});
