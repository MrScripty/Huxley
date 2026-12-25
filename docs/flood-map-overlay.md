# Local map-aligned flood screening

The existing local static D4 connectivity output is color-encoded in a 256×256 transparent RGBA image aligned to the exact Web Mercator tile edges (northwest, northeast, southeast, southwest) using inverse projection. Nearest-neighbor sampling retains classes instead of inventing intermediate classes. A pink marker is the center of the explicit water-source seed cell. Above-threshold pixels are transparent, connected cells blue, unresolved low cells yellow, missing samples gray. Transparency outside the analyzed tile says nothing about terrain outside coverage. The map overlay follows the current result, is removed on scenario/seed/selection change, and may be toggled off. No new DEM request is made.

This is a display of static connectivity within one selected tile, including water already present. It does not estimate flood depth, hazard, storm surge, water dynamics, flood probability, shoreline position, or safety. Rendering over terrain cannot correct DEM age, source accuracy or datum. Numerical tests confirm exact edge continuity for adjacent Palawan z12 tiles, seed pixel center, class ordering and unknown handling. Browser MapLibre integration and physical validation remain separate.

Mount via `mountHazardsPanel(sidebar, getPoint, getTime, createFloodMapOverlay(() => map))`, with the lazy map callback (safe before map construction).
