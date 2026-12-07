/** Filteri i sortiranje liste prospekata (čista logika, da može da se testira). */
export type ProspectRow = {
  id: string; name: string; created_at: string; priority: number | null; segment: string | null;
  product: string | null; angle: string | null; notes: string | null; instagram: string | null;
  email: string | null; website: string | null; facebook: string | null; ads_active: number | null; source: string | null;
};
export type ProspectSort = "newest" | "priority" | "ads" | "name";
export type ProspectFilter = { q: string; segment: string; priority: string; added: string; contact: string; sort: ProspectSort };

export const ADDED_OPTIONS = [
  { value: "", label: "Dodato: bilo kad" },
  { value: "1", label: "Dodato danas" },
  { value: "7", label: "Poslednjih 7 dana" },
  { value: "30", label: "Poslednjih 30 dana" },
];
export const CONTACT_OPTIONS = [
  { value: "", label: "Svi kontakti" },
  { value: "instagram", label: "Ima Instagram" },
  { value: "email", label: "Ima email" },
  { value: "facebook", label: "Ima Facebook" },
  { value: "none", label: "Bez kontakta" },
];
export const SORT_OPTIONS: { value: ProspectSort; label: string }[] = [
  { value: "newest", label: "Najnovije dodato" },
  { value: "priority", label: "Prioritet" },
  { value: "ads", label: "Najviše aktivnih oglasa" },
  { value: "name", label: "Ime A–Ž" },
];

/** Koliko je dana prošlo od dodavanja (0 = danas). */
export const daysSince = (iso: string, now: Date) => Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));

export function addedLabel(iso: string, now: Date) {
  const d = daysSince(iso, now);
  return d === 0 ? "dodato danas" : d === 1 ? "dodato juče" : `dodato pre ${d} dana`;
}

export function filterProspects<T extends ProspectRow>(rows: T[], f: ProspectFilter, now: Date): T[] {
  const q = f.q.trim().toLowerCase();
  const maxDays = Number(f.added) || 0;
  const hasContact = (c: T) => !!(c.instagram?.trim() || c.email?.trim() || c.facebook?.trim());
  return rows
    .filter((c) => !f.segment || c.segment === f.segment)
    .filter((c) => !f.priority || String(c.priority ?? "") === f.priority)
    .filter((c) => !maxDays || daysSince(c.created_at, now) < maxDays)
    .filter((c) => {
      switch (f.contact) {
        case "instagram": return !!c.instagram?.trim();
        case "email": return !!c.email?.trim();
        case "facebook": return !!c.facebook?.trim();
        case "none": return !hasContact(c);
        default: return true;
      }
    })
    .filter((c) => !q || [c.name, c.product, c.angle, c.notes, c.instagram, c.website, c.facebook, c.source].join(" ").toLowerCase().includes(q))
    .sort((a, b) => {
      const byName = a.name.localeCompare(b.name, "sr");
      switch (f.sort) {
        case "newest": return b.created_at.localeCompare(a.created_at) || byName;
        case "ads": return (b.ads_active ?? -1) - (a.ads_active ?? -1) || (a.priority ?? 9) - (b.priority ?? 9) || byName;
        case "name": return byName;
        default: return (a.priority ?? 9) - (b.priority ?? 9) || b.created_at.localeCompare(a.created_at) || byName;
      }
    });
}
