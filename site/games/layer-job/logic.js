// Layer Job: one building, four databases that describe it.
//
// building   rooms, doors, vents, and you
// power      breakers and what each one feeds
// network    terminals, hubs, and the cameras and locks they can reach
// guards     the floor as the guards know it (no vents), their beats and where they have been called
//
// The layers share ids and nothing else. Pulling a breaker is a write to one of them; what it means for
// a door, a camera or a terminal has to be worked out by asking the others.
import { seed as sow } from '../../lib/relate.js';
import { draft } from './model.js';

export const LAYERS = { building: { name: 'Building', color: '#ffffff' }, power: { name: 'Power', color: '#ffd23f' }, network: { name: 'Network', color: '#7ff0c5' }, guards: { name: 'Guards', color: '#ff8d7a' } };
export const LEVELS = [
  { name: 'The pawnbroker', seed: 5002731, spec: { rooms: 9, extra: 2, vents: 1, breakers: 1, terminals: 1, cams: 2, locks: 1, hubs: 1, guards: 1 } },
  { name: 'The dentist upstairs', seed: 6003154, spec: { rooms: 10, extra: 2, vents: 1, breakers: 1, terminals: 1, cams: 3, locks: 2, hubs: 1, guards: 1 } },
  { name: 'The auction house', seed: 2002522, spec: { rooms: 12, extra: 3, vents: 1, breakers: 2, terminals: 1, cams: 3, locks: 2, hubs: 2, guards: 1 } },
  { name: 'The records office', seed: 3000080, spec: { rooms: 14, extra: 4, vents: 2, breakers: 2, terminals: 2, cams: 4, locks: 3, hubs: 2, guards: 2 } },
  { name: 'The mint', seed: 4000036, spec: { rooms: 16, extra: 4, vents: 2, breakers: 3, terminals: 2, cams: 5, locks: 4, hubs: 3, guards: 2 } },
];

export class LayerJob {
  constructor(world, { level = 0 } = {}) {
    this.w = world; this.level = level; const L = (this.L = draft(LEVELS[level].seed, LEVELS[level].spec)); this.turn = 0; this.over = null; this.alarms = 0;
    const open = (k, note) => world.open(k, { label: LAYERS[k].name, color: LAYERS[k].color, note });
    const doorId = (i) => L.devices.find((d) => d.door === i)?.id ?? `door${i}`;
    this.building = open('building', 'Rooms, doors and vents. A maglock is open when its power is off or somebody has released it.');
    sow(this.building, [...L.rooms.map((r, i) => ['Room', { id: i, ...r, vault: i === L.vault, exit: i === L.start }]), ['You', { id: 'you', loot: false }]],
      [...L.doors.map((d, i) => [d.a, d.kind === 'vent' ? 'VENT' : 'DOOR', d.b, { id: doorId(i), lock: d.kind === 'lock', x: d.x, y: d.y, flat: d.flat }]), ['you', 'IN', L.start]]);
    this.power = open('power', 'What each breaker feeds. A guard who reaches a breaker room switches it back on.');
    sow(this.power, [...L.breakers.map((room, i) => ['Breaker', { id: `brk${i}`, room, on: true }]), ...L.devices.map((d) => ['Device', { id: d.id, kind: d.kind }])], L.power.map(([b, id]) => [`brk${b}`, 'FEEDS', id]));
    this.network = open('network', 'What each terminal can reach, through hubs that need power.');
    sow(this.network, [...L.terminals.map((room, i) => ['Terminal', { id: `term${i}`, room }]), ...L.devices.map((d) => [d.kind === 'hub' ? 'Hub' : 'Device', { id: d.id, kind: d.kind, ...(d.kind === 'cam' ? { room: d.room } : {}), ...(d.kind !== 'hub' ? { released: false } : {}) }])], L.net.map(([a, b]) => [a, 'LINK', b]));
    this.guards = open('guards', 'The guards’ own floor plan. It has no vents on it.');
    sow(this.guards, [...L.rooms.map((_, i) => ['Room', { id: i }]), ...L.guards.map((b, i) => ['Guard', { id: `g${i}`, leg: 0 }]), ...L.guards.flatMap((b, i) => b.map((room, k) => ['Post', { id: `g${i}p${k}`, room }]))],
      [...L.doors.filter((d) => d.kind !== 'vent').map((d) => [d.a, 'DOOR', d.b]), ...L.guards.flatMap((b, i) => [[`g${i}`, 'AT', b[0]], [`g${i}`, 'ON', `g${i}p0`], ...b.map((_, k) => [`g${i}p${k}`, 'NEXT', `g${i}p${(k + 1) % b.length}`])])]);
  }

  me() { return this.building.row('MATCH (y:You)-[:IN]->(r:Room) RETURN r.id AS at, y.loot AS loot'); }
  rooms() { return this.building.q('MATCH (r:Room) RETURN r.id AS id, r.x AS x, r.y AS y, r.w AS w, r.h AS h, r.vault AS vault, r.exit AS exit ORDER BY id'); }
  doors() { return this.building.q('MATCH (a:Room)-[d:DOOR|VENT]->(b:Room) RETURN d.id AS id, type(d) AS kind, d.lock AS lock, d.x AS x, d.y AS y, d.flat AS flat, a.id AS a, b.id AS b'); }
  breakers() { return this.power.q('MATCH (b:Breaker) RETURN b.id AS id, b.room AS room, b.on AS on, [(b)-[:FEEDS]->(d) | d.id] AS feeds ORDER BY id'); }
  powered() { return this.power.col('MATCH (:Breaker {on: true})-[:FEEDS]->(d:Device) RETURN d.id'); }
  released() { return this.network.col('MATCH (d:Device {released: true}) RETURN d.id'); }
  terminals() { return this.network.q('MATCH (t:Terminal) RETURN t.id AS id, t.room AS room ORDER BY id'); }
  watch() { return this.guards.q('MATCH (g:Guard)-[:AT]->(r:Room), (g)-[:ON]->(p:Post) OPTIONAL MATCH (g)-[:CALLED_TO]->(c:Room) RETURN g.id AS id, r.id AS at, p.room AS post, c.id AS call ORDER BY id'); }

  /** Network layer, filtered by what the power layer says is alive. */
  controls(term, live = this.powered()) {
    this.w.total.crossings++;
    return this.network.col(`MATCH ANY SHORTEST (:Terminal {id: $term}) ((a)-[:LINK]-(b WHERE b.id IN $live))+ (d:Device {released: false})
      RETURN d.id AS id ORDER BY id`, { term, live });
  }
  /** Building layer, filtered by power and by what has been released. */
  exits() {
    this.w.total.crossings += 2;
    return this.building.q(`MATCH (:You)-[:IN]->(r:Room)-[d:DOOR|VENT]-(n:Room) WHERE type(d) = 'VENT' OR NOT d.lock OR NOT d.id IN $live OR d.id IN $free RETURN DISTINCT n.id AS to, type(d) AS by ORDER BY to`, { live: this.powered(), free: this.released() });
  }
  /** Rooms with a working camera in them. */
  eyes() { this.w.total.crossings++; return this.network.q('MATCH (c:Device {kind: "cam"}) RETURN c.id AS id, c.room AS room, c.released AS looped, c.id IN $live AS live ORDER BY id', { live: this.powered() }); }

  /** What would pulling this breaker do? The power layer tries it and rolls back; the network layer is asked what is left. */
  whatIf(id) {
    const live = this.power.suppose((p) => { p.q('MATCH (b:Breaker {id: $id}) SET b.on = false', { id }); return p.col('MATCH (:Breaker {on: true})-[:FEEDS]->(d:Device) RETURN d.id'); });
    const now = this.powered(); const lost = now.filter((x) => !live.includes(x)); const free = this.released();
    const cut = [...new Set(this.terminals().flatMap((t) => { const left = this.controls(t.id, live); return this.controls(t.id, now).filter((x) => !left.includes(x)); }))];
    return { lost, cams: lost.filter((x) => x.startsWith('cam') && !free.includes(x)), locks: lost.filter((x) => x.startsWith('lock') && !free.includes(x)), cut };
  }

  options() {
    if (this.over) return [];
    const { at } = this.me(); const out = [{ kind: 'wait' }, ...this.exits().map((e) => ({ kind: 'move', to: e.to, by: e.by }))];
    const b = this.power.row('MATCH (b:Breaker {room: $at, on: true}) RETURN b.id AS id', { at }); if (b) out.push({ kind: 'cut', breaker: Number(b.id.slice(3)) });
    const t = this.network.row('MATCH (t:Terminal {room: $at}) RETURN t.id AS id', { at }); if (t) for (const id of this.controls(t.id)) out.push({ kind: 'hack', id });
    return out;
  }

  #call(room) {
    this.guards.q(`MATCH (g:Guard)-[:AT]->(r:Room) MATCH p = ANY SHORTEST (r)-[:DOOR]-*(t:Room {id: $room})
      WITH g, t, length(p) AS d ORDER BY d, g.id LIMIT 1 OPTIONAL MATCH (g)-[old:CALLED_TO]->() DELETE old CREATE (g)-[:CALLED_TO]->(t)`, { room });
  }
  #hop(at, to) { return at === to ? at : this.guards.val('MATCH (:Room {id: $at})-[:DOOR]-(n:Room) MATCH p = ANY SHORTEST (n)-[:DOOR]-*(:Room {id: $to}) RETURN n.id AS id ORDER BY length(p), id LIMIT 1', { at, to }); }

  act(m) {
    if (this.over) return null; const ev = { ...m, guards: [] }; this.turn++;
    if (m.kind === 'move') this.building.q('MATCH (y:You)-[i:IN]->() DELETE i WITH y MATCH (r:Room {id: $to}) CREATE (y)-[:IN]->(r)', { to: m.to });
    if (m.kind === 'cut') { const id = `brk${m.breaker}`; ev.effect = this.whatIf(id); const room = this.power.val('MATCH (b:Breaker {id: $id}) SET b.on = false RETURN b.room', { id }); this.#call(room); }
    if (m.kind === 'hack') this.network.q('MATCH (d:Device {id: $id}) SET d.released = true', { id: m.id });
    const { at } = this.me();
    if (this.watch().some((g) => g.at === at)) { this.over = 'caught'; return ev; }
    if (at === this.L.vault) { ev.loot = !this.me().loot; this.building.q('MATCH (y:You) SET y.loot = true'); }
    if (this.eyes().some((c) => c.room === at && c.live && !c.looped)) { this.alarms++; ev.seen = true; this.#call(at); if (this.alarms >= 3) { this.over = 'sealed'; return ev; } }
    if (at === this.L.start && this.me().loot) { this.over = 'won'; return ev; }
    for (const g of this.watch()) {
      let to;
      if (g.call != null) to = this.#hop(g.at, g.call); else if (g.at !== g.post) to = this.#hop(g.at, g.post);
      else to = this.guards.val('MATCH (g:Guard {id: $id})-[o:ON]->(p)-[:NEXT]->(n) DELETE o CREATE (g)-[:ON]->(n) RETURN n.room', { id: g.id });
      this.guards.q('MATCH (g:Guard {id: $id})-[a:AT]->() DELETE a WITH g MATCH (r:Room {id: $to}) CREATE (g)-[:AT]->(r) WITH g, r OPTIONAL MATCH (g)-[c:CALLED_TO]->(r) DELETE c', { id: g.id, to });
      if (this.power.val('MATCH (b:Breaker {room: $to, on: false}) SET b.on = true RETURN b.id', { to })) ev.restored = true;
      ev.guards.push({ id: g.id, from: g.at, to }); if (to === at) this.over = 'caught';
    }
    return ev;
  }

  /** Where each guard goes next if nothing disturbs them, for the arrows on the plan. */
  next() { return this.watch().map((g) => ({ id: g.id, at: g.at, called: g.call != null, to: g.call != null ? this.#hop(g.at, g.call) : g.at !== g.post ? this.#hop(g.at, g.post) : this.guards.val('MATCH (:Guard {id: $id})-[:ON]->()-[:NEXT]->(n) RETURN n.room', { id: g.id }) })); }

  /** The four databases, read back into the model's terms. */
  state() {
    const { at, loot } = this.me();
    const legs = this.guards.q('MATCH (g:Guard)-[:ON]->(p) RETURN g.id AS id, p.id AS p ORDER BY id').map((x) => Number(x.p.split('p')[1]));
    return { at, loot, alarms: this.alarms, off: this.breakers().reduce((m, b, i) => m | (b.on ? 0 : 1 << i), 0), hacked: this.released().sort().map((x) => `${x} `).join(''), turn: this.turn, over: this.over, guards: this.watch().map((g, i) => ({ at: g.at, leg: legs[i], call: g.call ?? -1 })) };
  }
  score() { return this.over === 'won' ? Math.max(10, 200 - this.turn * 3 - this.alarms * 25) : 0; }
}
