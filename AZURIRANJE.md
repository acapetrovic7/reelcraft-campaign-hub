# AdDesk: ažuriranje „fakture, portal i kreative“

## Šta je novo

**Fakture u PDF-u**
- „Nova faktura“ je sada generator: izabereš klijenta, dodaš stavke (brza dugmad: retainer, VSL reel, static ad, snimanje, setup), datume, PDV i napomenu. Zatim „Pregled PDF“ ili „Sačuvaj i preuzmi PDF“.
- Podaci kupca (naziv firme, adresa, PIB, MB) unose se u fakturu i pamte na klijentu.
- Dugme **Podaci firme** na stranici Fakture: naziv, adresa, PIB, MB, tekući račun, banka, mesto izdavanja, PDV i napomena („Obveznik nije u sistemu PDV-a.“). Ovo ide u zaglavlje svake fakture.
- Svaka faktura u listi ima dugme za preuzimanje PDF-a. Stare fakture bez stavki dobijaju jednu stavku iz opisa.

**Portal za klijente** (profil klijenta → „Portal za klijenta“)
- Uključiš portal i kopiraš link. Klijent ga otvara bez prijave i:
  - odobrava kreative ili traži izmene uz komentar;
  - vidi mesečne izveštaje (može da ih sačuva kao PDF);
  - vidi fakture i preuzima PDF.
- Kad klijent odobri kreativu, ona prelazi u „Spremna“. Kad traži izmene, vraća se u montažu, broj rundi raste, a u Zadacima nastaje zadatak sa njegovim komentarom. Sve se beleži i u aktivnostima klijenta.
- Link može da se zameni novim (stari prestaje da radi) ili da se portal isključi.

**Mesečni izveštaj** (profil klijenta, ispod portala)
- Brojke se računaju same: potrošnja, prihod i ROAS ili leadovi i CPL iz izveštaja kampanja, plus isporučene kreative u odnosu na paket i pobednici meseca.
- Ti dopišeš „Šta smo uradili“ i „Plan za sledeći mesec“, uključiš „Objavi u portalu“ i sačuvaš.

**Kreative**
- **Brief generator**: od podataka o klijentu (proizvod, publika, ugao) pravi brief, kostur skripte po sekundama i CTA, uz reference na tvoje pobednike. „Napravi kreativu“ je ubacuje u kolonu Scenario.
- **Hookovi**: tvoji hookovi poređani po rezultatu (Winner, ROAS, CPA) i 22 šablona po tipu hooka, za e-commerce i lead gen. Kad izabereš klijenta, šabloni se popune njegovim podacima.

## Kako da pustiš izmene

1. **Migracija baze:** `drizzle/migrations/0008_invoices_portal_reports.sql`. Samo dodaje kolone, postojeći podaci ostaju. U Lovable-u je pokreni kao SQL migraciju (ili zalepi sadržaj u Lovable i zatraži da je primeni). Bez nje nova faktura, portal i izveštaj javljaju grešku, a ostatak CRM-a radi normalno.
2. Na stranici Fakture otvori **Podaci firme** i unesi podatke za fakturu.
3. Na profilu klijenta unesi podatke za fakturu (ili ih upiši pri prvoj fakturi), uključi portal i pošalji link klijentu.

## Šta još nije urađeno
- Automatski uvoz rezultata iz Meta Ads API-ja (traži Meta token i app).
- Rad u timu (workspace + uloge).
- Slanje fakture mejlom direktno iz CRM-a (za sada: preuzmi PDF ili pošalji link na portal).

---

# AdDesk: ažuriranje „retencija i automatizacija“

## Šta je novo

**Ispravke**
- Kad označiš fakturu kao plaćenu, datum naplate se sada sam upiše (do sada je trigger javljao grešku „Unesite datum naplate“).
- VSL kvota na kartici klijenta i na profilu klijenta sada se računa isto: iz paketa, po datumu završetka kreative.

**Klijenti i paketi**
- Polje **Paket** (Osnovni / +3 VSL / +5 VSL / Custom). Kad izabereš standardni paket, cena i VSL kvota se popune sami.
- Ugovor: početak saradnje, kraj ugovora, otkazni rok, zadovoljstvo (1–10), razlog odlaska.
- Kad lead postane aktivan klijent, sam se upiše datum početka saradnje i nastane **11 onboarding zadataka** sa rokovima. Kad završiš zadatak, štiklira se i odgovarajuća stavka na profilu klijenta (važi i obrnuto).
- **Istorija faza** na profilu klijenta: svaki prelaz se beleži, a pri odlasku klijenta upisuje se datum churna.

**Pregled**
- „Stanje klijenata“ sada prati i **KPI za poslednjih 30 dana naspram cilja** (CPA/CPL je bolji kad je manji, ROAS kad je veći), kašnjenje isporuke pred kraj meseca, ugovore koji ističu i klijente koji ne odobravaju kreative duže od 2 dana. Dodata je kolona **Marža**.
- Novi blok **„Retencija i vrednost klijenata“**: MRR, churn za 90 dana, prosečno trajanje saradnje, LTV, kontrolne tačke na 30/60/90 dana, ugovori koji ističu, razlozi odlaska.
- **Podešavanja profitabilnosti**: interna cena sata, ciljna marža i rok plaćanja retainera.

**Kreative**
- Status **Odobrenje klijenta**: kad pomeriš karticu na „Na odobrenju“, odobrenje se automatski vodi kao „Poslato“. Na kartici su dugmad **Odobreno** (kreativa ide u „Spremna“) i **Izmene** (kreativa se vraća u montažu, a broj rundi izmena raste).
- Dugme **„Isplaniraj ovaj mesec“** pravi kartice „Ideja“ za svakog aktivnog klijenta prema kvoti paketa, sa rokovima ravnomerno raspoređenim kroz mesec. Ne pravi duplikate.
- **Tip hooka** i test metrike (potrošnja, CPA, ROAS, hook rate, hold rate, CTR). Pobednici se filtriraju po tipu hooka, a CRM predlaže **kandidate za Winner** čije su metrike bar 20% bolje od cilja klijenta.

**Fakture**: broj fakture (GGGG-NNN, automatski), valuta (EUR/RSD/USD), status „Otkazana“.

**Rutine**: nova frekvencija „Dnevno (radnim danima)“.

## Kako da pustiš izmene

1. Prebaci ove fajlove u repozitorijum povezan sa Lovable-om (ili zalepi izmene u Lovable).
   Migracija je `drizzle/migrations/0004_retention_automation.sql`. Samo dodaje kolone, tabele i funkcije, a postojeći podaci ostaju; popunjava paket, brojeve faktura i datum početka za postojeće klijente.
2. Posle migracije Lovable obično sam regeneriše `src/integrations/supabase/types.ts`. Ručno ažurirani tipovi su već u ovom commitu.
3. **Cron (automatika):** u Lovable Cloud zakaži dnevni poziv
   `POST /api/cron/daily` sa zaglavljem `Authorization: Bearer <LOVABLE_CRON_SECRET>`, npr. svakog dana u 06:00.
   - svaki dan: zadaci iz rutina;
   - od 1. do 3. u mesecu: retainer fakture i mesečni plan kreativa.
   Dok cron nije uključen, ista dugmad postoje u aplikaciji (Fakture, Zadaci, Kreative).

## Šta još nije urađeno (sledeći koraci)
- Automatski uvoz rezultata iz Meta Ads API-ja (traži Meta token i app). Do tada se test metrike unose ručno.
- Javni link za klijenta: odobravanje kreativa i izveštaj bez logovanja.
- Rad u timu (workspace + uloge). Za sada svaki korisnik vidi samo svoje podatke.

## Prospekti iz linka i filteri

**Prospekti → polje „Nalepi link…“**: nalepiš link Facebook stranice, Instagram naloga, sajta ili Ad Library stranice i klikneš **Napravi prospekt**. CRM pročita stranicu i otvori formu sa popunjenim imenom, linkovima, opisom („Šta reklamiraju“), brojem pratilaca u beleškama, a sa sajta i Instagram, Facebook, email i telefon iz futera. Proveriš, dopuniš i sačuvaš. Ako firma već postoji (isto ime, IG nalog, FB link ili domen), CRM to javi i ponudi da je otvoriš.

Facebook i Instagram često traže prijavu pa ne daju podatke. Tada se ime uzme iz linka (npr. `facebook.com/BrziFit` → „Brzi Fit“), a ostalo dopuniš ručno.

**Filteri**: pretraga (i po linkovima i izvoru), segment, prioritet, kada je dodat (danas / 7 / 30 dana), kontakt (ima Instagram / email / Facebook / bez kontakta) i sortiranje (najnovije, prioritet, najviše aktivnih oglasa, ime). Novi prospekti (do 3 dana) imaju oznaku „Novo“.

Nova polja na prospektu: **Facebook stranica**, **Telefon**, **Aktivnih oglasa (Ad Library)** i **Izvor**. Broj aktivnih oglasa upisuješ ručno iz Ad Library; po njemu možeš da sortiraš ko najviše ulaže u oglase. Migracija: `drizzle/migrations/0010_prospect_links.sql` (samo dodaje kolone `facebook` i `ads_active`).

## Mejl pipeline (Zoho Mail)

Novi ekran **Mejl pipeline**. CRM svako jutro, u okviru dnevnog crona, čita tvoj Zoho Mail za poslednjih 120 dana. Za svaku firmu kojoj si pisao određuje status i skor od 0 do 100:
- odgovorio, na tebi je red
- upit sa sajta
- zainteresovan, čeka se njihov odgovor
- vreme za follow-up
- čeka se odgovor
- ne odgovara
- odbio
- mejl se vratio

Pokazuje i follow-up mejlove koji stoje u Nacrtima, a nisu poslati. Odgovor se prepoznaje i kad stigne sa druge adrese (preko naslova ili domena).

Za firme koje su već u CRM-u (prospekt ili lead):
- upisuje broj javljanja, datum poslednjeg kontakta i kanal „email“
- prospekt prebacuje u fazu „Kontaktiran“
- postavlja datum sledećeg follow-up-a
- svaki nov odgovor beleži kao aktivnost i pravi zadatak „Odgovori na mejl: …“

Firme koje nisu u CRM-u dodaješ dugmetom **Dodaj u CRM** ili **Dodaj sve**. U fazu „Izgubljen“ ništa ne prebacuje sam, to radiš ti.

Podešavanje (jednom):
1. api-console.zoho.eu → Add Client → Self Client → Create.
2. Client ID i Client Secret dodaj u Lovable → Settings → Secrets kao `ZOHO_CLIENT_ID` i `ZOHO_CLIENT_SECRET`.
3. Primeni migraciju `drizzle/migrations/0012_zoho_mail_pipeline.sql`.
4. Generate Code sa scope-om `ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.READ` (10 minuta), pa kod nalepi na stranici Mejl pipeline → Poveži.

CRM samo čita mejlove: ništa ne šalje i ništa ne briše u Zoho-u.
