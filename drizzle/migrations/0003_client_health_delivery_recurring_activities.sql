ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS pkg_video integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pkg_static integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pkg_other integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pkg_reports integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pkg_calls integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pkg_extra_name text,
  ADD COLUMN IF NOT EXISTS pkg_extra_qty integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS onboarding jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.creatives ADD COLUMN IF NOT EXISTS completed_date date;
CREATE OR REPLACE FUNCTION public.track_creative_completed() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.production_status = 'ready' AND (TG_OP = 'INSERT' OR OLD.production_status IS DISTINCT FROM 'ready') AND NEW.completed_date IS NULL THEN
    NEW.completed_date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
  ELSIF NEW.production_status <> 'ready' AND TG_OP = 'UPDATE' AND OLD.production_status = 'ready' THEN
    NEW.completed_date := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER creatives_completed_date BEFORE INSERT OR UPDATE ON public.creatives FOR EACH ROW EXECUTE FUNCTION public.track_creative_completed();

CREATE TABLE public.client_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  activity_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Belgrade')::date),
  kind text NOT NULL DEFAULT 'note',
  responsible_person text,
  summary text NOT NULL,
  decision text,
  next_step text,
  next_contact_date date,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_activities TO authenticated;
GRANT ALL ON public.client_activities TO service_role;
ALTER TABLE public.client_activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own activities" ON public.client_activities FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

CREATE TABLE public.client_months (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  month date NOT NULL,
  planned_hours numeric NOT NULL DEFAULT 0,
  actual_hours numeric NOT NULL DEFAULT 0,
  external_cost numeric NOT NULL DEFAULT 0,
  extra_delivered integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_months TO authenticated;
GRANT ALL ON public.client_months TO service_role;
ALTER TABLE public.client_months ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own client months" ON public.client_months FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid()));

CREATE TABLE public.recurring_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  frequency text NOT NULL DEFAULT 'weekly',
  start_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Belgrade')::date),
  end_date date,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  responsible_person text,
  priority text NOT NULL DEFAULT 'normal',
  due_offset_days integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (frequency IN ('none','weekly','monthly')),
  CHECK (due_offset_days >= 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recurring_tasks TO authenticated;
GRANT ALL ON public.recurring_tasks TO service_role;
ALTER TABLE public.recurring_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own recurring tasks" ON public.recurring_tasks FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND (client_id IS NULL OR EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid())));

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS recurring_id uuid REFERENCES public.recurring_tasks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS period_key text;
CREATE UNIQUE INDEX IF NOT EXISTS tasks_recurring_period_unique ON public.tasks (recurring_id, period_key) WHERE recurring_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.generate_recurring_tasks() RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Europe/Belgrade')::date;
  r record; anchor date; pkey text; inserted integer := 0; n integer;
BEGIN
  FOR r IN SELECT * FROM public.recurring_tasks WHERE user_id = auth.uid() LOOP
    IF r.frequency = 'weekly' THEN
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
REVOKE ALL ON FUNCTION public.generate_recurring_tasks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_recurring_tasks() TO authenticated;