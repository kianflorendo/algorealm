# AlgoRealm

An educational arcade for learning data structures and algorithms through interactive games. Astro serves pages, React powers interactive game interfaces, and Three.js renders focused 3D play areas.

The arcade hub is at `/`, and `/games` links to all five playable experiences: Queue, Stack, Binary Tree, Binary Search Tree, and Tower of Hanoi. Each game has an interactive learning level, rule feedback, and a live state view; the 3D scenes require WebGL-capable browser support.

Run `npm test` for the rule and level objective suites, `npm run check` for Astro and TypeScript diagnostics, and `npm run build` before sharing changes.

## Quick start

Requirements: Node.js `>=22.23.4` and npm `>=9.6.5` (the current Astro package's declared requirements). The setup was run with Node.js `v24.8.0`.

```sh
npm install
npm run dev
```

Open the local URL printed by Astro. `npm run build` creates a production build; `npm run preview` serves it locally.

## Team repository

The configured GitHub repository is [kianflorendo/algorealm](https://github.com/kianflorendo/algorealm), currently private, with `main` as its default branch. See [`docs/TEAM.md`](docs/TEAM.md) for the four-person workstreams, issue assignments, and pending branch-flow decision. Do not push directly to `main`.

## Documentation

- [`docs/index.md`](docs/index.md): documentation map.
- [`docs/PRD.md`](docs/PRD.md): product requirements.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): system boundaries and data flow.
- [`docs/TEAM.md`](docs/TEAM.md): four developer workstreams.
- [`docs/plans/implementation-plan.md`](docs/plans/implementation-plan.md): execution order and acceptance criteria.
