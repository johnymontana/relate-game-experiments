# Small Talk

*One database per mind.* Start a rumour, keep your name out of it.

<img src="../../../docs/img/small-talk.png" width="300" alt="Small Talk on a phone">

You have a few days to convince the magistrate that the steward stole the grain. Whisper to someone and the
tale spreads overnight along friendships. The magistrate believes it only when different people tell her and
those tellers trace back to different first sources. Meanwhile a constable follows the tale backwards, one
head a night. If the trail ends at someone you whispered to, you are caught.

**[Play it](https://johnymontana.github.io/relate-game-experiments/#small-talk)**. Code: [`logic.js`](logic.js), [`view.js`](view.js). Tests: [`test/small-talk.test.js`](../../../test/small-talk.test.js).

## The databases

| Database | Holds | Who reads it |
|---|---|---|
| `village` | `(:Villager)-[:FRIEND {d}]-(:Villager)`, traits, positions | everybody |
| `mind:<id>`, one per villager | `(:Person)-[:TOLD {day}]->(:Person)`, only the part of the story that person has heard | that villager, and the constable when he questions them |
| `constable` | `(:Asked)-[:NAMED]->(:Lead)` | the constable |

A village of 9, 11 or 13 people is 11, 13 or 15 open databases.

## The queries that carry the game

**What convinces the magistrate.** Count the independent origins in her head: start points of a `TOLD` chain that
nobody told.

```cypher
MATCH ANY SHORTEST (o:Person)-[:TOLD]->+(me:Person {me: true})
WHERE NOT EXISTS { (o)<-[:TOLD]-() }
RETURN o.name AS name
```

**Telling a friend.** The whole trail is read out of one mind and merged into another. The stranger (you) is left
out, because nobody admits to that part.

```cypher
// in mind:a
MATCH (x:Person)-[t:TOLD]->(y:Person) WHERE x.me IS NULL
RETURN x.id AS a, x.name AS an, y.id AS b, y.name AS bn, t.day AS day

// in mind:b
UNWIND $tale AS t
MERGE (x:Person {id: t.a}) ON CREATE SET x.name = t.an
MERGE (y:Person {id: t.b}) ON CREATE SET y.name = t.bn
MERGE (x)-[r:TOLD]->(y) ON CREATE SET r.day = t.day
```

`MERGE` does something subtle for free here. If you hear the same story from two friends, their trails fuse where
they share a teller. Two mouths repeating one source count once, which is the rule the player has to outwit.

**Forgetting.** "Muddling" someone deletes every `TOLD` that leads into them and keeps the fact that they know. The
constable's trail then goes cold in that one head, and in no other.

## What the graph adds

- The rumour is not a flag on a villager. It is provenance: who said it, to whom, on which day, as that one person
  understands it. The win condition, the lose condition and the panel that shows "how Ansel heard it" are three
  short queries over the same edges.
- Trails branch and rejoin. Independent-source counting is awkward to keep up to date by hand and simple to ask for.

## What separate databases add

- The constable can only learn what is in the one mind he opens. That is not a check in the code. There is
  nothing else in there to find.
- Forgetting is a local delete. In one shared graph every edge would need an `asBelievedBy` property, every query
  would need to filter on it, and one missed filter would leak a secret to the wrong character.
- Opening the Graph Lens on two villagers and seeing two different stories is the best explanation of the game.

## The same thing elsewhere

| System | What it would take |
|---|---|
| Plain JavaScript | A `Map` of `Map`s and a hand-written backwards search. Quick to run. The search, the merge and the deduplication are yours to keep correct |
| SQLite | A `told(teller, hearer, day)` table per file or a `mind` column, and a recursive CTE for each trail. 100 stores open faster and use about half the memory of Relate's (see the [benchmark](../../../bench/README.md)) |
| Neo4j server | One database per mind is possible in Enterprise, but a server per player is the wrong shape for a phone game |
| *Talk of the Town* (Ryan et al.) | The research ancestor: each character keeps a belief per facet, with evidence and strength, in bespoke Python objects |

<!-- measured:small-talk -->
## Measured

One scripted session in Chromium, one game. The right-hand column slows the processor four times, a common stand-in for a mid-range phone.

| | Desktop | CPU 4× slower |
|---|---:|---:|
| Databases open at once, at most | 11 | 11 |
| Statements (of which writes) | 986 (48) | 986 (48) |
| Crossings between databases | 63 | 63 |
| Median statement | 0.08 ms | 0.46 ms |
| 95th percentile | 0.69 ms | 4.0 ms |
| Slowest statement | 7.3 ms | 32 ms |
| From tapping the poster to a playable game | 72 ms | 290 ms |

At its largest the session held 55 nodes and 65 relationships across all its databases. How this was measured: [bench](../../../bench/README.md).
<!-- /measured -->

## Take it further

Let a villager lie, by editing the trail before passing it on. Let two villagers compare notes, and drop whatever
they disagree about. Give the constable a second colleague with their own database and a bad memory.
