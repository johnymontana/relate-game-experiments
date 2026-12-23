<a href="https://johnymontana.github.io/relate-game-experiments/"><img src="docs/img/banner.png" alt="Relate Game Cabinet. Twelve browser games. Each one runs on several graph databases at once. Posters for all twelve games."></a>

# Relate Game Cabinet

**[Play in your browser](https://johnymontana.github.io/relate-game-experiments/)**, on a phone or a desktop. There is nothing to install and no server behind it.

Twelve small games, and every one of them runs on **several separate graph databases at the same time**, inside the page. The database is
[Relate](https://github.com/relatedb/relate), Neo4j's embedded graph engine, compiled to WebAssembly.

This page is also the research report: what an embedded graph database is good for in a game, what splitting a game over
several of them adds, what it costs, how it compares with other systems, and when to leave it alone.

![Four of the games being played on phones: Small Talk, The Hollow, Both Ways and Night Line](docs/img/play.gif)

**Contents:** [The games](#the-games) · [Findings](#findings) · [What a graph adds](#what-a-graph-adds-to-a-game) ·
[Why several databases](#why-several-databases) · [Performance](#performance) · [Other systems](#compared-with-other-systems) ·
[When not to](#when-not-to-use-one) · [Design rules](#design-rules-that-held-up) · [40 more ideas](#40-more-ideas) ·
[Prior art](#prior-art) · [Wish list](#what-would-make-relate-better-for-games) · [How it is built](#how-it-is-built) · [Licence](#licence) · [Sources](#sources)

## The games

<!-- games -->
<table>
<tr>
<th colspan="4" align="left" valign="top">One graph per mind</th>
</tr>
<tr>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#small-talk"><img src="docs/posters/small-talk.png" alt="Play Small Talk"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#small-talk">Small Talk</a></b><br>Start a rumour. Every villager remembers it in a private database.<br><sub>Social stealth, 11 to 15 databases.<br><a href="site/games/small-talk/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#hollow"><img src="docs/posters/hollow.png" alt="Play The Hollow"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#hollow">The Hollow</a></b><br>Four wraiths hunt you, and each believes something different.<br><sub>Real-time chase, 3 to 5 databases.<br><a href="site/games/hollow/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#fogline"><img src="docs/posters/fogline.png" alt="Play Fogline"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#fogline">Fogline</a></b><br>Rivals plan from their own maps. Yours is wrong too, and you can make theirs worse.<br><sub>Territory war, 3 to 5 databases.<br><a href="site/games/fogline/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#night-line"><img src="docs/posters/night-line.png" alt="Play Night Line"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#night-line">Night Line</a></b><br>Slip across the city while each detective builds a different theory of where you are.<br><sub>Pursuit, 4 to 5 databases.<br><a href="site/games/night-line/README.md">How it works</a></sub></td>
</tr>
<tr>
<th colspan="2" align="left" valign="top">Worlds you can copy</th>
<th colspan="2" align="left" valign="top">One place, several layers</th>
</tr>
<tr>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#both-ways"><img src="docs/posters/both-ways.png" alt="Play Both Ways"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#both-ways">Both Ways</a></b><br>Split time to copy the world, then walk in both copies at once.<br><sub>Puzzle, 2 to 4 databases.<br><a href="site/games/both-ways/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#archipelago"><img src="docs/posters/archipelago.png" alt="Play Archipelago"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#archipelago">Archipelago</a></b><br>Every island is a food web in its own database. Move two foxes and watch what falls over.<br><sub>Ecology, 5 to 6 databases.<br><a href="site/games/archipelago/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#layer-job"><img src="docs/posters/layer-job.png" alt="Play Layer Job"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#layer-job">Layer Job</a></b><br>One building, four databases. Cut the power in one and see what it does to the rest.<br><sub>Heist, 4 databases.<br><a href="site/games/layer-job/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#rulebound"><img src="docs/posters/rulebound.png" alt="Play Rulebound"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#rulebound">Rulebound</a></b><br>The dungeon was built by graph-rewriting rules. You found some of them.<br><sub>Roguelike, 4 databases.<br><a href="site/games/rulebound/README.md">How it works</a></sub></td>
</tr>
<tr>
<th colspan="4" align="left" valign="top">Books that never met</th>
</tr>
<tr>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#paper-trail"><img src="docs/posters/paper-trail.png" alt="Play Paper Trail"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#paper-trail">Paper Trail</a></b><br>Four agencies, four schemas, no shared keys. The connection only exists on your board.<br><sub>Detective, 5 databases.<br><a href="site/games/paper-trail/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#studbook"><img src="docs/posters/studbook.png" alt="Play Dragon Studbook"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#studbook">Dragon Studbook</a></b><br>Every house keeps its own pedigree book. One of them is lying.<br><sub>Breeding, 5 databases.<br><a href="site/games/studbook/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#grimoire"><img src="docs/posters/grimoire.png" alt="Play Grimoire"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#grimoire">Grimoire</a></b><br>Recipe books that have never met each other, and work together anyway.<br><sub>Crafting, 2 to 5 databases.<br><a href="site/games/grimoire/README.md">How it works</a></sub></td>
<td width="25%" valign="top"><a href="https://johnymontana.github.io/relate-game-experiments/#star-ledger"><img src="docs/posters/star-ledger.png" alt="Play Star Ledger"></a><br><b><a href="https://johnymontana.github.io/relate-game-experiments/#star-ledger">Star Ledger</a></b><br>Buy low, sail on, sell high. Your prices are as old as your last visit.<br><sub>Trading, 3 databases, 7 more asleep.<br><a href="site/games/star-ledger/README.md">How it works</a></sub></td>
</tr>
</table>
<!-- /games -->

A poster starts its game. *How it works* leads to the schemas, the queries that carry the game, measurements, and how the same game would look in
another system.

### Look inside while you play

Tap **Databases** in any game to open the *Graph Lens*: every open database, drawn live, with a box for your own read-only Cypher.
Databases that would spoil the game stay sealed until it ends.

![Small Talk with the Graph Lens open on one villager's database, showing who told them the rumour](docs/img/lens.png)

## Findings

1. **The best reason to use several graphs is that characters can be wrong.** Give each mind its own database and mistaken beliefs,
   stale maps, lies and secrets need no special code. An AI that is handed one database cannot cheat, because the truth is not in it.
2. **The graph earns its place on questions with an unknown number of steps**: who told whom, what does cutting this feed, is that region still
   supplied, are these two related. Each is one readable statement. In play, none of the twelve games uses a hand-written path-finder.
3. **It is fast enough for turns, rules and AI decisions, and not for frames.** The typical statement in these games takes 0.1 to 0.6 ms on a desktop.
   Positions that move 60 times a second stay in plain numbers.
4. **It is not the fastest option.** For most small questions SQLite is 2 to 20 times quicker than Relate, and plain JavaScript is quicker than both.
   Relate clearly won one contest among the databases, the shortest path across a big map: 0.25 ms, against 9 ms for LadybugDB and 9 to 45 ms for SQLite. Choose it for what it lets you say and see.
5. **Relate has no cross-database queries, and for games that is mostly a good thing.** Every crossing is a visible read from one and write to another.
   That line is where fog of war, rumours, forgeries and content packs live.
6. **The bill is the download.** 5.8 MB gzipped before the first game appears, against 0.4 MB for SQLite. That is fine for a game people return to, and
   heavy for one they try once.
7. **How you model a walk matters more than which database you picked.** Moving a condition from a node property to a relationship type made one query about 300
   times faster.

## What a graph adds to a game

Games are full of relationships, and most engines store them as ids inside objects and hope. Four things improve when the relationships are the data.

**Rules read the way they are spoken.** "Land is supplied while it is connected to the capital through your own land":

```cypher
MATCH ANY SHORTEST (c:Region {seat: $f, owner: $f}) ((a)-[:BORDERS]-(b WHERE b.owner = $f))* (r:Region)
RETURN r.id
```

**Consequences travel without being scripted.** In Layer Job a breaker feeds a hub, the hub was the only way to a lock, so pulling the
breaker strands the lock. In Star Ledger a fire at one plant starves the next. Nobody wrote either case down.

**Answers come with reasons.** A path query returns the path. The red string in Paper Trail, the rumour's route in Small Talk and the shared
grandmother in Studbook are the query results, drawn.

**"What if" is a transaction.** Begin, make the change, ask the real rules, roll back. No second simplified model can drift from the real one, because there
is none. Eight of the twelve games do this or copy a database for the same purpose.

There is also a benefit for the people making the game. A stuck state can be inspected with a query, live, by someone who does not know the code.

## Why several databases

Relate runs one statement against one graph. A page can open as many graphs as it likes, each in its own `new RelateDb()`. So the
application is the federation layer, and moving something between graphs is always two steps: read here, write there.

![Small Talk's databases for Ansel, Berta and Dame Edwy. Ansel's holds the path from you to Ansel. Berta's holds Ansel to Berta, without you. Dame Edwy's holds Ansel to Berta to Dame Edwy: one first source, and she wants two](docs/diagrams/one-graph-per-mind.nifdi.svg)

Because the code between the two steps belongs to the game, it is also where the game gets to decide things.

![A read from the database of what is true, then logic.js decides whether they can see it, whether it is a lie, what it costs and how old it is, then a write to the database of what they believe](docs/diagrams/crossing-between-databases.nifdi.svg)

The twelve games split their worlds in four ways.

![One graph per mind, worlds you can copy, one place in several layers, and books that never met, each with the games that use it](docs/diagrams/four-ways-to-split-a-game.nifdi.svg)

Up close there are ten patterns. Most games combine two or three.

| Pattern | What it is for | Where to see it |
|---|---|---|
| **One graph per mind** | Beliefs that can be incomplete, old or false | Small Talk, The Hollow, Fogline, Night Line |
| **Truth and memory** | The world as it is, and as the player last saw it | Fogline, Rulebound |
| **Copy the world** | Timelines, forecasts, sandboxes | Both Ways, Archipelago |
| **Try and roll back** | Exact previews, fairness checks, AI planning | Night Line, Layer Job, Fogline, The Hollow, Studbook, Rulebound |
| **One place, several layers** | Systems that touch only through shared ids | Layer Job |
| **Sources that never met** | Different owners, different schemas, different honesty | Paper Trail, Studbook |
| **Content packs and a save** | Read-only `.rl` files next to one writable graph | Grimoire |
| **Rules as data** | A grammar in one graph, compiled into queries for another | Rulebound |
| **Regions that sleep** | Write a region out, free it, catch up on return | Star Ledger |
| **The traveller** | One small graph that moves between worlds with the player | Both Ways, Star Ledger |

### What you would lose with one big graph

You could put everything in one graph and add `believedBy`, `timeline` or `pack` to every node and relationship. Three things go wrong.

- Every pattern in every query needs that filter on every element. Miss one and a guard knows something they should not.
- Forgetting, forking and unloading become careful deletes. With separate graphs they are `free()` and one copy.
- Different sources cannot keep different schemas, which is half the fun of Paper Trail.

One big graph is the better choice when you mostly ask questions *across* the parts. If every turn starts by joining four databases, make them one.

## Performance

<!-- machine -->
Median milliseconds, with the 95th percentile in brackets. Node v22.24.0, Intel(R) Xeon(R) Processor, 2026-12-23.
<!-- /machine -->

### The same questions, five ways

Fourteen questions a game would ask, on the same generated data. Each engine runs in a fresh Node process with
queries written in its own idiom, and the run fails if any two disagree about an answer. They did not.

![Six charts comparing Relate, SQLite, LadybugDB, graphology and plain JavaScript. Relate is quickest of the databases at the shortest way across a map, and slow at copying a map and at finding rooms still linked to the capital](docs/charts/five-systems.svg)

Of the three databases, Relate is quickest at the first two questions, and a hundred small stores cost it little memory, though SQLite's cost less. The bottom row is where it is slow.
The bar for rooms still linked to the capital falls to 0.4 ms [once the data is remodelled](#two-rows-that-need-explaining).

<details>
<summary><b>All fourteen questions, with start-up, memory and download</b></summary>

<!-- bench -->
| Question | Relate | SQLite | LadybugDB | graphology | Plain JavaScript |
|---|---:|---:|---:|---:|---:|
| Open 100 separate stores and give each one 50 facts | 289 (335) | 76.3 (107) | 1327 (2212) | 11.0 (18.8) | 1.50 (4.39) |
| Ask one of those 100 where a fact came from, back to the source | 0.074 (0.13) | 0.011 (0.017) | 0.97 (6.58) | 0.001 (0.004) | <0.001 (<0.001) |
| Load a map: 1,600 rooms, 3,120 doors | 80.5 (95.7) | 24.2 (37.1) | 36.4 (48.1) | 8.03 (13.6) | 0.41 (1.35) |
| Read one room | 0.014 (0.017) | 0.003 (0.004) | 0.063 (0.10) | <0.001 (0.001) | <0.001 (<0.001) |
| Change one room | 0.28 (0.47) | 0.006 (0.008) | 0.15 (0.23) | <0.001 (0.001) | <0.001 (<0.001) |
| Rooms next door | 0.025 (0.035) | 0.003 (0.003) | 0.23 (0.33) | 0.002 (0.005) | <0.001 (<0.001) |
| Shortest way across the whole map | 0.25 (0.33) | 45.3 (74.0) | 8.98 (12.1) | 1.44 (2.50) | 0.098 (0.14) |
| Shortest way that avoids blocked rooms | 1.04 (1.13) | 60.7 (62.0) | 14.1 (14.7) | 4.19 (4.94) | 0.11 (0.14) |
| How many rooms are within 5 steps | 0.85 (1.02) | 0.10 (0.16) | 1.72 (1.87) | 0.17 (0.43) | 0.005 (0.013) |
| How many rooms are still connected to the capital through your own land | 117 (127) | 2.02 (2.39) | 25.7 (26.7) | 3.15 (3.73) | 0.096 (0.13) |
| Common ancestors of two animals, 5 generations back | 1.42 (1.75) | 0.081 (0.10) | 2.53 (2.74) | 0.11 (0.14) | 0.009 (0.014) |
| Who can open this door, through nested groups | 0.14 (0.40) | 0.035 (0.091) | 1.51 (2.10) | 0.014 (0.061) | <0.001 (0.004) |
| Friends and their friends who share a rival | 0.050 (0.077) | 0.027 (0.052) | 0.91 (1.04) | 0.059 (0.14) | 0.002 (0.008) |
| Copy the whole map and change one room in the copy | 62.8 (65.0) | 0.13 (0.18) | 104 (107) | 3.10 (9.30) | 0.68 (0.74) |
| Shortest way across the whole map, remodelled |  | 8.60 (9.83) |  |  |  |
| Shortest way that avoids blocked rooms, remodelled | 0.27 (0.48) | 7.44 (8.07) |  |  |  |
| How many rooms are still connected to the capital through your own land, remodelled | 0.37 (0.64) |  |  |  |  |
| Start the engine | 39.3 | 16.9 | 138 | 0.018 | 0.020 |
| Memory of the empty engine | 19.3 MB | 8.4 MB | 34.9 MB | nothing | nothing |
| Memory added by the 100 stores | 7.3 MB | 4.0 MB | 913 MB | 5.4 MB | 0.9 MB |
| Download | 17.37 MB, 5.80 MB gzipped | 0.91 MB, 0.42 MB gzipped | 27.26 MB, 4.69 MB gzipped | 0.07 MB, 0.01 MB gzipped | nothing |
<!-- /bench -->

</details>

What to take from it:

- **Plain JavaScript wins on speed, always.** If a graph fits in memory and you know every question in advance, nothing here beats an adjacency list. A
  database starts to pay when questions keep changing, when state must be undone, or when people need to look inside.
- **SQLite is the strongest rival.** It is smaller and faster on nearly everything small. Its weak spot is the shortest path across a big map, where a
  recursive query must carry every route. Even with the search loop written in JavaScript around a prepared statement it takes about 9 ms, against 0.25 ms in Relate.
- **LadybugDB** (the active fork of Kùzu) speaks Cypher too. It is built for analytics over large tables. Opening many small stores is the opposite of that: 100 of them
  took over a second and about 900 MB.
- **Relate's writes cost about 0.3 ms**, whatever their size, so batch them with `UNWIND`. Opening a store and giving it 50 facts takes about 3 ms.
- **Copying is Relate's weak spot for games.** The WebAssembly build has no clone, so a copy is a full read and a full write: 63 ms for 1,600 rooms, against
  0.13 ms for SQLite's file image. The small worlds in these games take about 4 ms.

### Two rows that need explaining

"Still connected through your own land" takes Relate about 100 ms, and 0.4 ms when *remodelled*. The data and answer are the same. The slow form tests
a property of each node inside the repeated pattern. The fast form keeps a relationship type for exactly those steps:

```cypher
// about 100 ms on 1,600 rooms
MATCH ANY SHORTEST (:Room {id: $a}) ((x)-[:DOOR]-(y WHERE y.owner = 'red'))* (r:Room) RETURN count(*)

// 0.4 ms, with a RED_WAY relationship kept between neighbouring red rooms
MATCH ANY SHORTEST (:Room {id: $a})-[:RED_WAY]-*(r:Room) RETURN count(*)
```

On maps of a few dozen regions both are well under a millisecond, and the games use whichever reads better. Past a few hundred nodes, put
what you walk along on the relationship type.

### In the browser, playing

Each game was played by script in Chromium at phone size, first at full speed and then with the processor slowed four times. A crossing is one read from
a database followed by a write to, or a parameter for, another.

![For each game, the typical statement and the slowest in twenty, on a desktop processor and on one slowed four times. All stay under one frame, 16.7 ms](docs/charts/in-play.svg)

<details>
<summary><b>Every game in numbers</b></summary>

<!-- browser -->
| Game | Most open at once | Nodes, relationships | Statements in a scripted session | Crossings | Median, 95th percentile | On a CPU 4× slower | Slowest at 4× | Game opens in (1×, 4×) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Small Talk | 11 | 55, 65 | 986 | 63 | 0.08, 0.69 ms | 0.46, 4.0 ms | 32 ms | 72, 290 ms |
| The Hollow | 5 | 593, 648 | 730 | 6 | 0.40, 1.6 ms | 2.0, 8.0 ms | 72 ms | 79, 263 ms |
| Fogline | 4 | 84, 184 | 1,135 | 87 | 0.29, 1.2 ms | 1.6, 6.4 ms | 29 ms | 52, 238 ms |
| Both Ways | 4 | 94, 113 | 2,856 | 8 | 0.12, 0.87 ms | 0.77, 4.3 ms | 17 ms | 48, 203 ms |
| Night Line | 4 | 176, 280 | 2,036 | 282 | 0.18, 0.99 ms | 0.88, 5.0 ms | 27 ms | 112, 423 ms |
| Layer Job | 4 | 68, 72 | 2,623 | 524 | 0.14, 0.91 ms | 0.78, 4.4 ms | 58 ms | 71, 236 ms |
| Paper Trail | 5 | 159, 126 | 437 | 10 | 0.21, 1.7 ms | 0.83, 5.5 ms | 15 ms | 66, 196 ms |
| Dragon Studbook | 5 | 158, 234 | 452 | 9 | 0.65, 3.7 ms | 2.3, 13 ms | 28 ms | 156, 294 ms |
| Grimoire | 5 | 330, 469 | 2,350 | 1,831 | 0.11, 0.79 ms | 0.68, 3.9 ms | 25 ms | 12, 55 ms |
| Archipelago | 8 | 55, 94 | 3,456 | 201 | 0.40, 1.9 ms | 1.7, 8.3 ms | 32 ms | 93, 405 ms |
| Rulebound | 4 | 97, 123 | 3,660 | 98 | 0.14, 1.2 ms | 0.79, 5.0 ms | 42 ms | 78, 426 ms |
| Star Ledger | 3 | 95, 247 | 4,146 | 152 | 0.30, 1.1 ms | 1.2, 4.6 ms | 53 ms | 143, 461 ms |
<!-- /browser -->

</details>

- The engine starts in 0.1 to 0.8 s once it has arrived. On a real connection the 5.8 MB download decides how long the first visit takes. Later visits can come from the browser's cache.
- **Warm the engine up.** The first use of each kind of statement took 40 to 160 ms while the browser compiled that part of the engine. Running ten throwaway
  statements behind the menu ([`warmUp`](site/lib/relate.js)) cut opening a game's databases from about 265 ms to 40 ms, and from about 980 ms to 200 ms on the slowed processor.
- The Hollow, the only real-time game, held its display's 16.7 ms per frame at full speed. At 4× one statement in twenty takes half a frame or more, so on a slow phone a wraith's decision can drop one.
- These numbers are from one Linux machine and emulated phones. No physical phone was tested, and neither was Safari or Firefox.

Method, raw numbers and how to repeat them: [`bench/`](bench/README.md).

## Compared with other systems

| | Several stores at once | Paths of unknown length | Query across stores | Undo a trial change | Extra download, gzipped | Choose it for |
|---|---|---|---|---|---:|---|
| **Relate** (WebAssembly) | Cheap: 3 ms and about 70 KB each | Built in, fast on large maps | No | Transactions | 5.8 MB | Games about knowledge, consequence and connection, with worlds people will want to inspect |
| **SQLite** (WebAssembly) | Cheapest database here | Recursive queries. Fine up to a point | Yes, with `ATTACH` | Savepoints, or copy the file | 0.4 MB | Saves, inventories, content packs, anything mostly tabular |
| **LadybugDB** (WebAssembly) | About 9 MB each | Built in | Not tested | Transactions | 4.7 MB | Analysing large graphs, such as telemetry |
| **graphology** (JavaScript) | Free | A library of algorithms, no query language | You write it | You write it | 0.01 MB | Layout, metrics and algorithms over one graph |
| **Plain JavaScript** | Free | You write each search | You write it | Copy the state | nothing | Small fixed rules, and anything per frame |
| **ECS with relationships** (flecs, jecs) | Usually one world | Follows relationships, some transitively | Not applicable | Snapshots | varies | Thousands of moving things. "Attached to", "docked at", "targets" |
| **SpacetimeDB** | One database per module | Relational joins | No | Reducers are transactions | needs a server | Shared worlds with many players |
| **Neo4j server** | Yes, in Enterprise | Built in | Composite databases | Transactions | needs a server | Designers' tools, balancing, live-game analytics |

These go well together. An ECS for bodies and Relate for minds is a sensible split. So is SQLite for the save and Relate for the story, or Neo4j
at the studio and an `.rl` export in the player's browser.

**Against what shipped games do.** Most of the best relationship systems in games are bespoke. *Dwarf Fortress* tracks who witnessed what and how
rumours travel. *Crusader Kings III* attaches secrets and hooks to the characters who know them. *Middle-earth: Shadow of Mordor*'s Nemesis system remembers grudges.
All were written for one game by strong teams over years. An embedded graph will not match them for scale. It makes that *kind* of idea affordable in an afternoon: Small Talk's whole
belief system is about 200 lines.

## When not to use one

![Ask in order. Changes every frame: plain numbers or an ECS. Shared between devices: a database on a server. A table: SQLite or JSON. Someone can be wrong about it, or rules follow the connections: Relate. None of these: plain JavaScript](docs/diagrams/which-one-to-use.nifdi.svg)

- **Anything per frame.** Positions, physics, particles, animation.
- **Dense grids.** A tile map with no interesting connections is an array.
- **Tables.** Inventories, scores, settings. SQLite or a JSON file.
- **Huge crowds.** One graph per mind suits 15 villagers or 150. It does not suit 100,000.
- **A game people will try once.** 5.8 MB before the title screen loses some of them.
- **Secrets worth cheating for.** Everything here is in the player's browser. Sealing a database in the Lens is manners, not security.
- **Shared worlds.** In the browser, Relate is private to one tab. Multiplayer needs a server, or players who exchange files.

## Design rules that held up

1. Draw the line between databases where *knowledge* changes hands, not where the nouns are.
2. Move facts between graphs by copying them with their source and date. Never store "see the other database".
3. Use ids that mean the same thing everywhere, and share nothing else.
4. Make the crossing the mechanic. If the player cannot tell that two databases exist, one was enough.
5. Put what you walk along on the relationship type.
6. Read many rows with one statement and write many with one `UNWIND`.
7. Decide in the graph, animate outside it.
8. For previews, run the real rules inside a transaction and roll back.
9. Free a database the moment it has no reader. Forecasts live for a few milliseconds.
10. Write the rules twice when it is cheap. Layer Job, Archipelago and Both Ways each have a plain JavaScript twin that generates levels and checks the queries.

## 40 more ideas

Grouped by pattern, with the databases each would open. The first two were designed for this cabinet and are the next to build.

<details>
<summary><b>One graph per mind</b>: Honeypot, Table Plan, Courtroom and 6 more</summary>

1. **Honeypot.** You build the fake network, and an intruder maps it into a graph of their own. *Real network, decoy layer, intruder's map.*
2. **Table Plan.** Seat a wedding where every guest has their own version of the feud. *Families, one per guest, seating.*
3. **Courtroom.** Each witness has a graph of what they saw. Cross-examination looks for a path that contradicts another. *One per witness, evidence, the record.*
4. **Séance.** Ghosts remember the house as it was when they died. *House now, one per ghost.*
5. **Bluffing cards.** Computer players keep a graph of who could hold what, and what others think *they* hold. *Table, one per player.*
6. **Classroom.** Teach pupils who each hold different misconceptions about what depends on what. *Curriculum, one per pupil.*
7. **Pack leader.** Wolves share scent maps when they touch noses. *Terrain, one per wolf.*
8. **Double agent.** Feed two agencies stories that must each be consistent, and that must never meet. *Truth, agency A, agency B.*
9. **Telephone.** Pass a drawing described as a graph along a line of players and compare the ends. *One per player.*

</details>

<details>
<summary><b>Worlds you can copy</b>: Closed loop, What the general saw, Garden of forks and 2 more</summary>

10. **Closed loop.** Each day is a copy of the first. You may carry one node out of it. *Template, today, you.*
11. **What the general saw.** Replay a lost battle, changing one order, and compare the graphs. *History, one per attempt.*
12. **Garden of forks.** Interactive fiction where branches stay alive and can borrow props from each other. *Story, one per branch, inventory.*
13. **Undo wizard.** Spells roll the room back, but only the part connected to you. *Room, one per checkpoint.*
14. **Civic planner.** Fork the city, try the bypass, let voters compare. *City, one per proposal, voters.*

</details>

<details>
<summary><b>One place, several layers</b>: Ship in trouble, Metro planner, Haunted switchboard and 3 more</summary>

15. **Ship in trouble.** Air, power, water and crew on one deck plan. Fire moves between layers. *One per system.*
16. **Metro planner.** Tracks, timetables, passengers, politics. *One per department.*
17. **Haunted switchboard.** Rewire a telephone exchange where some lines run to last week. *Wiring, subscribers, the other side.*
18. **Bodywork.** Diagnose a patient through nerves, blood and hormones. *One per system, your notes.*
19. **Stagecraft.** Lighting, sound, props and actors' cues, and one missed cue. *One per crew.*
20. **Root and branch.** Trees trade above ground by pollen and below by fungus. *Canopy, soil, seasons.*

</details>

<details>
<summary><b>Books that never met</b>: Antiques dealer, Alchemist's correspondence, Border crossing and 4 more</summary>

21. **Antiques dealer.** Trace a painting through auction books that disagree. *One per auction house, your ledger.*
22. **Alchemist's correspondence.** Letters in different notations describe the same reaction. *One per author, your lab book.*
23. **Border crossing.** Papers issued by countries that do not recognise each other. *One registry per country, today's rules.*
24. **Fan wiki.** Merge three players' notes about a game none of them finished. *One per player, consensus.*
25. **Seed bank.** Rebuild a lost crop from the catalogues of rival collectors. *One per collector, field.*
26. **Mod mixer.** Players publish packs as single files, and every combination works. *One per pack, save.*
27. **Ship's log.** Reconstruct a voyage from the captain's, cook's and stowaway's diaries. *One per diary, chart.*

</details>

<details>
<summary><b>Rules as data</b>: Law maker, Rule-changing chess, Language garden and 2 more</summary>

28. **Law maker.** Each law is a pattern and a consequence. Citizens look for loopholes. *Statutes, society, precedent.*
29. **Rule-changing chess.** Win a piece, change a rule. *Rules, board.*
30. **Language garden.** Grammar rules mutate as tribes meet. *One grammar per tribe, map.*
31. **Automaton workshop.** Build creatures whose behaviour graphs can be cut and joined. *One per creature, arena.*
32. **Spell grammar.** Spells are graph rewrites that players compose and trade. *Spellbook, world, one per wizard.*

</details>

<details>
<summary><b>Regions that sleep</b>: Postal service, Generation ship, Pocket kingdoms and 1 more</summary>

33. **Postal service.** Towns catch up on what happened when the post arrives. *Roads, one per town, mailbag.*
34. **Generation ship.** Decks sealed for a century develop their own customs. *One per deck, ship.*
35. **Pocket kingdoms.** Each player's realm is a file. Visit a friend's by opening theirs. *Yours, theirs, treaty.*
36. **Night market.** Stalls exist only while someone walks past. *Street, one per open stall, purse.*

</details>

<details>
<summary><b>Beyond play</b>: Quest debugger, Economy lint, Memory for AI characters and 1 more</summary>

37. **Quest debugger.** Load quests, items and dialogue as graphs and ask for quests that cannot be finished.
38. **Economy lint.** Find crafting loops that mint money before players do.
39. **Memory for AI characters.** One graph per character, with sources and dates, as the store behind a language model. The model talks. The graph decides what the character knows.
40. **Playtest replay.** Keep each session as a graph of decisions and look for the paths nobody took.

</details>

## Prior art

- **Belief per character.** *Talk of the Town* (Ryan and others, 2015) gives each character beliefs with evidence and strength, which can be misremembered or lied about.
  *Gossamer* (2023) describes simulating gossip as a problem that is still open. Small Talk follows both, with one database for each belief store.
- **Possible locations.** *Scotland Yard* programs keep the set of stations where the fugitive could be (Nijssen and Winands, 2012). Night Line gives every detective their own set.
- **Graph grammars.** *Unexplored* builds its dungeons from about 5,000 graph and tile rewriting rules, an approach developed by Joris Dormans. Rulebound hands some of the rules to the player.
- **Facts and queries for dialogue.** Valve's system for *Left 4 Dead 2* and other Valve games picks lines by matching a set of facts against rules (Ruskin, GDC 2012).
- **Graph databases at studios.** *Here Be Monsters* used Neo4j to understand how changing one item moves the price of everything made from it.
- **Games on databases.** *Civilization VI* assembles its rules, setup and text as separate SQLite databases that mods patch with SQL. *BitCraft Online* runs on SpacetimeDB, a database that is also the game server.
- **Relationships in engines.** flecs, jecs and others added entity relationships to ECS. flecs can follow transitive ones in queries.
- **AI characters with graph memory.** Recent prototypes combine a knowledge graph with vector search. No shipped game turned up that keeps one graph database per character.
- **Relate and games.** Relate's repository contains a small text dungeon, `relate-dungeon`, and `@relate/contrib-phaser` helps a Phaser game keep its world in Relate with a statement queue and a cache for the
  frame loop. Both use one graph. This project found no earlier game built on several.

## What would make Relate better for games

In the order this project would ask for them.

1. **`clone()` on an open database.** Timelines, forecasts and AI look-ahead all want it. Today it is a dump and a load.
2. **Fast walks with a node condition.** The breadth-first path that serves relationship types could serve `(y WHERE y.owner = $f)` too.
3. **A smaller build.** Without full-text, vector search and import, for games that need none of them.
4. **Read-only queries over two databases.** Even one `MATCH` in each, joined on a value, would remove most of the glue code here.
5. **Snapshot to bytes in the browser**, so that a world can be saved or sent to a friend as an `.rl` file. Today bundles are made with the Python package, and must be written with `RELATE_SNAPSHOT_FORMAT=json` to open in WebAssembly.
6. **A warm-up call** that compiles the common paths at a time of the game's choosing.

## How it is built

![view.js asks logic.js, which goes through relate.js to one Relate engine holding every open database. The Graph Lens reads through relate.js too](docs/diagrams/how-it-is-built.nifdi.svg)

```sh
npm install
npm start          # http://localhost:5173
```

No framework and no bundler. The site is plain ES modules in [`site/`](site), and each game is a folder with three parts:

- `logic.js` has the rules and every Cypher statement, and never touches the page. The tests and benchmarks run it in Node.
- `view.js` draws and listens. It asks `logic.js` and keeps no game state.
- `style.css` gives it its own look.

[`site/lib/relate.js`](site/lib/relate.js) is the only file that talks to the engine. It has a `GraphDb` (one database, every statement timed), a `World` (all the databases one game has open) and the
few ways data can cross between them. The engine loads once and moving between games does not reload it.

| Command | What it does |
|---|---|
| `npm start` | Serves the site on port 5173 |
| `npm test` | Rules, winnability, and agreement between the databases and their plain JavaScript twins |
| `npm run playtest` | Plays all twelve games in Chromium at phone and desktop size. Fails on any error or sideways scroll. Add `-- --url <address>` to test a published copy |
| `npm run bench` | The five-engine comparison. Needs `cd bench && npm install` once |
| `npm run measure` | Browser timings. Add `-- --slow 4` for a slower processor |
| `npm run docs` | Writes the measured numbers into these pages and draws the charts |
| `npm run pictures` | Makes the banner, the posters and the moving picture. Needs ffmpeg |
| `npm run build` | Static site in `dist/` |

`playtest`, `measure` and `pictures` need [Playwright](https://playwright.dev) installed.


**Diagrams.** The files in [`docs/diagrams/`](docs/diagrams) were made with [nifdi](https://nifdi.app). Each `.nifdi.svg` is a picture that also carries its own editable source, so
open it in nifdi to change it, or let an AI agent edit it through the [`@nifdi/mcp`](https://www.npmjs.com/package/@nifdi/mcp) server. The bar and dot charts are not diagrams but data:
`npm run docs` draws them from the benchmark files.

**Publishing.** Every push to `main` is tested, built and put on GitHub Pages by [`pages.yml`](.github/workflows/pages.yml). It needs one setting, once: *Settings → Pages → Source: GitHub Actions*.
Any other static host will do as well, because `npm run build` writes the whole site to `dist/` with relative paths.

**Checks behind the claims.** Every game is tested for winnability with scripted players. Where a plain JavaScript twin exists, the tests compare the two after each move. All timing comes from one
Linux machine with an Intel Xeon processor and Chromium. Times on your hardware will differ, and the ratios are more trustworthy than the numbers.

## Licence

This repository is under the [Apache License 2.0](LICENSE). What it includes from others keeps its own licence:

- **Relate** is Apache-2.0. It lists the software inside it in its own [third-party notices](https://github.com/relatedb/relate/blob/main/THIRDPARTY-NOTICES.md).
- **The typefaces** come from [Fontsource](https://fontsource.org) and are under the SIL Open Font License, apart from Special Elite, which is Apache-2.0. Their licence texts are copied next to them in `dist/vendor/fonts`.
- **The icons in the diagrams** are from [Iconoir](https://iconoir.com), under the MIT licence.

## Sources

**Relate**
- [Meet Relate by Neo4j: an embedded database for AI agents](https://neo4j.com/blog/news/meet-relate-by-neo4j-an-embedded-database-for-ai-agents)
- [Relate on GitHub](https://github.com/relatedb/relate), in particular `docs/limitations.md`
- [Three ways to run Relate](https://graphacademy.neo4j.com/blog/three-ways-to-run-relate)
- [@relate/relate-wasm](https://www.npmjs.com/package/@relate/relate-wasm) and [@relate/contrib-phaser](https://www.npmjs.com/package/@relate/contrib-phaser) on npm

**Characters, gossip and belief**
- [Ryan and others, characters who observe, tell, misremember and lie (*Talk of the Town*)](https://cdn.aaai.org/ojs/12825/12825-52-16341-1-2-20201228.pdf)
- [*Gossamer*: simulating gossip (2023)](https://mkremins.github.io/publications/Gossamer_CoG2023.pdf)
- [*Prom Week* and social physics](https://promweek.soe.ucsc.edu)
- [Rumours in *Dwarf Fortress*](https://dwarffortresswiki.org/index.php/Rumor)
- [Schemes, secrets and hooks in *Crusader Kings III*, developer diary 5](https://forum.paradoxplaza.com/forum/threads/ck3-dev-diary-5-schemes-secrets-and-hooks.1289167)
- [The Nemesis system in *Shadow of Mordor*, GameSpot](https://www.gamespot.com/articles/shadow-of-mordor-s-nemesis-system-was-inspired-by-/1100-6423740/)
- [Agentic memory in a multi-user dungeon, Neo4j](https://neo4j.com/blog/developer/agentic-memory-multi-user-dungeon/)
- [Editable knowledge graphs as NPC memory, *AI* 6(5), 2025](https://www.mdpi.com/2673-2688/6/5/93)

**Hidden movement, grammars and dialogue**
- [Nijssen and Winands, Monte Carlo tree search for *Scotland Yard*](https://dke.maastrichtuniversity.nl/pim.nijssen/pub/tciaig.pdf)
- [Dungeon generation in *Unexplored*](https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/) and [graph rewriting](https://www.boristhebrave.com/2021/04/02/graph-rewriting/), Boris the Brave
- [Elan Ruskin, dynamic dialogue through fuzzy pattern matching, GDC 2012](https://www.gdcvault.com/play/1015528)

**Databases and engines**
- [Modelling a game economy with Neo4j (*Here Be Monsters*)](https://theburningmonk.com/2015/04/modelling-game-economy-with-neo4j/)
- [Modding *Civilization VI* through its databases](https://civilization.fandom.com/wiki/Modding_(Civ6)/How_to_Alter_Base_Game_Content)
- [SpacetimeDB FAQ](https://spacetimedb.com/docs/intro/faq) and [*BitCraft* on SpacetimeDB](https://bitcraftonline.com/news/spacetimedb-and-bitcraft)
- [LadybugDB in the Database of Databases](https://dbdb.io/db/ladybugdb) and [the end of Kùzu, *The Register*](https://www.theregister.com/2025/10/14/kuzudb_abandoned/)
- [flecs](https://www.flecs.dev/flecs/md_docs_2Relationships.html) and [jecs](https://ukendio.github.io/jecs/learn/concepts/relationships.html) on entity relationships
