-- Reveal matching pairs only from a lesson already accepted by the Tec Idiomas publication gate.
create or replace function public.prepare_tec_language_lesson_vocabulary_v1(
  p_institution_id uuid,
  p_session_id uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
  v_lesson_id text;
  v_locale text;
  v_course_version integer;
  v_result jsonb;
begin
  select lesson.id,
         course.content_version,
         case
           when course.course_code ilike '%ENGLISH%' then 'en-US'
           when course.course_code ilike '%SPANISH%' then 'es-ES'
           when course.course_code ilike '%KOREAN%' then 'ko-KR'
           when course.course_code ilike '%FRENCH%' then 'fr-FR'
           when course.course_code ilike '%GERMAN%' then 'de-DE'
           when course.course_code ilike '%ITALIAN%' then 'it-IT'
           when course.course_code ilike '%JAPANESE%' then 'ja-JP'
           when course.course_code ilike '%CHINESE%' then 'zh-CN'
           else null
         end
    into v_lesson_id, v_course_version, v_locale
    from public.tec_english_lesson_sessions session
    join public.tec_english_lessons lesson on lesson.id = session.lesson_id
    join public.tec_english_units unit on unit.id = lesson.unit_id
    join public.tec_english_courses course on course.course_code = unit.course_code
   where session.id = p_session_id
     and session.institution_id = p_institution_id
     and session.student_id = v_student_id
     and session.status = 'IN_PROGRESS'
     and not course.is_test_fixture
     and course.publication_status = 'PUBLISHED'
     and private.tec_english_lesson_ready(lesson.id, false)
     and unit.publication_status = 'PUBLISHED'
     and unit.content_version = course.content_version
     and lesson.publication_status = 'PUBLISHED'
     and lesson.content_version = course.content_version;

  if v_lesson_id is null then
    raise exception 'TEC_LANGUAGE_LESSON_SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_locale is null then
    raise exception 'TEC_LANGUAGE_COURSE_LOCALE_UNSUPPORTED' using errcode = '22023';
  end if;

  insert into public.tec_language_vocabulary_v1(institution_id, student_id, locale, word, translation, next_review_at)
  select p_institution_id, v_student_id, v_locale, words.word, words.translation, now() + interval '1 day'
    from (
      select distinct on (lower(btrim(pair.word))) btrim(pair.word) as word, btrim(pair.translation) as translation
        from public.tec_english_exercises exercise
        cross join lateral jsonb_each_text(case when jsonb_typeof(exercise.answer_key -> 'pairs') = 'object' then exercise.answer_key -> 'pairs' else '{}'::jsonb end) as pair(word, translation)
       where exercise.lesson_id = v_lesson_id
         and exercise.exercise_type = 'MATCHING'
         and exercise.publication_status = 'PUBLISHED'
         and exercise.content_version = v_course_version
         and jsonb_typeof(exercise.answer_key -> 'pairs') = 'object'
         and length(btrim(pair.word)) between 1 and 160
         and length(btrim(pair.translation)) between 1 and 240
       order by lower(btrim(pair.word)), exercise.position
    ) words
   order by lower(words.word)
  on conflict (institution_id, student_id, locale, normalized_word) do nothing;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', vocabulary.id,
           'locale', vocabulary.locale,
           'word', lesson_word.word,
           'translation', lesson_word.translation,
           'definition', vocabulary.definition,
           'part_of_speech', vocabulary.part_of_speech,
           'phonetic', vocabulary.phonetic,
           'examples', vocabulary.examples
         ) order by lower(vocabulary.word)), '[]'::jsonb)
    into v_result
    from public.tec_language_vocabulary_v1 vocabulary
    join lateral (
      select distinct on (lower(btrim(pair.word))) btrim(pair.word) as word, btrim(pair.translation) as translation
        from public.tec_english_exercises exercise
        cross join lateral jsonb_each_text(case when jsonb_typeof(exercise.answer_key -> 'pairs') = 'object' then exercise.answer_key -> 'pairs' else '{}'::jsonb end) as pair(word, translation)
       where exercise.lesson_id = v_lesson_id
         and exercise.exercise_type = 'MATCHING'
         and exercise.publication_status = 'PUBLISHED'
         and exercise.content_version = v_course_version
         and lower(btrim(pair.word)) = vocabulary.normalized_word
       order by lower(btrim(pair.word)), exercise.position
    ) lesson_word on true
   where vocabulary.institution_id = p_institution_id
     and vocabulary.student_id = v_student_id
     and vocabulary.locale = v_locale
   order by lower(lesson_word.word);

  return v_result;
end;
$$;

revoke all on function public.prepare_tec_language_lesson_vocabulary_v1(uuid, uuid) from public, anon;
grant execute on function public.prepare_tec_language_lesson_vocabulary_v1(uuid, uuid) to authenticated;

comment on function public.prepare_tec_language_lesson_vocabulary_v1(uuid, uuid) is
  'Returns matching vocabulary already part of the authenticated student active published lesson and idempotently adds it to that student''s vocabulary notebook.';
