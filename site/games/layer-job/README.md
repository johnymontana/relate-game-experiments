# Layer Job

*One building, four databases.* Cut the power in one and see what it does to the other three.

<img src="../../../docs/img/layer-job.png" width="300" alt="Layer Job on a phone">

Get into the vault room and out again. Doors, breakers, cameras and guards belong to four systems that were
installed by four different contractors. They share the ids on the labels and nothing else.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#layer-job)**. Code: [`logic.js`](logic.js), [`model.js`](model.js). Tests: [`test/layer-job.test.js`](../../../test/layer-job.test.js).

## The databases

| Database | Holds |
|---|---|
| `building` | `(:Room)-[:DOOR {id, lock}]-(:Room)`, `VENT` edges, and you |
| `power` | `(:Breaker {on})-[:FEEDS]->(:Device)` |
| `network` | `(:Terminal)-[:LINK]-(:Hub)-[:LINK]-(:Device {released})` |
| `guards` | `(:Guard)-[:AT]->(:Room)`, `(:Guard)-[:ON]->(:Post)-[:NEXT]->(:Post)`, `CALLED_TO`, and a floor plan with no vents |

## The queries that carry the game

**What can this terminal still control?** The network answers, but only through things the power database says are alive.

```cypher
// power
MATCH (:Breaker {on: true})-[:FEEDS]->(d:Device) RETURN d.id        // becomes $live

// network
MATCH ANY SHORTEST (:Terminal {id: $term}) ((a)-[:LINK]-(b WHERE b.id IN $live))+ (d:Device {released: false})
RETURN d.id
```

**Which doors are open?** The building answers, given what has power and what somebody has released.

```cypher
MATCH (:You)-[:IN]->(r:Room)-[d:DOOR|VENT]-(n:Room)
WHERE type(d) = 'VENT' OR NOT d.lock OR NOT d.id IN $live OR d.id IN $free
RETURN DISTINCT n.id AS to, type(d) AS by
```

**What if I pull this breaker?** The power database tries it in a transaction and rolls back. The network is then asked
twice, with the old list and the new one. The difference is what you would lose control of.

## What the graph adds

- Consequences travel. A breaker feeds a hub, the hub was the only way to a lock, the lock is now stuck shut. Players
  find that funny and designers find it hard to script. Here it is not scripted.

## What separate databases add

- Each layer keeps the shape that suits it: an undirected floor plan, a tree of breakers, a small network, a set of loops.
- A join across systems happens in one visible place, as a parameter. Layer Job makes the most of that of all twelve games.
- The guards have their own floor plan, and it is out of date. They will never look in a vent, because no vent is in it.

## Checked by a second implementation

[`model.js`](model.js) holds the same rules in plain JavaScript. It generated the levels and proved each can be done.
The tests play both side by side and compare them after every turn.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Immersive-sim scripting | Hand-placed triggers per device. Every new interaction is another script |
| Plain JavaScript | Four small classes and event listeners. Fine until a designer asks why the lock did not open |
| SQLite | Four schemas, `ATTACH` them and join directly. SQLite *can* query across files, and Relate cannot, so this is where the difference is felt most |
| ECS relationships | A good fit for `FEEDS` and `LINK` in one world. Traversal through a chain of conditions depends on the library |

<!-- measured:layer-job -->
## Measured

One scripted session in Chromium, 4 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 4 | 4 |
| Statements (of which writes) | 2,623 (194) | 2,658 (194) |
| Crossings between databases | 524 | 532 |
| Median statement | 0.14 ms | 0.78 ms |
| 95th percentile | 0.91 ms | 4.4 ms |
| Slowest statement | 11 ms | 58 ms |
| From tapping the poster to a playable game | 71 ms | 236 ms |

At its largest the session held 68 nodes and 72 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

A fifth contractor: water, gas or pneumatic tubes. A second thief, played by the computer, with an outdated copy of `power`.
