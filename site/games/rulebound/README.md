# Rulebound

*The dungeon was built by graph-rewriting rules. You found some of them.*

<img src="../../../docs/img/rulebound.png" width="300" alt="Rulebound on a phone">

A small roguelike without dice. Each floor grows from a single edge by applying rules: "between these two, put a locked gate,
and put its key on this side". The cards in your hand are rules of the same kind, and playing one rewrites the floor you
are standing on.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#rulebound)**. Code: [`rules.js`](rules.js), [`logic.js`](logic.js). Tests: [`test/rulebound.test.js`](../../../test/rulebound.test.js).

## The databases

| Database | Holds |
|---|---|
| `grammar` | `(:Rule)-[:HAS]->(:Var)-[:EDGE {type, side}]->(:Var)`: every rule as a small before-and-after graph |
| `mission` | `(:Task)-[:THEN]->(:Task)`, `(:Task)-[:OPENS]->(:Task)`: this floor's story, grown by the rules |
| `dungeon` | rooms, `EXIT` and `GATE` passages, monsters and treasure. Sealed while you play |
| `memory` | what you have seen, and on which turn |

`mission`, `dungeon` and `memory` are thrown away at the stairs. `grammar` lasts the whole game.

## How a rule works

Each edge and node in a rule is marked `keep`, `cut` or `add`. The compiler reads one rule out of `grammar` and writes two Cypher
statements for some *other* database: one that finds every place the rule fits, and one that changes a single place.

*Fold* says: rooms `a`, `b` and `c` in a row, so join `a` to `c`.

```cypher
// find
MATCH (a:Room), (b:Room), (c:Room), (a)-[e0:EXIT]-(b), (b)-[e1:EXIT]-(c)
WHERE NOT EXISTS { (a)-[:EXIT]-(c) } AND a <> c
RETURN DISTINCT a.id AS a, b.id AS b, c.id AS c

// change
MATCH (a:Room {id: $at.a}), (b:Room {id: $at.b}), (c:Room {id: $at.c})
CREATE (a)-[:EXIT]->(c)
```

The rule that puts a key in front of a gate goes through the same compiler, against `mission`. A new card or a new kind of
floor is data, not code.

**Is it safe to bury this passage?** The rule is applied inside a transaction, the game asks whether you can still walk round, and
rolls back.

## What the graph adds

- Finding where a pattern occurs is the hard part of graph rewriting, and `MATCH` does it.
- Lock-and-key order is guaranteed by the shape of the rules. No generated floor needs a solvability check afterwards.

## What separate databases add

- Three kinds of truth: what the story needs, what is there, and what you remember. Hunters move in `dungeon`; your map is
  drawn from `memory` and can be wrong.
- One rule language and several targets. The grammar does not know which database it will be compiled for.

## Prior art

*Unexplored* (2017) generates its floors by rewriting graphs with around 5,000 rules, and is the best-known proof that this gives
levels with a purpose. Joris Dormans' separation of *mission* and *space* is the origin of two of the four databases here.
*Unexplored* does all of its rewriting before you walk in. Here it carries on in play, in the player's hands.

## The same thing elsewhere

| System | What it would take |
|---|---|
| A bespoke rewriter (PhantomGrammar, as used for *Unexplored*) | Far more capable for authoring, and a project of its own |
| Plain JavaScript | A subgraph matcher with backtracking, 100 to 200 lines and easy to get subtly wrong |
| SQLite | Each rule becomes a self-join per edge. Generating that SQL is possible, and nobody would want to read it |

<!-- measured:rulebound -->
## Measured

One scripted session in Chromium, one game. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 4 | 4 |
| Statements (of which writes) | 3,660 (460) | 3,675 (460) |
| Crossings between databases | 98 | 98 |
| Median statement | 0.14 ms | 0.79 ms |
| 95th percentile | 1.2 ms | 5.0 ms |
| Slowest statement | 6.5 ms | 42 ms |
| From tapping the poster to a playable game | 78 ms | 426 ms |

At its largest the session held 97 nodes and 123 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Let the player edit a rule instead of only playing it. Monsters that hold cards. A daily floor from a shared seed.
