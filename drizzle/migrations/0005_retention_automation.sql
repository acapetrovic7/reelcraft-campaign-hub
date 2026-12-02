-- AdDesk 0004: ispravke, paketi, životni ciklus klijenta, odobrenja kreativa,
-- automatizacija (cron) i podešavanja za profitabilnost.
-- Sve izmene su dodavanje kolona/tabela/funkcija; postojeći podaci se ne brišu.

-- ─────────────────────────────────────────────────────────────
-- 1. BUG: datum naplate se nikad nije popunjavao sam.
-- BEFORE trigeri se izvršavaju abecedno, pa je "agency_validate" odbijao
-- plaćenu fakturu pre nego što je "invoice_paid_date" stigao da upiše datum.
-- ─────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS invoice_paid_date ON public.invoices;
DROP TRIGGER IF EXISTS a_invoice_paid_date ON public.invoices;
CREATE TRIGGER a_invoice_paid_date BEFORE INSERT OR UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.track_invoice_paid_date();

-- ─────────────────────────────────────────────────────────────
-- 2. Fakture: broj, valuta, otkazivanje
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS invoice_number text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'EUR';
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_currency_check;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_currency_check CHECK (currency IN ('EUR','RSD','USD'));

-- Postojećim fakturama dodeli brojeve GGGG-NNN po redosledu kreiranja.
WITH numbered AS (
  SELECT id, to_char(created_at AT TIME ZONE 'Europe/Belgrade', 'YYYY') AS y,
         row_number() OVER (PARTITION BY user_id, to_char(created_at AT TIME ZONE 'Europe/Belgrade', 'YYYY') ORDER BY created_at, id) AS n
  FROM public.invoices WHERE invoice_number IS NULL
)
UPDATE public.invoices i SET invoice_number = numbered.y || '-' || lpad(numbered.n::text, 3, '0')
FROM numbered WHERE numbered.id = i.id;

CREATE UNIQUE INDEX IF NOT EXISTS invoices_user_number_unique ON public.invoices(user_id, invoice_number) WHERE invoice_number IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_invoice_number() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE y text := to_char(now() AT TIME ZONE 'Europe/Belgrade', 'YYYY'); n integer;
BEGIN
  IF NEW.invoice_number IS NULL OR trim(NEW.invoice_number) = '' THEN
    PERFORM pg_advisory_xact_lock(hashtext('invoice_number:' || NEW.user_id::text));
    SELECT coalesce(max((regexp_match(invoice_number, '^' || y || '-(\d+)$'))[1]::int), 0) + 1 INTO n
      FROM public.invoices WHERE user_id = NEW.user_id AND invoice_number LIKE y || '-%';
    NEW.invoice_number := y || '-' || lpad(n::text, 3, '0');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS a_invoice_number ON public.invoices;
CREATE TRIGGER a_invoice_number BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.assign_invoice_number();

-- ─────────────────────────────────────────────────────────────
-- 3. Paketi: jedan izvor istine (clients.package + pkg_*)
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS package text NOT NULL DEFAULT 'custom';
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_package_check;
ALTER TABLE public.clients ADD CONSTRAINT clients_package_check CHECK (package IN ('base','vsl3','vsl5','custom'));

UPDATE public.clients SET package = CASE monthly_fee WHEN 249 THEN 'base' WHEN 546 THEN 'vsl3' WHEN 744 THEN 'vsl5' ELSE 'custom' END
WHERE package = 'custom';
UPDATE public.clients SET pkg_video = 3 WHERE package = 'vsl3' AND pkg_video = 0;
UPDATE public.clients SET pkg_video = 5 WHERE package = 'vsl5' AND pkg_video = 0;
-- Custom klijenti bez definisane kvote: izvedi broj VSL-ova iz iznosa (249 € + 99 € po VSL).
UPDATE public.clients SET pkg_video = floor((monthly_fee - 249) / 99)::int
WHERE package = 'custom' AND pkg_video = 0 AND monthly_fee > 249;

-- Kad se izabere standardni paket, cena i VSL kvota se popunjavaju same.
CREATE OR REPLACE FUNCTION public.apply_client_package() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.package IS DISTINCT FROM OLD.package THEN
    IF NEW.package = 'base' THEN NEW.monthly_fee := 249; NEW.pkg_video := 0;
    ELSIF NEW.package = 'vsl3' THEN NEW.monthly_fee := 546; NEW.pkg_video := 3;
    ELSIF NEW.package = 'vsl5' THEN NEW.monthly_fee := 744; NEW.pkg_video := 5;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS a_client_package ON public.clients;
CREATE TRIGGER a_client_package BEFORE INSERT OR UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.apply_client_package();

-- ─────────────────────────────────────────────────────────────
-- 4. Životni ciklus klijenta: ugovor, churn, istorija faza
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS contract_start date,
  ADD COLUMN IF NOT EXISTS contract_end date,
  ADD COLUMN IF NOT EXISTS notice_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS churned_at date,
  ADD COLUMN IF NOT EXISTS churn_reason text,
  ADD COLUMN IF NOT EXISTS satisfaction integer;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_satisfaction_check;
ALTER TABLE public.clients ADD CONSTRAINT clients_satisfaction_check CHECK (satisfaction IS NULL OR satisfaction BETWEEN 1 AND 10);

UPDATE public.clients SET contract_start = (created_at AT TIME ZONE 'Europe/Belgrade')::date
WHERE contract_start IS NULL AND stage IN ('active','paused');

CREATE TABLE IF NOT EXISTS public.client_stage_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  from_stage text,
  to_stage text NOT NULL,
  archived boolean NOT NULL DEFAULT false,
  monthly_fee numeric NOT NULL DEFAULT 0,
  changed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.client_stage_history TO authenticated;
GRANT ALL ON public.client_stage_history TO service_role;
ALTER TABLE public.client_stage_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own stage history" ON public.client_stage_history;
CREATE POLICY "Own stage history" ON public.client_stage_history FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX IF NOT EXISTS client_stage_history_client_idx ON public.client_stage_history(client_id, changed_at);

CREATE OR REPLACE FUNCTION public.track_client_lifecycle() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
  was_client boolean := TG_OP = 'UPDATE' AND OLD.stage IN ('active','paused') AND NOT OLD.archived;
  is_client boolean := NEW.stage IN ('active','paused') AND NOT NEW.archived;
BEGIN
  IF NEW.stage = 'active' AND NOT NEW.archived AND NEW.contract_start IS NULL THEN
    NEW.contract_start := today;
  END IF;
  IF was_client AND NOT is_client AND NEW.churned_at IS NULL THEN
    NEW.churned_at := today;
  ELSIF is_client THEN
    NEW.churned_at := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS b_client_lifecycle ON public.clients;
CREATE TRIGGER b_client_lifecycle BEFORE INSERT OR UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.track_client_lifecycle();

-- ─────────────────────────────────────────────────────────────
-- 5. Automatski onboarding: kad klijent postane aktivan, nastaju zadaci
--    iz checkliste; završen zadatak štiklira stavku na profilu klijenta.
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS onboarding_item text;
CREATE UNIQUE INDEX IF NOT EXISTS tasks_onboarding_unique ON public.tasks(client_id, onboarding_item) WHERE onboarding_item IS NOT NULL;

CREATE OR REPLACE FUNCTION public.after_client_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.stage IS DISTINCT FROM OLD.stage OR NEW.archived IS DISTINCT FROM OLD.archived THEN
    INSERT INTO public.client_stage_history(user_id, client_id, from_stage, to_stage, archived, monthly_fee)
    VALUES (NEW.user_id, NEW.id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.stage END, NEW.stage, NEW.archived, NEW.monthly_fee);
  END IF;
  -- Novi klijent (lead → aktivan): napravi onboarding zadatke za stavke koje još nisu štiklirane.
  IF NEW.stage = 'active' AND NOT NEW.archived AND (TG_OP = 'INSERT' OR OLD.stage NOT IN ('active','paused')) THEN
    INSERT INTO public.tasks(user_id, client_id, title, priority, due_date, responsible_person, onboarding_item)
    SELECT NEW.user_id, NEW.id, 'Onboarding: ' || item.name, item.priority, today + item.offset_days, NEW.responsible_person, item.name
    FROM (VALUES
      ('Potpisan dogovor', 0, 'high'), ('Plaćen prvi račun', 0, 'high'), ('Zakazan početni sastanak', 1, 'high'),
      ('Pristup Business Manageru', 2, 'high'), ('Pristup oglasnom nalogu', 2, 'high'), ('Pristup Facebook/Instagram stranici', 2, 'high'),
      ('Pristup sajtu/analyticsu', 3, 'normal'), ('Pixel/CAPI provera', 3, 'normal'), ('Drive folder', 1, 'normal'),
      ('Prikupljeni brend materijali', 5, 'normal'), ('Definisan KPI i budžet', 5, 'high')
    ) AS item(name, offset_days, priority)
    WHERE NOT coalesce((NEW.onboarding -> item.name ->> 'done')::boolean, false)
    ON CONFLICT (client_id, onboarding_item) WHERE onboarding_item IS NOT NULL DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS z_after_client_change ON public.clients;
CREATE TRIGGER z_after_client_change AFTER INSERT OR UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.after_client_change();

CREATE OR REPLACE FUNCTION public.sync_onboarding_from_task() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.onboarding_item IS NOT NULL AND NEW.client_id IS NOT NULL AND NEW.status = 'done' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'done') THEN
    UPDATE public.clients SET onboarding = jsonb_set(coalesce(onboarding, '{}'::jsonb), ARRAY[NEW.onboarding_item],
      coalesce(onboarding -> NEW.onboarding_item, '{}'::jsonb) || jsonb_build_object('done', true, 'date', to_char((now() AT TIME ZONE 'Europe/Belgrade')::date, 'YYYY-MM-DD')))
    WHERE id = NEW.client_id AND user_id = NEW.user_id;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS z_sync_onboarding ON public.tasks;
CREATE TRIGGER z_sync_onboarding AFTER INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.sync_onboarding_from_task();

-- ─────────────────────────────────────────────────────────────
-- 6. Kreative: odobrenje klijenta, iteracije, tip hooka, test metrike
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.creatives
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'internal',
  ADD COLUMN IF NOT EXISTS approval_sent_at date,
  ADD COLUMN IF NOT EXISTS approved_at date,
  ADD COLUMN IF NOT EXISTS revision_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hook_type text,
  ADD COLUMN IF NOT EXISTS parent_creative_id uuid REFERENCES public.creatives(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS test_spend numeric,
  ADD COLUMN IF NOT EXISTS test_cpa numeric,
  ADD COLUMN IF NOT EXISTS test_roas numeric,
  ADD COLUMN IF NOT EXISTS hook_rate numeric,
  ADD COLUMN IF NOT EXISTS hold_rate numeric,
  ADD COLUMN IF NOT EXISTS ctr numeric,
  ADD COLUMN IF NOT EXISTS plan_month date,
  ADD COLUMN IF NOT EXISTS plan_slot integer;
ALTER TABLE public.creatives DROP CONSTRAINT IF EXISTS creatives_approval_status_check;
ALTER TABLE public.creatives ADD CONSTRAINT creatives_approval_status_check CHECK (approval_status IN ('internal','sent','approved','changes'));
CREATE UNIQUE INDEX IF NOT EXISTS creatives_plan_unique ON public.creatives(client_id, plan_month, kind, plan_slot) WHERE plan_month IS NOT NULL;

UPDATE public.creatives SET approval_status = 'sent', approval_sent_at = (now() AT TIME ZONE 'Europe/Belgrade')::date
WHERE production_status = 'review' AND approval_status = 'internal';
UPDATE public.creatives SET approval_status = 'approved' WHERE production_status = 'ready' AND approval_status = 'internal';

CREATE OR REPLACE FUNCTION public.track_creative_approval() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE today date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
BEGIN
  -- Prebacivanje na "Na odobrenju" znači da je poslato klijentu.
  IF NEW.production_status = 'review' AND (TG_OP = 'INSERT' OR OLD.production_status IS DISTINCT FROM 'review') AND NEW.approval_status IN ('internal','changes') THEN
    NEW.approval_status := 'sent';
  END IF;
  IF NEW.approval_status = 'sent' AND (TG_OP = 'INSERT' OR OLD.approval_status IS DISTINCT FROM 'sent') THEN
    NEW.approval_sent_at := today;
  END IF;
  IF NEW.approval_status = 'changes' AND TG_OP = 'UPDATE' AND OLD.approval_status IS DISTINCT FROM 'changes' THEN
    NEW.revision_count := OLD.revision_count + 1;
    IF NEW.production_status = 'review' THEN NEW.production_status := 'editing'; END IF;
  END IF;
  IF NEW.approval_status = 'approved' AND (TG_OP = 'INSERT' OR OLD.approval_status IS DISTINCT FROM 'approved') THEN
    NEW.approved_at := today;
    IF NEW.production_status = 'review' THEN NEW.production_status := 'ready'; END IF;
  END IF;
  RETURN NEW;
END $$;
-- Mora pre creatives_completed_date (abecedno) da bi "ready" dobio datum završetka.
DROP TRIGGER IF EXISTS a_creative_approval ON public.creatives;
CREATE TRIGGER a_creative_approval BEFORE INSERT OR UPDATE ON public.creatives FOR EACH ROW EXECUTE FUNCTION public.track_creative_approval();

-- ─────────────────────────────────────────────────────────────
-- 7. Podešavanja agencije (cena sata za profitabilnost, rok plaćanja)
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.agency_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE,
  hourly_cost numeric NOT NULL DEFAULT 15,
  invoice_due_days integer NOT NULL DEFAULT 7,
  target_margin_pct numeric NOT NULL DEFAULT 40,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agency_settings TO authenticated;
GRANT ALL ON public.agency_settings TO service_role;
ALTER TABLE public.agency_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own settings" ON public.agency_settings;
CREATE POLICY "Own settings" ON public.agency_settings FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ─────────────────────────────────────────────────────────────
-- 8. Rutine: dnevne (radnim danima)
-- ─────────────────────────────────────────────────────────────
ALTER TABLE public.recurring_tasks DROP CONSTRAINT IF EXISTS recurring_tasks_frequency_check;
ALTER TABLE public.recurring_tasks ADD CONSTRAINT recurring_tasks_frequency_check CHECK (frequency IN ('none','daily','weekly','monthly'));

-- ─────────────────────────────────────────────────────────────
-- 9. Automatizacija: funkcije po korisniku (za cron) + postojeća dugmad
--    *_for(uuid) smeju da zovu samo server (service_role);
--    verzije bez argumenta rade za ulogovanog korisnika kao i do sada.
-- ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.generate_recurring_tasks_for(p_user uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
  r record; anchor date; pkey text; inserted integer := 0; n integer;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Nepoznat korisnik'; END IF;
  FOR r IN SELECT * FROM public.recurring_tasks WHERE user_id = p_user LOOP
    IF r.frequency = 'daily' THEN
      IF EXTRACT(isodow FROM today) > 5 THEN CONTINUE; END IF;
      anchor := today; pkey := to_char(today, 'YYYY-MM-DD');
    ELSIF r.frequency = 'weekly' THEN
      anchor := date_trunc('week', today)::date + (EXTRACT(isodow FROM r.start_date)::int - 1);
      pkey := to_char(today, 'IYYY-"W"IW');
    ELSIF r.frequency = 'monthly' THEN
      anchor := LEAST(date_trunc('month', today)::date + (EXTRACT(day FROM r.start_date)::int - 1),
                      (date_trunc('month', today) + interval '1 month - 1 day')::date);
      pkey := to_char(today, 'YYYY-MM');
    ELSE
      anchor := r.start_date; pkey := 'once';
    END IF;
    IF anchor < r.start_date OR (r.end_date IS NOT NULL AND anchor > r.end_date) THEN CONTINUE; END IF;
    INSERT INTO public.tasks (user_id, title, client_id, responsible_person, priority, due_date, recurring_id, period_key)
    VALUES (r.user_id, r.title, r.client_id, r.responsible_person, r.priority, anchor + r.due_offset_days, r.id, pkey)
    ON CONFLICT (recurring_id, period_key) WHERE recurring_id IS NOT NULL DO NOTHING;
    GET DIAGNOSTICS n = ROW_COUNT; inserted := inserted + n;
  END LOOP;
  RETURN inserted;
END $$;

CREATE OR REPLACE FUNCTION public.bill_monthly_retainers_for(p_user uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m date := date_trunc('month', now() AT TIME ZONE 'Europe/Belgrade')::date;
  due_days integer := coalesce((SELECT invoice_due_days FROM public.agency_settings WHERE user_id = p_user), 7);
  n integer;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Nepoznat korisnik'; END IF;
  INSERT INTO public.invoices(user_id, client_id, description, amount, status, due_date, retainer_month)
  SELECT p_user, c.id, 'Retainer — ' || to_char(m, 'YYYY-MM'), c.monthly_fee, 'unpaid', (now() AT TIME ZONE 'Europe/Belgrade')::date + due_days, m
  FROM public.clients c
  WHERE c.user_id = p_user AND c.stage = 'active' AND NOT c.archived AND c.monthly_fee > 0
    AND NOT EXISTS (SELECT 1 FROM public.invoices i WHERE i.user_id = p_user AND i.client_id = c.id
      AND (i.retainer_month = m OR (i.retainer_month IS NULL AND i.description LIKE 'Retainer — %' AND date_trunc('month', i.created_at AT TIME ZONE 'Europe/Belgrade')::date = m)))
  ON CONFLICT (user_id, client_id, retainer_month) WHERE retainer_month IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- Mesečni plan produkcije: za svakog aktivnog klijenta kartice "Ideja" po kvoti paketa,
-- sa rokovima ravnomerno raspoređenim kroz mesec. Ne pravi duplikate.
CREATE OR REPLACE FUNCTION public.plan_monthly_creatives_for(p_user uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  m date := date_trunc('month', now() AT TIME ZONE 'Europe/Belgrade')::date;
  label text := to_char(date_trunc('month', now() AT TIME ZONE 'Europe/Belgrade'), 'MM/YYYY');
  n integer;
BEGIN
  IF p_user IS NULL THEN RAISE EXCEPTION 'Nepoznat korisnik'; END IF;
  INSERT INTO public.creatives(user_id, client_id, title, kind, status, production_status, responsible_person, due_date, plan_month, plan_slot)
  SELECT p_user, c.id,
         CASE q.kind WHEN 'vsl' THEN 'VSL #' ELSE 'Statika #' END || s.slot || ' — ' || c.name || ' ' || label,
         q.kind, 'idea', 'idea', c.responsible_person,
         m + greatest(1, round(s.slot * 25.0 / q.qty)::int) - 1, m, s.slot
  FROM public.clients c
  CROSS JOIN LATERAL (VALUES ('vsl', c.pkg_video), ('static', c.pkg_static)) AS q(kind, qty)
  CROSS JOIN LATERAL generate_series(1, greatest(q.qty, 0)) AS s(slot)
  WHERE c.user_id = p_user AND c.stage = 'active' AND NOT c.archived AND q.qty > 0
  ON CONFLICT (client_id, plan_month, kind, plan_slot) WHERE plan_month IS NOT NULL DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.generate_recurring_tasks_for(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bill_monthly_retainers_for(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.plan_monthly_creatives_for(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_recurring_tasks_for(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.bill_monthly_retainers_for(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.plan_monthly_creatives_for(uuid) TO service_role;

-- Dugmad u aplikaciji: uvek samo za ulogovanog korisnika.
CREATE OR REPLACE FUNCTION public.generate_recurring_tasks() RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT public.generate_recurring_tasks_for(auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.bill_monthly_retainers() RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT public.bill_monthly_retainers_for(auth.uid()) $$;
CREATE OR REPLACE FUNCTION public.plan_monthly_creatives() RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$ SELECT public.plan_monthly_creatives_for(auth.uid()) $$;
REVOKE ALL ON FUNCTION public.generate_recurring_tasks() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.bill_monthly_retainers() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plan_monthly_creatives() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_recurring_tasks() TO authenticated;
GRANT EXECUTE ON FUNCTION public.bill_monthly_retainers() TO authenticated;
GRANT EXECUTE ON FUNCTION public.plan_monthly_creatives() TO authenticated;

-- Lista korisnika za cron (samo server).
CREATE OR REPLACE FUNCTION public.agency_owner_ids() RETURNS SETOF uuid
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT user_id FROM public.clients
  UNION SELECT DISTINCT user_id FROM public.recurring_tasks $$;
REVOKE ALL ON FUNCTION public.agency_owner_ids() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_owner_ids() TO service_role;
