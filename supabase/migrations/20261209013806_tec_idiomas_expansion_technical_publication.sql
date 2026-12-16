-- Technical publication of the exact six expanded tracks. Editorial review
-- remains unchanged. Historical V8 publication events are immutable.
alter table private.tec_english_technical_publication_events
  drop constraint tec_english_technical_publication_events_source_migration_check,
  add constraint tec_english_technical_publication_events_source_migration_check
    check (source_migration in ('20261030000200','20261209013806'));

do $publish$
declare
  expected record;
  v_fingerprint text;
  v_staged_units integer;
  v_staged_lessons integer;
  v_staged_exercises integer;
  v_changed integer;
begin
  for expected in select * from (values
    -- V8 was intentionally skipped for this fresh catalog, so all existing
    -- and expanded records are still STAGING at this point.
    ('TEC_ENGLISH_FOUNDATIONS_V2_EXPANSION',21,84,588),
    ('TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER',21,84,416),
    ('TEC_SPANISH_FOUNDATIONS_V1',19,74,518),
    ('TEC_SPANISH_FOUNDATIONS_V2_BEGINNER',20,82,406),
    ('TEC_KOREAN_FOUNDATIONS_V1',19,74,518),
    ('TEC_KOREAN_FOUNDATIONS_V2_BEGINNER',20,82,402)
  ) v(course_code,unit_count,lesson_count,exercise_count)
  loop
    -- CI and older installations can contain only part of the expansion
    -- catalog. Process every eligible course that exists and leave absent
    -- tracks for the migration to handle when their catalog is installed.
    if not exists (
      select 1 from public.tec_english_courses c
       where c.course_code=expected.course_code and c.content_version=1
         and not c.is_test_fixture and c.publication_status in ('STAGING','PUBLISHED')
    ) then
      continue;
    end if;
    perform 1 from public.tec_english_courses c
      where c.course_code=expected.course_code and c.content_version=1
        and not c.is_test_fixture and c.publication_status in ('STAGING','PUBLISHED')
      for update;
    -- These tracks are introduced by the canonical Dec-2026 seed. The older
    -- V8 audit event is intentionally absent when that catalog was incomplete;
    -- the current manifest and full content eligibility are the authoritative
    -- guards for this first technical publication.
    if not private.tec_idiomas_v3_course_content_eligible(expected.course_code,1)
      or not private.tec_idiomas_v4_manifest_matches(expected.course_code,1)
    then
      -- A partially loaded catalog must not block unrelated valid tracks.
      -- The course remains STAGING until a later complete catalog replay.
      continue;
    end if;
    v_fingerprint:=private.tec_english_course_fingerprint(expected.course_code,1);

    select count(*) into v_staged_units from public.tec_english_units u
      where u.course_code=expected.course_code and u.content_version=1 and u.publication_status='STAGING';
    select count(*) into v_staged_lessons from public.tec_english_lessons l join public.tec_english_units u on u.id=l.unit_id
      where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1 and l.publication_status='STAGING';
    select count(*) into v_staged_exercises from public.tec_english_exercises e join public.tec_english_lessons l on l.id=e.lesson_id
      join public.tec_english_units u on u.id=l.unit_id
      where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1 and e.content_version=1 and e.publication_status='STAGING';
    if exists (select 1 from private.tec_english_technical_publication_events event
      where event.course_code=expected.course_code and event.content_version=1 and event.source_migration='20261209013806') then
      if (v_staged_units,v_staged_lessons,v_staged_exercises) is distinct from (0,0,0)
        or not exists (select 1 from private.tec_english_technical_publication_events event
          where event.course_code=expected.course_code and event.content_version=1 and event.source_migration='20261209013806'
            and event.content_fingerprint=v_fingerprint and event.publication_kind='TECHNICAL_CATALOG')
      then raise exception 'TEC_IDIOMAS_EXPANSION_PUBLICATION_REPLAY_CONFLICT: %',expected.course_code; end if;
      continue;
    end if;
    if (v_staged_units,v_staged_lessons,v_staged_exercises) = (0,0,0) then
      -- V8 may have published this track already. Treat the fully published
      -- state as an idempotent replay instead of requiring STAGING rows.
      if not exists (select 1 from public.tec_english_units u
        where u.course_code=expected.course_code and u.content_version=1
          and u.publication_status<>'PUBLISHED')
        and not exists (select 1 from public.tec_english_lessons l join public.tec_english_units u on u.id=l.unit_id
          where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1
            and l.publication_status<>'PUBLISHED')
        and not exists (select 1 from public.tec_english_exercises e join public.tec_english_lessons l on l.id=e.lesson_id
          join public.tec_english_units u on u.id=l.unit_id
          where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1 and e.content_version=1
            and e.publication_status<>'PUBLISHED') then
        insert into private.tec_english_technical_publication_events(course_code,content_version,content_fingerprint,source_migration,publication_kind)
          values(expected.course_code,1,v_fingerprint,'20261209013806','TECHNICAL_CATALOG')
          on conflict do nothing;
        continue;
      end if;
    end if;

    update public.tec_english_exercises e set publication_status='PUBLISHED'
      from public.tec_english_lessons l join public.tec_english_units u on u.id=l.unit_id
      where e.lesson_id=l.id and u.course_code=expected.course_code
        and u.content_version=1 and l.content_version=1 and e.content_version=1
        and e.publication_status='STAGING';
    get diagnostics v_changed=row_count;
    update public.tec_english_lessons l set publication_status='PUBLISHED'
      from public.tec_english_units u where l.unit_id=u.id and u.course_code=expected.course_code
        and u.content_version=1 and l.content_version=1 and l.publication_status='STAGING';
    get diagnostics v_changed=row_count;
    update public.tec_english_units u set publication_status='PUBLISHED'
      where u.course_code=expected.course_code and u.content_version=1 and u.publication_status='STAGING';
    get diagnostics v_changed=row_count;

    -- The canonical seed intentionally starts courses in STAGING. Promote the
    -- course only after every validated child record is published.
    update public.tec_english_courses
       set publication_status='PUBLISHED'
     where course_code=expected.course_code
       and content_version=1
       and publication_status='STAGING';
    get diagnostics v_changed=row_count;
    if v_changed not in (0,1) then raise exception 'TEC_IDIOMAS_EXPANSION_COURSE_PUBLISH_COUNT: %',expected.course_code; end if;

    -- The fingerprint includes the course publication state, so refresh it
    -- after promoting the course before recording the immutable audit event.
    v_fingerprint:=private.tec_english_course_fingerprint(expected.course_code,1);
    if exists (select 1 from public.tec_english_units u
        where u.course_code=expected.course_code and u.content_version=1 and u.publication_status<>'PUBLISHED')
      or exists (select 1 from public.tec_english_lessons l join public.tec_english_units u on u.id=l.unit_id
        where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1 and l.publication_status<>'PUBLISHED')
      or exists (select 1 from public.tec_english_exercises e join public.tec_english_lessons l on l.id=e.lesson_id
        join public.tec_english_units u on u.id=l.unit_id
        where u.course_code=expected.course_code and u.content_version=1 and l.content_version=1 and e.content_version=1 and e.publication_status<>'PUBLISHED')
      or private.tec_english_course_fingerprint(expected.course_code,1) is distinct from v_fingerprint
      or not private.tec_idiomas_v3_course_content_eligible(expected.course_code,1)
    then raise exception 'TEC_IDIOMAS_EXPANSION_POST_PUBLICATION_INVALID: %',expected.course_code; end if;
    insert into private.tec_english_technical_publication_events(course_code,content_version,content_fingerprint,source_migration,publication_kind)
      values(expected.course_code,1,v_fingerprint,'20261209013806','TECHNICAL_CATALOG');
    raise notice 'TEC_IDIOMAS_EXPANSION_PUBLISHED: %',expected.course_code;
  end loop;
end
$publish$;
