// Where the mountains lie and what is on them: data only, world.js turns it into terrain.
// Each mountain has its own frame: v runs downhill, u to the left when facing downhill.
// frame: [world x of the origin, world z, quarter turns]. Kronplatz uses the world axes directly.
//
// Jahorina, Krvavec and Vogel follow the layout of the real trail maps, straightened and shrunk.

const NAMES = { green: 'zelena', blue: 'plava', red: 'crvena', black: 'crna' };
export const levelName = (l) => NAMES[l];
const run = (id, no, name, note, level, half, pitches, path, more = {}) => ({ id, no, name, note, level, half, pitches, path, ...more });

// Outlines are convex: the mountain itself, and the level strip below it.
const SIDE = [[[-1300, -1230], [-1300, 0], [-450, 1000], [450, 1000], [1300, 0], [1300, -1230]], [[-450, 900], [-450, 1130], [450, 1130], [450, 900]]];

export const AREAS = [
  {
    id: 'jahorina', name: 'JAHORINA', peak: 'OGORJELICA', frame: [-2000, 1500, 1], polys: SIDE, start: [450, -1000], finish: 1000,
    V: [-1000, -350, 330, 1000], H: [600, 405, 190, 42],
    runs: [
      run('poljice', 1, 'POLJICE', 'sunčana i široka', 'blue', 24, ['even', 'soft', 'even'], [[-1000, 1080], [-700, 960], [-350, 1010], [0, 800], [330, 710], [700, 480], [1000, 360]]),
      run('trnovo', 9, 'TRNOVO', 'kroz borovu šumu', 'blue', 23, ['soft', 'even', 'soft'], [[-1000, 840], [-700, 720], [-350, 760], [0, 570], [330, 510], [700, 330], [1000, 260]]),
      run('partizan', 8, 'PARTIZAN', 'vijuga s vrha do kraja', 'blue', 23, ['even', 'even', 'soft'], [[-1000, 600], [-700, 480], [-350, 520], [0, 350], [330, 340], [700, 200], [1000, 160]]),
      run('ogorjelica', 2, 'OGORJELICA', 'ravno s vrha', 'red', 22, ['double', 'double', 'even'], [[-1000, 330], [-600, 250], [-350, 290], [0, 170], [330, 190], [700, 80], [1000, 60]]),
      run('ogorjelica2', 3, 'OGORJELICA II', 'brza i valovita', 'red', 22, ['steps', 'late', 'steps'], [[-1000, 80], [-700, 0], [-350, 50], [0, -30], [330, 10], [700, -60], [1000, -40]]),
      run('rajska', 4, 'RAJSKA DOLINA', 'duga crvena', 'red', 22, ['late', 'double', 'even'], [[-1000, -420], [-700, -340], [-350, -390], [0, -260], [330, -230], [700, -180], [1000, -140]]),
      run('skocine', 6, 'SKOČINE', 'do dna doline', 'red', 21, ['even', 'late', 'double'], [[-1000, -660], [-700, -700], [-350, -610], [0, -640], [330, -490], [700, -310], [1000, -240]]),
      run('skocine2', 6, 'SKOČINE CRNA', 'zid iza zida', 'black', 18, ['cup', 'wall', 'late'], [[-1000, -900], [-700, -1020], [-350, -1060], [0, -900], [330, -760], [700, -460], [1000, -345]]),
      run('olimpik', 5, 'OLIMPIK', 'olimpijska, Sarajevo 1984.', 'black', 18, ['cup', 'double', 'even'], [[-1000, -170], [-600, -160], [-200, -190], [130, 0]], { to: 'rajska' }),
    ],
    lifts: [
      { name: 'POLJICE', kind: 'gondola', a: [310, 1050], b: [960, -1045] },
      { name: 'OGORJELICA', kind: 'gondola', a: [110, 1050], b: [465, -1045] },
      { name: 'SKOČINE', kind: 'chair', a: [-292, 1050], b: [-780, -1045] },
      { name: 'RAJSKA', kind: 'chair', a: [-287, -300], b: [-295, -1045] },
      { name: 'TRNOVO', kind: 'chair', a: [640, -300], b: [720, -1045] },
    ],
    huts: [['ogorjelica', -560, 1, 'KOLIBA VUČKO', '#ff9d2e'], ['trnovo', -330, -1, 'TRNOVO', '#7dff6b'], ['rajska', -40, -1, 'RAJSKA VRATA', '#ffd23f'], ['poljice', 420, 1, 'POLJANA', '#ff4f9a'], ['skocine', 560, -1, 'SKOČINE', '#19e0ff']],
    base: [['SKI & BOARD SHOP', '#19e0ff', -170], ['ĆEVABDŽINICA', '#ff9d2e', -110], ['AMBULANTA', '#ff4b4b', 120], ['PLANINSKI DOM', '#ffd23f', 180]],
    clearings: [[-1120, 1230, -1230, -960], [-450, 450, 1000, 1125]],
  },
  {
    id: 'krvavec', name: 'KRVAVEC', peak: 'VRH KRVAVCA', frame: [2000, 1500, -1], polys: SIDE, start: [-450, -1000], finish: 1000,
    V: [-1000, -350, 330, 1000], H: [600, 400, 190, 45],
    runs: [
      run('zvoh', 13, 'ZVOH', 's najvišeg vrha', 'red', 21, ['early', 'late', 'even'], [[-1000, -1190], [-700, -1110], [-350, -830], [0, -650], [330, -580], [700, -390], [1000, -300]], { H: [670, 400, 190, 45] }),
      run('krvavec', 5, 'TIHA DOLINA', 'preko bazena do dna', 'red', 21, ['double', 'steps', 'double'], [[-1000, -520], [-650, -430], [-350, -460], [0, -390], [330, -370], [700, -230], [1000, -180]]),
      run('gospinca', 2, 'GOSPINCA', 'široka, za zagrijavanje', 'blue', 24, ['even', 'soft', 'even'], [[-1000, -380], [-700, -210], [-350, -170], [0, -90], [330, -110], [700, -70], [1000, -60]]),
      run('kriska', 9, 'KRIŠKA PLANINA', 'dugi prečac s pogledom', 'blue', 22, ['soft', 'even', 'soft'], [[-1000, -240], [-700, 30], [-350, 290], [0, 420], [330, 390], [700, 240], [1000, 190]]),
      run('krzisce', 22, 'KRŽIŠČE', 'treći vrh', 'red', 20, ['steps', 'double', 'late'], [[-1000, 1070], [-700, 960], [-350, 940], [0, 790], [330, 640], [700, 400], [1000, 310]], { H: [480, 340, 180, 45] }),
      run('krzisce2', 21, 'KRŽIŠČE PLAVA', 'mirna strana', 'blue', 22, ['even', 'even', 'steps'], [[-1000, 1200], [-700, 1130], [-350, 1130], [0, 980], [330, 820], [700, 510], [1000, 415]], { H: [480, 340, 180, 45] }),
      run('zvoh2', 14, 'ZVOH CRNA', 'neuređena, puna grba', 'black', 18, ['cup', 'late', 'even'], [[-1000, -1040], [-750, -950], [-480, -890], [-200, 0]], { to: 'zvoh', H: [670, 400, 190, 45] }),
      run('njivice', 16, 'NJIVICE', 'strmo u Tihu dolinu', 'black', 17, ['cup', 'even', 'even'], [[-1000, -650], [-700, -690], [-420, -680], [-120, 0]], { to: 'krvavec' }),
      run('strma', 4, 'STRMA', 'zid iznad Gospince', 'black', 18, ['even', 'cup', 'late'], [[-330, 0], [-80, 80], [330, 110], [700, 80], [1000, 65]], { from: 'gospinca' }),
    ],
    lifts: [
      { name: 'KRVAVEC', kind: 'gondola', a: [-120, 1050], b: [-450, -1045] },
      { name: 'ZVOH', kind: 'chair', a: [-570, -230], b: [-1115, -1045] },
      { name: 'KRIŠKA', kind: 'chair', a: [250, 300], b: [-310, -1045] },
      { name: 'KRŽIŠČE', kind: 'chair', a: [250, 1050], b: [1135, -1045] },
    ],
    huts: [['krvavec', -300, 1, 'PLAŽA', '#ff4f9a'], ['kriska', 60, 1, 'KRIŠKA PLANINA', '#7dff6b'], ['gospinca', 420, 1, 'GOSPINCA', '#ffd23f'], ['zvoh', 250, -1, 'TIHA DOLINA', '#19e0ff'], ['krzisce', -260, -1, 'KRŽIŠČE', '#ff9d2e']],
    base: [['SKI & BOARD SHOP', '#19e0ff', -190], ['AMBULANTA', '#ff4b4b', 130], ['GOSTILNA', '#ff9d2e', 190]],
    clearings: [[-1300, -960, -1230, -960], [-760, -150, -1230, -960], [1000, 1300, -1230, -960], [-450, 450, 1000, 1125]],
  },
  {
    id: 'vogel', name: 'VOGEL', peak: 'ŠIJA', frame: [0, 3250, 2], polys: [[[-1100, -1230], [-1100, -50], [-450, 1000], [450, 1000], [1100, -50], [1100, -1230]], [[-450, 900], [-450, 1100], [450, 1100], [450, 900]]], start: [0, -1000], finish: 1000,
    V: [-1000, -450, 150, 1000], H: [690, 520, 385, 14],
    runs: [
      run('graben', 13, 'ŽAGARJEV GRABEN', 'uska, od vrha do jezera', 'red', 18, ['even', 'even', 'double'], [[-1000, 60], [-750, 230], [-450, 330], [-150, 500], [150, 640], [380, 380], [600, 590], [820, 300], [1000, 100]]),
      run('orlove', 4, 'ORLOVE GLAVE', 'široka, za trikove', 'blue', 27, ['even', 'steps', 'even'], [[-1000, -60], [-780, -260], [-450, -340], [-150, -180], [80, 130], [300, 0]], { to: 'graben' }),
      run('konta', 5, 'KONTA', 'oko istočnog grebena', 'red', 21, ['double', 'steps', 'even'], [[-1000, -180], [-780, -470], [-550, -580], [-300, -430], [-80, 0]], { to: 'orlove' }),
      run('zadnji', 10, 'ZADNJI VOGEL', 'strmo u kotlinu', 'red', 21, ['late', 'double', 'even'], [[-1000, 180], [-700, 450], [-450, 660], [-150, 740], [130, 0]], { to: 'graben' }),
    ],
    lifts: [
      { name: 'VOGEL', kind: 'gondola', a: [20, 1050], b: [-120, 150] },
      { name: 'ORLOVE GLAVE', kind: 'chair', a: [-210, 110], b: [0, -1045] },
      { name: 'ZADNJI VOGEL', kind: 'gondola', a: [815, 60], b: [250, -1045] },
    ],
    huts: [['orlove', -420, 1, 'ORLOVE GLAVE', '#ff9d2e'], ['zadnji', -100, 1, 'ZADNJI VOGEL', '#7dff6b'], ['orlove', -20, -1, 'RJAVA SKALA', '#ffd23f'], ['graben', 500, -1, 'GRABEN', '#ff4f9a']],
    base: [['SKI & BOARD SHOP', '#19e0ff', -110], ['AMBULANTA', '#ff4b4b', -170], ['RIBIČ', '#ff9d2e', 180]],
    clearings: [[-330, 330, -1230, -960], [-300, 300, 1000, 1095]],
  },
  // Nassfeld and Sillian: numbers, names, grades and who lies next to whom come from the real trail maps
  // (map data © OpenStreetMap contributors), turned so that downhill is south, straightened and shrunk.
  {
    id: 'nassfeld', name: 'NASSFELD', peak: 'MADRITSCHEN', frame: [-1500, 6460, 0], polys: [[[-1400, -1630], [-1400, 250], [-450, 1360], [450, 1360], [1400, 250], [1400, -1630]], [[-450, 1250], [-450, 1490], [450, 1490], [450, 1250]]], start: [300, -1400], finish: 1360,
    V: [-1400, -700, 0, 690, 1360], H: [640, 480, 320, 165, 0],
    runs: [
      run('carnia', 80, 'CARNIA', 'najduža, sve do Tröpolacha', 'red', 23, ['even', 'steps', 'even', 'soft'], [[-1400, 1230], [-1050, 1270], [-700, 1240], [-350, 1150], [0, 1040], [350, 880], [690, 640], [1050, 330], [1360, 120]], { H: [655, 490, 320, 165, 0] }),
      run('leitern', 51, 'LEITERN', 'preko Sonnleitna u dolinu', 'red', 22, ['double', 'even', 'steps', 'double'], [[-1400, 390], [-1050, 340], [-700, 330], [-350, 300], [0, 270], [350, 230], [690, 180], [1050, 60], [1360, -20]]),
      run('trogkofel', 75, 'TROGKOFEL', 'najteža, 600 metara pada', 'black', 19, ['wall', 'cup', 'even', 'even'], [[-1400, 1010], [-1050, 1060], [-700, 1000], [-350, 900], [0, 870], [340, 0]], { to: 'carnia', H: [670, 490, 320, 165, 0] }),
      run('schnittlauch', 70, 'SCHNITTLAUCHKOFEL', 'dugi luk do Rastla', 'red', 21, ['late', 'double', 'even', 'even'], [[-1400, 840], [-1050, 830], [-700, 790], [-350, 750], [150, 0]], { to: 'trogkofel', H: [660, 485, 320, 165, 0] }),
      run('scheibel', 63, 'SCHEIBELBODEN', 'brza ispod grebena', 'red', 21, ['double', 'steps', 'even', 'even'], [[-1400, 560], [-1050, 640], [-700, 600], [-350, 530], [0, 460], [330, 0]], { to: 'leitern' }),
      run('hohe', 62, 'HOHE HÖHE', 'neuređena, puna grba', 'black', 15, ['cup', 'even', 'even', 'even'], [[-1270, 0], [-1000, 480], [-750, 460], [-470, 0]], { from: 'scheibel', to: 'scheibel' }),
      run('tressdorfer', 50, 'TRESSDORFER ALM', 'od vrha do planine', 'red', 23, ['steps', 'even', 'late', 'even'], [[-1400, 250], [-1050, 170], [-700, 175], [-350, 130], [0, 90], [300, 110], [600, 0]], { to: 'leitern' }),
      run('troegl', 40, 'TRÖGL', 'do Sonnenalpe', 'red', 22, ['even', 'double', 'late', 'even'], [[-1400, 130], [-1050, 10], [-700, -20], [-350, -70], [-20, -90], [260, 0]], { to: 'tressdorfer' }),
      run('fis', 1, 'FIS', 'utrka s Gartnerkofela', 'red', 22, ['late', 'double', 'even', 'even'], [[-1400, -980], [-1050, -960], [-700, -900], [-350, -810], [0, -640], [280, -380], [560, 0]], { to: 'leitern', H: [630, 480, 320, 165, 0] }),
      run('laerchen', 23, 'LÄRCHENBODEN', 'lagana, kroz ariše', 'red', 23, ['soft', 'steps', 'even', 'even'], [[-1400, 10], [-1050, -150], [-700, -200], [-350, -240], [0, -330], [330, 0]], { to: 'fis' }),
      run('familien', 4, 'FAMILIEN', 'široka i mirna', 'blue', 26, ['soft', 'even', 'even', 'even'], [[-1400, -850], [-1050, -770], [-700, -690], [-350, -590], [120, 0]], { to: 'laerchen', H: [620, 475, 320, 165, 0] }),
      run('wulfenia', 2, 'WULFENIA', 'uz vučnicu, za početnike', 'blue', 21, ['even', 'soft', 'even', 'even'], [[-830, 0], [-600, -385], [-420, -370], [-170, 0]], { from: 'familien', to: 'familien' }),
      run('watschiger', 3, 'WATSCHIGER ALM', 'kratka i strma', 'red', 19, ['even', 'late', 'even', 'even'], [[-990, 0], [-740, -1070], [-480, -1010], [-190, 0]], { from: 'fis', to: 'fis' }),
      run('garnitzen', 7, 'GARNITZEN', 'iza Gartnerkofela', 'red', 21, ['steps', 'even', 'even', 'even'], [[-1400, -1130], [-1050, -1230], [-700, -1250], [-350, -1160], [0, -930], [260, 0]], { to: 'fis', H: [630, 480, 320, 165, 0] }),
      run('slalom', 81, 'SLALOM', 'zadnji zid iznad sela', 'red', 19, ['even', 'even', 'even', 'double'], [[780, 0], [1000, -90], [1200, -150], [1360, -130]], { from: 'leitern' }),
    ],
    lifts: [
      { name: 'MILLENNIUM I', kind: 'gondola', a: [55, 1410], b: [290, 745] },
      { name: 'MILLENNIUM II', kind: 'gondola', a: [330, 640], b: [195, 40] },
      { name: 'MILLENNIUM III', kind: 'gondola', a: [185, -60], b: [320, -1445] },
      { name: 'TROGKOFEL', kind: 'gondola', a: [955, 20], b: [1120, -1445] },
      { name: 'GARTNERKOFEL', kind: 'gondola', a: [-500, 60], b: [-915, -1445] },
      { name: 'TRÖGL', kind: 'chair', a: [5, 40], b: [190, -1445] },
      { name: 'MADRITSCHEN', kind: 'chair', a: [-210, 40], b: [70, -1445] },
      { name: 'SONNLEITN', kind: 'chair', a: [420, 610], b: [400, -640] },
      { name: 'RUDNIGSATTEL', kind: 'chair', a: [620, -60], b: [700, -1445] },
      { name: 'LA PRIMA', kind: 'chair', a: [-1090, 60], b: [-1230, -1445] },
      { name: 'WATSCHIGER ALM', kind: 'tbar', a: [-478, -290], b: [-530, -665] },
      { name: 'KANONENROHR', kind: 'tbar', a: [-155, -330], b: [-90, -830] },
      { name: 'BABYLIFT', kind: 'plate', a: [-270, 1330], b: [-290, 1150] },
    ],
    huts: [['laerchen', -60, 1, 'KOFELALM', '#ff9d2e'], ['tressdorfer', -90, 1, 'TRESSDORFER ALM', '#ffd23f'], ['fis', -30, -1, 'GARNITZENALM', '#7dff6b'], ['trogkofel', -150, -1, 'RASTL', '#ff4f9a'], ['leitern', 640, -1, 'SCHLANITZER ALM', '#19e0ff'], ['familien', -420, 1, 'WATSCHIGER ALM', '#ff9d2e']],
    base: [['SKI & BOARD SHOP', '#19e0ff', -180], ['AMBULANTA', '#ff4b4b', 150], ['GAILTALER STUBE', '#ff9d2e', 200]],
    clearings: [[-1400, 1400, -1630, -1365], [-450, 450, 1360, 1485]],
  },
  {
    id: 'sillian', name: 'SILLIAN', peak: 'THURNTALER', frame: [1150, 6790, 0], polys: [[[-900, -1330], [-900, 0], [-400, 1030], [400, 1030], [900, 0], [900, -1330]], [[-400, 930], [-400, 1160], [400, 1160], [400, 930]]], start: [80, -1100], finish: 1030,
    V: [-1100, -480, 90, 1030], H: [655, 470, 300, 6],
    runs: [
      run('talabfahrt', 1, 'TALABFAHRT', 'skoro pet kilometara do Silliana', 'red', 22, ['even', 'steps', 'double'], [[-1100, -300], [-800, -420], [-480, -390], [-200, -440], [90, -360], [400, -420], [700, -270], [1030, -110]]),
      run('gipfel', 5, 'GIPFEL', 's vrha Thurntalera', 'red', 23, ['double', 'even', 'steps'], [[-1100, 180], [-800, 270], [-480, 330], [-200, 330], [90, 240], [400, 110], [700, 50], [1030, 20]]),
      run('kamm', 11, 'KAMM', 'uska, po hrptu', 'black', 17, ['even', 'cup', 'even'], [[-600, 0], [-350, -590], [-100, -620], [170, 0]], { from: 'talabfahrt', to: 'talabfahrt' }),
      run('familie', 3, 'FAMILIENABFAHRT', 'mirna vijuga', 'blue', 24, ['soft', 'even', 'even'], [[-1100, -140], [-800, -210], [-480, -212], [-200, -205], [75, 0]], { to: 'talabfahrt' }),
      run('gadein', 2, 'GADEIN', 'uz vučnicu', 'red', 19, ['even', 'even', 'even'], [[-850, 0], [-600, -28], [-400, -20], [-130, 0]], { from: 'familie', to: 'familie' }),
      run('skiweg', 8, 'SKIWEG', 'široki put kroz šumu', 'blue', 18, ['even', 'steps', 'soft'], [[-290, 0], [-60, -60], [180, -40], [420, -110], [660, 0]], { from: 'familie', to: 'talabfahrt' }),
      run('thurntaler', 4, 'THURNTALER', 'brza i valovita', 'red', 22, ['steps', 'double', 'even'], [[-1100, 10], [-800, 70], [-480, 100], [-200, 110], [160, 0]], { to: 'gipfel' }),
      run('gipfel2', 51, 'GIPFEL II', 'sunčana strana', 'red', 20, ['late', 'even', 'even'], [[-1100, 350], [-800, 500], [-480, 560], [-200, 500], [40, 0]], { to: 'gipfel', H: [645, 470, 300, 6] }),
      run('ausser', 6, 'AUSSERVILLGRATEN', 'druga strana planine', 'red', 21, ['even', 'even', 'double'], [[-290, 0], [0, 610], [300, 560], [600, 370], [850, 230], [1030, 170]], { from: 'gipfel2' }),
      run('dorf', 7, 'SKIROUTE DORF', 'neuređena, kroz šumu', 'black', 16, ['even', 'even', 'double'], [[250, 0], [430, 670], [620, 540], [870, 0]], { from: 'ausser', to: 'ausser' }),
    ],
    lifts: [
      { name: 'THURNTALER I', kind: 'gondola', a: [-50, 1080], b: [-230, 330] },
      { name: 'THURNTALER II', kind: 'gondola', a: [-170, 170], b: [30, -560] },
      { name: 'THURNTALER 6ER', kind: 'chair', a: [220, -170], b: [95, -1145] },
      { name: 'GADEIN', kind: 'chair', a: [-320, -120], b: [-220, -1145] },
      { name: 'AUSSERVILLGRATEN', kind: 'chair', a: [270, 1080], b: [430, -330] },
      { name: 'GADEIN II', kind: 'tbar', a: [-128, -310], b: [-112, -640] },
      { name: 'ÜBUNGSLIFT', kind: 'plate', a: [-270, 1010], b: [-340, 850] },
    ],
    huts: [['familie', -560, -1, 'GADEIN', '#ff9d2e'], ['gipfel', -230, 1, 'THURNTALER RAST', '#ffd23f'], ['ausser', 420, 1, 'PISTENTREFF', '#ff4f9a'], ['talabfahrt', 330, -1, 'MITTELSTATION', '#7dff6b']],
    base: [['SKI & BOARD SHOP', '#19e0ff', -190], ['AMBULANTA', '#ff4b4b', 130], ['SILLIANER STUBE', '#ff9d2e', 190]],
    clearings: [[-520, 620, -1330, -1065], [-400, 400, 1030, 1155]],
  },
];
export const DRAGS = ['tbar', 'plate']; // lifts that pull people over the snow

/** Gondolas from mountain to mountain; people ride them both ways. World coordinates or [area, u, v]. */
export const BRIDGES = [
  { name: 'JAHORINA – KRONPLATZ', a: [null, -628, -760], b: ['jahorina', 1175, -640] },
  { name: 'KRVAVEC – KRONPLATZ', a: [null, 648, -760], b: ['krvavec', -1225, -640] },
  { name: 'JAHORINA – VOGEL', a: ['jahorina', -1170, -640], b: ['vogel', 850, -150] },
  { name: 'KRVAVEC – VOGEL', a: ['krvavec', 1235, -640], b: ['vogel', -720, -450] },
  { name: 'VOGEL – NASSFELD', a: ['vogel', 130, -1130], b: ['nassfeld', 560, -1540] },
  { name: 'NASSFELD – SILLIAN', a: ['nassfeld', 1365, -1180], b: ['sillian', -620, -1000] },
];
/** Frozen lake between the village and Vogel. */
export const LAKE = { x: 40, z: 1880, rx: 270, rz: 135, h: -7 };
/** Tracks across the shared valley: x, z, x, z, half width. */
export const VALLEY = [[-890, 1500, -330, 1469, 14], [890, 1500, 250, 1469, 14], [-90, 2170, -290, 1960, 12], [-290, 1960, -200, 1570, 12], [-1060, 7885, 760, 7885, 14]];
/** Freeride country in the corners. */
export const WILDS = [
  { name: 'FREERIDE ŠUMA', x0: -3200, x1: -690, z0: -1700, z1: 1100 }, { name: 'DIVLJA KOTLINA', x0: 690, x1: 3200, z0: -1700, z1: 1100 },
  { name: 'OLIMPIJSKA ŠUMA', x0: -3200, x1: -450, z0: 1900, z1: 4500 }, { name: 'LAVINSKI ŽLIJEB', x0: 450, x1: 3200, z0: 1900, z1: 4500 },
  { name: 'KARNIJSKI GREBEN', x0: 2050, x1: 3200, z0: 4500, z1: 8100 },
];
/** Packed tracks cut through the forest for the mass races: half width, then u, v of each corner in the frame of the mountain (null: Kronplatz, which is the world). */
export const TRACKS = {
  kronBench: [null, 8, [20, -830], [-90, -780], [-215, -735], [-190, -690]], kronPark: [null, 8, [-226, 0], [-196, 62], [-180, 110]], kronOut: [null, 8, [-172, 650], [-120, 700], [-10, 735], [45, 790]],
  toLake: [null, 8, [-8, 1650], [-2, 1780]], westGate: [null, 8, [-330, 1469], [-268, 1530], [-240, 1590], [-222, 1650]], eastGate: [null, 8, [250, 1469], [165, 1480], [150, 1540], [150, 1690], [135, 1790]], shoreWest: [null, 8, [-236, 1750], [-226, 1810], [-205, 1880]], shoreSouth: [null, 9, [-185, 2070], [-236, 1992], [-205, 1925], [-120, 1890]], vogStart: ['vogel', 8, [345, 200], [385, 360]],
  kaosLink: ['jahorina', 10, [45, -350], [-60, -290], [-188, -200]],
  // Shortcuts: narrower, straighter, and with trees close by.
  kronForest: [null, 4, [14, -905], [-70, -790], [-150, -690], [-184, -600]],
  kronGully: [null, 4, [-232, -505], [-232, -380], [-222, -230], [-228, -45]],
  jahForest: ['jahorina', 4, [-2, -640], [-80, -470], [-165, -290], [-190, -170]],
  jahField: [null, 4.5, [-770, 1494], [-640, 1545], [-480, 1650], [-330, 1770], [-215, 1850]],
  krvForest: ['krvavec', 4, [-198, -650], [-110, -470], [-20, -320], [62, -130]],
  krvField: [null, 4.5, [770, 1494], [640, 1545], [480, 1650], [350, 1750], [240, 1820]],
  nasLink: ['nassfeld', 10, [338, -985], [385, -920], [470, -860], [605, -770]], silLink: ['sillian', 10, [282, -755], [350, -695], [440, -645], [556, -580]],
  nasForest: ['nassfeld', 4, [338, -945], [392, -760], [450, -560], [506, -400], [522, -310]], silForest: ['sillian', 4, [350, -695], [390, -600], [418, -500], [400, -330], [384, -170], [345, -60], [262, 30]],
  vogWall: ['vogel', 4.5, [392, 372], [372, 520], [345, 670], [308, 800]],
};
