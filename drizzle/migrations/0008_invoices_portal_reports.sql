-- AdDesk 0008: PDF fakture, portal za klijente i mesečni izveštaji.
-- Samo dodaje kolone i indekse; postojeći podaci ostaju. Bezbedno je pokrenuti više puta.

-- 1. Podaci agencije za zaglavlje fakture
ALTER TABLE public.agency_settings
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS company_address text,
  ADD COLUMN IF NOT EXISTS company_city text,
  ADD COLUMN IF NOT EXISTS company_pib text,
  ADD COLUMN IF NOT EXISTS company_mb text,
  ADD COLUMN IF NOT EXISTS company_bank text,
  ADD COLUMN IF NOT EXISTS company_account text,
  ADD COLUMN IF NOT EXISTS company_email text,
  ADD COLUMN IF NOT EXISTS company_phone text,
  ADD COLUMN IF NOT EXISTS company_website text,
  ADD COLUMN IF NOT EXISTS invoice_place text,
  ADD COLUMN IF NOT EXISTS invoice_signatory text,
  ADD COLUMN IF NOT EXISTS invoice_note text DEFAULT 'Obveznik nije u sistemu PDV-a.',
  ADD COLUMN IF NOT EXISTS vat_rate numeric NOT NULL DEFAULT 0;

-- 2. Podaci klijenta za fakturu + portal
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS billing_name text,
  ADD COLUMN IF NOT EXISTS billing_address text,
  ADD COLUMN IF NOT EXISTS billing_city text,
  ADD COLUMN IF NOT EXISTS billing_pib text,
  ADD COLUMN IF NOT EXISTS billing_mb text,
  ADD COLUMN IF NOT EXISTS portal_token uuid,
  ADD COLUMN IF NOT EXISTS portal_enabled boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS clients_portal_token_idx ON public.clients(portal_token) WHERE portal_token IS NOT NULL;

-- 3. Stavke fakture (JSON: [{ "description": text, "quantity": number, "unit_price": number }])
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS issue_date date,
  ADD COLUMN IF NOT EXISTS service_date date,
  ADD COLUMN IF NOT EXISTS vat_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS note text;
UPDATE public.invoices SET issue_date = (created_at AT TIME ZONE 'Europe/Belgrade')::date WHERE issue_date IS NULL;
ALTER TABLE public.invoices ALTER COLUMN issue_date SET DEFAULT ((now() AT TIME ZONE 'Europe/Belgrade')::date);

-- 4. Mesečni izveštaj za klijenta (tekst koji agencija piše; brojke se računaju iz kreativa i kampanja)
ALTER TABLE public.client_months
  ADD COLUMN IF NOT EXISTS report_summary text,
  ADD COLUMN IF NOT EXISTS report_next_steps text,
  ADD COLUMN IF NOT EXISTS report_published boolean NOT NULL DEFAULT false;
