// Everything the shops sell. Each piece is better at something and worse at something else.
export const SLOTS = { ski: 'Skije', board: 'Snowboard', boots: 'Cipele', helmet: 'Kaciga', goggles: 'Naočale', jacket: 'Jakna', pants: 'Hlače', gloves: 'Rukavice', pack: 'Ruksak' };
export const STATS = { speed: 'Brzina', turn: 'Kontrola', pop: 'Skok', hold: 'Stabilnost', stamina: 'Stamina', hp: 'Zdravlje' };
export const RARITY = [
  { name: 'Obično', color: '#b9c2d6' }, { name: 'Rijetko', color: '#35b6ff' }, { name: 'Epsko', color: '#c46bff' }, { name: 'Elitno', color: '#ffc531' },
];
const C = { R: 0xd8202f, O: 0xff7a1a, Y: 0xffd21f, G: 0x7ac943, T: 0x12a594, S: 0x19b5e8, B: 0x1c4fa8, V: 0x7a3fd1, P: 0xff4f9a, W: 0xf4f4f4, A: 0x8c93a1, K: 0x20242e, M: 0x7a1830, N: 0x16264f, L: 0xc8f031, D: 0xc7a878, F: 0x24583c, C: 0xff6f5e, I: 0xa9dcf0 };
const PRICE = { ski: 450, board: 450, boots: 320, helmet: 260, goggles: 200, jacket: 300, pants: 230, gloves: 120, pack: 180 }, TIMES = [1, 2.2, 4, 7.5];

/** id model | rarity level | stats | shape or print | colour pairs */
const rows = {
  ski: `
ROSSIGNOL ski-allround Allround|0 1|speed2 hold3 turn-2|stripe|RW BY KG
ELAN ski-easy Easy|0 1|turn4 speed-2|clean|WG SW PW
HEAD ski-piste Piste|0 1|speed3 hold1 pop-2|split|KY RW BW
SALOMON ski-freestyle Freestyle|1 2|pop7 hold-2|splash|SP YK WV
K2 ski-tour Tour|1 3|stamina10 turn2 speed-2|peaks|FW OK IB
DYNASTAR ski-moguls Moguls|1 3|turn5 pop2 speed-2|rings|YB WR LK
HEAD ski-slalom Slalom|1 4|turn7 pop-2|bolts|WK OK TW
LINE ski-jib Jib|2 5|pop9 turn1 hold-3|checker|PY KL VS
ATOMIC ski-race Race|2 6|speed7 hold3 pop-3|bolts|RK KR WR
VOLKL ski-freeride Freeride|2 6|hold7 stamina6 turn-3|peaks|KO GN AY
NORDICA ski-carve Carve|2 7|turn8 speed2 stamina-6|stripe|RW KS WB
ARMADA ski-park Park Pro|2 7|pop7 turn3 speed-3|flames|KP YR IV
BLIZZARD ski-powder Powder|2 8|hold6 pop4 speed-3|splash|SW FY CN
FISCHER ski-worldcup Worldcup|3 9|speed9 turn4 stamina-6|bolts|YK KY WR
FACTION ski-bigair Big Air|3 10|pop11 speed2 hold-3|flames|KC LV WP
STÖCKLI ski-master Master|3 11|turn8 speed5 pop-3|clean|KR WR NW`,
  board: `
BURTON board-allround Allround|0 1|speed2 hold3 turn-2|stripe|KW TY OW
RIDE board-easy Easy|0 1|turn4 speed-2|rings|WS GK PW
NITRO board-street Street|0 1|pop4 hold-2|splash|KL RW VY
SALOMON board-freeride Freeride|1 2|speed3 hold4 turn-2|peaks|BW GK AO
ARBOR board-tour Tour|1 3|stamina10 hold2 speed-2|peaks|DF FD KD
CAPITA board-park Park|1 4|pop7 speed-2|checker|PY VG WR
NEVER SUMMER board-powder Powder|2 5|hold8 stamina4 turn-3|splash|NI SW CK
LIB TECH board-carve Carve|2 6|turn8 pop2 hold-3|flames|YV SO KP
RIDE board-speed Speed|2 7|speed7 hold3 pop-3|bolts|KR YK WB
GNU board-jib Jib|2 7|pop8 turn2 stamina-6|rings|LP OV KS
JONES board-ultra Ultra|3 9|hold7 speed4 stamina4 turn-3|peaks|KW RK NS
BURTON board-pro Pro|3 10|pop9 turn4 hold-3|clean|KY WK RK
CAPITA board-racer Racer|3 11|speed8 turn5 pop-3|bolts|WR KL SK`,
  boots: `
DALBELLO boots-comfort Comfort|0 1|stamina4 turn-1|x|WK SK PK
THIRTYTWO boots-park Park|0 1|pop2 speed-1|x|KW RK LK
SALOMON boots-flex Flex|1 2|turn4 hold-1|x|WR BW KY
DC boots-street Street|1 3|pop4 hold-1|x|KG WP DK
TECNICA boots-stiff Stiff|1 4|hold4 stamina-2|x|OK KO AK
NORDICA boots-tour Tour|2 5|stamina8 hold1 speed-1|x|FY SK YK
LANGE boots-race Race|2 6|speed4 turn1 stamina-2|x|BY RW KB
BURTON boots-pro Pro|2 7|pop4 turn1 speed-1|x|KR WK VK
ATOMIC boots-elite Elite|3 9|turn5 speed2 pop-2|x|RK KR WR`,
  helmet: `
UVEX helmet-basic Basic|0 1|hp4 speed-1|helmet|WK RK SW
SPYDER helmet-speed Speed|0 1|speed2 hp-2|helmet|RK KR WR
GIRO helmet-light Light|1 2|stamina6 turn1 hold-1|helmet|TW KG PW
THE NORTH FACE helmet-alpine Alpine|1 3|hold4 speed-1|helmet|YK KY TK
ANON helmet-bear Bear|1 3|hp6 pop1 speed-1|ears|DK KW PW
SMITH helmet-visor Visor|2 5|speed3 hold2 stamina-2|visor|KS WK NO
SALOMON helmet-park Park|2 6|pop4 hp2 turn-1|helmet|LK VY OK
POC helmet-guard Guard|2 7|hp10 speed-1|helmet|OK WO KO
SWEET PROTECTION helmet-elite Elite|3 9|hp8 hold3 pop-2|visor|KY WR RK`,
  goggles: `
UVEX goggles-basic Basic|0 1|hold2 pop-1|goggles|OK SW GK
QUIKSILVER goggles-sun Sun|0 1|stamina4 hold-1|shades|KO SK PK
OAKLEY goggles-storm Storm|1 2|turn4 pop-1|goggles|SK OK KR
DRAGON goggles-flash Flash|1 3|pop4 turn-1|goggles|LK RK VW
ANON goggles-sunset Sunset|1 4|speed3 hold1 stamina-2|goggles|PK YK GK
SMITH goggles-clear Clear|2 6|turn4 hold1 hp-2|goggles|IW SK YR
POC goggles-focus Focus|2 7|stamina6 turn2 speed-1|goggles|OW KO SO
OAKLEY goggles-elite Elite|3 9|speed3 turn4 pop-2|goggles|RK YK SK`,
  jacket: `
COLUMBIA jacket-warm Warm|0 1|stamina4 speed-1|shoulders|SN RK GF
ADIDAS jacket-park Park|0 1|pop2 hold-1|stripes|KW BW PK
QUIKSILVER jacket-wave Wave|0 1|turn2 hp-2|split|TO VY WS
THE NORTH FACE jacket-storm Storm|1 2|hold4 pop-1|shoulders|YK RK TK
VOLCOM jacket-camo Camo|1 3|pop3 hp2 speed-1|camo|FD AK PV
PATAGONIA jacket-tour Tour|1 3|stamina8 pop-1|block|CN FO IB
PICTURE jacket-chevron Chevron|1 4|turn4 hold-1|chevron|WC NY OK
SPYDER jacket-race Race|2 5|speed4 hold1 stamina-2|bolt|WR BY KO
HELLY HANSEN jacket-alpin Alpin|2 6|hp6 hold2 pop-1|band|RW NW YN
BURTON jacket-checker Checker|2 6|pop5 stamina-2|checker|KW PK LV
MAMMUT jacket-summit Summit|2 7|hold3 stamina4 speed-1|block|KR OK SK
DESCENTE jacket-team Team|3 9|speed4 turn3 hp-4|chevron|NR WK RW
KJUS jacket-elite Elite|3 10|hold4 stamina6 pop-2|fade|KY WS RK`,
  pants: `
COLUMBIA pants-warm Warm|0 1|hp4 speed-1|plain|KW AK NW
ADIDAS pants-park Park|0 1|pop2 hold-1|stripe|KW BW WK
THE NORTH FACE pants-storm Storm|1 2|hold4 turn-1|plain|KY AK OK
VOLCOM pants-baggy Baggy|1 3|pop4 speed-1|baggy|DK FY VW
PATAGONIA pants-tour Tour|1 3|stamina8 hold-1|plain|NC FO KS
SPYDER pants-race Race|2 5|speed4 turn1 stamina-2|stripe|RW KR WR
BURTON pants-camo Camo|2 6|pop4 hold1 hp-2|camo|FK AK PK
HELLY HANSEN pants-alpin Alpin|2 7|hp6 stamina4 speed-1|stripe|KR NW YK
DESCENTE pants-elite Elite|3 9|turn4 speed3 pop-2|stripe|WR KY NW`,
  gloves: `
DAKINE gloves-basic Basic|0 1|turn2 hp-2|x|KK RK SK
LEVEL gloves-park Park|0 2|pop2 turn-1|x|LK PK WK
HESTRA gloves-leather Leather|1 3|turn3 stamina2 speed-1|x|DK KD WD
SALOMON gloves-race Race|1 5|speed3 hold1 hp-2|x|RW KR BW
MAMMUT gloves-grip Grip|2 7|hold5 pop-1|x|OK KO TK`,
  pack: `
DAKINE pack-day Day|0 1|stamina4 pop-1|small|KW RK SK
BURTON pack-board Board|0 2|hold2 speed-1|small|TK PK YK
DEUTER pack-guard Guard|1 3|hp8 pop-1|small|BO RK GK
OSPREY pack-tour Tour|1 4|stamina8 turn-1|big|OK FK SN
EVOC pack-air Air|2 6|hp8 hold1 speed-1|small|KO RK LK
MAMMUT pack-elite Elite|3 9|hp6 stamina8 speed-2|big|KR WR OK`,
};
const KEEP_SHAPE = ['ski', 'board', 'helmet', 'goggles', 'jacket', 'pants', 'pack'];
export const CATALOG = Object.entries(rows).flatMap(([slot, text]) => text.trim().split('\n').map((line) => {
  const [head, rank, stats, shape, paints] = line.split('|'), [, brand, id, model] = head.match(/^(.+?) ([a-z]+-[a-z]+) (.+)$/), [rarity, level] = rank.split(' ').map(Number);
  return {
    id, slot, brand, model, rarity, level, name: `${brand} ${model}`, price: Math.round((PRICE[slot] * TIMES[rarity] * (1 + level * 0.02)) / 10) * 10,
    stats: Object.fromEntries(stats.split(' ').map((s) => { const [, k, n] = s.match(/^([a-z]+)(-?\d+)$/); return [k, Number(n)]; })),
    shape: KEEP_SHAPE.includes(slot) ? (shape === 'bolt' ? 'band' : shape) : null, colors: paints.split(' ').map((p) => [C[p[0]], C[p[1]]]),
  };
}));
export const byId = Object.fromEntries(CATALOG.map((i) => [i.id, i]));
export const SHADES = Object.values(C);
