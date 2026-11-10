export type QueueState = {
  items: number[];
  capacity: number;
  nextId: number;
};

export type QueueResult = {
  state: QueueState;
  accepted: boolean;
  message: string;
};

export const initialQueueState = (capacity = 5): QueueState => ({
  items: [],
  capacity,
  nextId: 1,
});

export function enqueue(state: QueueState): QueueResult {
  if (state.items.length >= state.capacity) {
    return { state, accepted: false, message: 'The lane is full. Serve the front van before adding another.' };
  }
  const id = state.nextId;
  return {
    state: { ...state, items: [...state.items, id], nextId: id + 1 },
    accepted: true,
    message: `Van ${String(id).padStart(2, '0')} joined the rear of the queue.`,
  };
}

export function dequeue(state: QueueState): QueueResult {
  if (state.items.length === 0) {
    return { state, accepted: false, message: 'The lane is empty. There is no van to serve yet.' };
  }
  const [served, ...remaining] = state.items;
  return {
    state: { ...state, items: remaining },
    accepted: true,
    message: `Van ${String(served).padStart(2, '0')} at the front was served.`,
  };
}

export function peek(state: QueueState): QueueResult {
  const front = state.items[0];
  return front === undefined
    ? { state, accepted: false, message: 'The queue is empty, so there is no front item to inspect.' }
    : { state, accepted: true, message: `Van ${String(front).padStart(2, '0')} is at the front.` };
}
