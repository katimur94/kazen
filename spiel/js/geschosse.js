// Geschosse der Gegner: Glutkugeln, Felsbrocken, Glutregen und brennende Lachen. Kai kann sie zurueckschlagen.
import { THREE, V3, Z, ARENA, rnd, clamp, beben, stopp } from './basis.js';
import { scene } from './bild.js';
import { fx, B, funken, staub, druckwelle, krater, truemmer } from './fx.js';
import { ton } from './ton.js';
import { P, schaden } from './kai.js';
import { spruch } from './anzeige.js';

const kugeln = [], lachen = []; const FN = 5, felsen = [];
{ const g = new THREE.IcosahedronGeometry(.62, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const s = .86 + .28 * Math.abs(Math.sin(p.getX(i) * 7 + p.getY(i) * 11 + p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } g.computeVertexNormals(); const m = new THREE.MeshLambertMaterial({ color: 0x8b8a8e, flatShading: true }); for (let i = 0; i < FN; i++) { const o = new THREE.Mesh(g, m); o.visible = false; o.castShadow = true; o.frustumCulled = false; scene.add(o); felsen.push(o); } }
export function warnung(x, z, r, dauer, col = 0xff5030) { fx(B.ring, x, .06, z, { boden: 1, col, hell: 1.7, s0: r * .5, s1: r * 2.2, life: dauer, ein: .15, aus: 9 }); fx(B.glanz, x, .05, z, { boden: 1, col, hell: .7, op: .65, s0: r * 2, s1: r * 2.3, life: dauer, ein: .3, aus: 9 }); }
// Bogenwurf auf einen Punkt; o: {r, dmg, von, T, lache, fels, g}
export function wurf(x, y, z, zx, zz, o) {
  const T = o.T ?? .9, g = o.g ?? 16; zx = clamp(zx, -ARENA.x - 1, ARENA.x + 1); zz = clamp(zz, ARENA.zMin - 1, ARENA.zMax + 1);
  const k = { p: V3(x, y, z), v: V3((zx - x) / T, -y / T + .5 * g * T, (zz - z) / T), g, r: o.r ?? 1.5, dmg: o.dmg, von: o.von ?? null, lache: o.lache ?? 0, fels: null, t: 0, zurueck: 0, tr: 0 };
  if (o.fels) { k.fels = felsen.find(f => !f.visible) ?? null; if (k.fels) { k.fels.visible = true; k.fels.scale.setScalar(o.fels); } } warnung(zx, zz, k.r, T); kugeln.push(k); return k;
}
function platzen(k) {
  const x = k.p.x, z = k.p.z; if (k.fels) { k.fels.visible = false; truemmer(x, .4, z, 16, 1.1, .16); krater(x, z, k.r * .7, 0xff6a30, 6); ton('krachen', .7, 1.1); ton('stampfen', .6, 1.2); beben(.5); } else { funken({ x, y: .2, z }, 9, 0xff7a30, .9); fx(B.glanz, x, .4, z, { col: 0xff6a28, hell: 2.4, s0: k.r * .8, s1: k.r * 2.2, life: .22 }); ton('knistern', .5, .8); ton('fels', .16, 1.7); }
  druckwelle(x, z, k.r, 0xff9a60, 1.1); if (k.lache) lachen.push({ x, z, r: k.r * .85, t: k.lache, f: 0 });
}
// Kai schlaegt Kugeln zurueck, die gerade vor ihm sind
export function zurueckschlagen(dir, weit) {
  let n = 0; for (const k of kugeln) { if (k.zurueck) continue; const dx = k.p.x - P.pos.x, dz = k.p.z - P.pos.z, d = Math.hypot(dx, dz); if (d > weit || Math.abs(k.p.y - P.y - 1) > 1.7 || (d > .9 && (dx * dir.x + dz * dir.z) / d < 0)) continue; k.zurueck = 1; const e = k.von && k.von.st !== 'tot' ? k.von : null, zx = e ? e.pos.x : k.p.x + dir.x * 11, zz = e ? e.pos.z : k.p.z + dir.z * 11, T = clamp(Math.hypot(zx - k.p.x, zz - k.p.z) / 20, .22, .8); k.g = 6; k.v.set((zx - k.p.x) / T, ((e?.fest ? 2 : .5) - k.p.y) / T + 3 * T, (zz - k.p.z) / T); k.t = 0; n++; }
  if (n) { spruch('Zurück damit', 1); stopp(.07); ton('glocke', .3, 1.5); ton('wucht0', .8, 1.2); P.en = Math.min(100, P.en + 8 * n); } return n;
}
export function geschosseUpdate(dt, gegner, treffe) {
  for (let i = kugeln.length - 1; i >= 0; i--) {
    const k = kugeln[i]; k.t += dt; k.v.y -= k.g * dt; k.p.addScaledVector(k.v, dt); k.tr -= dt;
    if (k.fels) { k.fels.position.copy(k.p); k.fels.rotation.x += dt * 7; k.fels.rotation.z += dt * 5; }
    if (k.tr <= 0) { k.tr = .016; const c = k.zurueck ? 0x6fc0ff : 0xff6a24; if (!k.fels || k.zurueck) { fx(B.glanz, k.p.x, k.p.y, k.p.z, { col: c, hell: 2.2, s0: .75, s1: .15, life: .24 }); fx(B.flamme, k.p.x, k.p.y, k.p.z, { col: c, hell: 1.4, s0: .7, s1: .2, life: .28, rot: rnd(0, 6) }); } else fx(B.rauch, k.p.x, k.p.y, k.p.z, { col: 0x9a8a7a, add: 0, op: .4, s0: .6, s1: 1.3, life: .4, rot: rnd(0, 6) }); }
    let weg = false;
    if (k.zurueck) { for (const g of gegner) if (g.st !== 'tot' && !g.unten && Math.hypot(g.pos.x - k.p.x, g.pos.z - k.p.z) < g.r + .7) { platzen({ ...k, lache: 0 }); for (const o of [...gegner]) if (o.st !== 'tot' && Math.hypot(o.pos.x - k.p.x, o.pos.z - k.p.z) < k.r + o.r) treffe(o, k.dmg * .45 + 4, 10, 6, true); weg = true; break; } }
    else if (Math.hypot(k.p.x - P.pos.x, k.p.z - P.pos.z) < (k.fels ? .95 : .55) && Math.abs(k.p.y - P.y - .9) < 1.05) { schaden(k.dmg, k.p, k.fels ? 1.6 : 1); platzen(k); weg = true; }
    if (!weg && k.p.y <= .05) { if (!k.zurueck && Math.hypot(k.p.x - P.pos.x, k.p.z - P.pos.z) < k.r && P.y < .9) schaden(k.dmg, k.p, k.fels ? 1.5 : 1); platzen(k); weg = true; }
    if (weg || k.t > 4) { if (k.fels) k.fels.visible = false; kugeln.splice(i, 1); }
  }
  for (let i = lachen.length - 1; i >= 0; i--) {
    const l = lachen[i]; l.t -= dt; l.f -= dt; if (l.t <= 0) { lachen.splice(i, 1); continue; }
    if (l.f <= 0) { l.f = .07; const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * l.r; fx(B.glanz, l.x, .04, l.z, { boden: 1, col: 0xff4a18, hell: .5, op: .45, s0: l.r * 2.3, s1: l.r * 2.3, life: .3, ein: .3 }); fx(B.flamme2, l.x + Math.cos(a) * r, .15, l.z + Math.sin(a) * r, { col: 0xff6a24, hell: 1.6, v: [0, rnd(.7, 1.6), 0], life: rnd(.3, .55), s0: rnd(.4, .8), s1: .12, ein: .2, rot: rnd(-.4, .4) }); }
    if (P.y < .25 && P.st !== 'rolle' && P.inv <= 0 && Math.hypot(P.pos.x - l.x, P.pos.z - l.z) < l.r) schaden(Math.max(3, l.dmg ?? 4), l, 0);
  }
}
export function lache(x, z, r, t) { lachen.push({ x, z, r, t, f: 0 }); }
export function geschosseWeg() { for (const k of kugeln) if (k.fels) k.fels.visible = false; kugeln.length = 0; lachen.length = 0; }
