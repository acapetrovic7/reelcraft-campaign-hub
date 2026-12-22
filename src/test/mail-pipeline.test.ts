import { buildPipeline, companyFromSubject, crmUpdateFor, replyText, sameCompany, sentimentOf, threadSubject, type MailMessage } from "@/lib/mail-pipeline";

const OWN = ["apetrovic@copypastemedia.com", "hello@copypastemedia.com", "office@copypastemedia.com"];
const T = (d: string) => Date.parse(`${d}:00Z`);
let n = 0;
const msg = (folder: MailMessage["folder"], from: string, to: string, subject: string, at: string, summary = "", threadId: string | null = null): MailMessage =>
  ({ id: String(++n), threadId, folder, from, to: [to], cc: [], subject, summary, time: T(at) });
const me = "apetrovic@copypastemedia.com";
const now = T("2026-12-22T15:00");

const mails: MailMessage[] = [
  // Svet Kolica: zainteresovan, ja poslao primere, oni ćute
  msg("sent", me, "svetkolica@gmail.com", "Kratko pitanje za Svet Kolica", "2026-12-14T13:58"),
  msg("in", "svetkolica@gmail.com", me, "Re: Kratko pitanje za Svet Kolica", "2026-12-14T14:00", "Pozdrav, mozete poslati video primere da pogledamo. Nenad Poledica svet kolica doo пон, 14. дец 2026. 14:58 Aleksandar Petrovic &lt; apetrovic@copypastemedia.com &gt; је написао/ла:"),
  msg("sent", me, "svetkolica@gmail.com", "Re: Kratko pitanje za Svet Kolica", "2026-12-14T14:35", "Zdravo Nenade, Hvala na brzom odgovoru! Evo par primera"),
  // Heatron: pisao sam na info@heatron.rs, odgovor stiže sa gmail-a, odbijaju
  msg("sent", me, "info@heatron.rs", "Kratko pitanje za Heatron", "2026-12-14T14:11"),
  msg("in", "heatron.rs@gmail.com", me, "Re: Kratko pitanje za Heatron", "2026-12-14T14:17", "Hvala Aleksandre, Trenutno smo zadovoljni svojim rezultatima. Pozdrav, pon, 14. dec 2026. 15:11 Aleksandar Petrovic &lt; apetrovic@copypastemedia.com &gt; je napisao/la:"),
  msg("in", "heatron.rs@gmail.com", me, "Re: Kratko pitanje za Heatron", "2026-12-14T14:55", "Hvala pon, 14. dec 2026. 15:40 Aleksandar Petrovic &lt; apetrovic@copypastemedia.com &gt; je napisao/la:"),
  // La-Lu: imaju agenciju ali traže ponudu -> zainteresovan; odgovor sa drugog domena, preko naslova
  msg("sent", me, "office@exclllusive.com", "Kratko pitanje za La-Lu", "2026-12-18T12:28"),
  msg("in", "office@exclllusive.com", me, "RE: Kratko pitanje za La-Lu", "2026-12-19T07:58", "Pozdrav Aleksandre, Hvala što ste nam pisali. Trenutno imamo ugovor sa jednom agencijom. Ali mi pošaljite primere i ponudu. Hvala, Igor From: Aleksandar Petrovic"),
  // Envaro: bez odgovora, follow-up zaglavljen u nacrtima
  msg("sent", me, "info@envaro.rs", "Kratko pitanje za Envaro", "2026-12-18T12:30"),
  msg("draft", me, "info@envaro.rs", "Re: Kratko pitanje za Envaro", "2026-12-19T14:31"),
  // Protocool: vratio se
  msg("sent", me, "office@protocoolenergy.rs", "Kratko pitanje za Protocool Energy", "2026-12-18T12:31"),
  msg("in", "mailer-daemon@mail.zoho.eu", me, "Undelivered Mail Returned to Sender", "2026-12-18T12:31", "A message that you sent could not be delivered. This is a permanent error. office@protocoolenergy.rs, ERROR CODE :550 - No Such User Here"),
  // Noar: poslato danas
  msg("sent", me, "info@noar.rs", "Kratko pitanje za Noar", "2026-12-22T12:59"),
  // Upit sa sajta (office -> office)
  msg("in", "office@copypastemedia.com", "office@copypastemedia.com", "[COPYPASTE] Besplatna analiza - Bogdan Jevđić", "2026-12-02T20:37", "Language: sr-Latn Name: Bogdan Jevđić Email: bogdan02kg@gmail.com Phone: 0695667175 Sajt ili Instagram: bogdan02kg@gmail.com Running Meta ads: Da"),
  // šum: newsletter, test, forward
  msg("in", "bailey@cal.com", me, "Changelog", "2026-12-17T02:58", "Hello!"),
  msg("sent", me, "test-abc@srv1.mail-tester.com", "123", "2026-10-16T19:15"),
  msg("sent", me, "zoran@torgasev.com", "Fwd: [COPYPASTE] Besplatna analiza - pera peric", "2026-12-02T17:39"),
];
const clients = [{ id: "k1", name: "Svet Kolica", email: null, website: "svetkolica.rs", stage: "prospect", priority: 1 }, { id: "k2", name: "Envaro", email: "info@envaro.rs", website: null, stage: "contacted", priority: 2 }];

describe("mejl pipeline", () => {
  const p = buildPipeline(mails, OWN, clients, now);
  const get = (e: string) => p.find((c) => c.email === e)!;

  it("prepoznaje kontakte i ignoriše šum", () => {
    expect(p.map((c) => c.email).sort()).toEqual(["bogdan02kg@gmail.com", "info@envaro.rs", "info@heatron.rs", "info@noar.rs", "office@exclllusive.com", "office@protocoolenergy.rs", "svetkolica@gmail.com"]);
  });
  it("Svet Kolica: zainteresovan, čeka se njihov odgovor, povezan po imenu iz naslova", () => {
    expect(get("svetkolica@gmail.com")).toMatchObject({ status: "warm", sentiment: "interested", sentCount: 2, inCount: 1, clientId: "k1", company: "Svet Kolica" });
  });
  it("Heatron: odgovor sa druge adrese se vezuje preko naslova i znači odbijanje", () => {
    expect(get("info@heatron.rs")).toMatchObject({ status: "declined", inCount: 2 });
  });
  it("La-Lu: 'imamo agenciju, ali pošaljite ponudu' je vruć, na tebi je red", () => {
    expect(get("office@exclllusive.com")).toMatchObject({ status: "hot", sentiment: "interested" });
  });
  it("Envaro: follow-up je dospeo, a jedan je u nacrtima", () => {
    expect(get("info@envaro.rs")).toMatchObject({ status: "followup", draftsPending: 1, clientId: "k2" });
  });
  it("vraćen mejl, sveže poslat, upit sa sajta", () => {
    expect(get("office@protocoolenergy.rs").status).toBe("bounced");
    expect(get("info@noar.rs").status).toBe("waiting");
    expect(get("bogdan02kg@gmail.com")).toMatchObject({ status: "form", source: "form", displayName: "Bogdan Jevđić", formPhone: "0695667175" });
  });
  it("rangira: vrući i upiti gore, odbijeni i vraćeni dole", () => {
    const order = p.map((c) => c.status);
    expect(order.slice(0, 2).sort()).toEqual(["form", "hot"]);
    expect(order.slice(-2).sort()).toEqual(["bounced", "declined"]);
  });
});

describe("pomoćne funkcije", () => {
  it("naslov niti i firma", () => {
    expect(threadSubject("RE: Fwd: Kratko pitanje za La-Lu")).toBe("kratko pitanje za la-lu");
    expect(companyFromSubject("Re: Kratko pitanje za Floridu")).toBe("Floridu");
    expect(sameCompany("Floridu", "Florida")).toBe(true);
    expect(sameCompany("Gloriju stil", "Glorija Stil")).toBe(true);
    expect(sameCompany("Kidilo", "Kids Land")).toBe(false);
  });
  it("ton odgovora", () => {
    expect(sentimentOf(["Poštovani, Možete nam dostaviti."])).toBe("interested");
    expect(sentimentOf(["Trenutno smo isključivo organskim objavama uspeli da popunimo kapacitete."])).toBe("negative");
    expect(sentimentOf(["Hvala"])).toBe("neutral");
    expect(replyText("Hvala On Mon, 14 Dec 2026 Aleksandar wrote: stari tekst")).toBe("Hvala");
  });
  it("ažurira lead u CRM-u", () => {
    const c = buildPipeline(mails, OWN, clients, now).find((x) => x.email === "office@exclllusive.com")!;
    expect(crmUpdateFor(c, { stage: "prospect", followup_count: 0, last_contact_date: null, next_contact_date: null, contact_channel: null }, "2026-12-22"))
      .toEqual({ followup_count: 1, last_contact_date: "2026-12-18", contact_channel: "email", stage: "contacted", next_contact_date: "2026-12-22", next_step: "Odgovori na mejl" });
  });
});
