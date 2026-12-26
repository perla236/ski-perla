# Ski Game: stvarniji snijeg, interijeri, engleski i veza preko mobilne mreže

*In English: click "English" in the main menu.*

Pokretanje: dvoklik na `start.bat`. Ne treba ništa instalirati.

| Tipka | Na snijegu | U zraku |
|---|---|---|
| A / D | zavoj | rotacija (180, 360, 540…) |
| W | zalet, zatim spust u čučnju | frontflip |
| S | kočenje | backflip |
| Space | drži pa pusti za skok | |
| Miš | pogled (klikni na sliku, Esc je pauza) | |

**Pješice:** F skida i stavlja opremu (u mjestu), WASD hodanje u smjeru pogleda, Shift trčanje, Space skok.
**Žičare i gondole:** dođi do donje stanice i pritisni E. Gore silaziš sam.
**Lik:** u izborniku klikni "Lik". Na vrhu prve stranice biraš muški ili ženski lik (drugo tijelo i lice, bez brade); frizure poput bob, valovite, dva repa i pletenice mogu nositi oba. Izgled i nadimak se spremaju u pregledniku.
**Kontrole:** H ih pokaže i sakrije. **Pauza:** Esc. **Igrači i ljestvica:** Tab.

1 / 2 skije ili snowboard, B povratak na stazu, Enter vrh, P postavke vožnje, M zvuk. Z ispaljuje raketu sa sajma.
Nakon pada Space ubrzava ustajanje.

## Na mobitelu
Mobitel treba otvoriti igru preko https linka, npr. s GitHub Pagesa. `start.bat` radi samo na računalu na kojem je pokrenut.
- Igra se polegnuto. Lijevi palac je joystick bilo gdje na lijevoj strani, desni ima gumbe, a povlačenje po praznom dijelu okreće pogled.
- Joystick gore je zalet i spust, dolje kočenje. U zraku su to frontflip i backflip.
- Gumbi se mijenjaju: Manual u vožnji, Trči pješice, tri graba u zraku. Palac između prva dva drži dvostruki grab.
- Natpis za žičaru, utrku ili dućan dodirni kad se pojavi. Ostalo je u pauzi.
- Izbornik, Instaliraj: igra dobiva ikonu i radi i bez interneta (soba "Sam"). Uz internet uvijek povuče najnoviju verziju.
- iPhone drži napredak instalirane igre odvojeno od Safarija. Prijavi se istim imenom i lozinkom i sve je opet tu.
- Postavke, Slika: "Najbrža" za slabije mobitele.

## Multiplayer
Svaki igrač treba cijelu ovu mapu na svom računalu i pokreće `start.bat`. U izborniku odaberi Skije ili Snowboard, zatim Igraj. Soba može biti:
- **Javna planina** (zadano): svi koji uđu su zajedno, bez PIN-a.
- **Samo ekipa:** klikni "Soba", odaberi "Samo ekipa (PIN)" i upišite isti PIN.
- **Sam:** bez drugih igrača i bez spajanja.

T otvara chat, J te prebaci do drugog igrača, a Esc pa "Glavni izbornik" vodi natrag (promjena sobe). Pauza zaustavlja planinu samo kad igraš sam. U sobi mogu biti do 24 igrača.

Nema servera ni domaćina. Javni releji (Nostr i BitTorrent trackeri) služe samo da se igrači nađu, a igra zatim ide izravno između računala. Igrači u sobi zato vide IP adrese jedni drugima, pa igru dijelite s ljudima kojima vjerujete.
NPC-ovi su na svakom računalu svoji.

**Kad mreža ne dopušta izravnu vezu** (npr. mobitel na 4G i laptop na Wi-Fiju), igra se nakon par sekundi sama spoji preko javnog posrednika (MQTT, `js/relay.js`). Kašnjenje je tada malo veće. Čim izravna veza uspije, prelazi na nju.
- Podaci preko posrednika su šifrirani, ali idu kroz tuđe računalo. U PIN sobi ključ ovisi o PIN-u. Na javnoj planini ključ je u kodu igre, pa ga može izračunati svatko.
- Posrednici su besplatni i bez jamstva da uvijek rade. Tko ima svoj TURN server, može ga upisati u `TURN` na vrhu te datoteke.

## Jezik
Hrvatski ili engleski: gumbi na prijavi, u glavnom izborniku i u Postavkama. Promjena ponovno učita igru. Imena mjesta i marki ostaju ista. Prijevod je u `js/english.js`, jedan redak po tekstu.

## Snijeg
- **Uređena staza** vozi točno kao i prije.
- **Puder** (izvan staze) koči, zavoji su mekši i širi, a doskoci mekši. Ne drži W predugo u dubokom snijegu: kad piše NAGNI SE NATRAG, pusti W ili pritisni S, inače zakopaš vrhove. Držan zavoj na kraju malo odgurne.
- **Grbe** su na rubu 14 crvenih i crnih staza, **led** na crnim stazama (plavkasta mjesta) i jezeru, a **korica** na vjetrovitim mjestima izvan staza.
- Svaka skija ostavlja svoju brazdu. Dublja je kad više nagneš i voziš brže, a snijeg se nakupi s vanjske strane zavoja. Doskok ostavlja krater. Tragove ostavljaju i drugi.
- Vjetar nosi snijeg i zatrpava tragove, u mećavi puno brže. Vožnja kroz nakupinu je sruši.
- P otvara klizače: dubina pudera i tragova, sprej, zatrpavanje.

## Interijeri
- E pred vratima birtije, pizzerije, pekare, ambulante ili dućana. Unutra hodaš bez opreme, a prijatelji u istoj birtiji vide se unutra.
- E kod šanka naručuje, kod kamina vraća staminu, kod jukeboxa mijenja glazbu. U dućanu E na blagajni otvara ponudu, a kod ogledala tvoju opremu. E na vratima vodi van.

## Trikovi i utrke
- Grab u zraku: Q, E, C ili Q+E. Pusti prije doskoka, inače se ne broji.
- Rail i box: A / D drže ravnotežu, Space te skida s njih. Manual: drži Shift na snijegu, W / S drže ravnotežu.
- Trikovi se spajaju u combo i množe. Combo se upiše kad oko sekunde samo voziš, a pad ga briše. Isti trik ponovljen u combu vrijedi upola manje.
- Utrke kreću s rozih krugova (E). Ostali u sobi dobiju poziv i ulaze s G, X odustaje. Promašena vrata nose 2 s.
- Tab otvara ljestvicu: tvoji rezultati i rezultati igrača koje si sreo, spremljeni u ovom pregledniku.

## Rekordi ekipe i duhovi
- Izazovi, Rekordi: najbolji cijele ekipe na svakoj utrci i u combu. Za to treba Google tablica s novom skriptom (`google/UPUTE.md`) i prijava na račun. Gosti samo gledaju.
- U običnim utrkama vozi i prozirni duh. U Postavkama biraš čiji: najboljeg, prvog ispred tebe, svoj ili nijedan. Na vratima piše koliko si ispred (zeleno) ili iza (crveno). Masovne utrke nemaju duha.
- Kad ti netko skine rekord, igra ti javi tko i za koliko. Rezultati bez interneta šalju se kad se veza vrati.

## Replay i foto
- U (na mobitelu Pauza, Replay i foto) otvara zadnjih 20 sekundi: filmski kutovi, usporeno u skoku i padu.
- Kamera: Film, Oko tebe (povuci, kotačić ili dva prsta) i Slobodna (WASD, Q / E dolje i gore). Zum i doba dana su klizači.
- Slikaj sprema sliku, a Snimi video snima od tog trenutka do kraja. Na mobitelu se otvori dijeljenje. Ne radi tijekom utrke ni u kućama.

## Posebne utrke
Uz obične utrke niz stazu ima i drugih vrsta. Krug na startu i zastavica na karti imaju svoju boju.
- **Motorne sanjke (ljubičasto):** uspon od dna do vrha ili krug gore jednom, dolje drugom stranom. Sanjke dobiješ na startu, besplatno, samo za utrku.
- **Helikopter (zlatno):** krug oko planine kroz prstenove, nisko pa visoko. Uz broj prstena piše koliko je iznad ili ispod tebe. Na kraju si opet na startu.
- **Freeride (zeleno):** linija kroz netaknut snijeg i šumu, daleko od staza. Do starta najbrže heli taxijem.
- **Skakaonice (plavo):** vrata iza svakog skoka broje se samo ako si u zraku.
- Medalje, rekordi i ulazak ekipe tipkom G rade kao u običnim utrkama. Sanjke i helikopter nemaju duha.

## Masovne utrke
- Šest zlatnih krugova, po jedan na svakoj planini. E pokreće utrku. Ako ima drugih igrača, čeka se 20 s, a oni ulaze s G.
- Uvijek je 20 vozača: do 8 igrača, ostalo botovi. Staza je duga oko 3,5 km i traje oko 3 minute.
- Vrata mijenjaju opremu u vožnji: skije, snowboard, trčanje, motorne sanjke. Sanjke u utrci su besplatne.
- Guranje je dopušteno. Tko se nekome zaleti u leđa ga ruši, a vrlo jak sudar ruši oboje.
- Strelice s natpisom PREČAC pokazuju kraći put. Promašena vrata vraćaju te ispred njih, B te vraća na trasu.
- Botovi imaju imena samo na ljestvici. Nagrada ovisi o mjestu, od 500 € do 60 €.

## Slučajni događaji
- Svake 4 minute novi događaj, svima u sobi isti. Najavi se 45 s ranije, G te vodi na start, a X odustaje. Zeleni znak je na karti i radaru.
- Masovna utrka, Trik jam (najbolji combo u zoni), Radar (najbrži prolaz), Paket (tko prvi dođe), Zlatni skijaš (dostigni ga i dodirni) i Lavina (pobjegni joj do cilja).
- Nagrada ovisi o rezultatu i o tome koliko si pravih igrača pobijedio. Gase se u Postavkama.

## Izazovi, sponzori i sezona
Tipka L ili "Izazovi" u izborniku i pauzi. Svi igrači imaju iste izazove, prema datumu na svom računalu.
- **Izazovi:** tri dnevna i tri tjedna (tjedan kreće u ponedjeljak). Sva tri dnevna donose bonus.
- **Sponzori:** svaki tjedan četiri ponude. Najviše dva ugovora odjednom, tri od razine 10. Ugovor traje 7 dana, ima dnevni zadatak i tri cilja, a na kraju daje opremu koje nema u dućanu. Dok nosiš opremu svog sponzora, trikovi i utrke donose 10 % više novca.
- **Sezona:** svaki mjesec 20 stupnjeva s novcem i opremom. Oprema ostaje i kad sezona završi.

## Tricks Battle i Showdown
Pokreću se na kartici "Dvoboji". Ekipa u sobi ima 20 s da uđe tipkom G ili dodirom, a prazna mjesta popune botovi.
- **Tricks Battle:** tri runde trikova, zbraja se najbolji combo svake runde. Runda može tražiti grab, rotaciju ili flip za duple bodove.
- **Showdown:** osam vozača i tri runde (radar, trikovi, sprint). Nakon prve ostaje pet, nakon druge tri.
- Pobjeda te diže u jaču ligu, od Bronce do Legende. X je odustajanje, na mobitelu iz pauze.

## Zabava s ekipom
- **Grude:** drži lijevi gumb miša ili Q pa pusti. Duže držanje je jači hitac, a zlatna točka znači da je netko na nišanu. Pogodak te gurne i zaprlja ekran, a u punoj brzini te ponekad i sruši. Tko stoji sa strane, vrati ti grudu. Nema ih u utrkama i dvobojima, a u postavkama se mogu isključiti.
- **Geste:** C ili desni gumb miša otvara krug: mahni, dođi ovamo, smijeh, slavlje, ples i naklon. Bira se mišem, brojkom ili dodirom. Ljudi u blizini odgovore.
- **Nazdravljanje:** u birtiji, pizzeriji ili pekari naruči piće pa Q. Ako i frend do tebe digne čašu, kucnete se i oboje 3 minute zarađujete više od trikova (5 % po frendu, najviše 15 %). Sam nazdravljaš s gostima za malo stamine.
- **Lovice:** pokreću se iz kruga s gestama ili na kartici "Dvoboji". Traju 2,5 min, igra ih do 8 igrača, a do pet mjesta popune botovi. Tko je ulovljen, lovi dalje, a pobjeđuje tko je najkraće lovio. Polje između dvije svjetleće crte klizi niz stazu; izvan njega vrijeme teče kao da loviš.

## Vlastita koliba

Na svakoj planini stoji jedna koliba (zelena kućica na karti i radaru). Dok nije ničija, na njoj piše NA PRODAJU.

- **Kupnja:** 3000 €, na planini koju izabereš. Seljenje na drugu planinu stoji 800 €, a sve što imaš ide s tobom.
- **Veličine:** velika koliba (6000 €) dobije kat, terasu s vrućom kadom i kućni šank. Planinska kuća (12 000 €) dobije kutak za igru, saunu i garažu sa sanjkama koje voziš bez najma.
- **Uređenje:** E za stolom kraj vrata. Biraš pročelje, lampice, zidove, pod, zavjese, namještaj i glazbu. Kupljeno ostaje tvoje i kad ga zamijeniš.
- **Trofeji:** 12 pehara u bronci, srebru i zlatu i medalje sa staza, sve iz stvarnih rezultata. Uz krevet vise tvoje skije i daska.
- **Krevet** puni zdravlje i staminu, **sauna** staminu i trijezni.
- **Start:** igra počinje ispred kolibe (isključuje se pod Veličina), a u pauzi je gumb "U kolibu".
- **Ekipa:** na istoj planini kolibu može imati više igrača. Na vratima biraš čiju posjećuješ. Unutra radi i nazdravljanje. Koliba se vidi dok je vlasnik u sobi.

## Vlastita birtija

Na svakoj planini stoji jedna zapuštena birtija (žuta krigla na karti i radaru). Na vratima (E) je kupiš za 5000 € ili preseliš svoju za 1200 €.

- **Pospremanje:** kad je kupiš, unutra je mrak i nered. Obiđeš šest mjesta (daske, paučina, staklo, sanduci, pipa, kamin) i na svakom stisneš E. Zatim je veliko otvorenje, a Štef ostaje raditi za šankom.
- **Blagajna:** lijevo od šanka. Tu vidiš ocjenu, uzimaš novac, slažeš jelovnik i cijene, biraš konobara (Štef, Marija, Luka) i uređuješ: stolovi, šank, igre, pozornica, disko kugla, zidovi i drugo.
- **Veličine:** Gostionica (9000 €) dobije kat, terasu i mjesto za pozornicu, a Planinski dom (18 000 €) najveću salu.
- **Zarada:** gosti dolaze ovisno o ocjeni, dobu dana i vremenu. Dok je konobar tu, birtija zarađuje i kad skijaš, ali samo dok igraš. Novac čeka u blagajni, koja ima granicu.
- **Posao za šankom:** E za šankom, pa "Stani za šank". Smjena traje 75 sekundi. Tipke 1 do 8 ili dodir: piće držiš i pustiš kad dođe do crte, hrana se grije sama. Brzi i točni dobiju napojnicu, a birtija bolji glas.
- **Tulum:** navečer od 18 do 5 sati, jednom po večeri. Svi u sobi dobiju poziv i s G dolaze ravno unutra. Traje tri minute, gosti plešu, a svaki prijatelj donosi zaradu i bolji glas.
- **Glazba:** džuboks bira stanicu koja svira svima u tvojoj birtiji.
- **Ekipa:** drugi mogu ući i naručiti s tvog jelovnika, a novac ide tebi. Tebi kuća časti. Birtija se vidi dok je vlasnik u sobi. U pauzi je gumb "U birtiju".

## Pas bernardinac

U svojoj kolibi (E za stolom, kartica Pas) možeš udomiti bernardinca za 800 €. Daš mu ime, izabereš dlaku i kupiš bačvicu, zvono, šal, prsluk ili božićnu kapu.

- **Prati te**: trči uz tebe, sjedne kad staneš, legne kad dugo stojiš. Na žičari i gondoli sjedi kraj tebe. Kad si prebrz, kad letiš ili se utrkuješ, malo zaostane pa te sam nađe.
- **Traži**: tipka Y (na mobitelu Geste pa Pas, traži!). Vodi te do najbližeg zvona ili špilje koju još nemaš, čeka te ako zaostaneš i laje na mjestu. Ista tipka ga zove natrag. I sam javi kad je nešto blizu.
- **Mazi ga**: E kad stojiš uz njega, stamina +20. Ako nosi bačvicu, a ozlijeđen si, u njoj je čaj za zdravlje.
- **Ski pomoć**: otrči do unesrećenog i grije ga, pa mu se stanje upola sporije kvari. Neki pozivi su "zatrpan snijegom": zna se samo otprilike gdje, a pas ga nađe i iskopa. Bez psa ga nađeš lavinskim uređajem. S njim je plaća 15 % veća.
- **Doma**: košara kraj kamina i kućica s njegovim imenom pred kolibom. Ako isključiš "Pas ide sa mnom", čuva kolibu.
- **Ekipa** vidi tvog psa, što nosi i kako traži.

## Tajne na karti

Na svakoj od šest planina čeka osam tajni, a uz njih i yeti: ukupno 49. Popis i naputke imaš u Izazovima, kartica Tajne.

- **Zlatna zvona** (šest po planini): zvone sve glasnije što si bliže. Jedno visi u zraku iznad legendarnog skoka.
- **Špilje** (jedna po planini, izvan staza): ledena dvorana, švercerska špilja, kristalna špilja, stari rudnik, mamutova špilja i yetijev brlog. Uđe se tipkom E, a škrinja daje novac i kartu zvona te planine.
- **Legendarni skokovi** (jedan po planini): dugačak zalet i velika prepreka ispod. Računa se kad doskočiš dovoljno daleko.
- **Yeti**: svakih deset minuta šeta drugom šumom, za sve igrače istom. Do njega vode golemi otisci. Od skijaša bježi, a onome tko priđe pješice postane prijatelj. Grudu vraća, i to veliku.
- **Nagrade**: oprema koje nema u trgovini.

Tajne se spremaju uz profil. Ekipa u chatu vidi što je tko našao.

## Zimska noć

- **Božićni sajam** u svakoj od šest dolina: šest štandova, veliki bor, vatra i Djed Mraz. Na štandovima (E) kupiš hranu i piće, rakete i kuglicu koju objesiš na bor. Djed Mraz jednom dnevno daje 100 € i 3 rakete, a prvi put i svoju kapu.
- **Vatromet** svaku ponoć u igri (svakih 24 minute) iznad svakog sela, svima isti u istom trenutku. U pravu ponoć na Novu godinu traje dulje i ima odbrojavanje.
- **Vlastite rakete**: tipka Z ili gumb Raketa. Vide ih svi u sobi.
- **Spust s bakljama**: jednom u noći, malo prije ponoći, svaki put na drugoj planini. G vodi na start. Kolona od 14 skijaša vozi do sajma, a plaća se prema tome koliki si dio spusta ostao u koloni.
- **Badnjaci**: vatra na svakom sajmu i na startu svakog spusta. Skini skije i stani uz nju: vraća staminu i zdravlje, s društvom daje i XP. E dodaje badnjak pa vatra bukne svima.

## Skrivača

Izazovi, kartica s dvobojima, pa Skrivača. Ekipa u sobi dobije poziv i ulazi s G, a botovi popune do šestero (najviše 8 igrača). Igra se pješice, u selu ili šumi na planini na kojoj si, unutar zastavica.

- **Skrivanje:** tragač žmiri 25 sekundi. E te pretvori u snjegovića, jelkicu, bačvu, sanduk ili stog sijena, a svaki novi E je druga maska. Ispred vrata kuće E te sakrije unutra. Čim kreneš, maska pada.
- **Traženje:** traje dvije minute. E pregledava stvari i kuće. Među ukrasima se netko skriva, a prava maska se svakih nekoliko sekundi malo zatrese. Krivi pogodak ruši ukras i troši vrijeme. Tko stoji na otvorenom, dovoljno je doći do njega.
- **Pas:** četiri puta u partiji nanjuši nekoga i kopa u blizini. Tragač ga vidi i na radaru.
- **Zvižduk:** Q (na mobitelu Zviždi) donosi 8 bodova, ali te svi čuju, a tragač dobije približno mjesto.
- **Nađeni pomažu tražiti**, pa nitko ne čeka kraj.
- **Bodovi:** skrivač dobiva bod po sekundi i 40 ako ga ne nađu. Tragač dobiva 35 po nalasku i bonus za preostalo vrijeme. Pomagač dobiva 25 po nalasku. Tko traži, izmjenjuje se kad ista osoba pokreće igru.

## Klubovi

Izazovi, kartica Klub. Klub traži račun, a podaci su u Google tablici, pa u nju jednom treba staviti novu skriptu ([google/UPUTE.md](google/UPUTE.md), dio "Već imaš tablicu?").

- **Osnivanje je besplatno.** Biraš ime, kraticu, oblik, podjelu, znak i boje grba te uzorak dresa. Klub je otvoren ili se ulazi sa šifrom. Najviše 30 članova.
- **Dres** se nosi preko jakne, s grbom na prsima i leđima. Oprema i dalje vrijedi isto. Dres skidaš kvačicom u kartici Klub ili kad obučeš drugu jaknu. Uz ime igrača u sobi stoji kratica kluba.
- **Ciljevi:** svaki tjedan tri zajednička, svaki s broncom, srebrom i zlatom (150, 300 i 600 €). Nagradu dobiva svaki član koji je taj tjedan nešto pridonio.
- **Ljestvica:** bodovi sezone koje skupiš broje se i klubu. U ponedjeljak prva tri kluba dobivaju 800, 500 i 300 € po članu, ako je netko iza njih. Zastava pobjednika vijori u selu na svakoj planini.
- **Poziv:** tko je u sobi s tobom, dobije poziv klikom na njegovo ime u kartici Klub.
- **Vođa** mijenja grb i ulaz te izbacuje članove. Kad vođa ode, zamijeni ga član s najviše bodova, a prazan klub nestaje. Bodovi onih koji odu ostaju klubu.

## Timske igre

- **Sportsko jezero:** na zaleđenom jezeru su klizalište s golovima, tribinama i semaforom, te staza za biatlon sa streljanom. Na karti traži zelenu ikonu palice.
- **Kako se kreće:** stani u zeleni krug i pritisni E, ili otvori L, kartica Dvoboji, pa Timske igre. Ekipa u sobi dobije poziv i ulazi tipkom G. Dok se čeka, G mijenja momčad. Prazna mjesta popune botovi, a X je izlaz.
- **Hokej 3 na 3:** 2:30 igre, na svakoj strani i golman bot, kod izjednačenog zlatni gol. WASD kliže, Shift ubrzava, Space drži pa pusti za udarac (A ili D bira kut), Q dodaje ili traži pak. Jak sudar izbija pak.
- **Biatlon:** osam natjecatelja u četiri para, tri kruga, gađanje ležeći pa stojeći. W odguruje, Shift je sprint, ali diže puls pa nišan više pleše. Mišem ili WASD ciljaš, Space puca. Svaki promašaj je kazneni krug.
- **Štafeta:** tri momčadi po troje, jedna staza u tri dionice. Kreće s ploča na svakoj planini. Dok čekaš, gledaš suigrača; Space u trenutku kad stigne do crte daje brži start.
- Tko je na snowboardu, za hokej i biatlon sam dobije skije, a poslije opet svoju dasku.

## Bob četverosjed

- **Dvije staze:** Kronplatz (istočno od staza, 1022 m do cilja) i Trebević 1984 na Jahorini. Obje imaju jedanaest imenovanih zavoja, startnu kućicu, rasvjetu i tribinu u cilju, a na karti su nacrtane svijetloplavo.
- **Kako se kreće:** zeleni krug kraj startne kućice ili ispod cilja i E, ili L, kartica Dvoboji, Bob četverosjed. Ekipa u sobi dobije poziv i ulazi tipkom G, i to u **isti** bob. Dok se čeka, G mijenja mjesto: vozač, dva gurača, kočničar, pa drugi bobovi.
- **Start:** Space u ritmu pulsa na dnu ekrana. Kad puls poroza ili piše USKOČI, još jednom Space. Tko zakasni, visi za bobom i usporava ga.
- **Vožnja:** vozač s A i D drži bijelu oznaku na zelenom polju. Udarci u zid usporavaju, a prejak udarac prevrne bob, pa ga posada diže. Ostali se s A i D naginju u zavoj. Iza cilja kočničar koči (Space ili S).
- **Protivnici:** botovi u drugim bobovima kreću prije vas, a pravi protivnici 11 s jedni za drugima. Tri međuvremena pokazuju razliku prema tvom rekordu. Vremena ulaze u rekorde ekipe kao i utrke.
- **Tvoj bob:** plavi krug kraj starta je radionica: boja, druga boja, crtež, broj, skliznice i trup. Dijelovi imaju prednost i manu, a bob se koristi kad si ti vozač.

## Noćni posao na ratraku

- **Šest garaža**, po jedna u svakoj dolini (crvena ikona ratraka na karti). Od 18 do 6 h stani u crveni krug i pritisni E.
- Dobiješ **nalog**: komad staze u blizini. Žuto na snijegu je još neuređeno. Plaća je oko 2,6 € za 100 m², a za 90 % naloga ide bonus 40 €. Zatim stiže sljedeći nalog.
- W S gas i kočnica, A D skretanje (okreće se i na mjestu), **Space** diže i spušta frezu. Uz dignutu frezu je brži, ali ne uređuje. X završava smjenu.
- **Trag vide svi u sobi**, i oni koji uđu kasnije. Traje 20 minuta i uređuje led, koricu i puder. Isti komad se plaća tek kad je trag gotovo nestao.
- Prijatelj na istoj planini dobije isti nalog, pa radite zajedno. Može sjesti i kraj tebe.
- Svaku noć po planinama voze i domaći ratraci. Brz udarac u ratrak je pad.

## Padobran i speedriding

- **Šest litica**, po jedna na svakoj planini, s rampom i vjetrokazom (narančasti padobran na karti). Do svake vodi uređen prilaz. Padobran i krilo tamo dobiješ na posudbu, E mijenja jedno za drugo.
- **Skok:** zaleti se preko ruba na skijama, boardu ili pješice, pa Space (na mobitelu Otvori). Ako zakasniš, otvara se sam.
- **Iz helića:** visoko iznad tla F (Iskoči) i padaš slobodnim padom. Radi i iz heli taxija.
- **Let:** A i D skreću, W obrušava, S koči i diže. Kod slijetanja drži S. Space uz A ili D radi okret krilom.
- **Mete:** šest krugova u dolinama. Što bliže sredini sletiš, to više: 150, 80, 40 ili 15 €.
- **Tik uz padinu:** nizak i brz let skuplja bodove kao trik.
- **Utrke krilom** kroz prstenove: Kronplatz, Krvavec, Vogel, Nassfeld i Sillian.
- **Vlastito krilo** kupiš u dućanu pod Krilo (12 modela). Tipka 3 stavlja ga na leđa, pa skoči u vožnji i Space, bilo gdje na karti. F ga sklapa.

## Vlastiti snowpark

Blizu svake kolibe je utabana staza od 200 m s vratima parka (roza oznaka na karti). Park otvara vlasnik kolibe za 1500 €, s malom skakaonicom, boxom i railom u cijeni.

- **Slaganje:** E u krugu kraj vrata. Element povučeš po planu mišem ili prstom, a gumbi i strelice ga miču po metar i zakreću. U park stane 14 elemenata.
- **Elementi:** 13 vrsta, od debla i boxa do Big Aira (200 do 4000 €). Spremljeni elementi čekaju u spremištu i vraćaju se besplatno.
- **Izgled:** šest boja, reflektori za noć, zastave, klupe i roštilj.
- **Rekord parka:** od vrata do kraja bez pada zbrajaju se bodovi trikova. Park pamti pet najboljih, i tuđe vožnje.
- **Natrag na vrh:** E u krugu na kraju parka.
- **Ekipa:** svi u sobi vide i voze isti park. Kad ih na planini ima više, na vratima se bira čiji stoji. Park se vidi dok je vlasnik u sobi i seli se s kolibom.

## Račun, novac i oprema
- **Računi na svim uređajima:** jednom postavi Google tablicu prema `google/UPUTE.md` i upiši link u `js/sheetlink.js`. Dok linka nema, vrijedi sljedeći redak.
- Račun bez tablice (ime i lozinka) postoji samo u pregledniku na tom računalu. Lozinka se ne može vratiti.
- Bodovi od trikova i utrke donose novac i XP. Bolja oprema traži višu razinu.
- Dućani su u svakoj dolini, na vrhu Kronplatza i uz staze na svakoj planini, ukupno 15.
- E ispred dućana, kolibe ili ambulante ulazi unutra (vidi Interijeri). I otvara inventar.
- Početna oprema nema bonusa i vozi točno prema `js/config.js`. Kupljena je u nečemu bolja, a u nečemu slabija. Zbroj po svojstvu ide do 15 %.
- Rijetkosti: Obično, Rijetko, Epsko, Elitno. Klik na karticu proba komad, drugi gumb ga kupuje ili oblači. Tri kompleta spremaju cijelu opremu.
- Logotipi su u mapi `logos/`, tamo piše i odakle su. Modeli nose stvarna imena, a oblik i crtež na opremi su pojednostavljeni.
- Zdravlje pada u padovima, stamina na trikovima i trčanju. Na nuli se budiš kod najbliže kolibe i plaćaš do 40 €.

## Dan, noć, vrijeme, radar i radio
- Jedan dan u igri traje 24 minute: 18 minuta svjetla i 6 noći. Vrijeme (vedro, magla, snijeg) mijenja se najčešće svake 4 minute. Oboje ovisi o zajedničkom satu, pa je u sobi svima isto.
- O mijenja vrijeme, a N pomiče sat za 3 sata. To su tipke za probu i vrijede samo na tvom računalu.
- Radar dolje lijevo okreće se s kamerom: € dućan, šalica koliba, + ambulanta, strelica žičara, zastavica utrka, žute točke drugi igrači.
- R mijenja radio postaje. Svu glazbu stvara sam program, nema tuđih pjesama. M gasi sav zvuk.

## Lavine

Na svakoj planini su dvije strme padine izvan staza (ukupno 12) na kojima snijeg može krenuti za tobom. Na ulazu stoje žute ploče i uže.

- **Koliko je opasno**: broj od 1 do 5 piše na ploči, na karti (romb u boji) i kad uđeš na padinu. Raste nakon sniježenja i cijela soba ima isti. Kod 1 lavina ne kreće.
- **Upozorenje**: prvo WHUMPF i pukotina u snijegu, tek onda lavina. Kreće samo na gornjoj polovici padine, i to dok se na njoj voziš, stojiš ili tvrdo doskočiš.
- **Bijeg**: ravno dolje ili u stranu, bez oklijevanja. Tko pobjegne dobije novac, više kad je opasnije i kad je bilo tijesno. Padina se zatim smiri na 10 minuta.
- **Zračni jastuk**: ruksaci ORTOVOX Avabag Ascent (razina 2), EVOC Patrol i MAMMUT Pro Airbag. E ga otvori dok lavina dolazi ili kad te već nosi, pa ostaneš na površini. Nova patrona je 30 € i stavi se sama kad uđeš u dućan, hitnu ili svoju kolibu.
- **Zatrpan**: imaš zraka za 70 sekundi. Brzo stišći Space i iskopaj se sam, ili čekaj ekipu. Tvoj bernardinac te sam iskopa. Ako nitko ne stigne, spasi te ski pomoć kao kad se onesvijestiš.
- **Traženje**: lavinski uređaj imaju svi. Kad je netko pod snijegom, na 80 metara počne pištati i pokazuje smjer i udaljenost. Na mjestu E i kopaj, ili pusti psa. Prijatelj vrijedi 180 €, a zatrpani skijaš kojeg lavina ponekad ostavi 150 €. J te prebaci blizu zatrpanog prijatelja.
- Lavina te ne dira u utrkama, igrama, misijama, na žičari i u vozilu.

## Divlje životinje i foto lov

- **Tko živi gdje**: srne, jeleni, lisice, planinski zečevi i ris po šumama, divokoze i kozorozi iznad šume, suri orao iznad vrhova, velika ušara noću na suhom deblu. Svakih osam minuta izmjenjuju se jutarnje, dnevne i noćne vrste. Svi u sobi vide ista stada.
- **Prišuljaj se**: pješice i polako, a s podignutim fotoaparatom hodaš najtiše. Trčanje, skije i motor čuju se daleko, a vjetar nosi tvoj miris: strelica uz natpis "Tiho!" pokazuje kamo puše. Kad se mjerač napuni, pobjegnu. Nakon tri bijega ih nema do sljedeće izmjene.
- **Fotoaparat**: 4 ga podigne, kotačić ili Shift i Q zumiraju, razmak ili lijevi gumb slika. Na mobitelu gumbi Foto, Slikaj i Zum.
- **Ocjena**: do pet zvjezdica za veličinu u kadru, mjesto, trenutak, svjetlo i krdo. Bolja slika plaća više, a ista životinja drugi put plaća samo razliku. Nova vrsta donosi još 150 €.
- **Album**: pauza, Izazovi, Album. Najbolje slike ostaju na tom računalu, a zvjezdice u računu. Tu je i narudžba časopisa (dvostruka cijena i još 50 €) i lugarov popis, isti kao šapice na karti.
- **Rijetki**: bijeli jelen i yeti. Nagrade za album su kaciga, jakna i ruksak Divljina.
- **Pas**: "Pas, traži!" vodi do životinja i stane prije nego što ih preplaši.

## Karta i cilj
- K (na mobitelu gumb Karta) otvara cijelu mapu. Kotačić ili dva prsta zumiraju, povlačenje pomiče.
- Klikni mjesto, dućan, žičaru, utrku ili igrača: žute strelice na snijegu vode do njega, a gore desno piše koju žičaru uzeti. Klik na cilj ga miče.
- Strelice se same preslože kad skreneš drugamo, a u utrci se sakriju.

## Ski pomoć
- Kućice SKI POMOĆ (bijeli + na karti) su na svakoj planini. E ispred kućice počinje smjenu: sanjke odmah, helikopter od razine 3. Vozilo je besplatno.
- Isto možeš u svakoj HITNI i AMBULANTI u selu: uđi, stani pred šalter i E. Biraš krpanje (25 €, puno zdravlje i trijezan si) ili posao na sanjkama ili u heliću.
- Karta, Najbliža hitna: strelice te odvedu do najbliže.
- Stigne poziv, strelice vode do unesrećenog. Stani kraj njega, E ga ukrca. Vozi ga na označenu HITNU ili AMBULANTU i E ga preda.
- Plaća ovisi o putu, stanju pacijenta i nizu spašenih. Udarci i čekanje pogoršavaju stanje.
- Strelice poznaju vozilo: sanjke vode stazama i cestom, u oba smjera, helikopter ravno. Žičare predlažu samo kad si na skijama.
- X završava smjenu kad god želiš, na mobitelu iz pauze.

## Misije
Ljudi sa zlatnim uskličnikom (na karti i radaru zlatni !) imaju posla za tebe. Stani kraj njih, E, pa "Može, idemo". X prekida posao, na mobitelu iz pauze.
- **Dostava rakije:** šest boca do druge birtije, na vrijeme. Pad razbije dvije, tvrd doskok ili jak udarac jednu. Što više cijelih boca, to veća plaća. Zakašnjela dostava plaća pola. Vozila, taxi i prečaci se ne računaju.
- **Pijani turist:** nađi ga na stazi i dovedi do birtije u dolini. Vijuga, pada i skreće krivo, zato vozi polako, čekaj ga i dozivaj s E. Ako si 30 s dalje od 120 m, izgubio si ga.
- **Lokalni rival:** svaka od šest planina ima svoga. Čeka kraj starta svoje utrke i svaki put je brži. Treća pobjeda donosi komad opreme koji se ne može kupiti. Stanje piše na stranici Izazovi.
- **S ekipom:** igrači do 900 m dobiju poziv, G ih uključi. Svaki pomoćnik blizu cilja diže plaću za 20 % (najviše troje), a i sam dobije 90 €. Turista mogu dozivati svi.

## Hrana, piće i alkohol
- Svaka planina ima svoj jelovnik. Alkohol digne raspoloženje i neka svojstva, ali ljulja kameru i kvari skretanje: više pića, jače ljuljanje.
- Trijezniš se sam, do oko 8 minuta. Mlijeko iz birtije odmah poništi učinak.
- Ljuljanje kamere može se ugasiti u Postavkama.

## Vozila
- Najam je na ljubičastim krugovima (H na karti): u selu, na vrhu Kronplatza i u dolinama ostalih planina. E otvara izbor.
- Motorne sanjke: 50 € za 5 minuta, dva mjesta. Helikopter: 200 € za 4 minute, četiri mjesta. Neiskorišteno vrijeme vraća se u novcu kad vozilo vratiš na najmu ili izađeš u izbornik.
- W / S gas i kočnica, A / D skretanje, u helikopteru Space gore i Shift dolje. E je ulazak i silazak, a iz helikoptera izlaziš kad sletiš.
- Zadnjih 30 sekundi V produžuje najam. Kad vrijeme istekne, sanjke stanu, a helikopter sam sleti.
- Prijatelj ulazi s E dok vozilo stoji. Parkirano vozilo ostaje na mjestu i na karti dok najam traje.
- **Heli taxi je besplatan:** V otvara kartu, klikni cilj pa "Heli taxi". Sleti kraj tebe, E je ulazak, a E u letu preskače vožnju. Nakon vožnje odmara 45 sekundi. Tijekom utrke ne dolazi.

## Slika
- Snijeg, stijene, smreke, drvo, kamen, tkanina, oblaci i daleke planine računaju se u samoj igri. Ništa se ne preuzima.
- Postavke, Slika: "Automatski" sam prilagođava izgled brzini uređaja. "Najbolja" uključuje sve i traži jaču grafičku karticu, a "Najbrža" je za slabija računala i mobitele.
- Na automatskom se na sporijem računalu planina prvo crta s manje točaka i izoštri na punu veličinu, a svi efekti ostaju. Tek ako ni to nije dovoljno, gase se meke sjene u kutovima i sjaj. Kad igra opet teče glatko, puni izgled se sam vrati. Uz "Najbolja" je uvijek uključen.
- Teren i šuma se računaju na drugoj jezgri procesora (`js/groundworker.js`), sjene kuća i drveća crtaju se samo kad se nešto promijeni (`js/fast.js`), a odjeća prolaznika složi se dok si u izborniku. Zato vožnja ne trza.

## Planine
Na karti je šest planina, spojenih sa šest gondola koje voze u oba smjera: Kronplatz, Jahorina, Krvavec i Vogel oko sela i jezera, a južnije Nassfeld i Sillian. Između njih su divlji dijelovi bez staza. Enter te vraća na vrh planine na kojoj si, a glavni izbornik uvijek na Kronplatz.
Jahorina, Krvavec i Vogel imaju stvarna imena staza i raspored po uzoru na prave karte, ali su smanjeni i teren je izmišljen.
Nassfeld ima 15, a Sillian 10 staza s pravim brojevima, imenima, težinama i rasporedom (podaci: © OpenStreetMap suradnici, ODbL). Staze su kraće i ravnije nego u stvarnosti, a neke su produžene do doline.
Tamo su i vučnice: sidro (T) i tanjur. Dođi na skijama ili dasci i stisni E. Vučnica te vuče po snijegu, a E usput te pusti.

### Kronplatz
Pet staza od vrha do sela: Olang (zelena), Panorama i Graziani (plave), Sylvester i Herrnegg (crne).
Odvojci: Lorenzi (crvena), Erta, Pre da Peres i Piculin (crne).
Dvije gondole (selo, sredina, vrh) i pet sjedežnica, većinom sa sredine staza. Devet birtija uz staze.

## Kod
- `js/areas.js`: staze, žičare, vučnice i kolibe na svim planinama osim Kronplatza, gondole, jezero
- `js/map.js`: velika karta i strelice; `js/route.js`: traženje puta
- `js/world.js`: teren, staze, snowpark, šuma, zone, prepreke (sve iz jednog seeda)
- `js/places.js`, `js/buildings.js`: raspored i crtanje sela, birtija, putokaza, topova za snijeg
- `js/lifts.js`: žičare, položaj sjedalica iz sata
- `js/crowd.js`: NPC skijaši i boarderi, škola skijanja, ljudi na terasama i žičarama
- `js/figure.js`: tijela igrača i NPC-ova u tri razine detalja; `js/profile.js`, `js/editor.js`: izgled i nadimak igrača
- `js/sculpt.js`: lica, kosa i brade; `js/cars.js`: auti; `js/liftmodels.js`: stupovi, stanice, sjedežnice i kabine; `js/shopfront.js`: izlozi i ulazi lokala
- `js/catalog.js`: oprema, svojstva i cijene; `js/brands.js`: natpisi marki i uzorci; `js/pictures.js`: slike robe
- `js/menus.js`: postavke, kontrole, popis igrača, stranice izbornika i pauze
- `js/labels.js`: nadimci iznad igrača i oblačići NPC-ova
- `js/net.js`: soba, veza, slanje i ublažavanje kašnjenja; `js/friends.js`: drugi igrači; `js/chat.js`: chat
- `js/fun.js`: grude, geste i nazdravljanje; `js/snowball.js`: let grude; `js/gesture.js`: pokreti; `js/tag.js`: lovice; `js/funview.js`: kako to izgleda
- `vendor/trystero.js`: Trystero 0.27.0 (MIT), spakiran u jednu datoteku
- `js/tricks.js`: grabovi, ravnoteža i combo; `js/races.js`: utrke; `js/special.js`: sanjke, helikopter, freeride i skakaonice; `js/records.js`: rekordi
- `js/career.js`: izazovi, sponzori i sezona; `js/careerpage.js`: njihova stranica; `js/duel.js`: Tricks Battle i Showdown
- `js/mass.js`: trase i pravila masovnih utrka; `js/bots.js`: botovi i guranje; `js/events.js`: raspored i pravila događaja; `js/eventview.js`: njihov izgled
- `js/snow.js`: vrste snijega i kako voze (SkiSurfacePhysics), vjetar, zatrpavanje; `js/trails.js`: brazde i krateri (SkiTrailDeformation); `js/spray.js`: sprej, grudice, sluff (SnowSprayVFX); `js/snowsound.js`: zvuk (SkiSnowAudio); `js/drifts.js`: nakupine
- `js/homes.js`: parcele i čija je koliba; `js/homesave.js`: cijene i uređenje; `js/homeview.js`: izvana; `js/homeroom.js`: namještaj; `js/homepanel.js`: prozori; `js/trophies.js`: trofeji
- `js/parksave.js`: elementi, cijene i slaganje snowparka; `js/parks.js`: koji park stoji i vožnja kroz njega; `js/parkview.js`: crtanje; `js/parkpanel.js`: prozor. Mjesta su `STRIPS` u `js/world.js`
- `js/wintersave.js`: rakete i dar u profilu; `js/winter.js`: sajmovi, vatre, vatromet i pravila zimske noći; `js/winterfolk.js`: prodavači, gosti i kolona s bakljama; `js/winterview.js`: kako sve to izgleda.
- `js/avaline.js`: padine na kojima ima lavina; `js/avalanche.js`: opasnost, lavina, zatrpavanje i traženje; `js/avaview.js`: kako to izgleda
- `js/clubs.js`: klubovi i veza s tablicom; `js/clubsave.js`: grb, ciljevi i ono što se sprema; `js/clubpage.js`: kartica Klub; `js/crest.js`: crtanje grba; `js/clubview.js`: zastave prvaka
- `js/hide.js`: pravila skrivača i botovi; `js/hidefield.js`: polja, ukrasi i putovi; `js/hideview.js`: maske i zastavice
- `js/pubs.js`: gdje birtije stoje, čije su, zarada i tulum; `js/pubsave.js`: cijene, ocjena i gosti; `js/pubjob.js` i `js/pubbar.js`: posao za šankom; `js/pubview.js`: izvana; `js/pubroom.js`: iznutra; `js/pubpanel.js`: blagajna
- `js/wildlife.js`: životinje, strah i bijeg; `js/wildmodel.js` i `js/wildview.js`: kako izgledaju; `js/photo.js`: fotoaparat, ocjena i album; `js/wildsave.js`: vrste, cijene i nagrade
- `js/bobline.js`: trasa obje bob staze; `js/bobtrack.js`: oblik žlijeba i vožnja; `js/bob.js`: posada, start, botovi i dogovor među računalima; `js/bobsave.js`, `js/bobpanel.js`: vlastiti bob i radionica; `js/bobview.js`: izgled staza i boba
- `js/teamgame.js`: tko igra i dogovor među računalima; `js/hockey.js`, `js/biathlon.js`, `js/relayrace.js`: pravila i botovi; `js/lakepark.js`: raspored na jezeru; `js/teamview.js`: izgled igrališta i opreme
- `js/groom.js`: garaže, nalozi, plaća i domaći ratraci; `js/fresh.js`: što je svježe uređeno; `js/groomview.js`: trag, garaže i svjetla; `js/catmodel.js`: model ratraka
- `js/fly.js`: let, pad, litice i mete; `js/flight.js`: tko što ima na leđima, poruke, jedriličari; `js/flyview.js`: krila, rampe i mete
- `js/dogsave.js`: ime, dlaka i odjeća psa; `js/dog.js`: kako se ponaša; `js/dogmodel.js`: tijelo i pokreti; `js/dogview.js`: crtanje i otisci šapa
- `js/secretsave.js`: što je nađeno, nagrade; `js/secrets.js`: mjesta i pravila tajni; `js/secretview.js`: zvona, ulazi, prepreke i otisci; `js/caves.js`: raspored špilja; `js/cavedraw.js`: špilje iznutra; `js/rockwork.js`: kamen, led, kristali; `js/yeti.js`: yeti
- `js/rooms.js`: raspored soba; `js/interior.js`: njihov izgled; `js/relay.js`: posrednik; `js/lang.js`, `js/english.js`: jezik
- `js/economy.js`: katalog, cijene, razine i hrana; `js/body.js`: zdravlje i stamina; `js/account.js`, `js/login.js`: računi; `js/panel.js`: dućan i inventar; `js/stops.js`: krugovi pred vratima
- `js/sky.js`: sat, vrijeme i boje neba; `js/atmosphere.js`: svjetla, zvijezde, lampe, snijeg; `js/radar.js`; `js/radio.js`
- `js/touch.js`: joystick i gumbi na ekranu; `js/install.js`, `sw.js`, `manifest.webmanifest`, `icons/`: instalacija i rad bez interneta (`tools/icons.mjs` crta ikone)
- `js/craft.js`: vožnja sanjki, let, slijetanje i mjesta najma; `js/vehicles.js`: najam, taxi i suvozači; `js/garage.js`: crtanje vozila
- `js/rescue.js`, `js/rescueview.js`, `js/firstaid.js`: ski pomoć, kućice i hitne; `js/drink.js`: učinak alkohola
- `js/missions.js`, `js/missionview.js`, `js/missionsave.js`: misije, njihov izgled i što se od njih sprema
- `js/crew.js`: rekordi ekipe iz tablice; `js/ghost.js`: snimka vožnje i duh; `js/replay.js`, `js/replaymath.js`: zadnjih 20 sekundi; `js/studio.js`: kamere, slike i video
- `js/cloud.js`, `js/sheetlink.js`, `google/skripta.gs`: računi u Google tablici
- `js/physics.js`: vožnja, skok, doskok, sudari
- `js/config.js`: brojke koje određuju osjećaj vožnje
- `js/rider.js`, `js/ragdoll.js`: lik, animacije, pad
- `js/surfaces.js`: od čega je što napravljeno (snijeg, stijena, drvo, tkanina, smreke); `js/post.js`: završna obrada slike
- `js/scenery.js`, `js/effects.js`, `js/camera.js`, `js/audio.js`, `js/hud.js`, `js/input.js`, `js/main.js`
- Testovi: `npm test` (treba Node)
