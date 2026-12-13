-- Accept Brazilian phone numbers stored or entered with the country code.
-- The self-registration RPC already validates the normalized value as a
-- national 10/11-digit phone; this keeps that contract while accepting +55.
create or replace function private.normalize_self_registration_digits(
  p_value text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g') ~ '^55[0-9]{10,11}$'
      then substring(regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g') from 3)
    else regexp_replace(coalesce(p_value, ''), '[^0-9]', '', 'g')
  end;
$$;
