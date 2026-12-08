import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  new URL('./20261208100000_tec_idiomas_curriculum_expansion_v1.sql', import.meta.url),
  'utf8',
);
const followup = readFileSync(
  new URL('./20261208110000_tec_idiomas_curriculum_expansion_v2.sql', import.meta.url),
  'utf8',
);

describe('Tec Idiomas curriculum expansion', () => {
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
});
