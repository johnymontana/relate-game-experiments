// The Graph Lens: a live look into every database a game has open.
//
// It draws what is really stored, lists what was really run and how long it took, and has a read-only
// Cypher prompt per database. Its own reads go through GraphDb.peek, so they never show up in the numbers.
import { h, clear, calm } from './ui.js';

const CAP = 160; // nodes drawn at most

// Without cross-origin isolation the browser's clock moves in steps of 0.1 ms, so anything quicker reads as zero.
const span = (ms) => (ms < 0.1 && !globalThis.crossOriginIsolated ? 'under 0.1 ms' : `${ms.toFixed(globalThis.crossOriginIsolated ? 2 : 1)} ms`);

export class Lens {
  constructor({ onToggle }) {
    this.open = false;
    this.onToggle = onToggle;
    this.world = null;
    this.current = null;
    this.broken = new Set(); // seals the player chose to break
    this.pos = new Map();
    this.tabs = h('div', { class: 'lens-tabs', role: 'tablist', 'aria-label': 'Open databases' });
    this.canvas = h('canvas', { class: 'lens-canvas', 'aria-label': 'Drawing of the selected database' });
    this.cover = h('div', { class: 'lens-cover', hidden: true });
    this.note = h('p', { class: 'lens-note' });
    this.stats = h('dl', { class: 'lens-stats' });
    this.feed = h('ol', { class: 'lens-feed' });
    this.input = h('textarea', { id: 'lens-cypher', rows: 2, spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'Read-only Cypher' });
    this.input.value = 'MATCH (n) RETURN labels(n)[0] AS label, count(*) AS n';
    this.output = h('div', { class: 'lens-out' });
    this.el = h('aside', { class: 'lens', hidden: true, 'aria-label': 'Graph Lens' },
      h('header', {},
        h('h2', {}, 'Graph Lens'),
        h('button', { class: 'icon', 'aria-label': 'Close the lens', 'data-act': 'lens-close', onclick: () => this.toggle(false) }, '\u00d7')),
      this.tabs,
      h('div', { class: 'lens-view' }, this.canvas, this.cover),
      this.note,
      this.stats,
      h('h3', {}, 'Latest statements'),
      this.feed,
      h('h3', {}, 'Ask it yourself (read only)'),
      h('form', { class: 'lens-ask', onsubmit: (e) => { e.preventDefault(); this.ask(); } },
        this.input, h('button', { class: 'btn', type: 'submit' }, 'Run')),
      this.output);
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.ask(); }
    });
  }

  attach(world) {
    this.world = world;
    this.current = null;
    this.broken.clear();
    this.pos.clear();
    this.dirty = true;
    clear(this.output);
  }

  toggle(on = !this.open) {
    this.open = on;
    this.el.hidden = !on;
    this.onToggle?.(on);
    if (on) { this.dirty = true; this.loop(); }
  }

  select(name) { this.current = name; this.dirty = true; clear(this.output); }

  loop() {
    if (!this.open) return;
    if (this.world) this.refresh();
    this.raf = requestAnimationFrame(() => this.loop());
  }

  refresh() {
    const w = this.world;
    const now = performance.now();
    const names = [...w.dbs.keys()];
    if (!names.includes(this.current)) { this.current = names[0] ?? null; this.dirty = true; }
    const key = names.join('|') + this.current;
    if (key !== this.tabKey) { this.tabKey = key; this.drawTabs(names); this.dirty = true; }
    if (this.seen !== w.total.queries && now - (this.fedAt ?? 0) > 250) {
      this.seen = w.total.queries; this.fedAt = now; this.drawFeed(); this.drawStats();
    }
    const db = this.current && w.dbs.get(this.current);
    if (!db) return;
    if ((this.dirty || db.version !== this.drawnVersion) && now - (this.graphAt ?? 0) > 200) {
      this.dirty = false; this.graphAt = now; this.drawnVersion = db.version;
      this.read(db);
    }
    this.step(); this.paint();
  }

  drawTabs(names) {
    clear(this.tabs, names.map((n) => {
      const m = this.world.dbs.get(n).meta;
      return h('button', { role: 'tab', 'aria-selected': String(n === this.current), style: { '--c': m.color }, onclick: () => this.select(n) },
        h('i'), m.label, m.sealed && !this.broken.has(n) ? ' (sealed)' : '');
    }));
  }

  sealed(db) { return db.meta.sealed && !this.broken.has(db.name); }

  read(db) {
    const c = db.counts();
    this.note.textContent = `${db.meta.note ? `${db.meta.note} ` : ''}${c.nodes} nodes, ${c.rels} relationships.`;
    if (this.sealed(db)) {
      this.graph = { nodes: [], links: [] };
      this.cover.hidden = false;
      clear(this.cover, h('p', {}, 'Sealed while you play. Its contents would give the game away.'),
        h('button', { class: 'btn', onclick: () => { this.broken.add(db.name); this.tabKey = ''; this.dirty = true; } }, 'Break the seal'));
      return;
    }
    this.cover.hidden = true;
    const ns = db.peek(`MATCH (n) RETURN elementId(n) AS i, labels(n)[0] AS l, coalesce(n.name, n.label, n.id, '') AS t LIMIT ${CAP}`).rows;
    const at = new Map();
    const seedPos = (i, k) => { const a = k * 2.4; const r = 8 * Math.sqrt(k + 1); return { x: Math.cos(a) * r, y: Math.sin(a) * r }; };
    const nodes = ns.map((n, k) => {
      const id = `${db.name}:${n.i}`;
      const p = this.pos.get(id) ?? seedPos(n.i, k);
      const o = { id, l: n.l ?? '', t: String(n.t ?? ''), x: p.x, y: p.y, vx: 0, vy: 0, d: 0 };
      this.pos.set(id, o); at.set(n.i, o);
      return o;
    });
    const links = [];
    for (const r of db.peek(`MATCH (a)-[r]->(b) RETURN elementId(a) AS s, elementId(b) AS t, type(r) AS y LIMIT ${CAP * 4}`).rows) {
      const a = at.get(r.s); const b = at.get(r.t);
      if (a && b) { links.push({ a, b, y: r.y }); a.d++; b.d++; }
    }
    this.graph = { nodes, links };
    this.heat = 1;
    if (calm()) for (let i = 0; i < 120; i++) this.step();
  }

  step() {
    const g = this.graph;
    if (!g || !(this.heat > 0.02)) return;
    this.heat *= 0.985;
    const { nodes, links } = g;
    const k = 26;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = a.x - b.x; let dy = a.y - b.y;
        const d2 = dx * dx + dy * dy + 0.01;
        if (d2 > 14400) continue;
        const f = (k * k) / d2;
        dx *= f; dy *= f;
        a.vx += dx; a.vy += dy; b.vx -= dx; b.vy -= dy;
      }
      a.vx -= a.x * 0.02; a.vy -= a.y * 0.02;
    }
    for (const { a, b } of links) {
      const dx = b.x - a.x; const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = ((d - k * 1.3) / d) * 0.08;
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    }
    for (const n of nodes) {
      const v = Math.hypot(n.vx, n.vy);
      const lim = Math.min(1, 12 / (v || 1)) * this.heat * 0.6;
      n.x += n.vx * lim; n.y += n.vy * lim; n.vx *= 0.4; n.vy *= 0.4;
    }
  }

  paint() {
    const c = this.canvas; const g = this.graph;
    if (!g) return;
    const w = c.clientWidth; const hgt = c.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hgt * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hgt * dpr); }
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, w, hgt);
    if (!g.nodes.length) return;
    let x0 = 1e9; let y0 = 1e9; let x1 = -1e9; let y1 = -1e9;
    for (const n of g.nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
    const z = Math.min(2.2, (w - 60) / (x1 - x0 + 1), (hgt - 40) / (y1 - y0 + 1));
    const px = (n) => w / 2 + (n.x - (x0 + x1) / 2) * z;
    const py = (n) => hgt / 2 + (n.y - (y0 + y1) / 2) * z;
    x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1;
    x.beginPath();
    for (const { a, b } of g.links) { x.moveTo(px(a), py(a)); x.lineTo(px(b), py(b)); }
    x.stroke();
    const small = g.nodes.length > 60;
    x.font = '12px "Atkinson Hyperlegible", sans-serif'; x.textAlign = 'center';
    for (const n of g.nodes) {
      const r = Math.min(9, 4 + Math.sqrt(n.d));
      x.fillStyle = shade(n.l);
      x.beginPath(); x.arc(px(n), py(n), r, 0, 7); x.fill();
      if (!small || n.d > 6) { x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(n.t.slice(0, 16), px(n), py(n) - r - 3); }
    }
  }

  drawStats() {
    const t = this.world.summary();
    clear(this.stats, [
      ['Open now', t.open], ['Statements', t.queries], ['Median', `${t.p50.toFixed(2)} ms`], ['95th pct', `${t.p95.toFixed(2)} ms`],
    ].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v)))));
  }

  drawFeed() {
    const rows = this.world.log.slice(-14).reverse();
    clear(this.feed, rows.map((e) => {
      const hide = this.sealed(e.db);
      return h('li', { style: { '--c': e.db.meta.color } },
        h('span', { class: 'lens-who' }, h('b', {}, e.db.meta.label), h('span', {}, `${span(e.ms)}, ${e.rows} ${e.rows === 1 ? 'row' : 'rows'}`)),
        h('code', {}, hide && e.wrote ? '(a write you should not see yet)' : e.cypher.replace(/\s+/g, ' ').trim()));
    }));
  }

  ask() {
    const db = this.world?.dbs.get(this.current);
    if (!db) return;
    if (this.sealed(db)) { clear(this.output, h('p', {}, 'Break the seal first.')); return; }
    try {
      const t = performance.now();
      const r = db.peek(this.input.value);
      const ms = performance.now() - t;
      const cell = (v) => (v == null ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v)).slice(0, 120);
      clear(this.output,
        h('p', {}, `${r.rows.length} ${r.rows.length === 1 ? 'row' : 'rows'} in ${ms.toFixed(2)} ms`),
        h('div', { class: 'scroll' }, h('table', {},
          h('thead', {}, h('tr', {}, r.columns.map((c) => h('th', {}, c)))),
          h('tbody', {}, r.rows.slice(0, 40).map((row) => h('tr', {}, r.columns.map((c) => h('td', {}, cell(row[c])))))))));
    } catch (err) {
      clear(this.output, h('p', { class: 'bad' }, err.message.slice(0, 400)));
    }
  }
}

const HUES = ['#ffb454', '#6fd3c7', '#ff8aa1', '#a8d672', '#8fb8ff', '#f2e077', '#d9a2ff', '#ff9d6e', '#b7c7cf'];
const seenLabel = new Map();
function shade(l) {
  if (!seenLabel.has(l)) seenLabel.set(l, HUES[seenLabel.size % HUES.length]);
  return seenLabel.get(l);
}
