"""Write each content pack as a single-file Relate bundle (.rl) that a browser can open read-only.

    pip install relate-db==1.7.0
    node scripts/packs/spec.mjs > packs.json
    python scripts/packs/build_rl.py packs.json site/games/grimoire/packs

The WASM build cannot read Parquet checkpoints, so the snapshot format is set to JSON before the engine loads.
"""
import json
import os
import sys

os.environ["RELATE_SNAPSHOT_FORMAT"] = "json"
import relate  # noqa: E402

LOAD = """UNWIND $nodes AS n CREATE (x:$(n.l)) SET x = n.p
WITH collect(x) AS xs UNWIND $rels AS r WITH xs[r.s] AS a, xs[r.t] AS b, r CREATE (a)-[:$(r.y)]->(b)"""

packs, out = json.load(open(sys.argv[1], encoding="utf-8")), sys.argv[2]
for name, graph in packs.items():
    path = os.path.join(out, f"{name}.rl")
    if os.path.exists(path):
        os.remove(path)
    db = relate.connect(path)
    db.execute(LOAD, graph)
    db.close()
    print(f"{path}: {os.path.getsize(path)} bytes, {len(graph['nodes'])} nodes, {len(graph['rels'])} relationships")
