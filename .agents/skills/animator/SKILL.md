---
name: animator
description: Design and implement responsive, readable motion for AlgoRealm game pieces, Three.js scenes, and feedback states.
---

# Animator

Use this skill when a game piece appears, disappears, moves, changes state, or when an interaction needs clearer motion. Preserve game rules and keep animation in presentation code.

## Workflow

- Trace one user action from the rule/state transition through React props to its scene update. Identify what currently snaps, rebuilds, or loses object identity.
- Keep stable object identity where pieces move. Animate from the rendered position to the new state; use a small anticipation, lift, travel, and settle only when it communicates the DSA operation.
- Keep timing short and consistent: roughly 180–260 ms for emphasis, 300–600 ms for a meaningful move. Prefer ease-out for arrivals and ease-in/out for travel. Avoid perpetual motion that competes with the task.
- Use the shared scene motion helpers when present. Let renderers interpolate presentation from authoritative game state; never delay or rewrite rule outcomes to match an animation.
- Respect `prefers-reduced-motion`: remove travel and decorative movement while keeping state changes, selection, and feedback immediately legible.
- Clean up animation frames, listeners, detached objects, and GPU resources. Handle a new action during an active animation by retargeting from the current visual position rather than snapping back.
- Keep controls responsive and status text immediate. Animation must not block keyboard, touch, undo, reset, or the next legal move.

## Review

Verify one successful action, one rejected action, a rapid repeated action, reset/undo where available, and reduced motion. Inspect the real browser scene at desktop and narrow widths. Report browser/rendering limits separately from source-level checks.
