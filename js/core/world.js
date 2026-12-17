import * as THREE from 'three';

/** Scene-graph owner for one act: materials, solids, lights, easy disposal. */
export class World {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.solids = [];
    this.mats = new Map();
    this.tickers = [];
  }
  mat(color, { emissive = 0x000000, ei = 0, rough = 0.92, metal = 0, flat = true, transparent = false, opacity = 1, side } = {}) {
    const key = [color, emissive, ei, rough, metal, flat, transparent, opacity, side].join('|');
    let m = this.mats.get(key);
    if (!m) {
      const o = { color, emissive, emissiveIntensity: ei, roughness: rough, metalness: metal, flatShading: flat, transparent, opacity };
      if (side !== undefined) o.side = side;
      m = new THREE.MeshStandardMaterial(o);
      this.mats.set(key, m);
    }
    return m;
  }
  /** Centre-x/z box standing on y0. */
  box(cx, y0, cz, w, h, d, mat, { solid = true, parent = this.root } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(cx, y0 + h / 2, cz);
    parent.add(m);
    if (solid) m.userData.solid = this.addSolid(cx - w / 2, cx + w / 2, y0, y0 + h, cz - d / 2, cz + d / 2);
    return m;
  }
  cyl(cx, y0, cz, r, h, mat, { solid = true, seg = 12, parent = this.root } = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
    m.position.set(cx, y0 + h / 2, cz);
    parent.add(m);
    if (solid) m.userData.solid = this.addSolid(cx - r, cx + r, y0, y0 + h, cz - r, cz + r);
    return m;
  }
  addSolid(x0, x1, y0, y1, z0, z1) { const s = { x0, x1, y0, y1, z0, z1 }; this.solids.push(s); return s; }
  light(color, intensity, dist, x, y, z) {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y, z); this.root.add(l); return l;
  }
  dispose() {
    this.root.traverse((o) => {
      o.geometry?.dispose?.();
      const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose(); });
    });
    this.scene.remove(this.root);
    this.solids.length = 0; this.tickers.length = 0;
  }
}

/** Tiny canvas-texture helper. draw(ctx,w,h). */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
