
export type TreeNode = {
  id: string;
  left: TreeNode | null;
  right: TreeNode | null;
};

export type TraversalMode =
  | 'pre-order'
  | 'in-order'
  | 'post-order'
  | 'level-order';

export type TreeValidationResult = {
  valid: boolean;
  message: string;
};

export function validateTree(
  root: TreeNode | null,
): TreeValidationResult {
  const visited = new Set<TreeNode>();
  const ids = new Set<string>();

  function visit(node: TreeNode | null): boolean {
    if (node === null) {
      return true;
    }

    if (visited.has(node)) {
      return false;
    }

    visited.add(node);

    if (typeof node.id !== 'string' || node.id.length === 0) {
      return false;
    }

    if (ids.has(node.id)) {
      return false;
    }

    ids.add(node.id);

    if (
      !Object.prototype.hasOwnProperty.call(node, 'left') ||
      !Object.prototype.hasOwnProperty.call(node, 'right')
    ) {
      return false;
    }

    if (
      node.left === undefined ||
      node.right === undefined
    ) {
      return false;
    }

    return visit(node.left) && visit(node.right);
  }

  const valid = visit(root);

  return {
    valid,
    message: valid
      ? 'Valid binary tree.'
      : 'Invalid binary tree: check node IDs, child links, cycles, or shared nodes.',
  };
}

export function preOrder(root: TreeNode | null): string[] {
  if (!root) {
    return [];
  }

  return [
    root.id,
    ...preOrder(root.left),
    ...preOrder(root.right),
  ];
}

export function inOrder(root: TreeNode | null): string[] {
  if (!root) {
    return [];
  }

  return [
    ...inOrder(root.left),
    root.id,
    ...inOrder(root.right),
  ];
}

export function postOrder(root: TreeNode | null): string[] {
  if (!root) {
    return [];
  }

  return [
    ...postOrder(root.left),
    ...postOrder(root.right),
    root.id,
  ];
}

export function levelOrder(root: TreeNode | null): string[] {
  if (!root) {
    return [];
  }

  const result: string[] = [];
  const queue: TreeNode[] = [root];

  for (let index = 0; index < queue.length; index++) {
    const node = queue[index];

    result.push(node.id);

    if (node.left) {
      queue.push(node.left);
    }

    if (node.right) {
      queue.push(node.right);
    }
  }

  return result;
}

export function getTraversalOrder(
  root: TreeNode | null,
  mode: TraversalMode,
): string[] {
  switch (mode) {
    case 'pre-order':
      return preOrder(root);

    case 'in-order':
      return inOrder(root);

    case 'post-order':
      return postOrder(root);

    case 'level-order':
      return levelOrder(root);
  }
}
