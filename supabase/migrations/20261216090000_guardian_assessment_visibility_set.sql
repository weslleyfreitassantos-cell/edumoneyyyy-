begin;

-- Compute the guardian's authorized assessment set once per statement rather
-- than traversing guardianships and enrollments for every assessment row.
create function private.guardian_visible_assessment_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with eligible_students as materialized (
    select distinct s.id, s.institution_id
    from public.guardianships g
    join public.students s on s.id = g.student_id
    where g.guardian_profile_id = (select auth.uid())
      and g.active is true
      and (select private.is_current_profile_active())
      and private.has_exact_institution_role(
        s.institution_id, array['GUARDIAN'::public.user_role]
      )
  )
  select distinct a.id
  from eligible_students s
  join public.enrollments e on e.student_id = s.id
  join public.subject_offerings o on o.class_id = e.class_id
  join public.assessments a
    on a.subject_offering_id = o.id and a.institution_id = s.institution_id
  where a.status in ('PUBLISHED', 'CLOSED')
    and e.enrolled_at <= (a.assessment_date::timestamp + interval '1 day')::timestamptz
    and (
      (e.active is true and upper(e.status) = 'ACTIVE')
      or exists (
        select 1 from public.grades g
        where g.assessment_id = a.id
          and g.student_id = s.id
          and g.institution_id = s.institution_id
      )
    );
$$;

revoke all on function private.guardian_visible_assessment_ids() from public, anon;
grant execute on function private.guardian_visible_assessment_ids() to authenticated, service_role;

alter policy assessments_select_policy on public.assessments
using (
  private.can_view_grades_institution(institution_id)
  or private.is_teacher_for_offering(subject_offering_id, institution_id)
  or private.can_student_view_assessment(id, institution_id)
  or id in (select private.guardian_visible_assessment_ids())
);

commit;
