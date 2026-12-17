import { clamp } from './util.js';

/** Push a circle (position p, radius r) out of full-height AABB solids. */
function resolve(p, r, solids) {
  for (const s of solids) {
    if (s.off || s.y1 < 0.3 || s.y0 > 1.6) continue;
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1);
    const ox = p.x - cx, oz = p.z - cz, d2 = ox * ox + oz * oz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += ox * k; p.z += oz * k; }
    else {
      const l = p.x - s.x0, rt = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, rt, t, b);
      if (m === l) p.x = s.x0 - r; else if (m === rt) p.x = s.x1 + r; else if (m === t) p.z = s.z0 - r; else p.z = s.z1 + r;
    }
  }
}
/** Move with axis-separated sliding. */
export function slide(p, dx, dz, r, solids) {
  p.x += dx; resolve(p, r, solids);
  p.z += dz; resolve(p, r, solids);
}

/** Ray vs AABB (slab). Returns t or Infinity. */
export function rayBox(o, d, b) {
  let tmin = 0, tmax = Infinity;
  for (const [oa, da, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) {
    if (Math.abs(da) < 1e-8) { if (oa < lo || oa > hi) return Infinity; }
    else {
      let t1 = (lo - oa) / da, t2 = (hi - oa) / da; if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity;
    }
  }
  return tmin;
}
/** Ray vs sphere. Returns t or Infinity. d must be normalised. */
export function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc; if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc); return t >= 0 ? t : (-b + Math.sqrt(disc) >= 0 ? 0 : Infinity);
}
/** Nearest solid hit along the ray (blocking solids only). */
export function wallHit(o, d, solids, maxT = 200) {
  let best = maxT;
  for (const s of solids) { if (s.off || s.ghost) continue; const t = rayBox(o, d, s); if (t < best) best = t; }
  return best;
}
