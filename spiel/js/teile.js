// Abgerissene Gliedmassen: aus dem Modell geschnitten, fliegen, bleiben liegen und lassen sich wegtreten
import { THREE, V3, Z, rnd } from './basis.js';
import { scene } from './bild.js';
import { fx, B, funken, staub, truemmer } from './fx.js';
import { tusche } from './figuren.js';
import { ton, tonEines } from './ton.js';

// Schneidet je Gruppe die Dreiecke heraus, die ueberwiegend an deren Knochen haengen
export function schneide(wurzel, gruppen) {
  let me = null; wurzel.updateMatrixWorld(true); wurzel.traverse(o => { if (o.isSkinnedMesh) me = o; });
  const g = me.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, uv = g.attributes.uv, ix = g.index, namen = me.skeleton.bones.map(b => b.name), aus = {}, v = V3(), inv = wurzel.matrixWorld.clone().invert();
  const zu = namen.map(n => Object.keys(gruppen).find(k => gruppen[k].includes(n)) ?? null), wer = [];
  for (let i = 0; i < si.count; i++) { const s = {}; for (let c = 0; c < 4; c++) { const k = zu[si.getComponent(i, c)]; if (k) s[k] = (s[k] || 0) + sw.getComponent(i, c); } let b = null; for (const k in s) if (s[k] > .5) b = k; wer.push(b); }
  for (const k in gruppen) {
    const neu = new Map(), pos = [], u = [], idx = [];
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.filter(q => wer[q] === k).length < 2) continue;
      for (const q of t) { if (!neu.has(q)) { neu.set(q, pos.length / 3); v.fromBufferAttribute(g.attributes.position, q); me.applyBoneTransform(q, v); v.applyMatrix4(me.matrixWorld).applyMatrix4(inv); pos.push(v.x, v.y, v.z); u.push(uv.getX(q), uv.getY(q)); } idx.push(neu.get(q)); } }
    if (!idx.length) continue; const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setIndex(idx); o.computeBoundingBox(); const m = o.boundingBox.getCenter(V3()); o.translate(-m.x, -m.y, -m.z); o.computeVertexNormals(); o.computeBoundingSphere(); aus[k] = { geo: o, mitte: m };
  }
  return { teile: aus, map: me.material.map };
}
const N = Z.handy ? 26 : 48, pool = []; let zi = 0; const leer = new THREE.BufferGeometry();
export const liegend = pool;
export function teileBauen(maps) { for (const k in maps) MAT[k] = tusche(maps[k], { glut: 1, rand: .5 }); for (const k in MAT) MAT[k].side = THREE.DoubleSide; for (let i = 0; i < N; i++) { const m = new THREE.Mesh(leer, Object.values(MAT)[0]); m.visible = false; m.castShadow = true; m.frustumCulled = false; scene.add(m); pool.push({ m, an: 0, t: 0, v: V3(), w: V3(), r: .2, scharf: 0, gross: 0, getroffen: new Set() }); } }
const MAT = {};
export function wirf(art, teil, pos, quat, skala, vx, vy, vz, o = {}) {
  if (!teil) return; const t = pool[zi = (zi + 1) % N]; t.an = 1; t.t = 0; t.max = o.max ?? rnd(11, 16); t.m.geometry = teil.geo; t.m.material = MAT[art]; t.m.position.copy(pos); t.m.quaternion.copy(quat); t.m.scale.setScalar(skala); t.m.visible = true; t.v.set(vx, vy, vz); const d = o.dreh ?? 9; t.w.set(rnd(-d, d), rnd(-d, d), rnd(-d, d));
  const b = teil.geo.boundingBox; t.r = Math.max(.05, Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) * .5 * skala); t.scharf = 0; t.gross = o.gross ? 1 : 0; t.tropf = 0; t.getroffen.clear(); return t;
}
// Kai tritt liegende Teile weg: sie werden zum Geschoss
export function wegtreten(x, z, dir, weit) {
  let n = 0; for (const t of pool) { if (!t.an || t.gross || t.t < .25 || t.scharf > 0) continue; const p = t.m.position, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > weit || p.y > 1.6 || (d > .5 && (dx * dir.x + dz * dir.z) / d < .1)) continue; t.v.set(dir.x * 19 + rnd(-1.5, 1.5), 2.6, dir.z * 19 + rnd(-1.5, 1.5)); t.w.set(rnd(-24, 24), rnd(-24, 24), rnd(-24, 24)); t.scharf = .9; t.getroffen.clear(); t.t = Math.min(t.t, 6); n++; if (n > 3) break; }
  if (n) tonEines('panzer', 3, .5, 1.3); return n;
}
const q = new THREE.Quaternion(), e = new THREE.Euler();
export function teileUpdate(dt, gegner, treffer) {
  for (const t of pool) {
    if (!t.an) continue; t.t += dt; const p = t.m.position;
    if (t.t > t.max) { t.an = 0; t.m.visible = false; continue; }
    if (t.v.lengthSq() > .002 || p.y > t.r + .02) {
      t.v.y -= 21 * dt; p.addScaledVector(t.v, dt); e.set(t.w.x * dt, t.w.y * dt, t.w.z * dt); t.m.quaternion.premultiply(q.setFromEuler(e));
      if (p.y < t.r) { p.y = t.r; if (t.v.y < -3) { staub(p.x, p.z, t.gross ? 6 : 1, t.gross ? 1.6 : .5); ton(t.gross ? 'stampfen' : 'landen', t.gross ? .8 : .14, t.gross ? 1 : 1.6); } t.v.y = t.v.y < -2 ? t.v.y * -.34 : 0; const k = t.scharf > 0 ? .9 : .55; t.v.x *= k; t.v.z *= k; t.w.multiplyScalar(.55); if (Math.hypot(t.v.x, t.v.z) < .25 && t.v.y === 0) { t.v.set(0, 0, 0); t.w.set(0, 0, 0); } }
      if (t.t < 1.1) { t.tropf -= dt; if (t.tropf <= 0) { t.tropf = .035; fx(B.glanz, p.x, p.y, p.z, { col: 0xff6a20, hell: 2.6, v: [rnd(-.5, .5), rnd(-.5, .5), rnd(-.5, .5)], g: 9, life: rnd(.25, .5), s0: .16, s1: .04 }); } }
    }
    if (t.scharf > 0) { t.scharf -= dt; fx(B.glanz, p.x, p.y, p.z, { col: 0x6fc0ff, hell: 1.3, s0: .5, s1: .1, life: .16 }); for (const g of gegner) { if (g.st === 'tot' || g.unten || t.getroffen.has(g) || Math.hypot(g.pos.x - p.x, g.pos.z - p.z) > g.r + .45 || Math.abs(g.y + .4 - p.y) > 1.5) continue; t.getroffen.add(g); treffer(g); funken(p, 8, 0xffc080, 1); truemmer(p.x, p.y, p.z, 4, .7, .06); t.v.multiplyScalar(.55); t.v.y = 4; break; } }
    const rest = t.max - t.t; if (rest < 1) p.y = t.r - (1 - rest) * (t.r * 2 + .1);
  }
}
export function teileWeg() { for (const t of pool) { t.an = 0; t.m.visible = false; } }
