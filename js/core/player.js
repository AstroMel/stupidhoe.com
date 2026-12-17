import * as THREE from 'three';
import { slide } from './physics.js';
import { clamp, damp } from './util.js';
import { sfx } from './audio.js';

export class Player {
  constructor(G) {
    this.G = G;
    this.pos = new THREE.Vector3(); this.yaw = 0; this.pitch = 0;
    this.hp = 100; this.max = 100; this.r = 0.4; this.eye = 1.65;
    this.walk = G.B.game('player-walk'); this.run = G.B.game('player-run'); this.canRun = true;
    this.bob = 0; this.moving = 0; this.stepT = 0; this.recoil = 0;
    this.gun = this.#makeGun(); this.gun.visible = false;
    G.camera.add(this.gun);
  }
  #makeGun() {
    const B = this.G.B, g = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x20263a, roughness: 0.4, metalness: 0.7, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({ color: B.num('pulp-thule') });
    const add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    add(0.07, 0.1, 0.34, steel, 0, 0, 0); add(0.045, 0.05, 0.22, steel, 0, 0.03, -0.26);
    add(0.06, 0.16, 0.08, steel, 0, -0.11, 0.1); add(0.012, 0.012, 0.3, glow, 0.04, 0.02, -0.02);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), new THREE.MeshBasicMaterial({ color: B.num('pulp-ember'), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.flash.position.set(0, 0.03, -0.45); this.flash.visible = false; g.add(this.flash);
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0.0, 0.03, -0.4); g.add(this.muzzle);
    g.scale.setScalar(0.72); g.position.set(0.2, -0.19, -0.5); g.userData.base = g.position.clone();
    return g;
  }
  spawn(x, z, yaw = 0) { this.pos.set(x, 0, z); this.yaw = yaw; this.pitch = 0; this.hp = this.max; }
  dir(out = new THREE.Vector3()) { const c = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  eyePos(out = new THREE.Vector3()) { return out.set(this.pos.x, this.eye, this.pos.z); }
  kick() { this.recoil = 1; this.flash.visible = true; setTimeout(() => (this.flash.visible = false), 55); }

  update(dt, input, solids) {
    const sens = 0.0022, key = 1.9 * dt;
    this.yaw -= input.dx * sens + ((input.key('ArrowLeft') ? 1 : 0) - (input.key('ArrowRight') ? 1 : 0)) * key;
    this.pitch = clamp(this.pitch - input.dy * sens + ((input.key('ArrowUp') ? 1 : 0) - (input.key('ArrowDown') ? 1 : 0)) * key, -1.25, 1.25);
    const a = input.axes(), sp = (this.canRun && (input.key('ShiftLeft') || input.key('ShiftRight')) ? this.run : this.walk);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const vx = (fx * a.y + rx * a.x) * sp, vz = (fz * a.y + rz * a.x) * sp;
    slide(this.pos, vx * dt, vz * dt, this.r, solids);
    const spd = Math.hypot(vx, vz); this.moving = damp(this.moving, spd > 0.1 ? 1 : 0, 10, dt);
    this.bob += dt * (6 + spd * 0.9) * (spd > 0.1 ? 1 : 0);
    this.stepT -= dt * spd; if (this.stepT <= 0 && spd > 0.1) { sfx.step(); this.stepT = 1.7; }
    this.recoil = Math.max(0, this.recoil - dt * 9);
  }
  /** apply to camera + viewmodel */
  sync(camera) {
    const by = Math.sin(this.bob) * 0.045 * this.moving, bx = Math.cos(this.bob * 0.5) * 0.03 * this.moving;
    camera.position.set(this.pos.x + bx * Math.cos(this.yaw), this.eye + by, this.pos.z - bx * Math.sin(this.yaw));
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const b = this.gun.userData.base;
    this.gun.position.set(b.x - bx * 0.5, b.y + by * 0.5 - this.recoil * 0.015, b.z + this.recoil * 0.1);
    this.gun.rotation.x = this.recoil * 0.12;
  }
}
