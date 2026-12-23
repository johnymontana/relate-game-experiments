# Both Ways

*Splitting time copies a database.* A puzzle about two worlds that never synchronise.

<img src="../../../docs/img/both-ways.png" width="300" alt="Both Ways on a phone">

Collect the gems and reach the exit. One world never has enough in it. Split time and you have two, identical at
that moment and independent from then on. You can step between them at will, and what you carry comes with you.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#both-ways)**. Code: [`logic.js`](logic.js), [`levels.js`](levels.js), [`solver.js`](solver.js). Tests: [`test/both-ways.test.js`](../../../test/both-ways.test.js).

## The databases

| Database | Holds |
|---|---|
| `you` | where you stand, `(:You)-[:CARRIES {from}]->(:Item)`, `(:Timeline)-[:SPLIT_FROM {step}]->(:Timeline)` |
| `line:0`, `line:1`, `line:2` | one whole world each: `(:Room)-[:SIDE]-(:Door {open, lock, way})`, `(:Lever)-[:FLIPS]->(:Door)`, `(:Item)-[:IN]->(:Room)` |

`you` is the only database that travels. It is what lets one key open doors in two histories.

## The queries that carry the game

**Walking** goes through any chain of open doors, none of them against its arrow. Doors are nodes, because a lever has
to point at them.

```cypher
MATCH p = ANY SHORTEST (:Room {id: $at})
  ((x:Room)-[:SIDE]-(d:Door WHERE d.open)-[:SIDE]-(y:Room WHERE d.way IS NULL OR d.way = y.id))+
  (:Room {id: $to})
RETURN [n IN nodes(p) WHERE n:Room | n.id] AS path
```

**Pulling a lever** toggles whatever it is wired to, in this world and no other.

```cypher
MATCH (l:Lever {n: $n})-[:FLIPS]->(d:Door) SET d.open = NOT d.open
WITH DISTINCT l SET l.down = NOT l.down
```

**Taking a gem** is a delete in one database and a create in another. If you split before taking it, the other copy
is still on the floor over there. That is the whole puzzle, and nothing in the code says so.

## What the graph adds

- Reachability with conditions on doors, and wiring from levers to several doors, are both shapes rather than tables.
- The small rings that show how two timelines differ come from asking both databases the same question and
  comparing the answers.

## What separate databases add

- A timeline is not a layer or a diff. It is a complete world, so every rule and every query works in it unchanged.
- Independence is guaranteed. There is no "which timeline does this door belong to" column to forget.

A split costs a read of the whole graph and one write: about 4 ms for these small levels, 62 ms for a map with 1,600 rooms.
SQLite does the large one in 0.12 ms by copying its file image, and plain JavaScript in 0.65 ms. A native
`clone()` on a Relate handle is the first feature this project would ask for.

## Checked by a second implementation

[`solver.js`](solver.js) solves every level with plain bit masks and no database. The tests replay its solution
through the databases and compare the two states after each move.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | Immutable state and structural sharing. This is the strongest alternative, and what most time-travel games do |
| SQLite | Copy the file image. Fastest of all, with path-finding as a recursive CTE |
| One graph with a `timeline` property | Every pattern in every query needs the filter on every element, and a split has to duplicate nodes anyway |

<!-- measured:both-ways -->
## Measured

One scripted session in Chromium, 8 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 4 | 4 |
| Statements (of which writes) | 2,856 (128) | 2,888 (128) |
| Crossings between databases | 8 | 8 |
| Median statement | 0.12 ms | 0.77 ms |
| 95th percentile | 0.87 ms | 4.3 ms |
| Slowest statement | 3.8 ms | 17 ms |
| From tapping the poster to a playable game | 48 ms | 203 ms |

At its largest the session held 94 nodes and 113 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Merge two timelines and let the player settle the conflicts. A level where a rival is splitting time too.
