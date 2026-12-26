# Walking clearance CPU qualification

Baseline: `fede5c459ecc71bdfaf3ff8d8c11ad93157386f5`. The candidate indexes exact mapped footprints for **multi-ray walking spawn**; the ordinary one-ray walking path retains the original collision predicate and 100 ms feature cache. Source loading/content/replacement/errors invalidate cached geometry, and a spawn index is bound to its camera pose. Missing loaded data remains unknown. These are CPU geometry timings, not rendered frame rate, legal access or surveyed collisions.

## Inputs and reproduction

Same two anonymously retrieved, pinned public OpenFreeMap/OpenStreetMap ODbL 1.0 vector tile bytes used in the [Puerto Princesa height pilot](ppc-building-height-pilot.md):

- `https://tiles.openfreemap.org/planet/20261220_080001_pt/14/13595/7746.pbf` → `13595-7746.pbf`, SHA-256 `612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8`.
- `https://tiles.openfreemap.org/planet/20261220_080001_pt/14/13596/7746.pbf` → `13596-7746.pbf`, SHA-256 `6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd`.

`node --experimental-strip-types scripts/benchmark-walk-clearance.mjs /path/to/pinned-tiles` validates both digests before use. The 8,736 polygon records (including grouped and buffered tile features, not unique buildings) and 665 eligible mapped road lines are decoded with installed dependencies; no fixture binary is committed. The deterministic seed `1234678` generates 1,500 alternating 0.11 m and up-to-25 m rays within the height-pilot sample. All 1,500 decisions agreed for every run: 1,149 clear, 350 building, 1 water. Clear means no *loaded* mapped footprint crosses the ray, not physically safe.

CPU: shared Linux x64 Intel Xeon Platinum 8573C; Node v24.24.0. Two discarded warm-up batches and five recorded batches. Timings vary with shared host load. Original baseline was run from pinned source, and candidate repeated the frozen ray results. Full spawn compares the original source function and new function using identical obstacles, map road lines, point and preferred bearing; repeated results exactly agree.

| CPU workload (milliseconds) | Baseline five batches | Candidate five batches | Median |
|---|---|---|---|
| Direct 1,500 rays vs reused index | 463.02 / 452.80 / 423.45 / 438.69 / 458.31 | 7.97 / 10.51 / 6.12 / 5.81 / 8.20 | 452.80 → 7.97 (index build excluded) |
| Candidate index construction | — | 15.67 / 10.28 / 10.62 / 14.78 / 17.58 | 14.78 |
| Complete road-backed spawn incl. index | 126.54 / 123.16 / 128.08 / 113.09 / 135.58 | 40.70 / 17.82 / 32.97 / 28.69 / 32.17 | 126.54 → 32.17 (~3.93×) |

The selected spawn was unchanged across all runs: longitude 118.73833343242805, latitude 9.739050090113196, bearing −170.7889734594025°, distance 18.19573241014526 m from requested probe. This is a map-based virtual pose, not evidence of a physical accessible route.

The continuous-path **direct** scan was separately timed on 750 short rays per batch, in alternating old/new order (2 warmups, 10 paired measurements, exact outcomes matched). Baseline ms: 198.34 / 248.56 / 249.34 / 199.00 / 191.52 / 202.03 / 210.96 / 207.37 / 226.99 / 196.71; candidate ms: 125.22 / 130.48 / 130.09 / 134.58 / 135.65 / 127.61 / 135.40 / 133.86 / 137.66 / 136.45. Median 204.70 → 134.22 ms. This measures only the one-ray CPU scanner, not extraction/rendering latency. A simulated 60-step moving schedule verifies the old 100 ms extraction cadence (18 layer queries), with no per-frame index construction; actual source invalidation can only refresh sooner.

Unit tests compare 2,500 independent seeded mixed-polygon rays, boundaries, holes, initial overlap exit, grouped and overflow polygons, and simultaneous collision order against the unchanged exact scanner. The full controlled browser qualification is a separate acceptance gate; no native/mobile FPS claim.
