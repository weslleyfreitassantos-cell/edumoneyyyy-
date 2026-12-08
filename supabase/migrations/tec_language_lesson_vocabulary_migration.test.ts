import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261207120000_tec_language_lesson_vocabulary_v1.sql'), 'utf8');

describe('Tec Idiomas lesson vocabulary migration', () => {
  it('requires an active session belonging to the authenticated student and institution', () => {
    expect(migration).toContain('private.tec_english_current_student_id(p_institution_id)');
    expect(migration).toContain('session.student_id = v_student_id');
    expect(migration).toContain("session.status = 'IN_PROGRESS'");
    expect(migration).toContain('session.institution_id = p_institution_id');
  });

  it('uses only published matching pairs accepted by the course publication gate and preserves existing vocabulary progress', () => {
    expect(migration).toContain("exercise.exercise_type = 'MATCHING'");
    expect(migration).toContain('private.tec_english_lesson_ready(lesson.id, false)');
    expect(migration).toContain("exercise.publication_status = 'PUBLISHED'");
    expect(migration).toContain('not course.is_test_fixture');
    expect(migration).toContain("jsonb_each_text(case when jsonb_typeof(exercise.answer_key -> 'pairs') = 'object'");
    expect(migration).toContain('on conflict (institution_id, student_id, locale, normalized_word) do nothing');
  });

  it('orders the aggregated payload internally without ordering the single aggregate query by an ungrouped column', () => {
    expect(migration).toContain(") order by lower(vocabulary.word)), '[]'::jsonb)");
    expect(migration).not.toContain('order by lower(lesson_word.word)');
  });

  it('exposes only a scoped authenticated RPC, without direct table grants', () => {
    expect(migration).toContain('security definer');
    expect(migration).toContain('revoke all on function public.prepare_tec_language_lesson_vocabulary_v1(uuid, uuid) from public, anon');
    expect(migration).toContain('grant execute on function public.prepare_tec_language_lesson_vocabulary_v1(uuid, uuid) to authenticated');
  });
});
