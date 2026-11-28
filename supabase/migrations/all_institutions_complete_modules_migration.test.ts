import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  'supabase/migrations/20261128000100_all_institutions_complete_modules.sql',
  'utf8',
);
const createInstitution = readFileSync(
  'supabase/functions/create-institution/index.ts',
  'utf8',
);

describe('complete module catalog for institutions', () => {
  it('promotes existing basic institutions and changes the onboarding default', () => {
    expect(migration).toContain("alter column plan set default 'PROFESSIONAL'");
    expect(migration).toContain("where plan = 'BASIC'::public.institution_plan");
  });

  it('repairs the learning catalog idempotently', () => {
    expect(migration).toContain('private.provision_tec_learning_releases(null, null)');
  });

  it('creates new institutions with the complete plan', () => {
    expect(createInstitution).toContain('plan: "PROFESSIONAL"');
  });
});
