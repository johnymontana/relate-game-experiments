// Rules as data. A rule is a small graph. Every edge and node in it says which side of the arrow it is on:
//   keep   matched and left alone
//   cut    matched and removed
//   add    not matched, created
// compile() turns that graph into Cypher for some other database. The same machinery writes the mission,
// and lets you rewrite the dungeon while you are standing in it.
export const RULES = [
  // How a floor's story grows. The lone starting edge is (start)-[:THEN]->(stairs).
  { id: 'fight', on: 'mission', nodes: { a: 'Task', b: 'Task', x: ['Task', { kind: 'monster' }] }, edges: [['a', 'THEN', 'b', 'cut'], ['a', 'THEN', 'x', 'add'], ['x', 'THEN', 'b', 'add']] },
  { id: 'lock', on: 'mission', nodes: { a: 'Task', b: 'Task', k: ['Task', { kind: 'key' }], g: ['Task', { kind: 'gate' }] }, edges: [['a', 'THEN', 'b', 'cut'], ['a', 'THEN', 'k', 'add'], ['a', 'THEN', 'g', 'add'], ['g', 'THEN', 'b', 'add'], ['k', 'OPENS', 'g', 'add']] },
  { id: 'prize', on: 'mission', nodes: { a: 'Task', b: 'Task', x: ['Task', { kind: 'monster' }], t: ['Task', { kind: 'treasure' }] }, edges: [['a', 'THEN', 'b', 'keep'], ['a', 'THEN', 'x', 'add'], ['x', 'THEN', 't', 'add']] },
  { id: 'ring', on: 'mission', nodes: { a: 'Task', b: 'Task', x: ['Task', { kind: 'monster' }], y: ['Task', { kind: 'empty' }] }, edges: [['a', 'THEN', 'b', 'cut'], ['a', 'THEN', 'x', 'add'], ['x', 'THEN', 'b', 'add'], ['a', 'THEN', 'y', 'add'], ['y', 'THEN', 'b', 'add']] },
  { id: 'nook', on: 'mission', nodes: { a: 'Task', b: 'Task', t: ['Task', { kind: 'supply' }] }, edges: [['a', 'THEN', 'b', 'keep'], ['a', 'THEN', 't', 'add']] },
  // The cards. In these, a is always the room you are in and * marks what you tap.
  { id: 'fold', on: 'dungeon', card: 'Fold', text: 'Join this room to one two doors away.', target: 'c', nodes: { a: 'Room', b: 'Room', c: 'Room' }, edges: [['a', 'EXIT', 'b', 'keep'], ['b', 'EXIT', 'c', 'keep'], ['a', 'EXIT', 'c', 'add']], where: 'NOT EXISTS { (a)-[:EXIT]-(c) } AND a <> c' },
  { id: 'rust', on: 'dungeon', card: 'Rust', text: 'A locked gate next to you falls open.', target: 'b', nodes: { a: 'Room', b: 'Room' }, edges: [['a', 'GATE', 'b', 'cut'], ['a', 'EXIT', 'b', 'add']] },
  { id: 'cave', on: 'dungeon', card: 'Cave-in', text: 'Bury the passage to the next room.', target: 'b', nodes: { a: 'Room', b: 'Room' }, edges: [['a', 'EXIT', 'b', 'cut']] },
  { id: 'beckon', on: 'dungeon', card: 'Beckon', text: 'Something two doors away comes to you.', target: 'c', nodes: { a: 'Room', b: 'Room', c: 'Room', t: 'Thing' }, edges: [['a', 'EXIT', 'b', 'keep'], ['b', 'EXIT', 'c', 'keep'], ['t', 'IN', 'c', 'cut'], ['t', 'IN', 'a', 'add']], where: 't.kind <> "monster" AND a <> c' },
  { id: 'banish', on: 'dungeon', card: 'Banish', text: 'The monster next door is thrown one room further.', target: 'b', nodes: { a: 'Room', b: 'Room', c: 'Room', t: 'Thing' }, edges: [['a', 'EXIT', 'b', 'keep'], ['b', 'EXIT', 'c', 'keep'], ['t', 'IN', 'b', 'cut'], ['t', 'IN', 'c', 'add']], where: 't.kind = "monster" AND a <> c' },
  { id: 'mirror', on: 'dungeon', card: 'Mirror', text: 'Copy what lies in the next room into this one.', target: 'b', nodes: { a: 'Room', b: 'Room', t: 'Thing', u: ['Thing', { copy: 't' }] }, edges: [['a', 'EXIT', 'b', 'keep'], ['t', 'IN', 'b', 'keep'], ['u', 'IN', 'a', 'add']], where: 't.kind <> "monster"' },
];

/** A rule as nodes and relationships, ready to seed the grammar database. */
export function asGraph(list) {
  const nodes = []; const rels = [];
  for (const r of list) {
    nodes.push(['Rule', { id: r.id, on: r.on, card: r.card ?? null, text: r.text ?? null, target: r.target ?? null, where: r.where ?? null }]);
    const made = new Set(Object.entries(r.nodes).filter(([, v]) => Array.isArray(v)).map(([k]) => k));
    for (const [k, v] of Object.entries(r.nodes)) { nodes.push(['Var', { id: `${r.id}.${k}`, name: k, label: Array.isArray(v) ? v[0] : v, side: made.has(k) ? 'add' : 'keep', ...(Array.isArray(v) ? v[1] : {}) }]); rels.push([r.id, 'HAS', `${r.id}.${k}`]); }
    r.edges.forEach(([a, type, b, side], i) => rels.push([`${r.id}.${a}`, 'EDGE', `${r.id}.${b}`, { type, side, i }]));
  }
  return [nodes, rels];
}

/** Read one rule back out of the grammar and write it as two statements: find the places, change one. */
export function compile(grammar, id) {
  const r = grammar.row('MATCH (r:Rule {id: $id}) RETURN r.where AS where, r.target AS target, r.card AS card, r.text AS text', { id });
  const vars = grammar.q('MATCH (:Rule {id: $id})-[:HAS]->(v) RETURN v.name AS name, v.label AS label, v.side AS side, v.kind AS kind, v.copy AS copy ORDER BY v.id', { id });
  const edges = grammar.q('MATCH (:Rule {id: $id})-[:HAS]->(a)-[e:EDGE]->(b) RETURN a.name AS a, e.type AS type, b.name AS b, e.side AS side ORDER BY e.i', { id });
  const old = vars.filter((v) => v.side === 'keep'); const made = vars.filter((v) => v.side === 'add'); const two = (t) => t === 'EXIT' || t === 'GATE';
  const link = (e, k) => `(${e.a})-[${k}:${e.type}]-${two(e.type) ? '' : '>'}(${e.b})`;
  const seen = edges.filter((e) => e.side !== 'add').map((e, i) => link(e, `e${i}`)); const heads = old.map((v) => `(${v.name}:${v.label})`);
  const find = `MATCH ${[...heads, ...seen].join(', ')}${r.where ? ` WHERE ${r.where}` : ''} RETURN DISTINCT ${old.map((v) => `${v.name}.id AS ${v.name}`).join(', ')}`;
  const cuts = edges.filter((e) => e.side === 'cut');
  const change = [`MATCH ${old.map((v) => `(${v.name}:${v.label} {id: $at.${v.name}})`).join(', ')}`,
    cuts.length ? `MATCH ${cuts.map((e, i) => link(e, `x${i}`)).join(', ')}` : '', cuts.length ? `DELETE ${cuts.map((_, i) => `x${i}`).join(', ')}` : '',
    ...made.map((v) => (v.copy ? `CREATE (${v.name}:${v.label}) SET ${v.name} = properties(${v.copy}), ${v.name}.id = $ids.${v.name}` : `CREATE (${v.name}:${v.label} {id: $ids.${v.name}, kind: '${v.kind}'})`)),
    ...edges.filter((e) => e.side === 'add').map((e) => `CREATE (${e.a})-[:${e.type}]->(${e.b})`)].filter(Boolean).join('\n');
  return { id, find, change, made: made.map((v) => v.name), target: r.target, card: r.card, text: r.text, vars, edges };
}
