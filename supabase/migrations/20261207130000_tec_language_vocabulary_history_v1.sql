create or replace function public.get_tec_language_vocabulary_history_v1(
  p_institution_id uuid,
  p_locale text,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
  v_result jsonb;
begin
  if p_locale is null or p_locale not in ('en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN') then
    raise exception 'TEC_LANGUAGE_LOCALE_UNSUPPORTED' using errcode = '22023';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'TEC_LANGUAGE_HISTORY_LIMIT_INVALID' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(to_jsonb(history_row) order by history_row.created_at desc), '[]'::jsonb)
    into v_result
    from (
      select review.id,
             vocabulary.word,
             vocabulary.translation,
             review.quality,
             review.modality,
             review.used_hint,
             review.created_at
        from public.tec_language_vocabulary_reviews_v1 review
        join public.tec_language_vocabulary_v1 vocabulary
          on vocabulary.id = review.vocabulary_id
         and vocabulary.institution_id = review.institution_id
         and vocabulary.student_id = review.student_id
       where review.institution_id = p_institution_id
         and review.student_id = v_student_id
         and vocabulary.locale = p_locale
       order by review.created_at desc, review.id desc
       limit p_limit
    ) history_row;

  return v_result;
end;
$$;

revoke all on function public.get_tec_language_vocabulary_history_v1(uuid, text, integer) from public, anon;
grant execute on function public.get_tec_language_vocabulary_history_v1(uuid, text, integer) to authenticated;

comment on function public.get_tec_language_vocabulary_history_v1(uuid, text, integer) is
  'Returns recent vocabulary review events for the authenticated student in the requested institution and locale; it does not expose another student''s history.';
