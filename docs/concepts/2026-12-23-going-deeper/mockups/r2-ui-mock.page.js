// MOCK-UP resource panel, injected over the running game (throwaway; src/ untouched).
// Numbers are read from the live game: __game state and mods, the data tables, and
// the rows of the game's own resource panel. Greyscale only; a warning is the
// design's loudest accent (inversion) plus a shape and a word.
(() => {
  // ── icons: drawn here, 16×16, one stroke weight ──
  const gear = (() => {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      for (const [da, r] of [[-0.24, 5], [-0.14, 7.2], [0.14, 7.2], [0.24, 5]]) p.push(`${(8 + Math.cos(a + da) * r).toFixed(1)} ${(8 + Math.sin(a + da) * r).toFixed(1)}`);
    }
    return `<path d="M${p.join('L')}Z"/><circle cx="8" cy="8" r="2.2"/>`;
  })();
  const I = {
    power: '<path d="M9.4 .8 3 9h4l-1.2 6.2L13 6.4H9Z" fill="currentColor" stroke="none"/>',
    battery: '<rect x="1.2" y="4" width="11.8" height="8" rx="1"/><path d="M14.8 6.5v3M4 6.5v3M7 6.5v3M10 6.5v3"/>',
    regolith: '<path d="M.8 13.5 6 5l2.8 4 2-2.4 4.4 6.9Z" fill="currentColor" stroke="none"/><circle cx="12" cy="3.6" r="1.3" fill="currentColor" stroke="none"/>',
    metals: '<path d="M5.2 3h5.6l1.6 4.6H3.6Z"/><path d="M2.3 9h4.6l1.3 4.6H.9Z"/><path d="M9.1 9h4.6l1.4 4.6H7.8Z"/>',
    silicon: '<path d="M8 1 13.6 4.4v7.2L8 15l-5.6-3.4V4.4Z"/><path d="M2.4 4.4 8 7.8l5.6-3.4M8 7.8V15"/>',
    water: '<path d="M8 1.4C8 1.4 3.2 7.2 3.2 10.4a4.8 4.8 0 0 0 9.6 0C12.8 7.2 8 1.4 8 1.4Z"/>',
    oxygen: '<circle cx="5.6" cy="6.4" r="4.4"/><circle cx="11" cy="10.4" r="3.8"/>',
    food: '<path d="M2.4 13.6C1.6 6.4 6.6 2.2 14.2 2c.2 8-4.6 12.6-11.8 11.6Z"/><path d="M1.4 14.6 10 6"/>',
    parts: gear,
    chips: '<rect x="4" y="4" width="8" height="8"/><path d="M6.3 1v3M9.7 1v3M6.3 12v3M9.7 12v3M1 6.3h3M1 9.7h3M12 6.3h3M12 9.7h3"/>',
    foils: '<path d="M1 13 5.8 3H15l-4.8 10Z"/><path d="M5.4 10.6 8.2 5M8.4 11l2.2-4.4"/>',
    launch: '<path d="M1.5 12.5 12 4M7.6 2.6l5.6.4-.6 5.6M1 15h13"/>',
    swarm: '<circle cx="8" cy="8" r="2.6" fill="currentColor"/><ellipse cx="8" cy="8" rx="7" ry="3.4" transform="rotate(-28 8 8)" stroke-dasharray="1.2 2.2"/>',
    crew: '<circle cx="8" cy="4.4" r="2.9"/><path d="M2.6 15c0-4.200 2.200-6 5.400-6s5.400 1.800 5.400 6"/>',
    rovers: '<rect x="1.5" y="6.5" width="12" height="4" rx="1"/><circle cx="4" cy="12.8" r="1.7"/><circle cx="11" cy="12.8" r="1.7"/><path d="M9 6.5V2.5h4"/>',
    morale: '<circle cx="8" cy="8" r="6.8"/><path d="M4.8 9.6c1.6 2.4 4.8 2.4 6.4 0M5.8 5.6v1M10.2 5.6v1"/>',
    data: '<path d="M5.6 1.4h4.8M6.6 1.6v4.2L2.4 13.2a1 1 0 0 0 .9 1.4h9.4a1 1 0 0 0 .9-1.4L9.400 5.800V1.600"/><path d="M4.400 10h7.200"/>',
    warn: '<path d="M8 1.8 15.2 14.4H.8Z"/><path d="M8 6.4v3.8M8 11.6v1.2"/>',
    lock: '<rect x="3" y="7" width="10" height="7.5" rx="1"/><path d="M5 7V4.800a3 3 0 0 1 6 0V7"/>',
  };
  const svg = (n, s = 13) => `<svg class="ri" viewBox="0 0 16 16" width="${s}" height="${s}" aria-hidden="true">${I[n]}</svg>`;

  const META = {
    power: ['Power', 'Electricity made and used right now.'],
    battery: ['Battery', 'Stored energy. It carries the base through the night.'],
    rovers: ['Rovers', 'Construction rovers. Each builds one site at a time.'],
    data: ['Research', 'Research data. Labs turn it into new techs.'],
    regolith: ['Regolith', 'Loose Moon soil, dug by excavators. The raw feed for industry.'],
    metals: ['Metals', 'Smelted from regolith. The main thing you pay to build.'],
    silicon: ['Silicon', 'Refined from regolith. For batteries, chips and foils.'],
    parts: ['Parts', 'Spare machine parts. Every building wears them out.'],
    chips: ['Chips', 'Computer chips made on the Moon. For data centres and late research.'],
    crew: ['Crew', 'People aboard, and powered beds.'],
    oxygen: ['Oxygen', 'For the crew to breathe.'],
    water: ['Water', 'For the crew, the farms and rocket fuel.'],
    food: ['Food', 'For the crew. Low food lowers morale.'],
    morale: ['Morale', 'How content the crew is. It changes how fast they work.'],
    foils: ['Foils', 'Thin solar sheets. The Dyson swarm is made of them.'],
    launch: ['Launch', 'Launch capacity, built up by a mass driver or propellant plant.'],
  };
  const GROUPS = [
    ['Base', ['power', 'battery', 'rovers', 'data']],
    ['Build', ['regolith', 'metals', 'silicon', 'parts', 'chips']],
    ['Crew', ['crew', 'oxygen', 'water', 'food', 'morale']],
    ['Swarm', ['foils', 'launch']],
  ];
  const STOCK = ['regolith', 'metals', 'silicon', 'water', 'oxygen', 'food', 'parts', 'chips', 'foils', 'launch'];

  const frames = (k) => new Promise((done) => { const f = () => (--k <= 0 ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); });

  let M = null; // the model the last read() made

  /** read the live game into a plain model; dataRate is measured by the caller (per game-second) */
  async function read(dataRate) {
    const g = window.__game;
    const [T, B, { fmt }, { fmtClock }, BAL] = await Promise.all([
      import('/src/data/techs.ts'), import('/src/data/buildings.ts'), import('/src/ui/hud.ts'),
      import('/src/core/daynight.ts'), import('/src/data/balance.ts'),
    ]);
    const s = g.getState();
    const mods = g.getMods();
    const unlocked = new Set(mods.unlocked);
    const exp = s.expedition;
    const soon = BAL.LOW_SUPPLY_S; // the game's own "low supply" line, game-seconds
    const caps = s.storageCaps ?? {};
    const mine = (t) => (!t.expeditions || t.expeditions.includes(exp)) && !t.factions;
    const unlockTech = (bid) => T.TECH_ORDER.map((id) => T.TECHS[id]).filter(mine)
      .find((t) => t.effects.some((f) => f.kind === 'unlock' && f.building === bid));
    const later = (rid) => {
      if (rid === 'regolith' || s.resources[rid] >= 0.01) return null;
      const makers = Object.values(B.BUILDINGS).filter((b) => !b.retired && !b.faction && (b.outputs[rid] ?? 0) > 0);
      if (!makers.length || makers.some((b) => unlocked.has(b.id))) return null;
      const t = makers.map((b) => ({ b, t: unlockTech(b.id) })).filter((x) => x.t).sort((a, b) => a.t.era - b.t.era)[0];
      return t ? { era: t.t.era, tech: t.t.name, building: t.b.name } : null;
    };
    const perMin = (r) => {
      const m = (r ?? 0) * 60;
      if (Math.abs(m) < 0.05) return { dir: 0, text: '' };
      return { dir: Math.sign(m), text: fmt(Math.abs(m)) };
    };
    const cells = {};
    const short = s.power.demand - s.power.supply;
    const gap = short > 0.5 ? `short ${fmt(short)}` : `spare ${fmt(-short)}`;
    cells.power = { value: `${gap} kW`, brief: gap, rate: { dir: short > 0.5 ? -1 : 0, text: '' },
      detail: `Making ${fmt(s.power.supply)} kW. The base wants ${fmt(s.power.demand)} kW.` };
    const bankS = short > 0.01 ? s.powerStored / short : Infinity;
    cells.battery = { value: `${fmt(s.powerStored)} /${fmt(s.power.capacity)}`, rate: { dir: short > 0.5 ? -1 : short < -0.5 && s.powerStored < s.power.capacity - 1 ? 1 : 0, text: '' },
      left: bankS, warn: bankS < soon };
    cells.rovers = { value: `${s.bots.total - s.bots.busy} /${s.bots.total} free` };
    cells.data = { value: fmt(s.data), rate: perMin(dataRate) };
    for (const rid of STOCK) {
      const stock = s.resources[rid];
      const rate = s.rates?.[rid] ?? 0;
      const cap = caps[rid];
      const full = cap !== undefined && stock >= cap - 1;
      const left = rate < -1e-4 && stock > 0.01 ? stock / -rate : Infinity;
      let value = cap !== undefined ? `${fmt(stock)} /${fmt(cap)}` : fmt(stock);
      const need = rid === 'foils' ? BAL.LAUNCH_COST_FOILS : rid === 'launch' ? BAL.LAUNCH_CAP_PER_VOLLEY : 0;
      if (need) value = stock >= need ? `${fmt(stock)} · ready` : `${fmt(stock)} of ${need}`;
      cells[rid] = { value: full ? `${fmt(stock)} · full` : value, stock, cap, full, left, warn: left < soon,
        rate: full ? { dir: 0, text: '' } : perMin(rate), later: later(rid) };
    }
    const humans = exp !== 'robotic' || s.crew > 0;
    const ct = T.TECHS.humanCohabitation;
    const crewLater = humans ? null : { era: ct.era, tech: ct.name, building: 'Habitat' };
    cells.crew = { value: `${s.crew} /${s.housingActive ?? 0} beds`, later: crewLater };
    cells.morale = { value: `${Math.round(s.morale)}%`, warn: s.morale < 40, later: crewLater };
    const need = { foils: BAL.LAUNCH_COST_FOILS, launch: BAL.LAUNCH_CAP_PER_VOLLEY, stored: BAL.LAUNCH_POWER_BURST };
    cells.swarm = { value: `${s.swarmPct.toFixed(3)}%`, ready: mods.launchArmed && s.resources.foils >= need.foils && s.resources.launch >= need.launch && s.powerStored >= need.stored };
    M = { s, mods, unlocked, cells, fmt, fmtClock, T, B, mine, unlockTech, soon,
      site: s.siteId, warns: Object.entries(cells).filter(([, c]) => c.warn && !c.later).sort((a, b) => (a[1].left ?? 0) - (b[1].left ?? 0)).map(([id]) => id) };
    return { warns: M.warns, later: Object.fromEntries(Object.entries(cells).filter(([, c]) => c.later).map(([k, c]) => [k, c.later])),
      values: Object.fromEntries(Object.entries(cells).map(([k, c]) => [k, `${c.value} ${c.tag ?? ''} ${c.rate?.dir ?? ''}${c.rate?.text ?? ''} ${Number.isFinite(c.left) ? Math.round(c.left) + 's' : ''}`])) };
  }

  const arrow = (r) => (!r || !r.dir ? '' : `<i class="ar">${r.dir > 0 ? '▲' : '▼'}</i>${r.text}`);
  function cell(id, { wide = false, bar = false } = {}) {
    const c = M.cells[id];
    const name = META[id][0];
    if (c.later) {
      return `<button class="cell later" data-r="${id}"><span class="l1">${svg(id)}<span class="nm">${name}</span></span>
        <span class="l2">Era ${c.later.era}${wide ? ` · ${c.later.tech}` : ''}</span></button>`;
    }
    const right = arrow(c.rate);
    const line2 = c.warn && Number.isFinite(c.left)
      ? `${svg('warn', 11)}<b>out ${bar ? '' : 'in '}${M.fmtClock(c.left)}</b>` : (bar && c.brief) || c.value;
    return `<button class="cell${c.warn ? ' warn' : ''}${c.full ? ' full' : ''}" data-r="${id}">
      <span class="l1">${svg(id)}<span class="nm">${name}</span><span class="rt mono">${right}</span></span>
      <span class="l2 mono">${line2}</span></button>`;
  }

  const CSS = `
  #resource-strip, #res-panel { display: none !important; }
  .ri { fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; flex: none; }
  .r2 { font-family: var(--font-ui); color: var(--ink-100); }
  .r2 button { font: inherit; color: inherit; text-align: left; background: none; border: 1px solid transparent; border-radius: var(--radius); cursor: pointer; }
  .r2 .cell { display: flex; flex-direction: column; justify-content: center; gap: 1px; padding: 2px 4px; height: 36px; min-width: 0;
    background: rgba(var(--paper-rgb), var(--op-fill)); }
  .r2 .l1 { display: flex; align-items: center; gap: 3px; font-size: 11px; line-height: 14px; color: rgba(var(--paper-rgb), var(--op-secondary)); white-space: nowrap; }
  .r2 .rt { margin-left: auto; font-size: 11px; color: var(--ink-050); }
  .r2 .ar { font-style: normal; font-size: 7px; margin-right: 2px; vertical-align: 1px; }
  .r2 .l2 { display: flex; align-items: center; gap: 4px; font-size: 13px; line-height: 16px; color: var(--ink-050); white-space: nowrap; }
  .r2 .cell.warn { background: var(--paper); color: var(--ink-900); }
  .r2 .cell.warn .l1, .r2 .cell.warn .l2, .r2 .cell.warn .rt { color: var(--ink-900); }
  .r2 .cell.warn .l2 { font-size: 11px; }
  .r2 .cell.full { border-color: rgba(var(--paper-rgb), 0.55); }
  .r2 .cell.later { border: 1px dashed rgba(var(--paper-rgb), 0.34); background: none; }
  .r2 .cell.later .l1, .r2 .cell.later .l2 { color: rgba(var(--paper-rgb), var(--op-tertiary)); font-size: 11px; }
  .r2 .gl { font-size: 11px; font-weight: 500; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(var(--paper-rgb), var(--op-tertiary)); align-self: center; white-space: nowrap; }

  /* desktop, open */
  #r2-res { padding: 6px 8px; display: flex; flex-direction: column; gap: 3px; flex: none; }
  #r2-res .grp { display: grid; grid-template-columns: 46px repeat(5, 102px); gap: 3px; }
  #r2-res .foot { display: flex; justify-content: space-between; gap: 12px; font-size: 11px; line-height: 14px; padding-top: 2px; color: rgba(var(--paper-rgb), var(--op-tertiary)); }
  #r2-res .fold { font-size: 11px; line-height: 14px; padding: 0 6px; margin-left: 8px; border: var(--hair); color: rgba(var(--paper-rgb), var(--op-secondary)); }
  /* desktop, folded */
  #r2-fold { display: flex; gap: 4px; padding: 4px; flex: none; }
  #r2-fold .cell { width: 104px; }
  #r2-fold .all { width: auto; padding: 0 10px; font-size: 12px; border: var(--hair); background: var(--ink-600); }
  #r2-dep { flex: none; font-size: 11px; padding: 4px 8px; }

  /* the tap card */
  #r2-card { width: 372px; flex: none; font-size: 12px; line-height: 16px; }
  #r2-card section { padding: 7px 12px; border-top: var(--hair); }
  #r2-card section:first-child { border-top: none; }
  .r2 .hd { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; color: var(--ink-050); }
  .r2 .hd .v { margin-left: auto; font-size: 14px; }
  .r2 .state { display: flex; gap: 6px; align-items: center; margin-top: 5px; padding: 3px 6px; background: var(--paper); color: var(--ink-900); font-weight: 600; border-radius: var(--radius); }
  .r2 .state.calm { background: none; color: var(--ink-100); font-weight: 400; padding: 0; }
  .r2 .say { margin-top: 5px; color: rgba(var(--paper-rgb), var(--op-secondary)); }
  .r2 .k { display: block; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(var(--paper-rgb), var(--op-tertiary)); margin-bottom: 2px; }
  .r2 .row { display: flex; justify-content: space-between; gap: 10px; }
  .r2 .row .n { min-width: 0; }
  .r2 .row .why { color: rgba(var(--paper-rgb), var(--op-tertiary)); }
  .r2 .row .q { white-space: nowrap; }
  .r2 .for b { font-weight: 600; color: var(--ink-050); }
  .r2 .acts { display: flex; gap: 6px; }
  .r2 .acts .btn { border: var(--hair); background: var(--ink-600); text-align: center; }
  .r2 .acts .btn.primary { background: var(--paper); color: var(--ink-900); }

  /* phone */
  html.touch #resource-strip { display: none !important; }
  #r2-bar { display: flex; gap: 4px; flex: none; }
  #r2-bar .l2 { font-size: 12px; }
  #r2-bar .cell { height: var(--top-h); width: 92px; background: rgba(14, 15, 17, 0.88); border: var(--hair); }
  #r2-bar .cell.warn { background: var(--paper); }
  /* ready to act is not a warning: a heavy edge, not the inverted cell */
  #r2-bar .cell.ready { border: 2px solid var(--paper); }
  #r2-bar .all { height: var(--top-h); min-width: 58px; border: var(--hair); background: var(--ink-600); display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 11px; line-height: 14px; }
  #r2-bar .all.on { background: var(--paper); color: var(--ink-900); }
  html.touch #swarm-meter.r2-away { display: none !important; }
  #r2-sheet { position: absolute; top: var(--content-t); left: var(--edge-l); right: var(--edge-r); bottom: var(--edge-b); z-index: 40;
    background: var(--ink-900); border: var(--hair); border-radius: var(--radius); display: flex; flex-direction: column; }
  #r2-sheet .top { display: flex; align-items: center; gap: 10px; padding: 0 0 0 12px; height: 46px; border-bottom: var(--hair); }
  #r2-sheet .top .x { margin-left: auto; width: 46px; height: 44px; text-align: center; font-size: 15px; }
  #r2-sheet .top .legend { font-size: 11px; color: rgba(var(--paper-rgb), var(--op-tertiary)); }
  #r2-sheet .grid { display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; }
  #r2-sheet .grp { display: grid; grid-template-columns: 76px repeat(5, 1fr); gap: 6px; }
  #r2-sheet .cell { height: 60px; padding: 4px 8px; gap: 3px; }
  #r2-sheet .l1 { font-size: 12px; }
  #r2-sheet .l2 { font-size: 15px; }
  #r2-sheet .cell.later .l2 { font-size: 11px; white-space: normal; line-height: 13px; }
  #r2-sheet .cols { display: grid; grid-template-columns: 1fr 1fr 1fr; flex: 1; min-height: 0; font-size: 12px; line-height: 16px; }
  #r2-sheet .cols > div { padding: 8px 12px; border-left: var(--hair); overflow: hidden; }
  #r2-sheet .cols > div:first-child { border-left: none; }
  #r2-sheet .back { height: 44px; padding: 0 12px; border-right: var(--hair); font-size: 12px; }
  `;

  function ensureCss() {
    if (document.getElementById('r2-css')) return;
    const st = document.createElement('style');
    st.id = 'r2-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const mk = (id, cls, html) => {
    const e = document.createElement('div');
    e.id = id; e.className = cls; e.innerHTML = html;
    return e;
  };
  function clear() {
    for (const id of ['r2-res', 'r2-fold', 'r2-dep', 'r2-card', 'r2-bar', 'r2-sheet']) document.getElementById(id)?.remove();
  }

  /** the same icons on the build cards, so a price and a stock look alike */
  function iconPrices() {
    const map = { '◆': 'metals', '◇': 'silicon', '⚙': 'parts', '▣': 'chips' };
    for (const c of document.querySelectorAll('#palette .bld-btn .cost')) {
      if (c.querySelector('svg')) continue;
      c.innerHTML = c.textContent.replace(/[◆◇⚙▣]/g, (g) => svg(map[g], 10));
      c.style.display = 'flex'; c.style.justifyContent = 'center'; c.style.alignItems = 'center'; c.style.gap = '2px';
    }
  }

  function desktop(mode) {
    ensureCss(); clear(); iconPrices();
    const left = document.getElementById('hud-left');
    let panel;
    if (mode === 'folded') {
      const ids = [...new Set([...M.warns, 'metals', 'power'])].slice(0, 5);
      panel = mk('r2-fold', 'r2 panel interactive', ids.map((id) => cell(id)).join('') + '<button class="all">All resources ▸</button>');
    } else {
      const soonest = Object.entries(M.cells).filter(([, c]) => c.later);
      const byEra = {};
      for (const [id, c] of soonest) (byEra[c.later.era] ??= []).push([id, c]);
      const laterText = Object.keys(byEra).sort().map((era, i) => {
        const names = byEra[era].map(([id]) => META[id][0]).join(' and ');
        return i === 0 ? `${names} (Era ${era}: research ${byEra[era][0][1].later.tech})` : `${names} (Era ${era})`;
      }).join(' · ');
      const rows = GROUPS.map(([g, ids]) => {
        const have = ids.filter((id) => !M.cells[id].later);
        return have.length ? `<div class="grp"><span class="gl">${g}</span>${have.map((id) => cell(id)).join('')}</div>` : '';
      }).join('');
      panel = mk('r2-res', 'r2 panel interactive', `${rows}
        <div class="foot"><span>${laterText ? `Later: ${laterText}` : 'Tap a resource for who makes and uses it.'}</span><span>▲▼ per minute <button class="fold">Fold ▴</button></span></div>`);
    }
    left.prepend(panel);
    const dep = mk('r2-dep', 'r2 panel interactive', '◎ Show deposits [I]');
    panel.after(dep);
    return true;
  }

  /** made-by / used-by rows, read from the game's own resource panel */
  async function panelRows(rid) {
    const chip = document.querySelector(`#resource-strip .chip[data-key="${rid}"]`);
    if (!chip) return { made: [], used: [] };
    chip.click();
    await frames(8);
    const out = { made: [], used: [] };
    for (const sec of document.querySelectorAll('#res-panel .res-body section')) {
      const label = sec.querySelector(':scope > .label')?.textContent ?? '';
      const into = /Produced by/i.test(label) ? out.made : /Consumed by/i.test(label) ? out.used : null;
      if (!into) continue;
      for (const r of sec.querySelectorAll('.row')) {
        const [a, b] = r.querySelectorAll(':scope > span');
        if (a && b) into.push([a.textContent.trim(), b.textContent.trim()]);
      }
    }
    document.querySelector('#res-panel-close')?.click();
    await frames(3);
    return out;
  }

  /** plain words for the panel's "+22/min · ×1 (0 running, 1 dark)". A building's figure is for ONE building, so it says "each". */
  function plainRows(rows) {
    const later = [];
    const html = rows.map(([name, val]) => {
      const [q, status = ''] = val.split(' · ');
      const b = Object.values(M.B.BUILDINGS).find((x) => x.name === name);
      if (b?.faction) return '';
      let why = status;
      let m;
      if ((m = status.match(/^×(\d+) \((\d+) running(?:, (\d+) dark)?\)/))) why = `${m[1]} built, ${m[2]} running${m[3] ? `, ${m[3]} without power` : ''}`;
      else if (/none built/.test(status)) why = 'none built yet';
      else if (/^locked/.test(status)) { later.push(name); return ''; }
      return `<div class="row"><span class="n">${name}${why ? ` <span class="why">· ${why}</span>` : ''}</span><span class="q mono">${q.replace('/min', b ? ' /min each at full power' : ' /min')}</span></div>`;
    }).join('');
    return html + (later.length ? `<div class="row"><span class="n why">Later: ${later.join(', ')}</span></div>` : '');
  }

  function neededFor(rid, max = 4) {
    const { B, T, unlocked, mine, s, unlockTech } = M;
    const costing = Object.values(B.BUILDINGS).filter((b) => !b.unit && !b.retired && !b.faction && (b.buildCost[rid] ?? 0) > 0);
    const now = costing.filter((b) => unlocked.has(b.id));
    const later = costing.filter((b) => !unlocked.has(b.id)).map((b) => ({ b, t: unlockTech(b.id) })).filter((x) => x.t).sort((a, b) => a.t.era - b.t.era);
    const techs = T.TECH_ORDER.map((id) => T.TECHS[id]).filter((t) => mine(t) && !s.techsDone.includes(t.id) && (t.costGoods?.[rid] ?? 0) > 0).sort((a, b) => a.era - b.era);
    const list = (xs, f) => xs.slice(0, max).map(f).join(', ') + (xs.length > max ? `, +${xs.length - max} more` : '');
    const out = [];
    if (now.length) out.push(`<div class="for"><b>Build now:</b> ${list(now, (b) => b.name)}</div>`);
    if (later.length) out.push(`<div class="for"><b>Build later:</b> ${list(later, (x) => `${x.b.name} (Era ${x.t.era})`)}</div>`);
    if (techs.length) out.push(`<div class="for"><b>Research:</b> ${list(techs, (t) => `${t.name} (${t.costGoods[rid]})`)}</div>`);
    if (rid === 'oxygen' || rid === 'water' || rid === 'food') out.push('<div class="for"><b>Crew:</b> everyone aboard, all the time. A new settler boards only if it can cover one more.</div>');
    if (rid === 'foils' || rid === 'launch') out.push('<div class="for"><b>Swarm:</b> each launch to the Dyson swarm</div>');
    return out.join('') || '<div class="for">Nothing else needs it yet.</div>';
  }

  function cardParts(rid, rows) {
    const c = M.cells[rid];
    const [name, say] = META[rid];
    const state = c.later ? `<div class="state calm">${svg('lock', 12)}Comes in Era ${c.later.era}. Research ${c.later.tech}, then build a ${c.later.building}.</div>`
      : c.warn && Number.isFinite(c.left) ? `<div class="state">${svg('warn', 13)}Falling ${c.rate?.text ?? ''} a minute. Runs out in ${M.fmtClock(c.left)}.</div>`
      : c.full ? '<div class="state calm">Storage is full. Makers stand by.</div>'
      : c.rate?.dir ? `<div class="state calm">${c.rate.dir > 0 ? 'Rising' : 'Falling'} ${c.rate.text} a minute.${M.s.power.demand - M.s.power.supply > 0.5 ? ' Short of power, so it is made more slowly than below.' : ''}</div>` : '<div class="state calm">Steady.</div>';
    const made = plainRows(rows.made) || '<div class="row"><span class="n">Nothing makes it yet.</span></div>';
    const used = plainRows(rows.used) || '<div class="row"><span class="n">Nothing uses it up.</span></div>';
    const maker = c.cap !== undefined || c.stock !== undefined ? Object.values(M.B.BUILDINGS).find((b) => !b.unit && !b.retired && !b.faction && (b.outputs[rid] ?? 0) > 0 && M.unlocked.has(b.id)) : null;
    return { name, say, state, made, used, needed: neededFor(rid), maker, value: c.later ? '' : c.value.replace('/', '/ ') };
  }

  async function deskCard(rid) {
    const rows = await panelRows(rid);
    desktop('open');
    const p = cardParts(rid, rows);
    const card = mk('r2-card', 'r2 panel interactive', `
      <section><div class="hd">${svg(rid, 18)}${p.name}<span class="v mono">${p.value}</span></div>${p.state}<div class="say">${p.say}</div></section>
      <section><span class="k">Made by</span>${p.made}</section>
      <section><span class="k">Used by</span>${p.used}</section>
      <section><span class="k">Needed for</span>${p.needed}</section>
      <section><div class="acts">${p.maker ? `<button class="btn primary">Show me the ${p.maker.name}</button>` : ''}<button class="btn">Close</button></div></section>`);
    document.getElementById('r2-dep').remove();
    document.getElementById('r2-res').after(card);
    document.querySelector(`#r2-res .cell[data-r="${rid}"]`).style.outline = '2px solid var(--paper)';
    return { made: rows.made, used: rows.used };
  }

  // ── phone (844×390): a short bar, one sheet with everything, one card ──
  function phoneBar(open = false) {
    ensureCss(); clear(); iconPrices();
    const res = document.getElementById('touch-res');
    // the swarm meter folds into one tile; its launch button moves behind a tap
    document.getElementById('swarm-meter')?.classList.add('r2-away');
    const sw = M.cells.swarm;
    const swarm = `<button class="cell${sw.ready ? ' ready' : ''}" data-r="swarm"><span class="l1">${svg('swarm')}<span class="nm">Swarm</span></span>
      <span class="l2 mono">${sw.ready ? '▲ launch' : sw.value}</span></button>`;
    const ids = [...new Set([...M.warns.slice(0, 2), 'metals', 'power'])].slice(0, 3);
    const n = M.warns.length;
    const bar = mk('r2-bar', 'r2 interactive', swarm + ids.map((id) => cell(id, { bar: true })).join('') +
      `<button class="all${open ? ' on' : ''}"><span>All ▾</span><span>${n ? `⚠ ${n}` : 'resources'}</span></button>`);
    res.appendChild(bar);
    res.scrollLeft = 0;
    return true;
  }

  function phoneSheet() {
    phoneBar(true);
    const rows = GROUPS.map(([g, ids]) => `<div class="grp"><span class="gl">${g}</span>${ids.map((id) => cell(id, { wide: true })).join('')}</div>`).join('');
    const sheet = mk('r2-sheet', 'r2 interactive', `
      <div class="top"><span class="hd">Resources</span><span class="legend">▲▼ change per minute · tap one for more</span><button class="x">✕</button></div>
      <div class="grid">${rows}</div>`);
    document.getElementById('ui-root').appendChild(sheet);
    return true;
  }

  async function phoneCard(rid) {
    const rows = await panelRows(rid);
    phoneBar(true);
    const p = cardParts(rid, rows);
    const sheet = mk('r2-sheet', 'r2 interactive', `
      <div class="top" style="padding-left:0"><button class="back">‹ All</button><span class="hd">${svg(rid, 18)}${p.name}</span><span class="mono" style="font-size:15px">${p.value}</span><button class="x">✕</button></div>
      <div style="padding:6px 12px 8px; font-size:12px; line-height:16px; border-bottom: var(--hair)">${p.state}<div class="say">${p.say}</div></div>
      <div class="cols">
        <div><span class="k">Made by</span>${p.made}</div>
        <div><span class="k">Used by</span>${p.used}</div>
        <div><span class="k">Needed for</span>${p.needed}</div>
      </div>`);
    document.getElementById('ui-root').appendChild(sheet);
    return true;
  }

  /** anything in the mock-up whose content is wider or taller than its box */
  function clipped() {
    const bad = [];
    for (const e of document.querySelectorAll('.r2 .cell, .r2 .l1, .r2 .l2, .r2 .foot, .r2 .cols > div, .r2 .hd, #r2-card section, #r2-bar, #r2-sheet, #r2-fold, #r2-res .grp, #r2-sheet .grp')) {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) bad.push(`${e.id || e.className} "${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}" ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`);
    }
    for (const e of document.querySelectorAll('#r2-res, #r2-fold, #r2-card, #r2-bar, #r2-sheet')) {
      const r = e.getBoundingClientRect();
      if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${e.id} off screen ${Math.round(r.right)}x${Math.round(r.bottom)}`);
    }
    const meter = document.getElementById('swarm-meter')?.getBoundingClientRect();
    const panel = (document.getElementById('r2-res') || document.getElementById('r2-fold'))?.getBoundingClientRect();
    if (meter && panel && panel.right > meter.left && panel.top < meter.bottom) bad.push(`panel meets swarm meter: ${Math.round(panel.right)} vs ${Math.round(meter.left)}`);
    const ms = document.getElementById('milestones')?.getBoundingClientRect();
    const card = document.getElementById('r2-card')?.getBoundingClientRect();
    if (ms && card && card.bottom > ms.top && card.left < ms.right) bad.push(`card meets objectives: ${Math.round(card.bottom)} vs ${Math.round(ms.top)}`);
    return bad;
  }

  window.__r2 = { read, desktop, deskCard, phoneBar, phoneSheet, phoneCard, clipped, clear, META };
})();
