-- Disposable PostgreSQL integration test for lesson vocabulary, ownership and idempotency.
begin;

insert into auth.users(id, email) values
  ('91000000-0000-0000-0000-000000000031', 'language-student-a@example.invalid'),
  ('91000000-0000-0000-0000-000000000032', 'language-student-b@example.invalid');

insert into public.profiles(id, full_name, email, role) values
  ('91000000-0000-0000-0000-000000000031', 'Language Student A', 'language-student-a@example.invalid', 'STUDENT'),
  ('91000000-0000-0000-0000-000000000032', 'Language Student B', 'language-student-b@example.invalid', 'STUDENT');

insert into public.institutions(id, name, plan) values
  ('92000000-0000-0000-0000-000000000031', 'Tec Language Fixture A', 'PROFESSIONAL'),
  ('92000000-0000-0000-0000-000000000032', 'Tec Language Fixture B', 'PROFESSIONAL');

insert into public.memberships(profile_id, institution_id, role) values
  ('91000000-0000-0000-0000-000000000031', '92000000-0000-0000-0000-000000000031', 'STUDENT'),
  ('91000000-0000-0000-0000-000000000032', '92000000-0000-0000-0000-000000000031', 'STUDENT');

insert into public.students(id, profile_id, institution_id, registration_number) values
  ('93000000-0000-0000-0000-000000000031', '91000000-0000-0000-0000-000000000031', '92000000-0000-0000-0000-000000000031', 'LANG-A'),
  ('93000000-0000-0000-0000-000000000032', '91000000-0000-0000-0000-000000000032', '92000000-0000-0000-0000-000000000031', 'LANG-B');

do $tec_language_lesson_vocabulary_fixture$
declare
  v_lesson_id text;
begin
  select lesson.id into v_lesson_id
    from public.tec_english_lessons lesson
    join public.tec_english_units unit on unit.id = lesson.unit_id
    join public.tec_english_courses course on course.course_code = unit.course_code
   where not course.is_test_fixture
     and course.publication_status = 'PUBLISHED'
     and private.tec_english_lesson_ready(lesson.id, false)
     and exists (
       select 1 from public.tec_english_exercises exercise
        where exercise.lesson_id = lesson.id
          and exercise.exercise_type = 'MATCHING'
          and exercise.publication_status = 'PUBLISHED'
          and exercise.content_version = course.content_version
          and jsonb_typeof(exercise.answer_key -> 'pairs') = 'object'
     )
   order by course.course_code, unit.position, lesson.position
   limit 1;

  if v_lesson_id is null then
    raise exception 'No published Tec Idiomas fixture lesson with matching pairs exists';
  end if;

  insert into public.tec_english_lesson_sessions(id, institution_id, student_id, lesson_id)
  values ('94000000-0000-0000-0000-000000000031', '92000000-0000-0000-0000-000000000031', '93000000-0000-0000-0000-000000000031', v_lesson_id);
end;
$tec_language_lesson_vocabulary_fixture$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000031', true);

do $tec_language_lesson_vocabulary_authorized$
declare
  v_words jsonb;
  v_replay jsonb;
  v_history jsonb;
begin
  v_words := public.prepare_tec_language_lesson_vocabulary_v1('92000000-0000-0000-0000-000000000031', '94000000-0000-0000-0000-000000000031');
  if jsonb_typeof(v_words) <> 'array' or jsonb_array_length(v_words) = 0 then
    raise exception 'Published lesson must present its existing matching vocabulary';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_words) item
     where nullif(btrim(item ->> 'word'), '') is null
        or nullif(btrim(item ->> 'translation'), '') is null
        or item ->> 'locale' not in ('en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN')
  ) then
    raise exception 'Lesson vocabulary payload contains invalid fields';
  end if;

  v_replay := public.prepare_tec_language_lesson_vocabulary_v1('92000000-0000-0000-0000-000000000031', '94000000-0000-0000-0000-000000000031');
  if v_replay is distinct from v_words then
    raise exception 'Repeated preparation must return the same words without replacing progress';
  end if;

  perform public.record_tec_language_vocabulary_review_v1(
    '92000000-0000-0000-0000-000000000031',
    (v_words -> 0 ->> 'id')::uuid,
    5::smallint,
    'LISTENING',
    false
  );
  v_history := public.get_tec_language_vocabulary_history_v1('92000000-0000-0000-0000-000000000031', 'en-US', 20);
  if jsonb_array_length(v_history) <> 1 or v_history -> 0 ->> 'word' <> v_words -> 0 ->> 'word' then
    raise exception 'Authenticated learner must see their recorded review history';
  end if;

  begin
    perform public.get_tec_language_vocabulary_history_v1('92000000-0000-0000-0000-000000000031', 'en-US', 51);
    raise exception 'Review history must enforce its server-side maximum';
  exception when sqlstate '22023' then
    null;
  end;

  begin
    perform count(*) from public.tec_language_vocabulary_v1;
    raise exception 'Authenticated clients must not read vocabulary rows directly';
  exception when insufficient_privilege then
    null;
  end;
end;
$tec_language_lesson_vocabulary_authorized$;

select set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000032', true);

do $tec_language_lesson_vocabulary_isolation$
declare
begin
  if jsonb_array_length(public.get_tec_language_vocabulary_history_v1('92000000-0000-0000-0000-000000000031', 'en-US', 20)) <> 0 then
    raise exception 'A different student must not see another student vocabulary review history';
  end if;

  begin
    perform public.prepare_tec_language_lesson_vocabulary_v1('92000000-0000-0000-0000-000000000031', '94000000-0000-0000-0000-000000000031');
    raise exception 'A different student must not read another student session';
  exception when sqlstate 'P0002' then
    if sqlerrm <> 'TEC_LANGUAGE_LESSON_SESSION_NOT_FOUND' then raise; end if;
  end;

  begin
    perform public.prepare_tec_language_lesson_vocabulary_v1('92000000-0000-0000-0000-000000000032', '94000000-0000-0000-0000-000000000031');
    raise exception 'A student must not prepare content under another institution';
  exception when insufficient_privilege then
    null;
  end;
end;
$tec_language_lesson_vocabulary_isolation$;

rollback;
