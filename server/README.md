# Chapel Hill Royale — game server groundwork

The match simulation (movement, collision, bots, loot, storm) runs on a server using the game's own modules from
`public/js`, without drawing anything.

- `shim.mjs` — stand-ins for browser APIs (canvas, document) so the game modules load in Node / a Worker.
- `bake.mjs` — builds the full world once (as the browser does) and saves just what the simulation needs —
  collision shapes and grid, spawn spots, chest spots, landmarks — to `world_sim.json` (~23 MB, ~2.8 MB gzipped).
  Re-run it whenever `map.json` or a building module changes: `node --max-old-space-size=3000 server/bake.mjs`
- `simtest.mjs` — loads only `world_sim.json` (no world build) and steps a 100-actor match, printing timing and memory.

Measured (Node 22): world bake 20 s / 1.6 GB (one-off, offline); server load 0.3 s; 99 bots + 1 player at 30 ticks/s
≈ 4 ms per tick average, 23 ms worst; ~175 MB heap.
