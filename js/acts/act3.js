import * as THREE from 'three';
import { World, canvasTex } from '../core/world.js';
import { speckleTex } from '../world/surfaces.js';
import { pickInteract } from '../core/interact.js';
import { sfx, setBed } from '../core/audio.js';
import { SCRIPT } from '../../content/script.js';
import { wait } from '../core/util.js';

/**
 * ACT III — THE LEDGER. No enemy, no weapon, no HUD, no glow. A slow archive corridor with five drawers that hold the
 * chapter's argument about what these games leave out (Hayton, pp. 260-265). We show absence, never reenactment.
 */
export function createAct3(G) {
  const { B, scene, player, ui, input } = G, S = SCRIPT.act3;
  const world = new World(scene), act = { id: 3, world, checkpoint: { x: 0, z: 0 }, solids: world.solids };
  const C = (k) => B.num('ledger-' + k);
  const floorM = world.mat(C('linoleum'), { rough: 0.95, flat: false }), wallM = world.mat(C('filing'), { flat: false }), ceilM = world.mat(C('dust'), { flat: false });
  const cabM = world.mat(0x6c776f, { flat: false }), drawM = world.mat(0x8a958c, { flat: false }), paperM = world.mat(C('paper'), { flat: false });
  const panelM = new THREE.MeshStandardMaterial({ color: C('fluor'), emissive: C('fluor'), emissiveIntensity: 1.8 });

  const L = 76, z0 = 4, zc = z0 - L / 2;
  floorM.map = speckleTex(10, L, 11);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, L), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); world.root.add(floor);
  world.box(0, 3.4, zc, 10.4, 0.3, L, ceilM, { solid: false });
  world.box(-5.5, 0, zc, 1, 3.7, L, wallM); world.box(5.5, 0, zc, 1, 3.7, L, wallM); world.box(0, 0, z0 + 0.5, 10, 3.7, 1, wallM); world.box(0, 0, z0 - L - 0.5, 10, 3.7, 1, wallM);
  // baseboard / dado rule so the long walls read as institutional, not as a void
  world.box(-4.97, 0.9, zc, 0.04, 0.05, L, world.mat(C('rule')), { solid: false }); world.box(4.97, 0.9, zc, 0.04, 0.05, L, world.mat(C('rule')), { solid: false });

  const lights = []; const panels = [];
  for (let z = 0; z > -L + 4; z -= 7) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 3.4), panelM); p.position.set(0, 3.22, z); world.root.add(p); panels.push(p);
    if (Math.round(-z / 7) % 2 === 0) lights.push(world.light(C('fluor'), 26, 22, 0, 3.0, z));
  }
  const hemi = new THREE.HemisphereLight(C('fluor'), C('filing'), 1.35); world.root.add(hemi);

  // cabinets along both walls; five are the "drawers"
  const labelTex = (n) => canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#d9d4c3'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2f33'; c.font = '600 64px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n).padStart(2, '0'), w / 2, h / 2 + 4); });
  const drawerZ = [-10, -21, -32, -43, -54], drawerSide = [-1, 1, -1, 1, -1], drawers = [];
  for (const side of [-1, 1]) for (let z = -2; z > -58; z -= 2.1) {
    world.box(side * 4.5, 0, z, 0.9, 2.05, 1.9, cabM);
    for (let k = 0; k < 4; k++) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.3), world.mat(0x2b2f33, { flat: false })); h.position.set(side * 4.03, 0.35 + k * 0.5, z); world.root.add(h); }
  }
  S.drawers.forEach((def, i) => {
    const side = drawerSide[i], z = drawerZ[i], x = side * 4.5;
    const dr = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 1.5), drawM); dr.position.set(x - side * 0.55, 1.2, z); world.root.add(dr);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: labelTex(i + 1) })); lab.position.set(x - side * 0.48, 1.78, z); lab.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; world.root.add(lab);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 1.1), paperM); sheet.position.set(x - side * 0.55, 1.37, z); world.root.add(sheet);
    drawers.push({ def, x: x - side * 1.2, z, r: 3.0, done: false, sheet });
  });

  // desk + typewriter before the exit
  world.box(2.6, 0, -59, 1.8, 0.8, 0.9, world.mat(0x7a6f5c, { flat: false })); world.box(2.6, 0.8, -59, 0.5, 0.15, 0.4, world.mat(0x2b2f33, { flat: false }), { solid: false });
  world.box(-2.6, 0, -58, 0.5, 0.45, 0.5, world.mat(0x7a6f5c, { flat: false }));
  // exit door + the sources room beyond
  const exitDoor = world.box(0, 0, -62, 8.1, 3.4, 0.3, world.mat(0xb6b9a8, { flat: false }));
  const signTex = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#3d5a73'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8efe4'; c.font = '600 38px "IBM Plex Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', w / 2, h / 2 + 2); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(0, 2.7, -61.82); world.root.add(sign);
  const lect = world.box(0, 0, -68, 0.8, 1.1, 0.7, world.mat(0x7a6f5c, { flat: false })); const lectPaper = world.box(0, 1.1, -68, 0.6, 0.03, 0.5, paperM, { solid: false });
  const spot = world.light(C('fluor'), 40, 10, 0, 3, -67);
  const lectern = { x: 0, z: -68, r: 3.2, done: false };

  let count = 0, doorOpen = false, reading = false, ended = false, tt = 0, lockout = 0;
  act.enter = () => {
    scene.background = B.col('ledger-dust'); scene.fog = new THREE.FogExp2(B.num('ledger-dust'), 0.03);
    G.setLook({ bloom: [0, 0.2, 1], exposure: 1.0, tone: THREE.NeutralToneMapping });
    player.spawn(0, 1, 0); player.gun.visible = false; player.canRun = false; player.walk = B.game('player-walk-act3');
    ui.mode('ledger'); ui.objective(S.objective(0)); setBed('hum');
  };
  async function read(dw) {
    reading = true; G.frozen = true; ui.prompt(null);
    await ui.plaque(dw.def); dw.done = true; count++; ui.objective(S.objective(count));
    G.frozen = false; reading = false; lockout = 0.5;
    if (count === 5) { await wait(1200); sfx.door(); ui.toast(S.exitOpen, 3200); ui.objective(S.objectiveDone); doorOpen = true; for (let i = 0; i <= 30; i++) { exitDoor.position.y += 0.1; await wait(35); } exitDoor.userData.solid.off = true; }
  }
  act.update = (dt, t) => {
    tt += dt;
    // one fluorescent tube is failing; it is the only thing here that moves
    lights[1].intensity = 26 * (Math.sin(tt * 31) > 0.92 || Math.sin(tt * 2.3) > 0.985 ? 0.55 : 1);
    lockout -= dt;
    if (reading || G.frozen || ended || G.mode !== 'play' || lockout > 0) return;
    const items = [...drawers, ...(doorOpen ? [lectern] : [])];
    const hit = pickInteract(player, items);
    ui.prompt(hit ? (hit === lectern ? S.lectern : S.read) : null);
    if (hit && input.took('KeyE')) { if (hit === lectern) { ended = true; ui.prompt(null); G.showEnd(); } else read(hit); }
  };
  act.resume = () => { ended = false; };
  act.dispose = () => { ui.clearTimers(); world.dispose(); };
  void lect; void lectPaper; void spot;
  return act;
}
