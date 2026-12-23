# Dragon Studbook

*Every house keeps its own pedigree book, and one of them is lying.*

<img src="../../../docs/img/studbook.png" width="300" alt="Dragon Studbook on a phone">

Breed dragons for eight seasons. Buyers want particular traits and refuse foals that are too inbred. Buying a dragon
copies its pedigree from the seller's book into yours, which is when you may find that your two best dragons share a
grandmother.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#studbook)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/studbook.test.js`](../../../test/studbook.test.js).

## The databases

| Database | Holds |
|---|---|
| `yours` | `(:Dragon)-[:PARENT {role}]->(:Dragon)`: your dragons and every ancestor you have been told about |
| `house:Ashgrove`, `house:Merrow`, `house:Tarn` | the same shape, as each seller tells it. One has a forged sire |
| `registry` | hatchings the Crown witnessed. Incomplete, never wrong |

## The queries that carry the game

**Wright's coefficient of inbreeding.** Every pair of paths up to a shared ancestor that do not otherwise touch adds a half for
each step.

```cypher
MATCH (a:Dragon {id: $a}), (b:Dragon {id: $b})
MATCH p = (a)-[:PARENT]->{0,5}(x:Dragon), q = (b)-[:PARENT]->{0,5}(x)
WHERE none(n IN nodes(p)[0..-1] WHERE n IN nodes(q)) AND none(n IN nodes(q)[0..-1] WHERE n IN nodes(p))
RETURN sum(0.5 ^ (length(p) + length(q) + 1)) AS f, collect(DISTINCT x.name) AS via
```

This is the textbook definition, written down. It also returns the names of the ancestors responsible, which is what the
player sees.

**Catching a forgery.** Send one book's claims to another and return only the contradictions.

```cypher
UNWIND $claims AS c
MATCH (d:Dragon {id: c.c})-[:PARENT {role: c.role}]->(real:Dragon) WHERE real.id <> c.p
MATCH (told:Dragon {id: c.p})
RETURN d.name AS child, c.role AS role, told.name AS told, real.name AS real
```

**Trying before buying.** The seller's pedigree is copied into your book inside a transaction, the kinship query runs, and
everything is rolled back.

## What the graph adds

- Inbreeding depends on paths, not on parents. Two dragons can look unrelated for four generations.
- When two pedigrees meet, `MERGE` on the dragon's id joins them, and loops appear that neither book contained.

## What separate databases add

- Provenance and trust. A pedigree is a claim by a seller. Keeping it in the seller's database until you accept it is what
  makes forgery, checking and regret possible.

## What it costs

This is the most expensive query in the collection: enumerating paths five generations deep. It is the reason Studbook has
the highest 95th percentile below. It runs when you select a pair, so it never competes with a frame.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Spreadsheet or table of parents | Works for coat colour. Inbreeding needs a kinship matrix, rebuilt for each foal |
| Plain JavaScript | A recursive kinship function with a memo, about 15 lines, and fastest. Naming the ancestors takes a second one |
| SQLite | Recursive CTE that carries the path as text to reject repeats. Correct, and hard to read |
| *Crusader Kings III* | Tracks whole dynasties and punishes close kin, in an engine built for exactly that |

<!-- measured:studbook -->
## Measured

One scripted session in Chromium, one game. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 5 | 5 |
| Statements (of which writes) | 452 (64) | 452 (64) |
| Crossings between databases | 9 | 9 |
| Median statement | 0.65 ms | 2.3 ms |
| 95th percentile | 3.7 ms | 13 ms |
| Slowest statement | 14 ms | 28 ms |
| From tapping the poster to a playable game | 156 ms | 294 ms |

At its largest the session held 158 nodes and 234 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Line breeding as a deliberate strategy. A stud market where houses copy each other's mistakes. Export your book and let a friend
buy from it.
