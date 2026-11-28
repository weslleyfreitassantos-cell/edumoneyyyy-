-- Every institution uses the complete product catalog.
-- Keep this aligned with the onboarding default so newly created schools do
-- not lose administrative modules such as Financeiro and Portaria.

alter table public.institutions
  alter column plan set default 'PROFESSIONAL'::public.institution_plan;

update public.institutions
set plan = 'PROFESSIONAL'::public.institution_plan,
    updated_at = now()
where plan = 'BASIC'::public.institution_plan;

-- The learning catalog is provisioned for active institutions by the existing
-- idempotent helper. This also repairs schools created before the onboarding
-- default was corrected.
select private.provision_tec_learning_releases(null, null);
