import * as THREE from 'three';
import { flagstoneTex } from './surfaces.js';

/** Rain-lashed castle courtyard. x -16..16, z -2.5..34. Castle facade/towers are shared with hall.js. */
export function buildCourtyard(world, B) {
  const c = { lamps: [] };
  const stone = world.mat(B.num('pulp-storm')), wall = world.mat(B.num('pulp-slate')), dark = world.mat(B.num('pulp-night')), wood = world.mat(0x2a2338);
  const floorM = new THREE.MeshStandardMaterial({ color: B.num('pulp-storm'), map: flagstoneTex(8, 9, 5), roughness: 0.92, flatShading: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 37), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 15.5); world.root.add(floor);
  const grid = new THREE.GridHelper(36, 36, B.num('pulp-night'), B.num('pulp-night')); grid.position.set(0, 0.01, 15.5); grid.scale.set(32 / 36, 1, 1); grid.material.transparent = true; grid.material.opacity = 0.6; world.root.add(grid);
  world.box(-16.6, 0, 15.5, 1.2, 6, 38, wall); world.box(16.6, 0, 15.5, 1.2, 6, 38, wall); world.box(0, 0, 34.6, 34, 6, 1.2, wall);
  for (const s of [-1, 1]) { world.cyl(s * 14.5, 0, -3, 2.7, 15, wall, { seg: 10 }); const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 4, 10), dark); roof.position.set(s * 14.5, 17, -3); world.root.add(roof); }
  // cover
  for (const [x, z, s] of [[-7, 20, 1.5], [-5.4, 20.8, 1.2], [6.5, 14, 1.6], [8.2, 15.2, 1.2], [-2.5, 9, 1.5], [3, 25, 1.4], [-10, 8, 1.3], [11, 5, 1.5], [0, 16, 1.2]]) world.box(x, 0, z, s, s * 0.9, s, wood);
  for (const [x, z] of [[-4, 6], [4.5, 10], [-8.5, 15], [9, 21]]) world.cyl(x, 0, z, 0.5, 1.1, wood, { seg: 10 });
  // lamps
  for (const [x, z] of [[-9, 12], [9, 4]]) {
    world.cyl(x, 0, z, 0.1, 3.6, dark, { solid: false });
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshStandardMaterial({ color: B.num('pulp-sulfur'), emissive: B.num('pulp-sulfur'), emissiveIntensity: 3 }));
    f.position.set(x, 3.7, z); world.root.add(f); c.lamps.push({ f, light: world.light(B.num('pulp-sulfur'), 80, 22, x, 3.7, z) });
  }
  // gate braziers flank the entrance
  for (const x of [-4.4, 4.4]) { world.cyl(x, 0, -1.6, 0.45, 1.0, dark, { seg: 8 }); const f = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshStandardMaterial({ color: B.num('pulp-sulfur'), emissive: B.num('pulp-sulfur'), emissiveIntensity: 3 })); f.position.set(x, 1.25, -1.6); world.root.add(f); }
  // sky: moon + stars (no fog)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: B.num('pulp-bone'), fog: false })); moon.position.set(-38, 52, -95); world.root.add(moon);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 16), new THREE.MeshBasicMaterial({ color: B.num('pulp-thule'), transparent: true, opacity: 0.12, fog: false, depthWrite: false })); halo.position.copy(moon.position); world.root.add(halo);
  const sp = new Float32Array(600 * 3); for (let i = 0; i < 600; i++) { const a = Math.random() * Math.PI * 2, e = 0.1 + Math.random() * 1.2, r = 400; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  c.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: B.num('pulp-bone'), size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.6 })); world.root.add(c.stars);
  return c;
}
