# Verification

Commands are sourced from the root `package.json`.

| Purpose | Command | Evidence source | Status or limitations |
| --- | --- | --- | --- |
| Unit / rule tests | `npm test` | `package.json` | Configured with Node.js built-in test runner; Queue, Stack, and BST rule tests currently run |
| Development server | `npm run dev` | `package.json` | Executed; hub and Queue routes returned HTTP 200 |
| Static/type checks | `npm run check` | `package.json` | Executed successfully; 0 errors, 0 warnings, 0 hints across 20 files |
| Production build | `npm run build` | `package.json` | Executed successfully; generated `/`, `/games`, `/games/bst`, `/games/queue`, and `/games/stack`; Three.js bundle-size warning remains above 500 kB |
| Local production preview | `npm run preview` | `package.json` | Configured; not yet observed |

Node.js built-in test runner (`node:test` and `node:assert/strict`) runs the Queue, Stack, and BST rule test files listed by the root `package.json` `test` script. The latest local run passed 28 tests. Keep rule tests fast, pure, and decoupled from React, the DOM, WebGL, and wall-clock timing; add each future game's test file and cover legal moves, illegal moves, capacity limits, and edge conditions.

The production output is statically generated. Client-side WebGL rendering and interaction have not yet been observed in a graphical browser. Track the Queue chunk size and validate it on target devices before adding more scenes.

## GitHub Actions

`.github/workflows/ci-cd.yml` runs the configured checks and production build for pull requests and pushes to `main` or `develop`. Pushes to `main` also upload `dist/` as a 14-day Actions artifact for delivery. This is not a website deployment; no host is configured, and the repository is private. Select a deployment target before adding a public deploy job.

The workflow uses Node.js 24, matching the project's declared Astro runtime floor. The workflow will not run on GitHub until it is committed and pushed to a branch in the remote repository.
