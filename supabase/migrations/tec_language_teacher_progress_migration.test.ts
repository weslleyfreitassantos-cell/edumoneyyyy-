import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(join(process.cwd(), 'supabase/migrations/20261207140000_tec_language_teacher_progress_v1.sql'), 'utf8');

describe('Tec Idiomas teacher progress report migration', () => {
  it('requires the existing teacher, offering, class and enrollment authorization contract', () => {
    expect(migration).toContain('private.learning_teacher_can_access_subject_scope(');
    expect(migration).toContain("raise exception 'LEARNING_TEACHER_SUBJECT_SCOPE_DENIED'");
    expect(migration).toContain('grant execute on function public.get_teacher_tec_language_progress_v1(uuid, uuid, uuid, uuid) to authenticated');
    expect(migration).toContain('revoke all on function public.get_teacher_tec_language_progress_v1(uuid, uuid, uuid, uuid) from public, anon');
  });

  it('returns aggregated learning metrics without exposing vocabulary words or answer payloads', () => {
    expect(migration).toContain("'learned_words', learned_words");
    expect(migration).toContain("'due_words', due_words");
    expect(migration).toContain("'modalities'");
    expect(migration).toContain("'study_days_30'");
    expect(migration).not.toMatch(/jsonb_build_object\([^;]*'word'\s*,/is);
    expect(migration).not.toMatch(/attempt\.response|answer_key|accepted_answers/i);
  });

  it('does not fabricate study duration that the session schema does not record', () => {
    expect(migration).toContain("'study_time_minutes', null");
    expect(migration).toContain('não registra duração confiável de estudo');
  });
});
