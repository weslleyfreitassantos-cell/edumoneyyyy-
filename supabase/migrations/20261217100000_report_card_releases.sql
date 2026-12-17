begin;

create table public.report_card_releases (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id),
  snapshot jsonb not null,
  message text not null,
  released_by uuid not null references public.profiles(id),
  released_at timestamptz not null default now(),
  active boolean not null default true,
  check (char_length(trim(message)) between 3 and 2000)
);

create unique index report_card_releases_active_idx
  on public.report_card_releases(student_id, academic_year_id) where active;
create index report_card_releases_institution_idx
  on public.report_card_releases(institution_id, released_at desc);

alter table public.report_card_releases enable row level security;
revoke all on public.report_card_releases from public, anon, authenticated;
grant select on public.report_card_releases to authenticated;

create policy report_card_releases_staff on public.report_card_releases
for select to authenticated using (
  private.has_institution_role(institution_id, array['ADMIN','DIRECTOR','SECRETARY']::public.user_role[])
);
create policy report_card_releases_family on public.report_card_releases
for select to authenticated using (
  active and exists (
    select 1 from public.students s
    where s.id = student_id and s.institution_id = report_card_releases.institution_id
      and s.active and (s.profile_id = auth.uid() or exists (
        select 1 from public.guardianships g where g.student_id = s.id
          and g.guardian_profile_id = auth.uid() and g.active
      ))
  )
);

create function private.report_card_release_snapshot(p_institution uuid, p_student uuid, p_year uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'studentName', p.full_name, 'yearName', y.name,
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'subject', sub.name, 'term', t.name,
      'grade', coalesce(r.final_grade_percentage, r.grade_percentage),
      'attendance', r.attendance_percentage, 'status', r.result_status,
      'closed', r.finalized_at is not null and r.result_status <> 'PENDING'
    ) order by t.name, sub.name, r.id)
      from public.student_term_results r
      join public.subject_offerings o on o.id = r.subject_offering_id
      join public.subjects sub on sub.id = o.subject_id
      join public.terms t on t.id = r.term_id
      where r.institution_id = p_institution and r.student_id = p_student
        and r.academic_year_id = p_year), '[]'::jsonb)
  ) from public.students s join public.profiles p on p.id = s.profile_id
    join public.academic_years y on y.id = p_year and y.institution_id = p_institution
  where s.id = p_student and s.institution_id = p_institution;
$$;
revoke all on function private.report_card_release_snapshot(uuid,uuid,uuid) from public, anon, authenticated;

create function public.preview_report_card_release(p_institution uuid, p_student uuid, p_year uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_snapshot jsonb;
begin
  if auth.uid() is null or not private.has_institution_role(p_institution, array['ADMIN','DIRECTOR','SECRETARY']::public.user_role[]) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  v_snapshot := private.report_card_release_snapshot(p_institution, p_student, p_year);
  if v_snapshot is null then raise exception 'Aluno ou ano não encontrado'; end if;
  return jsonb_build_object('snapshot', v_snapshot, 'revision', md5(v_snapshot::text));
end;
$$;

create function public.release_report_card(p_institution uuid, p_student uuid, p_year uuid, p_revision text, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_snapshot jsonb; v_id uuid;
begin
  if auth.uid() is null or not private.has_institution_role(p_institution, array['ADMIN','DIRECTOR','SECRETARY']::public.user_role[]) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_student::text || ':' || p_year::text, 0));
  v_snapshot := private.report_card_release_snapshot(p_institution, p_student, p_year);
  if v_snapshot is null or md5(v_snapshot::text) is distinct from p_revision then
    raise exception 'Os resultados mudaram. Revise o boletim novamente.';
  end if;
  if jsonb_array_length(v_snapshot->'rows') = 0 or exists (
    select 1 from jsonb_array_elements(v_snapshot->'rows') row where not (row->>'closed')::boolean
  ) then raise exception 'O boletim contém resultados não fechados.'; end if;
  update public.report_card_releases set active = false
    where student_id = p_student and academic_year_id = p_year and active;
  insert into public.report_card_releases(institution_id,student_id,academic_year_id,snapshot,message,released_by)
    values(p_institution,p_student,p_year,v_snapshot,trim(p_message),auth.uid()) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.preview_report_card_release(uuid,uuid,uuid) from public, anon;
revoke all on function public.release_report_card(uuid,uuid,uuid,text,text) from public, anon;
grant execute on function public.preview_report_card_release(uuid,uuid,uuid) to authenticated;
grant execute on function public.release_report_card(uuid,uuid,uuid,text,text) to authenticated;
commit;
