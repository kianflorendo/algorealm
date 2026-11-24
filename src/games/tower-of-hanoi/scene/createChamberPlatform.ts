
import * as THREE from 'three';

/**
 * Creates the main chamber platform for
 * the Energy Core Tower of Hanoi scene.
 *
 * The reactor bases and peg posts are
 * added to this group separately.
 *
 * Preserves the original platform geometry,
 * materials, colors, and positioning.
 */
export default function createChamberPlatform(): THREE.Group {
  const platform = new THREE.Group();

  /*
   * Main purple platform body.
   */
  const platformBody = new THREE.Mesh(
    new THREE.BoxGeometry(
      11.2,
      0.38,
      3.3,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x24133e,
      metalness: 0.55,
      roughness: 0.34,
    }),
  );

  platformBody.position.y = -0.12;
  platform.add(platformBody);

  /*
   * Cyan front edge.
   */
  const frontEdge = new THREE.Mesh(
    new THREE.BoxGeometry(
      11.2,
      0.055,
      0.055,
    ),
    new THREE.MeshBasicMaterial({
      color: 0x498099,
    }),
  );

  frontEdge.position.set(
    0,
    0.05,
    1.65,
  );

  platform.add(frontEdge);

  /*
   * Magenta rear edge.
   */
  const rearEdge = new THREE.Mesh(
    new THREE.BoxGeometry(
      11.2,
      0.055,
      0.055,
    ),
    new THREE.MeshBasicMaterial({
      color: 0x852467,
    }),
  );

  rearEdge.position.set(
    0,
    0.05,
    -1.65,
  );

  platform.add(rearEdge);

  return platform;
}
