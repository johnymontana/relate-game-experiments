# Grimoire

*Recipe books that have never met each other, and work together anyway.*

<img src="../../../docs/img/grimoire.png" width="300" alt="Grimoire on a phone">

Mix two things and see what you get. Fill three orders and you earn another recipe book. Every new book works on everything
you already own, and your old books work on whatever the new one brings, although neither was written with the other in mind.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#grimoire)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Packs: [`scripts/packs`](../../../scripts/packs). Tests: [`test/grimoire.test.js`](../../../test/grimoire.test.js).

## The databases

| Database | Holds |
|---|---|
| `hearth`, `tide`, `peak`, `moon` | read-only `.rl` bundles: `(:Thing)-[:IS]->(:Trait)`, `(:Recipe)-[:FIRST\|SECOND]->(slot)-[:WANTS]->(:Trait)`, `(:Recipe)-[:MAKES]->(:Thing)` |
| `save` | `(:Found)-[:MADE_FROM {recipe}]->(:Found)`, `(:Order)`: the only one that can be written to |

Each pack is one file of 57 to 70 KB. The engine opens it from bytes and refuses to write to it.

## The query that carries the game

A recipe never names an ingredient. It names traits, and each pack is asked in turn whether it has a recipe these
traits satisfy, in either order. The most demanding recipe wins.

```cypher
MATCH (one)<-[:FIRST]-(r:Recipe)-[:SECOND]->(two), (r)-[:MAKES]->(x:Thing)
WITH r, x, one, two, [(one)-[:WANTS]->(t) | t.id] AS w1, [(two)-[:WANTS]->(t) | t.id] AS w2
WHERE (all(t IN w1 WHERE t IN $a) AND all(t IN w2 WHERE t IN $b))
   OR (all(t IN w1 WHERE t IN $b) AND all(t IN w2 WHERE t IN $a))
RETURN x.id AS id, x.name AS name, one.traits + two.traits AS weight
ORDER BY weight DESC LIMIT 1
```

`$a` and `$b` are the traits of the two things, read from whichever packs *they* came from.

## What the graph adds

- Traits as nodes give the rules a shared vocabulary. A recipe that wants something *hot* and something *wet* matches
  things nobody had thought of when it was written.
- `MADE_FROM` turns your save into a family tree. "What is this made of, all the way down" is one path query.

## What separate databases add

- Content packs. A mod is a file: open it, ask it the same question as the others, close it. There is no load order,
  no id clash and no merge step, because nothing is merged.
- A clean save. Your progress holds only what you did. The game's content can be replaced under it.
- Packs are read-only by construction, so a bug in play cannot damage them.

## The same thing elsewhere

| System | What it would take |
|---|---|
| JSON packs merged at start-up (most moddable games) | Works, and is smaller to download. You inherit load order, overrides and conflicts |
| SQLite packs | An excellent fit as well: one file per pack, attached read-only. *Civilization VI* builds its rules, configuration and text as separate SQLite databases that mods patch with SQL |
| Neo4j server | Fine for authoring. *Here Be Monsters* used Neo4j to balance an economy of more than 5,000 items and 800 recipes |

The `.rl` files are built with Relate's Python package by [`build_rl.py`](../../../scripts/packs/build_rl.py). The WebAssembly build cannot
read the Parquet snapshots Python writes by default, so the script asks for JSON ones.
They reach the browser as base64 text (`hearth.rl.txt`), because some static hosts refuse file types they do not know.

<!-- measured:grimoire -->
## Measured

One scripted session in Chromium, one game. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 5 | 5 |
| Statements (of which writes) | 2,350 (41) | 2,350 (41) |
| Crossings between databases | 1,831 | 1,831 |
| Median statement | 0.11 ms | 0.68 ms |
| 95th percentile | 0.79 ms | 3.9 ms |
| Slowest statement | 9.2 ms | 25 ms |
| From tapping the poster to a playable game | 12 ms | 55 ms |

At its largest the session held 330 nodes and 469 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Let players write a pack and share it as a link. Packs that react to one another: "if Tide is open, salt is a trait".
