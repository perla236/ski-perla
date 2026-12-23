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
];

/** Gondolas from mountain to mountain; people ride them both ways. World coordinates or [area, u, v]. */
export const BRIDGES = [
  { name: 'JAHORINA – KRONPLATZ', a: [null, -628, -760], b: ['jahorina', 1175, -640] },
  { name: 'KRVAVEC – KRONPLATZ', a: [null, 648, -760], b: ['krvavec', -1225, -640] },
  { name: 'JAHORINA – VOGEL', a: ['jahorina', -1170, -640], b: ['vogel', 850, -150] },
  { name: 'KRVAVEC – VOGEL', a: ['krvavec', 1235, -640], b: ['vogel', -720, -450] },
];
/** Frozen lake between the village and Vogel. */
export const LAKE = { x: 40, z: 1880, rx: 270, rz: 135, h: -7 };
/** Tracks across the shared valley: x, z, x, z, half width. */
export const VALLEY = [[-890, 1500, -330, 1469, 14], [890, 1500, 250, 1469, 14], [-90, 2170, -290, 1960, 12], [-290, 1960, -200, 1570, 12]];
/** Freeride country in the corners. */
export const WILDS = [
  { name: 'FREERIDE ŠUMA', x0: -3200, x1: -690, z0: -1700, z1: 1100 }, { name: 'DIVLJA KOTLINA', x0: 690, x1: 3200, z0: -1700, z1: 1100 },
  { name: 'OLIMPIJSKA ŠUMA', x0: -3200, x1: -450, z0: 1900, z1: 4500 }, { name: 'LAVINSKI ŽLIJEB', x0: 450, x1: 3200, z0: 1900, z1: 4500 },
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
  vogWall: ['vogel', 4.5, [392, 372], [372, 520], [345, 670], [308, 800]],
};
