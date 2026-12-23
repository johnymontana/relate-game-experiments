import { h, clear } from '../../lib/ui.js';
import { Hollow, LEVELS, WRAITHS } from './logic.js';

export function start(ctx) {
  let g; let level = Math.min(ctx.save('level') ?? 0, LEVELS.length - 1); let raf = 0; let last = 0; let dead = false; let paused = true;
  let floor = []; let ghosts = []; let ghostAt = 0; let flash = 0; let began = false;
  const cv = h('canvas', { tabindex: 0, 'aria-label': 'The crypt. Arrow keys to run, space to drop a bar.' });
  const wrap = h('div', { class: 'board' }, cv);
  const side = h('div', { class: 'side' });
  ctx.stage.append(h('div', { class: 'split' }, wrap, side));
  const x = cv.getContext('2d');

  function deal(l = level) {
    level = l; ctx.save('level', level);
    const r = wrap.getBoundingClientRect();
    g = new Hollow(ctx.world(), { level, seed: ctx.newSeed(), wide: r.width > r.height * 1.1 });
    began = false; paused = false; ghosts = []; readFloor(); panel(); last = 0;
  }
  const readFloor = () => { floor = g.crypt.q('MATCH (a:Cell)-[:PATH]->(b:Cell) RETURN a.x AS ax, a.y AS ay, b.x AS bx, b.y AS by'); };

  let hud = {};
  function panel() {
    hud = { c: h('b', {}, `${g.total - g.candles.size} of ${g.total}`), l: h('b', {}, g.lives), b: h('b', {}, g.bars) };
    clear(side, h('div', { class: 'meters' }, h('span', {}, 'Candles ', hud.c), h('span', {}, 'Lives ', hud.l), h('span', {}, 'Bars ', hud.b)),
      h('div', { class: 'hw-cast' }, g.rules.pack.map((k) => h('div', { style: { '--c': WRAITHS[k].color } }, h('i'), h('span', {}, h('b', {}, WRAITHS[k].name), h('span', {}, ` ${WRAITHS[k].what}`))))),
      h('div', { class: 'acts' }, h('button', { class: 'btn main', 'data-act': 'bar', onclick: bar }, 'Drop a bar behind you')));
  }
  const sync = () => { hud.c.textContent = `${g.total - g.candles.size} of ${g.total}`; hud.l.textContent = g.lives; hud.b.textContent = g.bars; };
  function bar() { began = true; if (g.bar()) { readFloor(); sync(); } cv.focus({ preventScroll: true }); }

  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
  const key = (e) => {
    if (e.target.closest?.('dialog,textarea,.lens') || !g) return;
    const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (d) { g.steer(d); began = true; e.preventDefault(); } else if (e.key === ' ') { bar(); e.preventDefault(); }
  };
  addEventListener('keydown', key);
  let from = null;
  wrap.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', (e) => {
    if (!from) return; const dx = e.clientX - from[0]; const dy = e.clientY - from[1];
    if (Math.hypot(dx, dy) < 16) return;
    g.steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); began = true; from = [e.clientX, e.clientY];
  });
  wrap.addEventListener('pointerup', () => { from = null; });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!g) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0); last = now;
    const modal = ctx.shell.querySelector('dialog[open]');
    if (!paused && began && !modal && !document.hidden) {
      g.tick(dt);
      const ev = g.take();
      for (const e of ev) {
        if (e.kind === 'spotted') ctx.toast(`The ${WRAITHS[e.by].name} has seen you.`, 'bad');
        if (e.kind === 'met' && e.told) ctx.toast(`The ${WRAITHS[e.a].name} and the ${WRAITHS[e.b].name} traded what they know.`);
        if (e.kind === 'bump') ctx.toast(`The ${WRAITHS[e.by].name} walked into your bar.`, 'good');
        if (e.kind === 'stuck') ctx.toast('A bar there would seal you in.');
        if (e.kind === 'caught') flash = 1;
        if (e.kind === 'candle' && !e.left) ctx.toast('Every candle is out. The gate is open.', 'good');
      }
      if (ev.length) sync();
      if (g.over && !paused) { paused = true; finish(); }
    }
    if (now - ghostAt > 160) { ghostAt = now; ghosts = g.wraiths.map((w) => { const b = g.belief(w.mind); return b && { cell: b.cell, color: WRAITHS[w.k].color, age: g.t - b.at }; }).filter(Boolean); }
    draw(now, dt);
  }

  function draw(now, dt) {
    const W = wrap.clientWidth; const H = wrap.clientHeight; const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#0d1210'; x.fillRect(0, 0, W, H);
    const c = Math.min((W - 24) / g.W, (H - 24) / g.H); const ox = (W - c * g.W) / 2 + c / 2; const oy = (H - c * g.H) / 2 + c / 2;
    const X = (v) => ox + v * c; const Y = (v) => oy + v * c;
    x.lineCap = 'round';
    for (const [w, col, dy] of [[0.78, '#060908', 0.06], [0.7, '#5a6a5e', 0], [0.56, '#73836f', -0.03]]) {
      x.strokeStyle = col; x.lineWidth = c * w; x.beginPath();
      for (const e of floor) { x.moveTo(X(e.ax), Y(e.ay + dy)); x.lineTo(X(e.bx), Y(e.by + dy)); }
      x.stroke();
    }
    x.fillStyle = 'rgba(20,28,23,.22)';
    for (let i = 0; i < g.W * g.H; i++) if ((i * 7919) % 5 < 2) x.fillRect(X(i % g.W) - c * 0.16, Y(Math.floor(i / g.W)) - c * 0.1, c * 0.32, c * 0.2);
    for (const [a, b] of g.barred) {
      const mx = X(((a % g.W) + (b % g.W)) / 2); const my = Y((Math.floor(a / g.W) + Math.floor(b / g.W)) / 2); const hz = Math.floor(a / g.W) === Math.floor(b / g.W);
      x.save(); x.translate(mx, my); if (!hz) x.rotate(Math.PI / 2);
      x.fillStyle = '#c98a3c'; for (let k = -2; k <= 2; k++) x.fillRect(-c * 0.09, k * c * 0.13 - c * 0.045, c * 0.18, c * 0.09); x.fillStyle = '#7d5220'; x.fillRect(-c * 0.03, -c * 0.33, c * 0.06, c * 0.66); x.restore();
    }
    const gx = X(g.gate % g.W); const gy = Y(Math.floor(g.gate / g.W)); const open = !g.candles.size;
    x.fillStyle = open ? '#ffe9a8' : '#2a2018'; x.beginPath(); x.arc(gx, gy - c * 0.06, c * 0.26, Math.PI, 0); x.rect(gx - c * 0.26, gy - c * 0.06, c * 0.52, c * 0.3); x.fill();
    if (!open) { x.strokeStyle = '#a1927a'; x.lineWidth = c * 0.05; x.beginPath(); for (let k = -1; k <= 1; k++) { x.moveTo(gx + k * c * 0.14, gy - c * 0.28); x.lineTo(gx + k * c * 0.14, gy + c * 0.24); } x.stroke(); }
    for (const id of g.candles) {
      const px = X(id % g.W); const py = Y(Math.floor(id / g.W)); const f = 1 + Math.sin(now / 90 + id) * 0.12;
      const gl = x.createRadialGradient(px, py, 0, px, py, c * 0.95); gl.addColorStop(0, 'rgba(255,190,90,.55)'); gl.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = gl; x.fillRect(px - c, py - c, c * 2, c * 2);
      x.fillStyle = '#f7ecd0'; x.fillRect(px - c * 0.07, py - c * 0.04, c * 0.14, c * 0.26);
      x.fillStyle = '#ffb02e'; x.beginPath(); x.ellipse(px, py - c * 0.15, c * 0.07 * f, c * 0.13 * f, 0, 0, 7); x.fill();
    }
    for (const q of ghosts) {
      const px = X(q.cell % g.W); const py = Y(Math.floor(q.cell / g.W));
      x.globalAlpha = Math.max(0.35, 0.9 - q.age * 0.05); x.strokeStyle = q.color; x.lineWidth = 2.5; x.setLineDash([4, 4]); cloak(px, py, c * 0.3); x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    }
    const y = g.you; const yx = X(y.x); const yy = Y(y.y);
    if (!g.safe || Math.floor(now / 120) % 2) {
      cloak(yx, yy, c * 0.27); x.fillStyle = '#f2ead6'; x.fill(); x.fillStyle = '#3a2413'; x.beginPath(); x.ellipse(yx, yy - c * 0.08, c * 0.11, c * 0.12, 0, 0, 7); x.fill();
      x.fillStyle = '#ffab3d'; x.fillRect(yx + c * 0.12, yy + c * 0.02, c * 0.12, c * 0.15);
    }
    for (const w of g.wraiths) {
      const px = X(w.x); const py = Y(w.y) + Math.sin(now / 260 + px) * c * 0.03; const col = WRAITHS[w.k].color;
      cloak(px, py, c * 0.34, true); x.fillStyle = col; x.fill();
      x.fillStyle = '#10150f'; x.beginPath(); x.ellipse(px, py - c * 0.09, c * 0.17, c * 0.15, 0, 0, 7); x.fill();
      x.fillStyle = w.chasing ? '#fff' : col; for (const k of [-1, 1]) { x.beginPath(); x.arc(px + k * c * 0.065, py - c * 0.09, c * 0.034 * (w.chasing ? 1.5 : 1), 0, 7); x.fill(); }
    }
    const R = Math.max(W, H); const d = x.createRadialGradient(yx, yy, c * 1.2, yx, yy, Math.max(c * 6, R * 0.55)); d.addColorStop(0, 'rgba(8,12,9,0)'); d.addColorStop(1, 'rgba(8,12,9,.62)'); x.fillStyle = d; x.fillRect(0, 0, W, H);
    if (flash > 0) { x.fillStyle = `rgba(214,60,30,${flash * 0.6})`; x.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 2); }
    if (!began) { x.fillStyle = '#f2ead6'; x.font = '700 18px "Atkinson Hyperlegible",sans-serif'; x.textAlign = 'center'; const t = matchMedia('(pointer:coarse)').matches ? 'Swipe to run' : 'Arrow keys to run, space to drop a bar'; const m = x.measureText(t).width; x.fillStyle = '#1a231f'; x.fillRect(W / 2 - m / 2 - 14, H / 2 - 22, m + 28, 40); x.fillStyle = '#f2ead6'; x.fillText(t, W / 2, H / 2 + 5); }
  }
  function cloak(px, py, r, ragged) {
    x.beginPath(); x.moveTo(px - r, py + r); x.bezierCurveTo(px - r, py - r * 0.5, px - r * 0.5, py - r * 1.1, px, py - r * 1.1); x.bezierCurveTo(px + r * 0.5, py - r * 1.1, px + r, py - r * 0.5, px + r, py + r);
    if (ragged) { x.lineTo(px + r * 0.6, py + r * 0.65); x.lineTo(px + r * 0.25, py + r); x.lineTo(px, py + r * 0.65); x.lineTo(px - r * 0.3, py + r); x.lineTo(px - r * 0.6, py + r * 0.65); }
    x.closePath();
  }

  async function finish() {
    const won = g.over === 'won'; const sc = won ? Math.max(10, Math.round(400 - g.t * 4) + g.lives * 50 + g.bars * 25) : 0; const best = ctx.best() ?? 0;
    if (sc > best) ctx.best(sc);
    const s = ctx.shell && globalThis.__arcade.world.summary();
    const more = won && level < LEVELS.length - 1;
    const a = await ctx.dialog({ title: won ? 'Out into the air' : 'The dark keeps you', body: [h('p', {}, won ? `${g.rules.name} cleared in ${Math.round(g.t)} seconds for ${sc} points.` : 'Bars buy the most time when a wraith is chasing you and has not seen you drop them.'), h('p', { class: 'quiet' }, `${s.queries} statements ran across ${s.open} databases while you played, half of them in under ${Math.max(0.1, s.p50).toFixed(1)} ms.`)],
      actions: [more ? { id: 'next', label: `Down to ${LEVELS[level + 1].name.toLowerCase()}`, main: true } : { id: 'again', label: 'Play again', main: true }, ...(more ? [{ id: 'again', label: 'Same level again' }] : level && !won ? [{ id: 'up', label: 'Back up a level' }] : [])] });
    if (!dead) deal(a === 'next' ? level + 1 : a === 'up' ? level - 1 : level);
  }

  deal();
  raf = requestAnimationFrame(frame);
  return { destroy() { dead = true; cancelAnimationFrame(raf); removeEventListener('keydown', key); }, get logic() { return g; }, deal };
}
