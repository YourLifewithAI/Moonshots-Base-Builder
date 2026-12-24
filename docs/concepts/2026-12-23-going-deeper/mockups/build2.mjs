// node build2.mjs  ->  ../round-2.html (self-contained) and ../round-2.md, pictures from ./img
// Words are in content2.mjs. A picture that is missing stops the build unless --draft is given.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from './content2.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const draft = process.argv.includes('--draft');
const out = resolve(join(here, '..'));
const imgDir = join(here, 'img');
const missing = [];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// **bold** is the only markup the words use
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

const data = (name) => {
  const file = join(imgDir, name + '.webp');
  if (!existsSync(file)) { missing.push(name); return ''; }
  return 'data:image/webp;base64,' + readFileSync(file).toString('base64');
};

const KIND = { REAL: 'real', 'MOCK-UP': 'mockup', CHART: 'chart', SKETCH: 'sketch' };
const figHtml = (f) => `<figure><img src="${data(f.img)}" alt="${esc(f.cap)}" tabindex="0"><figcaption><span class="k k-${KIND[f.kind]}">${f.kind}</span> ${rich(f.cap)}</figcaption></figure>`;
const figMd = (f) => `*Picture (${f.kind}), in the page: ${f.cap}*`;

const html = {
  p: (b) => `<p>${rich(b.text)}</p>`,
  pick: (b) => `<p class="pickline"><b>My pick:</b> ${rich(b.text)}</p>`,
  h3: (b) => `<h3>${rich(b.text)}</h3>`,
  list: (b) => `<ul class="plain">${b.items.map((i) => `<li>${rich(i)}</li>`).join('')}</ul>`,
  table: (b) => `<div class="scroll"><table><thead><tr>${b.head.map((h) => `<th>${rich(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${rich(c)}</th>` : `<td>${rich(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>${b.note ? `<p class="note">${rich(b.note)}</p>` : ''}`,
  figs: (b) => (b.figs.length === 1 ? figHtml(b.figs[0]) : `<div class="pair n${b.figs.length}">${b.figs.map(figHtml).join('')}</div>`),
};

const md = {
  p: (b) => b.text,
  pick: (b) => `**My pick:** ${b.text}`,
  h3: (b) => `### ${b.text}`,
  list: (b) => b.items.map((i) => `- ${i}`).join('\n'),
  table: (b) => [`| ${b.head.join(' | ')} |`, `|${b.head.map(() => '---').join('|')}|`, ...b.rows.map((r) => `| ${r.join(' | ')} |`), ...(b.note ? ['', b.note] : [])].join('\n'),
  figs: (b) => b.figs.map(figMd).join('\n\n'),
};

const css = `
:root{--bg:#0d0f13;--panel:#171a21;--line:#2c313c;--ink:#e9edf2;--dim:#9aa5b5;--gold:#f0c33c;--blue:#8fdcff}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Segoe UI",system-ui,-apple-system,sans-serif}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
nav{position:sticky;top:0;z-index:5;background:rgba(13,15,19,.96);border-bottom:1px solid var(--line)}
nav .wrap{display:flex;gap:18px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px;font-size:14px}
nav a{color:var(--dim);text-decoration:none}nav a:hover{color:var(--ink)}
h1{font-size:28px;margin:14px 0 2px}
.status{color:var(--dim);margin:0 0 12px;font-size:14px}
.top{display:grid;grid-template-columns:1fr 1.35fr;gap:22px;align-items:start}
.box{background:var(--panel);border:1px solid var(--line);padding:12px 16px}
.box h2{font-size:14px;margin:0 0 6px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);border:0;padding:0}
.said{margin:0;padding-left:18px;font-size:13.5px;line-height:1.34}.said li{margin:0 0 4px}
.cnote{margin:0 0 8px;font-size:14px}
ol.choices{margin:0;padding-left:20px;font-size:14px;line-height:1.36}
ol.choices li{margin:0 0 7px}ol.choices .p{color:var(--blue)}ol.choices a{color:var(--dim)}
section{padding-top:26px;scroll-margin-top:48px}
h2{font-size:23px;margin:0 0 8px;border-bottom:1px solid var(--line);padding-bottom:6px}
h2 span{color:var(--gold);margin-right:8px}
h3{font-size:18px;margin:20px 0 6px}
p{max-width:84ch}
.pickline{border-left:4px solid var(--gold);padding:4px 12px;background:var(--panel);max-width:none}
figure{margin:0 0 12px}
figure img{display:block;width:100%;height:auto;border:1px solid var(--line);cursor:zoom-in;background:#000}
figcaption{font-size:13.5px;color:var(--dim);margin-top:4px}
.pair{display:grid;gap:12px;grid-template-columns:1fr 1fr}.pair.n3{grid-template-columns:repeat(3,1fr);gap:8px}
.k{font-size:11px;font-weight:700;letter-spacing:.07em;padding:0 6px;margin-right:4px;border:1px solid}
.k-real{color:#8fe07a;border-color:#8fe07a}.k-mockup{color:var(--gold);border-color:var(--gold)}.k-chart,.k-sketch{color:var(--blue);border-color:var(--blue)}
.scroll{overflow-x:auto}.note{color:var(--dim);font-size:14px;margin:-6px 0 18px;max-width:none}
table{border-collapse:collapse;width:100%;margin:8px 0 14px;font-size:14px}
th,td{border:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:top}
thead th{background:#1f232c;color:var(--dim);font-weight:600}
tbody th{font-weight:600}
ul.plain{padding-left:20px}ul.plain li{margin-bottom:4px;max-width:90ch}
#zoom{position:fixed;inset:0;background:rgba(0,0,0,.94);display:none;z-index:20;overflow:auto;cursor:zoom-out}
#zoom img{display:block;margin:auto;max-width:none}#zoom.fit img{max-width:100%}
footer{color:var(--dim);font-size:13px;padding:28px 0 40px}
@media (max-width:760px){.top,.pair,.pair.n3{grid-template-columns:1fr}table{font-size:12px}th,td{padding:4px 5px;overflow-wrap:normal}nav{position:static}section{scroll-margin-top:0}}
`;

const js = `
const z=document.getElementById('zoom'),zi=z.querySelector('img');
const open=(i)=>{zi.src=i.src;z.className=innerWidth>760?'fit':'';z.style.display='block';z.scrollTop=0;z.scrollLeft=0;};
document.addEventListener('click',(e)=>{const i=e.target.closest('figure img');if(i){open(i);return;}
 if(e.target===zi){z.className=z.className?'':'fit';e.stopPropagation();return;}
 if(e.target===z)z.style.display='none';});
document.addEventListener('keydown',(e)=>{if(e.key==='Escape')z.style.display='none';
 if(e.key==='Enter'){const i=document.activeElement?.closest?.('figure img');if(i)open(i);}});
`;

const section = (s, i) => `<section id="${s.id}"><h2><span>${i + 1}</span>${rich(s.title)}</h2>\n${s.blocks.map((b) => html[b.type](b)).join('\n')}\n</section>`;

const doc = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(page.title)}</title><style>${css}</style></head><body>
<nav><div class="wrap"><a href="#top">Choices</a>${page.sections.map((s) => `<a href="#${s.id}">${esc(s.short)}</a>`).join('')}</div></nav>
<main class="wrap" id="top">
<h1>${esc(page.title)}</h1>
<p class="status">${rich(page.status)}</p>
<div class="top">
<div class="box"><h2>The short answers</h2><ul class="said">${page.said.map((s) => `<li>${rich(s)}</li>`).join('')}</ul></div>
<div class="box"><h2>What I need from you now</h2>${page.choicesNote ? `<p class="cnote">${rich(page.choicesNote)}</p>` : ''}<ol class="choices">${page.choices.map((c) => `<li><b>${rich(c.q)}</b> <span class="p">${c.done ? `Decided: ${rich(c.done)}` : `My pick: ${rich(c.pick)}`}</span> <a href="#${c.at}">more</a></li>`).join('')}</ol></div>
</div>
${page.sections.map(section).join('\n')}
<footer>${rich(page.footer)}</footer>
</main>
<div id="zoom"><img alt=""></div>
<script>${js}</script>
</body></html>
`;

const text = [
  `# ${page.title}`, page.status,
  '## The short answers', page.said.map((s) => `- ${s}`).join('\n'),
  '## What I need from you now', ...(page.choicesNote ? [page.choicesNote] : []), page.choices.map((c, i) => `${i + 1}. **${c.q}** ${c.done ? `Decided: ${c.done}` : `My pick: ${c.pick}`}`).join('\n'),
  ...page.sections.flatMap((s, i) => [`## ${i + 1} · ${s.title}`, ...s.blocks.map((b) => md[b.type](b))]),
  page.footer,
].join('\n\n') + '\n';

if (missing.length && !draft) {
  console.error('missing pictures:', [...new Set(missing)].join(', '));
  process.exit(1);
}
writeFileSync(join(out, 'round-2.html'), doc);
writeFileSync(join(out, 'round-2.md'), text);
console.log(`round-2.html ${(doc.length / 1024 / 1024).toFixed(2)} MB, round-2.md ${(text.length / 1024).toFixed(0)} KB` + (missing.length ? `, MISSING: ${[...new Set(missing)].join(', ')}` : ''));
