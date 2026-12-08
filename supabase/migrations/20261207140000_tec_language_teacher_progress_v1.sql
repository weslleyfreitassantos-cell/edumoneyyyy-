create or replace function public.get_teacher_tec_language_progress_v1(
  p_institution_id uuid,
  p_student_id uuid,
  p_class_id uuid,
  p_subject_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not private.learning_teacher_can_access_subject_scope(
    p_institution_id,
    p_class_id,
    p_subject_id,
    p_student_id
  ) then
    raise exception 'LEARNING_TEACHER_SUBJECT_SCOPE_DENIED';
  end if;

  with active_courses as (
    select distinct unit.course_code
      from public.tec_english_lessons lesson
      join public.tec_english_units unit on unit.id = lesson.unit_id
      left join public.tec_english_lesson_progress progress
        on progress.lesson_id = lesson.id
       and progress.institution_id = p_institution_id
       and progress.student_id = p_student_id
      left join public.tec_english_lesson_sessions session
        on session.lesson_id = lesson.id
       and session.institution_id = p_institution_id
       and session.student_id = p_student_id
     where progress.id is not null or session.id is not null
  ), lesson_activity as (
    select course.course_code,
           course.title,
           unit.id as unit_id,
           unit.title as unit_title,
           unit.position as unit_position,
           lesson.id as lesson_id,
           progress.id as progress_id,
           progress.best_score,
           progress.last_completed_at,
           max(session.updated_at) as last_session_activity
      from public.tec_english_courses course
      join active_courses active on active.course_code = course.course_code
      join public.tec_english_units unit on unit.course_code = course.course_code
      join public.tec_english_lessons lesson on lesson.unit_id = unit.id
      left join public.tec_english_lesson_progress progress
        on progress.lesson_id = lesson.id
       and progress.institution_id = p_institution_id
       and progress.student_id = p_student_id
      left join public.tec_english_lesson_sessions session
        on session.lesson_id = lesson.id
       and session.institution_id = p_institution_id
       and session.student_id = p_student_id
     where course.publication_status <> 'ARCHIVED'
       and not course.is_test_fixture
       and unit.publication_status <> 'ARCHIVED'
       and lesson.publication_status <> 'ARCHIVED'
     group by course.course_code, course.title, unit.id, unit.title, unit.position,
              lesson.id, progress.id, progress.best_score, progress.last_completed_at
  ), course_activity as (
    select course_code,
           title,
           unit_id,
           unit_title,
           unit_position,
           count(lesson_id)::integer as lesson_count,
           count(progress_id)::integer as completed_lessons,
           round(avg(best_score))::integer as average_score,
           max(greatest(last_session_activity, coalesce(last_completed_at, last_session_activity))) as last_activity_at
      from lesson_activity
     group by course_code, title, unit_id, unit_title, unit_position
  ), course_json as (
    select course_code,
           jsonb_build_object(
             'course_code', course_code,
             'title', max(title),
             'units', jsonb_agg(jsonb_build_object(
               'unit_id', unit_id,
               'title', unit_title,
               'completed_lessons', completed_lessons,
               'total_lessons', lesson_count,
               'average_score', average_score,
               'last_activity_at', last_activity_at
             ) order by unit_position),
             'completed_lessons', sum(completed_lessons)::integer,
             'total_lessons', sum(lesson_count)::integer,
             'last_activity_at', max(last_activity_at)
           ) as payload
      from course_activity
     group by course_code
  ), course_stats as (
    select stats.course_code, stats.xp, stats.current_streak, stats.longest_streak, stats.last_study_date
      from public.tec_language_course_stats_v1 stats
     where stats.institution_id = p_institution_id and stats.student_id = p_student_id
  ), vocabulary_summary as (
    select vocabulary.locale,
           count(*)::integer as total_words,
           count(*) filter (where vocabulary.status = 'LEARNED')::integer as learned_words,
           count(*) filter (where vocabulary.next_review_at <= now() and vocabulary.status <> 'LEARNED')::integer as due_words,
           count(*) filter (where vocabulary.status = 'NEEDS_REVIEW')::integer as needs_review_words,
           max(vocabulary.last_reviewed_at) as last_reviewed_at
      from public.tec_language_vocabulary_v1 vocabulary
     where vocabulary.institution_id = p_institution_id and vocabulary.student_id = p_student_id
     group by vocabulary.locale
  ), modality_summary as (
    select unit.course_code,
           exercise.exercise_type,
           count(*)::integer as attempts,
           count(*) filter (where attempt.is_correct)::integer as correct_attempts
      from public.tec_english_answer_attempts attempt
      join public.tec_english_lesson_sessions session
        on session.id = attempt.session_id
       and session.institution_id = attempt.institution_id
       and session.student_id = attempt.student_id
      join public.tec_english_exercises exercise on exercise.id = attempt.exercise_id
      join public.tec_english_lessons lesson on lesson.id = exercise.lesson_id
      join public.tec_english_units unit on unit.id = lesson.unit_id
     where attempt.institution_id = p_institution_id
       and attempt.student_id = p_student_id
       and attempt.created_at >= now() - interval '90 days'
     group by unit.course_code, exercise.exercise_type
  ), study_days as (
    select count(distinct (attempt.created_at at time zone 'UTC')::date)::integer as active_days_30
      from public.tec_english_answer_attempts attempt
     where attempt.institution_id = p_institution_id
       and attempt.student_id = p_student_id
       and attempt.created_at >= now() - interval '30 days'
  )
  select jsonb_build_object(
    'courses', coalesce((
      select jsonb_agg(
        course.payload || jsonb_build_object(
          'xp', coalesce(stats.xp, 0),
          'current_streak', coalesce(stats.current_streak, 0),
          'longest_streak', coalesce(stats.longest_streak, 0),
          'last_study_date', stats.last_study_date,
          'modalities', coalesce((
            select jsonb_agg(jsonb_build_object(
              'type', modality.exercise_type,
              'attempts', modality.attempts,
              'correct_attempts', modality.correct_attempts
            ) order by modality.exercise_type)
              from modality_summary modality
             where modality.course_code = course.course_code
          ), '[]'::jsonb)
        ) order by course.course_code
      )
        from course_json course
        left join course_stats stats on stats.course_code = course.course_code
    ), '[]'::jsonb),
    'vocabulary', coalesce((
      select jsonb_agg(jsonb_build_object(
        'locale', locale,
        'total_words', total_words,
        'learned_words', learned_words,
        'due_words', due_words,
        'needs_review_words', needs_review_words,
        'last_reviewed_at', last_reviewed_at
      ) order by locale)
        from vocabulary_summary
    ), '[]'::jsonb),
    'study_days_30', (select active_days_30 from study_days),
    'study_time_minutes', null,
    'study_time_reason', 'O sistema ainda não registra duração confiável de estudo.'
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_teacher_tec_language_progress_v1(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.get_teacher_tec_language_progress_v1(uuid, uuid, uuid, uuid) to authenticated;
comment on function public.get_teacher_tec_language_progress_v1(uuid, uuid, uuid, uuid) is
  'Read-only aggregated Tec Idiomas progress for a student only when the authenticated teacher has an active offering for the enrolled class/subject. Never returns words or answer payloads.';
