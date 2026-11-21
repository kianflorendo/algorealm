
import * as THREE from 'three';

/**
 * Creates the main lighting for the Energy Core
 * Tower of Hanoi scene.
 *
 * Preserves the original lighting:
 * - Ambient purple-blue illumination
 * - White directional key light
 * - Cyan point light
 * - Purple point light
 *
 * Reactor-specific lighting remains managed
 * by createPegBase.ts.
 */
export default function createSceneLighting(
  scene: THREE.Scene,
): void {
  /*
   * Ambient lighting
   */
  const ambient = new THREE.AmbientLight(
    0xaaaaff,
    1.7,
  );

  scene.add(ambient);

  /*
   * White directional key light
   */
  const keyLight = new THREE.DirectionalLight(
    0xffffff,
    2.4,
  );

  keyLight.position.set(-4, 9, 7);
  scene.add(keyLight);

  /*
   * Cyan chamber lighting
   */
  const cyanLight = new THREE.PointLight(
    0x30c0b7,
    23,
    17,
  );

  cyanLight.position.set(-4, 3.5, 3);
  scene.add(cyanLight);

  /*
   * Purple chamber lighting
   */
  const purpleLight = new THREE.PointLight(
    0xaf54ff,
    22,
    17,
  );

  purpleLight.position.set(4, 4, -2);
  scene.add(purpleLight);
}
