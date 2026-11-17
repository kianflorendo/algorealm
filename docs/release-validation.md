# Release validation (issue #11)

Release owner: TBD (confirm with team)
Last updated: 2026-11-17

## 1. Supported browsers and devices

| Browser / device | Queue | BST | Notes |
|---|---|---|---|
| Chrome, desktop (Windows) | Tested on branch, OK | Tested on branch, OK | |
| Edge, desktop | Not tested | Not tested | |
| Firefox, desktop | Not tested | Not tested | |
| Safari, macOS | Not tested | Not tested | |
| Safari, iOS | Not tested | Not tested | |
| Chrome, Android | Not tested | Not tested | |

Team decision on the minimum supported set: TBD.

## 2. Accessibility and device checks

| Check | Queue | BST | Notes |
|---|---|---|---|
| Keyboard only | Pass | Not tested | |
| Touch (simulated) | Pass | Not tested | |
| Narrow screen (375px) | Pass | Not tested | |
| Reduced motion | Not tested | Not tested | |
| Contrast (Lighthouse) | Not tested | Not tested | |
| WebGL unavailable | Not tested | Not tested | BST has no 3D scene yet |

## 3. Observation notes

Do not record names, emails, photos or recordings. Use P1, P2, P3.

| Participant | Role (learner / educator) | Game | Finished without help? | Could state the rule? | Recovered from an error? | Blockers and notes |
|---|---|---|---|---|---|---|
| P1 | | | | | | |

## 4. Known limitations

- BST rules (src/games/bst/bst.ts) are a temporary stand-in until Developer 1's rules land.
- Trees are shown as text; the 3D scene is not built yet.
- Vercel previews are blocked for accounts that are not on the Vercel project.
- Only Queue and BST are playable.
- Build warns that some JS chunks exceed 500 kB (likely Three.js). Not blocking; consider code-splitting before public release.

## 5. Release checklist

- [x] `npm run check` and `npm run build` pass in CI (green on PR #12 and PR #13)
- [ ] Rule tests cover all critical game rules (BLOCKED: no test runner in package.json yet; depends on issue #3)
- [ ] A `test` script runs in CI (BLOCKED: same reason)
- [ ] Accessibility issues fixed, or accepted with an owner and reason
- [ ] Browser/device matrix agreed
- [x] Build artifact: CI uploads `dist/` as `algorealm-<commit sha>` on push to `main` or manual run, kept 14 days
- [ ] Deployment URL: none yet (depends on hosting decision, issue #2)
- [ ] Rollback steps: PROPOSED, revert the merge commit on `main`, then let CI build a new artifact. Needs team confirmation.
- [ ] Known limitations reviewed
- [ ] Release owner named