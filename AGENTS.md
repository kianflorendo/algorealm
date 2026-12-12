# Project agent instructions

## Start here

- Read `docs/index.md` before substantial work.
- Load the relevant project skill from `.agents/skills/` for visual design or game motion work.
- Inspect the repository and preserve existing user changes.
- Ground commands and project claims in repository evidence; mark unknowns as `TODO`.
- Coordinate shared interfaces and global styles with the integrator described in `docs/TEAM.md`.
- Use separate feature branches and reviewed pull requests. Do not push directly to the release branch.
- Do not assume a `develop` branch exists; confirm the team's integration branch before opening a pull request.

## Project facts

- Purpose: teach five foundational DSA concepts through interactive educational games.
- Stack: Astro, React, TypeScript, and Three.js.
- Package manager: npm (initial choice; team confirmation pending).
- Team size: four developers. See `docs/TEAM.md` for workstreams.
- GitHub remote: `https://github.com/kianflorendo/algorealm` (private; observed in local `origin`).
- GitHub default branch: `main`. A `develop` branch was not present in the repository metadata at last inspection; see `docs/TEAM.md` before choosing PR targets.

## Work cycle

1. Inspect applicable instructions, code, tests, and current changes.
2. State a brief plan and acceptance criteria before broad changes.
3. Make focused changes without overwriting unrelated work.
4. Run relevant commands from `docs/standards/verification.md`.
5. Report changed files, evidence, remaining TODOs, and unverified checks.

## Boundaries

- Ask before destructive operations, deployment, secrets, or production changes.
- Treat local commit, remote push, and deployment as separate actions.
- Never claim an unrun check passed.
