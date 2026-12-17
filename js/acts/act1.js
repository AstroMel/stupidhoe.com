import * as THREE from 'three';
import { World } from '../core/world.js';
import { buildHall } from '../world/hall.js';
import { buildCourtyard } from '../world/courtyard.js';
import { Enemy, Ally } from '../entities/people.js';
import { raySphere, wallHit } from '../core/physics.js';
import { Rain } from '../core/fx.js';
import { sfx, setBed } from '../core/audio.js';
import { SCRIPT } from '../../content/script.js';
import { wait } from '../core/util.js';

/** ACT I — THE CRUSADE. A sincere pulp occult shooter. Every trope here is catalogued in Act II. */
export function createAct1(G) {
  const { B, scene, player, ui, input, fx } = G, S = SCRIPT.act1;
  const world = new World(scene), hall = buildHall(world, B), yard = buildCourtyard(world, B);
  const hemi = new THREE.HemisphereLight(B.num('pulp-thule'), B.num('pulp-storm'), 1.1); world.root.add(hemi);
  const moonL = new THREE.DirectionalLight(B.num('pulp-thule-glow'), 1.1); moonL.position.set(-30, 50, -60); world.root.add(moonL);
  const rain = new Rain(scene, B.num('pulp-thule-glow'));
  const enemies = [], hallEnemies = [];
  const mk = (x, z, yaw, hallGroup, o = {}) => { const e = new Enemy(G, world, { x, z, yaw, ...o }); enemies.push(e); if (hallGroup) hallEnemies.push(e); return e; };
  for (const [x, z] of [[-6, 12], [8, 9], [-11, 5], [3, 3], [11, 15]]) mk(x, z, Math.PI, false, { sense: 13 });
  for (const [x, z] of [[-3, -9], [3, -11], [-9, -17], [9, -18], [0, -21], [-4, -25], [4, -25]]) mk(x, z, 0, true);
  const ally = new Ally(G, world, { x: -6, z: 25, yaw: 0.6 });

  const act = { id: 1, world, enemies, checkpoint: { x: 0, z: 30 }, solids: world.solids };
  let hallEntered = false, fireCd = 0, medCd = 0, medMax = B.game('medallion-cooldown'), lightning = 0, nextBolt = 5, boltThunder = -1, sealing = false, briefed = false, lockedToast = 0;
  const v = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3();

  act.enter = () => {
    scene.background = B.col('pulp-night'); scene.fog = new THREE.FogExp2(B.num('pulp-storm'), 0.017);
    G.setLook({ bloom: [0.85, 0.6, 0.62], exposure: 1.0, tone: THREE.ACESFilmicToneMapping });
    player.spawn(0, 30, 0); player.gun.visible = true; player.canRun = true; player.walk = B.game('player-walk');
    ui.mode('pulp'); ui.objective(S.objectives[0]); ui.setHealth(player.hp, player.max); ui.setPurged(G.state.purged); ui.setMedal(1);
    setBed('storm');
  };
  act.respawn = () => { player.spawn(act.checkpoint.x, act.checkpoint.z, act.checkpoint.z < 0 ? 0 : 0); ui.setHealth(player.hp, player.max); ui.toast(S.checkpoint, 1800); };

  function fire() {
    fireCd = 0.28; player.kick(); sfx.shot();
    G.camera.getWorldPosition(o); player.dir(d);
    let best = wallHit(o, d, world.solids, 120), who = null, head = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      let t = raySphere(o, d, e.head(), 0.28), hs = true; const t2 = raySphere(o, d, e.chest(), 0.55);
      if (t2 < t) { t = t2; hs = false; } if (t < best) { best = t; who = e; head = hs; }
    }
    const ta = raySphere(o, d, ally.chest(), 0.5);
    if (ta < best) ally.ping(o.x + d.x * ta, o.y + d.y * ta, o.z + d.z * ta); // bullets pass through: he cannot be hurt
    v.copy(o).addScaledVector(d, Math.min(best, 60));
    if (who) { who.damage(head ? 3 : 1); fx.dust.burst(v.x, v.y, v.z, 7, B.hex('pulp-thule-glow'), { spread: 1.2, up: 0.6, life: 0.4, radius: 0.04 }); }
    else if (best < 120) fx.dust.burst(v.x, v.y, v.z, 6, B.hex('pulp-sulfur'), { spread: 1.5, up: 0.5, life: 0.35, radius: 0.04 });
    player.muzzle.getWorldPosition(o); G.tracer(o.clone(), v.clone(), B.hex('pulp-thule-glow'), 0.07);
  }
  function medallion() {
    medCd = medMax; sfx.pulse(); ui.flash(B.hex('pulp-thule-glow'), 90);
    fx.pulse.fire(player.pos.x, 1.2, player.pos.z);
    for (const e of enemies) { if (!e.alive) continue; const dist = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (dist < fx.pulse.R) e.kill((dist / fx.pulse.R) * 700); }
  }
  async function seal() {
    sealing = true; G.frozen = true; ui.prompt(null); sfx.pulse(); ui.flash(B.hex('pulp-thule-glow'), 700);
    fx.pulse.fire(0, 2, -26); fx.dust.burst(0, 3.9, -28.5, 220, B.hex('pulp-thule-glow'), { spread: 5, up: 3, life: 2, radius: 2.4 });
    for (let i = 0; i < 20; i++) { hall.gate.ringMat.emissiveIntensity = 3.2 + i * 1.2; await wait(60); }
    await wait(500); G.goto(2);
  }

  act.update = (dt, t) => {
    rain.update(dt, player.pos.x, player.pos.z); hall.tick(dt, t);
    fireCd -= dt; medCd = Math.max(0, medCd - dt); ui.setMedal(1 - medCd / medMax);
    // storm
    nextBolt -= dt; if (nextBolt < 0) { lightning = 1; nextBolt = 7 + Math.random() * 9; boltThunder = 0.35 + Math.random() * 0.8; }
    if (boltThunder >= 0) { boltThunder -= dt; if (boltThunder < 0) sfx.thunder(); }
    lightning = Math.max(0, lightning - dt * 2.4); const fl = lightning * (0.6 + 0.4 * Math.sin(t * 60));
    hemi.intensity = 1.1 + fl * 4; scene.background.setRGB(0.043 + fl * 0.5, 0.055 + fl * 0.55, 0.1 + fl * 0.75);
    // flame flicker
    for (const tr of hall.torches) { const k = 0.85 + 0.15 * Math.sin(t * 9 + tr.z) * Math.sin(t * 5.3 + tr.x); tr.flame.scale.setScalar(k); if (tr.light) tr.light.intensity = 70 * k; }
    for (const l of yard.lamps) l.light.intensity = 80 * (0.9 + 0.1 * Math.sin(t * 7 + l.f.position.x));
    for (const c of hall.coils) { c.light.intensity = 90 * (0.8 + 0.2 * Math.sin(t * 17 + c.x)); c.meshes.forEach((m, i) => (m.rotation.z += dt * (i + 1) * 0.6)); }
    hall.gate.light.intensity = 160 * (0.85 + 0.15 * Math.sin(t * 3));

    for (const e of enemies) e.update(dt, world.solids); ally.update(dt);
    const live = !G.frozen && G.mode === 'play';
    if (live && input.fire() && fireCd <= 0) fire();
    if (live && input.took('KeyF') && medCd <= 0) medallion();

    // beats
    if (!briefed && Math.hypot(player.pos.x - ally.pos.x, player.pos.z - ally.pos.z) < 9) { briefed = true; ui.sequence(S.contact, 4600); }
    if (!hallEntered && player.pos.z < -4.5) {
      hallEntered = true; act.checkpoint = { x: 0, z: -6 }; ui.toast(S.checkpoint, 1600); ui.say(...S.hallEnter, 3600);
      for (const e of hallEnemies) e.wake();
    }
    const left = hallEnemies.filter((e) => e.alive).length;
    if (hallEntered) ui.objective(left > 0 ? `${S.objectives[1]} · ${left}` : S.objectives[2]);
    else if (briefed) ui.objective(S.objectives[0]);
    const nearGate = hallEntered && player.pos.z < -20 && Math.abs(player.pos.x) < 6;
    if (nearGate && !sealing) {
      if (left === 0) { ui.prompt(S.gatePrompt); if (live && input.took('KeyE')) seal(); }
      else { ui.prompt(null); lockedToast -= dt; if (lockedToast <= 0) { ui.toast(S.gateLocked, 1800); lockedToast = 3; } }
    } else if (!sealing) ui.prompt(null);
  };

  act.dispose = () => { ui.clearTimers(); rain.dispose(); world.dispose(); player.gun.visible = false; };
  return act;
}
