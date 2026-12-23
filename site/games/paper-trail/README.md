# Paper Trail

*Four agencies, four schemas, no shared keys.* The connection only exists on your board.

<img src="../../../docs/img/paper-trail.png" width="300" alt="Paper Trail on a phone">

Somebody paid for the theft of the museum clock. The phone company, the bank, the vehicle registry and a few hotels
each hold a piece of it, each in its own words. You have a limited number of warrants. Every answer becomes a card on
your board, and when two agencies mention the same number their cards become one.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#paper-trail)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/paper-trail.test.js`](../../../test/paper-trail.test.js).

## The databases

| Database | Schema |
|---|---|
| `phones` | `(:Subscriber {billing_name, premises})-[:HAS_LINE]->(:Line {number})-[:CALLED {at}]->(:Line)` |
| `bank` | `(:Holder {legal_name, contact})-[:HOLDS]->(:Account {acct_no})-[:PAID {amount, ref}]->(:Account)` |
| `motors` | `(:Keeper {surname_first, kept_at})-[:KEEPS]->(:Vehicle {reg})-[:PASSED {at}]->(:Camera)` |
| `hotels` | `(:Guest {signed, tel, car})-[:STAYED {night}]->(:Hotel)` |
| `board` | `(:Fact {id, kind})-[:SAME\|CALLED\|PAID\|SEEN {note, src}]->(:Fact)`: yours |

The four agencies are sealed in the Lens while a case is open. After it closes you can look at what you missed.

## The queries that carry the game

**Pinning facts.** Identity resolution is a `MERGE` on the shared identifier. The relationship type is a parameter.

```cypher
UNWIND $facts AS f
MERGE (a:Fact {id: f.a[0]}) ON CREATE SET a.kind = f.a[1]
MERGE (b:Fact {id: f.b[0]}) ON CREATE SET b.kind = f.b[1]
MERGE (a)-[r:$(f.type) {note: f.note}]->(b) SET r.src = $src
```

**Proof.** A payment into anything the driver owns, from anything a suspect owns, with ownership running over any number
of `SAME` strings.

```cypher
MATCH ANY SHORTEST (:Fact {id: $lead})-[:SAME]-*(d:Fact) WITH collect(d.id) AS mine
MATCH (a:Fact)-[p:PAID]->(b:Fact) WHERE b.id IN mine AND NOT a.id IN mine
MATCH path = ANY SHORTEST (a)-[:SAME]-*(s:Fact {kind: 'suspect'})
RETURN s.id AS who, p.note AS note, [n IN nodes(path) | n.id] AS path
```

The red string on the board is that `path`.

## What the graph adds

- Finding out who is behind "J. Grey" is a path of unknown length through a burner phone, a hotel register and a
  number plate. You cannot write the join in advance, because you do not know how many steps it will take.
- Evidence keeps its source. Every string carries `src`, so an accusation can be read back agency by agency.

## What separate databases add

- It is how the world is. Real agencies have different schemas and nobody hands you a foreign key.
- The game *is* the federation. What the player does by hand, moving a number from one database to another and noticing
  a match, is what application code does in every other game here.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Scripted clue flags (most detective games) | `if (hasClue('receipt') && hasClue('phonebook'))`. The author decides each deduction, and there is only one route |
| *Her Story*-style search | Free text over a shared archive. Discovery is wonderful, and the game cannot check your reasoning |
| SQLite | Four schemas with `ATTACH`, and a recursive CTE over a `same` table for identity |

<!-- measured:paper-trail -->
## Measured

One scripted session in Chromium, 2 games in a row. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 5 | 5 |
| Statements (of which writes) | 437 (20) | 437 (20) |
| Crossings between databases | 10 | 10 |
| Median statement | 0.21 ms | 0.83 ms |
| 95th percentile | 1.7 ms | 5.5 ms |
| Slowest statement | 11 ms | 15 ms |
| From tapping the poster to a playable game | 66 ms | 196 ms |

At its largest the session held 159 nodes and 126 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

An agency that lies when asked by the wrong person. Two detectives who merge boards halfway and must settle what
does not agree. A case editor: five small graphs are all a case is.
