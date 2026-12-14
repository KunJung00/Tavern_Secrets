import { THREE } from './assets.js';
import { AZIMUTH, BOUNDS, UPPER } from '../core/layout.js';

// Fixed isometric camera that always fits the whole tavern.
export class CameraController {
  constructor() {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
    const elev = 42 * Math.PI / 180;
    this.camera.position.set(Math.sin(AZIMUTH) * Math.cos(elev), Math.sin(elev), Math.cos(AZIMUTH) * Math.cos(elev)).multiplyScalar(90);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld(true);
    this.box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    const inv = this.camera.matrixWorldInverse;
    const corners = [];
    for (const x of [BOUNDS.x0 - 0.8, BOUNDS.x1 + 0.8]) {
      corners.push([x, -1.6, BOUNDS.z1 + 1], [x, 0, BOUNDS.z0], [x, x > 0 ? UPPER.y + 3 : 4.6, BOUNDS.z0]);
    }
    for (const c of corners) {
      const v = new THREE.Vector3(...c).applyMatrix4(inv);
      this.box.x0 = Math.min(this.box.x0, v.x); this.box.x1 = Math.max(this.box.x1, v.x);
      this.box.y0 = Math.min(this.box.y0, v.y); this.box.y1 = Math.max(this.box.y1, v.y);
    }
  }
  resize(width, height, topPad = 20, bottomPad = 50, leftPad = 0) {
    const b = this.box;
    const scale = Math.max((b.x1 - b.x0) / Math.max(100, width - leftPad), (b.y1 - b.y0) / Math.max(100, height - topPad - bottomPad));
    const cx = (b.x0 + b.x1) / 2 - leftPad / 2 * scale, cy = (b.y0 + b.y1) / 2 + (topPad - bottomPad) / 2 * scale;
    Object.assign(this.camera, { left: cx - width * scale / 2, right: cx + width * scale / 2, top: cy + height * scale / 2, bottom: cy - height * scale / 2 });
    this.camera.updateProjectionMatrix();
  }
  toScreen(x, y, z, width, height) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height };
  }
}
