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

1 / 2 skije ili snowboard, B povratak na stazu, Enter vrh, P postavke vožnje, M zvuk.
Nakon pada Space ubrzava ustajanje.

## Na mobitelu
Mobitel treba otvoriti igru preko https linka, npr. s GitHub Pagesa. `start.bat` radi samo na računalu na kojem je pokrenut.
- Igra se polegnuto. Lijevi palac je joystick bilo gdje na lijevoj strani, desni ima gumbe, a povlačenje po praznom dijelu okreće pogled.
- Joystick gore je zalet i spust, dolje kočenje. U zraku su to frontflip i backflip.
- Gumbi se mijenjaju: Manual u vožnji, Trči pješice, tri graba u zraku. Palac između prva dva drži dvostruki grab.
- Natpis za žičaru, utrku ili dućan dodirni kad se pojavi. Ostalo je u pauzi.
- Izbornik, Instaliraj: igra dobiva ikonu i radi i bez interneta (soba "Sam"). Uz internet uvijek povuče najnoviju verziju.
- iPhone drži napredak instalirane igre odvojeno od Safarija. Prenesi ga preko Račun, Izvezi i Uvezi.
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

## Račun, novac i oprema
- **Računi na svim uređajima:** jednom postavi Google tablicu prema `google/UPUTE.md` i upiši link u `js/sheetlink.js`. Dok linka nema, vrijedi sljedeći redak.
- Račun (ime i lozinka) postoji samo u pregledniku na tom računalu. "Izvezi" i "Uvezi" u izborniku prenose napredak drugamo. Lozinka se ne može vratiti, a datoteke se ne šifriraju.
- Bodovi od trikova i utrke donose novac i XP. Bolja oprema traži višu razinu.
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
- X završava smjenu kad god želiš, na mobitelu iz pauze.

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
- `vendor/trystero.js`: Trystero 0.27.0 (MIT), spakiran u jednu datoteku
- `js/tricks.js`: grabovi, ravnoteža i combo; `js/races.js`: utrke; `js/records.js`: rekordi
- `js/career.js`: izazovi, sponzori i sezona; `js/careerpage.js`: njihova stranica; `js/duel.js`: Tricks Battle i Showdown
- `js/mass.js`: trase i pravila masovnih utrka; `js/bots.js`: botovi i guranje; `js/events.js`: raspored i pravila događaja; `js/eventview.js`: njihov izgled
- `js/snow.js`: vrste snijega i kako voze (SkiSurfacePhysics), vjetar, zatrpavanje; `js/trails.js`: brazde i krateri (SkiTrailDeformation); `js/spray.js`: sprej, grudice, sluff (SnowSprayVFX); `js/snowsound.js`: zvuk (SkiSnowAudio); `js/drifts.js`: nakupine
- `js/rooms.js`: raspored soba; `js/interior.js`: njihov izgled; `js/relay.js`: posrednik; `js/lang.js`, `js/english.js`: jezik
- `js/economy.js`: katalog, cijene, razine i hrana; `js/body.js`: zdravlje i stamina; `js/account.js`, `js/login.js`: računi; `js/panel.js`: dućan i inventar; `js/stops.js`: krugovi pred vratima
- `js/sky.js`: sat, vrijeme i boje neba; `js/atmosphere.js`: svjetla, zvijezde, lampe, snijeg; `js/radar.js`; `js/radio.js`
- `js/touch.js`: joystick i gumbi na ekranu; `js/install.js`, `sw.js`, `manifest.webmanifest`, `icons/`: instalacija i rad bez interneta (`tools/icons.mjs` crta ikone)
- `js/craft.js`: vožnja sanjki, let, slijetanje i mjesta najma; `js/vehicles.js`: najam, taxi i suvozači; `js/garage.js`: crtanje vozila
- `js/rescue.js`, `js/rescueview.js`, `js/firstaid.js`: ski pomoć, kućice i hitne; `js/drink.js`: učinak alkohola
- `js/crew.js`: rekordi ekipe iz tablice; `js/ghost.js`: snimka vožnje i duh; `js/replay.js`, `js/replaymath.js`: zadnjih 20 sekundi; `js/studio.js`: kamere, slike i video
- `js/cloud.js`, `js/sheetlink.js`, `google/skripta.gs`: računi u Google tablici
- `js/physics.js`: vožnja, skok, doskok, sudari
- `js/config.js`: brojke koje određuju osjećaj vožnje
- `js/rider.js`, `js/ragdoll.js`: lik, animacije, pad
- `js/surfaces.js`: od čega je što napravljeno (snijeg, stijena, drvo, tkanina, smreke); `js/post.js`: završna obrada slike
- `js/scenery.js`, `js/effects.js`, `js/camera.js`, `js/audio.js`, `js/hud.js`, `js/input.js`, `js/main.js`
- Testovi: `npm test` (treba Node)
