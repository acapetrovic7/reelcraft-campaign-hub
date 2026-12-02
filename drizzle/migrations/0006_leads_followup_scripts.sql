-- AdDesk 0006: praćenje kontaktiranja leadova + skripte za kreative.
-- Samo dodaje kolone; postojeći podaci ostaju netaknuti. Bezbedno je pokrenuti više puta.

-- Leadovi: kanal kontakta i broj follow-upova
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS contact_channel text,
  ADD COLUMN IF NOT EXISTS followup_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_followup_count_check;
ALTER TABLE public.clients ADD CONSTRAINT clients_followup_count_check CHECK (followup_count >= 0);

-- Kreative: skripta (hook je već postojao), CTA i šabloni za ponovnu upotrebu
ALTER TABLE public.creatives
  ADD COLUMN IF NOT EXISTS script text,
  ADD COLUMN IF NOT EXISTS cta text,
  ADD COLUMN IF NOT EXISTS is_template boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS creatives_templates_idx ON public.creatives(user_id) WHERE is_template;
