import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  new URL('./20261128000300_normalize_brazilian_self_registration_phone.sql', import.meta.url),
  'utf8',
);

describe('Brazilian self-registration phone normalization migration', () => {
  it('removes the Brazilian country code only from 12/13-digit phone values', () => {
    expect(migration).toContain("'^55[0-9]{10,11}$'");
    expect(migration).toContain('substring');
  });

  it('keeps the existing digit normalization contract for CPF and CEP', () => {
    expect(migration).toContain("regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g')");
  });
});
