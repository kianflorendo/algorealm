# Verification

Commands are sourced from the root `package.json`.

| Purpose | Command | Evidence source | Status or limitations |
| --- | --- | --- | --- |
| Unit / rule tests | `npm test` | `package.json` | Queue, Stack, BST, Binary Tree, and Tower of Hanoi suites; 99 tests passed in the latest local run |
| Development server | `npm run dev` | `package.json` | Configured; previous local run returned HTTP 200 for the hub and Queue route |
| Static/type checks | `npm run check` | `package.json` | 0 errors, warnings, or hints across 57 files in the latest local run |
| Production build | `npm run build` | `package.json`, Astro output | Generated `/`, `/games`, `/games/binary-tree`, `/games/bst`, `/games/queue`, `/games/stack`, and `/games/tower-of-hanoi` in the latest local run |
| Local production preview | `npm run preview` | PR #17 browser notes | Previously used for local Queue interaction checks; physical devices were not tested |

Node's built-in test runner (`node:test` and `node:assert/strict`) runs the rule test files listed by the root `package.json` `test` script. Keep rule tests fast, pure, and decoupled from React, the DOM, WebGL, and wall-clock timing. Add each new game's rule suite to the script and cover legal moves, illegal moves, capacity limits, and edge cases.

## Browser and performance observations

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
