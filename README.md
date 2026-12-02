# CRESTLINE GP

[![Bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/AbralDevv/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/AbralDevv/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original offline browser circuit-racing game built for the [make.fun Best Racing Game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

## Highlights

- **3 Memorable Closed-Loop Circuits & Biomes:**
  - **Caldera Headland** (Golden Dusk · Dry Coastal Tarmac · Sea cliffs, sailboats, lighthouse hairpin, stone viaduct)
  - **Redrock Switchback** (Canyon Sun · Dusty Grip · Stratified sandstone mesas, natural stone arches, double-apex switchbacks)
  - **Glasswater Docks** (Twilight Rain · Wet Grip · Illuminated steel port cranes, wet asphalt reflections, rain spray)
- **4 Distinct-Silhouette Machines:** **Kestrel GT-4** (fastback coupe), **Vespaio R-90** (sharkfin prototype), **Bullion V8** (boxy touring muscle), and **Spire Mk-II** (exposed open-wheel formula) — each with distinct silhouette rendering and handling specs.
- **Early-Brake Apex Depth:** Braking early at the `150m / 100m / 50m` boards shifts weight forward, tightens turn-in bite, and fires an **Apex Exit Boost** off the inside kerb. Entering too hot washes wide into barrier scrapes with metallic spark showers.
- **Close 8-Car Pack & Grid Start:** Staggered 2×4 grid beneath a 5-light overhead gantry with a rev-matching green launch zone, slipstream drafting, and competitive 7-car AI pack pacing.
- **Off-Road Diegetic HUD:** Top sky timing tower (`LAP`, `POSITION`, `RACE TIME`, `TO FINISH LINE`), bottom-left circuit silhouette minimap, and bottom-right analog tachometer/speedometer pod with `BRAKE/APEX`, `DRIFT`, `DRAFT`, and `SCRAPE` indicator lamps.

## Play Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080 in desktop Chrome (zero network requests)
```

- **Drive:** `W/A/S/D` or Arrow Keys (`Space` for handbrake drift; mouse click/drag steering supported)
- **Hotkeys:** `C` camera (`chase` / `wide`), `R` restart grid, `G` garage (tracks & cars), `P` pause, `M` mute procedural Web Audio engine

## Submission Export

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source Structure

- `game/tracks.js` — Closed-loop Catmull-Rom spline circuits, elevation/banking, braking & apex zone extraction, landmarks
- `game/cars.js` — Four distinct-silhouette vehicle classes, handling profiles, and rear/3-4 angle procedural painters
- `game/physics.js` — Longitudinal/lateral dynamics, early-brake weight transfer, drift slip angle, slipstream, scrape collisions
- `game/ai.js` — 7-car competitive AI field with corner anticipation, overtaking lanes, and pack-closeness pacing
- `game/renderer.js` — Pseudo-3D chase-cam road & biome renderer, checkered Start/Finish gantry, persistent skidmarks, particles
- `game/hud.js` — Off-road diegetic HUD (timing strip, circuit minimap, analog dash) and interactive Garage/Results panels
- `game/audio.js` — Procedural Web Audio RPM engine synth, tire drift hiss, scrape burst, countdown & finish tones
- `game/input.js` — Unified keyboard + mouse driver controls and hotkeys
- `game/main.js` — Race state machine, deterministic fixed-step loop, lap & standings tracker
