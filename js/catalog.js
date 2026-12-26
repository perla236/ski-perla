// Everything the shops sell. Each piece is better at something and worse at something else.
export const SLOTS = { ski: 'Skije', board: 'Snowboard', boots: 'Cipele', helmet: 'Kaciga', goggles: 'Naočale', jacket: 'Jakna', pants: 'Hlače', gloves: 'Rukavice', pack: 'Ruksak', wing: 'Krilo' };
/** What only a wing for speedriding has; it does nothing on the snow. */
export const WING_STATS = { glide: 'Jedrenje', dash: 'Brzina u zraku', agile: 'Okretnost' };
export const STATS = { speed: 'Brzina', turn: 'Kontrola', pop: 'Skok', hold: 'Stabilnost', stamina: 'Stamina', hp: 'Zdravlje' };
export const RARITY = [
  { name: 'Obično', color: '#b9c2d6' }, { name: 'Rijetko', color: '#35b6ff' }, { name: 'Epsko', color: '#c46bff' }, { name: 'Elitno', color: '#ffc531' },
];
const C = { R: 0xd8202f, O: 0xff7a1a, Y: 0xffd21f, G: 0x7ac943, T: 0x12a594, S: 0x19b5e8, B: 0x1c4fa8, V: 0x7a3fd1, P: 0xff4f9a, W: 0xf4f4f4, A: 0x8c93a1, K: 0x20242e, M: 0x7a1830, N: 0x16264f, L: 0xc8f031, D: 0xc7a878, F: 0x24583c, C: 0xff6f5e, I: 0xa9dcf0 };
const PRICE = { ski: 450, board: 450, boots: 320, helmet: 260, goggles: 200, jacket: 300, pants: 230, gloves: 120, pack: 180, wing: 380 }, TIMES = [1, 2.2, 4, 7.5];

/** id model | rarity level | stats | shape or print | colour pairs */
const rows = {
  ski: `
ROSSIGNOL ski-allround Experience 82|0 1|speed2 hold3 turn-2|stripe|RW BY KG
ELAN ski-easy Wingman 82|0 1|turn4 speed-2|clean|WG SW PW
HEAD ski-piste Supershape e-Magnum|0 1|speed3 hold1 pop-2|split|KY RW BW
SALOMON ski-freestyle QST Blank|1 2|pop7 hold-2|splash|SP YK WV
K2 ski-tour Wayback 88|1 3|stamina10 turn2 speed-2|peaks|FW OK IB
DYNASTAR ski-moguls M-Free 99|1 3|turn5 pop2 speed-2|rings|YB WR LK
HEAD ski-slalom Worldcup Rebels e-SL|1 4|turn7 pop-2|bolts|WK OK TW
LINE ski-jib Chronic 94|2 5|pop9 turn1 hold-3|checker|PY KL VS
ATOMIC ski-race Redster G9|2 6|speed7 hold3 pop-3|bolts|RK KR WR
VOLKL ski-freeride M7 Mantra|2 6|hold7 stamina6 turn-3|peaks|KO GN AY
NORDICA ski-carve Dobermann Spitfire|2 7|turn8 speed2 stamina-6|stripe|RW KS WB
ARMADA ski-park ARV 94|2 7|pop7 turn3 speed-3|flames|KP YR IV
BLIZZARD ski-powder Rustler 11|2 8|hold6 pop4 speed-3|splash|SW FY CN
FISCHER ski-worldcup RC4 Worldcup SC|3 9|speed9 turn4 stamina-6|bolts|YK KY WR
FACTION ski-bigair Prodigy 3|3 10|pop11 speed2 hold-3|flames|KC LV WP
STÖCKLI ski-master Laser WRT|3 11|turn8 speed5 pop-3|clean|KR WR NW`,
  board: `
BURTON board-allround Custom|0 1|speed2 hold3 turn-2|stripe|KW TY OW
RIDE board-easy Shadowban|0 1|turn4 speed-2|rings|WS GK PW
NITRO board-street Team|0 1|pop4 hold-2|splash|KL RW VY
SALOMON board-freeride Sick Stick|1 2|speed3 hold4 turn-2|peaks|BW GK AO
ARBOR board-tour Coda|1 3|stamina10 hold2 speed-2|peaks|DF FD KD
CAPITA board-park D.O.A.|1 4|pop7 speed-2|checker|PY VG WR
NEVER SUMMER board-powder Swift|2 5|hold8 stamina4 turn-3|splash|NI SW CK
LIB TECH board-carve T.Rice Pro|2 6|turn8 pop2 hold-3|flames|YV SO KP
RIDE board-speed Berzerker|2 7|speed7 hold3 pop-3|bolts|KR YK WB
GNU board-jib Headspace|2 7|pop8 turn2 stamina-6|rings|LP OV KS
JONES board-ultra Flagship|3 9|hold7 speed4 stamina4 turn-3|peaks|KW RK NS
BURTON board-pro Custom X|3 10|pop9 turn4 hold-3|clean|KY WK RK
CAPITA board-racer Mega Merc|3 11|speed8 turn5 pop-3|bolts|WR KL SK`,
  boots: `
DALBELLO boots-comfort Panterra|0 1|stamina4 turn-1|x|WK SK PK
THIRTYTWO boots-park Lashed|0 1|pop2 speed-1|x|KW RK LK
SALOMON boots-flex S/Pro Supra|1 2|turn4 hold-1|x|WR BW KY
DC boots-street Judge|1 3|pop4 hold-1|x|KG WP DK
TECNICA boots-stiff Mach1|1 4|hold4 stamina-2|x|OK KO AK
NORDICA boots-tour Unlimited|2 5|stamina8 hold1 speed-1|x|FY SK YK
LANGE boots-race RS 130|2 6|speed4 turn1 stamina-2|x|BY RW KB
BURTON boots-pro Ion|2 7|pop4 turn1 speed-1|x|KR WK VK
ATOMIC boots-elite Hawx Ultra|3 9|turn5 speed2 pop-2|x|RK KR WR`,
  helmet: `
UVEX helmet-basic Legend|0 1|hp4 speed-1|helmet|WK RK SW
ATOMIC helmet-speed Redster CTD|0 1|speed2 hp-2|helmet|RK KR WR
GIRO helmet-light Grid Spherical|1 2|stamina6 turn1 hold-1|helmet|TW KG PW
SMITH helmet-alpine Vantage|1 3|hold4 speed-1|helmet|YK KY TK
ANON helmet-bear Raider|1 3|hp6 pop1 speed-1|ears|DK KW PW
SMITH helmet-visor Survey|2 5|speed3 hold2 stamina-2|visor|KS WK NO
SALOMON helmet-park Brigade|2 6|pop4 hp2 turn-1|helmet|LK VY OK
POC helmet-guard Obex|2 7|hp10 speed-1|helmet|OK WO KO
SWEET PROTECTION helmet-elite Volata|3 9|hp8 hold3 pop-2|visor|KY WR RK`,
  goggles: `
UVEX goggles-basic Downhill 2100|0 1|hold2 pop-1|goggles|OK SW GK
OAKLEY goggles-sun Holbrook|0 1|stamina4 hold-1|shades|KO SK PK
OAKLEY goggles-storm Flight Deck|1 2|turn4 pop-1|goggles|SK OK KR
DRAGON goggles-flash X2|1 3|pop4 turn-1|goggles|LK RK VW
ANON goggles-sunset M4|1 4|speed3 hold1 stamina-2|goggles|PK YK GK
SMITH goggles-clear I/O MAG|2 6|turn4 hold1 hp-2|goggles|IW SK YR
POC goggles-focus Zonula|2 7|stamina6 turn2 speed-1|goggles|OW KO SO
OAKLEY goggles-elite Line Miner Pro|3 9|speed3 turn4 pop-2|goggles|RK YK SK`,
  jacket: `
COLUMBIA jacket-warm Whirlibird|0 1|stamina4 speed-1|shoulders|SN RK GF
ADIDAS jacket-park Terrex Xperior|0 1|pop2 hold-1|stripes|KW BW PK
QUIKSILVER jacket-wave Mission|0 1|turn2 hp-2|split|TO VY WS
THE NORTH FACE jacket-storm 1996 Nuptse|1 2|hold4 pop-1|shoulders|YK RK TK
VOLCOM jacket-camo L Gore-Tex|1 3|pop3 hp2 speed-1|camo|FD AK PV
PATAGONIA jacket-tour SnowDrifter|1 3|stamina8 pop-1|block|CN FO IB
PICTURE jacket-chevron Object|1 4|turn4 hold-1|chevron|WC NY OK
SPYDER jacket-race Leader|2 5|speed4 hold1 stamina-2|bolt|WR BY KO
HELLY HANSEN jacket-alpin Alpha LifaLoft|2 6|hp6 hold2 pop-1|band|RW NW YN
BURTON jacket-checker Covert|2 6|pop5 stamina-2|checker|KW PK LV
MAMMUT jacket-summit Nordwand|2 7|hold3 stamina4 speed-1|block|KR OK SK
DESCENTE jacket-team Swiss Ski Team|3 9|speed4 turn3 hp-4|chevron|NR WK RW
KJUS jacket-elite Formula|3 10|hold4 stamina6 pop-2|fade|KY WS RK`,
  pants: `
COLUMBIA pants-warm Bugaboo|0 1|hp4 speed-1|plain|KW AK NW
ADIDAS pants-park Terrex Xperior|0 1|pop2 hold-1|stripe|KW BW WK
THE NORTH FACE pants-storm Freedom|1 2|hold4 turn-1|plain|KY AK OK
VOLCOM pants-baggy Roan|1 3|pop4 speed-1|baggy|DK FY VW
PATAGONIA pants-tour SnowDrifter|1 3|stamina8 hold-1|plain|NC FO KS
SPYDER pants-race Propulsion|2 5|speed4 turn1 stamina-2|stripe|RW KR WR
BURTON pants-camo Cargo|2 6|pop4 hold1 hp-2|camo|FK AK PK
HELLY HANSEN pants-alpin Legendary|2 7|hp6 stamina4 speed-1|stripe|KR NW YK
DESCENTE pants-elite Swiss|3 9|turn4 speed3 pop-2|stripe|WR KY NW`,
  gloves: `
DAKINE gloves-basic Titan|0 1|turn2 hp-2|x|KK RK SK
LEVEL gloves-park Fly|0 2|pop2 turn-1|x|LK PK WK
HESTRA gloves-leather Fall Line|1 3|turn3 stamina2 speed-1|x|DK KD WD
SALOMON gloves-race Propeller|1 5|speed3 hold1 hp-2|x|RW KR BW
MAMMUT gloves-grip Masao|2 7|hold5 pop-1|x|OK KO TK`,
  pack: `
DAKINE pack-day Heli Pro|0 1|stamina4 pop-1|small|KW RK SK
BURTON pack-board Day Hiker|0 2|hold2 speed-1|small|TK PK YK
ORTOVOX pack-ava Avabag Ascent|1 2|hp6 stamina2 speed-2|small|YK LK RK
DEUTER pack-guard Freerider|1 3|hp8 pop-1|small|BO RK GK
OSPREY pack-tour Kamber|1 4|stamina8 turn-1|big|OK FK SN
EVOC pack-air Patrol|2 6|hp8 hold1 speed-1|small|KO RK LK
MAMMUT pack-elite Pro Airbag|3 9|hp6 stamina8 speed-2|big|KR WR OK`,
  wing: `
NOVA wing-nova Bantam|0 1|glide4 dash-2|clean|SW GK PW
SWING wing-swing Mirage RS|0 1|dash4 glide-2|stripe|RW BY KO
LITTLE CLOUD wing-puffin Puffin|0 2|agile4 dash-2|peaks|YS OV LB
DUDEK wing-dudek Run and Fly|1 2|glide6 agile-2|split|OW SN GY
AIR DESIGN wing-susi Susi|1 3|agile6 glide-2|rings|PY TK WR
NIVIUK wing-roller Roller|1 4|dash5 agile1 glide-1|bolts|RK YK SK
GIN wing-gin Nano|2 5|dash7 agile1 glide-2|stripe|KR WB OK
BGD wing-bgd Lynx|2 6|glide7 dash1 agile-3|splash|LK VY SW
ADVANCE wing-advance Pi|2 7|glide4 agile4 dash-3|split|RW NO GW
LEVEL WINGS wing-fire Fire|3 9|dash8 agile2 glide-4|flames|KO KR YR
FLARE wing-flare Moustache|3 10|agile8 dash2 glide-4|checker|KP WS LK
OZONE wing-rapido Rapido|3 11|dash6 glide3 agile-3|bolts|KY WR SK`,
};
/** Not for sale: from sponsors (one each) and from the seasons (five each). Same balance as epic gear. */
const prizes = {
  ski: `
ROSSIGNOL ski-rossignol Hero Athlete|2 1|speed5 hold5 pop-3|stripe|BW WB KB
ATOMIC ski-atomic Redster S9|2 5|speed7 turn3 pop-3|bolts|RW KR RK
HEAD ski-led Ledeno doba|2 1|turn6 speed3 pop-3|peaks|IS WI SB
NORDICA ski-vatra Vatrena zima|2 1|speed6 pop4 hold-3|flames|KO RY OK
ELAN ski-legenda Legenda|2 1|pop7 speed3 stamina-4|flames|KY RY NY
FISCHER ski-zlato Zlatna groznica|2 1|speed5 turn5 stamina-4|clean|YK KY YW
K2 ski-noc Polarna noć|2 1|hold6 turn4 speed-2|splash|NV VK KV`,
  board: `
BURTON board-burton Good Company|2 1|pop6 turn4 speed-2|clean|KW WK RK
CAPITA board-capita Ultrafear|2 5|pop8 speed2 hold-3|splash|PY LV KP
JONES board-led Ledeno doba|2 1|turn6 speed3 pop-3|peaks|IS WI SB
LIB TECH board-vatra Vatrena zima|2 1|speed6 pop4 hold-3|flames|KO RY OK
NITRO board-legenda Legenda|2 1|pop7 speed3 stamina-4|flames|KY RY NY
RIDE board-zlato Zlatna groznica|2 1|speed5 turn5 stamina-4|clean|YK KY YW
GNU board-noc Polarna noć|2 1|hold6 turn4 speed-2|splash|NV VK KV`,
  boots: `
SALOMON boots-salomon S/Max|2 1|turn3 hold2 speed-1|x|KW WK BW`,
  helmet: `
POC helmet-poc Skull|2 1|hp8 hold2 speed-1|helmet|WO OW KO
GIRO helmet-led Ledeno doba|2 1|stamina6 hold2 pop-1|visor|IW WI SW
SMITH helmet-vatra Vatrena zima|2 1|speed3 pop2 hp-2|visor|KO RY OK
SWEET PROTECTION helmet-zlato Zlatna groznica|2 1|hp6 speed2 turn-1|visor|YK KY YW
GIRO helmet-zvono Zlatno zvono|2 1|stamina5 hp4 speed-1|ears|YW YK YR
GIRO helmet-santa Djed Mraz|2 1|stamina5 pop3 hp-2|santa|RW RI RY
ANON helmet-noc Polarna noć|2 1|hold4 turn2 stamina-2|ears|NV KV VK
GIRO helmet-divljina Divljina|2 1|stamina5 hold2 speed-1|ears|KG GK KO
UVEX helmet-luka Luka Raketa|2 1|hp7 speed2 turn-1|visor|WG GW KG`,
  goggles: `
OAKLEY goggles-oakley Fall Line|2 1|pop3 turn2 hp-2|goggles|SK OK YK
DRAGON goggles-led Ledeno doba|2 1|turn4 stamina2 pop-1|goggles|IW SW WI
SMITH goggles-vatra Vatrena zima|2 1|speed3 pop2 hold-1|goggles|OK RK YR
OAKLEY goggles-zlato Zlatna groznica|2 1|speed3 turn2 hp-2|goggles|YK YW YR
OAKLEY goggles-zvono Zlatno zvono|2 1|stamina3 turn2 speed-1|goggles|YK YW YR
ANON goggles-noc Polarna noć|2 1|hold3 stamina4 speed-1|goggles|VK VN PV
SMITH goggles-marco Marco Turbo|2 1|speed4 turn1 hp-2|goggles|RK RW KR`,
  jacket: `
THE NORTH FACE jacket-tnf Himalayan|2 1|stamina6 hold3 pop-2|shoulders|YK OK SK
SPYDER jacket-spyder Titan|2 5|speed4 turn2 stamina-2|chevron|RK KR BW
MAMMUT jacket-led Ledeno doba|2 1|turn3 stamina4 speed-1|fade|IB WS SW
HELLY HANSEN jacket-vatra Vatrena zima|2 1|pop4 speed1 hold-1|fade|OK RY KO
DESCENTE jacket-zlato Zlatna groznica|2 1|speed3 hp4 pop-1|chevron|YK KY YW
HELLY HANSEN jacket-yeti Yeti|2 1|stamina5 hp4 speed-1|fade|WI IW WA
PATAGONIA jacket-divljina Divljina|2 1|stamina6 hp3 speed-1|shoulders|GK KG OK
KJUS jacket-noc Polarna noć|2 1|hold3 turn3 stamina-2|fade|NV VP KV
SPYDER jacket-dragan Brzi Dragan|2 1|speed4 hp3 pop-1|chevron|KY YK KR`,
  pants: `
VOLCOM pants-volcom Guide Gore-Tex|2 1|pop4 turn1 hp-2|baggy|KL FK PK
VOLCOM pants-yeti Yeti|2 1|stamina4 hold2 speed-1|baggy|WI IW WA
BURTON pants-matjaz Ledeni Matjaž|2 1|hold4 turn1 stamina-2|stripe|IW WI SI`,
  gloves: `
DAKINE gloves-dakine Excursion|2 1|hold3 stamina4 speed-1|x|SK LK PK
DAKINE gloves-franz Kaiser Franz|2 1|hold4 speed1 hp-1|x|YK KY RK`,
  pack: `
MAMMUT pack-mammut Trion|2 1|stamina6 hp6 pop-2|big|OK RK LK
MAMMUT pack-spilja Speleolog|2 1|stamina7 hp5 speed-1|big|OK YK KO
DEUTER pack-divljina Lovac na fotke|2 1|stamina8 hp4 speed-1|big|GK KO OK
DEUTER pack-toni Tiroler Toni|2 1|stamina8 hp3 pop-2|big|OK KO GK`,
};
const KEEP_SHAPE = ['ski', 'board', 'helmet', 'goggles', 'jacket', 'pants', 'pack', 'wing'];
export const CATALOG = [...Object.entries(rows), ...Object.entries(prizes).map((e) => [...e, true])].flatMap(([slot, text, prize = false]) => text.trim().split('\n').map((line) => {
  const [head, rank, stats, shape, paints] = line.split('|'), [, brand, id, model] = head.match(/^(.+?) ([a-z]+-[a-z]+) (.+)$/), [rarity, level] = rank.split(' ').map(Number);
  return {
    id, slot, prize, brand, model, rarity, level, name: `${brand} ${model}`, price: Math.round((PRICE[slot] * TIMES[rarity] * (1 + level * 0.02)) / 10) * 10,
    stats: Object.fromEntries(stats.split(' ').map((s) => { const [, k, n] = s.match(/^([a-z]+)(-?\d+)$/); return [k, Number(n)]; })),
    shape: KEEP_SHAPE.includes(slot) ? (shape === 'bolt' ? 'band' : shape) : null, colors: paints.split(' ').map((p) => [C[p[0]], C[p[1]]]),
  };
}));
/** Backpacks with an airbag against avalanches. */
export const AIRBAGS = ['pack-ava', 'pack-air', 'pack-elite'];
export const byId = Object.fromEntries(CATALOG.map((i) => [i.id, i]));
export const SHADES = Object.values(C);
