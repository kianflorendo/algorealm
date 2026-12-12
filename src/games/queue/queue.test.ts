import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initialQueueState, enqueue, dequeue, peek } from './queue.ts';

describe('Queue domain rules (FIFO)', () => {
  it('initializes with default capacity and empty queue', () => {
    const q = initialQueueState();
    assert.equal(q.capacity, 10);
    assert.deepEqual(q.items, []);
    assert.equal(q.nextId, 1);
  });

  it('initializes with custom capacity', () => {
    const q = initialQueueState(3);
    assert.equal(q.capacity, 3);
    assert.deepEqual(q.items, []);
  });

  it('rejects invalid capacities', () => {
    for (const bad of [0, -2, 2.5, NaN, Infinity]) {
      assert.throws(() => initialQueueState(bad), /capacity/i);
    }
  });

  describe('enqueue', () => {
    it('appends items strictly to the rear in arrival order (FIFO)', () => {
      let q = initialQueueState(3);

      const res1 = enqueue(q);
      assert.equal(res1.accepted, true);
      assert.deepEqual(res1.state.items, [1]);
      assert.equal(res1.state.nextId, 2);
      assert.ok(res1.message.includes('Jeepney 01 joined the rear'));

      const res2 = enqueue(res1.state);
      assert.equal(res2.accepted, true);
      assert.deepEqual(res2.state.items, [1, 2]);
      assert.equal(res2.state.nextId, 3);
      assert.ok(res2.message.includes('Jeepney 02 joined the rear'));
      q = res2.state;

      const res3 = enqueue(q);
      assert.equal(res3.accepted, true);
      assert.deepEqual(res3.state.items, [1, 2, 3]);
      assert.equal(res3.state.items[0], 1); // Front is still Van 1
      assert.equal(res3.state.items[res3.state.items.length - 1], 3); // Rear is Van 3
    });

    it('rejects enqueue when capacity is reached and preserves state', () => {
      let q = initialQueueState(2);
      q = enqueue(q).state;
      q = enqueue(q).state;
      assert.equal(q.items.length, 2);

      const res = enqueue(q);
      assert.equal(res.accepted, false);
      assert.deepEqual(res.state, q); // pure: returns unchanged state
      assert.deepEqual(res.state.items, [1, 2]);
      assert.equal(res.state.nextId, 3); // nextId not incremented
      assert.ok(res.message.includes('The lane is full'));
    });
  });

  describe('dequeue', () => {
    it('removes and serves strictly the front item (FIFO)', () => {
      let q = initialQueueState(5);
      q = enqueue(q).state; // 1
      q = enqueue(q).state; // 2
      q = enqueue(q).state; // 3

      const res1 = dequeue(q);
      assert.equal(res1.accepted, true);
      assert.deepEqual(res1.state.items, [2, 3]);
      assert.ok(res1.message.includes('Jeepney 01 at the front was served'));

      const res2 = dequeue(res1.state);
      assert.equal(res2.accepted, true);
      assert.deepEqual(res2.state.items, [3]);
      assert.ok(res2.message.includes('Jeepney 02 at the front was served'));

      const res3 = dequeue(res2.state);
      assert.equal(res3.accepted, true);
      assert.deepEqual(res3.state.items, []);
      assert.ok(res3.message.includes('Jeepney 03 at the front was served'));
    });

    it('rejects dequeue when queue is empty and preserves state', () => {
      const q = initialQueueState(5);
      const res = dequeue(q);

      assert.equal(res.accepted, false);
      assert.deepEqual(res.state, q);
      assert.deepEqual(res.state.items, []);
      assert.ok(res.message.includes('The lane is empty'));
    });
  });

  describe('peek', () => {
    it('inspects the front item without modifying the queue state', () => {
      let q = initialQueueState(5);
      q = enqueue(q).state; // 1
      q = enqueue(q).state; // 2

      const res = peek(q);
      assert.equal(res.accepted, true);
      assert.deepEqual(res.state, q);
      assert.deepEqual(res.state.items, [1, 2]);
      assert.ok(res.message.includes('Jeepney 01 is at the front'));
    });

    it('rejects peek when queue is empty and preserves state', () => {
      const q = initialQueueState(5);
      const res = peek(q);

      assert.equal(res.accepted, false);
      assert.deepEqual(res.state, q);
      assert.ok(res.message.includes('The queue is empty'));
    });
  });

  describe('end-to-end FIFO sequence', () => {
    it('maintains correct arrival and service order across mixed operations', () => {
      let q = initialQueueState(3);
      // Enqueue 1, 2
      q = enqueue(q).state;
      q = enqueue(q).state;
      assert.deepEqual(q.items, [1, 2]);

      // Dequeue 1
      const d1 = dequeue(q);
      assert.equal(d1.accepted, true);
      q = d1.state;
      assert.deepEqual(q.items, [2]);

      // Enqueue 3, 4
      q = enqueue(q).state;
      q = enqueue(q).state;
      assert.deepEqual(q.items, [2, 3, 4]);

      // Peek front should now be 2
      const p = peek(q);
      assert.equal(p.accepted, true);
      assert.ok(p.message.includes('Jeepney 02 is at the front'));

      // Dequeue remaining in exact FIFO order
      const d2 = dequeue(q);
      assert.ok(d2.message.includes('Jeepney 02'));
      q = d2.state;

      const d3 = dequeue(q);
      assert.ok(d3.message.includes('Jeepney 03'));
      q = d3.state;

      const d4 = dequeue(q);
      assert.ok(d4.message.includes('Jeepney 04'));
      q = d4.state;

      assert.deepEqual(q.items, []);
      assert.equal(dequeue(q).accepted, false);
    });
  });
});
