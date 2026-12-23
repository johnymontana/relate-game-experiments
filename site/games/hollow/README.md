# The Hollow

*Every hunter thinks with its own graph.* A real-time chase through a crypt.

<img src="../../../docs/img/hollow.png" width="300" alt="The Hollow on a phone">

Put out every candle and reach the gate. Up to four wraiths hunt you, and each one only knows what it has seen,
walked into, or been told by another wraith. Bar a passage behind you and a wraith will still plan its route
through it, because its own map says the passage is open. It finds out by walking into the bar.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#hollow)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/hollow.test.js`](../../../test/hollow.test.js).

## The databases

| Database | Holds |
|---|---|
| `crypt` | `(:Cell)-[:PATH]-(:Cell)`, `(:Candle)-[:IN]->(:Cell)`, `(:Gate)`: the truth |
| `mind:hound`, `mind:warden`, `mind:herald`, `mind:lurker` | a copy of the cells and paths as that wraith believes them, `(:Quarry {at})-[:SEEN_AT]->(:Cell)`, when it last walked each cell, and `BARRED` edges it has found |

Three databases on the first level, five on the last. Each mind starts as a copy of the crypt and drifts from it.

## The queries that carry the game

**Can it see you?** A straight line with no wall in it is exactly a shortest path as long as the gap.

```cypher
MATCH p = ANY SHORTEST (a:Cell {id: $a})-[:PATH]-{1,6}(b:Cell {id: $b}) RETURN length(p) AS d
```

**Where should the warden go?** Wherever it has not been for longest, by its own memory.

```cypher
MATCH (c:Cell) WHERE c.id <> $at
RETURN c.id AS id ORDER BY c.walked + 0.4 * (abs(c.x - $x) + abs(c.y - $y)) LIMIT 1
```

**Is this bar allowed?** You may wall yourself off from a wraith, but never from the exit. The game deletes the
path inside a transaction, asks whether everything you still need is reachable, and rolls back.

```cypher
MATCH ANY SHORTEST (c:Cell {id: $at})-[:PATH]-*(g:Cell) WHERE g.id IN $goals
RETURN count(g)
```

**When two wraiths meet** they compare last sightings, keep the newer one, and copy the bars each has found.

## What the graph adds

- "Route through the map as *this* character believes it" is the ordinary shortest-path query, pointed at a
  different database. There is no special pathfinder that knows about beliefs.
- The rule that keeps the level fair is one reachability question, asked of a world that is then undone.

## What separate databases add

- The wraiths cannot cheat. The code that chooses their next step is handed one database, and your position is
  not in it unless they saw you.
- Mistakes come out right without extra work. A stale map produces a wraith confidently running at a wall.

## What is not in the graph

Positions. They change 60 times a second and are plain numbers in JavaScript. A statement runs when a wraith enters a
new cell or something is learnt, a few times a second in all. Frame time in Chromium stayed at the display's 16.7 ms.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | An adjacency list per wraith and a breadth-first search. Entirely reasonable for this one game, and faster |
| Navmesh and blackboard (typical engine AI) | A shared navmesh plus a per-agent blackboard. Stale beliefs about *geometry* are the hard part, since the mesh is shared |
| ECS relationships (flecs, jecs) | Good for "who chases whom". A private copy of the level per agent is a poor fit, since all entities live in one world |

<!-- measured:hollow -->
## Measured

One scripted session in Chromium, 2 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 5 | 5 |
| Statements (of which writes) | 730 (103) | 716 (98) |
| Crossings between databases | 6 | 7 |
| Median statement | 0.40 ms | 2.0 ms |
| 95th percentile | 1.6 ms | 8.0 ms |
| Slowest statement | 11 ms | 72 ms |
| From tapping the poster to a playable game | 79 ms | 263 ms |

At its largest the session held 593 nodes and 648 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Sound: footsteps written into the minds of wraiths within a few cells. A wraith that lies when it meets another.
A replay that shows the crypt next to what each wraith thought at the time.
