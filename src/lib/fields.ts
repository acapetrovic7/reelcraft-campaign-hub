import type { Field } from "@/components/RecordDialog";
import { CONTACT_CHANNELS } from "@/lib/content";
import {
  BUSINESS_TYPES,
  CAMPAIGN_OBJECTIVES,
  CAMPAIGN_STATUSES,
  CLIENT_STAGES,
  CREATIVE_KINDS,
  CREATIVE_STATUSES,
  INVOICE_STATUSES,
  PRIORITIES, TASK_STATUSES, ADVERTISING_STATUSES, RESULT_STATUSES,
  PACKAGES, APPROVAL_STATUSES, HOOK_TYPES, CHURN_REASONS, CURRENCIES,
} from "@/lib/crm";

export const clientFields: Field[] = [
  { name: "name", label: "Brend / firma", required: true },
  { name: "contact_name", label: "Kontakt osoba", half: true },
  { name: "phone", label: "Telefon", half: true },
  { name: "email", label: "Email", half: true },
  { name: "website", label: "Sajt", half: true },
  { name: "instagram", label: "Instagram (@nalog)", half: true },
  { name: "source", label: "Izvor (preporuka, IG, cold...)", half: true },
  { name: "contact_channel", label: "Kanal kontakta", type: "select", options: CONTACT_CHANNELS, half: true },
  { name: "followup_count", label: "Broj javljanja (follow-up)", type: "number", half: true },
  { name: "business_type", label: "Tip biznisa", type: "select", options: BUSINESS_TYPES, half: true },
  { name: "stage", label: "Faza", type: "select", options: CLIENT_STAGES, half: true },
  { name: "package", label: "Paket", type: "select", options: PACKAGES, half: true },
  { name: "monthly_fee", label: "Mesečni retainer (€) — za Custom", type: "number", half: true },
  { name: "contract_start", label: "Početak saradnje", type: "date", half: true },
  { name: "contract_end", label: "Ugovor važi do", type: "date", half: true },
  { name: "notice_days", label: "Otkazni rok (dana)", type: "number", half: true },
  { name: "satisfaction", label: "Zadovoljstvo klijenta (1–10)", type: "number", nullable: true, half: true },
  { name: "next_step", label: "Sledeći korak" },
  { name: "next_contact_date", label: "Sledeći kontakt", type: "date", half: true },
  { name: "last_contact_date", label: "Poslednji kontakt", type: "date", half: true },
  { name: "lost_reason", label: "Razlog gubitka (lead)" },
  { name: "churn_reason", label: "Razlog odlaska (klijent)", type: "select", options: CHURN_REASONS, half: true },
  { name: "collaboration_goal", label: "Cilj saradnje" },
  { name: "primary_kpi", label: "Primarni KPI", half: true },
  { name: "kpi_target", label: "Ciljna vrednost KPI", type: "number", half: true },
  { name: "ad_budget", label: "Mesečni oglasni budžet (€)", type: "number", half: true },
  { name: "responsible_person", label: "Odgovorna osoba", half: true },
  { name: "delivery_scope", label: "Dogovoreni obim isporuke", type: "textarea" },
  { name: "resources_link", label: "Link ka zajedničkim resursima" },
  { name: "notes", label: "Beleške", type: "textarea" },
];

export const creativeFields: Field[] = [
  { name: "title", label: "Naziv kreative", required: true },
  { name: "client_id", label: "Klijent", type: "client" },
  { name: "kind", label: "Tip", type: "select", options: CREATIVE_KINDS, half: true },
  { name: "production_status", label: "Produkcija", type: "select", options: CREATIVE_STATUSES, half: true },
  { name: "advertising_status", label: "Oglašavanje", type: "select", options: ADVERTISING_STATUSES, half: true },
  { name: "result_status", label: "Rezultat", type: "select", options: RESULT_STATUSES, half: true },
  { name: "approval_status", label: "Odobrenje klijenta", type: "select", options: APPROVAL_STATUSES, half: true },
  { name: "hook_type", label: "Tip hooka", type: "select", options: HOOK_TYPES, half: true },
  { name: "responsible_person", label: "Odgovorna osoba", half: true },
  { name: "brief", label: "Kratak brief", type: "textarea" },
  { name: "version", label: "Verzija", half: true },
  { name: "approval_comment", label: "Komentar odobrenja", type: "textarea" },
  { name: "winner_reason", label: "Razlog za Winner", type: "textarea" },
  { name: "campaign_id", label: "Kampanja", type: "campaign" },
  { name: "meta_ad_reference", label: "Meta Ad ID / link oglasa" },
  { name: "hook", label: "Hook / ugao", type: "textarea" },
  { name: "test_spend", label: "Test: potrošnja (€)", type: "number", nullable: true, half: true },
  { name: "test_cpa", label: "Test: CPA / CPL (€)", type: "number", nullable: true, half: true },
  { name: "test_roas", label: "Test: ROAS", type: "number", nullable: true, half: true },
  { name: "hook_rate", label: "Hook rate % (3s / impr.)", type: "number", nullable: true, half: true },
  { name: "hold_rate", label: "Hold rate % (ThruPlay / 3s)", type: "number", nullable: true, half: true },
  { name: "ctr", label: "CTR %", type: "number", nullable: true, half: true },
  { name: "link", label: "Link (Drive, Frame.io...)", half: true },
  { name: "due_date", label: "Rok", type: "date", half: true },
];

export const campaignFields: Field[] = [
  { name: "name", label: "Naziv kampanje", required: true },
  { name: "client_id", label: "Klijent", type: "client", required: true },
  { name: "objective", label: "Cilj", type: "select", options: CAMPAIGN_OBJECTIVES, half: true },
  { name: "status", label: "Status", type: "select", options: CAMPAIGN_STATUSES, half: true },
  { name: "spend", label: "Potrošeno (€)", type: "number", half: true },
  { name: "revenue", label: "Prihod (€)", type: "number", half: true },
  { name: "purchases", label: "Kupovine", type: "number", half: true },
  { name: "leads", label: "Leadovi", type: "number", half: true },
  { name: "start_date", label: "Početak", type: "date", half: true },
  { name: "notes", label: "Beleške / testovi", type: "textarea" },
];

export const invoiceFields: Field[] = [
  { name: "description", label: "Opis", required: true },
  { name: "invoice_number", label: "Broj fakture (prazno = automatski)", half: true },
  { name: "currency", label: "Valuta", type: "select", options: CURRENCIES, half: true },
  { name: "client_id", label: "Klijent", type: "client", required: true },
  { name: "amount", label: "Iznos (€)", type: "number", half: true },
  { name: "status", label: "Status", type: "select", options: INVOICE_STATUSES, half: true },
  { name: "due_date", label: "Rok plaćanja", type: "date", half: true },
  { name: "paid_date", label: "Datum naplate", type: "date", half: true },
];

export const taskFields: Field[] = [
  { name: "title", label: "Zadatak", required: true },
  { name: "client_id", label: "Klijent", type: "client" },
  { name: "responsible_person", label: "Odgovorna osoba", half: true },
  { name: "status", label: "Status", type: "select", options: TASK_STATUSES, half: true },
  { name: "priority", label: "Prioritet", type: "select", options: PRIORITIES, half: true },
  { name: "due_date", label: "Rok", type: "date", half: true },
];

export const eventFields: Field[] = [
  { name: "title", label: "Naziv događaja", required: true },
  { name: "kind", label: "Vrsta", type: "select", options: [
    { value: "meeting", label: "Sastanak" },
    { value: "shoot", label: "Snimanje" },
    { value: "other", label: "Ostalo" },
  ], half: true },
  { name: "event_date", label: "Datum", type: "date", required: true, half: true },
  { name: "start_time", label: "Početak", type: "time", required: true, half: true },
  { name: "end_time", label: "Završetak", type: "time", required: true, half: true },
  { name: "client_id", label: "Klijent / lead", type: "client" },
  { name: "location", label: "Lokacija / link poziva" },
  { name: "notes", label: "Beleške", type: "textarea" },
];

export const reportFields: Field[] = [
  { name: "campaign_id", label: "Kampanja", type: "campaign", required: true },
  { name: "period_from", label: "Od", type: "date", required: true, half: true },
  { name: "period_to", label: "Do", type: "date", required: true, half: true },
  ...[{name:"spend",label:"Potrošnja (€)"},{name:"revenue",label:"Prihod (€)"},{name:"purchases",label:"Kupovine"},{name:"leads",label:"Leadovi"},{name:"qualified_leads",label:"Kvalifikovani leadovi"},{name:"booked_calls",label:"Zakazani pozivi"},{name:"sales",label:"Prodaje"}].map((f): Field => ({...f,type:"number",half:true})),
  { name: "data_source", label: "Izvor podataka", required: true },
];

export const packageFields: Field[] = [
  { name: "package", label: "Paket (standardni sam postavlja cenu i VSL)", type: "select", options: PACKAGES },
  { name: "monthly_fee", label: "Mesečni retainer (€) — za Custom", type: "number", half: true },
  { name: "pkg_video", label: "Video oglasa mesečno", type: "number", half: true },
  { name: "pkg_static", label: "Statičnih oglasa mesečno", type: "number", half: true },
  { name: "pkg_other", label: "Drugih kreativa", type: "number", half: true },
  { name: "pkg_reports", label: "Izveštaja", type: "number", half: true },
  { name: "pkg_calls", label: "Konsultacija / poziva", type: "number", half: true },
  { name: "pkg_extra_qty", label: "Dodatna stavka — količina", type: "number", half: true },
  { name: "pkg_extra_name", label: "Dodatna stavka — naziv" },
];

export const ACTIVITY_KINDS = [
  { value: "call", label: "Poziv" }, { value: "meeting", label: "Sastanak" }, { value: "email", label: "Email" },
  { value: "message", label: "Poruka" }, { value: "note", label: "Beleška" },
];
export const activityFields: Field[] = [
  { name: "activity_date", label: "Datum", type: "date", required: true, half: true },
  { name: "kind", label: "Vrsta", type: "select", options: ACTIVITY_KINDS, half: true },
  { name: "responsible_person", label: "Odgovorna osoba" },
  { name: "summary", label: "Kratak sadržaj", type: "textarea", required: true },
  { name: "decision", label: "Dogovorena odluka", type: "textarea" },
  { name: "next_step", label: "Sledeći korak", half: true },
  { name: "next_contact_date", label: "Datum sledećeg kontakta", type: "date", half: true },
];

export const FREQUENCIES = [ { value: "none", label: "Ne ponavlja se" }, { value: "daily", label: "Dnevno (radnim danima)" }, { value: "weekly", label: "Nedeljno" }, { value: "monthly", label: "Mesečno" } ];
export const recurringFields: Field[] = [
  { name: "title", label: "Zadatak", required: true },
  { name: "frequency", label: "Ponavljanje", type: "select", options: FREQUENCIES, half: true },
  { name: "priority", label: "Prioritet", type: "select", options: PRIORITIES, half: true },
  { name: "start_date", label: "Datum početka (dan u nedelji/mesecu)", type: "date", required: true, half: true },
  { name: "end_date", label: "Datum završetka (opciono)", type: "date", half: true },
  { name: "client_id", label: "Klijent", type: "client" },
  { name: "responsible_person", label: "Odgovorna osoba", half: true },
  { name: "due_offset_days", label: "Rok: dana posle pojave", type: "number", half: true },
];

export const monthFields: Field[] = [
  { name: "planned_hours", label: "Planirani sati", type: "number", half: true },
  { name: "actual_hours", label: "Stvarni sati", type: "number", half: true },
  { name: "external_cost", label: "Spoljni trošak (€)", type: "number", half: true },
  { name: "extra_delivered", label: "Dodatna stavka isporučeno (ručno)", type: "number", half: true },
];

export const settingsFields: Field[] = [
  { name: "hourly_cost", label: "Interna cena sata (€) — plata + režija", type: "number", half: true },
  { name: "target_margin_pct", label: "Ciljna marža (%)", type: "number", half: true },
  { name: "invoice_due_days", label: "Rok plaćanja retainera (dana)", type: "number", half: true },
];

export const prospectFields: Field[] = [
  { name: "name", label: "Firma", required: true },
  { name: "facebook", label: "Facebook stranica (link)", half: true },
  { name: "instagram", label: "Instagram (@nalog)", half: true },
  { name: "website", label: "Sajt", half: true },
  { name: "email", label: "Email", half: true },
  { name: "phone", label: "Telefon", half: true },
  { name: "contact_name", label: "Kontakt osoba", half: true },
  { name: "segment", label: "Segment", type: "select", options: [{ value: "A", label: "A — brend / niša" }, { value: "B", label: "B — webshop (više proizvoda)" }], half: true },
  { name: "priority", label: "Prioritet (1 = najbolji)", type: "number", nullable: true, half: true },
  { name: "ads_active", label: "Aktivnih oglasa (Ad Library)", type: "number", nullable: true, half: true },
  { name: "source", label: "Izvor", half: true },
  { name: "product", label: "Šta reklamiraju" },
  { name: "angle", label: "Ugao za prvu poruku", type: "textarea" },
  { name: "notes", label: "Beleške", type: "textarea" },
];

/** Podaci agencije koji idu u zaglavlje PDF fakture. */
export const companyFields: Field[] = [
  { name: "company_name", label: "Naziv firme (kako ide na fakturu)", required: true },
  { name: "company_address", label: "Adresa", half: true },
  { name: "company_city", label: "Mesto i poštanski broj", half: true },
  { name: "company_pib", label: "PIB", half: true },
  { name: "company_mb", label: "Matični broj", half: true },
  { name: "company_account", label: "Tekući račun", half: true },
  { name: "company_bank", label: "Banka", half: true },
  { name: "company_email", label: "Email", half: true },
  { name: "company_phone", label: "Telefon", half: true },
  { name: "company_website", label: "Sajt", half: true },
  { name: "invoice_place", label: "Mesto izdavanja fakture", half: true },
  { name: "invoice_signatory", label: "Ime osobe koja fakturiše", half: true },
  { name: "vat_rate", label: "PDV (%) — 0 ako nisi u sistemu PDV-a", type: "number", half: true },
  { name: "invoice_note", label: "Napomena na svakoj fakturi", type: "textarea" },
];
