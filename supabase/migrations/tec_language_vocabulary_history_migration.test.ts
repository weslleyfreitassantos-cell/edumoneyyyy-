import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261207130000_tec_language_vocabulary_history_v1.sql'), 'utf8');

describe('Tec Idiomas vocabulary review history migration', () => {
  it('scopes history to the authenticated student, institution and language', () => {
    expect(migration).toContain('private.tec_english_current_student_id(p_institution_id)');
    expect(migration).toContain('review.institution_id = p_institution_id');
    expect(migration).toContain('review.student_id = v_student_id');
    expect(migration).toContain('vocabulary.locale = p_locale');
  });

  it('returns bounded event details through an authenticated RPC only', () => {
    expect(migration).toContain('p_limit > 50');
    expect(migration).toContain('review.quality');
    expect(migration).toContain('review.modality');
    expect(migration).toContain('review.used_hint');
    expect(migration).toContain('revoke all on function public.get_tec_language_vocabulary_history_v1(uuid, text, integer) from public, anon');
    expect(migration).toContain('grant execute on function public.get_tec_language_vocabulary_history_v1(uuid, text, integer) to authenticated');
  });
});
