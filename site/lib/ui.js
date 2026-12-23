// Small DOM helpers and the chrome every game shares.
const SVG = 'http://www.w3.org/2000/svg';
const TAGS_SVG = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text', 'tspan', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'use', 'pattern', 'mask', 'title', 'marker', 'symbol']);

function make(el, attrs, kids) {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') {
      for (const [p, x] of Object.entries(v)) (p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x));
    } else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // only ever used with art written in this repository
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

export const h = (tag, attrs, ...kids) => make(document.createElement(tag), attrs, kids);
export const s = (tag, attrs, ...kids) => make(document.createElementNS(SVG, tag), attrs, kids);
export const clear = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
export { TAGS_SVG };

const fast = () => globalThis.__fast || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const calm = fast;
/** Pause for an animation. Skipped under reduced motion and in automated playtests. */
export const sleep = (ms) => new Promise((r) => setTimeout(r, fast() ? 0 : ms));

export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`relate-arcade.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`relate-arcade.${k}`, JSON.stringify(v)); } catch { /* private window */ } },
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A modal that works with keyboard, touch and screen readers. Resolves with the chosen action's id. */
export function dialog(host, { title, body, actions = [{ id: 'ok', label: 'OK', main: true }], tone }) {
  return new Promise((resolve) => {
    const d = h('dialog', { class: `dlg ${tone ?? ''}`, 'aria-label': title });
    const close = (id) => { d.close(); d.remove(); resolve(id); };
    add(d, [
      h('h2', {}, title),
      h('div', { class: 'dlg-body' }, body),
      h('div', { class: 'dlg-acts' }, actions.map((a) => h('button', { class: a.main ? 'btn main' : 'btn', 'data-act': `dlg-${a.id}`, onclick: () => close(a.id) }, a.label))),
    ]);
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
    host.append(d);
    d.showModal();
    d.querySelector('.btn.main')?.focus({ preventScroll: true });
    d.scrollTop = 0;
  });
}

export function toaster(host) {
  const box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  host.append(box);
  return (msg, tone = '') => {
    for (const old of box.children) if (old.textContent === msg) old.remove();
    const t = h('div', { class: `toast ${tone}` }, msg);
    box.append(t);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3600);
  };
}

/**
 * An SVG that fills its parent and is drawn in real pixels, so text and touch targets keep their size on
 * every screen. draw(w, h) returns the children. Call the returned function to redraw.
 */
export function board(host, draw, attrs = {}) {
  const el = s('svg', attrs);
  host.append(el);
  let w = 0; let hh = 0;
  const paint = () => {
    if (!w || !hh) return;
    el.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    clear(el, draw(w, hh));
  };
  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (Math.abs(r.width - w) < 1 && Math.abs(r.height - hh) < 1) return;
    w = r.width; hh = r.height; paint();
  });
  ro.observe(host);
  const r0 = host.getBoundingClientRect(); w = r0.width; hh = r0.height;
  paint();
  paint.el = el;
  paint.stop = () => ro.disconnect();
  return paint;
}

/** Makes an SVG group act as a button for mouse, touch, keyboard and screen readers. */
export const tappable = (label, fn, extra = {}) => ({
  role: 'button', tabindex: 0, 'aria-label': label, class: 'tap', onclick: fn,
  onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } }, ...extra,
});
