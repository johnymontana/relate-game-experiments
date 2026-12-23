// The four content packs of Grimoire. Recipes ask for traits, never for named things, so a thing from one
// pack can fill a slot in another pack that has never heard of it.
// node scripts/packs/spec.mjs > packs.json   then   python scripts/packs/build_rl.py packs.json site/games/grimoire/packs
export const PACKS = {
  hearth: { title: 'The Hearth Book', color: '#e0a03a',
    base: { Water: 'wet clear', Ember: 'hot bright', Honey: 'sweet sticky', Sage: 'living bitter', Clay: 'soft heavy', Feather: 'light soft' },
    recipes: [
      ['Steam', 'hot light', 'hot', 'wet'], ['Mud', 'wet heavy', 'wet', 'heavy'], ['Brick', 'dry heavy', 'hot', 'soft heavy'], ['Bitter tea', 'wet bitter', 'living bitter', 'wet clear'],
      ['Candle', 'bright soft', 'sticky', 'hot bright'], ['Smoke', 'dark light', 'living', 'hot'], ['Ash', 'dry dark', 'dark light', 'hot bright'], ['Mead', 'sweet sleepy', 'sweet', 'wet'],
      ['Pillow', 'soft sleepy', 'light soft', 'soft'], ['Soap', 'clear soft', 'dry dark', 'oily'], ['Glass', 'clear sharp', 'hot bright', 'dry'], ['Lens', 'clear bright', 'clear sharp', 'clear'],
      ['Ink', 'wet dark', 'dry dark', 'wet'], ['Letter', 'light old', 'wet dark', 'light'], ['Lullaby', 'loud sleepy', 'sleepy', 'loud'],
    ] },
  tide: { title: 'The Tide Book', color: '#4fa3b5',
    base: { Salt: 'dry sharp', Kelp: 'living wet', Herring: 'living oily', 'Old shell': 'loud old' },
    recipes: [
      ['Brine', 'wet sharp', 'dry sharp', 'wet'], ['Lamp oil', 'oily bright', 'oily', 'hot'], ['Pearl', 'bright old', 'old', 'clear'], ['Sea fog', 'cold light', 'light', 'wet sharp'],
      ['Foghorn', 'loud heavy', 'loud', 'heavy'], ['Fish glue', 'sticky old', 'living oily', 'hot light'], ['Smoked fish', 'oily dark', 'living oily', 'dark'], ['Bottle post', 'clear old', 'light old', 'clear sharp'],
      ['Jar of storm', 'loud wet', 'loud', 'wet sharp'], ['Pickle', 'bitter sharp', 'living', 'wet sharp'], ['Siren song', 'loud sweet', 'loud', 'sweet'], ['Lighthouse', 'bright heavy', 'clear bright', 'heavy'],
    ] },
  peak: { title: 'The Peak Book', color: '#9aa7d8',
    base: { Snow: 'cold soft', Iron: 'heavy sharp', 'Goat hair': 'living soft', Moss: 'living old' },
    recipes: [
      ['Ice', 'cold clear', 'cold', 'wet'], ['Bell', 'loud bright', 'heavy sharp', 'hot'], ['Needle', 'sharp light', 'heavy sharp', 'light'], ['Blanket', 'soft hot', 'living soft', 'sharp light'],
      ['Frozen flame', 'cold bright', 'cold clear', 'hot bright'], ['Sorbet', 'cold sweet', 'cold', 'sweet'], ['Avalanche', 'loud cold', 'loud', 'cold'], ['Compass', 'sharp old', 'sharp light', 'old'],
      ['Golem', 'living heavy', 'living', 'dry heavy'], ['Winter sleep', 'cold sleepy', 'cold', 'sleepy'], ['Cough syrup', 'sweet bitter', 'sweet', 'bitter'],
    ] },
  moon: { title: 'The Moon Book', color: '#c9b6e4',
    base: { Moth: 'living light', 'Star dust': 'dry bright', Shadow: 'cold dark', Dream: 'light sleepy' },
    recipes: [
      ['Moonlight', 'cold bright', 'bright', 'cold dark'], ['Nightmare', 'dark loud', 'sleepy', 'dark'], ['Black mirror', 'clear dark', 'clear', 'dark'], ['Eclipse', 'dark bright', 'cold dark', 'cold bright'],
      ['Sleeping draught', 'sleepy bitter', 'light sleepy', 'wet bitter'], ['Ghost', 'old cold', 'old', 'dark'], ['Comet', 'hot cold', 'dry bright', 'cold clear'], ['Lucid dream', 'sleepy clear', 'light sleepy', 'clear bright'],
      ['Living statue', 'living dry', 'living heavy', 'dry bright'], ['Philosopher’s egg', 'living bright', 'living heavy', 'dark bright'],
    ] },
};

export const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, '-');
/** One pack as nodes and relationships, ids included, so the graph can be read by any loader. */
export function graph(name) {
  const p = PACKS[name]; const nodes = [{ l: ['Pack'], p: { id: name, title: p.title, color: p.color } }]; const rels = []; const at = new Map([[name, 0]]);
  const add = (l, props) => { if (!at.has(props.id)) { at.set(props.id, nodes.length); nodes.push({ l: [l], p: props }); } return at.get(props.id); };
  const is = (i, traits, y) => { for (const t of traits.split(' ')) rels.push({ s: i, t: add('Trait', { id: t }), y, p: {} }); };
  for (const [n, tr] of Object.entries(p.base)) is(add('Thing', { id: `${name}:${slug(n)}`, name: n, base: true }), tr, 'IS');
  for (const [n, tr, a, b] of p.recipes) {
    const thing = add('Thing', { id: `${name}:${slug(n)}`, name: n, base: false }); is(thing, tr, 'IS');
    const r = add('Recipe', { id: `${name}/${slug(n)}` }); rels.push({ s: r, t: thing, y: 'MAKES', p: {} });
    for (const [k, w] of [['FIRST', a], ['SECOND', b]]) { const s = add('Slot', { id: `${name}/${slug(n)}/${k.toLowerCase()}`, traits: w.split(' ').length }); rels.push({ s: r, t: s, y: k, p: {} }); is(s, w, 'WANTS'); }
  }
  return { nodes, rels };
}
if (process.argv[1]?.endsWith('spec.mjs')) console.log(JSON.stringify(Object.fromEntries(Object.keys(PACKS).map((k) => [k, graph(k)]))));
