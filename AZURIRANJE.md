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
