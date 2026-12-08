-- Disposable PostgreSQL authorization and aggregation test for teacher reporting.
begin;

insert into auth.users(id, email) values
  ('91000000-0000-0000-0000-000000000041', 'language-teacher-a@example.invalid'),
  ('91000000-0000-0000-0000-000000000042', 'language-teacher-b@example.invalid'),
  ('91000000-0000-0000-0000-000000000043', 'language-student-a@example.invalid');

insert into public.profiles(id, full_name, email, role) values
  ('91000000-0000-0000-0000-000000000041', 'Language Teacher A', 'language-teacher-a@example.invalid', 'TEACHER'),
  ('91000000-0000-0000-0000-000000000042', 'Language Teacher B', 'language-teacher-b@example.invalid', 'TEACHER'),
  ('91000000-0000-0000-0000-000000000043', 'Language Student A', 'language-student-a@example.invalid', 'STUDENT');

insert into public.institutions(id, name, plan) values
  ('92000000-0000-0000-0000-000000000041', 'Tec Language Teacher Fixture', 'PROFESSIONAL');
insert into public.memberships(profile_id, institution_id, role) values
  ('91000000-0000-0000-0000-000000000041', '92000000-0000-0000-0000-000000000041', 'TEACHER'),
  ('91000000-0000-0000-0000-000000000042', '92000000-0000-0000-0000-000000000041', 'TEACHER'),
  ('91000000-0000-0000-0000-000000000043', '92000000-0000-0000-0000-000000000041', 'STUDENT');

insert into public.academic_years(id, institution_id, name, start_date, end_date)
values ('93000000-0000-0000-0000-000000000041', '92000000-0000-0000-0000-000000000041', '2026', '2026-01-01', '2026-12-31');
insert into public.terms(id, academic_year_id, name, start_date, end_date)
values ('93000000-0000-0000-0000-000000000042', '93000000-0000-0000-0000-000000000041', 'Ano letivo', '2026-01-01', '2026-12-31');
insert into public.classes(id, institution_id, academic_year_id, name, grade_level)
values ('93000000-0000-0000-0000-000000000043', '92000000-0000-0000-0000-000000000041', '93000000-0000-0000-0000-000000000041', 'Turma A', '1');
insert into public.subjects(id, institution_id, name, code)
values ('93000000-0000-0000-0000-000000000044', '92000000-0000-0000-0000-000000000041', 'Língua Portuguesa', 'LANG_REPORT_TEST');
insert into public.class_curriculum_items(institution_id, class_id, subject_id, weekly_lessons, lesson_duration_minutes, needs_review, active)
values ('92000000-0000-0000-0000-000000000041', '93000000-0000-0000-0000-000000000043', '93000000-0000-0000-0000-000000000044', 2, 50, false, true);
insert into public.subject_offerings(class_id, subject_id, teacher_profile_id, term_id)
values ('93000000-0000-0000-0000-000000000043', '93000000-0000-0000-0000-000000000044', '91000000-0000-0000-0000-000000000041', '93000000-0000-0000-0000-000000000042');
insert into public.students(id, profile_id, institution_id, registration_number)
values ('94000000-0000-0000-0000-000000000041', '91000000-0000-0000-0000-000000000043', '92000000-0000-0000-0000-000000000041', 'LANG-REPORT-A');
insert into public.enrollments(student_id, class_id, academic_year_id, status, active)
values ('94000000-0000-0000-0000-000000000041', '93000000-0000-0000-0000-000000000043', '93000000-0000-0000-0000-000000000041', 'active', true);

insert into public.tec_english_courses(course_code, content_version, title, description, author, publication_status, review_status, xp_per_lesson)
values ('LANG_REPORT_COURSE_20261207', 1, 'Inglês', 'Fixture de relatório', 'CI', 'PUBLISHED', 'PEDAGOGICAL_REVIEWED', 10);
insert into public.tec_english_units(id, course_code, position, title, description, content_version, author, publication_status, review_status)
values ('LANG_REPORT_UNIT', 'LANG_REPORT_COURSE_20261207', 1, 'Primeiros passos', 'Unidade de fixture', 1, 'CI', 'PUBLISHED', 'PEDAGOGICAL_REVIEWED');
insert into public.tec_english_lessons(id, unit_id, position, title, introduction, xp_reward, content_version, author, publication_status, review_status)
values ('LANG_REPORT_LESSON', 'LANG_REPORT_UNIT', 1, 'Saudações', 'Aula de fixture', 10, 1, 'CI', 'PUBLISHED', 'PEDAGOGICAL_REVIEWED');
insert into public.tec_english_exercises(id, lesson_id, position, exercise_type, instruction, prompt, answer_key, explanation, content_version, author, publication_status, review_status, skill_code)
values ('LANG_REPORT_EXERCISE', 'LANG_REPORT_LESSON', 1, 'LISTENING', 'Ouça', 'Hello', '{}', 'Fixture', 1, 'CI', 'PUBLISHED', 'PEDAGOGICAL_REVIEWED', 'language_report');
insert into public.tec_english_lesson_sessions(id, institution_id, student_id, lesson_id, status, completed_at)
values ('94000000-0000-0000-0000-000000000042', '92000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000041', 'LANG_REPORT_LESSON', 'COMPLETED', now());
insert into public.tec_english_lesson_progress(institution_id, student_id, lesson_id, best_score, last_session_id)
values ('92000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000041', 'LANG_REPORT_LESSON', 75, '94000000-0000-0000-0000-000000000042');
insert into public.tec_english_answer_attempts(institution_id, student_id, session_id, exercise_id, idempotency_key, response, is_correct, result_payload)
values ('92000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000042', 'LANG_REPORT_EXERCISE', '94000000-0000-0000-0000-000000000043', '{"selected":"A"}', true, '{"score":1}');
insert into public.tec_language_course_stats_v1(institution_id, student_id, course_code, xp, current_streak, longest_streak, last_study_date)
values ('92000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000041', 'LANG_REPORT_COURSE_20261207', 40, 3, 4, current_date);
insert into public.tec_language_vocabulary_v1(institution_id, student_id, locale, word, translation, status, next_review_at)
values ('92000000-0000-0000-0000-000000000041', '94000000-0000-0000-0000-000000000041', 'en-US', 'hello', 'olá', 'LEARNED', now() - interval '1 day');

set local role authenticated;
select set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000041', true);

do $authorized_teacher_report$
declare
  report jsonb;
begin
  report := public.get_teacher_tec_language_progress_v1(
    '92000000-0000-0000-0000-000000000041',
    '94000000-0000-0000-0000-000000000041',
    '93000000-0000-0000-0000-000000000043',
    '93000000-0000-0000-0000-000000000044'
  );
  if jsonb_array_length(report -> 'courses') <> 1
    or report -> 'courses' -> 0 ->> 'completed_lessons' <> '1'
    or report -> 'courses' -> 0 -> 'modalities' -> 0 ->> 'type' <> 'LISTENING'
    or report -> 'courses' -> 0 -> 'modalities' -> 0 ->> 'correct_attempts' <> '1'
    or report -> 'vocabulary' -> 0 ->> 'learned_words' <> '1'
    or report -> 'study_time_minutes' <> 'null'::jsonb then
    raise exception 'Authorized language report does not match recorded course, modality and vocabulary data: %', report;
  end if;
  if report::text like '%hello%' or report::text like '%olá%' or report::text like '%selected%' then
    raise exception 'Teacher language report exposed word or response content: %', report;
  end if;

end;
$authorized_teacher_report$;

select set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000042', true);
do $unauthorized_teacher_report$
begin
  begin
    perform public.get_teacher_tec_language_progress_v1(
      '92000000-0000-0000-0000-000000000041',
      '94000000-0000-0000-0000-000000000041',
      '93000000-0000-0000-0000-000000000043',
      '93000000-0000-0000-0000-000000000044'
    );
    raise exception 'Unauthorized teacher unexpectedly read a student report';
  exception when others then
    if sqlerrm <> 'LEARNING_TEACHER_SUBJECT_SCOPE_DENIED' then raise; end if;
  end;
end;
$unauthorized_teacher_report$;

rollback;
