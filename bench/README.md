# Measurements

Two sets of numbers support the [research report](../README.md): the same questions put to five systems, and the twelve games played by script in a real browser.
Both can be repeated on your own machine.

## Five systems, fourteen questions

```sh
npm install
cd bench && npm install && cd ..
npm run bench        # about a minute
```

<!-- machine -->
Median milliseconds, with the 95th percentile in brackets. Node v22.24.0, Intel(R) Xeon(R) Processor, 2026-12-23.
<!-- /machine -->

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

### How it is done

- [`data.mjs`](data.mjs) builds one set of worlds from a fixed seed: a 40 × 40 map with 1,600 rooms and 3,120 doors, nine generations of animals, 400 people with friends and rivals, 60 nested
  groups with doors they can open, and 100 "minds" with 50 facts each, where every fact came from an earlier one.
- Each system is one file in [`stores/`](stores), written in its own idiom: Cypher for Relate and LadybugDB, prepared statements and recursive queries with covering indexes for SQLite, the published path
  helpers for graphology, and arrays and `Map`s for plain JavaScript.
- Each runs in a fresh Node process, one after another. Each question gets about 0.9 seconds after 40 warm-up runs, with inputs that change every time. The table gives the median and the 95th percentile.
- The answers to the first twelve repetitions are compared across all five. Any disagreement fails the run.
- Relate and SQLite are the WebAssembly builds a browser would load, not the faster native ones. LadybugDB is its WebAssembly build too.

### Fairness, and what to distrust

- *Remodelled* rows give a system a second chance on the questions where its obvious form is slow. For Relate, a condition on a node becomes a relationship type. For SQLite, the search loop moves into
  JavaScript around a prepared statement.
- LadybugDB is built for analytics on large, disk-based tables, and none of these questions is that. It loads through `COPY`, which is far faster there than single inserts.
- Memory is what the engine's own WebAssembly memory and the JavaScript heap grew by. The size of the whole process turned out to be useless: for Relate it moved between 16 and 135 MB from run to run while V8 compiled the engine.
- Download sizes are each package's WebAssembly file plus its JavaScript, as published and gzipped at level 9.
- One machine, one operating system, one JavaScript engine. Trust the ratios more than the numbers.

## Twelve games in a browser

```sh
npm run measure                  # full speed, about a minute
npm run measure -- --slow 4      # processor slowed four times, about four minutes
npm run docs                     # write the numbers into the READMEs
```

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

- [`scripts/measure.mjs`](../scripts/measure.mjs) opens the menu, waits for the engine to warm up, taps into a game and plays it with the scripts in [`scripts/play`](../scripts/play). Pages are
  cross-origin isolated so that the browser's clock is fine enough to time a statement.
- Every statement is timed where the game calls it, including turning parameters and results to and from JSON.
- *Crossings* count each time something read from one database is written to, or used to filter, another.
- *Slowed four times* is Chromium's own processor throttling. It is a stand-in for a mid-range phone, not a measurement of one.
- *Game opens in* runs from the tap on the poster to a playable board: loading the game's script and styles, creating its databases and drawing them.

### The first statement is the slow one

Before the warm-up was added, the slowest statement of every game was its first, at 68 to 122 ms and up to 690 ms on the slowed processor. The browser compiles the engine piece by piece as it is used. After ten
throwaway statements behind the menu, the slowest is a tenth of that.

| Creating a game's databases | Cold | After the warm-up |
|---|---:|---:|
| Full speed, four games | 259 to 290 ms | 37 to 61 ms |
| Slowed four times, four games | 889 to 1,172 ms | 118 to 364 ms |

## Files

| File | Holds |
|---|---|
| [`results.json`](results.json), [`results.md`](results.md) | The five-system run |
| [`games-1x.json`](games-1x.json), [`games-4x.json`](games-4x.json) | The browser runs |
