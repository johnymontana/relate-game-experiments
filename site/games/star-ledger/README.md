# Star Ledger

*Markets that sleep when nobody is looking.* A trader's database against eight ports that move on without it.

<img src="../../../docs/img/star-ledger.png" width="300" alt="Star Ledger on a phone">

Turn 160 credits into 2,500 in 24 days. Prices away from here are the ones you wrote down last time you visited, and news travels at the
speed of ships.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#star-ledger)**. Code: [`logic.js`](logic.js), [`model.js`](model.js). Tests: [`test/star-ledger.test.js`](../../../test/star-ledger.test.js).

## The databases

| Database | Holds |
|---|---|
| `chart` | `(:Port)-[:LANE {days}]-(:Port)`, `(:Port)-[:HAS]->(:Plant)-[:MAKES\|USES]->(:Good)`, `(:Plant)-[:FEEDS]->(:Plant)` |
| `ledger` | `(:Port)-[:QUOTED {day, buy, sell}]->(:Good)`, news, trades and cargo |
| `market:<port>` | `(:Good {stock, norm})`, local plants, shocks. Open only while you are docked |

Eight markets exist and one is open. When you leave, it is written out as text (5 to 10 KB for all of them) and its handle is freed.
When you return it is opened again and catches up on the days it missed, one statement a day.

## The queries that carry the game

**Following a story down the supply lines.** A fire at the ice works: who runs short next, and of what?

```cypher
MATCH p = (:Plant {id: $plant})-[:FEEDS]->{1,3}(q:Plant)<-[:HAS]-(port:Port)
MATCH (q)-[:MAKES]->(g)
RETURN port.id AS port, q.name AS plant, g.name AS good, length(p) - 1 AS step
ORDER BY step, port
```

**A market's day.** Stock drifts towards a level set by whether a local plant makes the good, and whether something is
wrong with it today.

```cypher
MATCH (g:Good) SET g.stock = g.stock + (g.norm * CASE
  WHEN EXISTS { (s:Shock)-[:HITS]->(g) WHERE s.from <= $day AND $day <= s.to } THEN 0.05
  WHEN EXISTS { (:Plant)-[:MAKES]->(g) } THEN 1.65 ELSE 0.45 END - g.stock) * 0.25
```

**Travel time** is `apoc.algo.dijkstra` over `LANE`, weighted by days.

## What the graph adds

- Knock-on effects are paths through suppliers. A player who follows them arrives with the right cargo before the price moves.
- The ledger keeps every quote with its day, so "best run from here, and how old is that information" is one query.

## What separate databases add

- Regions that cost nothing while you are away. Eight markets and eight hundred would use the same memory while you are docked at one.
- Old news is a consequence. The live price of a distant port cannot leak into the interface, because that database is closed.

## Prior art

*Here Be Monsters* (Yan Cui, 2015) kept its economy in Neo4j so that designers could ask what a change to one item does to everything made from it.
Star Ledger gives that question to the player.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | An object per market and `JSON.stringify` to sleep. Simplest by far for markets this small. The supply-chain walk is a small search |
| SQLite | One file per region on disk is a well-worn pattern, and SQLite opens them faster |
| A game server (SpacetimeDB) | Keeps all regions live for all players. Right for an MMO, unnecessary here |

<!-- measured:star-ledger -->
## Measured

One scripted session in Chromium, one game. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 3 | 3 |
| Statements (of which writes) | 4,146 (1,126) | 4,146 (1,126) |
| Crossings between databases | 152 | 152 |
| Median statement | 0.30 ms | 1.2 ms |
| 95th percentile | 1.1 ms | 4.6 ms |
| Slowest statement | 14 ms | 53 ms |
| From tapping the poster to a playable game | 143 ms | 461 ms |

At its largest the session held 95 nodes and 247 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Rival traders with ledgers of their own, and rumours you can sell them. Save to the browser's private file system with
`RelateDb.open`. Markets hosted by friends.
