import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  'supabase/migrations/20261128000200_repair_current_profile_name_rpc.sql',
  'utf8',
);

describe('current profile name RPC repair', () => {
  it('updates only the authenticated profile and restores its grant', () => {
    expect(migration).toContain('where public.profiles.id = current_user_id');
    expect(migration).toContain('grant execute on function public.update_current_profile_name(text)');
    expect(migration).toContain('to authenticated');
    expect(migration).toContain("set search_path = ''");
  });
});
