
import {
  getTraversalOrder,
  validateTree,
  type TraversalMode,
  type TreeNode,
} from './tree.ts';

export type PowerGridState = {
  root: TreeNode | null;
  mode: TraversalMode;
  activated: string[];
  complete: boolean;
  mistakes: number;
  mistakesSinceCorrect: number;
  hintRevealed: boolean;
  highlightRevealed: boolean;
  highlightAssistUnlocked: boolean;
  assistanceEnabled: boolean;
};

export type PowerGridResult = {
  state: PowerGridState;
  accepted: boolean;
  message: string;
};

export function initialPowerGridState(
  root: TreeNode | null,
  mode: TraversalMode,
  assistanceEnabled = true,
): PowerGridState {
  const validation = validateTree(root);

  if (!validation.valid) {
    throw new Error(validation.message);
  }

  return {
    root,
    mode,
    activated: [],
    complete: getTraversalOrder(root, mode).length === 0,
    mistakes: 0,
    mistakesSinceCorrect: 0,
    hintRevealed: false,
    highlightRevealed: false,
    highlightAssistUnlocked: false,
    assistanceEnabled,
  };
}

export function getNextExpectedNode(
  state: PowerGridState,
): string | null {
  const order = getTraversalOrder(state.root, state.mode);

  return order[state.activated.length] ?? null;
}

export function mistakeFeedback(
  mode: TraversalMode,
): string {
  const feedback: Record<TraversalMode, string> = {
    'pre-order':
      'Pre-order visits a node before either subtree.',
    'in-order':
      'In-order visits the left subtree before its parent, then the right subtree.',
    'post-order':
      'Post-order visits both subtrees before their parent.',
    'level-order':
      'Level-order visits one depth at a time, moving left to right.',
  };

  return feedback[mode];
}

export function activateNode(
  state: PowerGridState,
  nodeId: string,
): PowerGridResult {
  if (state.complete) {
    return {
      state,
      accepted: false,
      message: 'Traversal complete. Reset to play again.',
    };
  }

  if (state.activated.includes(nodeId)) {
    return {
      state,
      accepted: false,
      message: `Node ${nodeId} is already activated. Choose an unpowered node.`,
    };
  }

  const expected = getNextExpectedNode(state);

  if (nodeId !== expected) {
    const mistakes = state.mistakes + 1;
    const mistakesSinceCorrect =
      state.mistakesSinceCorrect + 1;

    const firstHighlight =
      state.assistanceEnabled &&
      !state.highlightAssistUnlocked &&
      mistakesSinceCorrect >= 5;

    const repeatHighlight =
      state.assistanceEnabled &&
      state.highlightAssistUnlocked &&
      mistakesSinceCorrect >= 3;

    const shouldHighlight =
      firstHighlight || repeatHighlight;

    const hintJustUnlocked =
      state.assistanceEnabled &&
      !state.highlightAssistUnlocked &&
      mistakesSinceCorrect === 3;

    return {
      state: {
        ...state,
        mistakes,
        mistakesSinceCorrect,
        highlightAssistUnlocked:
          state.highlightAssistUnlocked || firstHighlight,
        highlightRevealed:
          state.highlightRevealed || shouldHighlight,
      },
      accepted: false,
      message: shouldHighlight
        ? 'Not quite. The next correct node is now highlighted.'
        : hintJustUnlocked
          ? 'Not quite. A lightbulb hint is now available if you need help.'
          : `Not quite. ${mistakeFeedback(state.mode)} Try again.`,
    };
  }

  const activated = [...state.activated, nodeId];
  const order = getTraversalOrder(state.root, state.mode);
  const complete = activated.length === order.length;

  return {
    state: {
      ...state,
      activated,
      complete,
      mistakesSinceCorrect: 0,
      highlightRevealed: false,
    },
    accepted: true,
    message: complete
      ? 'Power Grid restored! You activated every node in the correct traversal order.'
      : `Correct! Node ${nodeId} activated.`,
  };
}

export function revealPowerGridHint(
  state: PowerGridState,
): PowerGridState {
  if (
    !state.assistanceEnabled ||
    state.complete ||
    state.mistakesSinceCorrect < 3 ||
    state.hintRevealed ||
    state.highlightAssistUnlocked
  ) {
    return state;
  }

  return {
    ...state,
    hintRevealed: true,
  };
}

export function revealPowerGridHighlight(
  state: PowerGridState,
): PowerGridState {
  // Retained for compatibility with earlier code.
  // Highlighting is now automatic when assistance is enabled.
  return state;
}

export function resetPowerGrid(
  state: PowerGridState,
): PowerGridState {
  return initialPowerGridState(
    state.root,
    state.mode,
    state.assistanceEnabled,
  );
}

export function changePowerGridAssistance(
  state: PowerGridState,
  enabled: boolean,
): PowerGridState {
  // Changing assistance always starts a fresh traversal.
  return initialPowerGridState(
    state.root,
    state.mode,
    enabled,
  );
}
