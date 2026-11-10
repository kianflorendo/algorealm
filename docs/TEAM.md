# Four developer workstreams

The team has four developers. Names and GitHub usernames are not established in the repository evidence yet; assign people to these ownership areas during kickoff. One person should coordinate integrations and shared UI.

| Workstream | Primary ownership | Main paths | Handoff |
|---|---|---|---|
| Developer 1: DSA rules and level design | Pure rule functions, state transitions, edge cases, puzzle definitions | `src/games/<game>/` | Publish typed contracts and example states before UI integration. |
| Developer 2: 3D scenes | Three.js scene components, object layout, resize/disposal, visual state rendering | `src/components/scenes/`, game-specific scene components | Consume game state as props; never implement DSA rules in the renderer. |
| Developer 3: Astro and React product UI | Hub, page shells, shared game UI, responsive design and accessibility | `src/pages/`, `src/layouts/`, `src/components/`, `src/styles/` | Coordinate shared files with integrator; provide scene-sized interface slots. |
| Developer 4: integration, progress, and verification | Integration, browser persistence after product decision, test/verification workflow, release checklist | `src/lib/`, `docs/`, verification configuration | Keep progress and release behavior documented; avoid changing game rules without the rules owner. |

## Initial GitHub issue ownership (2026-11-10)

The accounts below have been assigned one existing backlog issue each as an initial work queue. The account-to-workstream mapping is provisional because the team has not confirmed names and roles in the repository; use issue #1 to confirm or revise it together. These are assignments of existing issues, not duplicate issues.

| Provisional workstream | GitHub account | Assigned issue | Focus |
|---|---|---|---|
| Developer 1: DSA rules and level design | `@sequenda` | [#3](https://github.com/kianflorendo/algorealm/issues/3), [#6](https://github.com/kianflorendo/algorealm/issues/6) | Rule tests and Stack game |
| Developer 2: 3D scenes | `@deculein14` | [#5](https://github.com/kianflorendo/algorealm/issues/5), [#7](https://github.com/kianflorendo/algorealm/issues/7), [#9](https://github.com/kianflorendo/algorealm/issues/9) | Scene performance, Binary Tree, and Tower of Hanoi |
| Developer 3: Astro and React product UI | `@seuhca` | [#4](https://github.com/kianflorendo/algorealm/issues/4), [#8](https://github.com/kianflorendo/algorealm/issues/8), [#11](https://github.com/kianflorendo/algorealm/issues/11) | Queue learning UI, BST, and release validation |
| Developer 4: integration and verification | `@kianflorendo` | [#1](https://github.com/kianflorendo/algorealm/issues/1), [#2](https://github.com/kianflorendo/algorealm/issues/2), [#10](https://github.com/kianflorendo/algorealm/issues/10) | Team/repo workflow, hosting decision, and progress integration |

Keep cross-workstream contributions coordinated with the listed primary issue owner. Issue #1 remains open until the team confirms the mapping and branch/review policy.

## Integration rules

- The current Queue prototype lives in `src/games/queue/queue.ts`, `src/components/QueueGame.tsx`, and `src/components/QueueScene.tsx`. The scene component is currently in the shared components folder; move it into `src/components/scenes/` when the team starts separating reusable render infrastructure.
- Agree on shared interfaces before splitting into concurrent game implementation. Avoid simultaneous edits to global styles, `SiteLayout.astro`, app routes, or shared game types.
- Integrate small vertical slices frequently. Each game owner provides state transitions, edge cases, and a playable level; scene and UI owners bind to that contract.
- The integrator resolves conflicts and runs the documented checks. No one merges a game based only on a successful static build if the interaction has not been observed in a browser.
- Use a task-specific branch and reviewed pull request for integration. Do not push directly to the release branch.
- The repository currently has `main` as its configured default branch. A development branch such as `develop` is not present in the inspected remote metadata; the team must confirm the PR target before opening work branches.
- Keep each PR within the assigned workstream; identify dependencies and shared-file changes in the PR description.
- At least one teammate should review changes to shared contracts, the app shell, global styles, or another developer's workstream.
- TODO: Replace developer numbers with names and GitHub usernames; identify the integrator and confirm the PR base branch.

## Repository snapshot (2026-11-10)

- Remote: private GitHub repository [`kianflorendo/algorealm`](https://github.com/kianflorendo/algorealm), configured as local `origin`.
- Default branch: `main`; local checkout branch: `master`. No remote branch refs were returned during inspection.
- The collaborator list returned `@kianflorendo` (owner), `@sequenda`, `@deculein14`, and `@seuhca` (write access), matching four available accounts. Public profiles did not establish teammate names or role mapping; confirm the provisional mapping above with the team.
- No open pull requests were returned. Eleven open issues (#1-#11) were present, and all were assigned across the four available accounts as listed above. Existing issues were assigned to avoid duplicate backlog items. This is a dated snapshot, not a standing repo policy.
