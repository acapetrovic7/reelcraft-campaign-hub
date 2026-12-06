/* ───────────── Biblioteka hookova i brief generator ─────────────
 * Šabloni koriste oznake {proizvod}, {publika}, {problem}, {rezultat}, {ponuda}.
 * Oznake se popunjavaju iz kartice klijenta; ono što nedostaje ostaje u [uglastim zagradama]
 * da bi se odmah videlo šta treba dopuniti.
 */

export type HookTemplate = { type: string; text: string; fit: "ecommerce" | "leadgen" | "all" };

export const HOOK_TEMPLATES: HookTemplate[] = [
  { type: "problem", fit: "all", text: "Ako ti {problem}, ovo je za tebe." },
  { type: "problem", fit: "ecommerce", text: "Probala sam sve i ništa nije pomoglo. Onda sam probala {proizvod}." },
  { type: "problem", fit: "leadgen", text: "{publika}, prestanite da bacate novac na {problem}." },
  { type: "problem", fit: "all", text: "3 greške zbog kojih {problem}, i kako da ih izbegneš." },
  { type: "testimonial", fit: "all", text: "„Nisam verovao/la da će raditi, a onda {rezultat}.“" },
  { type: "testimonial", fit: "ecommerce", text: "Moja iskrena recenzija za {proizvod} posle 30 dana korišćenja." },
  { type: "testimonial", fit: "leadgen", text: "Kako je naš klijent za 60 dana došao do {rezultat}." },
  { type: "stat", fit: "all", text: "9 od 10 ljudi pravi ovu grešku kad bira {proizvod}." },
  { type: "stat", fit: "ecommerce", text: "Preko [broj] kupaca u Srbiji je već probalo {proizvod}. Evo zašto." },
  { type: "stat", fit: "leadgen", text: "{rezultat} za [broj] dana. Bez [čega se publika plaši]." },
  { type: "demo", fit: "ecommerce", text: "Gledaj šta se desi kad {proizvod} [radnja koja pokazuje efekat]…" },
  { type: "demo", fit: "all", text: "Ovo je {proizvod} i za 20 sekundi ću ti pokazati kako radi." },
  { type: "offer", fit: "ecommerce", text: "Samo do nedelje: {ponuda}." },
  { type: "offer", fit: "leadgen", text: "Besplatna konsultacija za {publika}: {ponuda}." },
  { type: "offer", fit: "all", text: "Ne kupuj {proizvod} dok ne vidiš ovu ponudu." },
  { type: "story", fit: "all", text: "Pre [broj] godina sam [početna situacija]. Danas {rezultat}." },
  { type: "story", fit: "ecommerce", text: "Napravili smo {proizvod} jer nismo mogli da nađemo ništa što stvarno [radi šta]." },
  { type: "contrarian", fit: "all", text: "Svi ti govore [uobičajen savet]. Pogrešno." },
  { type: "contrarian", fit: "leadgen", text: "Nepopularno mišljenje: {publika} ne treba [uobičajen savet]." },
  { type: "comparison", fit: "all", text: "Pre i posle {proizvod}: razlika je [koliko] za [koliko dana]." },
  { type: "comparison", fit: "ecommerce", text: "{proizvod} za [cena] protiv [skupa alternativa]: koji je bolji?" },
  { type: "comparison", fit: "leadgen", text: "Kako izgleda {rezultat} sa nama, a kako bez nas." },
];

export type BriefClient = { name: string; product: string | null; angle: string | null; segment: string | null; business_type: string; primary_kpi: string | null; kpi_target: number | null; collaboration_goal: string | null };
export type BriefInput = { client: BriefClient; kind: string; hookType: string; hook: string; offer: string; audience: string; problem: string; result: string; references: { title: string; hook: string | null; reason: string | null }[] };

const fitFor = (businessType: string): HookTemplate["fit"] => (businessType === "ecommerce" ? "ecommerce" : businessType === "leadgen" || businessType === "local" ? "leadgen" : "all");

export function hookTemplatesFor(businessType: string, hookType = "") {
  const fit = fitFor(businessType);
  return HOOK_TEMPLATES.filter((h) => (!hookType || h.type === hookType) && (h.fit === "all" || fit === "all" || h.fit === fit));
}

export function fillHook(text: string, v: { product?: string | null | undefined; audience?: string | null | undefined; problem?: string | null | undefined; result?: string | null | undefined; offer?: string | null | undefined }) {
  const put = (value: string | null | undefined, fallback: string) => (value && value.trim() ? value.trim() : `[${fallback}]`);
  return text
    .replaceAll("{proizvod}", put(v.product, "proizvod"))
    .replaceAll("{publika}", put(v.audience, "publika"))
    .replaceAll("{problem}", put(v.problem, "problem kupca"))
    .replaceAll("{rezultat}", put(v.result, "rezultat"))
    .replaceAll("{ponuda}", put(v.offer, "ponuda"));
}

const KIND_LABEL: Record<string, string> = { vsl: "VSL reel (30–50 s, 9:16)", ugc: "UGC video (20–40 s, 9:16)", static: "Static oglas (1:1 i 4:5)", carousel: "Carousel (3–6 kartica)" };

/** Brief, kostur skripte i CTA za novu kreativu. Čist tekst, spreman za dopunu. */
export function buildBrief(i: BriefInput) {
  const leadGen = fitFor(i.client.business_type) === "leadgen";
  const product = i.client.product?.trim() || "[proizvod / usluga]";
  const goal = leadGen ? "leadove (popunjena forma / poruka)" : "kupovine na sajtu";
  const kpi = i.client.primary_kpi ? `${i.client.primary_kpi}${i.client.kpi_target ? ` ≤ ${i.client.kpi_target}` : ""}` : leadGen ? "CPL" : "ROAS / CPA";
  const cta = leadGen
    ? `Klikni na dugme ispod i ostavi kontakt, javljamo ti se u roku od 24 h.${i.offer ? ` ${i.offer}.` : ""}`
    : `Klikni na link i poruči ${product}${i.offer ? `: ${i.offer}` : ""}.`;

  const isVideo = i.kind !== "static" && i.kind !== "carousel";
  const script = isVideo
    ? [
        `[0–3 s] HOOK: ${i.hook || "[hook]"}`,
        `Vizual: prvi kadar mora da pokaže ${i.problem ? `problem (${i.problem})` : "problem"} ili rezultat, tekst na ekranu = hook.`,
        "",
        `[3–10 s] PROBLEM: ${i.problem || "[šta muči publiku, njihovim rečima]"}`,
        "",
        `[10–25 s] REŠENJE: kako ${product} to rešava. ${i.client.angle ? `Ugao: ${i.client.angle}.` : ""}`.trim(),
        "",
        `[25–40 s] DOKAZ: ${i.result || "[rezultat, svedočanstvo, brojka ili demo]"}`,
        "",
        `[40–50 s] PONUDA + CTA: ${i.offer || "[ponuda]"}`,
      ].join("\n")
    : i.kind === "carousel"
      ? [`Kartica 1: ${i.hook || "[hook]"}`, `Kartica 2: ${i.problem || "[problem]"}`, `Kartica 3: kako ${product} rešava problem`, `Kartica 4: ${i.result || "[dokaz / rezultat]"}`, `Kartica 5: ${i.offer || "[ponuda]"} + CTA`].join("\n")
      : [`Naslov na slici: ${i.hook || "[hook]"}`, `Podnaslov: ${i.result || i.problem || "[korist ili dokaz]"}`, `Vizual: ${product} u upotrebi, jasan kontrast, bez sitnog teksta`, `Dugme / tekst oglasa: ${i.offer || "[ponuda]"}`].join("\n");

  const brief = [
    `Klijent: ${i.client.name}`,
    `Format: ${KIND_LABEL[i.kind] ?? i.kind}`,
    `Cilj: ${goal} · KPI: ${kpi}`,
    `Publika: ${i.audience || i.client.segment || "[ko gleda oglas]"}`,
    `Proizvod / usluga: ${product}`,
    i.client.angle ? `Ugao: ${i.client.angle}` : "",
    i.offer ? `Ponuda: ${i.offer}` : "",
    `Hook: ${i.hook || "[hook]"}`,
    i.references.length ? `Reference (naši pobednici):\n${i.references.map((r) => `• ${r.title}${r.hook ? `: „${r.hook}“` : ""}${r.reason ? ` (${r.reason})` : ""}`).join("\n")}` : "",
    isVideo ? "Tehnički: 9:16, titlovi uvek uključeni, prvi kadar bez logoa, zvuk radi i bez glasa." : "Tehnički: 1:1 i 4:5, malo teksta, proizvod u prvom planu.",
  ].filter(Boolean).join("\n");

  return { brief, script, cta };
}
