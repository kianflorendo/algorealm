# Verification

Commands are sourced from the root `package.json`.

| Purpose | Command | Evidence source | Status or limitations |
| --- | --- | --- | --- |
| Unit / rule tests | `npm test` | `package.json` | Configured with Node.js built-in test runner; Queue and Stack rule tests currently run |
| Development server | `npm run dev` | `package.json` | Executed; hub and Queue routes returned HTTP 200 |
| Static/type checks | `npm run check` | `package.json` | Executed successfully; 0 errors, 0 warnings, 0 hints across 16 files (latest run) |
| Production build | `npm run build` | `package.json`, production build output | Executed successfully; generated `/`, `/games`, `/games/queue`, and `/games/stack`; no unexplained chunk-size warning in the latest build |
| Local production preview | `npm run preview` | Chrome DevTools browser verification | Executed successfully; homepage and Queue game tested in the browser |

## Browser Verification — Issue #5

Manual browser verification was performed using Chrome DevTools against the local production preview.

| Test | Result | Evidence |
| --- | --- | --- |
| Homepage JavaScript loading | Passed | Network tab showed 0 JavaScript requests on `/` with cache disabled |
| Queue scene lazy loading | Passed | Queue game loaded a separate `QueueSceneCanvas` JavaScript chunk |
| Queue state synchronization | Passed | Enqueue, Serve front, and Reset updated the 3D scene correctly |
| Responsive layout â€” 375 Ã— 667 | Visual check passed | All five vans and game controls remained visible |
| Responsive layout â€” 430 Ã— 932 | Visual check passed | Game scene, controls, and inspector remained readable |
| Responsive layout â€” 768 Ã— 1024 | Visual check passed | Scene scaled correctly and controls remained accessible |
| Repeated navigation | Passed | Repeated navigation between `/games/queue` and `/` produced no visible console errors |
| CPU throttling | Passed (manual usability) | Game remained responsive with Chrome DevTools 4Ã— CPU slowdown enabled |
| Memory monitoring | No obvious leak observed | Performance Monitor showed no clear continuously increasing trend during the observed period |

### Local Performance Measurements

Chrome DevTools reported the following local metrics:

| Metric | Observed value |
| --- | --- |
| Largest Contentful Paint (LCP) | 0.18 s |
| Cumulative Layout Shift (CLS) | 0 |
| Interaction to Next Paint (INP) | 40 ms |

These values are local browser observations, not performance guarantees for real devices. The measurements have not been established as a controlled benchmark under identical throttling conditions.

### Three.js Resource Management

The shared `useThreeScene.ts` lifecycle hook implements renderer cleanup, observer disconnection, animation-frame cancellation, and scene resource disposal.

Repeated page navigation produced no visible WebGL errors or JavaScript exceptions. Chrome Performance Monitor also showed no obvious sustained memory growth during the observed test period.

Direct GPU memory profiling was not performed. Therefore, complete GPU resource release has not been independently verified.

### Known Limitations

- **FRONT/REAR visual mismatch:** The Queue scene's van ordering is reversed relative to the displayed FRONT and REAR labels. FIFO queue logic remains functional. The visual mismatch is deferred for coordination between the scene and UI developers.
- **GPU resource verification:** Cleanup is implemented and basic navigation tests passed, but direct GPU resource measurements remain unverified.
- **Device testing:** Responsive layouts were checked using Chrome DevTools emulation. Physical mobile and low-performance devices have not been tested.
- **Automated tests:** The root `npm test` command runs the Queue and Stack rule suites (19 tests at the latest local run). These pure rule tests complement, but do not replace, the manual browser checks above.

## GitHub Actions

`.github/workflows/ci-cd.yml` runs the configured checks and production build for pull requests and pushes to `main` or `develop`. Pushes to `main` also upload `dist/` as a 14-day Actions artifact for delivery. This is not a website deployment; no host is configured, and the repository is private. Select a deployment target before adding a public deploy job.

The workflow uses Node.js 24, matching the project's declared Astro runtime floor. The workflow will not run on GitHub until it is committed and pushed to a branch in the remote repository.
