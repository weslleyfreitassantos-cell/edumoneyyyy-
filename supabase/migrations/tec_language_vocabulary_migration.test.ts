import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261207090000_tec_language_vocabulary_v1.sql'), 'utf8');

describe('Tec Idiomas per-student vocabulary migration', () => {
  it('scopes every vocabulary operation to the authenticated student and institution', () => {
    expect(migration.match(/private\.tec_english_current_student_id\(p_institution_id\)/g)).toHaveLength(4);
    expect(migration).toContain('vocabulary.student_id = v_student_id');
    expect(migration).toContain('vocabulary.institution_id = p_institution_id');
    expect(migration).toContain('enable row level security');
    expect(migration).toContain('from public, anon, authenticated');
    expect(migration).toContain('to authenticated');
  });

  it('stores per-word history and avoids mastery from one correct review', () => {
    expect(migration).toContain('exposures integer not null default 0');
    expect(migration).toContain('correct_count integer not null default 0');
    expect(migration).toContain('incorrect_count integer not null default 0');
    expect(migration).toContain('modality_stats jsonb');
    expect(migration).toContain("when vocabulary.exposures + 1 < 3 then 60 else 100 end");
    expect(migration).toContain("when vocabulary.exposures + 1 >= 5 and vocabulary.correct_streak + 1 >= 3 then 'LEARNED'");
    expect(migration).toContain('incorrect_count = vocabulary.incorrect_count + case when p_quality < 3 or coalesce(p_used_hint, false) then 1 else 0 end');
    expect(migration).toContain('when coalesce(p_used_hint, false) then 1');
  });

  it('validates locale, bounded payloads and review inputs while retaining a deletion RPC', () => {
    expect(migration).toContain('TEC_LANGUAGE_VOCABULARY_ENTRY_INVALID');
    expect(migration).toContain('TEC_LANGUAGE_VOCABULARY_REVIEW_INVALID');
    expect(migration).toContain('jsonb_array_length(examples) <= 8');
    expect(migration).toContain('jsonb_array_length(variants) <= 12');
    expect(migration).toContain('delete_tec_language_vocabulary_v1');
  });
});
