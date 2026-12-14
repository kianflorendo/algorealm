// BST rules: duplicates are rejected. Two-child deletion uses the in-order successor.

export type BstNode = { value: number; left: BstNode | null; right: BstNode | null };

export type BstTerminal = { parentValue: number; side: 'left' | 'right' };

export type BstResult = {
  root: BstNode | null;
  accepted: boolean;
  message: string;
  steps: string[];
  path: number[]; // values visited, for highlighting
  /** Last occupied node and branch for an insertion or a search/delete that reaches an empty child. */
  terminal?: BstTerminal;
  deletionCase?: 'leaf' | 'one-child' | 'two-children' | 'missing';
  /** Values visited while finding the in-order successor, excluding the node being deleted. */
  successorPath?: number[];
  successorValue?: number;
};

export function insert(root: BstNode | null, value: number): BstResult {
  if (!Number.isFinite(value)) {
    return {
      root,
      accepted: false,
      message: 'Enter a valid finite number to insert.',
      steps: [],
      path: [],
    };
  }
  const steps: string[] = [];
  const path: number[] = [];
  let duplicate = false;
  let terminal: BstTerminal | undefined;

  function go(node: BstNode | null, parentValue?: number, side?: 'left' | 'right'): BstNode | null {
    if (node === null) {
      if (parentValue !== undefined && side) terminal = { parentValue, side };
      steps.push(`Empty spot found. ${value} is placed here.`);
      return { value, left: null, right: null };
    }
    path.push(node.value);
    if (value === node.value) {
      duplicate = true;
      steps.push(`${value} equals ${node.value}. Duplicates are not allowed.`);
      return node;
    }
    if (value < node.value) {
      steps.push(`Is ${value} < ${node.value}? Yes, go left. The right side is ruled out.`);
      return { ...node, left: go(node.left, node.value, 'left') };
    }
    steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
    return { ...node, right: go(node.right, node.value, 'right') };
  }

  const next = go(root);
  if (duplicate) {
    return { root, accepted: false, message: `${value} is already in the tree. A BST holds each value once.`, steps, path };
  }
  return { root: next, accepted: true, message: `${value} was inserted.`, steps, path, terminal };
}

export function search(root: BstNode | null, value: number): BstResult {
  if (!Number.isFinite(value)) {
    return {
      root,
      accepted: false,
      message: 'Enter a valid finite number to search.',
      steps: [],
      path: [],
    };
  }
  const steps: string[] = [];
  const path: number[] = [];
  let node = root;
  let terminal: BstTerminal | undefined;
  let parentValue: number | undefined;
  let side: 'left' | 'right' | undefined;
  while (node !== null) {
    path.push(node.value);
    if (value === node.value) {
      steps.push(`${value} equals ${node.value}. Found it!`);
      return { root, accepted: true, message: `${value} is in the tree.`, steps, path };
    }
    if (value < node.value) {
      steps.push(`Is ${value} < ${node.value}? Yes, go left. The right side is ruled out.`);
      parentValue = node.value;
      side = 'left';
      node = node.left;
    } else {
      steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
      parentValue = node.value;
      side = 'right';
      node = node.right;
    }
  }
  steps.push('Reached an empty spot. Nothing is left to check.');
  if (parentValue !== undefined && side) terminal = { parentValue, side };
  return { root, accepted: false, message: `${value} is not in the tree.`, steps, path, terminal };
}

const removeMin = (n: BstNode): BstNode | null =>
  n.left ? { ...n, left: removeMin(n.left) } : n.right;
const minNode = (n: BstNode): BstNode => (n.left ? minNode(n.left) : n);

export function remove(root: BstNode | null, value: number): BstResult {
  if (!Number.isFinite(value)) {
    return {
      root,
      accepted: false,
      message: 'Enter a valid finite number to delete.',
      steps: [],
      path: [],
    };
  }
  const steps: string[] = [];
  const path: number[] = [];
  let found = false;
  let terminal: BstTerminal | undefined;
  let deletionCase: BstResult['deletionCase'];
  let successorPath: number[] | undefined;
  let successorValue: number | undefined;

  function go(node: BstNode | null, parentValue?: number, side?: 'left' | 'right'): BstNode | null {
    if (node === null) {
      if (parentValue !== undefined && side) terminal = { parentValue, side };
      steps.push(`Reached an empty spot. ${value} is not in the tree.`);
      return null;
    }
    path.push(node.value);
    if (value < node.value) {
      steps.push(`Is ${value} < ${node.value}? Yes, go left. The right side is ruled out.`);
      return { ...node, left: go(node.left, node.value, 'left') };
    }
    if (value > node.value) {
      steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
      return { ...node, right: go(node.right, node.value, 'right') };
    }
    found = true;
    if (!node.left && !node.right) {
      deletionCase = 'leaf';
      steps.push(`Found ${value}. It is a leaf (no children), so it is simply removed.`);
      return null;
    }
    if (!node.left || !node.right) {
      deletionCase = 'one-child';
      const child = (node.left ?? node.right) as BstNode;
      steps.push(`Found ${value}. It has one child (${child.value}), which takes its place.`);
      return child;
    }
    const successor = minNode(node.right);
    deletionCase = 'two-children';
    successorValue = successor.value;
    successorPath = [node.right.value];
    let successorCursor = node.right;
    while (successorCursor.left) {
      successorCursor = successorCursor.left;
      successorPath.push(successorCursor.value);
    }
    steps.push(
      `Found ${value} with two children. Its in-order successor is ${successor.value} (the smallest value on the right). ${successor.value} replaces ${value}.`,
    );
    return { value: successor.value, left: node.left, right: removeMin(node.right) };
  }

  const next = go(root);
  if (!found) {
    return { root, accepted: false, message: `${value} is not in the tree, so nothing was deleted.`, steps, path, terminal, deletionCase: 'missing' };
  }
  return { root: next, accepted: true, message: `${value} was deleted.`, steps, path, deletionCase, successorPath, successorValue };
}

export function inorder(root: BstNode | null): number[] {
  return root ? [...inorder(root.left), root.value, ...inorder(root.right)] : [];
}
