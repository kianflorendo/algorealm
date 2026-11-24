
import * as THREE from 'three';
import type { PegId } from '../hanoi.ts';

type PegInteractionsOptions = {
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  diskGroup: THREE.Group;
  pegBases: Map<PegId, THREE.Group>;
  pegPosts: Map<PegId, THREE.Mesh>;
  getOnPegClick: () => ((peg: PegId) => void) | undefined;
};

const PEG_IDS: PegId[] = ['A', 'B', 'C'];

const DRAG_THRESHOLD = 10;

/**
 * Sets up Three.js raycasting and pointer interactions.
 *
 * Allows players to click:
 * - Energy disks
 * - Reactor bases
 * - Peg posts
 *
 * Returns a cleanup function that removes every
 * pointer listener when the scene is destroyed.
 */
export default function createPegInteractions({
  canvas,
  camera,
  diskGroup,
  pegBases,
  pegPosts,
  getOnPegClick,
}: PegInteractionsOptions): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function findPegAtPoint(
    clientX: number,
    clientY: number,
  ): PegId | null {
    if (!getOnPegClick()) {
      return null;
    }

    const bounds = canvas.getBoundingClientRect();

    if (bounds.width <= 0 || bounds.height <= 0) {
      return null;
    }

    pointer.x =
      ((clientX - bounds.left) / bounds.width) * 2 - 1;

    pointer.y =
      -((clientY - bounds.top) / bounds.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    /*
     * Check energy disks first.
     *
     * Their wide hit targets take priority
     * over reactor bases and posts.
     */
    const diskHits = raycaster.intersectObjects(
      diskGroup.children,
      true,
    );

    if (diskHits.length > 0) {
      let object: THREE.Object3D | null =
        diskHits[0].object;

      while (object && object.parent !== diskGroup) {
        object = object.parent;
      }

      if (object) {
        const peg = object.userData.peg as
          | PegId
          | undefined;

        if (peg && PEG_IDS.includes(peg)) {
          return peg;
        }
      }
    }

    /*
     * Check reactor bases.
     *
     * Empty pegs must remain selectable
     * as destinations.
     */
    for (const peg of PEG_IDS) {
      const base = pegBases.get(peg);

      if (
        base &&
        raycaster.intersectObject(base, true).length > 0
      ) {
        return peg;
      }
    }

    /*
     * Check peg posts last.
     *
     * Posts remain clickable even when
     * their peg contains no disks.
     */
    const postMeshes = PEG_IDS.flatMap((peg) => {
      const post = pegPosts.get(peg);
      return post ? [post] : [];
    });

    const postHits = raycaster.intersectObjects(
      postMeshes,
      false,
    );

    if (postHits.length > 0) {
      for (const peg of PEG_IDS) {
        if (pegPosts.get(peg) === postHits[0].object) {
          return peg;
        }
      }
    }

    return null;
  }

  /*
   * Remember where the pointer first touched
   * the canvas, so dragging is not treated
   * as selecting a peg.
   */
  let pointerStart:
    | {
        id: number;
        x: number;
        y: number;
      }
    | null = null;

  function handlePointerDown(event: PointerEvent): void {
    if (!getOnPegClick()) {
      return;
    }

    if (
      event.pointerType === 'mouse' &&
      event.button !== 0
    ) {
      return;
    }

    pointerStart = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  }

  function handlePointerUp(event: PointerEvent): void {
    if (!pointerStart) {
      return;
    }

    if (pointerStart.id !== event.pointerId) {
      return;
    }

    const distance = Math.hypot(
      event.clientX - pointerStart.x,
      event.clientY - pointerStart.y,
    );

    pointerStart = null;

    if (distance > DRAG_THRESHOLD) {
      return;
    }

    const peg = findPegAtPoint(
      event.clientX,
      event.clientY,
    );

    if (peg) {
      getOnPegClick()?.(peg);
    }
  }

  function handlePointerCancel(): void {
    pointerStart = null;
  }

  function handlePointerMove(event: PointerEvent): void {
    if (!getOnPegClick()) {
      canvas.style.cursor = 'default';
      return;
    }

    if (event.pointerType === 'touch') {
      return;
    }

    const peg = findPegAtPoint(
      event.clientX,
      event.clientY,
    );

    canvas.style.cursor = peg ? 'pointer' : 'default';
  }

  function handlePointerLeave(): void {
    pointerStart = null;
    canvas.style.cursor = 'default';
  }

  canvas.addEventListener(
    'pointerdown',
    handlePointerDown,
  );

  canvas.addEventListener(
    'pointerup',
    handlePointerUp,
  );

  canvas.addEventListener(
    'pointermove',
    handlePointerMove,
  );

  canvas.addEventListener(
    'pointercancel',
    handlePointerCancel,
  );

  canvas.addEventListener(
    'pointerleave',
    handlePointerLeave,
  );

  /*
   * Called by TowerOfHanoiScene when unmounting.
   * Ensures no pointer event listeners remain.
   */
  return () => {
    canvas.removeEventListener(
      'pointerdown',
      handlePointerDown,
    );

    canvas.removeEventListener(
      'pointerup',
      handlePointerUp,
    );

    canvas.removeEventListener(
      'pointermove',
      handlePointerMove,
    );

    canvas.removeEventListener(
      'pointercancel',
      handlePointerCancel,
    );

    canvas.removeEventListener(
      'pointerleave',
      handlePointerLeave,
    );

    pointerStart = null;
    canvas.style.cursor = 'default';
  };
}
