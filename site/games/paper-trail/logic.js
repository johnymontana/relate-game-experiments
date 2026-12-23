// Paper Trail: four agencies, four databases, four schemas. None of them knows what the others hold.
//
// phones    (:Subscriber)-[:HAS_LINE]->(:Line)-[:CALLED {at}]->(:Line)
// bank      (:Holder)-[:HOLDS]->(:Account)-[:PAID {amount, ref}]->(:Account)
// motors    (:Keeper)-[:KEEPS]->(:Vehicle)-[:PASSED {at}]->(:Camera)
// hotels    (:Guest)-[:STAYED {night}]->(:Hotel)
// board     your own graph. Facts arrive as copies, and the same number from two agencies is one card.
//
// Identity resolution happens by merging on shared identifiers, and a case is made when a path appears.
import { rng } from '../../lib/rng.js';
import { seed as sow } from '../../lib/relate.js';

export const AGENCIES = {
  phones: { name: 'Telephone company', short: 'Phones', color: '#3d7a6b', takes: ['phone', 'address'] },
  bank: { name: 'Bank', short: 'Bank', color: '#8a6a1f', takes: ['phone', 'account'] },
  motors: { name: 'Vehicle registry', short: 'Vehicles', color: '#35598f', takes: ['plate', 'address'] },
  hotels: { name: 'Hotel registers', short: 'Hotels', color: '#8b4a7a', takes: ['phone', 'plate'] },
};
export const CASES = [
  { name: 'The museum clock', what: 'the clock', where: 'Museum gate', warrants: 14, suspects: 4, crowd: 8, hop: false },
  { name: 'The racing pigeons', what: 'eleven champion pigeons', where: 'Loft Lane', warrants: 14, suspects: 5, crowd: 11, hop: true },
  { name: 'The organ pipes', what: 'the cathedral’s organ pipes', where: 'Cathedral steps', warrants: 15, suspects: 6, crowd: 14, hop: true },
];
const FIRST = ['Ada', 'Bruno', 'Clara', 'Dario', 'Elsa', 'Felix', 'Greta', 'Hugo', 'Ines', 'Jonas', 'Kira', 'Leon', 'Mona', 'Nils', 'Olga', 'Piet', 'Rosa', 'Stefan', 'Tilda', 'Ugo', 'Vera', 'Wim', 'Yara', 'Zeno'];
const LAST = ['Voss', 'Marsh', 'Quill', 'Lindqvist', 'Okafor', 'Brandt', 'Castell', 'Dray', 'Escher', 'Fontaine', 'Gallo', 'Hart', 'Ilves', 'Jansen', 'Kovac', 'Larue', 'Moreau', 'Nyberg', 'Orsini', 'Pike', 'Rask', 'Sorel', 'Tolland', 'Weiss'];
const STREET = ['Mill Lane', 'Canal Row', 'Foundry St', 'Orchard Rd', 'Bishop’s Walk', 'Tanner St', 'Quay Side', 'Station Rd', 'Lime Grove', 'Abbey Close', 'Castle Hill', 'Rope Walk'];
const FIRMS = ['Larkspur Ltd', 'Copperline Ltd', 'Halcyon Ltd', 'Bluefinch Ltd', 'Ninepin Ltd'];
const SHAM = ['J. Grey', 'M. Smith', 'A. Brown', 'T. Black'];

export class PaperTrail {
  constructor(world, { level = 0, seed = 1 } = {}) {
    this.w = world; this.level = level; this.rules = CASES[level]; this.warrants = this.rules.warrants; this.over = null; this.asked = new Set();
    const r = rng(seed * 577 + level); const C = this.rules; const used = new Set();
    const once = (fn) => { let v; do v = fn(); while (used.has(v)); used.add(v); return v; };
    const phone = () => once(() => `555-0${r.int(100, 999)}`); const acct = () => once(() => `K-${r.int(1000, 9999)}`);
    const L = 'BCDFGHJKLMNPRSTVWXZ'; const plate = () => once(() => `${r.pick(L)}${r.pick(L)} ${r.int(10, 99)} ${r.pick(L)}${r.pick(L)}`); const addr = () => once(() => `${r.int(1, 60)} ${r.pick(STREET)}`);
    const first = r.shuffle(FIRST); const last = r.shuffle(LAST);
    const people = Array.from({ length: C.suspects + 1 + C.crowd }, (_, i) => ({ name: `${first[i]} ${last[i]}`, initial: `${first[i][0]}. ${last[i]}`, address: addr(), phone: phone(), account: acct(), plate: plate(), car: i <= C.suspects || r.chance(0.6) }));
    const suspects = people.slice(0, C.suspects); const driver = people[C.suspects]; const crowd = people.slice(C.suspects + 1);
    this.boss = r.pick(suspects); const others = suspects.filter((x) => x !== this.boss); const firms = r.shuffle(FIRMS); const shams = r.shuffle(SHAM);
    this.driver = driver;

    const lines = people.map((p) => ({ n: p.phone, who: p.initial, where: p.address })); const accounts = people.map((p) => ({ n: p.account, who: p.name, tel: p.phone }));
    const calls = []; const pays = []; const cars = people.filter((p) => p.car).map((p) => ({ n: p.plate, who: p.initial, where: p.address })); const seen = []; const stays = [];
    const time = (h1, h2) => `${String(r.int(h1, h2)).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}`;
    /** A disguised trail back to someone: a throwaway phone used at a hotel, and a firm with its own account. */
    const disguise = (p, sham, firm) => {
      const burner = phone(); lines.push({ n: burner, who: sham, where: `PO Box ${r.int(10, 99)}` });
      const biz = acct(); const desk = phone(); let where = p.address;
      if (C.hop) { where = addr(); cars.push({ n: plate(), who: p.initial, where }); p.office = where; cars.at(-1).also = p.address; }
      lines.push({ n: desk, who: firm, where }); accounts.push({ n: biz, who: firm, tel: desk });
      return { burner, biz, desk };
    };
    const real = disguise(this.boss, shams[0], firms[0]); this.real = real;
    calls.push([real.burner, driver.phone, '01:3' + r.int(0, 9)]); pays.push([real.biz, driver.account, r.pick([4000, 5000, 6000]), 'consulting']);
    stays.push({ who: shams[0], tel: real.burner, car: this.boss.plate, hotel: 'Hotel Meridian', night: 'that night' });
    // The driver's ordinary life, so not every thread is worth pulling.
    const pals = r.shuffle(crowd); calls.push([driver.phone, pals[0].phone, time(12, 18)], [pals[1].phone, driver.phone, time(18, 21)], [r.pick(others).phone, driver.phone, time(9, 15)]);
    pays.push([pals[2].account, driver.account, 45, 'pizza'], [driver.account, pals[3].account, 620, 'rent'], [r.pick(others).account, driver.account, 80, 'taxi']);
    // The other suspects have secrets too, just not this one.
    others.slice(0, 3).forEach((o, i) => { const d = disguise(o, shams[i + 1], firms[i + 1]); const t = pals[4 + i] ?? pals[i]; calls.push([d.burner, t.phone, time(20, 23)]); pays.push([d.biz, t.account, r.pick([900, 2500, 7000]), r.pick(['antiques', 'boat', 'loan'])]); if (r.chance(0.7)) stays.push({ who: shams[i + 1], tel: d.burner, car: o.plate, hotel: r.pick(['Seaview Inn', 'Hotel Meridian']), night: r.pick(['the week before', 'two nights later']) }); });
    for (let k = 0; k < C.crowd; k++) { const [a, b] = r.shuffle(people).slice(0, 2); if (a !== driver && b !== driver) { calls.push([a.phone, b.phone, time(8, 22)]); if (r.chance(0.6)) pays.push([a.account, b.account, r.int(2, 60) * 10, r.pick(['rent', 'gift', 'lunch', 'repairs'])]); } }
    seen.push([driver.plate, C.where, '02:1' + r.int(0, 9)]);
    for (const p of r.shuffle(people.filter((x) => x.car && x !== driver)).slice(0, 6)) seen.push([p.plate, r.pick(['Ring road', 'North bridge', 'Harbour tunnel']), time(7, 22)]);

    const open = (k, note) => world.open(k, { label: AGENCIES[k].name, color: AGENCIES[k].color, sealed: true, note });
    this.phones = open('phones', 'Subscribers and lines. It has never heard of number plates.');
    sow(this.phones, [...lines.map((l) => ['Line', { id: l.n, number: l.n }]), ...lines.map((l, i) => ['Subscriber', { id: `s${i}`, billing_name: l.who, premises: l.where }])], [...lines.map((l, i) => [`s${i}`, 'HAS_LINE', l.n]), ...calls.map(([a, b, at]) => [a, 'CALLED', b, { at }])]);
    this.bank = open('bank', 'Holders, accounts and payments. It keeps one contact number per holder.');
    sow(this.bank, [...accounts.map((a) => ['Account', { id: a.n, acct_no: a.n }]), ...accounts.map((a, i) => ['Holder', { id: `h${i}`, legal_name: a.who, contact: a.tel }])], [...accounts.map((a, i) => [`h${i}`, 'HOLDS', a.n]), ...pays.map(([a, b, amount, ref]) => [a, 'PAID', b, { amount, ref }])]);
    this.motors = open('motors', 'Keepers, vehicles and roadside cameras.');
    const cams = [...new Set(seen.map((x) => x[1]))];
    sow(this.motors, [...cars.map((c) => ['Vehicle', { id: c.n, reg: c.n }]), ...cars.map((c, i) => ['Keeper', { id: `k${i}`, surname_first: c.who.split(' ').reverse().join(' '), kept_at: c.where, ...(c.also ? { also_at: c.also } : {}) }]), ...cams.map((c) => ['Camera', { id: c }])], [...cars.map((c, i) => [`k${i}`, 'KEEPS', c.n]), ...seen.map(([p, c, at]) => [p, 'PASSED', c, { at }])]);
    this.hotels = open('hotels', 'What guests wrote in the register, true or not.');
    sow(this.hotels, [...stays.map((x, i) => ['Guest', { id: `g${i}`, signed: x.who, tel: x.tel, car: x.car }]), ...[...new Set(stays.map((x) => x.hotel))].map((x) => ['Hotel', { id: x }])], stays.map((x, i) => [`g${i}`, 'STAYED', x.hotel, { night: x.night }]));

    this.board = world.open('board', { label: 'Case board', color: '#d8262c', note: 'Your graph. Every card is a fact you paid a warrant for.' });
    this.board.q('CREATE CONSTRAINT FOR (f:Fact) REQUIRE f.id IS UNIQUE');
    this.suspects = suspects.map((x) => x.name);
    this.pin([{ a: [driver.plate, 'plate'], b: [C.where, 'place'], type: 'SEEN', note: `passed at ${seen[0][2]}` }, ...suspects.map((x) => ({ a: [x.name, 'suspect'], b: [x.address, 'address'], type: 'SAME', note: 'lives at' }))], 'police');
    this.lead = driver.plate;
  }

  /** Merge copied facts into the board. Shared identifiers collapse into one card, which is how agencies get joined. */
  pin(facts, src) {
    const before = new Set(this.board.col('MATCH (f:Fact) RETURN f.id'));
    this.board.q(`UNWIND $facts AS f
      MERGE (a:Fact {id: f.a[0]}) ON CREATE SET a.kind = f.a[1]
      MERGE (b:Fact {id: f.b[0]}) ON CREATE SET b.kind = f.b[1]
      MERGE (a)-[r:$(f.type) {note: f.note}]->(b) SET r.src = $src`, { facts, src });
    return this.board.col('MATCH (f:Fact) RETURN f.id').filter((x) => !before.has(x));
  }

  cards() { return this.board.q('MATCH (f:Fact) RETURN f.id AS id, f.kind AS kind'); }
  strings() { return this.board.q('MATCH (a:Fact)-[r]->(b:Fact) RETURN a.id AS a, b.id AS b, type(r) AS type, r.note AS note, r.src AS src'); }
  canAsk(agency, id) { const kind = this.board.val('MATCH (f:Fact {id: $id}) RETURN f.kind', { id }); return !this.over && this.warrants > 0 && AGENCIES[agency].takes.includes(kind) && !this.asked.has(`${agency}|${id}`) && !(agency === 'phones' && kind === 'address' && String(id).startsWith('PO')); }

  /** One warrant: one question to one agency, in that agency's own schema. */
  ask(agency, id) {
    if (!this.canAsk(agency, id)) return null;
    this.warrants--; this.asked.add(`${agency}|${id}`);
    const kind = this.board.val('MATCH (f:Fact {id: $id}) RETURN f.kind', { id }); const out = []; const same = (a, b, note) => out.push({ a, b, type: 'SAME', note });
    if (agency === 'phones' && kind === 'phone') {
      for (const x of this.phones.q('MATCH (s:Subscriber)-[:HAS_LINE]->(l:Line {number: $id}) RETURN s.billing_name AS who, s.premises AS place', { id })) { same([id, 'phone'], [x.place, 'address'], `line in the name of ${x.who}`); }
      for (const x of this.phones.q('MATCH (a:Line)-[c:CALLED]->(b:Line) WHERE a.number = $id OR b.number = $id RETURN a.number AS a, b.number AS b, c.at AS at ORDER BY at', { id })) out.push({ a: [x.a, 'phone'], b: [x.b, 'phone'], type: 'CALLED', note: `called at ${x.at}` });
    } else if (agency === 'phones') for (const x of this.phones.q('MATCH (s:Subscriber {premises: $id})-[:HAS_LINE]->(l) RETURN l.number AS n, s.billing_name AS who', { id })) same([x.n, 'phone'], [id, 'address'], `line in the name of ${x.who}`);
    if (agency === 'bank' && kind === 'phone') for (const x of this.bank.q('MATCH (h:Holder {contact: $id})-[:HOLDS]->(a) RETURN a.acct_no AS n, h.legal_name AS who', { id })) same([x.n, 'account'], [id, 'phone'], `account of ${x.who}`);
    if (agency === 'bank' && kind === 'account') {
      for (const x of this.bank.q('MATCH (h:Holder)-[:HOLDS]->(:Account {acct_no: $id}) RETURN h.contact AS tel, h.legal_name AS who', { id })) same([id, 'account'], [x.tel, 'phone'], `account of ${x.who}`);
      for (const x of this.bank.q('MATCH (a:Account)-[p:PAID]->(b:Account) WHERE a.acct_no = $id OR b.acct_no = $id RETURN a.acct_no AS a, b.acct_no AS b, p.amount AS n, p.ref AS ref', { id })) out.push({ a: [x.a, 'account'], b: [x.b, 'account'], type: 'PAID', note: `paid ${x.n} for ${x.ref}` });
    }
    if (agency === 'motors') {
      for (const x of this.motors.q(`MATCH (k:Keeper)-[:KEEPS]->(v:Vehicle) WHERE ${kind === 'plate' ? 'v.reg = $id' : '$id IN [k.kept_at, k.also_at]'} RETURN v.reg AS n, k.surname_first AS who, k.kept_at AS place, k.also_at AS also`, { id })) { same([x.n, 'plate'], [x.place, 'address'], `kept by ${x.who}`); if (x.also) same([x.n, 'plate'], [x.also, 'address'], `kept by ${x.who}`); }
      if (kind === 'plate') for (const x of this.motors.q('MATCH (:Vehicle {reg: $id})-[p:PASSED]->(c:Camera) RETURN c.id AS cam, p.at AS at', { id })) out.push({ a: [id, 'plate'], b: [x.cam, 'place'], type: 'SEEN', note: `passed at ${x.at}` });
    }
    if (agency === 'hotels') for (const x of this.hotels.q(`MATCH (g:Guest)-[s:STAYED]->(h:Hotel) WHERE ${kind === 'phone' ? 'g.tel' : 'g.car'} = $id RETURN g.signed AS who, g.tel AS tel, g.car AS car, h.id AS hotel, s.night AS night`, { id })) { same([x.tel, 'phone'], [x.car, 'plate'], `${x.who} signed in with both`); out.push({ a: [x.car, 'plate'], b: [x.hotel, 'place'], type: 'SEEN', note: `parked ${x.night}` }); }
    this.w.total.crossings++;
    const fresh = this.pin(out, agency);
    return { found: out.length, fresh, facts: out, proof: this.proofs() };
  }

  /** What the board can prove about each suspect. Identity runs over SAME strings, any number of them. */
  proofs() {
    const via = (q) => new Map(this.board.q(q, { lead: this.lead }).map((x) => [x.who, x]));
    const me = `MATCH ANY SHORTEST (:Fact {id: $lead})-[:SAME]-*(d:Fact) WITH collect(d.id) AS mine`; // everything that belongs to the driver
    const money = via(`${me} MATCH (a:Fact)-[p:PAID]->(b:Fact) WHERE b.id IN mine AND NOT a.id IN mine MATCH path = ANY SHORTEST (a)-[:SAME]-*(s:Fact {kind: 'suspect'}) RETURN s.id AS who, p.note AS note, [n IN nodes(path) | n.id] AS path ORDER BY toInteger(split(p.note, ' ')[1])`);
    const calls = via(`${me} MATCH (a:Fact)-[c:CALLED]-(b:Fact) WHERE b.id IN mine AND NOT a.id IN mine MATCH path = ANY SHORTEST (a)-[:SAME]-*(s:Fact {kind: 'suspect'}) RETURN s.id AS who, c.note AS note, [n IN nodes(path) | n.id] AS path ORDER BY c.note DESC`);
    return this.suspects.map((who) => ({ who, money: money.get(who) ?? null, call: calls.get(who) ?? null }));
  }
  /** The red string: how, on the board, does the lead connect to this suspect? */
  trail(who) { return this.board.val('MATCH p = ANY SHORTEST (:Fact {id: $lead})-[]-+(:Fact {id: $who}) RETURN [n IN nodes(p) | n.id]', { lead: this.lead, who }); }

  accuse(who) {
    if (this.over) return null; const right = who === this.boss.name; const p = this.proofs().find((x) => x.who === who);
    this.stars = right ? 1 + (p.money && /paid [4-9]\d{3}/.test(p.money.note) ? 1 : 0) + (p.call && /called at 0/.test(p.call.note) ? 1 : 0) : 0;
    this.over = right ? 'won' : 'lost'; return { right, stars: this.stars, proof: p };
  }
  score() { return this.over === 'won' ? this.stars * 100 + this.warrants * 10 : 0; }

  /** A full solution, for the tests: follow the call, then the money. */
  oracle() {
    const d = this.driver; const x = this.real;
    return [['motors', d.plate], ['phones', d.address], ['phones', d.phone], ['hotels', x.burner], ['motors', this.boss.plate], ['bank', d.phone], ['bank', d.account], ['bank', x.biz], ['phones', x.desk], ...(this.boss.office ? [['motors', this.boss.office]] : [])];
  }
}
