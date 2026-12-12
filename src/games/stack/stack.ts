export type StackState = {
  items: number[];
  capacity: number;
};

export type StackResult = {
  state: StackState;
  accepted: boolean;
  message: string;
};

export const initialStackState = (capacity = 5, initialItems: number[] = []): StackState => {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new Error('Stack capacity must be an integer of at least 1.');
  }
  if (initialItems.length > capacity) {
    throw new Error('Initial stack items cannot exceed capacity.');
  }
  if (initialItems.some((item) => !Number.isFinite(item))) {
    throw new Error('Stack items must be finite numbers.');
  }
  return {
    items: [...initialItems],
    capacity,
  };
};

/**
 * Pushes an item onto the top of the stack.
 * In a stack, elements can only be added to the top (LIFO).
 */
export function push(state: StackState, item: number): StackResult {
  if (!Number.isFinite(item)) {
    return {
      state,
      accepted: false,
      message: 'Crate ID must be a valid finite number.',
    };
  }
  if (state.items.length >= state.capacity) {
    return {
      state,
      accepted: false,
      message: `Stack overflow! The silo is at maximum capacity (${state.capacity}/${state.capacity}). You cannot push another crate until the top crate is popped.`,
    };
  }

  return {
    state: {
      ...state,
      items: [...state.items, item],
    },
    accepted: true,
    message: `Crane lowered Crate ${String(item).padStart(2, '0')} onto the top of the stack (position ${state.items.length + 1} of ${state.capacity}).`,
  };
}

/**
 * Pops the top item off the stack.
 * In a stack, only the topmost item (last one pushed) can be removed (LIFO).
 */
export function pop(state: StackState): StackResult & { poppedItem?: number } {
  if (state.items.length === 0) {
    return {
      state,
      accepted: false,
      message: 'Stack underflow! The silo is completely empty. There is no crate to pop.',
    };
  }

  const items = [...state.items];
  const poppedItem = items.pop()!;

  return {
    state: {
      ...state,
      items,
    },
    accepted: true,
    poppedItem,
    message: `Crane lifted Crate ${String(poppedItem).padStart(2, '0')} off the top of the stack.`,
  };
}

/**
 * Peeks at the top item of the stack without removing it.
 * Only the top item is visible and accessible.
 */
export function peek(state: StackState): StackResult & { topItem?: number } {
  if (state.items.length === 0) {
    return {
      state,
      accepted: false,
      message: 'The silo is empty. There is no top crate to inspect.',
    };
  }

  const topItem = state.items[state.items.length - 1];
  return {
    state,
    accepted: true,
    topItem,
    message: `Top crate is Crate ${String(topItem).padStart(2, '0')} at height ${state.items.length}.`,
  };
}

/**
 * Validates an attempt to directly access or extract an item inside the stack.
 * Demonstrates why buried crates cannot be accessed directly in a stack.
 */
export function explainAccessAttempt(state: StackState, targetItem: number): { canAccessDirectly: boolean; explanation: string } {
  if (state.items.length === 0) {
    return {
      canAccessDirectly: false,
      explanation: 'The stack is empty. There are no crates inside.',
    };
  }

  const index = state.items.lastIndexOf(targetItem);
  if (index === -1) {
    return {
      canAccessDirectly: false,
      explanation: `Crate ${String(targetItem).padStart(2, '0')} is not in the silo.`,
    };
  }

  const topIndex = state.items.length - 1;
  if (index === topIndex) {
    return {
      canAccessDirectly: true,
      explanation: `Crate ${String(targetItem).padStart(2, '0')} is at the top! It can be peeked or popped immediately.`,
    };
  }

  const cratesAbove = topIndex - index;
  return {
    canAccessDirectly: false,
    explanation: `Cannot access Crate ${String(targetItem).padStart(2, '0')} directly! It is buried under ${cratesAbove} crate${cratesAbove > 1 ? 's' : ''}. You must pop all crates above it first (LIFO).`,
  };
}
