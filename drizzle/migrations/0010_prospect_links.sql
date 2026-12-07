-- AdDesk 0010: prospekti iz linka (Facebook/Instagram/sajt) i bolji filteri.
-- Samo dodaje kolone; postojeći podaci ostaju. Bezbedno je pokrenuti više puta.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS facebook text,
  ADD COLUMN IF NOT EXISTS ads_active integer;

COMMENT ON COLUMN public.clients.facebook IS 'Link Facebook stranice firme';
COMMENT ON COLUMN public.clients.ads_active IS 'Broj aktivnih oglasa u Meta Ad Library (ručno uneto)';
