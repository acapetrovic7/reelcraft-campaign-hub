-- AdDesk 0007: prospekti (firme koje još nismo kontaktirali).
-- Prospekt je red u clients sa fazom 'prospect'; posle prve poruke postaje lead u fazi 'contacted'.
-- Samo dodaje kolone; bezbedno je pokrenuti više puta.
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS instagram text,
  ADD COLUMN IF NOT EXISTS segment text,
  ADD COLUMN IF NOT EXISTS priority integer,
  ADD COLUMN IF NOT EXISTS product text,
  ADD COLUMN IF NOT EXISTS angle text;
CREATE INDEX IF NOT EXISTS clients_prospects_idx ON public.clients(user_id, priority) WHERE stage = 'prospect';
