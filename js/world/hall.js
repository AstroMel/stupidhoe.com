import * as THREE from 'three';
import { canvasTex } from '../core/world.js';
import { flagstoneTex } from './surfaces.js';

/** Invented occult glyph: a ring eclipsed by a slash. Deliberately NOT any real-world hate symbol. */
export function glyphTexture(B, ink = '#46b6ff', bg = '#2a1f45') {
  return canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = ink; c.lineWidth = 6; c.globalAlpha = 0.9;
    c.beginPath(); c.arc(w / 2, h * 0.38, 70, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(w / 2 + 28, h * 0.38 - 10, 58, 0, Math.PI * 2); c.fillStyle = bg; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(w / 2 - 90, h * 0.38 + 100); c.lineTo(w / 2 + 90, h * 0.38 - 100); c.lineWidth = 3; c.stroke();
    c.globalAlpha = 0.5; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(30, h * 0.72 + i * 14); c.lineTo(w - 30, h * 0.72 + i * 14); c.stroke(); }
    c.fillStyle = bg; c.beginPath(); c.moveTo(0, h); c.lineTo(w / 2, h - 50); c.lineTo(w, h); c.fill();
  });
}
function swirlTexture(B) {
  return canvasTex(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, B.hex('pulp-thule-glow')); g.addColorStop(0.7, B.hex('pulp-thule')); g.addColorStop(1, '#0b0e1a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3;
    for (let a = 0; a < 5; a++) { c.beginPath(); for (let t = 0; t < 6; t += 0.1) { const r = 8 + t * 20, an = t + a * 1.256; c.lineTo(w / 2 + Math.cos(an) * r, h / 2 + Math.sin(an) * r); } c.stroke(); }
  });
}

/**
 * The Hall of Schloss Ravenmoor. x -12..12, z -30..-3.5 (entrance in the south facade at z -3).
 * Returns handles so Act II can strip it piece by piece.
 */
export function buildHall(world, B) {
  const h = { torches: [], coils: [], banners: [], pillars: [] };
  const stone = world.mat(B.num('pulp-storm')), wall = world.mat(B.num('pulp-slate')), dark = world.mat(B.num('pulp-night'));
  const wood = world.mat(0x2a2338), cloth = world.mat(0x3b2a5c);
  h.stone = stone; h.wall = wall;

  // floor + ceiling + grid seams
  const floorM = new THREE.MeshStandardMaterial({ color: B.num('pulp-storm'), map: flagstoneTex(6, 7, 3), roughness: 0.92, flatShading: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 28), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -16.5); world.root.add(floor);
  const grid = new THREE.GridHelper(28, 14, B.num('pulp-night'), B.num('pulp-night')); grid.position.set(0, 0.01, -16.5); grid.scale.set(26 / 28, 1, 1); grid.material.transparent = true; grid.material.opacity = 0.5; world.root.add(grid);
  world.box(0, 10, -16.5, 27, 1, 29, dark, { solid: false });
  world.box(0, 0.02, -16.5, 3.2, 0.04, 26.4, cloth, { solid: false });
  h.floor = floor;

  // walls: west, east, north (with door slot), south facade (with entrance)
  world.box(-12.6, 0, -16.5, 1.2, 10, 29, wall); world.box(12.6, 0, -16.5, 1.2, 10, 29, wall);
  world.box(-7.3, 0, -30.6, 11.4, 10, 1.2, wall); world.box(7.3, 0, -30.6, 11.4, 10, 1.2, wall);
  world.box(0, 3.5, -30.6, 3.2, 6.5, 1.2, wall, { solid: false });
  h.door = world.box(0, 0, -30.1, 3.0, 3.5, 0.3, world.mat(0x3a3f55), {});
  world.box(-9.75, 0, -3, 12.5, 10, 1, wall); world.box(9.75, 0, -3, 12.5, 10, 1, wall); world.box(0, 5.5, -3, 7, 4.5, 1, wall, { solid: false });
  h.facade = [];

  // pillars + banners + torches
  const bannerTex = glyphTexture(B, B.hex('pulp-thule'), '#2a1f45');
  for (const x of [-6.5, 6.5]) for (const z of [-9, -15, -21, -27]) {
    const p = world.box(x, 0, z, 1.2, 10, 1.2, wall); h.pillars.push(p);
    const side = x < 0 ? 1 : -1;
    const bm = new THREE.MeshStandardMaterial({ map: bannerTex, emissiveMap: bannerTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 1, side: THREE.DoubleSide });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.6), bm); b.position.set(x + side * 0.65, 6.2, z); b.rotation.y = side * Math.PI / 2; world.root.add(b); h.banners.push(b);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: B.num('pulp-sulfur'), emissive: B.num('pulp-sulfur'), emissiveIntensity: 3 }));
    flame.position.set(x + side * 0.75, 3.1, z); world.root.add(flame);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), dark); br.position.set(x + side * 0.7, 2.8, z); world.root.add(br);
    h.torches.push({ flame, light: null, x: x + side * 0.9, z });
  }
  for (const i of [0, 3, 4, 7]) { const t = h.torches[i]; t.light = world.light(B.num('pulp-sulfur'), 70, 24, t.x, 3.3, t.z); }

  // long tables
  for (const z of [-13, -23]) for (const x of [-9.6, 9.6]) { world.box(x, 0, z, 1.7, 0.95, 6, wood); }

  // tesla coils
  for (const [x, z] of [[-9.8, -7], [9.8, -26]]) {
    world.cyl(x, 0, z, 0.7, 0.7, wood); world.cyl(x, 0.7, z, 0.12, 3.6, world.mat(0x20263a, { metal: 0.6, rough: 0.4 }), { solid: false });
    const em = new THREE.MeshStandardMaterial({ color: B.num('pulp-thule'), emissive: B.num('pulp-thule'), emissiveIntensity: 3, flatShading: true });
    const group = [];
    for (const y of [1.4, 2.0, 2.6, 3.2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.42 - (y - 1.4) * 0.07, 0.05, 6, 16), em); t.rotation.x = Math.PI / 2; t.position.set(x, y, z); world.root.add(t); group.push(t); }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), em); top.position.set(x, 4.3, z); world.root.add(top); group.push(top);
    h.coils.push({ em, light: world.light(B.num('pulp-thule'), 90, 20, x, 3.8, z), x, z, meshes: group });
  }

  // the Black Sun Gate
  const gate = new THREE.Group(); gate.position.set(0, 0, -29.2); world.root.add(gate);
  const ringMat = new THREE.MeshStandardMaterial({ color: B.num('pulp-thule'), emissive: B.num('pulp-thule'), emissiveIntensity: 3.2, flatShading: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.34, 8, 40), ringMat); ring.position.y = 3.9; gate.add(ring);
  const swirl = swirlTexture(B), discMat = new THREE.MeshBasicMaterial({ map: swirl, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, opacity: 0.95 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.05, 40), discMat); disc.position.set(0, 3.9, 0.04); gate.add(disc);
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.5, 5.5, 4), wall); o.position.set(4.6 * s, 2.75, 0.2); gate.add(o); }
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(8 - i * 1.2, 0.2, 2.4 - i * 0.4), stone); st.position.set(0, 0.1 + i * 0.2, 0.3 - i * 0.2); gate.add(st); }
  h.gate = { group: gate, ring, disc, ringMat, discMat, solid: world.addSolid(-4.5, 4.5, 0, 8, -30, -28.5), light: world.light(B.num('pulp-thule'), 160, 26, 0, 3.9, -27.4) };
  h.tick = (dt, t) => { ring.rotation.z += dt * 0.5; disc.rotation.z -= dt * 0.9; };
  return h;
}
