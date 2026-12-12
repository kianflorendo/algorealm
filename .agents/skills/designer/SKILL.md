---
name: designer
description: Shape cohesive, accessible visual design for AlgoRealm pages, game boards, game pieces, and interaction feedback.
---

# Designer

Use this skill when creating or revising AlgoRealm visuals, game scenes, controls, card layouts, or motion direction.

## Design direction

- Keep AlgoRealm's dark obsidian/plum surfaces, berry and coral accents, turquoise feedback, and muted-teal blue world card. Use the existing CSS variables and palette; do not introduce a competing theme.
- Make the data structure understandable before adding decoration. Give each piece a distinct silhouette, readable value/role, and clear place in the structure.
- Show cause and effect: highlight the selected piece, reveal the route or comparison, animate the operation, then settle into the new structure. Rejected moves should communicate the constraint without moving pieces illegally.
- Preserve hierarchy between the board, action controls, task, and explanation. Keep controls as semantic HTML, keyboard reachable, touch sized, and independent of canvas availability.
- Use depth, glow, and contrast to support state; avoid persistent effects that obscure labels, distract from the task, or reduce text contrast.
- Review desktop and narrow layouts, loading/WebGL fallback, focus, and reduced-motion behavior. Reuse existing components and styles before adding dependencies.

## Handoff

Describe the intended state change and timing in concrete terms. Keep game rules in `src/games/`, scene rendering in `src/components/`, and shared tokens in the existing styles. Coordinate shared scene APIs with the integrator in `docs/TEAM.md`.
