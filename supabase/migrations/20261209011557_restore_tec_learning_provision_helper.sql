-- Restore the private helper required by the pending complete-modules migration.
-- Do not recreate triggers removed by 20261127000400.
create or replace function private.provision_tec_learning_releases(
  p_institution_id uuid default null,
  p_course_code text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.tec_english_course_releases(
    course_code, content_version, institution_id, enabled,
    updated_by_profile_id, updated_by_id_snapshot, updated_by_name,
    updated_by_email, updated_at
  )
  select
    course.course_code,
    course.content_version,
    institution.id,
    true,
    null,
    gen_random_uuid(),
    'Provisionamento automático do catálogo institucional',
    'system@grupotec.dev.br',
    now()
  from public.tec_english_courses course
  cross join public.institutions institution
  join public.accounts account on account.id = institution.account_id
  where not course.is_test_fixture
    and course.publication_status = 'PUBLISHED'
    and institution.active is true
    and institution.suspended_at is null
    and account.status = 'ACTIVE'
    and public.is_institution_operational(institution.id)
    and (p_institution_id is null or institution.id = p_institution_id)
    and (p_course_code is null or course.course_code = p_course_code)
  on conflict (course_code, institution_id) do nothing;
$$;
revoke all on function private.provision_tec_learning_releases(uuid, text)
  from public, anon, authenticated, service_role;
