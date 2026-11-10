# Architecture

## Current system

Astro serves the arcade hub (`/`), game selection page (`/games`), and Queue experience (`/games/queue`). The hub's Play action navigates to the selection page; Queue is currently playable and the other four worlds are labeled as coming soon. React islands provide interactive game controls and inspectors. A Three.js scene renders the 3D play area. Queue rules live in a framework-independent TypeScript module; the React screen translates user intents into rule actions and passes resulting state to the scene.

The Power Grid Binary Tree card uses the blue muted-teal treatment with white text to distinguish it from the former violet styling while retaining the shared game-card structure.

## Ownership and boundaries

The four workstreams are documented in `TEAM.md`. Shared contracts and app shell changes must be coordinated before parallel game work. Each game owns its state/rules module, React screen, and scene; shared shell components remain centrally coordinated.

## Request and data flows

Browser navigation -> Astro route -> hydrated React game island -> game rules/state reducer -> React inspector and Three.js scene. No backend is configured. Progress persistence is not yet implemented.

## Dependencies

- Astro and `@astrojs/react` provide pages and interactive React islands.
- Three.js provides browser-rendered 3D scenes.
- npm manages dependencies and the lockfile.

## Decisions and constraints

- Keep game rules pure and independent from React and Three.js.
- Treat game state as the source of truth; renderers must not implement rules.
- Keep navigation, instructions, scores, and controls in semantic HTML; use canvas for scene visuals.
- Avoid adding a backend, account system, physics engine, or 3D asset pipeline until a requirement justifies it.
- Deployment provider and persistence approach beyond the Queue prototype are TODO.
