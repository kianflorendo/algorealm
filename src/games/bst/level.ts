import { remove, type BstNode } from './bst.ts';

export type BstTaskKind = 'insert' | 'search' | 'delete';
export type BstLevelTask = {
  kind: BstTaskKind;
  value: number;
  text: string;
  hint: string;
};

export const BST_LEVEL_TASKS: BstLevelTask[] = [
  { kind: 'insert', value: 45, text: 'Insert 45', hint: 'Start at the root. Go left when the number is smaller and right when it is larger, until you reach an empty spot.' },
  { kind: 'search', value: 60, text: 'Search for 60', hint: 'Compare 60 with the root, then follow one branch at a time. Watch which side gets ruled out.' },
  { kind: 'search', value: 55, text: 'Search for 55 (it is not in the tree)', hint: 'Keep comparing until you reach an empty spot. That is how a search proves a number is missing.' },
  { kind: 'delete', value: 20, text: 'Delete 20 (a leaf with no children)', hint: 'A leaf can simply be removed.' },
  { kind: 'delete', value: 40, text: 'Delete 40 (it now has one child)', hint: 'A node with one child is replaced by that child.' },
  { kind: 'delete', value: 50, text: 'Delete 50 (the root, with two children)', hint: 'With two children, the node is replaced by its in-order successor: the smallest value in its right subtree.' },
];

export function getBstMutationBlock(
  root: BstNode | null,
  taskIndex: number,
  kind: BstTaskKind,
  targetValue: number,
): string | null {
  if (kind === 'search') return null;

  const pendingTasks = BST_LEVEL_TASKS.slice(taskIndex);
  const futureTasks = BST_LEVEL_TASKS.slice(taskIndex + 1);
  if (kind === 'insert') {
    const reservedMissing = pendingTasks.find(
      (task) => task.kind === 'search' && task.value === targetValue && targetValue === 55,
    );
    if (reservedMissing) {
      return `Keep ${targetValue} out of the tree for now—Task ${BST_LEVEL_TASKS.indexOf(reservedMissing) + 1} asks you to search for a missing number.`;
    }
  }

  if (kind === 'delete') {
    if (targetValue === 45 && futureTasks.some((task) => task.kind === 'delete' && task.value === 40)) {
      return 'Keep 45 in the tree until Task 5 so node 40 still has one child to replace it.';
    }

    const rootDeletionPending = pendingTasks.some((task) => task.kind === 'delete' && task.value === 50);
    if (rootDeletionPending && root?.value === 50) {
      const afterDelete = remove(root, targetValue);
      if (afterDelete.accepted && afterDelete.root?.value === 50 &&
        (afterDelete.root.left === null || afterDelete.root.right === null)) {
        return `Keep ${targetValue} in the tree until Task 6 deletes root 50 with two children.`;
      }
    }

    const futureNeeded = futureTasks.find(
      (task) => task.value === targetValue && (task.kind === 'delete' || task.value === 60),
    );
    if (futureNeeded) {
      return `Keep ${targetValue} in the tree—it is needed for Task ${BST_LEVEL_TASKS.indexOf(futureNeeded) + 1} (${futureNeeded.text}).`;
    }

    if (targetValue === 50 && taskIndex === BST_LEVEL_TASKS.length - 1 &&
      (root?.value !== 50 || root.left === null || root.right === null)) {
      return 'Task 6 needs root 50 to have both a left and right child. Undo the change that removed one of its branches, then try again.';
    }
  }

  return null;
}

export function isBstTaskSatisfied(
  rootBeforeAction: BstNode | null,
  taskIndex: number,
  kind: BstTaskKind,
  value: number,
  accepted: boolean,
): boolean {
  const task = BST_LEVEL_TASKS[taskIndex];
  if (!task || task.kind !== kind || task.value !== value) return false;
  if (task.kind === 'search' && task.value === 55) return !accepted;
  if (task.kind === 'delete' && task.value === 50) {
    return accepted && rootBeforeAction?.value === 50 && rootBeforeAction.left !== null && rootBeforeAction.right !== null;
  }
  return accepted;
}
