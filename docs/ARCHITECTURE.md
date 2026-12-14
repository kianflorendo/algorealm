# Architecture

## Current system

Astro serves the arcade hub (`/`), game selection page (`/games`), and five playable experiences: Queue, Stack, Binary Tree, Binary Search Tree, and Tower of Hanoi. The hub's Play action navigates to the selection page; each option opens its game route. React islands provide interactive game controls and inspectors. Three.js scenes render the play areas where implemented. Game rules and level objectives live in framework-independent TypeScript modules; React screens translate user intents into rule actions and pass resulting state to the scene.

The Power Grid Binary Tree card uses the blue muted-teal treatment with white text to distinguish it from the former violet styling while retaining the shared game-card structure.

The Binary Tree Power Grid experience keeps traversal rules in the framework-independent game state. Its isometric 3D teaching model presents a substation yard, crossarm feeder poles with three-phase conductors, pole transformers, and residential service drops. The root maps to the distribution substation, internal nodes to feeder junctions, and leaf nodes to transformer/load stations. Correct selections mark stations as inspected; only after the traversal is complete does a source-to-load pulse animate along the feeder and service conductors. This is a visual explanation, not an electrical load-flow or voltage simulation. Motion uses the shared demand-rendered timeline and respects reduced-motion preferences.

## Ownership and boundaries

The four workstreams are documented in `TEAM.md`. Shared contracts and app shell changes must be coordinated before parallel game work. Each game owns its state/rules module, React screen, and scene; shared shell components remain centrally coordinated.

## Request and data flows

Browser navigation -> Astro route -> hydrated React game island -> game rules/state reducer -> React inspector and Three.js scene. No backend is configured. Progress persistence is not yet implemented; learner progress is limited to each active game session.

## Dependencies

- Astro and `@astrojs/react` provide pages and interactive React islands.
- Three.js provides browser-rendered 3D scenes.
- npm manages dependencies and the lockfile.

## Decisions and constraints

- Keep game rules pure and independent from React and Three.js.
- Treat game state as the source of truth; renderers must not implement rules.
- Animate presentation changes from the current visual state with the shared `src/components/scenes/motion.ts` timeline. Keep actions immediate in game state, and honor `prefers-reduced-motion` without hiding state changes.
- Keep navigation, instructions, scores, and controls in semantic HTML; use canvas for scene visuals.
- Avoid adding a backend, account system, physics engine, or 3D asset pipeline until a requirement justifies it.
- Deployment provider and persistence approach beyond the Queue prototype are TODO.
