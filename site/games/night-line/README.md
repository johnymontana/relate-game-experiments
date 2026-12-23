# Night Line

*Each detective keeps a different theory of where you are.* A chase across a transit map.

<img src="../../../docs/img/night-line.png" width="300" alt="Night Line on a phone">

Lift the parcels and reach a harbour. The detectives never see you. They see that *somebody* used a red-line ticket,
and work out everywhere you could now be. Each one can read only one kind of ticket. After every move they compare
notes over the radio, unless you jam it.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#night-line)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/night-line.test.js`](../../../test/night-line.test.js).

## The databases

| Database | Holds |
|---|---|
| `city` | `(:Station)` joined by `WALK`, `RED`, `BLUE` and `GREEN`, plus you, the parcels and the docks |
| `file:street`, `file:red`, `file:blue`, `file:green` | a copy of the map in which every station is marked `maybe: true` or `false`, and where that detective is standing |

## The queries that carry the game

**Reasoning about a ticket.** Everywhere you could be after one to three stops on the red line, starting from
everywhere you could have been before.

```cypher
MATCH (a:Station {maybe: true})-[:RED]-{1,3}(b:Station)
WHERE a.id <> b.id
RETURN DISTINCT b.id
```

The relationship *type* is the evidence. A detective who cannot read red tickets runs the same query over the types
the ticket could have been.

**Comparing notes** is a list read from one database and used to filter another.

```cypher
MATCH (s:Station {maybe: true}) WHERE NOT s.id IN $ids SET s.maybe = false
```

**"If you go this way, they will suspect 14 places."** The number under each option is not an estimate. The game opens
a transaction on every detective's file at once, lets them all reason and compare for real, counts, and rolls
back all of them.

## What the graph adds

- The hunted-player puzzle is set-to-set reachability with typed steps, which is close to the shortest thing you can
  write in Cypher.
- Moving a detective is a shortest path to the best suspicious station, over the same edges.

## What separate databases add

- Disagreement. Jam the radio and the files drift apart, and you can watch it happen in the Lens. That is a mechanic
  the original board game (*Scotland Yard*) does not have, because its detectives share one list.
- Rolling back several databases together gives an exact forecast at no design cost.

## Prior art

*Scotland Yard* programs keep a list of possible locations for the hidden player and update it every move. Nijssen and
Winands (IEEE TCIAIG, 2012) did it on the real 199-station board for Monte Carlo search. The difference here is one list
per detective, and the ability to break the link between them.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | A `Set` per detective and typed adjacency lists. Fine at this size, and faster. The Lens and the exact forecast would be extra work |
| SQLite | Three self-joins or a bounded recursive CTE per ticket type, and one savepoint per file for the forecast. It works well |
| One shared graph | `maybeFor: ['red', 'blue']` on every station. Comparing notes becomes list surgery, and so does undoing it |

<!-- measured:night-line -->
## Measured

One scripted session in Chromium, 2 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 4 | 4 |
| Statements (of which writes) | 2,036 (220) | 2,036 (220) |
| Crossings between databases | 282 | 282 |
| Median statement | 0.18 ms | 0.88 ms |
| 95th percentile | 0.99 ms | 5.0 ms |
| Slowest statement | 5.9 ms | 27 ms |
| From tapping the poster to a playable game | 112 ms | 423 ms |

At its largest the session held 176 nodes and 280 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Plant a false ticket in one detective's file. Let a detective fall for it, and then defend it to the others.
