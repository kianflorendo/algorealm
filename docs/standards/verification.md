# Verification

Commands are sourced from the root `package.json`.

| Purpose | Command | Evidence source | Status or limitations |
| --- | --- | --- | --- |
| Development server | `npm run dev` | `package.json` | Executed; hub and Queue routes returned HTTP 200 |
| Static/type checks | `npm run check` | `package.json` | Executed successfully; 0 errors, 0 warnings, 0 hints across 9 files |
| Production build | `npm run build` | `package.json` | Executed successfully; generated `/`, `/games`, and `/games/queue`; emits a Three.js chunk-size warning |
| Local production preview | `npm run preview` | `package.json` | Configured; not yet observed |

No test runner or lint command is configured. Do not report behavioral coverage until tests or explicit runtime checks are added and run.

The production output is statically generated. Client-side WebGL rendering and interaction have not yet been observed in a graphical browser. Track the Queue chunk size and validate it on target devices before adding more scenes.

## GitHub Actions

`.github/workflows/ci-cd.yml` runs the configured checks and production build for pull requests and pushes to `main` or `develop`. Pushes to `main` also upload `dist/` as a 14-day Actions artifact for delivery. This is not a website deployment; no host is configured, and the repository is private. Select a deployment target before adding a public deploy job.

The workflow uses Node.js 24, matching the project's declared Astro runtime floor. The workflow will not run on GitHub until it is committed and pushed to a branch in the remote repository.
