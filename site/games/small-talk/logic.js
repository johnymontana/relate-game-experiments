// Small Talk: one database per mind.
//
// village     who is friends with whom
// mind:<id>   what one villager has heard, and from whom
// constable   the people he has questioned and who they named
//
// A rumour is never a flag on a villager. It is a chain of TOLD relationships inside each private
// database, copied (and sometimes lost) every time one villager speaks to another.
import { rng } from '../../lib/rng.js';
import { scatter, gabriel } from '../../lib/geo.js';
import { seed as sow } from '../../lib/relate.js';

export const TRAITS = {
  gossip: ['Gossip', 'Tells every friend at once.'],
  plain: ['Neighbour', 'Tells one friend a night, the closest first.'],
  wary: ['Wary', 'Says nothing until two different people have told them.'],
  forgetful: ['Forgetful', 'Tells one friend a night and never remembers who said it. Trails end here.'],
  loyal: ['Loyal to the steward', 'Repeats nothing and calls the constable.'],
  magistrate: ['Magistrate', 'The one who has to believe it.'],
};

export const LEVELS = [
  { name: 'Millbrook', people: 9, need: 2, days: 7, twoFrom: 99, seeds: [22, 3, 19, 7] },
  { name: 'Saltmarsh', people: 11, need: 3, days: 8, twoFrom: 99, seeds: [15, 21, 16, 20] },
  { name: 'Highgarth', people: 13, need: 3, days: 9, twoFrom: 6, seeds: [50, 37, 46, 30] },
];

const NAMES = ['Ansel', 'Berta', 'Corin', 'Dilys', 'Edwy', 'Fenna', 'Garrick', 'Hesper', 'Ivo', 'Jora', 'Kester', 'Linnet', 'Marek', 'Nerys', 'Osric', 'Petra', 'Quill', 'Rowena'];

export class SmallTalk {
  constructor(world, { level = 0, seed = 1 } = {}) {
    this.w = world;
    this.rules = LEVELS[level];
    this.level = level;
    this.day = 1;
    this.acts = 2;
    this.over = null;
    const r = rng(seed * 7919 + level);
    const n = this.rules.people;
    const pts = scatter(r, n); const edges = gabriel(pts);
    const names = r.shuffle(NAMES);
    // The magistrate lives as far out as anyone does who still has enough friends to be told.
    const degree = pts.map((_, i) => edges.filter(([a, b]) => a === i || b === i).length);
    let mag = 0; let far = -1;
    pts.forEach((p, i) => { const d = degree[i] >= this.rules.need ? Math.hypot(p.x - 0.5, p.y - 0.5) : -1; if (d > far) { far = d; mag = i; } });
    const bag = r.shuffle(['gossip', 'gossip', 'forgetful', 'wary', 'loyal', ...(n > 10 ? ['forgetful', 'loyal'] : []), ...(n > 12 ? ['gossip', 'wary'] : [])]);
    const trait = pts.map((_, i) => (i === mag ? 'magistrate' : null));
    for (const i of r.shuffle(pts.map((_, k) => k).filter((k) => k !== mag))) trait[i] = bag.pop() ?? 'plain';

    const v = (this.village = world.open('village', { label: 'Village', color: '#ffcf4a', note: 'Friendships everyone can see.' }));
    v.q('CREATE CONSTRAINT FOR (p:Villager) REQUIRE p.id IS UNIQUE');
    sow(v, pts.map((p, i) => ['Villager', { id: `v${i}`, name: i === mag ? `Dame ${names[i]}` : names[i], trait: trait[i], x: p.x, y: p.y }]),
      edges.map(([a, b, d]) => [`v${a}`, 'FRIEND', `v${b}`, { d: Math.round(d * 1000) }]));
    this.magistrate = `v${mag}`;
    this.people = v.q('MATCH (p:Villager) RETURN p.id AS id, p.name AS name, p.trait AS trait, p.x AS x, p.y AS y ORDER BY id');
    this.byId = new Map(this.people.map((p) => [p.id, p]));
    for (const p of this.people) {
      const m = world.open(`mind:${p.id}`, { label: p.name, color: p.id === this.magistrate ? '#f2a7a0' : '#9fd0c8', note: `Only what ${p.name} has heard.` });
      m.q('CREATE (:Person {id: $id, name: $name, me: true})', p);
    }
    this.law = world.open('constable', { label: 'Constable', color: '#8fb8ff', note: 'Who he has questioned and who they named.' });
  }

  mind(id) { return this.w.get(`mind:${id}`); }

  /** You cannot approach the magistrate or her friends: they would ask who you are. */
  canWhisper(id) {
    return !this.over && this.acts > 0 && id !== this.magistrate
      && this.village.val('MATCH (:Villager {id: $m})-[:FRIEND]-(p:Villager {id: $id}) RETURN count(p) AS c', { m: this.magistrate, id }) === 0
      && !this.knows(id);
  }

  knows(id) { return this.mind(id).val('MATCH (:Person {me: true})<-[t:TOLD]-() RETURN count(t) AS c') > 0 || !!this.mind(id).val('MATCH (p:Person {me: true}) RETURN p.knows AS k'); }

  whisper(id) {
    if (!this.canWhisper(id)) return null;
    this.acts--;
    this.mind(id).q('MATCH (me:Person {me: true}) SET me.knows = true CREATE (:Stranger {id: "you", name: "You"})-[:TOLD {day: $day}]->(me)', { day: this.day });
    return { who: id };
  }

  canMuddle(id) {
    return !this.over && this.acts > 0 && id !== this.magistrate && this.mind(id).val('MATCH (:Person {me: true})<-[t:TOLD]-() RETURN count(t) AS c') > 0;
  }

  /** A few drinks: every trail that leads into this mind is deleted from it. */
  muddle(id) {
    if (!this.canMuddle(id)) return null;
    this.acts--;
    this.forget(id);
    return { who: id };
  }

  forget(id) {
    this.mind(id).q('MATCH (me:Person {me: true}) SET me.knows = true WITH me MATCH (x)-[t:TOLD]->() WHERE x <> me DELETE t');
    this.mind(id).q('MATCH (n) WHERE NOT n.me IS NOT NULL AND NOT (n)--() DELETE n');
  }

  /** Who this villager will speak to tonight, judged only from their own memory of who they have told. */
  willTell(id) {
    const p = this.byId.get(id);
    if (id === this.magistrate || p.trait === 'loyal' || !this.knows(id)) return [];
    const m = this.mind(id);
    if (p.trait === 'wary' && m.val('MATCH (:Person {me: true})<-[t:TOLD]-(x) RETURN count(DISTINCT x) AS c') < 2) return [];
    const done = m.col('MATCH (me:Person {me: true})-[:TOLD]-(x) RETURN DISTINCT x.id AS id');
    this.w.total.crossings++; // what this mind remembers becomes a parameter of a question about the village
    return this.village.col(
      `MATCH (:Villager {id: $id})-[f:FRIEND]-(p:Villager) WHERE NOT p.id IN $done
       RETURN p.id AS id ORDER BY f.d LIMIT $n`, { id, done, n: p.trait === 'gossip' ? 9 : 1 });
  }

  tell(a, b) {
    // Read the tale out of one mind, write it into another. The stranger is never mentioned.
    const tale = this.mind(a).q('MATCH (x:Person)-[t:TOLD]->(y:Person) WHERE x.me IS NULL RETURN x.id AS a, x.name AS an, y.id AS b, y.name AS bn, t.day AS day');
    this.w.total.crossings++;
    tale.push({ a, an: this.byId.get(a).name, b, bn: this.byId.get(b).name, day: this.day });
    this.mind(b).q(
      `UNWIND $tale AS t
       MERGE (x:Person {id: t.a}) ON CREATE SET x.name = t.an
       MERGE (y:Person {id: t.b}) ON CREATE SET y.name = t.bn
       MERGE (x)-[r:TOLD]->(y) ON CREATE SET r.day = t.day`, { tale });
    this.mind(a).q('MATCH (me:Person {me: true}) MERGE (x:Person {id: $b}) ON CREATE SET x.name = $n MERGE (me)-[r:TOLD]->(x) ON CREATE SET r.day = $day', { b, n: this.byId.get(b).name, day: this.day });
  }

  /** What convinces the magistrate: different people at her door, and different people who started it. */
  belief() {
    const m = this.mind(this.magistrate);
    const doors = m.val('MATCH (:Person {me: true})<-[:TOLD]-(x) RETURN count(DISTINCT x) AS c');
    const roots = m.col(
      `MATCH ANY SHORTEST (o:Person)-[:TOLD]->+(me:Person {me: true})
       WHERE NOT EXISTS { (o)<-[:TOLD]-() } RETURN o.name AS name ORDER BY name`);
    return { doors, roots, score: Math.min(doors, roots.length), need: this.rules.need };
  }

  night() {
    if (this.over) return [];
    const log = [];
    const plan = this.people.map((p) => [p.id, this.willTell(p.id)]);
    for (const [a, to] of plan) for (const b of to) {
      this.tell(a, b);
      log.push({ kind: 'tell', a, b });
      if (this.byId.get(b).trait === 'loyal' && !this.law.val('MATCH (l:Lead) RETURN count(l) AS c')) {
        this.law.q('MERGE (:Lead {id: $id, name: $n})', { id: b, n: this.byId.get(b).name });
        log.push({ kind: 'report', who: b });
      }
    }
    for (const p of this.people) if (p.trait === 'forgetful' && this.knows(p.id)) this.forget(p.id);
    if (this.belief().score >= this.rules.need) { this.over = 'won'; log.push({ kind: 'won' }); return log; }
    for (let k = 0; k < (this.day >= this.rules.twoFrom ? 2 : 1) && !this.over; k++) this.question(log);
    if (this.over) return log;
    this.day++;
    this.acts = 2;
    if (this.day > this.rules.days) { this.over = 'late'; log.push({ kind: 'late' }); }
    return log;
  }

  lead() { return this.law.val('MATCH (l:Lead) RETURN l.id AS id LIMIT 1'); }

  question(log) {
    let at = this.lead();
    if (!at) {
      // No lead yet. Once three people repeat the tale he hears of it, and starts with the loudest.
      const heard = this.people.filter((p) => p.id !== this.magistrate && this.knows(p.id));
      const asked = new Set(this.law.col('MATCH (p:Asked) RETURN p.id AS id'));
      const open = heard.filter((p) => !asked.has(p.id));
      if (heard.length < 3 || !open.length) return;
      const loud = open.map((p) => [this.mind(p.id).val('MATCH (:Person {me: true})-[t:TOLD]->() RETURN count(t) AS c'), p.id]).sort((x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : 1));
      at = loud[0][1];
    }
    const name = this.byId.get(at).name;
    // He can only learn what is still in that one mind.
    const src = this.mind(at).row('MATCH (:Person {me: true})<-[t:TOLD]-(x) RETURN x.id AS id, x.name AS name, x:Stranger AS you ORDER BY t.day, x.id LIMIT 1');
    this.law.q('MATCH (l:Lead) REMOVE l:Lead');
    this.law.q('MERGE (p:Asked {id: $at}) ON CREATE SET p.name = $name, p.day = $day', { at, name, day: this.day });
    if (!src) { log.push({ kind: 'cold', who: at }); return; }
    if (src.you) { this.over = 'caught'; log.push({ kind: 'caught', who: at }); return; }
    if (this.law.val('MATCH (p:Asked {id: $id}) RETURN count(p) AS c', { id: src.id })) { log.push({ kind: 'cold', who: at }); return; }
    this.law.q('MATCH (p:Asked {id: $at}) CREATE (p)-[:NAMED {day: $day}]->(:Lead {id: $id, name: $n})', { at, day: this.day, id: src.id, n: src.name });
    log.push({ kind: 'named', who: at, next: src.id });
  }

  /** The chains in one head, longest story first, for the panel. */
  chains(id) {
    return this.mind(id).col(
      `MATCH p = ANY SHORTEST (o)-[:TOLD]->+(me:Person {me: true})
       WHERE NOT EXISTS { (o)<-[:TOLD]-() }
       RETURN [n IN nodes(p) | n.name] AS names ORDER BY length(p) DESC LIMIT 4`);
  }

  score() { return this.over === 'won' ? (this.rules.days - this.day + 1) * 10 + this.acts * 2 : 0; }
}

/** Plays at random but sensibly. The tests use it to prove a village can be won. */
export function randomTurn(g, r) {
  let guard = 0;
  while (g.acts > 0 && !g.over && guard++ < 8) {
    const lead = g.lead();
    if (lead && g.canMuddle(lead) && r.chance(0.8)) { g.muddle(lead); continue; }
    const w = g.people.filter((p) => p.trait !== 'loyal' && g.canWhisper(p.id));
    const m = g.people.filter((p) => g.canMuddle(p.id));
    if (w.length && (r.chance(0.65) || !m.length)) g.whisper(r.pick(w).id);
    else if (m.length) g.muddle(r.pick(m).id);
    else break;
  }
  return g.night();
}
