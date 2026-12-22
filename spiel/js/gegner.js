// Splitterkrabben mit laufenden Beinen, der einarmige Koloss, Splitter zum Einsammeln
import { THREE, V3, Z, ARENA, rnd, clamp, damp, winkelDamp, weich, beben, stopp, zeitlupe } from './basis.js';
import { scene } from './bild.js';
import { fx, B, blitz, funken, staub, sandspritzer, druckwelle, krater, truemmer } from './fx.js';
import { tusche, umriss, Koerper } from './figuren.js';
import { hoehe } from './welt.js';
import { ton, tonEines } from './ton.js';
import { P, K, schaden, begrenze } from './kai.js';
import { zahl, spruch } from './anzeige.js';
import { clone as skelettKopie } from 'three/addons/utils/SkeletonUtils.js';

export const gegner = []; export const S = { welle: 0, splitter: 0, boss: null, getoetet: 0, beiTod: null };
const lager = { krabbe: [], koloss: [] }; let vK = null, vKo = null, clipsKo = null;
const Y = V3(0, 1, 0), v1 = V3(), v2 = V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const BEINE = ['b1', 'b2', 'b3', 'b4', 'b5'];
export function gegnerBauen(krabbe, koloss) {
  vK = krabbe.scene; vK.updateMatrixWorld(true); vKo = koloss.scene; clipsKo = koloss.animations;
  for (let i = 0; i < (Z.handy ? 8 : 12); i++) lager.krabbe.push(bauKrabbe());
  lager.koloss.push(bauKoloss());
}
function bauKrabbe() {
  const g = new THREE.Group(), kipp = new THREE.Group(), m = skelettKopie(vK); m.scale.multiplyScalar(.8); m.position.y = .27; kipp.add(m); g.add(kipp); let mat = null, me = null;
  m.traverse(o => { if (o.isSkinnedMesh) { me = o; mat = tusche(o.material.map, { glut: 1, rand: .45 }); o.material = mat; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  if (!Z.handy) umriss(me, .008); m.updateMatrixWorld(true);
  const kn = {}; m.traverse(o => { if (o.isBone) kn[o.name] = o; }); const wurzel = new THREE.Quaternion(); m.getWorldQuaternion(wurzel).invert();
  const gl = []; for (const s of ['L', 'R']) for (const [i, n] of [...BEINE, 's'].entries()) for (const t of ['a', 'b']) {
    const b = kn[n + t + s]; b.parent.getWorldQuaternion(q1); q1.premultiply(wurzel).invert(); const o = V3(s === 'L' ? 1 : -1, 0, n === 's' ? .6 : [.35, .1, -.1, -.5, -.9][i]).normalize();
    gl.push({ b, n, t, s: s === 'L' ? 1 : -1, i, ruhe: b.quaternion.clone(), ay: Y.clone().applyQuaternion(q1), al: V3().crossVectors(o, Y).applyQuaternion(q1), yaw: 0, lift: 0 });
  }
  scene.add(g); g.visible = false; return { g, kipp, mat, gl, leib: kn.leib, m };
}
function bauKoloss() {
  const g = new THREE.Group(), m = skelettKopie(vKo); m.scale.multiplyScalar(2.45); g.add(m); let mat = null, me = null; m.traverse(o => { if (o.isSkinnedMesh) { me = o; mat = tusche(o.material.map, { glut: 1, rand: .75 }); o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  umriss(me, .016); scene.add(g); g.visible = false; const k = new Koerper(m, clipsKo, [['Idle_Loop', 0, 1], ['Walk_Loop', 1.6, 3.3]]);
  return { g, mat, k, hand: m.getObjectByName('RightHand'), kopf: m.getObjectByName('Head'), fl: m.getObjectByName('LeftFoot'), fr: m.getObjectByName('RightFoot') };
}
function dreheGelenk(l, yaw, lift, dt) { l.yaw = damp(l.yaw, yaw, 26, dt); l.lift = damp(l.lift, lift, 26, dt); q1.setFromAxisAngle(l.ay, l.yaw); q2.setFromAxisAngle(l.al, l.lift); l.b.quaternion.copy(q1).multiply(q2).multiply(l.ruhe); }
export function neuerGegner(typ, x, z) {
  const ko = typ === 'koloss', w = S.welle, f = (ko ? lager.koloss : lager.krabbe).pop() ?? (ko ? bauKoloss() : bauKrabbe());
  const s = typ === 'gross' ? 2.05 : typ === 'klein' ? .56 : ko ? 1 : rnd(.92, 1.14);
  const e = { typ, f, s, pos: V3(x, 0, z), vel: V3(), kb: V3(), y: 0, vy: 0, face: Math.atan2(P.pos.x - x, P.pos.z - z), st: 'taucht', t: 0, bl: 0, gang: rnd(0, 6), uhr: rnd(.4, 1.6), seit: Math.random() < .5 ? 1 : -1, kippX: 0, rollX: 0, drall: 0, ruecken: 0, glut: 1.6, hoch: ko ? 4.6 : .62 * s, zuck: 0 };
  if (ko) Object.assign(e, { hp: 60 + w * 9, r: 1.35, tempo: 1.7, dmg: 24, fest: true, ruf: 9, marke: .75 }); else if (typ === 'gross') Object.assign(e, { hp: 11 + w * 1.5, r: .72 * s, tempo: 2.4, dmg: 17, zaeh: .4 }); else if (typ === 'klein') Object.assign(e, { hp: 1 + Math.floor(w / 5), r: .7 * s, tempo: rnd(4.4, 5.6), dmg: 5 }); else Object.assign(e, { hp: 4 + Math.floor(w / 2.5), r: .72 * s, tempo: rnd(2.9, 3.7) + Math.min(1.4, w * .08), dmg: 8 });
  e.maxhp = e.hp; f.g.visible = true; f.g.scale.setScalar(s); if (ko) { f.k.zurueck(); S.boss = e; beben(.9); ton('grollen', 1, .7); f.k.spiel('K_Spellcast_Raise', { fade: 0, f: t => clamp((t - .9) / 2, 0, 1) }); }
  gegner.push(e); setzePose(e, 0); sandspritzer(x, z, ko ? 24 : 6, ko ? 1.8 : .9); staub(x, z, ko ? 14 : 4, ko ? 2.4 : s); ton('landen', ko ? .9 : .25, ko ? .6 : 1.3); return e;
}
const wo = e => clamp((e.pos.x - P.pos.x) / 14, -.7, .7);
export function treffe(e, dmg, stoss, launch = 0, schwer = false) {
  if (e.st === 'tot') return; dmg = Math.max(1, Math.round(dmg)); e.hp -= dmg; e.bl = 1; e.zuck = 1;
  const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d; v1.set(nx, 0, nz);
  const px = e.fest ? P.pos.x + nx * (d - e.r * .8) : e.pos.x - nx * e.r * .4, pz = e.fest ? P.pos.z + nz * (d - e.r * .8) : e.pos.z - nz * e.r * .4, py = e.y + (e.fest ? clamp(P.y + 1.1, .6, 3) : Math.min(1, e.hoch * .8));
  if (!e.fest) {
    e.kb.set(nx, 0, nz).multiplyScalar(stoss * (e.zaeh || 1)); e.vel.multiplyScalar(.2);
    if (launch > 0) { e.vy = launch * (e.zaeh ? .72 : 1); e.y = Math.max(e.y, .02); e.st = 'luft'; e.t = 0; e.drall = rnd(5, 9) * (Math.random() < .5 ? -1 : 1); }
    else if (launch < 0 && e.y > 0) { e.vy = launch; e.st = 'luft'; e.spike = true; e.kb.multiplyScalar(.3); }
    else if (e.y > 0) { e.vy = Math.max(e.vy, 4.4); e.kb.multiplyScalar(.5); }
    else if (e.st !== 'taucht' && !(e.zaeh && !schwer && (e.st === 'holtaus' || e.st === 'sprung'))) { e.st = 'benommen'; e.t = schwer ? -.25 : 0; }
  }
  funken({ x: px, y: py, z: pz }, schwer ? 13 : 7, 0xffc080, schwer ? 1.2 : .85, v1); fx(B.stern, px, py, pz, { col: 0xffe2bc, hell: 1.9, s0: schwer ? 1.2 : .8, s1: schwer ? 2.8 : 1.6, life: .11, rot: rnd(0, 6) }); if (schwer) fx(B.bogen, px, py, pz, { col: 0xa8d4ff, hell: 1.1, op: .8, s0: 1.4, s1: 2.6, life: .15, rot: rnd(0, 6) }); if (schwer || Math.random() < .5) truemmer(px, py, pz, schwer ? 5 : 2, .6, e.fest ? .1 : .05);
  tonEines(schwer ? 'wucht' : 'schlag', 3, schwer ? 1 : .8, 1, wo(e)); tonEines('stein', 3, schwer ? .55 : .3, e.fest ? .75 : 1.25, wo(e)); zahl(v2.set(px, py + .7, pz), '' + dmg, schwer ? 'gross' : '');
  P.combo++; P.comboT = 2.8; if (P.modus <= 0) P.en = Math.min(100, P.en + (2.6 + Math.min(4, P.combo * .12)) * K.kaze);
  if (e.hp <= 0) stirb(e, schwer, nx, nz);
  else if (e.fest && e.hp / e.maxhp < e.marke && e.st !== 'wankt') { e.marke -= .25; e.st = 'wankt'; e.t = 0; e.f.k.spiel('OverhandThrow', { fade: .2, f: t => .3 + .12 * weich(0, 2, t) }); spruch('Der Koloss wankt', 1); ton('fels', .8, .8); truemmer(e.pos.x, 2.4, e.pos.z, 18, .9, .16); beben(.5); }
}
function stirb(e, schwer, nx, nz) {
  e.st = 'tot'; e.t = 0; S.getoetet++;
  if (e.fest) { e.f.k.spiel('Death01', { fade: .15, ts: .62 }); zeitlupe(1.5, .25); beben(1); ton('fels', 1, .6); ton('grollen', 1, .8); S.boss = null; Z.zoom = .7; for (let i = 0; i < 8; i++) blitz(V3(e.pos.x + rnd(-1, 1), rnd(1, 4), e.pos.z + rnd(-1, 1)), V3(e.pos.x + rnd(-5, 5), rnd(0, 4), e.pos.z + rnd(-5, 5)), { w: .16, life: .5, ast: 1 }); }
  else { e.kb.set(nx, 0, nz).multiplyScalar(schwer ? 13 : 6); e.vy = schwer ? 6.5 : 4; e.y = Math.max(e.y, .05); e.drall = rnd(10, 16) * (Math.random() < .5 ? -1 : 1); e.platz = schwer ? .3 : .13; }
  S.beiTod?.(e);
}
function zerspringe(e) {
  const x = e.pos.x, y = e.y + e.hoch * .5, z = e.pos.z, n = e.typ === 'gross' ? 20 : e.typ === 'klein' ? 5 : 10; truemmer(x, y, z, n, e.typ === 'gross' ? 1.1 : .8, .11 * Math.sqrt(e.s)); staub(x, z, e.typ === 'gross' ? 7 : 3, e.s); fx(B.glanz, x, y, z, { col: 0xff8a3c, hell: 3, s0: 1.2 * e.s, s1: 3 * e.s, life: .2 }); fx(B.rauch, x, y, z, { col: 0x3a3436, add: 0, op: .6, s0: .7 * e.s, s1: 2.4 * e.s, life: .6, rot: rnd(0, 6) }); funken({ x, y, z }, 8, 0xff8a3c, 1);
  tonEines('panzer', 3, .55, e.typ === 'klein' ? 1.5 : e.typ === 'gross' ? .75 : 1.1, wo(e)); splitterFallen(x, y, z, e.typ === 'gross' ? 6 : e.typ === 'klein' ? 1 : 2); weg(e);
}
function weg(e) { e.f.g.visible = false; e.f.mat.userData.u.uBlitz.value = 0; lager[e.fest ? 'koloss' : 'krabbe'].push(e.f); const i = gegner.indexOf(e); if (i >= 0) gegner.splice(i, 1); }
export function alleWeg() { for (const e of [...gegner]) weg(e); S.boss = null; for (const s of spl) s.an = 0; ringe.length = 0; }
// ---------- Stosswellen am Boden: drueberspringen ----------
const ringe = [];
function stossring(x, z, r1, v, dmg) { ringe.push({ x, z, r: 1.2, r1, v, dmg, t: 0, traf: false }); }
function ringeUpdate(dt) {
  for (let i = ringe.length - 1; i >= 0; i--) {
    const r = ringe[i]; r.r += r.v * dt; r.t -= dt; if (r.r > r.r1) { ringe.splice(i, 1); continue; }
    if (r.t <= 0) { r.t = .035; const n = Math.round(6 + r.r * 2.2); for (let k = 0; k < n; k++) { const a = rnd(0, 6.283); fx(B.rauch, r.x + Math.cos(a) * r.r, .2, r.z + Math.sin(a) * r.r, { col: 0xb59a80, add: 0, op: .5 * (1 - r.r / r.r1 * .6), v: [Math.cos(a) * r.v * .5, rnd(.6, 2), Math.sin(a) * r.v * .5], w: 2, life: .4, s0: .6, s1: 1.4, rot: rnd(0, 6) }); } fx(B.ring, r.x, .07, r.z, { boden: 1, col: 0xff8a50, hell: 1, op: .5, s0: r.r * 2.2, s1: r.r * 2.4, life: .1 }); }
    const d = Math.hypot(P.pos.x - r.x, P.pos.z - r.z); if (!r.traf && Math.abs(d - r.r) < .55 && P.y < .55) { r.traf = true; schaden(r.dmg, r, 1); }
  }
}
// ---------- Splitter ----------
const SN = 90, spl = Array.from({ length: SN }, () => ({ an: 0, p: V3(), v: V3(), t: 0 })); let si = 0; const d3 = new THREE.Object3D();
const sm = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.1, 0).scale(1, 1.9, 1), new THREE.MeshLambertMaterial({ color: 0x3fa0ff, emissive: new THREE.Color(.04, .5, 1.5), flatShading: true }), SN); sm.frustumCulled = false; scene.add(sm);
function splitterFallen(x, y, z, n) { for (let i = 0; i < n; i++) { const s = spl[si = (si + 1) % SN], a = rnd(0, 6.283); s.an = 1; s.t = 0; s.p.set(x, y + .2, z); s.v.set(Math.cos(a) * rnd(1, 3.4), rnd(4, 7), Math.sin(a) * rnd(1, 3.4)); } }
function splitterUpdate(dt) {
  for (let i = 0; i < SN; i++) {
    const s = spl[i]; if (s.an) {
      s.t += dt; if (s.t < .55) { s.v.y -= 18 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < .2) { s.p.y = .2; s.v.y *= -.4; } }
      else { v1.set(P.pos.x, P.y + .9, P.pos.z).sub(s.p); const d = v1.length(); s.p.addScaledVector(v1, Math.min(1, dt * (4 + (s.t - .55) * 16) / Math.max(d, .5) * 1.5)); if (d < .6) { s.an = 0; S.splitter++; ton('splitter', .16, rnd(1.5, 1.9)); fx(B.glanz, P.pos.x, P.y + 1, P.pos.z, { col: 0x3f9cff, hell: 1, op: .5, s0: .3, s1: .7, life: .12 }); } }
    }
    d3.position.copy(s.p); d3.rotation.set(s.t * 3, s.t * 5 + i, 0); d3.scale.setScalar(s.an ? 1 : 0); d3.updateMatrix(); sm.setMatrixAt(i, d3.matrix);
  } sm.instanceMatrix.needsUpdate = true;
}
// ---------- Krabben ----------
function setzePose(e, dt) {
  const f = e.f; if (e.fest) return; const s = Math.sin(e.face), c = Math.cos(e.face), vx = e.vel.x * c - e.vel.z * s, vz = e.vel.x * s + e.vel.z * c, v = Math.hypot(vx, vz), a = clamp(v / (3 * Math.sqrt(e.s)), 0, 1.25);
  e.gang += dt * (3 + v * 3.4 / e.s) * (v > .15 ? 1 : 0); const n = v > .05 ? 1 / v : 0, zap = e.st === 'luft' || e.st === 'tot' || e.ruecken > .3, aush = e.st === 'holtaus' ? weich(0, e.aus, e.t) : 0, zu = e.st === 'sprung' ? 1 : 0;
  for (const l of f.gl) {
    if (l.n === 's') { // Scheren
      let y = 0, h = 0; const r = Math.sin(Z.zeit * 2.3 + e.gang * .2 + l.s) * .05;
      if (l.t === 'a') { y = l.s * (-.55 * aush + .35 * zu); h = .12 + r + .95 * aush + (zap ? Math.sin(Z.zeit * 21 + l.s) * .5 : 0); } else { y = l.s * (.75 * aush - .7 * zu); h = .2 * aush; }
      dreheGelenk(l, y, h, dt || 1); continue;
    }
    const ph = e.gang + (l.i % 2 ? Math.PI : 0) + (l.s > 0 ? 0 : Math.PI * .85) + l.i * .35, sw = Math.sin(ph), hb = Math.max(0, Math.cos(ph)) * a;
    if (zap) { const q = Math.sin(Z.zeit * 19 + l.i * 1.7 + l.s) * .5; if (l.t === 'a') dreheGelenk(l, q * .5, .35 + q * .6, dt || 1); else dreheGelenk(l, 0, -.4 + q * .5, dt || 1); }
    else if (l.t === 'a') dreheGelenk(l, -l.s * sw * a * vz * n * .5, hb * .5 + l.s * sw * a * vx * n * .28 - aush * .22 + zu * .4, dt || 1);
    else dreheGelenk(l, 0, l.s * sw * a * vx * n * .5 - hb * .25 + aush * .3 - zu * .5, dt || 1);
  }
  const wipp = v > .15 ? Math.sin(e.gang * 2) * .025 * a : Math.sin(Z.zeit * 2 + e.gang) * .012; let sink = 0; if (e.st === 'taucht') sink = -(1 - weich(0, .55, e.t)) * .75 * e.s;
  f.kipp.position.y = wipp - aush * .09 + e.zuck * .03; e.kippX = damp(e.kippX, aush * -.22 + zu * .35, 14, dt || 1); f.kipp.rotation.set(e.kippX + e.rollX, 0, clamp(-vx * .03, -.15, .15) + Math.sin(e.gang) * .03 * a + e.ruecken * Math.PI);
  if (e.ruecken > 0) f.kipp.position.y += e.ruecken * .42;
  f.g.position.set(e.pos.x + (e.zuck > .3 ? rnd(-.04, .04) : 0), e.y + sink, e.pos.z + (e.zuck > .3 ? rnd(-.04, .04) : 0)); f.g.rotation.y = e.face; const q = 1 + e.zuck * .16; f.g.scale.set(e.s * q, e.s * (1 - e.zuck * .2), e.s * q);
  const u = f.mat.userData.u; u.uBlitz.value = e.bl * e.bl * .36; u.uGl.value = e.glut = damp(e.glut, e.st === 'holtaus' ? 6 : 1.7, 14, dt || 1);
}
function krabbe(e, dt, d, nx, nz, frei) {
  const v = v2.set(0, 0, 0); let blick = Math.atan2(nx, nz);
  if (e.st === 'taucht') { if (Math.random() < dt * 14) staub(e.pos.x, e.pos.z, 1, e.s * .7); if (e.t > .6) { e.st = 'kommt'; e.t = 0; } }
  else if (e.st === 'kommt') {
    e.uhr -= dt; const nah = d - e.r, ring = frei || e.uhr < 0 ? 1.7 : 3.6 + e.s; const rein = clamp((nah - ring) * 1.2, -.7, 1), kreis = nah < ring + 2.5 ? .75 : .25;
    v.set(nx * rein - nz * e.seit * kreis, 0, nz * rein + nx * e.seit * kreis); if (v.length() > 1) v.normalize(); v.multiplyScalar(e.tempo); if (Math.random() < dt * .25) e.seit *= -1;
    if (frei && e.uhr <= 0 && nah < 2.6 + e.s * .5 && P.st !== 'tot') { e.st = 'holtaus'; e.t = 0; e.aus = e.typ === 'gross' ? .72 : e.typ === 'klein' ? .34 : .48; }
  } else if (e.st === 'holtaus') { if (e.t > e.aus) { e.st = 'sprung'; e.t = 0; e.traf = false; e.dx = nx; e.dz = nz; e.vy = 5.2; e.y = .02; e.spr = (clamp(d - .3, 1.6, 4.4)) / .42; ton('schwung', .35, .8, wo(e)); staub(e.pos.x, e.pos.z, 3, e.s); } }
  else if (e.st === 'sprung') { v.set(e.dx, 0, e.dz).multiplyScalar(e.spr); e.vel.copy(v); blick = Math.atan2(e.dx, e.dz); if (!e.traf && d < e.r + .55 && Math.abs(P.y - e.y) < 1.1) { e.traf = true; schaden(e.dmg, e.pos, e.typ === 'gross' ? 1.4 : 1); } if (e.y <= 0 && e.t > .1) { e.st = 'erholt'; e.t = 0; e.uhr = rnd(1.2, 3); staub(e.pos.x, e.pos.z, 4, e.s); if (e.typ === 'gross') { druckwelle(e.pos.x, e.pos.z, 2.2, 0xffa070); beben(.25); ton('stampfen', .4, 1.4); } ton('landen', .2, 1.4, wo(e)); } }
  else if (e.st === 'erholt') { if (e.t > (e.typ === 'gross' ? .95 : .6)) { e.st = 'kommt'; e.t = 0; } }
  else if (e.st === 'benommen') { if (e.t > .34) { e.st = 'kommt'; e.uhr = Math.max(e.uhr, .4); } }
  else if (e.st === 'liegt') { e.ruecken = e.t < .85 ? 1 : 1 - weich(.85, 1.15, e.t); if (e.t > 1.15) { e.ruecken = 0; e.st = 'kommt'; e.uhr = .6; } }
  if (e.st === 'luft' || e.st === 'tot') { e.rollX = (e.rollX ?? 0) + e.drall * dt; } else e.rollX = damp(Math.atan2(Math.sin(e.rollX ?? 0), Math.cos(e.rollX ?? 0)), 0, 16, dt);
  if (e.st !== 'sprung') { e.vel.x = damp(e.vel.x, v.x, 8, dt); e.vel.z = damp(e.vel.z, v.z, 8, dt); } e.pos.addScaledVector(e.vel, dt);
  if (!['benommen', 'luft', 'tot', 'liegt', 'taucht'].includes(e.st)) e.face = winkelDamp(e.face, blick, e.typ === 'gross' ? 5 : 9, dt);
  if (e.y > 0 || e.vy > 0) {
    e.vy -= (e.st === 'sprung' ? 24 : 21) * dt; e.y += e.vy * dt;
    if (e.y <= 0) {
      e.y = 0; const hart = e.spike; e.vy = 0; e.spike = false; staub(e.pos.x, e.pos.z, 3, e.s); if (e.st === 'luft') { e.rollX = 0; e.st = hart || Math.random() < .65 ? 'liegt' : 'benommen'; e.t = 0; e.ruecken = e.st === 'liegt' ? 1 : 0; ton('landen', .35, 1.1, wo(e)); }
      if (hart) { druckwelle(e.pos.x, e.pos.z, 2.6, 0x9fd4ff); krater(e.pos.x, e.pos.z, 1.1, 0x4fa8ff, 5); beben(.45); ton('bass', .6); for (const o of [...gegner]) if (o !== e && o.st !== 'tot' && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 2.6 + o.r && o.y < 1) treffe(o, 2 * K.schaden, 6, 4.5); treffe(e, 2 * K.schaden, 0, 0, true); }
    }
  }
}
// ---------- Koloss ----------
function koloss(e, dt, d, nx, nz) {
  const k = e.f.k; let v = 0, blick = Math.atan2(nx, nz), dreh = 2.4; e.ruf -= dt;
  if (e.st === 'taucht') { if (Math.random() < dt * 24) { staub(e.pos.x + rnd(-1, 1), e.pos.z + rnd(-1, 1), 1, 1.8); truemmer(e.pos.x + rnd(-1, 1), .2, e.pos.z + rnd(-1, 1), 1, .7, .12); } beben(.22); if (e.t > 1.5 && !e.br) { e.br = 1; ton('grollen', 1, 1.1); ton('fels', .8); beben(.8); } if (e.t > 2.6) { e.st = 'kommt'; k.aus(.4); } }
  else if (e.st === 'kommt') {
    v = d > 3 ? e.tempo * (1 + S.welle * .02) : 0;
    if (P.st !== 'tot') { if (e.ruf <= 0 && gegner.length < 16) { e.ruf = 15; e.st = 'ruf'; e.t = 0; e.hi = 0; k.spiel('K_Spellcast_Raise', { fade: .3, f: t => Math.min(.9, t / 1.9) }); } else if (e.t > .8 && d < 3.5 && Math.random() < .5) { e.st = 'fegt'; e.t = 0; e.hi = 0; k.spiel('Sword_Regular_A', { fade: .25, f: t => t < .8 ? .3 * weich(0, .7, t) : .3 + .6 * weich(.8, .98, t) }); fx(B.ring, e.pos.x, .06, e.pos.z, { boden: 1, col: 0xff5030, hell: 1.6, s0: 8.6, s1: 8.8, life: .85, ein: .4, aus: 8 }); } else if (e.t > .8 && d < 6.2) { e.st = 'haut'; e.t = 0; e.hi = 0; e.zx = e.pos.x + nx * 2.9; e.zz = e.pos.z + nz * 2.9; k.spiel('OverhandThrow', { fade: .25, f: t => t < 1 ? .19 * weich(0, .7, t) : t < 1.14 ? .19 + .13 * ((t - 1) / .14) ** 1.5 : t < 1.9 ? .32 + .06 * weich(1.14, 1.9, t) : .38 + .5 * weich(1.9, 2.7, t) }); fx(B.ring, e.zx, .06, e.zz, { boden: 1, col: 0xff5030, hell: 2, s0: 1, s1: 6, life: 1.12, ein: .2, aus: 9 }); fx(B.glanz, e.zx, .05, e.zz, { boden: 1, col: 0xff4020, hell: .8, op: .7, s0: 2, s1: 6.4, life: 1.12, ein: .4, aus: 9 }); } }
    const h = Math.floor(k.phase * 2); if (k.tempo > .5 && h !== e.schr) { e.schr = h; (h ? e.f.fl : e.f.fr).getWorldPosition(v1); staub(v1.x, v1.z, 5, 1.4); beben(clamp(.34 - d * .012, .08, .3)); ton('stampfen', clamp(.8 - d * .03, .2, .7), 1.1, wo(e)); fx(B.glanz, v1.x, .03, v1.z, { boden: 1, add: 0, col: 0x140d0a, op: .5, s0: 1.5, s1: 1.5, life: 6, aus: 5 }); }
  } else if (e.st === 'haut') {
    dreh = e.t < .6 ? 3 : 0; if (e.t < 1) { if (e.t < .6) { const q = 1 - Math.exp(-3 * dt); } } if (!e.hi && e.t > 1.12) { e.hi = 1; e.f.hand.getWorldPosition(v1); const x = v1.x * .5 + e.zx * .5, z = v1.z * .5 + e.zz * .5; druckwelle(x, z, 3.6, 0xffb080, 2); krater(x, z, 2.2, 0xff6a30, 9); truemmer(x, .2, z, 22, 1.1, .16); beben(1); stopp(.05); ton('krachen', 1, .9); ton('bass', 1, .8); ton('stampfen', 1, .8); if (Math.hypot(P.pos.x - x, P.pos.z - z) < 2.9 && P.y < 1.4) schaden(e.dmg, { x, z }, 1.6); stossring(x, z, 10, 8.4, Math.round(e.dmg * .55)); } if (e.t > 2.7) { e.st = 'kommt'; e.t = 0; k.aus(.3); }
  } else if (e.st === 'fegt') { dreh = e.t < .6 ? 3 : 0; if (!e.hi && e.t > .88) { e.hi = 1; ton('schwung2', 1, .6); beben(.4); for (let i = 0; i < 14; i++) { const a = e.face + rnd(-1.2, 1.2); fx(B.rauch, e.pos.x + Math.sin(a) * 3.2, .4, e.pos.z + Math.cos(a) * 3.2, { col: 0xb59a80, add: 0, op: .5, v: [Math.cos(a) * 5, 1, -Math.sin(a) * 5], w: 2, life: .6, s0: .8, s1: 2, rot: rnd(0, 6) }); } if (d < 4.4 && P.y < 1.6 && nx * Math.sin(e.face) + nz * Math.cos(e.face) > -.1) schaden(Math.round(e.dmg * .8), e.pos, 1.8); } if (e.t > 1.7) { e.st = 'kommt'; e.t = 0; k.aus(.35); } }
  else if (e.st === 'ruf') { if (!e.hi && e.t > .7) { e.hi = 1; beben(.7); ton('grollen', 1, 1.2); fx(B.ring, e.pos.x, 3.6, e.pos.z, { col: 0xff8a50, hell: 2, s0: 1, s1: 11, life: .6 }); for (let i = 0; i < 3 + Math.floor(S.welle / 5); i++) { const a = rnd(0, 6.283); neuerGegner('klein', clamp(e.pos.x + Math.cos(a) * 4, -ARENA.x, ARENA.x), clamp(e.pos.z + Math.sin(a) * 4, ARENA.zMin, ARENA.zMax)); } } if (e.t > 1.9) { e.st = 'kommt'; e.t = 0; k.aus(.3); } }
  else if (e.st === 'wankt') { dreh = 0; if (e.t > 2.4) { e.st = 'kommt'; e.t = 0; k.aus(.5); } }
  if (e.st !== 'tot') { e.face = winkelDamp(e.face, blick, dreh, dt); const s = Math.sin(e.face), c = Math.cos(e.face); e.vel.x = damp(e.vel.x, s * v, 4, dt); e.vel.z = damp(e.vel.z, c * v, 4, dt); e.pos.addScaledVector(e.vel, dt); } else e.vel.set(0, 0, 0);
  k.update(dt, e.vel.length()); const sink = e.st === 'taucht' ? -(1 - weich(0, 1.7, e.t)) * 4.8 : e.st === 'tot' ? -weich(2.6, 4.2, e.t) * 2.2 : 0; e.f.g.position.set(e.pos.x + (e.zuck > .3 ? rnd(-.03, .03) : 0), sink, e.pos.z); e.f.g.rotation.y = e.face;
  const u = e.f.mat.userData.u; u.uBlitz.value = e.bl * e.bl * .22; u.uGl.value = damp(u.uGl.value, e.st === 'haut' || e.st === 'fegt' || e.st === 'ruf' ? 5 : e.st === 'tot' ? 0 : 2, 6, dt);
}
export function gegnerUpdate(dt) {
  let an = 0; for (const e of gegner) if (e.st === 'holtaus' || e.st === 'sprung') an++; const max = Math.min(6, 2 + Math.floor(S.welle / 3)); const reihe = gegner.filter(e => !e.fest && e.st === 'kommt').sort((a, b) => a.uhr - b.uhr); const darf = new Set(reihe.slice(0, Math.max(0, max - an)));
  for (const e of [...gegner]) {
    e.t += dt; e.bl = Math.max(0, e.bl - Math.max(dt, 1 / 140) * 9); e.zuck = Math.max(0, e.zuck - dt * 7); const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    if (e.fest) { koloss(e, dt, d, dx / d, dz / d); if (e.st === 'tot' && e.t > 1.5 && !e.auf) { e.auf = 1; beben(.8); ton('krachen', 1, .7); truemmer(e.pos.x, .6, e.pos.z, 30, 1.2, .2); druckwelle(e.pos.x, e.pos.z, 5, 0xffb080); splitterFallen(e.pos.x, 1, e.pos.z, 40); Z.zoom = 0; } if (e.st === 'tot' && e.t > 4.2) { weg(e); continue; } }
    else {
      krabbe(e, dt, d, dx / d, dz / d, darf.has(e)); if (e.st === 'tot' && (e.t > e.platz || (e.y <= 0 && e.t > .05))) { zerspringe(e); continue; }
      e.pos.addScaledVector(e.kb, dt); e.kb.multiplyScalar(Math.exp((e.y > 0 ? -2.4 : -7) * dt));
    }
    for (const o of gegner) if (o !== e && o.st !== 'tot' && e.st !== 'tot' && Math.abs(o.y - e.y) < .8) { const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, m = e.r + o.r, q = ox * ox + oz * oz; if (q < m * m && q > 1e-6) { const od = Math.sqrt(q), s = (m - od) / od * (e.fest ? 0 : o.fest ? 1 : .5) * Math.min(1, dt * 14); e.pos.x += ox * s; e.pos.z += oz * s; } }
    if (e.st !== 'tot' && e.st !== 'taucht' && e.y < .5 && P.y < .9 && P.st !== 'rolle' && P.st !== 'faust') { const m = e.r + .32, px = e.pos.x - P.pos.x, pz = e.pos.z - P.pos.z, pd = Math.hypot(px, pz); if (pd < m && pd > 1e-4) { if (e.fest) { P.pos.x = e.pos.x - px / pd * m; P.pos.z = e.pos.z - pz / pd * m; } else { const s = Math.min(1, dt * 18); e.pos.x += (P.pos.x + px / pd * m - e.pos.x) * s; e.pos.z += (P.pos.z + pz / pd * m - e.pos.z) * s; } } }
    if (e.st !== 'tot') begrenze(e.pos, e.r * .6); if (!e.fest) setzePose(e, dt);
  }
  ringeUpdate(dt); splitterUpdate(dt);
}
