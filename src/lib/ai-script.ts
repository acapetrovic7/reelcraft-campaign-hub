/** Zahtev koji CRM šalje AI pisaču skripti (/api/ai/script). Sve osim klijenta je opciono. */
export type AiScriptRequest = {
  clientId: string;
  kind: string;
  hookType?: string;
  hook?: string;
  audience?: string;
  problem?: string;
  result?: string;
  offer?: string;
  notes?: string;
};

export type AiScript = {
  title: string;
  hooks: { type: string; text: string }[];
  script: string;
  cta: string;
  notes: string;
};

export type AiClient = { name: string; product: string | null; angle: string | null; segment: string | null; business_type: string; primary_kpi: string | null; kpi_target: number | null; collaboration_goal: string | null };
export type AiReference = { title: string; hook: string | null; script: string | null; reason: string | null };

const KIND: Record<string, string> = {
  vsl: "VSL reel (vertikalni video 30–60 s, govori se u kameru ili voice-over)",
  ugc: "UGC video (kupac/kreator snima telefonom, prirodno, bez reklamnog tona)",
  static: "static oglas (jedna slika: naslov, podnaslov, tekst na slici i primarni tekst oglasa)",
  carousel: "carousel (3–6 kartica, svaka sa kratkim tekstom)",
};

export const SCRIPT_SYSTEM = `Ti si senior copywriter u agenciji za Meta Ads (Facebook/Instagram) iz Srbije. Pišeš skripte za video i static oglase koje zaustavljaju skrol i prodaju.

Pravila:
- Piši na srpskom, latinicom, kako ljudi stvarno pričaju. Bez korporativnog tona i bez fraza tipa "u današnjem užurbanom svetu".
- Hook je prva rečenica (0–3 s). Konkretan, specifičan, bez klikbejta koji video ne ispuni.
- Skripta za video ide po scenama sa vremenom, npr. "[0–3 s] HOOK: …", "[3–10 s] …", i za svaku scenu napiši šta se vidi (KADAR) i šta se govori (TEKST). Dodaj tekst na ekranu gde pomaže.
- Za static oglas umesto scena napiši: tekst na slici, naslov, primarni tekst i opis vizuala.
- Koristi samo dokaze i brojke koje ti je korisnik dao. Ako dokaz fali, ostavi mesto u uglastim zagradama, npr. [broj zadovoljnih kupaca]. Ne izmišljaj recenzije, popuste ni rezultate.
- Poštuj Meta pravila: bez obećanja zdravstvenih ishoda, bez obraćanja ličnim osobinama ("Da li imaš dijabetes?"), bez lažne hitnosti.
- Ako su dati pobednički oglasi istog klijenta, uči iz njihovog ugla i tona, ali ne kopiraj ih.
- Daj 5 različitih hookova različitih tipova (problem, rezultat, kontrast, pitanje, priča, ponuda…), pa skriptu za najjači od njih (ili za hook koji je korisnik zadao).`;

const line = (label: string, v: string | number | null | undefined) => (v != null && String(v).trim() ? `${label}: ${String(v).trim()}\n` : "");

export function scriptPrompt(req: AiScriptRequest, client: AiClient, references: AiReference[]) {
  const lead = client.business_type === "leadgen" || client.business_type === "local";
  let p = "Napiši oglas za ovog klijenta.\n\n## Klijent\n";
  p += line("Ime", client.name);
  p += line("Proizvod / usluga", client.product);
  p += line("Vrsta biznisa", lead ? `${client.business_type} (cilj je lead: poruka, poziv ili forma)` : client.business_type);
  p += line("Glavni KPI", client.primary_kpi ? `${client.primary_kpi}${client.kpi_target ? ` (cilj ${client.kpi_target})` : ""}` : null);
  p += line("Cilj saradnje", client.collaboration_goal);
  p += "\n## Ova kreativa\n";
  p += line("Format", KIND[req.kind] ?? req.kind);
  p += line("Tip hooka", req.hookType);
  p += line("Zadati hook (koristi ga za skriptu)", req.hook);
  p += line("Publika", req.audience ?? client.segment);
  p += line("Problem / ugao", req.problem ?? client.angle);
  p += line("Dokaz / rezultat", req.result);
  p += line("Ponuda", req.offer);
  p += line("Dodatne napomene", req.notes);
  if (references.length) {
    p += "\n## Oglasi koji su već radili (Winner)\n";
    for (const r of references) {
      p += `- ${r.title}${r.reason ? ` (${r.reason})` : ""}${r.hook ? `\n  Hook: ${r.hook}` : ""}${r.script ? `\n  Skripta: ${r.script.slice(0, 600)}` : ""}\n`;
    }
  }
  p += "\nU polju notes ukratko napiši zašto ovaj ugao i šta da se testira kao varijacija.";
  return p;
}
