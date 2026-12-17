import * as THREE from 'three';

/** Additive particle pool: dust bursts, sparks. One draw call for all. */
export class Dust {
  constructor(scene, N = 3000) {
    this.N = N; this.i = 0;
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N);
    this.base = new Float32Array(N * 3);
    this.pos.fill(-999);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    this.points.frustumCulled = false; scene.add(this.points); this.scene = scene;
  }
  burst(x, y, z, n, color, { spread = 1.2, up = 1.6, life = 1.3, radius = 0.3 } = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.i; this.i = (this.i + 1) % this.N; const j = i * 3;
      this.pos[j] = x + (Math.random() - 0.5) * radius * 2; this.pos[j + 1] = y + (Math.random() - 0.5) * radius * 3; this.pos[j + 2] = z + (Math.random() - 0.5) * radius * 2;
      this.vel[j] = (Math.random() - 0.5) * spread; this.vel[j + 1] = Math.random() * up; this.vel[j + 2] = (Math.random() - 0.5) * spread;
      this.life[i] = this.max[i] = life * (0.5 + Math.random() * 0.7);
      this.base[j] = c.r; this.base[j + 1] = c.g; this.base[j + 2] = c.b;
    }
  }
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3;
      this.life[i] -= dt; const f = Math.max(0, this.life[i] / this.max[i]);
      this.vel[j + 1] += 0.35 * dt; this.vel[j] *= 0.985; this.vel[j + 2] *= 0.985;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
      if (this.life[i] <= 0) { this.pos[j + 1] = -999; this.col[j] = this.col[j + 1] = this.col[j + 2] = 0; }
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.points); this.points.geometry.dispose(); this.points.material.dispose(); }
}

/** Rain: streaks that follow the player. */
export class Rain {
  constructor(scene, color, N = 1400, box = 34) {
    this.N = N; this.box = box;
    this.p = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) this.reset(i, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }));
    this.lines.frustumCulled = false; scene.add(this.lines); this.scene = scene; this.on = true;
  }
  reset(i, init, cx = 0, cz = 0) {
    const j = i * 6, b = this.box, x = cx + (Math.random() - 0.5) * b, z = cz + (Math.random() - 0.5) * b, y = init ? Math.random() * 16 : 14 + Math.random() * 4;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.p[j + 3] = x - 0.12; this.p[j + 4] = y + 0.7; this.p[j + 5] = z;
  }
  update(dt, cx, cz) {
    const v = 22 * dt;
    for (let i = 0; i < this.N; i++) {
      const j = i * 6;
      if (!this.on) { this.p[j + 1] = this.p[j + 4] = -50; continue; }
      this.p[j + 1] -= v; this.p[j + 4] -= v; this.p[j] -= 1.6 * dt; this.p[j + 3] -= 1.6 * dt;
      if (this.p[j + 1] < 0 || Math.abs(this.p[j] - cx) > this.box / 2 || Math.abs(this.p[j + 2] - cz) > this.box / 2) this.reset(i, false, cx, cz);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.lines); this.lines.geometry.dispose(); this.lines.material.dispose(); }
}

/** Expanding additive shell: the medallion pulse. */
export class Pulse {
  constructor(scene, color) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }));
    this.mesh.visible = false; scene.add(this.mesh); this.t = -1; this.scene = scene; this.R = 13;
  }
  fire(x, y, z) { this.mesh.position.set(x, y, z); this.t = 0; this.mesh.visible = true; }
  update(dt) {
    if (this.t < 0) return; this.t += dt;
    const k = this.t / 0.7; if (k >= 1) { this.t = -1; this.mesh.visible = false; return; }
    this.mesh.scale.setScalar(0.5 + k * this.R); this.mesh.material.opacity = 0.55 * (1 - k);
  }
  /** current radius, for kill timing */
  get radius() { return this.t < 0 ? 0 : 0.5 + (this.t / 0.7) * this.R; }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
