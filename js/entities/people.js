import * as THREE from 'three';
import { slide, wallHit } from '../core/physics.js';
import { sfx } from '../core/audio.js';
import { clamp, rr } from '../core/util.js';

/**
 * Low-poly person built from boxes. Front faces -Z (yaw 0), same as the camera.
 * o.coils: Tesla-coil grafts + glowing eyes (the 'augmented' look). Without them it is just a man in a coat:
 * that is the whole point of Act II.
 */
export function buildPerson(world, B, o = {}) {
  const { coat = B.num('pulp-slate'), trim = 0x151827, skin = 0xc9a98a, coils = false, hat = true, lantern = false } = o;
  const M = (c, opt) => world.mat(c, opt);
  const g = new THREE.Group(), parts = {};
  const mk = (w, h, d, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.14 * s, 0.85, 0); g.add(leg); mk(0.22, 0.85, 0.24, M(trim), 0, -0.425, 0, leg); parts[s < 0 ? 'legL' : 'legR'] = leg;
    const arm = new THREE.Group(); arm.position.set(0.38 * s, 1.5, 0); g.add(arm); mk(0.14, 0.62, 0.16, M(coat), 0, -0.3, 0, arm); mk(0.12, 0.12, 0.12, M(skin), 0, -0.66, 0, arm); parts[s < 0 ? 'armL' : 'armR'] = arm;
  }
  mk(0.58, 0.7, 0.32, M(coat), 0, 1.2, 0); mk(0.64, 0.38, 0.36, M(coat), 0, 0.78, 0);
  mk(0.26, 0.28, 0.26, M(skin), 0, 1.68, 0); parts.head = g.children[g.children.length - 1];
  if (hat) { mk(0.3, 0.12, 0.3, M(trim), 0, 1.85, 0); mk(0.32, 0.03, 0.36, M(trim), 0, 1.79, -0.03); }
  mk(0.06, 0.1, 0.3, M(0x0c0e18, { metal: 0.6, rough: 0.4 }), 0, -0.66, -0.14, parts.armR);
  parts.glow = [];
  if (coils) {
    const gm = new THREE.MeshStandardMaterial({ color: B.num('pulp-thule'), emissive: B.num('pulp-thule'), emissiveIntensity: 2.6, flatShading: true });
    parts.eyeMat = new THREE.MeshStandardMaterial({ color: B.num('pulp-thule-glow'), emissive: B.num('pulp-thule-glow'), emissiveIntensity: 2.2 });
    for (const y of [1.0, 1.22, 1.44]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 5, 12), gm); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), gm); n.position.set(0.38 * s, 1.5, 0); g.add(n); mk(0.045, 0.04, 0.02, parts.eyeMat, 0.065 * s, 1.7, -0.135); }
    parts.glow.push(gm, parts.eyeMat);
  }
  if (lantern) {
    const lm = new THREE.MeshStandardMaterial({ color: B.num('pulp-sulfur'), emissive: B.num('pulp-sulfur'), emissiveIntensity: 2.4 });
    mk(0.14, 0.18, 0.14, lm, 0, -0.78, -0.12, parts.armL); mk(0.02, 0.2, 0.02, M(trim), 0, -0.62, -0.12, parts.armL); parts.glow.push(lm);
  }
  return { g, parts };
}

const _o = new THREE.Vector3(), _d = new THREE.Vector3();

/** Hostile 'augmented' soldier (Act I). */
export class Enemy {
  constructor(G, world, { x, z, yaw = 0, hp = 3, speed = 2.4, sense = 15 }) {
    this.G = G; this.world = world; this.hp = hp; this.speed = speed; this.sense = sense;
    this.pos = new THREE.Vector3(x, 0, z); this.yaw = yaw; this.alive = true; this.state = 'dormant';
    this.t = Math.random() * 20; this.cool = rr(0.8, 1.8); this.los = false; this.losT = 0; this.stride = 0; this.alertDelay = rr(0, 0.6);
    const p = buildPerson(world, G.B, { coils: true });
    this.g = p.g; this.parts = p.parts; world.root.add(this.g); this.g.position.copy(this.pos);
    this.eye = this.parts.eyeMat;
  }
  wake() { if (this.state === 'dormant') { this.state = 'hunt'; } }
  /** sphere centres for hit tests */
  head() { return _o.set(this.pos.x, 1.72, this.pos.z); }
  chest() { return _d.set(this.pos.x, 1.15, this.pos.z); }
  damage(n) { this.hp -= n; this.wake(); this.g.position.y = 0; if (this.eye) this.eye.emissiveIntensity = 6; if (this.hp <= 0) this.kill(); }
  kill(delay = 0) {
    if (!this.alive) return; this.alive = false;
    const G = this.G, doIt = () => {
      this.g.visible = false;
      G.fx.dust.burst(this.pos.x, 0.5, this.pos.z, 36, G.B.hex('pulp-thule'), { spread: 1.4, up: 1.4, life: 1.5, radius: 0.28 });
      G.fx.dust.burst(this.pos.x, 1.3, this.pos.z, 36, G.B.hex('pulp-bone'), { spread: 1.2, up: 1.8, life: 1.6, radius: 0.28 });
      G.fx.dust.burst(this.pos.x, 1.8, this.pos.z, 18, G.B.hex('pulp-thule-glow'), { spread: 0.8, up: 2.2, life: 1.3, radius: 0.16 });
      sfx.dust(); G.state.purged++; G.ui.setPurged(G.state.purged);
    };
    delay > 0 ? setTimeout(doIt, delay) : doIt();
  }
  update(dt, solids) {
    if (!this.alive) return;
    const G = this.G, P = G.player.pos; this.t += dt;
    const dx = P.x - this.pos.x, dz = P.z - this.pos.z, dist = Math.hypot(dx, dz);
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.25; _o.set(this.pos.x, 1.5, this.pos.z); _d.set(dx, 1.6 - 1.5, dz).normalize();
      this.los = wallHit(_o, _d, solids, dist + 1) > dist - 0.2;
    }
    if (this.eye) this.eye.emissiveIntensity += (2.2 - this.eye.emissiveIntensity) * Math.min(1, dt * 6);
    let moving = false;
    if (this.state === 'dormant') {
      this.yaw += Math.sin(this.t * 0.6) * dt * 0.4;
      if (dist < this.sense && this.los) this.wake();
    } else {
      this.alertDelay -= dt; if (this.alertDelay > 0) { this.#anim(dt, false); return; }
      const want = Math.atan2(-dx, -dz); let dy = want - this.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      this.yaw += clamp(dy, -6 * dt, 6 * dt);
      const keep = 8 + (this.home ?? 0);
      if (!this.los || dist > keep) {
        const nx = dx / (dist || 1), nz = dz / (dist || 1), side = Math.sin(this.t * 0.9 + this.pos.x) * 0.5;
        slide(this.pos, (nx - nz * side) * this.speed * dt, (nz + nx * side) * this.speed * dt, 0.38, solids); moving = true;
      } else {
        const side = Math.sin(this.t * 1.1 + this.pos.z), nx = dx / dist, nz = dz / dist;
        slide(this.pos, -nz * side * 1.2 * dt, nx * side * 1.2 * dt, 0.38, solids); moving = Math.abs(side) > 0.3;
      }
      if (this.los && dist < 22) {
        this.cool -= dt; if (this.cool < 0.35 && this.eye) this.eye.emissiveIntensity = 7;
        if (this.cool <= 0) { this.#shoot(dist); this.cool = rr(1.1, 2.0); }
      }
    }
    this.#anim(dt, moving);
  }
  #shoot(dist) {
    const G = this.G; sfx.enemyShot();
    _o.set(this.pos.x - Math.sin(this.yaw) * 0.4, 1.2, this.pos.z - Math.cos(this.yaw) * 0.4);
    const hit = Math.random() < clamp(0.6 - dist * 0.022, 0.12, 0.45);
    const tgt = G.player.eyePos(); if (!hit) { tgt.x += rr(-1.2, 1.2); tgt.y += rr(-0.8, 0.5); tgt.z += rr(-1.2, 1.2); }
    G.tracer(_o.clone(), tgt, G.B.hex('pulp-ember'));
    if (hit) G.hurt(rr(6, 10));
  }
  #anim(dt, moving) {
    if (moving) this.stride += dt * 7;
    const s = Math.sin(this.stride) * (moving ? 0.7 : 0);
    this.parts.legL.rotation.x = s; this.parts.legR.rotation.x = -s; this.parts.armL.rotation.x = -s * 0.6;
    this.parts.armR.rotation.x = this.state === 'hunt' ? -1.2 : -s * 0.6;
    this.g.position.set(this.pos.x, Math.abs(Math.sin(this.stride)) * (moving ? 0.04 : 0), this.pos.z); this.g.rotation.y = this.yaw;
  }
}

/** Friendly NPC. Bullets pass through; he cannot be harmed. (Exhibit 4.) */
export class Ally {
  constructor(G, world, { x, z, yaw = 0 }) {
    this.G = G; this.pos = new THREE.Vector3(x, 0, z); this.yaw = yaw; this.t = 0; this.said = false;
    const p = buildPerson(world, G.B, { coat: G.B.num('pulp-violet'), lantern: true, coils: false });
    this.g = p.g; this.parts = p.parts; this.parts.armL.rotation.x = -0.5; world.root.add(this.g); this.g.position.copy(this.pos);
    this.light = world.light(G.B.num('pulp-sulfur'), 14, 9, x - 0.3, 1.2, z - 0.3);
  }
  chest() { return _d.set(this.pos.x, 1.15, this.pos.z); }
  ping(x, y, z) { this.G.fx.dust.burst(x, y, z, 6, this.G.B.hex('pulp-sulfur'), { spread: 0.8, up: 0.4, life: 0.5, radius: 0.05 }); }
  update(dt) {
    this.t += dt; const P = this.G.player.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z;
    if (Math.hypot(dx, dz) < 9) this.yaw = Math.atan2(-dx, -dz);
    this.g.rotation.y = this.yaw; this.parts.head.rotation.z = Math.sin(this.t * 0.8) * 0.04;
    this.light.intensity = 13 + Math.sin(this.t * 7) * 1.5;
  }
}

/** A man with the glow taken off. Static. (Act II.) */
export class Figure {
  constructor(G, world, { x, z, yaw = Math.PI }) {
    const p = buildPerson(world, G.B, { coils: false });
    this.g = p.g; this.parts = p.parts; this.g.position.set(x, 0, z); this.g.rotation.y = yaw; world.root.add(this.g);
    this.t = Math.random() * 10; this.pos = new THREE.Vector3(x, 0, z);
    world.addSolid(x - 0.32, x + 0.32, 0, 1.9, z - 0.32, z + 0.32);
  }
  update(dt) { this.t += dt; this.g.scale.y = 1 + Math.sin(this.t * 1.3) * 0.004; this.parts.armR.rotation.x = 0; }
}
