// BST rules: duplicates are rejected. Two-child deletion uses the in-order successor.

export type BstNode = { value: number; left: BstNode | null; right: BstNode | null };

export type BstResult = {
  root: BstNode | null;
  accepted: boolean;
  message: string;
  steps: string[];
  path: number[]; // values visited, for highlighting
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

  function go(node: BstNode | null): BstNode | null {
    if (node === null) {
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
      return { ...node, left: go(node.left) };
    }
    steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
    return { ...node, right: go(node.right) };
  }

  const next = go(root);
  if (duplicate) {
    return { root, accepted: false, message: `${value} is already in the tree. A BST holds each value once.`, steps, path };
  }
  return { root: next, accepted: true, message: `${value} was inserted.`, steps, path };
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
  while (node !== null) {
    path.push(node.value);
    if (value === node.value) {
      steps.push(`${value} equals ${node.value}. Found it!`);
      return { root, accepted: true, message: `${value} is in the tree.`, steps, path };
    }
    if (value < node.value) {
      steps.push(`Is ${value} < ${node.value}? Yes, go left. The right side is ruled out.`);
      node = node.left;
    } else {
      steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
      node = node.right;
    }
  }
  steps.push('Reached an empty spot. Nothing is left to check.');
  return { root, accepted: false, message: `${value} is not in the tree.`, steps, path };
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

  function go(node: BstNode | null): BstNode | null {
    if (node === null) {
      steps.push(`Reached an empty spot. ${value} is not in the tree.`);
      return null;
    }
    path.push(node.value);
    if (value < node.value) {
      steps.push(`Is ${value} < ${node.value}? Yes, go left. The right side is ruled out.`);
      return { ...node, left: go(node.left) };
    }
    if (value > node.value) {
      steps.push(`Is ${value} > ${node.value}? Yes, go right. The left side is ruled out.`);
      return { ...node, right: go(node.right) };
    }
    found = true;
    if (!node.left && !node.right) {
      steps.push(`Found ${value}. It is a leaf (no children), so it is simply removed.`);
      return null;
    }
    if (!node.left || !node.right) {
      const child = (node.left ?? node.right) as BstNode;
      steps.push(`Found ${value}. It has one child (${child.value}), which takes its place.`);
      return child;
    }
    const successor = minNode(node.right);
    steps.push(
      `Found ${value} with two children. Its in-order successor is ${successor.value} (the smallest value on the right). ${successor.value} replaces ${value}.`,
    );
    return { value: successor.value, left: node.left, right: removeMin(node.right) };
  }

  const next = go(root);
  if (!found) {
    return { root, accepted: false, message: `${value} is not in the tree, so nothing was deleted.`, steps, path };
  }
  return { root: next, accepted: true, message: `${value} was deleted.`, steps, path };
}

export function inorder(root: BstNode | null): number[] {
  return root ? [...inorder(root.left), root.value, ...inorder(root.right)] : [];
}
