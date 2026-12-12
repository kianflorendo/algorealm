# Engineering standards

Project conventions for implementation and team collaboration.

## Implementation

- Use TypeScript for app, game logic, and Three.js code.
- Keep domain rules as pure functions/reducers with explicit input and output types.
- Keep React components responsible for interface and translating user input into game actions.
- Isolate Three.js lifecycle code; dispose renderers, geometries, materials, listeners, and observers on unmount.
- Use semantic HTML for controls and status; canvas interaction must have an equivalent control path.
- Make feedback understandable without color or animation alone; honor reduced-motion preferences.
- Do not add dependencies without a concrete product or engineering need.
- Coordinate edits to shared files (`src/layouts/SiteLayout.astro`, global styles, and shared interfaces) with the integrator.
- Work on a task-specific branch and integrate through a reviewed pull request. Confirm the base branch in `docs/TEAM.md`; the local checkout and GitHub default branch differed at last inspection.
- Keep a pull request scoped to its assigned workstream and disclose dependencies or shared-file edits.

## Testing

- Add/extend tests when changing game rules, level objectives, or reusable state logic. `npm test` runs the Node.js built-in test runner suites declared in `package.json`.
- Run `npm run check` and `npm run build` before integrating completed slices.

## Security and data handling

- Never commit credentials, personal data, or private learner data. No user accounts or backend are currently configured.

## Team integration

See [`../TEAM.md`](../TEAM.md). Each developer should work in owned game modules after shared contracts are agreed. Merge one vertical slice at a time and resolve shared interfaces before parallel work.
