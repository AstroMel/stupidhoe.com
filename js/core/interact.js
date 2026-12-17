/** Nearest interactable the player is close to and roughly facing. items: {x,z,r?,done?} */
export function pickInteract(player, items, maxDist = 2.8, minDot = 0.45) {
  let best = null, bs = -Infinity;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  for (const it of items) {
    if (it.done) continue;
    const dx = it.x - player.pos.x, dz = it.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > (it.r ?? maxDist)) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (d > 1.3 && dot < minDot) continue;
    const s = dot - d * 0.06; if (s > bs) { bs = s; best = it; }
  }
  return best;
}
