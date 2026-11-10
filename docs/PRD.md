# Product requirements

## Problem

Learners often meet data structures and algorithms as static definitions. AlgoRealm teaches their rules through short interactive simulations with immediate, plain-language feedback.

## Users

Computer science and IT students, educators demonstrating concepts, and self-taught learners who enjoy logic puzzles.

## Goals

- Teach Queue, Stack, Binary Tree, Binary Search Tree, and recursion through Tower of Hanoi.
- Make data structure state visible while the learner acts.
- Use a cohesive arcade hub with per-game visual themes and shared progress feedback.

## Non-goals

- Accounts, cross-device sync, online leaderboards, and classroom administration.
- 3D detail that distracts from the data-structure concept.

## Requirements

- Five standalone game experiences are discoverable from the central arcade; the Play action opens a game selection page at `/games`.
- The Queue is playable now; the Stack, Binary Tree, Binary Search Tree, and Tower of Hanoi options are clearly marked as coming soon until implemented.
- Every game enforces its stated rules and explains rejected moves.
- Practice is self-paced; timers are optional challenge behavior.
- Core interactions support keyboard and touch, with non-color feedback.

## Success signals

- Learners can identify and explain a concept's key rule after playing.
- Players can recover from mistakes using the feedback.
- Scene, controls, and inspector consistently reflect the same game state.

## Initial vertical slice

Build Queue first: enqueue, peek, dequeue, capacity/empty-state handling, a live inspector, one solvable level, and a completion state. The current Queue screen is a starter prototype, not a validated learning experience.

## Open product decisions

- TODO: Confirm supported devices/browsers and minimum performance targets.
- TODO: Confirm whether progression is open or sequential.
- TODO: Confirm score/move policy for rejected actions and undo.
- TODO: Confirm whether any release requirement needs accounts or remote persistence.
