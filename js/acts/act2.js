import * as THREE from 'three';
import { World } from '../core/world.js';
import { buildHall } from '../world/hall.js';
import { buildPerson, Figure } from '../entities/people.js';
import { pickInteract } from '../core/interact.js';
import { sfx, setBed } from '../core/audio.js';
import { SCRIPT } from '../../content/script.js';
import { damp, lerp, wait } from '../core/util.js';

/**
 * ACT II — THE FRAYING. The same Hall, with the gun taken away. Five exhibits, each naming a trope from Act I
 * (Hayton, pp. 250-262) and removing it from the world. Reading all five opens the door.
 */
export function createAct2(G) {
  const { B, scene, player, ui, input, fx } = G, S = SCRIPT.act2;
  const world = new World(scene), hall = buildHall(world, B);
  const hemi = new THREE.HemisphereLight(B.num('pulp-thule'), B.num('pulp-storm'), 0.9); world.root.add(hemi);
  const fill = new THREE.DirectionalLight(B.num('pulp-thule-glow'), 0.6); fill.position.set(-20, 40, 20); world.root.add(fill);
  const act = { id: 2, world, checkpoint: { x: 0, z: -6 }, solids: world.solids };

  // the men, with the glow taken off — standing in ranks, facing where the Gate was
  const men = [-5, -3, -1, 1, 3, 5].map((x) => new Figure(G, world, { x, z: -17, yaw: 0 }));

  // strip state: 1 = present, 0 = gone
  const st = { coil: 1, torch: 1, gate: 0.25, ally: 1, reload: 1, level: 0 };
  const goal = { ...st };
  hall.gate.ringMat.emissiveIntensity = 1.0; hall.gate.discMat.opacity = 0.3;

  // exhibits ---------------------------------------------------------------------------------------------
  const paper = world.mat(B.num('ledger-paper'), { rough: 0.8 }), edge = new THREE.MeshBasicMaterial({ color: B.num('pulp-bone') });
  const glowM = (c, i = 2.6) => new THREE.MeshStandardMaterial({ color: B.num(c), emissive: B.num(c), emissiveIntensity: i, flatShading: true });
  function plinth(x, z, yaw = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; world.root.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), paper); base.position.y = 0.5; g.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), paper); top.position.y = 1.03; g.add(top);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.4), edge); plate.position.set(0, 1.07, 0.18); plate.rotation.x = -0.25; g.add(plate);
    world.addSolid(x - 0.55, x + 0.55, 0, 1.1, z - 0.55, z + 0.55);
    return g;
  }
  const ex = [];
  const addEx = (def, x, z, build, apply, r = 2.9) => { const g = plinth(x, z); const prop = build(g); ex.push({ def, x, z, r, done: false, prop, apply }); };

  addEx(S.exhibits[0], -7.8, -7, (g) => { // monster: miniature coil
    const em = glowM('pulp-thule'), grp = new THREE.Group(); grp.position.y = 1.06; g.add(grp);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.28 - i * 0.04, 0.035, 6, 14), em); t.rotation.x = Math.PI / 2; t.position.y = 0.2 + i * 0.22; grp.add(t); }
    const l = world.light(B.num('pulp-thule'), 25, 8, g.position.x, 2.2, g.position.z); return { em, l };
  }, () => { goal.coil = 0; });

  addEx(S.exhibits[1], 7.8, -7, (g) => { // castle: a torch
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), glowM('pulp-sulfur', 3)); flame.position.y = 1.55; g.add(flame);
    const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), world.mat(B.num('pulp-night'))); st2.position.y = 1.3; g.add(st2);
    const l = world.light(B.num('pulp-sulfur'), 25, 8, g.position.x, 2.2, g.position.z); return { flame, l };
  }, () => { goal.torch = 0; setBed('cold'); });

  addEx(S.exhibits[2], -5, -25.5, (g) => { // gate: a small ring
    const em = glowM('pulp-thule', 3), t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 24), em); t.position.y = 1.55; g.add(t); return { em, t };
  }, () => { goal.gate = 0; }, 3.4);

  // ally: translucent cut-out standing behind its plinth
  const ghostMat = new THREE.MeshBasicMaterial({ color: B.num('pulp-bone'), transparent: true, opacity: 0.5, depthWrite: false });
  const ghost = buildPerson(world, B, { coils: false }); ghost.g.traverse((m) => { if (m.isMesh) m.material = ghostMat; }); ghost.g.position.set(4, 0, -24.4); ghost.g.rotation.y = 0.4; world.root.add(ghost.g);
  addEx(S.exhibits[3], 4, -22.6, () => ({}), () => { goal.ally = 0; });

  addEx(S.exhibits[4], -4, -21.5, (g) => { // reload: a checkpoint pillar
    const em = glowM('pulp-thule', 2.4), p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 10), em); p.position.y = 1.62; g.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 20), em); ring.rotation.x = Math.PI / 2; ring.position.y = 1.2; g.add(ring); return { em, p, ring };
  }, () => { goal.reload = 0; fx.dust.burst(-4, 1.6, -21.5, 60, B.hex('pulp-thule'), { spread: 1.5, up: 1.2, life: 1.2, radius: 0.2 }); sfx.dust(); });

  // vestibule beyond the door (the way out)
  const flat = world.mat(B.num('ledger-filing')), floorV = world.mat(B.num('ledger-linoleum'));
  world.box(0, -0.05, -35, 3.2, 0.05, 10, floorV, { solid: false }); world.box(-1.7, 0, -35, 0.2, 3.6, 10, flat); world.box(1.7, 0, -35, 0.2, 3.6, 10, flat); world.box(0, 3.6, -35, 3.6, 0.2, 10, flat, { solid: false }); world.box(0, 0, -40.1, 3.6, 3.6, 0.2, flat);
  const vLight = world.light(B.num('ledger-fluor'), 18, 14, 0, 3.2, -34);
  let count = 0, doorOpen = false, reading = false, nextFire = 0, t0 = 0, lockout = 0;

  act.enter = () => {
    scene.background = B.col('pulp-night'); scene.fog = new THREE.FogExp2(B.num('pulp-storm'), 0.016);
    G.setLook({ bloom: [0.7, 0.5, 0.65], exposure: 1.0, tone: THREE.ACESFilmicToneMapping });
    player.spawn(0, -6, 0); player.gun.visible = false; player.canRun = true; player.walk = B.game('player-walk');
    ui.mode('plain'); ui.objective(S.objective(0)); setBed('storm');
    ui.sequence([S.first], 5000);
  };

  async function read(e) {
    reading = true; G.frozen = true; ui.prompt(null);
    await ui.plaque(e.def); e.done = true; e.apply(); count++;
    if (count >= 3) ui.mode('ledger');
    ui.toast(e.def.after, 3200); ui.objective(S.objective(count));
    G.frozen = false; reading = false; lockout = 0.5;
    if (count === 5) openDoor();
  }
  async function openDoor() {
    doorOpen = true; await wait(1800); sfx.door(); ui.toast(S.doorOpen, 3600); ui.objective(S.objectiveDone);
    const door = hall.door, s = door.userData.solid; const y0 = door.position.y;
    for (let i = 0; i <= 40; i++) { door.position.y = y0 + (i / 40) * 3.6; await wait(40); if (i === 20) s.off = true; }
  }

  act.update = (dt, t) => {
    t0 += dt; hall.tick(dt, t);
    for (const k of ['coil', 'torch', 'gate', 'ally', 'reload']) st[k] = damp(st[k], goal[k], 1.6, dt);
    const lvl = 1 - (st.coil + st.torch + st.gate + st.ally + st.reload) / 4.75, lv = Math.min(1, Math.max(0, lvl)); st.level = lv;
    // coils
    for (const c of hall.coils) { c.em.emissiveIntensity = 3 * st.coil; c.light.intensity = 90 * st.coil * (0.8 + 0.2 * Math.sin(t * 17 + c.x)); c.meshes.forEach((m) => (m.visible = st.coil > 0.02)); }
    // torches + banners
    for (const tr of hall.torches) { const k = st.torch * (0.85 + 0.15 * Math.sin(t * 9 + tr.z)); tr.flame.scale.setScalar(Math.max(0.001, k)); if (tr.light) tr.light.intensity = 70 * k; }
    for (const b of hall.banners) { b.material.emissiveIntensity = 0.55 * st.torch; b.material.color.setScalar(lerp(0.45, 1, st.torch)); }
    // gate
    hall.gate.ringMat.emissiveIntensity = 3.2 * st.gate * 0.8 + (goal.gate === 0 ? 0 : 0.6); hall.gate.discMat.opacity = 0.95 * st.gate; hall.gate.light.intensity = 160 * st.gate * (0.85 + 0.15 * Math.sin(t * 3));
    hall.gate.group.visible = st.gate > 0.02; if (goal.gate === 0 && st.gate < 0.04) hall.gate.solid.off = true;
    ghostMat.opacity = 0.5 * st.ally * (0.85 + 0.15 * Math.sin(t * 2));
    // plinth props
    for (const e of ex) {
      const p = e.prop; if (!p) continue;
      if (e.def.id === 'monster') { p.em.emissiveIntensity = 2.6 * st.coil; p.l.intensity = 25 * st.coil; }
      if (e.def.id === 'castle') { p.flame.scale.setScalar(Math.max(0.001, st.torch)); p.l.intensity = 25 * st.torch; }
      if (e.def.id === 'gate') { p.em.emissiveIntensity = 3 * Math.max(st.gate, 0.0); p.t.rotation.y += dt; p.t.visible = st.gate > 0.02; }
      if (e.def.id === 'reload') { p.em.emissiveIntensity = 2.4 * st.reload * (0.7 + 0.3 * Math.sin(t * 5)); p.p.visible = p.ring.visible = st.reload > 0.02; }
    }
    // the world goes flat: cold white light replaces the glow
    hemi.color.setRGB(lerp(0.27, 0.9, lv), lerp(0.71, 0.94, lv), lerp(1, 0.88, lv)); hemi.intensity = lerp(0.9, 1.5, lv);
    scene.fog.color.setRGB(lerp(0.1, 0.72, lv), lerp(0.13, 0.74, lv), lerp(0.25, 0.66, lv)); scene.fog.density = lerp(0.016, 0.02, lv);
    scene.background.setRGB(lerp(0.04, 0.72, lv), lerp(0.055, 0.74, lv), lerp(0.1, 0.66, lv));
    G.setLook({ bloom: [lerp(0.7, 0.0, lv), 0.5, 0.65] });
    vLight.intensity = 18; for (const m of men) m.update(dt);

    // gun is gone
    lockout -= dt;
    if (!G.frozen && G.mode === 'play' && lockout <= 0 && input.fire() && t0 > nextFire) { ui.toast(S.noTarget, 1400); nextFire = t0 + 2; sfx.click(); }
    if (reading || G.frozen || G.mode !== 'play') return;
    const hit = pickInteract(player, ex);
    ui.prompt(hit ? S.read : null);
    if (hit && lockout <= 0 && input.took('KeyE')) read(hit);
    if (doorOpen && player.pos.z < -35 && !act.leaving) { act.leaving = true; G.goto(3); }
  };

  act.dispose = () => { ui.clearTimers(); world.dispose(); };
  return act;
}
