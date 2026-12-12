import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { initialStackState, push, pop, peek, explainAccessAttempt } from './stack.ts';
import { LEVEL_1 } from './level.ts';

describe('Stack domain rules', () => {
  it('initializes with default capacity and empty items', () => {
    const s = initialStackState(5);
    assert.equal(s.capacity, 5);
    assert.deepEqual(s.items, []);
  });

  it('initializes with custom items and capacity', () => {
    const s = initialStackState(4, [10, 20]);
    assert.equal(s.capacity, 4);
    assert.deepEqual(s.items, [10, 20]);
  });

  it('rejects invalid capacities, over-capacity initial items, and non-finite items', () => {
    for (const bad of [0, -1, 1.5, NaN, Infinity]) {
      assert.throws(() => initialStackState(bad), /capacity/i);
    }
    assert.throws(() => initialStackState(2, [10, 20, 30]), /exceed capacity/i);
    assert.throws(() => initialStackState(3, [10, NaN]), /finite/i);

    const s = initialStackState(3);
    assert.equal(push(s, NaN).accepted, false);
    assert.equal(push(s, Infinity).accepted, false);
  });

  it('push adds strictly to the top of the stack (LIFO)', () => {
    let s = initialStackState(3);

    const res1 = push(s, 10);
    assert.equal(res1.accepted, true);
    assert.deepEqual(res1.state.items, [10]);

    const res2 = push(res1.state, 20);
    assert.equal(res2.accepted, true);
    assert.deepEqual(res2.state.items, [10, 20]);
    assert.equal(res2.state.items[res2.state.items.length - 1], 20); // Top is 20
  });

  it('push enforces capacity and rejects on overflow', () => {
    let s = initialStackState(2, [10, 20]);
    assert.equal(s.items.length, 2);

    const res = push(s, 30);
    assert.equal(res.accepted, false);
    assert.equal(res.state, s); // pure: returns unchanged state
    assert.ok(res.message.includes('overflow'));
    assert.ok(res.message.includes('maximum capacity'));
  });

  it('pop removes and returns only the top item', () => {
    const s = initialStackState(3, [10, 20, 30]);

    const res = pop(s);
    assert.equal(res.accepted, true);
    assert.equal(res.poppedItem, 30);
    assert.deepEqual(res.state.items, [10, 20]);
    assert.equal(res.state.items[res.state.items.length - 1], 20); // New top is 20
  });

  it('pop rejects on underflow when empty', () => {
    const s = initialStackState(3, []);

    const res = pop(s);
    assert.equal(res.accepted, false);
    assert.equal(res.poppedItem, undefined);
    assert.deepEqual(res.state.items, []);
    assert.ok(res.message.includes('underflow'));
    assert.ok(res.message.includes('empty'));
  });

  it('peek inspects only the top item without modifying the stack', () => {
    const s = initialStackState(3, [10, 20]);

    const res = peek(s);
    assert.equal(res.accepted, true);
    assert.equal(res.topItem, 20);
    assert.deepEqual(res.state.items, [10, 20]); // unmodified
  });

  it('peek reports empty when stack is empty', () => {
    const s = initialStackState(3, []);

    const res = peek(s);
    assert.equal(res.accepted, false);
    assert.equal(res.topItem, undefined);
    assert.ok(res.message.includes('empty'));
  });

  it('explains why buried crates cannot be accessed directly', () => {
    const s = initialStackState(4, [10, 20, 30]);

    // Top item (30) is directly accessible
    const topAccess = explainAccessAttempt(s, 30);
    assert.equal(topAccess.canAccessDirectly, true);
    assert.ok(topAccess.explanation.includes('at the top'));

    // Buried item (10) cannot be accessed directly
    const buriedAccess = explainAccessAttempt(s, 10);
    assert.equal(buriedAccess.canAccessDirectly, false);
    assert.ok(buriedAccess.explanation.includes('buried under 2 crates'));
    assert.ok(buriedAccess.explanation.includes('pop all crates above it first'));

    // Middle item (20) cannot be accessed directly
    const middleAccess = explainAccessAttempt(s, 20);
    assert.equal(middleAccess.canAccessDirectly, false);
    assert.ok(middleAccess.explanation.includes('buried under 1 crate'));

    // Non-existent item
    const missingAccess = explainAccessAttempt(s, 99);
    assert.equal(missingAccess.canAccessDirectly, false);
    assert.ok(missingAccess.explanation.includes('not in the silo'));
  });

  it('LEVEL_1 is solvable via top-only LIFO operations', () => {
    let s = initialStackState(LEVEL_1.capacity, LEVEL_1.initialSilo);
    const stagingArea: number[] = [];
    let retrievedTarget: number | null = null;

    // Initial state: [10, 20, 30]
    assert.equal(s.items.length, 3);
    assert.equal(s.items[s.items.length - 1], 30);

    // Cannot access target 10 yet
    assert.equal(explainAccessAttempt(s, LEVEL_1.targetCrateToRetrieve).canAccessDirectly, false);

    // Move 1: Pop 30 to offload staging
    const pop1 = pop(s);
    assert.equal(pop1.accepted, true);
    assert.equal(pop1.poppedItem, 30);
    s = pop1.state;
    stagingArea.push(pop1.poppedItem!);

    // Move 2: Pop 20 to offload staging
    const pop2 = pop(s);
    assert.equal(pop2.accepted, true);
    assert.equal(pop2.poppedItem, 20);
    s = pop2.state;
    stagingArea.push(pop2.poppedItem!);

    // Now Crate 10 is at the top!
    const targetCheck = explainAccessAttempt(s, LEVEL_1.targetCrateToRetrieve);
    assert.equal(targetCheck.canAccessDirectly, true);

    // Move 3: Pop Crate 10 (target retrieved!)
    const pop3 = pop(s);
    assert.equal(pop3.accepted, true);
    assert.equal(pop3.poppedItem, 10);
    s = pop3.state;
    retrievedTarget = pop3.poppedItem!;

    assert.equal(retrievedTarget, LEVEL_1.targetCrateToRetrieve);
    assert.equal(s.items.length, 0); // Silo cleared
    assert.deepEqual(stagingArea, [30, 20]);
  });
});
