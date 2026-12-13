import { describe, expect, it } from 'vitest';
import { normalizePhoneInput } from './PhoneInput';

describe('PhoneInput', () => {
  it('keeps Brazil selected by default and normalizes DDD plus number', () => {
    expect(normalizePhoneInput('(71) 98893-2925')).toBe('+5571988932925');
  });

  it('does not duplicate Brazil country code when it is already present', () => {
    expect(normalizePhoneInput('+55 (71) 98893-2925')).toBe('+5571988932925');
  });
});
