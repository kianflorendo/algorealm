
import * as THREE from 'three';

function createPegLabelTexture(letter: string, name: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 96;

  const context = canvas.getContext('2d');
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  const inset = 3;
  const radius = 13;
  context.beginPath();
  context.moveTo(inset + radius, inset);
  context.lineTo(canvas.width - inset - radius, inset);
  context.quadraticCurveTo(canvas.width - inset, inset, canvas.width - inset, inset + radius);
  context.lineTo(canvas.width - inset, canvas.height - inset - radius);
  context.quadraticCurveTo(canvas.width - inset, canvas.height - inset, canvas.width - inset - radius, canvas.height - inset);
  context.lineTo(inset + radius, canvas.height - inset);
  context.quadraticCurveTo(inset, canvas.height - inset, inset, canvas.height - inset - radius);
  context.lineTo(inset, inset + radius);
  context.quadraticCurveTo(inset, inset, inset + radius, inset);
  context.closePath();
  context.fillStyle = '#10091d';
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = 'rgba(48, 192, 183, 0.7)';
  context.stroke();

  context.fillStyle = '#30c0b7';
  context.fillRect(15, 17, 5, 62);

  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.font = '700 60px Arial, sans-serif';
  context.fillStyle = '#55e9da';
  context.fillText(letter, 43, 48);

  context.fillStyle = 'rgba(161, 114, 191, 0.55)';
  context.fillRect(124, 22, 2, 52);

  context.font = '600 42px Arial, sans-serif';
  context.fillStyle = '#e6d9ed';
  context.fillText(name, 151, 48);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function addPegLabels(platform: THREE.Group): void {
  const labels = [
    { letter: 'A', name: 'Source', x: -3 },
    { letter: 'B', name: 'Helper', x: 0 },
    { letter: 'C', name: 'Destination', x: 3 },
  ];

  for (const { letter, name, x } of labels) {
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.3),
      new THREE.MeshBasicMaterial({
        map: createPegLabelTexture(letter, name),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );

    label.name = `peg-label-${letter.toLowerCase()}`;
    label.position.set(x, -0.15, 1.681);
    platform.add(label);
  }
}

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

  // Keep role labels on the plate's front face so they move with the board.
  addPegLabels(platform);

  return platform;
}
