# Release validation (issue #11)

Release owner: TBD (team decision required)
Last updated: 2026-11-25

This is a working release gate, not evidence that the product is ready for public release. CI and local implementation checks are recorded separately from learner studies, physical-device checks, and deployment validation.

## 1. Supported browsers and devices

| Browser / device | Queue | Stack | BST | Binary Tree | Tower of Hanoi | Notes |
|---|---|---|---|---|---|---|
| Chrome desktop (Windows) | Local browser checks reported | Not verified | Not verified | PR #18 reports browser checks | PR #19 reports browser checks | Recheck merged build and record browser version |
| Chrome DevTools responsive emulation | 375, 430, 768 px reported | Not verified | Not verified | 320, 375, 430, 768 px reported | Not verified | Emulation is not physical-device validation |
| Edge desktop | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Firefox desktop | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Safari macOS / iOS | Not tested | Not tested | Not tested | Not tested | Not tested | |
| Chrome Android | Not tested | Not tested | Not tested | Not tested | Not tested | |

Team decision on supported browsers and the minimum physical-device set: TBD.

## 2. Accessibility and device checks

| Check | Current evidence | Remaining work |
|---|---|---|
| Queue keyboard and simulated touch | Reported on the Queue UI PR | Recheck against the merged scene and final controls |
| Stack keyboard and touch | Not verified | Complete and record a full level run |
| BST keyboard and touch | Not verified | Complete and record a full level run |
| Binary Tree keyboard and touch | Not verified | Complete a full traversal without canvas-only input |
| Tower keyboard and touch | Not verified | Complete both challenge and solution modes without canvas-only input |
| Reduced motion | Queue support is implemented; game-by-game behavior not verified | Exercise each game's reduced-motion path |
| Contrast and screen-reader flow | Not tested | Perform focused accessibility review |
| WebGL unavailable | Not tested | Verify graceful fallback and explain unavailable interaction |

## 3. Learner observation notes

No learner or educator observation sessions have been recorded yet. Do not record names, emails, photos, or recordings. Use participant IDs such as P1 and P2 only after sessions occur.

| Participant | Role | Game | Finished without help? | Could state the rule? | Recovered from an error? | Blockers and notes |
|---|---|---|---|---|---|---|

## 4. Current automated evidence

The root `npm test` script runs Queue, Stack, and BST rule suites. The latest recorded run passed 28 tests. The GitHub Actions workflow runs tests, Astro checks, and a production build for PRs and pushes to `main` or `develop`. The current PR CI checks for these suites passed; add Binary Tree and Tower suites to `npm test` before treating their rule coverage as part of the release gate.

The latest local `npm run check` reported 0 errors, warnings, or hints, and `npm run build` generated the five current routes. See [verification.md](standards/verification.md) for commands, the Queue browser observations, and known technical limits.

## 5. Known limitations

- A 3D BST scene and full browser/accessibility acceptance for the BST remain outstanding (issue #8).
- Physical mobile and agreed low-performance device validation remain outstanding (issue #5).
- Direct GPU memory profiling has not been performed.
- Binary Tree and Tower of Hanoi work is still under review; verify their rule suites are included in `npm test` before release.
- No learner observation sessions have taken place.
- Release owner and supported browser/device set are not agreed.
- Vercel provides PR preview checks. The production URL, production deployment, and recovery procedure have not been validated in this release review.

## 6. Release checklist

- [x] `npm test`, `npm run check`, and `npm run build` run in CI for merged game slices.
- [x] GitHub Actions uploads `dist/` as a 14-day artifact on pushes to `main`.
- [ ] Add Binary Tree and Tower rule suites to the root test command and verify all four game families in CI.
- [ ] Complete and record keyboard, touch, reduced-motion, contrast, narrow-screen, and WebGL fallback checks.
- [ ] Agree on supported browsers and physical devices.
- [ ] Run learner/educator observations and record task completion, blockers, and concept understanding without personal data.
- [ ] Name a release owner.
- [ ] Record the production URL and confirm the deployment path with the team.
- [ ] Confirm rollback steps with the release owner and verify the recovery procedure.
- [ ] Review and accept remaining limitations with a named owner.
