# Archipelago

*Every island is a food web in its own database.* Move two foxes and watch what falls over.

<img src="../../../docs/img/archipelago.png" width="300" alt="Archipelago on a phone">

Three or four islands, twelve kinds of life, one ferry. Too many mouths and the food runs out. Too few hunters and the
grazers eat everything. Keep enough species going until the last year.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#archipelago)**. Code: [`logic.js`](logic.js), [`model.js`](model.js). Tests: [`test/archipelago.test.js`](../../../test/archipelago.test.js).

## The databases

| Database | Holds |
|---|---|
| `almanac` | `(:Species)-[:EATS]->(:Species)`: what eats what, anywhere |
| `atlas` | `(:Island)-[:CURRENT]-(:Island)`, and `SHIPPED {what, n, year}` for each ferry trip |
| `isle:<name>` | `(:Species {n})-[:EATS]->(:Species)`: who lives here, and only the links that exist here |
| `forecast:<name>` | a copy of an island, run five years ahead and thrown away |

## The queries that carry the game

**One year.** The whole web is updated at once. Everything is read before anything is written, so the order of the species
does not matter.

```cypher
MATCH (s:Species)
OPTIONAL MATCH (s)-[:EATS]->(f:Species) WITH s, sum(f.n) AS food
OPTIONAL MATCH (h:Species)-[:EATS]->(s)
WITH s, food, sum(h.n * 0.5 / COUNT { (h)-[:EATS]->(:Species) }) AS bite
WITH s, bite, CASE
  WHEN s.kind = 'plant' THEN s.n + 2 + s.n / 3
  WHEN food >= 2 * s.n THEN s.n + 1 + s.n / 5
  WHEN food < s.n THEN s.n - toInteger(ceil(s.n / 3.0))
  ELSE s.n END AS grown
WITH collect({s: s, n: CASE WHEN grown > $cap THEN $cap ELSE grown END - toInteger(round(bite))}) AS next
UNWIND next AS x WITH x.s AS s, x.n AS n SET s.n = n
```

**Keystones.** A species wears a crown if somebody there has nothing else to eat.

```cypher
MATCH (k:Species)<-[:EATS]-(h) WHERE COUNT { (h)-[:EATS]->() } = 1
RETURN k.id AS id, collect(h.id) AS holds
```

**Arrival.** The almanac is asked about exactly the neighbours the newcomer will meet, and the answer becomes edges in the
island's own database.

## What the graph adds

- A food web is a graph. Hunger, predation and keystones are statements about edges, and the simulation step is one
  statement over all of them.
- The same edges draw the picture. Green rings and red rings are `EATS` in each direction.

## What separate databases add

- Local truth. A fox that has nothing to eat on Skerry is a missing edge there, whatever the almanac says.
- Forecasts you can trust. The game copies two islands, moves the fox in the copies, runs the real rules and shows the
  result. There is no second, approximate forecasting model that could drift from the real one.
- Extinction on one island is a delete that no other island notices.

## Checked by a second implementation

[`model.js`](model.js) is the same ecology in plain JavaScript, used to find good starting positions. The tests run both for whole games
and compare every population.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | Arrays and two nested loops: about 20 lines, and much faster. The seed search uses exactly that |
| Unity DOTS or another ECS | The right choice for a million animals. For twelve species, structure matters more than throughput |
| SQLite | `UPDATE ... FROM` with two aggregates. Copying an island is cheaper there |

<!-- measured:archipelago -->
## Measured

One scripted session in Chromium, 2 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 8 | 8 |
| Statements (of which writes) | 3,456 (696) | 3,486 (696) |
| Crossings between databases | 201 | 201 |
| Median statement | 0.40 ms | 1.7 ms |
| 95th percentile | 1.9 ms | 8.3 ms |
| Slowest statement | 5.7 ms | 32 ms |
| From tapping the poster to a playable game | 93 ms | 405 ms |

At its largest the session held 55 nodes and 94 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Migration on its own along currents. Diseases that travel along `EATS`. A shared world where each player looks after one island and
sends the others a file.
