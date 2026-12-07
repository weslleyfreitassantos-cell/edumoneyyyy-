-- Per-student language notebook and spaced review. Client access is RPC-only.
create table public.tec_language_vocabulary_v1 (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  locale text not null check (locale in ('en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN')),
  word text not null check (length(btrim(word)) between 1 and 160),
  normalized_word text generated always as (lower(btrim(word))) stored,
  translation text not null check (length(btrim(translation)) between 1 and 240),
  definition text check (definition is null or length(definition) <= 1200),
  part_of_speech text check (part_of_speech is null or length(part_of_speech) <= 60),
  phonetic text check (phonetic is null or length(phonetic) <= 120),
  examples jsonb not null default '[]'::jsonb check (jsonb_typeof(examples) = 'array' and jsonb_array_length(examples) <= 8),
  synonyms text[] not null default '{}',
  variants jsonb not null default '[]'::jsonb check (jsonb_typeof(variants) = 'array' and jsonb_array_length(variants) <= 12),
  grammatical_gender text check (grammatical_gender is null or length(grammatical_gender) <= 40),
  plural text check (plural is null or length(plural) <= 160),
  difficulty_level smallint check (difficulty_level is null or difficulty_level between 1 and 5),
  cefr_level text check (cefr_level is null or cefr_level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  status text not null default 'NEW' check (status in ('NEW', 'LEARNING', 'FAMILIAR', 'LEARNED', 'NEEDS_REVIEW')),
  exposures integer not null default 0 check (exposures >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  incorrect_count integer not null default 0 check (incorrect_count >= 0),
  correct_streak integer not null default 0 check (correct_streak >= 0),
  interval_days integer not null default 0 check (interval_days between 0 and 30),
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor between 1.30 and 3.00),
  mastery_score numeric(5,2) not null default 0 check (mastery_score between 0 and 100),
  next_review_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  modality_stats jsonb not null default '{}'::jsonb check (jsonb_typeof(modality_stats) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, student_id, id),
  unique (institution_id, student_id, locale, normalized_word)
);

create index tec_language_vocabulary_due_idx
  on public.tec_language_vocabulary_v1(institution_id, student_id, next_review_at, status);

create table public.tec_language_vocabulary_reviews_v1 (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null,
  student_id uuid not null,
  vocabulary_id uuid not null,
  quality smallint not null check (quality between 0 and 5),
  modality text not null check (modality in ('READING', 'LISTENING', 'WRITTEN', 'SPEAKING')),
  used_hint boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (institution_id, student_id, vocabulary_id)
    references public.tec_language_vocabulary_v1(institution_id, student_id, id) on delete cascade
);
create index tec_language_vocabulary_reviews_recent_idx
  on public.tec_language_vocabulary_reviews_v1(institution_id, student_id, created_at desc);

alter table public.tec_language_vocabulary_v1 enable row level security;
alter table public.tec_language_vocabulary_reviews_v1 enable row level security;
revoke all on table public.tec_language_vocabulary_v1, public.tec_language_vocabulary_reviews_v1 from public, anon, authenticated;
grant all on table public.tec_language_vocabulary_v1, public.tec_language_vocabulary_reviews_v1 to service_role;

create or replace function public.get_tec_language_vocabulary_v1(
  p_institution_id uuid,
  p_locale text default null,
  p_status text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
  v_result jsonb;
begin
  if (p_locale is not null and p_locale not in ('en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN'))
    or (p_status is not null and p_status not in ('NEW', 'LEARNING', 'FAMILIAR', 'LEARNED', 'NEEDS_REVIEW'))
    or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset < 0 then
    raise exception 'TEC_LANGUAGE_VOCABULARY_FILTER_INVALID' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(to_jsonb(entry) - 'institution_id' - 'student_id' - 'normalized_word' order by entry.next_review_at, entry.created_at desc), '[]'::jsonb)
    into v_result
    from (
      select * from public.tec_language_vocabulary_v1 vocabulary
       where vocabulary.institution_id = p_institution_id
         and vocabulary.student_id = v_student_id
         and (p_locale is null or vocabulary.locale = p_locale)
         and (p_status is null or vocabulary.status = p_status)
       order by vocabulary.next_review_at, vocabulary.created_at desc
       limit p_limit offset p_offset
    ) entry;
  return v_result;
end;
$$;

create or replace function public.save_tec_language_vocabulary_v1(
  p_institution_id uuid,
  p_locale text,
  p_word text,
  p_translation text,
  p_definition text default null,
  p_part_of_speech text default null,
  p_phonetic text default null,
  p_examples jsonb default '[]'::jsonb,
  p_synonyms text[] default '{}',
  p_variants jsonb default '[]'::jsonb,
  p_grammatical_gender text default null,
  p_plural text default null,
  p_difficulty_level smallint default null,
  p_cefr_level text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
  v_entry public.tec_language_vocabulary_v1%rowtype;
begin
  if p_locale is null or p_locale not in ('en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN')
    or p_word is null or length(btrim(p_word)) not between 1 and 160
    or p_translation is null or length(btrim(p_translation)) not between 1 and 240
    or p_examples is null or jsonb_typeof(p_examples) <> 'array' or jsonb_array_length(p_examples) > 8
    or p_variants is null or jsonb_typeof(p_variants) <> 'array' or jsonb_array_length(p_variants) > 12
    or cardinality(coalesce(p_synonyms, '{}')) > 20
    or (p_cefr_level is not null and p_cefr_level not in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')) then
    raise exception 'TEC_LANGUAGE_VOCABULARY_ENTRY_INVALID' using errcode = '22023';
  end if;

  insert into public.tec_language_vocabulary_v1(
    institution_id, student_id, locale, word, translation, definition, part_of_speech,
    phonetic, examples, synonyms, variants, grammatical_gender, plural, difficulty_level, cefr_level
  ) values (
    p_institution_id, v_student_id, p_locale, btrim(p_word), btrim(p_translation), nullif(btrim(p_definition), ''),
    nullif(btrim(p_part_of_speech), ''), nullif(btrim(p_phonetic), ''), p_examples, coalesce(p_synonyms, '{}'),
    p_variants, nullif(btrim(p_grammatical_gender), ''), nullif(btrim(p_plural), ''), p_difficulty_level, p_cefr_level
  ) on conflict (institution_id, student_id, locale, normalized_word) do update set
    word = excluded.word,
    translation = excluded.translation,
    definition = excluded.definition,
    part_of_speech = excluded.part_of_speech,
    phonetic = excluded.phonetic,
    examples = excluded.examples,
    synonyms = excluded.synonyms,
    variants = excluded.variants,
    grammatical_gender = excluded.grammatical_gender,
    plural = excluded.plural,
    difficulty_level = excluded.difficulty_level,
    cefr_level = excluded.cefr_level,
    updated_at = now()
  returning * into v_entry;
  return to_jsonb(v_entry) - 'institution_id' - 'student_id' - 'normalized_word';
end;
$$;

create or replace function public.record_tec_language_vocabulary_review_v1(
  p_institution_id uuid,
  p_vocabulary_id uuid,
  p_quality smallint,
  p_modality text,
  p_used_hint boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
  v_entry public.tec_language_vocabulary_v1%rowtype;
  v_interval integer;
  v_ease numeric(4,2);
begin
  if p_quality is null or p_quality not between 0 and 5 or p_modality is null or p_modality not in ('READING', 'LISTENING', 'WRITTEN', 'SPEAKING') then
    raise exception 'TEC_LANGUAGE_VOCABULARY_REVIEW_INVALID' using errcode = '22023';
  end if;

  select * into v_entry from public.tec_language_vocabulary_v1 vocabulary
   where vocabulary.id = p_vocabulary_id and vocabulary.institution_id = p_institution_id and vocabulary.student_id = v_student_id
   for update;
  if not found then
    raise exception 'TEC_LANGUAGE_VOCABULARY_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_ease := greatest(1.30, least(3.00, case
    when coalesce(p_used_hint, false) then v_entry.ease_factor - 0.20
    else v_entry.ease_factor + (0.10 - (5 - p_quality) * (0.08 + (5 - p_quality) * 0.02))
  end));
  v_interval := case
    when p_quality < 3 then 1
    when coalesce(p_used_hint, false) then 1
    when v_entry.interval_days = 0 then 1
    else least(30, greatest(1, ceil(v_entry.interval_days * v_ease)::integer))
  end;

  insert into public.tec_language_vocabulary_reviews_v1(institution_id, student_id, vocabulary_id, quality, modality, used_hint)
  values (p_institution_id, v_student_id, p_vocabulary_id, p_quality, p_modality, coalesce(p_used_hint, false));

  update public.tec_language_vocabulary_v1 vocabulary set
    exposures = vocabulary.exposures + 1,
    correct_count = vocabulary.correct_count + case when p_quality >= 3 and not coalesce(p_used_hint, false) then 1 else 0 end,
    incorrect_count = vocabulary.incorrect_count + case when p_quality < 3 or coalesce(p_used_hint, false) then 1 else 0 end,
    correct_streak = case when p_quality >= 3 and not coalesce(p_used_hint, false) then vocabulary.correct_streak + 1 else 0 end,
    interval_days = v_interval,
    ease_factor = v_ease,
    mastery_score = least(case when vocabulary.exposures + 1 < 3 then 60 else 100 end,
      round(100.0 * (vocabulary.correct_count + case when p_quality >= 3 and not coalesce(p_used_hint, false) then 1 else 0 end) / (vocabulary.exposures + 1), 2)),
    status = case
      when p_quality < 3 or coalesce(p_used_hint, false) then 'NEEDS_REVIEW'
      when vocabulary.exposures + 1 >= 5 and vocabulary.correct_streak + 1 >= 3 then 'LEARNED'
      when vocabulary.exposures + 1 >= 2 then 'FAMILIAR'
      else 'LEARNING'
    end,
    next_review_at = now() + make_interval(days => v_interval),
    last_reviewed_at = now(),
    modality_stats = jsonb_set(vocabulary.modality_stats, array[p_modality],
      to_jsonb(coalesce((vocabulary.modality_stats ->> p_modality)::integer, 0) + 1), true),
    updated_at = now()
  where vocabulary.id = p_vocabulary_id and vocabulary.institution_id = p_institution_id and vocabulary.student_id = v_student_id
  returning * into v_entry;
  return to_jsonb(v_entry) - 'institution_id' - 'student_id' - 'normalized_word';
end;
$$;

create or replace function public.delete_tec_language_vocabulary_v1(p_institution_id uuid, p_vocabulary_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private, auth
as $$
declare
  v_student_id uuid := private.tec_english_current_student_id(p_institution_id);
begin
  delete from public.tec_language_vocabulary_v1 vocabulary
   where vocabulary.id = p_vocabulary_id and vocabulary.institution_id = p_institution_id and vocabulary.student_id = v_student_id;
  return found;
end;
$$;

revoke all on function public.get_tec_language_vocabulary_v1(uuid, text, text, integer, integer) from public, anon;
revoke all on function public.save_tec_language_vocabulary_v1(uuid, text, text, text, text, text, text, jsonb, text[], jsonb, text, text, smallint, text) from public, anon;
revoke all on function public.record_tec_language_vocabulary_review_v1(uuid, uuid, smallint, text, boolean) from public, anon;
revoke all on function public.delete_tec_language_vocabulary_v1(uuid, uuid) from public, anon;
grant execute on function public.get_tec_language_vocabulary_v1(uuid, text, text, integer, integer) to authenticated;
grant execute on function public.save_tec_language_vocabulary_v1(uuid, text, text, text, text, text, text, jsonb, text[], jsonb, text, text, smallint, text) to authenticated;
grant execute on function public.record_tec_language_vocabulary_review_v1(uuid, uuid, smallint, text, boolean) to authenticated;
grant execute on function public.delete_tec_language_vocabulary_v1(uuid, uuid) to authenticated;

comment on table public.tec_language_vocabulary_v1 is 'Personal student vocabulary and review schedule; direct client access is denied and authenticated access is scoped through student RPCs.';
