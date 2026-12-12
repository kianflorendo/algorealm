# Release validation (issue #11)

Release owner: TBD (team decision required)
Last updated: 2026-11-25

This is a working release gate, not a declaration of public-release readiness. CI and local implementation checks are recorded separately from learner studies, physical-device checks, and production deployment validation.

## 1. Supported browsers and devices

| Browser / device | Queue | Stack | BST | Binary Tree | Tower of Hanoi | Notes |
|---|---|---|---|---|---|---|
| Chrome desktop (Windows) | Local browser checks reported | Not verified | Not verified | PR #18 reports browser checks | PR #19 reports Challenge and Solution mode checks | Recheck the merged build and record browser version |
| Chrome DevTools responsive emulation | 375, 430, 768 px reported | Not verified | Not verified | 320, 375, 430, 768, 1366 px reported | Not reported | Emulation is not physical-device validation |
| Edge desktop | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Firefox desktop | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Safari macOS / iOS | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Chrome Android | Not tested | Not tested | Not tested | Not tested | Not tested | |

Team decision on supported browsers and the minimum physical-device set: TBD.

## 2. Accessibility and device checks

| Check | Current evidence | Remaining work |
|---|---|---|
| Queue keyboard and simulated touch | Reported on the Queue UI PR | Recheck against the merged scene and controls |
| Stack keyboard and touch | Not verified | Complete and record a full level run |
| BST keyboard and touch | Not verified | Complete and record a full level run |
| Binary Tree keyboard and touch | Not verified | Complete a full traversal without canvas-only input |
| Tower keyboard and touch | Not verified | Complete Challenge and Solution modes without canvas-only input |
| Reduced motion | Queue support is implemented; game-by-game behavior not verified | Exercise each game's reduced-motion path |
| Contrast and screen-reader flow | Not tested | Perform focused accessibility review |
| WebGL unavailable | Not tested | Verify graceful fallback and explain unavailable interaction |

## 3. Learner observation notes

No learner or educator observation sessions have been recorded. Do not record names, emails, photos, or recordings. Use participant IDs such as P1 and P2 only after sessions occur.

| Participant | Role | Game | Finished without help? | Could state the rule? | Recovered from an error? | Blockers and notes |
|---|---|---|---|---|---|---|

## 4. Current automated evidence

The root `npm test` script runs rule and level-objective suites for Queue, Stack, BST, Binary Tree, and Tower of Hanoi. The latest local run passed 108 tests. A local headless Chrome smoke pass completed the learning level in each game at a desktop viewport; no uncaught browser exceptions were observed. The GitHub Actions workflow runs tests, Astro checks, and a production build for pull requests and pushes to `main` or `develop`.

The latest local `npm run check` reported 0 errors, warnings, or hints across 60 files. `npm run build` generated the homepage, game options, and all five game routes. A 390 px emulated viewport had no document-level horizontal overflow on the game options page or game routes. See [verification.md](standards/verification.md) for commands and current smoke evidence.

## 5. Known limitations

- The BST still uses an accessible text tree rather than a Three.js scene (issue #8).
- Physical mobile and agreed low-performance device validation remain outstanding (issue #5).
- Direct GPU memory profiling has not been performed.
- Keyboard/touch equivalence and reduced-motion behavior have not been verified for every game.
- No learner observation sessions have taken place.
- Release owner and supported browser/device set are not agreed.
- Vercel provides PR preview checks. All four configured Vercel statuses on main commit `7db1b9b` reported completed deployments, but the production environment, canonical URL, and external access have not been independently verified.

## 6. Release checklist

- [x] `npm test` runs all five game rule and level-objective suites; latest local run passed 108 tests.
- [x] Complete one end-to-end game objective in each of the five games in local headless Chrome.
- [x] GitHub Actions runs tests, checks, and build for pull requests; pushes to `main` also upload `dist/` as a 14-day artifact.
- [x] Verify the final merged main build with GitHub Actions green and all four Vercel deployment statuses complete.
- [ ] Complete and record keyboard, touch, reduced-motion, contrast, narrow-screen, and WebGL fallback checks.
- [ ] Agree on supported browsers and physical devices.
- [ ] Run learner/educator observations and record task completion, blockers, and concept understanding without personal data.
- [ ] Name a release owner.
- [ ] Confirm whether the Vercel main-branch deployments are production, record the canonical URL, and confirm the deployment path with the team.
- [ ] Confirm rollback steps with the release owner and verify the recovery procedure.
- [ ] Review and accept remaining limitations with a named owner.
