// node r2-floor-plan.mjs  ->  shots/r2-floor-plan.png (1600x1000)
// A MOCK-UP drawing of one underground floor, seen from above. Nothing here is part of the game.
// Every depth, distance and rule shown is a placeholder from the round-two design notes.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(HERE, '../../../../package.json'));
const { chromium } = require('@playwright/test');

/** Runs inside the page: builds one SVG and returns layout checks. */
function draw() {
  const W = 1600, H = 1000;
  const C = 10;                       // pixels per 4 m square
  const MX = 16, MY = 84;             // map origin
  const COLS = 122, ROWS = 90;        // 488 m x 360 m
  const FONT = "'Segoe UI', system-ui, sans-serif";
  const INK = '#08090c';
  const COL = {
    rock: '#22252d', hatch: '#474d5c', floor: '#cbc2ad', noair: '#b9897a', junction: '#58c9b0',
    pillar: '#4b505d', ore: '#e8842c', oreHi: '#ffd08a', ice: '#9fe4ff', find: '#d58cff',
    shaft: '#c9d2e3', plan: '#69b4ff', reach: '#5fe0c4', door: '#c9d2e3',
  };

  const px = (c) => MX + c * C, py = (r) => MY + r * C;
  const key = (c, r) => r * COLS + c;
  const inMap = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
  let seed = 7;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  // ---------------------------------------------------------------- the floor itself
  const dug = new Uint8Array(COLS * ROWS);
  const pillar = new Uint8Array(COLS * ROWS);
  const junction = new Uint8Array(COLS * ROWS);
  const plan = new Uint8Array(COLS * ROWS);
  const ore = new Uint8Array(COLS * ROWS);
  const ice = new Uint8Array(COLS * ROWS);

  const segDist = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  };
  const stroke = (pts, w, into = dug) => {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      for (let i = 0; i + 1 < pts.length; i++) {
        if (segDist(c + 0.5, r + 0.5, ...pts[i], ...pts[i + 1]) <= w / 2) { into[key(c, r)] = 1; break; }
      }
    }
  };
  const inPoly = (x, y, p) => {
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    }
    return inside;
  };
  const hall = (p, ragged = 0.2, into = dug) => {
    const own = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (inPoly(c + 0.5, r + 0.5, p)) own.push([c, r]);
    for (const [c, r] of own) into[key(c, r)] = 1;
    // a few squares more, the way a hand-drawn edge comes out
    for (const [c, r] of own) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (inMap(c + dc, r + dr) && !into[key(c + dc, r + dr)] && rnd() < ragged * 0.5) into[key(c + dc, r + dr)] = 1;
    }
  };

  // the big hall (upper left), left with pillars standing
  hall([[28, 22], [35, 18], [41, 20], [46, 21], [49, 27], [45, 31], [46, 34], [40, 36], [37, 41], [29, 39], [23, 34], [26, 29], [24, 26]], 0.35);
  // the wide haul run to the east, then down the right-hand side
  stroke([[57, 44], [64, 42], [68, 36], [74, 33], [86, 32.5], [90, 25], [96, 20], [107, 19], [113, 23], [114, 32], [111, 37], [111, 45], [115, 49], [114, 55]], 2.3);
  // side cuts off the haul run
  stroke([[94, 21], [93, 15], [87, 12]], 1.6);
  stroke([[111, 44], [104, 44], [102, 41]], 1.6);
  // a side room off the haul run
  stroke([[77, 33], [77, 28]], 1.8);
  hall([[72, 23], [77, 21], [83, 23], [83, 26], [79, 28], [73, 28]], 0.35);
  // worked-out ore chamber at the far end
  hall([[108, 54], [114, 53], [119, 57], [118, 62], [120, 66], [113, 69], [109, 65], [103, 66], [102, 60], [107, 58]], 0.4);
  // junction room to the big hall, shaft 1 to the big hall
  stroke([[52, 43], [47, 41], [45.5, 36], [42, 33]], 2.3);
  stroke([[34.5, 48], [35, 43], [33, 39]], 1.6);
  // junction room to shaft 1
  stroke([[51, 46], [45, 46.5], [41, 49.5], [35.5, 49.5]], 2.3);
  // west run from shaft 1, with a small store cut off it
  stroke([[33, 50], [24, 50], [21, 54], [12, 54], [8, 58], [6, 64]], 1.6);
  stroke([[25, 50], [23.5, 45]], 1.5);
  hall([[20, 41], [25, 40], [26, 45], [21, 46]], 0.3);
  // junction room to the south-west hall, with a short link back to shaft 1
  stroke([[51, 49], [45, 55], [42, 60], [36, 63], [32, 66]], 2.0);
  hall([[24, 63], [30, 61], [36, 64], [37, 69], [32, 71], [33, 75], [26, 76], [21, 72], [25, 69]], 0.4);
  // a crooked little room below the shaft 1 tunnel
  stroke([[40, 49], [39, 53]], 1.6);
  hall([[36, 52], [41, 52], [41, 54], [44, 54], [43, 57], [37, 57]], 0.2);
  // junction room to shaft 2
  stroke([[56, 49], [57, 56], [62, 59], [64.5, 63], [64.5, 67]], 2.3);
  // short cut west of shaft 2
  stroke([[63, 69], [58, 73], [52, 73]], 1.6);
  // east from shaft 2 to the ice
  stroke([[66, 69], [73, 69.5], [79, 73.5], [84, 76.5], [92, 76]], 2.1);
  stroke([[86, 77], [85, 83], [80, 85]], 1.5);
  hall([[91, 73], [95, 71], [100, 74], [99, 78], [103, 80], [97, 82], [93, 80], [90, 79]], 0.35);

  // junction room
  hall([[50.5, 42], [55, 41], [58, 43.5], [59.5, 47], [56, 51], [52, 50], [49, 47.5], [49, 44]], 0, junction);
  for (let i = 0; i < dug.length; i++) if (junction[i]) dug[i] = 1;

  // single crumbs of rock left between two strokes would read as tiny pillars: dig them out
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    if (!dug[key(c, r)] && dug[key(c - 1, r)] && dug[key(c + 1, r)] && dug[key(c, r - 1)] && dug[key(c, r + 1)]) dug[key(c, r)] = 1;
  }

  // shaft stations, 3 x 3 squares (12 m)
  const shafts = [{ c: 33, r: 48 }, { c: 63, r: 67 }];
  for (const s of shafts) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) dug[key(s.c + c, s.r + r)] = 1;

  // pillars: rock left standing in the big hall
  for (const [c, r, w, h] of [[30, 25, 3, 3], [37, 22, 3, 3], [43, 27, 3, 2], [28, 32, 2, 3], [35, 29, 3, 3], [40, 30, 2, 2], [33, 36, 3, 2]]) {
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (dug[key(x, y)]) { dug[key(x, y)] = 0; pillar[key(x, y)] = 1; }
  }

  // the tunnel being drawn right now, toward the find
  stroke([[72, 34], [74, 40], [80, 43], [82, 48], [86, 50]], 1.6, plan);
  for (let i = 0; i < dug.length; i++) if (dug[i]) plan[i] = 0;

  // ore and ice, still in the rock
  const cluster = (into, list, p = 0.78) => {
    for (const [cx, cy, rx, ry] of list) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const d = ((c + 0.5 - cx) / rx) ** 2 + ((r + 0.5 - cy) / ry) ** 2;
      if (d <= 1 && !dug[key(c, r)] && !pillar[key(c, r)] && !plan[key(c, r)] && rnd() < p) into[key(c, r)] = 1;
    }
  };
  cluster(ore, [[64, 15, 4, 3], [69, 13, 4, 2.6], [75, 11.5, 4.5, 2.4], [80, 9, 3, 2.2]]);       // the upper ore band
  cluster(ore, [[121, 58, 3, 6], [105, 70, 4.5, 2.5], [112, 72, 4, 2.5], [101, 57.5, 2.5, 3]]);         // round the far chamber
  cluster(ore, [[103, 11, 4, 2.4]]);
  cluster(ore, [[2.5, 62, 3, 3.5], [10, 63.5, 3, 2]]);
  cluster(ice, [[97, 86, 6, 3], [104, 84, 3.5, 3], [91, 85, 3, 2.4], [106, 77, 3, 3.5]]);

  // ---------------------------------------------------------------- distances along the tunnels
  const walk = (sources) => {
    const d = new Float64Array(COLS * ROWS).fill(Infinity);
    const q = [];
    for (const [c, r] of sources) { d[key(c, r)] = 0; q.push([0, c, r]); }
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i;
      const [dist, c, r] = q.splice(bi, 1)[0];
      if (dist > d[key(c, r)]) continue;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc, nr = r + dr;
        if ((!dc && !dr) || !inMap(nc, nr) || !dug[key(nc, nr)]) continue;
        if (dc && dr && !dug[key(c, nr)] && !dug[key(nc, r)]) continue;
        const nd = dist + (dc && dr ? Math.SQRT2 : 1);
        if (nd < d[key(nc, nr)]) { d[key(nc, nr)] = nd; q.push([nd, nc, nr]); }
      }
    }
    return d;
  };
  const JC = { x: 54, y: 46 };        // middle of the junction room
  const REACH = 40;                   // squares = 160 m
  const fromShaft = walk(shafts.map((s) => [s.c + 1, s.r + 1]));
  const fromJunction = walk([[JC.x, JC.y]]);
  const noAir = (c, r) => dug[key(c, r)] && Math.hypot(c + 0.5 - JC.x, r + 0.5 - JC.y) > REACH;
  /** The dug square in a box whose walk to the nearest shaft is closest to `metres`. */
  const at = (metres, c0, r0, c1, r1) => {
    let best = null;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!dug[key(c, r)]) continue;
      const e = Math.abs(fromShaft[key(c, r)] * 4 - metres);
      if (!best || e < best.e) best = { e, c, r, m: fromShaft[key(c, r)] * 4 };
    }
    return best;
  };

  // ---------------------------------------------------------------- drawing
  const out = [];
  const add = (s) => out.push(s);
  const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const line = (x1, y1, x2, y2, col, w = 1, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" ${extra}/>`;
  const measure = document.createElement('canvas').getContext('2d');
  const tw = (s, size, weight = 400) => { measure.font = `${weight} ${size}px ${FONT}`; return measure.measureText(s).width; };
  const text = (x, y, s, size, { fill = '#eef1f6', weight = 400, anchor = 'start', extra = '' } = {}) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" ${extra}>${s}</text>`;

  const oreCell = (x, y) => rect(x + 0.5, y + 0.5, 9, 9, COL.ore, `stroke="${INK}" stroke-width="1"`) + rect(x + 2.5, y + 2.5, 3, 3, COL.oreHi);
  const iceCell = (x, y) => rect(x + 0.5, y + 0.5, 9, 9, COL.ice, `stroke="${INK}" stroke-width="1"`) + line(x + 2, y + 6, x + 6, y + 2, '#ffffff', 1.6);
  const diamond = (x, y, s) => `<path d="M${x} ${y - s}L${x + s} ${y}L${x} ${y + s}L${x - s} ${y}Z" fill="${COL.find}" stroke="${INK}" stroke-width="3"/>`
    + `<path d="M${x} ${y - s * 0.45}L${x + s * 0.45} ${y}L${x} ${y + s * 0.45}L${x - s * 0.45} ${y}Z" fill="#ffffff"/>`;
  const shaftMark = (x, y, k = 1) => rect(x - 13 * k, y - 13 * k, 26 * k, 26 * k, COL.shaft, `stroke="${INK}" stroke-width="3"`)
    + line(x - 10 * k, y - 10 * k, x + 10 * k, y + 10 * k, INK, 2.5) + line(x + 10 * k, y - 10 * k, x - 10 * k, y + 10 * k, INK, 2.5);
  const clearRing = (x, y, rad) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="none" stroke="${INK}" stroke-width="5"/>`
    + `<circle cx="${x}" cy="${y}" r="${rad}" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-dasharray="6 4"/>`;
  const house = (x, y, k) => `<path d="M${x - 11 * k} ${y - 1 * k}L${x} ${y - 11 * k}L${x + 11 * k} ${y - 1 * k}L${x + 8 * k} ${y - 1 * k}L${x + 8 * k} ${y + 9 * k}L${x - 8 * k} ${y + 9 * k}L${x - 8 * k} ${y - 1 * k}Z" fill="#8ff5de"/>`
    + rect(x - 2.5 * k, y + 2 * k, 5 * k, 7 * k, '#0f3d35');
  const door = (x, y, deg) => `<g transform="translate(${x} ${y}) rotate(${deg})">`
    + rect(-6, -18, 12, 36, COL.door, `stroke="${INK}" stroke-width="3"`)
    + [-12, -2, 8].map((o) => `<path d="M-5 ${o + 6}L5 ${o - 2}L5 ${o + 3}L-5 ${o + 11}Z" fill="${INK}"/>`).join('') + '</g>';

  add(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`);
  add(`<defs>
    <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="9" height="9" fill="${COL.rock}"/><line x1="0" y1="0" x2="0" y2="9" stroke="${COL.hatch}" stroke-width="2.6"/>
    </pattern>
    <pattern id="column" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="7" height="7" fill="#656c7d"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8c93a5" stroke-width="2.4"/>
    </pattern>
    <clipPath id="map"><rect x="${MX}" y="${MY}" width="${COLS * C}" height="${ROWS * C}"/></clipPath>
  </defs>`);
  add(rect(0, 0, W, H, '#101218'));

  // map: rock, faint 4 m grid
  add(`<g clip-path="url(#map)">`);
  add(rect(MX, MY, COLS * C, ROWS * C, 'url(#hatch)'));
  for (let c = 0; c <= COLS; c++) add(line(px(c), MY, px(c), py(ROWS), 'rgba(255,255,255,0.045)'));
  for (let r = 0; r <= ROWS; r++) add(line(MX, py(r), px(COLS), py(r), 'rgba(255,255,255,0.045)'));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (ore[key(c, r)]) add(oreCell(px(c), py(r)));
    if (ice[key(c, r)]) add(iceCell(px(c), py(r)));
  }
  // dug floor
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!dug[key(c, r)]) continue;
    const fill = junction[key(c, r)] ? COL.junction : noAir(c, r) ? COL.noair : COL.floor;
    add(rect(px(c), py(r), C, C, fill, 'shape-rendering="crispEdges"'));
    add(rect(px(c) + 0.5, py(r) + 0.5, C - 1, C - 1, 'none', 'stroke="rgba(30,20,10,0.16)" stroke-width="1"'));
  }
  // cel wall shadow along the top and left of every opening
  const solid = (c, r) => !inMap(c, r) || !dug[key(c, r)];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (solid(c, r)) continue;
    if (solid(c, r - 1)) add(rect(px(c), py(r), C, 4, 'rgba(20,14,8,0.34)'));
    if (solid(c - 1, r)) add(rect(px(c), py(r), 4, C, 'rgba(20,14,8,0.22)'));
  }
  // pillars
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!pillar[key(c, r)]) continue;
    add(rect(px(c), py(r), C, C, 'url(#column)', 'shape-rendering="crispEdges"'));
  }
  // ink line round every opening
  let ink = '';
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (solid(c, r)) continue;
    if (solid(c, r - 1)) ink += `M${px(c) - 1} ${py(r)}h${C + 2}`;
    if (solid(c, r + 1)) ink += `M${px(c) - 1} ${py(r + 1)}h${C + 2}`;
    if (solid(c - 1, r)) ink += `M${px(c)} ${py(r) - 1}v${C + 2}`;
    if (solid(c + 1, r)) ink += `M${px(c + 1)} ${py(r) - 1}v${C + 2}`;
  }
  add(`<path d="${ink}" fill="none" stroke="${INK}" stroke-width="3"/>`);
  // drawn, not dug yet
  let edge = '';
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!plan[key(c, r)]) continue;
    add(rect(px(c), py(r), C, C, 'rgba(105,180,255,0.42)', 'stroke="rgba(190,225,255,0.45)" stroke-width="1"'));
    const open = (a, b) => inMap(a, b) && (plan[key(a, b)] || dug[key(a, b)]);
    if (!open(c, r - 1)) edge += `M${px(c)} ${py(r)}h${C}`;
    if (!open(c, r + 1)) edge += `M${px(c)} ${py(r + 1)}h${C}`;
    if (!open(c - 1, r)) edge += `M${px(c)} ${py(r)}v${C}`;
    if (!open(c + 1, r)) edge += `M${px(c + 1)} ${py(r)}v${C}`;
  }
  add(`<path d="${edge}" fill="none" stroke="#bfe0ff" stroke-width="2" stroke-dasharray="5 3"/>`);

  // junction reach: 160 m
  add(`<circle cx="${px(JC.x)}" cy="${py(JC.y)}" r="${REACH * C}" fill="rgba(95,224,196,0.045)" stroke="${INK}" stroke-width="6" stroke-opacity="0.6"/>`);
  add(`<circle cx="${px(JC.x)}" cy="${py(JC.y)}" r="${REACH * C}" fill="none" stroke="${COL.reach}" stroke-width="3" stroke-dasharray="14 9"/>`);
  // junction room badge
  add(`<circle cx="${px(JC.x)}" cy="${py(JC.y)}" r="19" fill="#0f3d35" stroke="${INK}" stroke-width="3"/>`);
  add(house(px(JC.x), py(JC.y), 1));
  // shafts
  const sp = shafts.map((s) => ({ x: px(s.c + 1.5), y: py(s.r + 1.5) }));
  for (const s of sp) { add(clearRing(s.x, s.y, 29)); add(shaftMark(s.x, s.y, 0.95)); }
  // bulkhead door across the ice tunnel
  const D = { x: px(76.5), y: py(72) };
  add(door(D.x, D.y, 34));
  // unexplained find
  const F = { x: px(89), y: py(50.5) };
  add(`<circle cx="${F.x}" cy="${F.y}" r="27" fill="rgba(213,140,255,0.16)" stroke="${COL.find}" stroke-width="2" stroke-dasharray="3 5"/>`);
  add(diamond(F.x, F.y, 17));
  // the player's cursor, at the tip of the tunnel being drawn
  const cur = { x: px(85.2), y: py(48.8) };
  add(`<path d="M${cur.x} ${cur.y}l0 27l7-6.5l4.5 10l6-2.8l-4.5-9.6l9.5-0.6Z" fill="#ffffff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`);

  // ---------------------------------------------------------------- labels
  const boxes = [];
  /** A label box at (x, y) = top left; `to` is where its pointer ends. */
  const label = (x, y, lines, { col = '#aeb7c6', to = null, from = null, id = lines[0] } = {}) => {
    const sizes = lines.map((_, i) => (i === 0 ? 17 : 15));
    const w = Math.ceil(Math.max(...lines.map((s, i) => tw(s, sizes[i], i === 0 ? 700 : 400)))) + 20;
    const h = 10 + lines.reduce((a, _, i) => a + (i === 0 ? 21 : 19), 0);
    boxes.push({ id, x, y, w, h });
    let s = '';
    if (to) {
      const f = from ?? { x: Math.max(x, Math.min(x + w, to.x)), y: Math.max(y, Math.min(y + h, to.y)) };
      s += line(f.x, f.y, to.x, to.y, INK, 5, 'stroke-linecap="round"') + line(f.x, f.y, to.x, to.y, col, 2.2, 'stroke-linecap="round"')
        + `<circle cx="${to.x}" cy="${to.y}" r="4.5" fill="${col}" stroke="${INK}" stroke-width="2"/>`;
    }
    s += rect(x, y, w, h, 'rgba(13,15,20,0.95)', `rx="5" stroke="${col}" stroke-width="2"`);
    let ty = y + 5;
    lines.forEach((t, i) => {
      ty += i === 0 ? 21 : 19;
      s += text(x + 10, ty - 5, t, sizes[i], { weight: i === 0 ? 700 : 400, fill: i === 0 ? '#ffffff' : '#d3d9e4' });
    });
    add(s);
  };
  const mid = (c, r) => ({ x: px(c + 0.5), y: py(r + 0.5) });

  label(px(2), py(14), ['Big hall', 'pillars are rock you', 'leave to hold the roof'], { to: { x: px(32), y: py(26) } });
  label(px(2), py(29.5), ['Shaft 1', 'the lift to the surface;', 'only a small room round it'], { col: COL.shaft, to: { x: sp[0].x - 24, y: sp[0].y - 17 } });
  label(px(39), py(79), ['Shaft 2', 'a second lift, so trips are shorter'], { col: COL.shaft, to: { x: sp[1].x - 18, y: sp[1].y + 23 } });
  label(px(62.4), py(51.1), ['Junction room', 'air, power and a safe', 'place for crews'], { col: COL.junction, to: { x: px(JC.x) + 19, y: py(JC.y) + 4 } });
  label(px(69), py(2), ['Ore', 'orange squares, still in the rock'], { col: COL.ore, to: { x: px(74), y: py(12) } });
  label(px(92.5), py(48), ['Unexplained find', 'dig to it to see what it is'], { col: COL.find, to: { x: F.x + 19, y: F.y } });
  label(px(78.6), py(59.5), ['Your next tunnel', 'drawn, not dug yet'], { col: COL.plan, to: { x: px(81.5), y: py(46) } });
  label(px(81.2), py(64.9), ['Bulkhead door', 'a leak stays on one side'], { col: COL.door, to: { x: D.x + 14, y: D.y - 12 } });
  label(px(110), py(78), ['Ice', 'water and air', 'for the crew'], { col: COL.ice, to: { x: px(106), y: py(78) } });
  label(px(96.5), py(1.2), ['No air past the ring', 'machines here run at half speed'], { col: '#ff9d85', to: { x: px(101), y: py(18.5) } });

  // distance to the nearest shaft, walked along the tunnels
  const p100 = at(100, 0, 52, 20, 62);
  const p200 = at(200, 66, 30, 90, 36);
  const p400 = at(400, 96, 14, 119, 56);
  label(px(1.5), py(69), ['100 m from a shaft', 'digging two thirds as fast'], { col: '#ffe27a', to: mid(p100.c, p100.r) });
  label(px(53), py(23), ['200 m from a shaft', 'half as fast'], { col: '#ffe27a', to: mid(p200.c, p200.r) });
  label(px(91), py(29.5), ['400 m from a shaft', 'under a third as fast'], { col: '#ffe27a', to: mid(p400.c, p400.r) });

  // name of the ring, sitting on it
  {
    const s = 'Junction room reaches about 160 m';
    const w = Math.ceil(tw(s, 16, 700)) + 22, x = px(JC.x) - w / 2, y = py(JC.y - REACH) - 15;
    boxes.push({ id: s, x, y, w, h: 30, onRing: true });
    add(rect(x, y, w, 30, '#0c2b26', `rx="15" stroke="${COL.reach}" stroke-width="2.5"`));
    add(text(px(JC.x), y + 21, s, 16, { fill: '#c9fff2', weight: 700, anchor: 'middle' }));
  }

  // scale bar
  {
    const x = px(2), y = py(85.2);
    boxes.push({ id: 'scale', x: x - 8, y: y - 30, w: 300, h: 56 });
    add(rect(x - 8, y - 30, 300, 56, 'rgba(13,15,20,0.95)', 'rx="5" stroke="#aeb7c6" stroke-width="2"'));
    for (let i = 0; i < 5; i++) add(rect(x + i * 50, y - 2, 50, 9, i % 2 ? '#22252d' : '#ffffff', 'stroke="#ffffff" stroke-width="1.5"'));
    add(text(x, y - 10, '0', 15));
    add(text(x + 125, y - 10, '50 m', 15, { anchor: 'middle' }));
    add(text(x + 250, y - 10, '100 m', 15, { anchor: 'middle' }));
    add(text(x, y + 22, 'One small square = 4 m × 4 m', 15, { fill: '#d3d9e4' }));
  }
  add('</g>');
  add(rect(MX, MY, COLS * C, ROWS * C, 'none', `stroke="#565d6d" stroke-width="2"`));

  // ---------------------------------------------------------------- title
  add(text(MX, 47, 'Floor 2 · The Cold Cellar · 60 m', 36, { weight: 700 }));
  add(text(MX, 72, 'Seen from above. You draw the tunnels and halls yourself, square by square, in any shape.', 17, { fill: '#b7c0d0' }));
  add(rect(W - 148, 16, 132, 38, '#ffd21f', `rx="4" stroke="${INK}" stroke-width="2"`));
  add(text(W - 82, 42, 'MOCK-UP', 21, { fill: '#111111', weight: 800, anchor: 'middle' }));

  // ---------------------------------------------------------------- legend
  const RX = 1250, RW = 334;
  add(rect(RX, MY, RW, 448, '#181b23', 'rx="6" stroke="#3a4150" stroke-width="2"'));
  add(text(RX + 16, MY + 29, 'What you see', 19, { weight: 700, fill: '#f0c33c' }));
  const sw = (x, y, fill, extra = `stroke="${INK}" stroke-width="2.5"`) => rect(x, y, 30, 22, fill, extra);
  const rows = [
    ['Solid rock', (x, y) => rect(x, y, 30, 22, 'url(#hatch)', 'stroke="#737c8e" stroke-width="1.5"')],
    ['Dug floor', (x, y) => sw(x, y, COL.floor)],
    ['Dug, but too far: no air', (x, y) => sw(x, y, COL.noair)],
    ['Drawn, not dug yet', (x, y) => rect(x, y, 30, 22, 'rgba(105,180,255,0.42)', 'stroke="#bfe0ff" stroke-width="2" stroke-dasharray="5 3"')],
    ['Pillar', (x, y) => sw(x, y, COL.floor) + rect(x + 9, y + 5, 12, 12, 'url(#column)', `stroke="${INK}" stroke-width="2.5"`)],
    ['Ore', (x, y) => oreCell(x + 5, y) + oreCell(x + 15, y) + oreCell(x + 10, y + 11)],
    ['Ice', (x, y) => iceCell(x + 5, y) + iceCell(x + 15, y) + iceCell(x + 10, y + 11)],
    ['Unexplained find', (x, y) => diamond(x + 15, y + 11, 11)],
    ['Shaft, with its clear ring', (x, y) => `<circle cx="${x + 15}" cy="${y + 11}" r="14" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 3"/>` + shaftMark(x + 15, y + 11, 0.62)],
    ['Junction room', (x, y) => sw(x, y, COL.junction) + `<circle cx="${x + 15}" cy="${y + 11}" r="9" fill="#0f3d35"/>` + house(x + 15, y + 11.5, 0.62)],
    ['How far its air reaches', (x, y) => line(x, y + 11, x + 30, y + 11, COL.reach, 3.5, 'stroke-dasharray="9 5"')],
    ['Bulkhead door', (x, y) => `<g transform="translate(${x + 15} ${y + 11}) scale(0.62) rotate(90)">${door(0, 0, 0)}</g>`],
    ['Yellow tags: far digs are slower', (x, y) => rect(x, y + 1, 30, 20, '#0d0f14', 'rx="4" stroke="#ffe27a" stroke-width="2.5"') + line(x + 6, y + 8, x + 24, y + 8, '#ffffff', 2.5) + line(x + 6, y + 14, x + 19, y + 14, '#d3d9e4', 2)],
  ];
  rows.forEach(([name, icon], i) => {
    const y = MY + 44 + i * 30.8;
    add(icon(RX + 18, y));
    add(text(RX + 62, y + 17, name, 16));
  });

  // ---------------------------------------------------------------- at the surface
  const IY = MY + 460, IH = MY + ROWS * C - IY;
  add(rect(RX, IY, RW, IH, '#181b23', 'rx="6" stroke="#3a4150" stroke-width="2"'));
  add(text(RX + 16, IY + 29, 'At the surface', 19, { weight: 700, fill: '#f0c33c' }));
  add(text(RX + 16, IY + 50, 'How close things may stand to a shaft', 15, { fill: '#b7c0d0' }));
  const gx = RX + 10, gy = IY + 62, gw = RW - 20, gh = IH - 72;
  add(rect(gx, gy, gw, gh, '#8d8a83', `stroke="${INK}" stroke-width="2"`));
  for (const [dx, dy, r] of [[16, 190, 7], [262, 232, 11], [216, 296, 6], [150, 22, 5], [288, 180, 4], [34, 318, 4], [180, 214, 3]]) {
    add(`<ellipse cx="${gx + dx}" cy="${gy + dy}" rx="${r}" ry="${r * 0.8}" fill="#7b7871" stroke="#5f5c56" stroke-width="1.5"/>`);
  }
  const M = 4.4;                                // pixels per metre in this inset
  const head = 8 * M, collar = 4 * M;
  const A = { x: gx + 30, y: gy + 56 };         // top left of the shaft head
  const shaftHead = (x, y) => rect(x - collar, y - collar, head + 2 * collar, head + 2 * collar, 'rgba(246,201,69,0.38)', 'stroke="#2b2205" stroke-width="2" stroke-dasharray="5 3"')
    + rect(x, y, head, head, COL.shaft, `stroke="${INK}" stroke-width="3"`)
    + line(x + 5, y + 5, x + head - 5, y + head - 5, INK, 2.5) + line(x + head - 5, y + 5, x + 5, y + head - 5, INK, 2.5);
  const B = { x: A.x, y: A.y + head + 40 * M };
  add(shaftHead(A.x, A.y));
  add(shaftHead(B.x, B.y));
  // the pit: its rim 24 m from the shaft head
  const pitR = 15.5 * M, pitC = { x: A.x + head + 24 * M + pitR, y: A.y + head / 2 };
  add(`<circle cx="${pitC.x}" cy="${pitC.y}" r="${pitR}" fill="#6a665e" stroke="${INK}" stroke-width="3"/>`);
  add(`<circle cx="${pitC.x + 3}" cy="${pitC.y + 4}" r="${pitR * 0.68}" fill="#514d47" stroke="#2c2a26" stroke-width="2"/>`);
  add(`<circle cx="${pitC.x + 5}" cy="${pitC.y + 7}" r="${pitR * 0.36}" fill="#3a3733" stroke="#22201d" stroke-width="2"/>`);
  const dim = (x1, y1, x2, y2) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const tip = (x, y, t) => `<path d="M${x} ${y}L${x + Math.cos(t + 0.45) * 11} ${y + Math.sin(t + 0.45) * 11}L${x + Math.cos(t - 0.45) * 11} ${y + Math.sin(t - 0.45) * 11}Z" fill="${INK}"/>`;
    return line(x1, y1, x2, y2, INK, 2.5) + tip(x1, y1, a) + tip(x2, y2, a + Math.PI);
  };
  const chip = (cx, cy, s, size = 15, weight = 700) => {
    const w = Math.ceil(tw(s, size, weight)) + 14;
    boxes.push({ id: 'inset ' + s, x: cx - w / 2, y: cy - 12, w, h: 24, inset: true });
    return rect(cx - w / 2, cy - 12, w, 24, 'rgba(13,15,20,0.94)', 'rx="4"') + text(cx, cy + 5, s, size, { weight, anchor: 'middle' });
  };
  add(dim(A.x + head, pitC.y, pitC.x - pitR, pitC.y));
  add(chip((A.x + head + collar + pitC.x - pitR) / 2, pitC.y - 19, '24 m'));
  add(dim(A.x + head / 2, A.y + head, A.x + head / 2, B.y));
  add(chip(A.x + head / 2 + 36, (A.y + head + B.y) / 2, '40 m'));
  add(chip(A.x + head / 2 + 62, A.y - collar - 18, 'Shaft head 8 × 8 m'));
  add(chip(pitC.x, pitC.y, 'A pit'));
  // the collar note
  add(line(A.x + head + collar - 2, A.y + head + collar - 2, A.x + head + 46, A.y + head + 42, INK, 2.5));
  add(chip(A.x + head + 108, A.y + head + 50, '4 m kept clear'));
  add(chip(B.x + head + collar + 66, B.y + head / 2, 'Another shaft'));
  add(chip(gx + gw / 2, gy + gh - 18, 'Closer than this: not allowed', 15, 400));

  add('</svg>');
  document.body.innerHTML = out.join('');

  // ---------------------------------------------------------------- checks
  const problems = [];
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i], boxes[j])) problems.push(`box "${boxes[i].id}" over "${boxes[j].id}"`);
  for (const b of boxes) {
    if (b.inset) continue;
    if (b.x < MX || b.y < MY || b.x + b.w > px(COLS) || b.y + b.h > py(ROWS)) problems.push(`box "${b.id}" leaves the map`);
    let n = 0; const what = new Set();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!hit(b, { x: px(c), y: py(r), w: C, h: C })) continue;
      for (const [name, g] of [['dug', dug], ['ore', ore], ['ice', ice], ['plan', plan], ['pillar', pillar]]) if (g[key(c, r)]) { n++; what.add(name); }
    }
    if (n) problems.push(`box "${b.id}" covers ${n} squares (${[...what].join(',')})`);
  }
  const texts = [...document.querySelectorAll('text')].map((t) => ({ s: t.textContent, b: t.getBBox(), size: +t.getAttribute('font-size') }));
  for (const t of texts) if (t.size < 13) problems.push('small text ' + t.s);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i].b, b = texts[j].b;
    if (a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 4 && b.y < a.y + a.height - 4) problems.push(`text "${texts[i].s}" over "${texts[j].s}"`);
  }
  for (const t of texts) if (t.b.x < 0 || t.b.x + t.b.width > W || t.b.y + t.b.height > H) problems.push('text off the picture ' + t.s);

  // the rule counts 160 m along the tunnels; the colouring uses the ring. Count where they differ.
  const differ = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (dug[key(c, r)] && !noAir(c, r) && fromJunction[key(c, r)] > REACH + 2) differ.push([c, r, Math.round(fromJunction[key(c, r)] * 4)]);
  }
  const cells = dug.reduce((a, v) => a + v, 0);
  return { problems, ringButFarByTunnel: differ.length, where: differ.filter((_, i) => i % Math.ceil(differ.length / 12 || 1) === 0), dugSquares: cells, walked: [p100, p200, p400].map((p) => Math.round(p.m)) };
}

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.setContent('<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#101218}svg{display:block}text{text-rendering:geometricPrecision}</style></head><body></body></html>');
const report = await page.evaluate(draw);
mkdirSync(resolve(HERE, 'shots'), { recursive: true });
await page.screenshot({ path: resolve(HERE, 'shots/r2-floor-plan.png') });
await browser.close();
console.log(JSON.stringify({ ...report, errors }, null, 1));
