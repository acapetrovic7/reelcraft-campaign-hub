import type { jsPDF } from "jspdf";

/** Stavka fakture kako se čuva u invoices.items (JSON). */
export type InvoiceItem = { description: string; quantity: number; unit_price: number };

export type InvoiceLike = {
  invoice_number: string | null;
  description: string;
  amount: number;
  currency: string;
  status: string;
  issue_date?: string | null;
  service_date?: string | null;
  due_date: string | null;
  created_at: string;
  vat_rate?: number | null;
  note?: string | null;
  items?: unknown;
};

export type BuyerLike = {
  name: string;
  billing_name?: string | null;
  billing_address?: string | null;
  billing_city?: string | null;
  billing_pib?: string | null;
  billing_mb?: string | null;
  email?: string | null;
};

export type IssuerLike = {
  company_name?: string | null;
  company_address?: string | null;
  company_city?: string | null;
  company_pib?: string | null;
  company_mb?: string | null;
  company_bank?: string | null;
  company_account?: string | null;
  company_email?: string | null;
  company_phone?: string | null;
  company_website?: string | null;
  invoice_place?: string | null;
  invoice_signatory?: string | null;
  invoice_note?: string | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Stavke fakture; stare fakture bez stavki dobijaju jednu stavku iz opisa i iznosa. */
export function invoiceItems(inv: Pick<InvoiceLike, "items" | "description" | "amount" | "vat_rate">): InvoiceItem[] {
  const raw = Array.isArray(inv.items) ? (inv.items as Partial<InvoiceItem>[]) : [];
  const items = raw
    .filter((i) => i && String(i.description ?? "").trim())
    .map((i) => ({ description: String(i.description), quantity: Number(i.quantity) || 0, unit_price: Number(i.unit_price) || 0 }));
  if (items.length) return items;
  const vat = Number(inv.vat_rate ?? 0);
  return [{ description: inv.description, quantity: 1, unit_price: round2(Number(inv.amount) / (1 + vat / 100)) }];
}

export function invoiceTotals(items: InvoiceItem[], vatRate: number) {
  const subtotal = round2(items.reduce((s, i) => s + i.quantity * i.unit_price, 0));
  const vat = round2((subtotal * (Number(vatRate) || 0)) / 100);
  return { subtotal, vat, total: round2(subtotal + vat) };
}

export const formatMoney = (n: number, currency = "EUR") =>
  new Intl.NumberFormat("sr-RS", { style: "currency", currency: currency || "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const fmtDay = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}.`;
};

let fontCache: Promise<{ regular: string; semibold: string }> | null = null;
async function toBase64(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font nije učitan (${url})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function loadFonts() {
  fontCache ??= Promise.all([toBase64("/fonts/Inter-Regular.ttf"), toBase64("/fonts/Inter-SemiBold.ttf")]).then(([regular, semibold]) => ({ regular, semibold }));
  fontCache.catch(() => { fontCache = null; });
  return fontCache;
}

const INK: [number, number, number] = [36, 39, 48];
const MUTED: [number, number, number] = [112, 117, 133];
const LINE: [number, number, number] = [226, 229, 236];
const SOFT: [number, number, number] = [243, 245, 249];
const ACCENT: [number, number, number] = [47, 109, 230];

/** Pravi PDF fakture (A4). Font Inter se ugrađuje da bi č, ć, đ, š, ž bili ispravni. */
export async function buildInvoicePdf({ invoice, buyer, issuer }: { invoice: InvoiceLike; buyer: BuyerLike; issuer: IssuerLike }): Promise<jsPDF> {
  const [{ jsPDF }, fonts] = await Promise.all([import("jspdf"), loadFonts()]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.addFileToVFS("Inter-Regular.ttf", fonts.regular);
  doc.addFont("Inter-Regular.ttf", "Inter", "normal");
  doc.addFileToVFS("Inter-SemiBold.ttf", fonts.semibold);
  doc.addFont("Inter-SemiBold.ttf", "Inter", "bold");

  const W = 210, L = 18, R = W - 18;
  const items = invoiceItems(invoice);
  const vatRate = Number(invoice.vat_rate ?? 0);
  const totals = invoiceTotals(items, vatRate);
  const cur = invoice.currency || "EUR";
  const money = (n: number) => formatMoney(n, cur);
  const font = (weight: "normal" | "bold", size: number, color = INK) => { doc.setFont("Inter", weight); doc.setFontSize(size); doc.setTextColor(...color); };
  const issuerName = issuer.company_name || "Vaša agencija";

  // Zaglavlje: izdavalac levo, naslov desno
  font("bold", 17); doc.text(issuerName, L, 24);
  font("normal", 8.5, MUTED);
  const issuerLines = [
    [issuer.company_address, issuer.company_city].filter(Boolean).join(", "),
    [issuer.company_pib && `PIB ${issuer.company_pib}`, issuer.company_mb && `MB ${issuer.company_mb}`].filter(Boolean).join(" · "),
    [issuer.company_email, issuer.company_phone].filter(Boolean).join(" · "),
    issuer.company_website ?? "",
  ].filter(Boolean);
  issuerLines.forEach((line, i) => doc.text(line, L, 30 + i * 4.3));

  font("normal", 9, MUTED); doc.text(invoice.status === "draft" ? "PREDRAČUN (NACRT)" : "FAKTURA", R, 21, { align: "right" });
  font("bold", 17); doc.text(invoice.invoice_number ? `Br. ${invoice.invoice_number}` : "Br. —", R, 28.5, { align: "right" });

  // Datumi
  let y = 52;
  doc.setFillColor(...SOFT); doc.roundedRect(L, y, R - L, 17, 3, 3, "F");
  const cols = [
    ["Mesto i datum izdavanja", `${issuer.invoice_place ? issuer.invoice_place + ", " : ""}${fmtDay(invoice.issue_date ?? invoice.created_at)}`],
    ["Datum prometa", fmtDay(invoice.service_date ?? invoice.issue_date ?? invoice.created_at)],
    ["Rok plaćanja", fmtDay(invoice.due_date)],
    ["Valuta", cur],
  ];
  const cw = (R - L) / cols.length;
  cols.forEach(([label, value], i) => {
    font("normal", 7.5, MUTED); doc.text(label!, L + 5 + i * cw, y + 6.5);
    font("bold", 9.5); doc.text(value!, L + 5 + i * cw, y + 12.2);
  });

  // Kupac
  y += 26;
  font("normal", 8, MUTED); doc.text("KUPAC", L, y);
  font("bold", 11.5); doc.text(buyer.billing_name || buyer.name, L, y + 6);
  font("normal", 9, MUTED);
  const buyerLines = [
    [buyer.billing_address, buyer.billing_city].filter(Boolean).join(", "),
    [buyer.billing_pib && `PIB ${buyer.billing_pib}`, buyer.billing_mb && `MB ${buyer.billing_mb}`].filter(Boolean).join(" · "),
    buyer.email ?? "",
  ].filter(Boolean);
  buyerLines.forEach((line, i) => doc.text(line, L, y + 11.5 + i * 4.6));

  // Tabela stavki
  y += 14 + Math.max(buyerLines.length, 1) * 4.6 + 6;
  const x = { no: L + 4, desc: L + 13, qty: 128, price: 157, total: R - 4 };
  doc.setFillColor(...SOFT); doc.roundedRect(L, y, R - L, 9, 2.5, 2.5, "F");
  font("normal", 8, MUTED);
  doc.text("R.br.", x.no, y + 5.9);
  doc.text("Opis usluge", x.desc, y + 5.9);
  doc.text("Kol.", x.qty, y + 5.9, { align: "right" });
  doc.text("Cena", x.price, y + 5.9, { align: "right" });
  doc.text("Iznos", x.total, y + 5.9, { align: "right" });
  y += 9;
  items.forEach((item, idx) => {
    font("normal", 9.5);
    const lines = doc.splitTextToSize(item.description, x.qty - x.desc - 14) as string[];
    const h = Math.max(10, lines.length * 4.6 + 5.4);
    if (y + h > 250) { doc.addPage(); y = 20; }
    doc.setTextColor(...MUTED); doc.text(String(idx + 1), x.no, y + 6.6);
    doc.setTextColor(...INK); doc.text(lines, x.desc, y + 6.6);
    doc.text(String(item.quantity).replace(".", ","), x.qty, y + 6.6, { align: "right" });
    doc.text(money(item.unit_price), x.price, y + 6.6, { align: "right" });
    font("bold", 9.5); doc.text(money(item.quantity * item.unit_price), x.total, y + 6.6, { align: "right" });
    y += h;
    doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(L, y, R, y);
  });

  // Zbir
  y += 7;
  const lx = 128, rows: [string, string][] = [["Osnovica", money(totals.subtotal)]];
  if (vatRate > 0) rows.push([`PDV ${String(vatRate).replace(".", ",")}%`, money(totals.vat)]);
  rows.forEach(([label, value]) => {
    font("normal", 9.5, MUTED); doc.text(label, lx, y);
    font("normal", 9.5); doc.text(value, x.total, y, { align: "right" });
    y += 6;
  });
  doc.setFillColor(...INK); doc.roundedRect(lx - 5, y - 2, R - lx + 5, 13, 3, 3, "F");
  font("normal", 8.5, [205, 210, 222]); doc.text("Ukupno za uplatu", lx, y + 6.2);
  font("bold", 13, [255, 255, 255]); doc.text(money(totals.total), x.total, y + 6.6, { align: "right" });
  y += 22;

  // Uplata
  if (y > 240) { doc.addPage(); y = 24; }
  font("normal", 8, MUTED); doc.text("PODACI ZA UPLATU", L, y);
  font("normal", 9.5);
  const pay = [
    ["Tekući račun", [issuer.company_account, issuer.company_bank].filter(Boolean).join(" · ") || "—"],
    ["Poziv na broj", invoice.invoice_number ?? "—"],
    ["Svrha uplate", `Plaćanje po fakturi ${invoice.invoice_number ?? ""}`.trim()],
  ];
  pay.forEach(([label, value], i) => {
    font("normal", 9, MUTED); doc.text(label!, L, y + 6 + i * 5.2);
    font("normal", 9.5); doc.text(value!, L + 30, y + 6 + i * 5.2);
  });
  y += 6 + pay.length * 5.2 + 5;

  const notes = [issuer.invoice_note, invoice.note].filter((n): n is string => !!n && !!n.trim());
  if (notes.length) {
    font("normal", 8.5, MUTED);
    const lines = doc.splitTextToSize(notes.join("\n"), R - L) as string[];
    doc.text(lines, L, y);
    y += lines.length * 4.2 + 4;
  }

  // Potpis i podnožje
  const sy = Math.max(y + 12, 250);
  if (sy < 285) {
    doc.setDrawColor(...LINE); doc.line(R - 60, sy, R, sy);
    font("normal", 8, MUTED); doc.text(issuer.invoice_signatory ? `Fakturisao: ${issuer.invoice_signatory}` : "Fakturisao", R - 30, sy + 4.5, { align: "center" });
  }
  font("normal", 7.5, MUTED);
  doc.text("Faktura je izrađena elektronski i punovažna je bez pečata i potpisa.", L, 287);
  doc.setFillColor(...ACCENT); doc.rect(0, 0, W, 3, "F");
  return doc;
}

export function invoiceFileName(invoice: InvoiceLike, buyer: BuyerLike) {
  const safe = (buyer.billing_name || buyer.name).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return `Faktura-${invoice.invoice_number ?? "nacrt"}-${safe}.pdf`;
}

export async function downloadInvoicePdf(input: { invoice: InvoiceLike; buyer: BuyerLike; issuer: IssuerLike }) {
  const doc = await buildInvoicePdf(input);
  doc.save(invoiceFileName(input.invoice, input.buyer));
}

export async function previewInvoicePdf(input: { invoice: InvoiceLike; buyer: BuyerLike; issuer: IssuerLike }) {
  const doc = await buildInvoicePdf(input);
  const url = doc.output("bloburl");
  window.open(String(url), "_blank", "noopener");
}
