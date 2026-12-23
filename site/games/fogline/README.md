# Fogline

*Nobody can read anybody else's map.* A small territory war with honest fog of war and dishonest bluffs.

<img src="../../../docs/img/fogline.png" width="300" alt="Fogline on a phone">

Hold enough regions or take every rival capital. Everyone, you included, plans from their own database of what
they last saw. A bluff writes a false garrison into every rival's database for one turn, and they plan around it.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#fogline)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/fogline.test.js`](../../../test/fogline.test.js).

## The databases

| Database | Holds |
|---|---|
| `field` | `(:Region {owner, troops, seat})-[:BORDERS]-(:Region)`: the truth, sealed in the Lens until the game ends |
| `intel:you`, `intel:crimson`, `intel:teal`, `intel:plum` | the same regions as that side last saw them, with `seen` (which turn) and `lie` (yes, on rivals) |

## The queries that carry the game

**Scouting** is one read from the field and one write into the side's own store. Nothing else ever crosses.

```cypher
// field
MATCH (r:Region {owner: $s}) OPTIONAL MATCH (r)-[:BORDERS]-(n)
WITH collect(r) + collect(n) AS rs UNWIND rs AS x
RETURN DISTINCT x.id AS id, x.owner AS owner, x.troops AS troops, x.seat AS seat

// intel:<side>
UNWIND $seen AS k MATCH (r:Region {id: k.id})
SET r.owner = k.owner, r.troops = k.troops, r.seat = k.seat, r.seen = $t REMOVE r.lie
```

**Supply.** Land feeds its garrison only while it is connected to the capital through land of the same colour.

```cypher
MATCH ANY SHORTEST (c:Region {seat: $f, owner: $f}) ((a)-[:BORDERS]-(b WHERE b.owner = $f))* (r:Region)
RETURN r.id
```

**Would this attack cut their supply line?** The rival makes the capture inside a transaction on its *own* intel,
counts what would still be supplied, and rolls back. The best attack is often not the biggest garrison but the
region that holds a country together.

## What the graph adds

- Supply, encirclement, chokepoints and "march idle troops to the nearest front" are all path questions. They are
  what makes a territory game more than arithmetic, and each is one statement.
- The planner has about 40 lines and no special cases for "what if this fell".

## What separate databases add

- Fog of war is usually a rendering trick over a shared state, and AI players usually read the shared state. Here the
  planner is given one database. It cannot peek because there is nothing to peek at.
- Lying becomes possible. A bluff is a wrong row in somebody else's database. No code anywhere asks "is this a bluff?".
- The same planner plays your side in the tests, from your intel, which proves the game is winnable on equal terms.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | `structuredClone` of the map per side and a flood fill. Small and fast. The discipline of never touching the true map is up to you |
| SQLite | Supply is a recursive CTE, and a good one: on a 1,600-room map it ran in 2 ms, where the query above took Relate about 100 ms. Put ownership in a relationship type instead and Relate takes 0.4 ms |
| Multiplayer server with row-level visibility (SpacetimeDB) | Filters what each client is sent. It solves cheating by players, not mistaken beliefs, because there is still one truth |

This game uses the slower form on purpose. With 26 regions it costs well under a millisecond, and it reads the way the rule is
spoken. The [performance notes](../../../bench/README.md) explain when to switch.

<!-- measured:fogline -->
## Measured

One scripted session in Chromium, 2 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 4 | 4 |
| Statements (of which writes) | 1,135 (242) | 1,138 (242) |
| Crossings between databases | 87 | 87 |
| Median statement | 0.29 ms | 1.6 ms |
| 95th percentile | 1.2 ms | 6.4 ms |
| Slowest statement | 10 ms | 29 ms |
| From tapping the poster to a playable game | 52 ms | 238 ms |

At its largest the session held 84 nodes and 184 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Trade maps with a rival as a diplomatic gift, with some regions edited. Spies that write to a rival's database for
several turns. A post-game replay with all the maps side by side.
