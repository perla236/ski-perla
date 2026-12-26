# Računi u Google tablici

Kad ovo napraviš, svi se prijavljuju istim imenom i lozinkom na bilo kojem računalu i mobitelu. Treba ti Google račun i oko 5 minuta. Radi na računalu, ne na mobitelu.

Nazivi gumba su na engleskom, u zagradi je kako otprilike pišu na hrvatskom.

## 1. Tablica

1. Otvori <https://sheets.new>. Otvorit će se nova prazna tablica.
2. Nazovi je, na primjer, `Ski igra računi`. Ne moraš ništa upisivati u nju i ne moraš je ni s kim dijeliti.

## 2. Skripta

1. U tablici gore klikni **Extensions → Apps Script** (Proširenja → Apps Script).
2. Obriši sve što piše u velikom polju.
3. Otvori datoteku `google/skripta.gs` iz mape igre u Notepadu, kopiraj sve i zalijepi u to polje.
4. Klikni ikonu diskete (spremi).

## 3. Dopuštenje

1. Gore, pokraj gumba **Run** (Pokreni), izaberi funkciju **postavi** i klikni **Run**.
2. Google pita za dopuštenje: **Review permissions** → izaberi svoj račun.
3. Piše da Google nije provjerio aplikaciju. To je zato što je skripta tvoja i nova. Klikni **Advanced** (Napredno) → **Go to … (unsafe)** → **Allow** (Dopusti).
4. U tablici se pojave listovi `Igraci`, `Rekordi`, `Klubovi` i `Clanovi`. Skripta smije dirati samo tu tablicu, ništa drugo na tvom Driveu.

## 4. Link

1. Gore desno klikni **Deploy → New deployment** (Implementiraj → Nova implementacija).
2. Klikni zupčanik pokraj **Select type** i izaberi **Web app** (Web-aplikacija).
3. **Execute as** (Izvrši kao): **Me** (Ja).
4. **Who has access** (Tko ima pristup): **Anyone** (Svi). Nemoj izabrati "Anyone with Google account", s tim ne radi.
5. Klikni **Deploy** i kopiraj **Web app URL**. Počinje s `https://script.google.com/macros/s/` i završava s `/exec`.

Provjera: otvori taj link u pregledniku. Mora pisati `{"ok":true,"game":"skigame"}`.

## 5. U igru

Pošalji mi taj link, ili ga sam upiši između navodnika u datoteci `js/sheetlink.js`:

```js
export const SHEET = 'https://script.google.com/macros/s/…/exec';
```

Zatim cijelu mapu ponovno stavi na GitHub Pages.

**Nikome ne šalji lozinku svog Google računa ni ključeve.** Ne trebaju ni meni ni igri.

## Već imaš tablicu? Zamijeni samo skriptu

Klubovi (kao prije njih rekordi i duhovi) trebaju novu skriptu. Računi i rekordi ostaju kakvi jesu, a link ostaje isti.

1. Otvori svoju tablicu, pa **Extensions → Apps Script**.
2. Obriši sve iz velikog polja, zalijepi cijelu novu `google/skripta.gs` i klikni disketu.
3. Gore desno **Deploy → Manage deployments** (Upravljanje implementacijama) → olovka.
4. Pod **Version** izaberi **New version** (Nova verzija) → **Deploy**. Nemoj raditi "New deployment", jer bi dobio drugi link.

Provjera: u igri otvori Izazovi → Klub. Više ne smije pisati da skripta ne zna za klubove. Listovi `Klubovi` i `Clanovi` pojave se sami.

## Dobro je znati

- List `Rekordi` ima jedan redak po igraču i stazi. Ako netko ima sumnjiv rezultat, samo obriši cijeli taj redak.

- List `Klubovi` ima redak po klubu, a `Clanovi` redak po igraču. Klub s ružnim imenom makneš tako da obrišeš sadržaj njegovog retka u `Klubovi`; članovi tada više nisu u klubu. Ostalo u ta dva lista ne diraj.
- Računi koje već imate u pregledniku prijeđu u tablicu sami, prvi put kad se prijavite.
- U tablici vidiš imena, iskustvo i novac. Lozinke ne vidiš, samo otisak iz kojeg se ne može pročitati.
- Netko je zaboravio lozinku: ne može se vratiti. Obriši cijeli njegov redak pa može otvoriti novi račun s istim imenom, ali ispočetka. Ako se poslije prijavi na računalu gdje je igrao, uz staru lozinku, napredak s tog računala se vraća.
- Link stoji u javnoj stranici pa ga može vidjeti svatko. Preko njega se mogu samo otvarati računi (najviše 30 na sat, 500 ukupno) i otvoriti račun čiju lozinku znaš. Tablicu nitko ne može otvoriti.
- Ako mijenjaš skriptu: **Deploy → Manage deployments → olovka → New version → Deploy**. Tako link ostaje isti.
- Kad nema interneta, igra čuva napredak u pregledniku i pošalje ga kad se veza vrati.
