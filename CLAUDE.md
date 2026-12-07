# CLAUDE.md

## Workflow rules (from the repo owner)

- **Merge rule:** when CI (typecheck, tests, build) passes on a PR, squash-merge it directly without asking — unless the owner asked to review/view it before merge.
- Skip PR formalities (review requests, assignees). Just report: pushed + PR link (+ merged).
- Keep replies very concise; previews/screenshots welcome for visual changes.

## Project

- Original voxel 3D tank game (genre-inspired, no copied names/art/levels). Design: `docs/DESIGN.md`.
- Stack: Vite + TypeScript + three.js; Vitest. Deployed to GitHub Pages from `main`.
- `src/sim` — pure, deterministic 60 Hz sim (no three.js). All gameplay rules + tests live here.
- `src/render` — three.js view; reads sim state, never writes it.
- `src/art` — code-authored voxel models; `npm run art` regenerates `public/models/*.vox` (commit the output). Gallery: `models.html`.

## Commands

- `npm run typecheck` · `npm test` · `npm run build` · `npm run dev` · `npm run art`
