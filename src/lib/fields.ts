import type { Field } from "@/components/RecordDialog";
import {
  BUSINESS_TYPES,
  CAMPAIGN_OBJECTIVES,
  CAMPAIGN_STATUSES,
  CLIENT_STAGES,
  CREATIVE_KINDS,
  CREATIVE_STATUSES,
  INVOICE_STATUSES,
  PRIORITIES,
} from "@/lib/crm";

export const clientFields: Field[] = [
  { name: "name", label: "Brend / firma", required: true },
  { name: "contact_name", label: "Kontakt osoba", half: true },
  { name: "phone", label: "Telefon", half: true },
  { name: "email", label: "Email", half: true },
  { name: "source", label: "Izvor (preporuka, IG, cold...)", half: true },
  { name: "business_type", label: "Tip biznisa", type: "select", options: BUSINESS_TYPES, half: true },
  { name: "stage", label: "Faza", type: "select", options: CLIENT_STAGES, half: true },
  { name: "monthly_fee", label: "Mesečni retainer (€)", type: "number", half: true },
  { name: "notes", label: "Beleške", type: "textarea" },
];

export const creativeFields: Field[] = [
  { name: "title", label: "Naziv kreative", required: true },
  { name: "client_id", label: "Klijent", type: "client" },
  { name: "kind", label: "Tip", type: "select", options: CREATIVE_KINDS, half: true },
  { name: "status", label: "Status", type: "select", options: CREATIVE_STATUSES, half: true },
  { name: "hook", label: "Hook / ugao", type: "textarea" },
  { name: "link", label: "Link (Drive, Frame.io...)", half: true },
  { name: "due_date", label: "Rok", type: "date", half: true },
];

export const campaignFields: Field[] = [
  { name: "name", label: "Naziv kampanje", required: true },
  { name: "client_id", label: "Klijent", type: "client" },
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
  { name: "client_id", label: "Klijent", type: "client" },
  { name: "amount", label: "Iznos (€)", type: "number", half: true },
  { name: "status", label: "Status", type: "select", options: INVOICE_STATUSES, half: true },
  { name: "due_date", label: "Rok plaćanja", type: "date", half: true },
  { name: "paid_date", label: "Datum naplate", type: "date", half: true },
];

export const taskFields: Field[] = [
  { name: "title", label: "Zadatak", required: true },
  { name: "client_id", label: "Klijent", type: "client" },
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
