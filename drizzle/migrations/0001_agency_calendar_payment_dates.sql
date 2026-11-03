CREATE TABLE public.calendar_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 title text NOT NULL CHECK (length(trim(title)) > 0),
 kind text NOT NULL DEFAULT 'meeting' CHECK (kind IN ('meeting','shoot','other')),
 event_date date NOT NULL,
 start_time time NOT NULL DEFAULT '09:00',
 end_time time NOT NULL DEFAULT '10:00',
 client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
 location text,
 notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT calendar_event_time_order CHECK (end_time > start_time)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.calendar_events TO authenticated;
GRANT ALL ON public.calendar_events TO service_role;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own calendar events read" ON public.calendar_events FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own calendar events insert" ON public.calendar_events FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND (client_id IS NULL OR EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid())));
CREATE POLICY "Own calendar events update" ON public.calendar_events FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND (client_id IS NULL OR EXISTS (SELECT 1 FROM public.clients c WHERE c.id = client_id AND c.user_id = auth.uid())));
CREATE POLICY "Own calendar events delete" ON public.calendar_events FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE INDEX calendar_events_user_date_idx ON public.calendar_events(user_id, event_date);
ALTER TABLE public.invoices ADD COLUMN paid_date date;
CREATE FUNCTION public.track_invoice_paid_date() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.status = 'paid' THEN
  IF NEW.paid_date IS NULL THEN NEW.paid_date := CURRENT_DATE; END IF;
 ELSE
  NEW.paid_date := NULL;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER invoice_paid_date BEFORE INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.track_invoice_paid_date();