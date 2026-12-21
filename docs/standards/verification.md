# Verification

Commands are sourced from the root `package.json`.

| Purpose | Command | Evidence source | Status or limitations |
| --- | --- | --- | --- |
| Unit / rule tests | `npm test` | `package.json` | Queue, Stack, BST and level objectives, Binary Tree, and Tower of Hanoi suites; 108 tests passed in the latest local run |
| Development server | `npm run dev` | `package.json` | All five game routes and `/games` returned HTTP 200 during the current smoke pass |
| Static/type checks | `npm run check` | `package.json` | 0 errors, warnings, or hints across 60 files in the latest local run |
| Production build | `npm run build` | `package.json`, Astro output | Generated `/`, `/games`, and all five game routes in the latest local run |
| Local production preview | `npm run preview` | PR #17 browser notes | Previously used for local Queue interaction checks; physical devices were not tested |

Node's built-in test runner (`node:test` and `node:assert/strict`) runs the rule test files listed by the root `package.json` `test` script. Keep rule tests fast, pure, and decoupled from React, the DOM, WebGL, and wall-clock timing. Add each new game's rule suite to the script and cover legal moves, illegal moves, capacity limits, and edge cases.

## Browser and performance observations

An earlier local headless Chrome smoke pass at a 1440 × 1000 desktop viewport completed each game's learning level: Queue served all 8 arrivals in 16 moves under the former eight-arrival level; Stack retrieved the buried crate in 3 top-only pops; Binary Tree completed pre-order with all 7 nodes; BST completed all 6 objectives and rejected deletion that would invalidate the final two-child task; Tower of Hanoi moved 3 disks to peg C in 7 moves. No uncaught browser exceptions were observed. The five game routes also loaded with their expected game scenes after the motion changes. At a 390 px emulated viewport, `/games` and all five game routes had no document-level horizontal overflow. The Queue level now has ten arrivals and ten bays; its updated full interaction path has not yet been browser-tested. These checks establish local interaction paths, not physical device, screen-reader, keyboard/touch parity, or production deployment behavior.

PR #17 records Chrome DevTools observations from a local production preview:

| Test | Recorded result |
| --- | --- |
| Homepage JavaScript loading | No JavaScript requests on `/` with cache disabled |
| Queue scene loading | Queue loaded a separate `QueueSceneCanvas` chunk |
| Queue synchronization | Enqueue, Peek, Serve, and Reset updated the scene |
| Responsive layout | 375 ÃƒÆ’Ã¢â‚¬â€ 667, 430 ÃƒÆ’Ã¢â‚¬â€ 932, and 768 ÃƒÆ’Ã¢â‚¬â€ 1024 emulation checks passed |
| Repeated navigation | No visible console errors when moving between `/games/queue` and `/` |
| CPU throttling | Manual usability check at 4ÃƒÆ’Ã¢â‚¬â€ slowdown passed |
| Memory monitoring | No obvious sustained growth during the observed period; direct GPU memory profiling was not done |
| Local metrics | LCP 0.18 s, CLS 0, INP 40 ms; these were not controlled benchmarks |

These are local browser observations recorded by the PR author, not guarantees for real devices. Physical mobile and the team's agreed low-performance device set still need validation. Issue #5 tracks the remaining device and GPU profiling work.

## GitHub Actions and Vercel

`.github/workflows/ci-cd.yml` runs `npm test`, `npm run check`, and `npm run build` for pull requests and pushes to `main` or `develop`. A push to `main` also uploads `dist/` as a 14-day Actions artifact. GitHub Actions does not deploy the site. Vercel is separately connected: all four configured Vercel statuses for main commit `7db1b9b` reported `Deployment has completed`. The production environment, canonical URL, and external access were not independently verified.

The workflow uses Node.js 24. The repository's current integration branch is `main`; a `develop` branch was not present at the latest repository inspection.
