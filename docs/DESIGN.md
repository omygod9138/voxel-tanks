# voxel-tanks — Game Design (v0.1)

> Working title. An **original** top-down tank battler in voxel 3D. Genre-inspired (base defense, destructible terrain, enemy waves), but with our own name, art, levels, rules and sound. No assets, names, or level layouts from any existing game.

## 1. Pillars

1. **Readable chaos** – fixed angled camera, every tile readable at a glance.
2. **Destruction matters** – walls chip away voxel-by-voxel; terrain changes the fight.
3. **Short sessions** – a stage takes 2–4 minutes.
4. **Co-op ready** – everything designed for 2 players from day 1 (online in step 4).

## 2. Core loop

```mermaid
flowchart LR
  A[Stage start] --> B[Enemy waves spawn]
  B --> C[Fight / dig through walls]
  C --> D{Power-up?}
  D -->|pick| C
  C --> E{All waves cleared?}
  E -->|yes| F["Stage clear, score, next stage"]
  C --> G{Core destroyed or no lives?}
  G -->|yes| H[Game over]
```

## 3. World

- **Map**: 16 × 12 tiles. Each tile = 1 world unit. Each **wall tile = 2 × 2 sub-blocks**, destroyed separately.
- **Camera**: fixed perspective, ~55° tilt, whole map visible. No scrolling.
- **The Core**: player base (2 × 2 tiles) at bottom center. Destroyed → game over.

| Tile | Tanks pass | Bullets pass | Destructible |
|---|---|---|---|
| Brick | ✗ | ✗ | ✓ (per sub-block) |
| Steel | ✗ | ✗ | only with Tier-3 shot |
| Water | ✗ | ✓ | ✗ |
| Foliage | ✓ (hides tank) | ✓ | ✓ by Tier-3 shot |
| Mud | ✓ (50% speed) | ✓ | ✗ |

Example stage (`#` brick, `S` steel, `~` water, `"` foliage, `C` core, `P` player spawn, `E` enemy spawn):

```
E......E.......E
..##..SS..##....
..##......##.~~.
......""".......
.SS..####..SS...
.....#..#.......
~~...#..#...""".
.....####.......
..##......##....
..##..##..##....
......#CC#..P...
......#CC#......
```

## 4. Units

**Player tank**: speed 3 tiles/s, 1 bullet on screen (2 at Tier 2+), 3 lives.

| Enemy | HP | Speed | Behaviour |
|---|---|---|---|
| Scout | 1 | fast | Rushes the Core |
| Grunt | 1 | normal | Wanders, shoots often |
| Bruiser | 3 | slow | Targets nearest player |
| Sapper | 2 | normal | Shoots walls toward the Core |

Waves: 4 waves × 4–6 enemies per stage; max 4 enemies alive at once.

### Player classes

Picked before each stage (with the map). **All-Rounder is the default.** Weapon tiers (Shell+) stack on top. Stats live in `src/sim/classes.ts`.

| Class | Speed | Hits | Range (tiles) | Terrain / special rule |
|---|---|---|---|---|
| All-Rounder | 3 | 1 | 8 | Standard |
| Scout | 4.5 | 1 | 6 | Ignores mud; enemy shells miss it in foliage |
| Juggernaut | 2 | 4 | 7 | Crushes brick and foliage it drives into |
| Sniper | 3 | 1 | 16 | Fastest shells win head-on duels; 0.2 s pause when turning |
| Siege | 2.5 | 2 | 6 | Wide shells clear 2 tiles × 1 tile of brick; break steel from Shell+ 1 |
| Amphibious | 3 | 1 | 8 | Drives over water |
| Artillery | 2.5 | 1 | lob 4 | Shells arc over all walls and burst 4 tiles ahead (3×3 splash); no point-blank hits |
| Engineer | 3 | 2 | 7 | Rebuilds Core walls when within 5 tiles; K / Shift drops a brick barrier (3 s cooldown) |

Enemy shells keep unlimited range.

### Maps (one showcase per class)

Crossroads (All-Rounder) · Long Grass (Scout: mud + flank spawns) · The Gate (Juggernaut: 1-tile steel chokepoints) · Long Range (Sniper: long lanes) · Brick Maze (Siege) · Delta (Amphibious: rivers with edge-only bridges) · Bunkers (Artillery: steel cover) · Last Stand (Engineer: 24 enemies on the Core). Defined in `src/stages/index.ts`.

## 5. Power-ups (drop from flashing enemies)

| Power-up | Effect |
|---|---|
| Shell+ | Weapon tier +1, max 3 (see below) |
| Shield | 8 s invulnerable |
| Freeze | Enemies stop for 6 s |
| Fortify | Core walls become steel for 15 s |
| EMP | Destroy all enemies on screen |
| Repair | +1 life |

**Weapon tiers** (player tank model changes per tier; all lost on death):

| Tier | Effect | Look |
|---|---|---|
| 0 | base | single gun |
| 1 | shells 1.5× faster | muzzle brake, rear vents |
| 2 | + 2 shells in flight | twin guns |
| 3 | + shells break steel, shred foliage | heavy twin guns, armour skirts |

Every 4th enemy of a stage is a **carrier** (flashes red); hitting it drops a power-up on a random open tile. One power-up on the map at a time; it vanishes after 20 s (blinks in the last 3 s). Only Shell+ drops so far.

## 6. Controls

| Action | P1 keyboard | Gamepad |
|---|---|---|
| Move | WASD / arrows | Left stick / D-pad |
| Fire | Space / J | A |
| Pause | Esc / P | Start |

Movement is 4-directional and snaps to a half-tile grid for clean corridors.

## 7. Art & audio

- **Voxel art** made in MagicaVoxel (`.vox`), loaded with three.js `VOXLoader`.
- Scale: **16 voxels = 1 tile**. Tanks 14×14 voxels footprint.
- Palette: one shared 32-color palette (`src/art/palette.ts`), flat shading, soft shadows.
- Models are authored in code (`src/art/models`) → `npm run art` writes `public/models/*.vox` (open/edit in MagicaVoxel). Gallery: `/models.html`.
- Walls are 8×8×12 sub-blocks (4 per tile); tanks 16×16 models with a 14×14 body; Core 32×32; power-ups 12×3×12 standing badges.
- Destruction: wall sub-blocks burst into small voxel particles.
- Placeholder art until real models exist: coloured boxes.
- Audio: original SFX (jsfxr-style generated), simple chiptune-ish loop.

## 8. Technical architecture

```mermaid
flowchart TB
  subgraph sim["src/sim — pure TS, no three.js"]
    S[World state] --> T[tick 60 Hz, fixed step]
    I[Input commands] --> T
    T --> S
  end
  subgraph view["View"]
    R["src/render (three.js)"] -->|reads| S
    U["src/ui (Vue, step 3)"] -->|reads| S
  end
  subgraph net["src/net — step 4"]
    N[PeerJS / WebRTC] -->|remote inputs| I
  end
```

- **Sim is deterministic**: fixed 60 Hz tick, seeded RNG, all input as commands → same code runs locally, in tests, and on the co-op host.
- **Render** interpolates between ticks; never mutates sim state.
- **Co-op (step 4)**: host-authoritative over WebRTC. Host runs sim, guest sends inputs, host broadcasts snapshots. PeerJS cloud for signaling only.
- **Tests**: Vitest on `src/sim` (movement, collision, bullets, destruction, waves). Render is not unit tested.

## 9. Tooling & delivery

- Vite 8 + TypeScript 7 + three.js 0.187, Vitest 5.
- CI (GitHub Actions): typecheck → test → build on every PR and push.
- CD: push to `main` → build → deploy to GitHub Pages (`https://omygod9138.github.io/voxel-tanks/`).

## 10. Roadmap

1. ✅ Design doc + CI/CD
2. ✅ Playable prototype: one stage, player, Grunts, bricks, Core, win/lose (+ voxel art v1)
3. Content: all tiles, enemies, power-ups, stages, Vue HUD/menus, audio, voxel models
4. Online co-op via WebRTC

## 11. Your add-on ideas

_TBD — add ideas here; each gets a short spec before implementation._

## 12. Open questions

- Final game name?
- Stage count for v1 (proposal: 10)?
- Mobile touch controls in scope?
