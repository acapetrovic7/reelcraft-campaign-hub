-- AdDesk 0012: Zoho Mail veza i mejl pipeline (rang prospekata po prepisci).
-- Samo dodaje nove tabele; postojeći podaci ostaju. Bezbedno je pokrenuti više puta.

-- 1. Veza sa Zoho Mail-om. Token čita samo server (service role): RLS uključen, bez pravila za korisnike.
CREATE TABLE IF NOT EXISTS public.zoho_connections (
  user_id uuid PRIMARY KEY,
  refresh_token text NOT NULL,
  dc text NOT NULL DEFAULT 'com',
  account_id text,
  email text,
  aliases text[] NOT NULL DEFAULT '{}',
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.zoho_connections TO service_role;

ALTER TABLE public.zoho_connections ENABLE ROW LEVEL SECURITY;

-- 2. Mejl pipeline: jedan red po kontaktu kome si pisao (ili koji je poslao upit sa sajta).
CREATE TABLE IF NOT EXISTS public.email_pipeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  email text NOT NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  company text,
  display_name text,
  source text NOT NULL DEFAULT 'outreach',
  status text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  sentiment text,
  sent_count integer NOT NULL DEFAULT 0,
  in_count integer NOT NULL DEFAULT 0,
  drafts_pending integer NOT NULL DEFAULT 0,
  first_sent_at timestamptz,
  last_sent_at timestamptz,
  last_in_at timestamptz,
  last_in_summary text,
  last_subject text,
  phone text,
  dismissed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, email)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_pipeline TO authenticated;
GRANT ALL ON public.email_pipeline TO service_role;

CREATE INDEX IF NOT EXISTS email_pipeline_user_score_idx ON public.email_pipeline (user_id, score DESC);

ALTER TABLE public.email_pipeline ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'email_pipeline' AND policyname = 'own rows') THEN
    CREATE POLICY "own rows" ON public.email_pipeline FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;