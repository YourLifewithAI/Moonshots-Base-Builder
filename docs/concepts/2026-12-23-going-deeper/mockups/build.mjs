// node build.mjs  ->  ../index.html (self-contained) and ../options.md, pictures from ./img
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { meta, summary, today, areas, combos, stages, about } from './content.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? join(here, '..'));
const imgDir = resolve(process.argv[3] ?? join(here, 'img'));
mkdirSync(out, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const data = (name) => 'data:image/webp;base64,' + readFileSync(join(imgDir, name + '.webp')).toString('base64');

const badge = (kind) => `<span class="k k-${kind.toLowerCase().replace(/[^a-z]/g, '')}">${kind}</span>`;
const fig = (f, cls = '') => `<figure class="${cls}"><img src="${data(f.img)}" alt="${esc(f.cap)}" tabindex="0"><figcaption>${badge(f.kind)} ${esc(f.cap)}</figcaption></figure>`;
const figures = (list) => {
  const out = [fig(list[0], 'main')];
  let run = [];
  const flush = () => { if (run.length) out.push(`<div class="pair n${run.length}">${run.map((f) => fig(f)).join('')}</div>`); run = []; };
  for (const f of list.slice(1)) { if (f.wide) { flush(); out.push(fig(f)); } else run.push(f); }
  flush();
  return out.join('');
};
const table = (head, rows, cls = '') => `<div class="scroll"><table class="${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ── small sketches for the options that are rules more than pictures ── */
const ERAS = [['First Landing', 17], ['Early Construction', 25], ['Robotic Fabrication', 21], ['Chip Fabrication', 26], ['Lunar Compute', 24], ['Human Habitation', 23], ['Swarm Industry', 21], ['Dyson Swarm', 11]];
const DIAGRAMS = {
  eras: () => {
    const add = [[], [], ['Shaft digging'], ['Floor 1', 'Lining'], ['Data vault', 'Bulkheads'], ['Deep habitat', 'Farm vault'], ['Floor 2', 'Deep drill'], ['Floor 3']];
    return `<div class="eras">${ERAS.map(([n, c], i) => `<div class="era"><b>${i + 1}</b><span>${n}</span><em>${c} techs today</em>${add[i].map((a) => `<i>+ ${a}</i>`).join('')}${i === 2 || i === 5 ? '<i class="pick">⌂ crew vaults<br>◉ machine halls</i>' : ''}</div>`).join('')}</div>`;
  },
  gauge: () => `<svg viewBox="0 0 640 250" role="img" aria-label="A depth gauge beside the eras">
    <rect x="70" y="18" width="46" height="214" fill="#24262d" stroke="#666e7c"/><rect x="70" y="18" width="46" height="96" fill="#c89a5a"/>
    ${[[18, '0 m', 'surface pit', 1], [70, '20 m', 'floor 1 · Rock Drills + a shaft head on a pit floor', 1], [135, '45 m', 'floor 2 · Deep Drill + 600 m of tunnel', 0], [200, '80 m', 'floor 3 · Core Sounding + one deep find', 0]].map(([y, d, t, on]) => `<line x1="60" x2="140" y1="${y}" y2="${y}" stroke="#e9edf2"/><text x="54" y="${y + 5}" text-anchor="end">${d}</text><text x="150" y="${y + 5}" class="${on ? '' : 'dim'}">${t}</text>`).join('')}
    <text x="150" y="112" style="fill:#f0c33c">◀ you are here: 33 m</text></svg>`,
  finds: () => `<div class="cards">${[['Ilmenite seam', 'Seam Mining', '#d9772b'], ['Natural void', 'Cavern Sealing', '#8fa8ff'], ['Old buried soil', 'Gas Baking', '#d8c27a'], ['Impact metal', 'Metal Recovery', '#b9c2cc']].map(([a, b, c]) => `<div class="card" style="border-top-color:${c}"><em>You found</em><b>${a}</b><em>it opens</em><strong>${b}</strong></div>`).join('')}</div>`,
  act2: () => `<svg viewBox="0 0 640 110" role="img" aria-label="Eight eras, First Light, then a second act underground">
    ${ERAS.map((_, i) => `<rect x="${10 + i * 44}" y="30" width="40" height="34" fill="#2c313b" stroke="#666e7c"/><text x="${30 + i * 44}" y="52" text-anchor="middle">${i + 1}</text>`).join('')}
    <circle cx="385" cy="47" r="17" fill="#f0c33c"/><text x="385" y="92" text-anchor="middle">First Light</text>
    <path d="M410 47 H440" stroke="#e9edf2" marker-end="url(#a)"/><defs><marker id="a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#e9edf2"/></marker></defs>
    <rect x="446" y="22" width="184" height="50" fill="#31283c" stroke="#b39ddb"/><text x="538" y="44" text-anchor="middle">Act 2: The Deep</text><text x="538" y="62" text-anchor="middle" class="dim">city · mass driver · goals</text></svg>`,
  race: () => `<div class="race"><h4>RACE <small>Moon day 14</small></h4>
    ${[['You', 'Era 5', 33, '#f2f2ee', '1 floor · 1 first'], ['Foundry', 'Era 7', 45, '#e0b43a', '2 floors · 2 firsts'], ['Commons', 'Era 4', 20, '#7cc242', '1 floor · 0 firsts']].map(([n, e, d, c, t]) => `<div class="row"><b style="color:${c}">${n}</b><span>${e}</span><span class="bar"><i style="width:${d / 80 * 100}%;background:${c}"></i></span><span>${d} m</span><em>${t}</em></div>`).join('')}
    <p>FIRST: the Foundry reached 45 m. +100 data to them.</p></div>`,
  moon: () => {
    const disc = (cx, lon0, label) => `<circle cx="${cx}" cy="118" r="100" fill="#3a3d45" stroke="#7a828f"/><text x="${cx}" y="238" text-anchor="middle" class="dim">${label}</text>`;
    const P = (cx, lon0, lat, lon) => { const a = lat * Math.PI / 180, o = (lon - lon0) * Math.PI / 180; return [cx + 100 * Math.cos(a) * Math.sin(o), 118 - 100 * Math.sin(a)]; };
    const home = (lat, lon, n, c, dx, dy, anchor = 'start') => { const [x, y] = P(130, 0, lat, lon); return `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${c}"/><text x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${n}</text>`; };
    const prize = (cx, lon0, lat, lon, n, bars, dx, dy, anchor = 'start') => { const [x, y] = P(cx, lon0, lat, lon); return `<path d="M${x} ${y - 8}L${x + 8} ${y}L${x} ${y + 8}L${x - 8} ${y}z" fill="none" stroke="#f0a040" stroke-width="2.5"/><text x="${x + dx}" y="${y + dy}" text-anchor="${anchor}" style="fill:#f0a040">${n}</text>${bars.map(([c, w], i) => `<rect x="${x + (anchor === 'end' ? dx - 62 : dx)}" y="${y + dy + 6 + i * 7}" width="62" height="4" fill="#1d1f25"/><rect x="${x + (anchor === 'end' ? dx - 62 : dx)}" y="${y + dy + 6 + i * 7}" width="${w}" height="4" fill="${c}"/>`).join('')}`; };
    return `<svg viewBox="0 0 640 268" role="img" aria-label="Sketch of the Moon map with three homes and four buried prizes">
      ${disc(130, 0, 'near side')}${disc(470, 180, 'far side')}
      ${home(0.8, 23, 'Mare', '#f2f2ee', 9, 16)}${home(14.1, -56.8, 'Tube', '#e0b43a', -4, 22, 'middle')}${home(-86, 0, 'South pole', '#7cc242', -8, 4, 'end')}
      ${prize(130, 0, 8, 23.7, 'Lamont *', [['#f2f2ee', 44], ['#e0b43a', 30]], 12, -12)}
      ${prize(130, 0, 24, -50, 'Procellarum tubes *', [['#e0b43a', 52], ['#f2f2ee', 18]], 12, -4)}
      ${prize(130, 0, -70, 45, 'Shoemaker ice', [['#7cc242', 40], ['#f2f2ee', 26]], 12, -6)}
      ${prize(470, 180, -56, -170, 'SPA mass', [['#f2f2ee', 20], ['#e0b43a', 25]], 12, -4)}
      <text x="300" y="16" class="dim" text-anchor="middle">bars: how close each program is</text>${[['You (mare)', '#f2f2ee'], ['Foundry', '#e0b43a'], ['Commons', '#7cc242']].map(([n, c], i) => `<rect x="262" y="${44 + i * 20}" width="11" height="11" fill="${c}"/><text x="279" y="${54 + i * 20}">${n}</text>`).join('')}<text x="300" y="262" class="dim" text-anchor="middle">* needs something to dig up first</text></svg>`;
  },
  contract: () => `<div class="race"><h4>EARTH CONTRACT <small>closes Moon day 20</small></h4><p style="font-size:16px">Run a data hall on floor 2 for one full night.</p><p><b>First to do it:</b> 2 lift capacity and 150 data.</p><div class="row"><b style="color:#f2f2ee">You</b><span class="bar"><i style="width:55%;background:#f2f2ee"></i></span></div><div class="row"><b style="color:#e0b43a">Foundry</b><span class="bar"><i style="width:70%;background:#e0b43a"></i></span></div><div class="row"><b style="color:#7cc242">Commons</b><span class="bar"><i style="width:15%;background:#7cc242"></i></span></div></div>`,
  neighbour: () => `<svg viewBox="0 0 640 250" role="img" aria-label="Two bases on one map with a seam under both">
    <rect x="10" y="10" width="620" height="230" fill="#4a4a50" stroke="#7a828f"/>
    <path d="M150 190 C 250 120, 380 150, 500 60" stroke="#d9772b" stroke-width="30" fill="none" opacity=".75"/><text x="180" y="222" style="fill:#ffb347">one rich seam, under both</text>
    ${[[70, 60, 'Your base', '#f2f2ee'], [550, 180, 'Rival base', '#e0b43a']].map(([x, y, n, c]) => `${[0, 1, 2, 3, 4].map((i) => `<rect x="${x - 34 + (i % 3) * 26}" y="${y - 24 + Math.floor(i / 3) * 26}" width="18" height="18" fill="${c}"/>`).join('')}<text x="${x}" y="${n === 'Your base' ? y - 32 : y + 48}" text-anchor="middle">${n}</text>`).join('')}
    <path d="M70 70 L 70 130 L 250 130 L 318 130" stroke="#8fdcff" stroke-width="7" fill="none"/><path d="M530 180 L 390 180 L 390 130 L 342 130" stroke="#e0b43a" stroke-width="7" fill="none"/>
    <rect x="325" y="108" width="10" height="44" fill="#fff"/><text x="330" y="98" text-anchor="middle">tunnels meet: wall, or share</text></svg>`,
};

const FIVE_KEYS = ['Saves', 'Tests', 'Rivals', 'Phone', 'Speed'];
const option = (o) => `<article class="opt${o.rec ? ' rec' : ''}" id="${o.id}">
  <h3><span class="id">${o.id}</span> ${esc(o.name)} ${o.rec ? '<span class="pickflag">Recommended</span>' : ''}</h3>
  ${o.figs ? figures(o.figs) : ''}
  ${o.diagram ? `<figure class="sketch">${DIAGRAMS[o.diagram]()}<figcaption>${badge('SKETCH')} An idea drawing. Names and numbers are placeholders.</figcaption></figure>` : ''}
  <dl>${o.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
  <p class="fivehead">What it changes or breaks</p>
  <div class="five">${FIVE_KEYS.map((k) => `<div><b>${k}</b>${esc(o.five[k])}</div>`).join('')}</div>
</article>`;

const area = (a) => `<section id="${a.id}"><h2><span>${a.n}</span> ${esc(a.title)}</h2>
  <p class="intro">${esc(a.intro)}</p>
  <p class="pickline"><b>My pick:</b> ${esc(a.pick)}</p>
  ${a.lead ? fig(a.lead, 'main') : ''}
  ${a.wait ? table(a.wait.head, a.wait.rows, 'wait') + `<ul class="note">${a.wait.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  ${a.compare ? table(a.compare.head, a.compare.rows, 'compare') : ''}
  ${a.options.map(option).join('\n')}
</section>`;

const css = `
:root{--bg:#0d0f13;--panel:#171a21;--line:#2c313c;--ink:#e9edf2;--dim:#9aa5b5;--gold:#f0c33c;--blue:#8fdcff}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Segoe UI",system-ui,-apple-system,sans-serif}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
nav{position:sticky;top:0;z-index:5;background:rgba(13,15,19,.96);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;gap:18px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px;font-size:14px}
nav a{color:var(--dim);text-decoration:none}nav a:hover{color:var(--ink)}
h1{font-size:28px;margin:14px 0 2px;letter-spacing:.01em}
.status{color:var(--dim);margin:0 0 12px;font-size:14px}
.top{display:grid;grid-template-columns:1fr 1.3fr;gap:22px;align-items:start}
.box{background:var(--panel);border:1px solid var(--line);padding:12px 16px}
.box h2{font-size:15px;margin:0 0 6px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);border:0;padding:0}
.rec-list{margin:0;padding:0;list-style:none;font-size:14.5px;line-height:1.42}
.rec-list li{margin:0 0 6px;display:grid;grid-template-columns:100px 1fr;gap:8px}.rec-list b{color:var(--blue)}
ol.choices{margin:0;padding-left:20px;font-size:13.5px;line-height:1.34}
ol.choices li{margin:0 0 5px}ol.choices .o{color:var(--dim)}ol.choices .p{color:var(--blue)}ol.choices .p::before{content:' '}
.thumbs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.thumbs figure{margin:0}.thumbs figcaption{font-size:12px}
section{padding-top:26px}section,.opt{scroll-margin-top:48px}
h2{font-size:23px;margin:0 0 8px;border-bottom:1px solid var(--line);padding-bottom:6px}
h2 span{color:var(--gold);margin-right:8px}
h3{font-size:19px;margin:0 0 10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.id{background:#2c313c;padding:0 8px;font-family:Consolas,monospace;font-size:15px}
.pickflag{background:var(--gold);color:#14161a;font-size:12px;font-weight:700;padding:1px 8px;text-transform:uppercase;letter-spacing:.05em}
.intro{max-width:80ch}.pickline{border-left:4px solid var(--gold);padding:4px 12px;background:var(--panel)}
.opt{background:var(--panel);border:1px solid var(--line);padding:16px;margin:18px 0}
.opt.rec{border-color:#8a7326}
figure{margin:0 0 12px}
figure img{display:block;width:100%;height:auto;border:1px solid var(--line);cursor:zoom-in;background:#000}
figcaption{font-size:13.5px;color:var(--dim);margin-top:4px}
.pair{display:grid;gap:12px;grid-template-columns:1fr 1fr}.pair.n1{grid-template-columns:1fr}.pair.n3{grid-template-columns:repeat(3,1fr);gap:8px}
.k{font-size:11px;font-weight:700;letter-spacing:.07em;padding:0 6px;margin-right:4px;border:1px solid}
.k-real{color:#8fe07a;border-color:#8fe07a}.k-mockup{color:var(--gold);border-color:var(--gold)}.k-sketch{color:var(--blue);border-color:var(--blue)}
dl{display:grid;grid-template-columns:180px 1fr;gap:6px 16px;margin:0 0 10px}
dt{color:var(--dim);font-size:14px;padding-top:1px}dd{margin:0}
.fivehead{color:var(--dim);font-size:14px;margin:0 0 4px}
.five{display:grid;grid-template-columns:repeat(5,1fr);gap:1px;background:var(--line);border:1px solid var(--line);font-size:13px;line-height:1.4}
.five>div{background:#12151b;padding:7px 9px}.five b{display:block;color:var(--blue);font-size:12px;letter-spacing:.06em;text-transform:uppercase}
.scroll{overflow-x:auto}.note{color:var(--dim);font-size:14px;margin:-6px 0 18px;padding-left:20px}
table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:14px}
th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}
thead th{background:#1f232c;color:var(--dim);font-weight:600}
tbody th{font-weight:600;white-space:nowrap}
ul.plain{padding-left:20px}ul.plain li{margin-bottom:4px}
.sketch{background:#10131a;border:1px solid var(--line);padding:12px}
.sketch svg{width:100%;max-width:660px;height:auto;display:block;margin:0 auto;font:14px "Segoe UI",system-ui,sans-serif}
.sketch svg text{fill:var(--ink)}.sketch svg text.dim{fill:var(--dim)}
.eras{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}
.era{background:#1d212a;border-top:3px solid #4a5262;padding:6px;font-size:12px;display:flex;flex-direction:column;gap:3px}
.era b{font-size:17px}.era span{line-height:1.25;min-height:2.5em}.era em{color:var(--dim);font-style:normal}
.era i{font-style:normal;background:#3a3118;border-left:3px solid var(--gold);padding:1px 4px}.era i.pick{background:#24303c;border-color:var(--blue)}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.card{background:#1d212a;border-top:4px solid;padding:10px;display:flex;flex-direction:column;gap:2px}.card em{color:var(--dim);font-style:normal;font-size:12px}
.race{max-width:560px;margin:0 auto;background:#22252b;border:1px solid #0c0e11;padding:10px 14px;font-size:14px}
.race h4{margin:0 0 8px;letter-spacing:.1em}.race h4 small{color:var(--dim);font-weight:400;letter-spacing:0;margin-left:8px}
.race .row{display:flex;align-items:center;gap:10px;margin:5px 0}.race .row b{width:76px}.race .row span{white-space:nowrap}.race .row em{color:var(--dim);font-style:normal;font-size:13px;white-space:nowrap}
.race .bar{flex:1;height:8px;background:#14161a;display:block}.race .bar i{display:block;height:8px}.race p{margin:8px 0 0;color:var(--dim)}
footer{color:var(--dim);font-size:14px;padding:20px 0 60px}
dialog{border:0;padding:0;background:transparent;max-width:98vw;max-height:98vh;overflow:auto}
dialog::backdrop{background:rgba(0,0,0,.92)}
dialog img{display:block;max-width:96vw;max-height:94vh;width:auto;height:auto;cursor:zoom-out}
@media (max-width:860px){.top{grid-template-columns:1fr}.pair,.pair.n3{grid-template-columns:1fr}dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:8px}.five{grid-template-columns:1fr}.eras{grid-template-columns:repeat(4,1fr)}.cards{grid-template-columns:1fr 1fr}.race .row{flex-wrap:wrap}}
`;

const js = `
const d=document.getElementById('zoom'),z=d.querySelector('img');
document.querySelectorAll('figure img').forEach(i=>{const open=()=>{z.src=i.src;z.alt=i.alt;d.showModal()};i.addEventListener('click',open);i.addEventListener('keydown',e=>{if(e.key==='Enter')open()})});
d.addEventListener('click',()=>d.close());
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(meta.title)}</title><style>${css}</style></head>
<body>
<nav><div class="wrap"><a href="#top">Summary</a><a href="#today">Today</a>${areas.map((a) => `<a href="#${a.id}">${a.n} · ${esc(a.title.split(',')[0])}</a>`).join('')}<a href="#combos">Combinations</a><a href="#stages">Build order</a><a href="#about">About the pictures</a></div></nav>
<main class="wrap">
<header id="top">
<h1>${esc(meta.title)}</h1>
<p class="status">${esc(meta.date)} · ${esc(meta.status)} Click any picture to see it full size.</p>
<div class="top">
 <div>
  <div class="box"><h2>What I recommend</h2><ul class="rec-list">${summary.recommend.map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join('')}</ul></div>
  <div class="thumbs">${fig({ img: 'g1flat-close', kind: 'MOCK-UP', cap: 'The look, step one' }, '')}${fig({ img: 'u1-close', kind: 'MOCK-UP', cap: 'Underground' }, '')}</div>
 </div>
 <div class="box"><h2>Choices for you</h2><ol class="choices">${summary.choices.map((c) => `<li><b>${esc(c.q)}</b> <span class="o">${esc(c.opts)}</span><span class="p">My pick: ${esc(c.pick)}</span></li>`).join('')}</ol></div>
</div>
</header>
<section id="today"><h2>Today</h2><p class="intro">${esc(today.intro)}</p>
<ul class="plain">${today.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
<div class="pair">${today.figs.map((f) => fig(f)).join('')}</div></section>
${areas.map(area).join('\n')}
<section id="combos"><h2>Combinations that work together</h2>
${table(combos.head, combos.rows)}
<ul class="plain">${combos.why.map(([k, v]) => `<li><b>${k}.</b> ${esc(v)}</li>`).join('')}</ul></section>
<section id="stages"><h2>Build order</h2><p class="intro">${esc(stages.intro)}</p>
${table(stages.head, stages.rows)}
<ul class="plain">${stages.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>
<section id="about"><h2>About the pictures and numbers</h2>
<ul class="plain">${about.pictures.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
<p>${esc(about.noticed[0])}</p><ul class="plain">${about.noticed.slice(1).map((n) => `<li>${esc(n)}</li>`).join('')}</ul></section>
<footer>Moonshots concept page. Works offline: the pictures are inside this file.</footer>
</main>
<dialog id="zoom"><img alt=""></dialog>
<script>${js}</script>
</body></html>`;
writeFileSync(join(out, 'index.html'), html);

/* ── the same words as Markdown ── */
const md = [];
const p = (...l) => md.push(...l, '');
const mdTable = (head, rows) => p(`| ${head.map((h) => h || ' ').join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`));
p(`# ${meta.title}`);
p(`${meta.date}. ${meta.status} The pictures are in [index.html](index.html) (open it by double-click).`);
p('## What I recommend');
p(...summary.recommend.map(([k, v]) => `- **${k}:** ${v}`));
p('## Choices for you');
p(...summary.choices.map((c, i) => `${i + 1}. **${c.q}** ${c.opts} *My pick: ${c.pick}*`));
p('## Today');
p(today.intro);
p(...today.facts.map((f) => `- ${f}`));
for (const a of areas) {
  p(`## ${a.n}. ${a.title}`);
  p(a.intro);
  p(`**My pick:** ${a.pick}`);
  if (a.wait) { mdTable(a.wait.head, a.wait.rows); p(...a.wait.notes.map((n) => `- ${n}`)); }
  if (a.compare) mdTable(a.compare.head, a.compare.rows);
  for (const o of a.options) {
    p(`### ${o.id} · ${o.name}${o.rec ? ' (recommended)' : ''}`);
    p(...o.rows.map(([k, v]) => `- **${k}:** ${v}`));
    p('What it changes or breaks:');
    p(...FIVE_KEYS.map((k) => `- ${k}: ${o.five[k]}`));
  }
}
p('## Combinations that work together');
mdTable(combos.head, combos.rows);
p(...combos.why.map(([k, v]) => `- **${k}.** ${v}`));
p('## Build order');
p(stages.intro);
mdTable(stages.head, stages.rows);
p(...stages.notes.map((n) => `- ${n}`));
p('## About the pictures and numbers');
p(...about.pictures.map((n) => `- ${n}`));
p(about.noticed[0]);
p(...about.noticed.slice(1).map((n) => `- ${n}`));
writeFileSync(join(out, 'options.md'), md.join('\n').replace(/\n+$/, '\n'));
console.log('index.html', Math.round(html.length / 1024), 'KB; options.md', md.join('\n').length, 'chars');
