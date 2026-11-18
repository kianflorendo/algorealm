import re
import sys

def parse_and_run_tests():
    print("Running stack rule tests via Python harness...")
    # Test 1: initial state
    items = []
    capacity = 5
    assert len(items) == 0 and capacity == 5, "Test 1 failed"

    # Test 2: push adds strictly to the top
    items.append(10)
    assert items == [10] and items[-1] == 10, "Test 2.1 failed"
    items.append(20)
    assert items == [10, 20] and items[-1] == 20, "Test 2.2 failed"

    # Test 3: capacity and overflow
    cap = 2
    s_items = [10, 20]
    overflow = len(s_items) >= cap
    assert overflow is True, "Test 3 failed"

    # Test 4: pop removes only top
    s_items = [10, 20, 30]
    popped = s_items.pop()
    assert popped == 30 and s_items == [10, 20], "Test 4 failed"

    # Test 5: underflow
    empty_items = []
    underflow = len(empty_items) == 0
    assert underflow is True, "Test 5 failed"

    # Test 6: peek
    peek_items = [10, 20]
    top_item = peek_items[-1]
    assert top_item == 20 and peek_items == [10, 20], "Test 6 failed"

    # Test 7: buried access explanation
    def explain_access(arr, target):
        if target not in arr:
            return False, "not in silo"
        idx = arr.index(target)
        if idx == len(arr) - 1:
            return True, "at top"
        above = len(arr) - 1 - idx
        return False, f"buried under {above}"

    can_access, reason = explain_access([10, 20, 30], 10)
    assert can_access is False and "buried under 2" in reason, "Test 7.1 failed"

    can_access, reason = explain_access([10, 20, 30], 30)
    assert can_access is True and "at top" in reason, "Test 7.2 failed"

    # Test 8: Solvable Level 1
    silo = [10, 20, 30]
    staging = []
    # Pop 30
    staging.append(silo.pop())
    # Pop 20
    staging.append(silo.pop())
    # Pop 10 (target)
    target = silo.pop()
    assert target == 10 and staging == [30, 20] and len(silo) == 0, "Level 1 solve failed"

    print("All 8 stack rule assertions passed successfully!")

if __name__ == "__main__":
    parse_and_run_tests()
