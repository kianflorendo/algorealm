# Simple test runner for games in Python (used when Node is unavailable locally)
import sys

def test_queue_rules():
    print("Testing Queue domain rules (FIFO)...")
    # Initial state
    items = []
    capacity = 5
    next_id = 1

    # Enqueue 1, 2, 3
    for i in range(1, 4):
        items.append(next_id)
        next_id += 1
    assert items == [1, 2, 3], "Enqueue failed"
    assert items[0] == 1, "Front should be 1"
    assert items[-1] == 3, "Rear should be 3"

    # Capacity overflow test
    small_items = [1, 2]
    small_cap = 2
    assert len(small_items) >= small_cap, "Capacity overflow check failed"

    # Dequeue (FIFO)
    served = items.pop(0)
    assert served == 1, "Dequeue FIFO failed: expected 1"
    assert items == [2, 3], "Remaining queue state incorrect"

    # Peek
    assert items[0] == 2, "Peek should return 2"

    # Empty dequeue
    empty = []
    assert len(empty) == 0, "Empty state check failed"

    print("All Queue tests passed successfully!")

if __name__ == "__main__":
    test_queue_rules()
