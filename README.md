# Ski Game, faza 10: vozila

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
**Lik:** u izborniku klikni "Lik". Izgled i nadimak se spremaju u pregledniku.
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

Nema servera ni domaćina. Javni releji (Nostr i BitTorrent trackeri) služe samo da se igrači nađu, a igra zatim ide izravno između računala. Igrači u sobi zato vide IP adrese jedni drugima, pa igru dijelite s ljudima kojima vjerujete. Neke stroge mreže (škola, posao, neki mobilni internet) ne dopuštaju izravnu vezu.
NPC-ovi su na svakom računalu svoji.

## Trikovi i utrke
- Grab u zraku: Q, E, C ili Q+E. Pusti prije doskoka, inače se ne broji.
- Rail i box: A / D drže ravnotežu, Space te skida s njih. Manual: drži Shift na snijegu, W / S drže ravnotežu.
- Trikovi se spajaju u combo i množe. Combo se upiše kad oko sekunde samo voziš, a pad ga briše. Isti trik ponovljen u combu vrijedi upola manje.
- Utrke kreću s rozih krugova (E). Ostali u sobi dobiju poziv i ulaze s G, X odustaje. Promašena vrata nose 2 s.
- Tab otvara ljestvicu: tvoji rezultati i rezultati igrača koje si sreo, spremljeni u ovom pregledniku.

## Račun, novac i oprema
- Račun (ime i lozinka) postoji samo u pregledniku na tom računalu. "Izvezi" i "Uvezi" u izborniku prenose napredak drugamo. Lozinka se ne može vratiti, a datoteke se ne šifriraju.
- Bodovi od trikova i utrke donose novac i XP. Bolja oprema traži višu razinu.
- E ispred dućana, kolibe ili ambulante ulazi unutra. I otvara inventar.
- Početna oprema nema bonusa i vozi točno prema `js/config.js`. Kupljena je u nečemu bolja, a u nečemu slabija. Zbroj po svojstvu ide do 15 %.
- Rijetkosti: Obično, Rijetko, Epsko, Elitno. Klik na karticu proba komad, drugi gumb ga kupuje ili oblači. Tri kompleta spremaju cijelu opremu.
- Slike logotipa možeš sam staviti u mapu `logos/`, upute su u njoj.
- Zdravlje pada u padovima, stamina na trikovima i trčanju. Na nuli se budiš kod najbliže kolibe i plaćaš do $40.

## Dan, noć, vrijeme, radar i radio
- Jedan dan u igri traje 24 minute: 18 minuta svjetla i 6 noći. Vrijeme (vedro, magla, snijeg) mijenja se najčešće svake 4 minute. Oboje ovisi o zajedničkom satu, pa je u sobi svima isto.
- O mijenja vrijeme, a N pomiče sat za 3 sata. To su tipke za probu i vrijede samo na tvom računalu.
- Radar dolje lijevo okreće se s kamerom: $ dućan, šalica koliba, + ambulanta, strelica žičara, zastavica utrka, žute točke drugi igrači.
- R mijenja radio postaje. Svu glazbu stvara sam program, nema tuđih pjesama. M gasi sav zvuk.

## Karta i cilj
- K (na mobitelu gumb Karta) otvara cijelu mapu. Kotačić ili dva prsta zumiraju, povlačenje pomiče.
- Klikni mjesto, dućan, žičaru, utrku ili igrača: žute strelice na snijegu vode do njega, a gore desno piše koju žičaru uzeti. Klik na cilj ga miče.
- Strelice se same preslože kad skreneš drugamo, a u utrci se sakriju.

## Vozila
- Najam je na ljubičastim krugovima (H na karti): u selu, na vrhu Kronplatza i u dolinama ostalih planina. E otvara izbor.
- Motorne sanjke: $50 za 5 minuta, dva mjesta. Helikopter: $200 za 4 minute, četiri mjesta. Neiskorišteno vrijeme vraća se u novcu kad vozilo vratiš na najmu ili izađeš u izbornik.
- W / S gas i kočnica, A / D skretanje, u helikopteru Space gore i Shift dolje. E je ulazak i silazak, a iz helikoptera izlaziš kad sletiš.
- Zadnjih 30 sekundi V produžuje najam. Kad vrijeme istekne, sanjke stanu, a helikopter sam sleti.
- Prijatelj ulazi s E dok vozilo stoji. Parkirano vozilo ostaje na mjestu i na karti dok najam traje.
- **Heli taxi je besplatan:** V otvara kartu, klikni cilj pa "Heli taxi". Sleti kraj tebe, E je ulazak, a E u letu preskače vožnju. Nakon vožnje odmara 45 sekundi. Tijekom utrke ne dolazi.

## Planine
Oko sela i jezera su četiri planine, spojene s četiri gondole koje voze u oba smjera. Između njih su divlji dijelovi bez staza. Enter te vraća na vrh planine na kojoj si, a glavni izbornik uvijek na Kronplatz.
Jahorina, Krvavec i Vogel imaju stvarna imena staza i raspored po uzoru na prave karte, ali su smanjeni i teren je izmišljen.

### Kronplatz
Pet staza od vrha do sela: Olang (zelena), Panorama i Graziani (plave), Sylvester i Herrnegg (crne).
Odvojci: Lorenzi (crvena), Erta, Pre da Peres i Piculin (crne).
Dvije gondole (selo, sredina, vrh) i pet sjedežnica, većinom sa sredine staza. Devet birtija uz staze.

## Kod
- `js/areas.js`: staze, žičare i kolibe na Jahorini, Krvavcu i Vogelu, gondole, jezero
- `js/map.js`: velika karta i strelice; `js/route.js`: traženje puta
- `js/world.js`: teren, staze, snowpark, šuma, zone, prepreke (sve iz jednog seeda)
- `js/places.js`, `js/buildings.js`: raspored i crtanje sela, birtija, putokaza, topova za snijeg
- `js/lifts.js`: žičare, položaj sjedalica iz sata
- `js/crowd.js`: NPC skijaši i boarderi, škola skijanja, ljudi na terasama i žičarama
- `js/figure.js`: tijela igrača i NPC-ova u tri razine detalja; `js/profile.js`, `js/editor.js`: izgled i nadimak igrača
- `js/catalog.js`: oprema, svojstva i cijene; `js/brands.js`: natpisi marki i uzorci; `js/pictures.js`: slike robe
- `js/menus.js`: postavke, kontrole, popis igrača, stranice izbornika i pauze
- `js/labels.js`: nadimci iznad igrača i oblačići NPC-ova
- `js/net.js`: soba, veza, slanje i ublažavanje kašnjenja; `js/friends.js`: drugi igrači; `js/chat.js`: chat
- `vendor/trystero.js`: Trystero 0.27.0 (MIT), spakiran u jednu datoteku
- `js/tricks.js`: grabovi, ravnoteža i combo; `js/races.js`: utrke; `js/records.js`: rekordi
- `js/economy.js`: katalog, cijene, razine i hrana; `js/body.js`: zdravlje i stamina; `js/account.js`, `js/login.js`: računi; `js/panel.js`: dućan i inventar; `js/stops.js`: krugovi pred vratima
- `js/sky.js`: sat, vrijeme i boje neba; `js/atmosphere.js`: svjetla, zvijezde, lampe, snijeg; `js/radar.js`; `js/radio.js`
- `js/touch.js`: joystick i gumbi na ekranu; `js/install.js`, `sw.js`, `manifest.webmanifest`, `icons/`: instalacija i rad bez interneta (`tools/icons.mjs` crta ikone)
- `js/craft.js`: vožnja sanjki, let, slijetanje i mjesta najma; `js/vehicles.js`: najam, taxi i suvozači; `js/garage.js`: crtanje vozila
- `js/physics.js`: vožnja, skok, doskok, sudari
- `js/config.js`: brojke koje određuju osjećaj vožnje
- `js/rider.js`, `js/ragdoll.js`: lik, animacije, pad
- `js/scenery.js`, `js/effects.js`, `js/camera.js`, `js/audio.js`, `js/hud.js`, `js/input.js`, `js/main.js`
- Testovi: `npm test` (treba Node)
