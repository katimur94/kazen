// Splitterkrabben, denen Scheren und Beine abreissen, Glutspeier, Glutbrut, Panzerkrabben und der Koloss
import { THREE, V3, Z, ARENA, rnd, clamp, damp, winkelDamp, weich, wahl, beben, stopp, zeitlupe } from './basis.js';
import { scene } from './bild.js';
import { fx, B, blitz, funken, staub, sandspritzer, druckwelle, krater, truemmer } from './fx.js';
import { tusche, umriss, Koerper } from './figuren.js';
import { hoehe } from './welt.js';
import { ton, tonEines } from './ton.js';
import { P, K, schaden, begrenze } from './kai.js';
import { zahl, spruch } from './anzeige.js';
import { schneide, teileBauen, wirf, teileUpdate, teileWeg } from './teile.js';
import { wurf, warnung, lache, geschosseUpdate, geschosseWeg } from './geschosse.js';
import { clone as skelettKopie } from 'three/addons/utils/SkeletonUtils.js';

export const gegner = []; export const S = { welle: 0, splitter: 0, boss: null, getoetet: 0, abgerissen: 0, beiTod: null, omen: null, still: 0 };
const lager = { krabbe: [], koloss: [] }; let vK = null, vKo = null, clipsKo = null, tK = null, tKo = null;
const Y = V3(0, 1, 0), v1 = V3(), v2 = V3(), v3 = V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const BEINE = ['b1', 'b2', 'b3', 'b4', 'b5'];
// ---------- Schwierigkeit: alles waechst mit der Welle ----------
export const HAERTE = {
  hp: w => 1 + .2 * (w - 1) + .022 * (w - 1) ** 2, dmg: w => 1.1 + .13 * (w - 1) + .012 * Math.max(0, w - 10) ** 2, eile: w => Math.max(.58, 1 - .04 * (w - 1)), tempo: w => Math.min(1.45, 1 + .035 * (w - 1)),
  angreifer: w => Math.min(8, 3 + Math.floor(w * .5)), pause: w => Math.max(.35, 1 - .06 * (w - 1)),
};
const eile = () => HAERTE.eile(S.welle) * (S.omen === 'raserei' ? .75 : 1);
export function gegnerBauen(krabbe, koloss) {
  vK = krabbe.scene; vK.updateMatrixWorld(true); vKo = koloss.scene; clipsKo = koloss.animations;
  const gr = {}; for (const s of ['L', 'R']) for (const n of [...BEINE, 's']) gr[n + s] = [n + 'a' + s, n + 'b' + s]; tK = schneide(vK, gr);
  tKo = schneide(vKo, { arm: ['RightForeArm', 'RightHand'], links: ['LeftArm', 'LeftForeArm', 'LeftHand'], kopf: ['Head', 'neck'] }); teileBauen({ krabbe: tK.map, koloss: tKo.map });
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
    gl.push({ b, n, t, s: s === 'L' ? 1 : -1, key: n + s, i, ruhe: b.quaternion.clone(), ay: Y.clone().applyQuaternion(q1), al: V3().crossVectors(o, Y).applyQuaternion(q1), yaw: 0, lift: 0 });
  }
  g.visible = false; return { g, kipp, mat, gl, kn, leib: kn.leib, m };
}
function bauKoloss() {
  const g = new THREE.Group(), m = skelettKopie(vKo); m.scale.multiplyScalar(2.45); g.add(m); let mat = null, me = null; m.traverse(o => { if (o.isSkinnedMesh) { me = o; mat = tusche(o.material.map, { glut: 1, rand: .75 }); o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  umriss(me, .016); g.visible = false; const k = new Koerper(m, clipsKo, [['Idle_Loop', 0, 1], ['Walk_Loop', 1.6, 3.3]]), n = s => m.getObjectByName(s);
  return { g, m, mat, k, hand: n('RightHand'), kopf: n('Head'), fl: n('LeftFoot'), fr: n('RightFoot'), kn: { arm: n('RightForeArm'), links: n('LeftArm'), kopf: n('Head') } };
}
function dreheGelenk(l, yaw, lift, dt) { l.yaw = damp(l.yaw, yaw, 26, dt); l.lift = damp(l.lift, lift, 26, dt); q1.setFromAxisAngle(l.ay, l.yaw); q2.setFromAxisAngle(l.al, l.lift); l.b.quaternion.copy(q1).multiply(q2).multiply(l.ruhe); }
// Farbe des Panzers, Farbe der Glut
const ART = {
  krabbe: { hp: 8, tempo: 3.6, dmg: 9, farbe: 0xffffff, glut: 0xff9440 }, klein: { hp: 2.4, tempo: 5, dmg: 6, farbe: 0xffffff, glut: 0xff9440 }, gross: { hp: 28, tempo: 2.5, dmg: 18, zaeh: .4, farbe: 0xd8dcf0, glut: 0xff9440 },
  speier: { hp: 8, tempo: 2.9, dmg: 11, farbe: 0xffa58c, glut: 0xff4a18 }, brut: { hp: 1.2, tempo: 5.6, dmg: 15, farbe: 0xff8a70, glut: 0xffd050 }, koloss: { hp: 130, tempo: 1.75, dmg: 24, farbe: 0xffffff, glut: 0xff9440 },
};
export function neuerGegner(typ, x, z, elite = false) {
  const ko = typ === 'koloss', w = Math.max(1, S.welle), A = ART[typ], f = (ko ? lager.koloss : lager.krabbe).pop() ?? (ko ? bauKoloss() : bauKrabbe());
  const s = (typ === 'gross' ? 2.05 : typ === 'klein' ? .56 : typ === 'brut' ? .66 : typ === 'speier' ? 1.12 : ko ? 1 : rnd(.92, 1.14)) * (elite ? 1.32 : 1);
  const e = { typ, name: 'Einarmiger Koloss', f, s, elite, pos: V3(x, 0, z), vel: V3(), kb: V3(), y: 0, vy: 0, face: Math.atan2(P.pos.x - x, P.pos.z - z), st: 'taucht', t: 0, bl: 0, gang: rnd(0, 6), uhr: rnd(.1, .8) * HAERTE.pause(w), seit: Math.random() < .5 ? 1 : -1, kippX: 0, rollX: 0, drall: 0, ruecken: 0, glut: 1.6, hoch: ko ? 4.6 : .62 * s, zuck: 0, ah: 0, zu: 0, sc: [0, 0], ab: new Set(), gs: {}, wund: [], trotz: 0, trotzT: 0, dreh: 0, tief: 0, unten: false, sprunge: 0 };
  e.hp = A.hp * HAERTE.hp(w) * (elite ? 2.4 : 1); if (ko) e.hp = A.hp + w * 14 + w * w * .9; e.maxhp = e.hp; e.dmg = Math.round(A.dmg * HAERTE.dmg(w) * (elite ? 1.25 : 1)); e.tempo = A.tempo * rnd(.92, 1.1) * (ko ? 1 : HAERTE.tempo(w)) * (S.omen === 'raserei' ? 1.18 : 1);
  e.r = ko ? 1.35 : .72 * s; e.zaeh = elite ? Math.min(.55, A.zaeh ?? 1) : A.zaeh; e.fest = ko; e.panzer = !ko && typ !== 'klein' && typ !== 'brut' && (S.omen === 'steinhaut' || (typ === 'gross' && w >= 8)) ? 3 : 0; if (ko) { e.ruf = 9; e.marke = .75; }
  f.mat.color.setHex(e.panzer ? 0x8c98b8 : elite ? 0xf2e6cc : A.farbe); f.mat.userData.u.uGC.value.setHex(elite ? 0xffe070 : A.glut); if (!ko) for (const l of f.gl) l.b.scale.setScalar(1);
  scene.add(f.g); f.g.visible = true; f.g.scale.setScalar(s); if (ko) { f.k.zurueck(); for (const k in f.kn) f.kn[k].scale.setScalar(1); S.boss = e; beben(.9); ton('grollen', 1, .7); f.k.spiel('K_Spellcast_Raise', { fade: 0, f: t => clamp((t - .9) / 2, 0, 1) }); }
  gegner.push(e); setzePose(e, 0); sandspritzer(x, z, ko ? 24 : 6, ko ? 1.8 : .9); staub(x, z, ko ? 14 : 4, ko ? 2.4 : s); ton('landen', ko ? .9 : .25, ko ? .6 : 1.3); return e;
}
const wo = e => clamp((e.pos.x - P.pos.x) / 14, -.7, .7);
// ---------- Verstuemmelung ----------
const scheren = e => (e.ab.has('sL') ? 0 : 1) + (e.ab.has('sR') ? 0 : 1);
const beineAb = (e, s) => { let n = 0; for (const b of BEINE) if ((!s || s === 'L') && e.ab.has(b + 'L')) n++; for (const b of BEINE) if ((!s || s === 'R') && e.ab.has(b + 'R')) n++; return n; };
// welches Glied liegt dort, wo der Schlag ankommt
function glied(e, nx, nz) {
  if (e.fest) { const s = Math.sin(e.face), c = Math.cos(e.face), rechts = -(-nx * c + nz * s); if (P.y > 1.2 && !e.ab.has('kopf')) return 'kopf'; if (rechts > .12 && !e.ab.has('arm')) return 'arm'; if (rechts < -.12 && !e.ab.has('links')) return 'links'; return e.lahm ? (e.ab.has('arm') ? 'kopf' : 'arm') : 'bein'; }
  const s = Math.sin(e.face), c = Math.cos(e.face), lx = -nx * c + nz * s, lz = -nx * s - nz * c, S1 = lx >= 0 ? 'L' : 'R', S2 = S1 === 'L' ? 'R' : 'L';
  const l = lz > .4 ? ['s' + S1, 's' + S2, 'b1' + S1, 'b2' + S1] : (() => { const i = clamp(Math.round((.45 - lz) * 3), 0, 4), o = [i, i + 1, i - 1, i + 2, i - 2].filter(q => q >= 0 && q < 5); return o.map(q => BEINE[q] + S1); })();
  return l.find(k => !e.ab.has(k)) ?? [...BEINE.map(b => b + S1), ...BEINE.map(b => b + S2), 'sL', 'sR'].find(k => !e.ab.has(k)) ?? null;
}
const NAME = k => k[0] === 's' ? 'Schere ab' : 'Bein ab';
export function reissAb(e, k, nx, nz, kraft = 1, still = false) {
  if (!k || e.lauf || e.ab.has(k)) return false; const f = e.f; e.ab.add(k); S.abgerissen++;
  const kn = e.fest ? f.kn[k] : f.kn[k.slice(0, -1) + 'a' + k.slice(-1)]; if (!kn) return false; f.g.updateMatrixWorld(true); const T = e.fest ? tKo.teile[k] : tK.teile[k], wurzel = f.m; kn.getWorldPosition(v1); wurzel.getWorldQuaternion(q1);
  if (T) { v2.copy(T.mitte); (e.fest ? vKo : vK).updateMatrixWorld(true); v3.copy(v1).add(v2.set((v1.x - e.pos.x) * .35, .1, (v1.z - e.pos.z) * .35)); const h = kraft * (e.fest ? .75 : 1), seit = V3(v1.x - e.pos.x, 0, v1.z - e.pos.z).normalize(); wirf(e.fest ? 'koloss' : 'krabbe', T, v3, q1, wurzel.getWorldScale(V3()).x / (e.fest ? vKo : vK).scale.x, nx * 5 * h + seit.x * 4 * h + rnd(-1, 1), rnd(5, 8.5) * h, nz * 5 * h + seit.z * 4 * h + rnd(-1, 1), { gross: e.fest, dreh: e.fest ? 4 : 13, max: e.fest ? 24 : undefined }); }
  if (!e.fest) kn.scale.setScalar(.001); e.wund.push({ kn, t: e.fest ? 9 : 5 });
  funken(v1, e.fest ? 26 : 13, 0xff7a28, e.fest ? 1.7 : 1.15); fx(B.glanz, v1.x, v1.y, v1.z, { col: 0xff7a28, hell: 3, s0: e.fest ? 2 : .8, s1: e.fest ? 5 : 2, life: .2 }); truemmer(v1.x, v1.y, v1.z, e.fest ? 18 : 4, 1, e.fest ? .15 : .06); tonEines('panzer', 3, e.fest ? 1 : .7, e.fest ? .6 : .95, wo(e)); ton('krachen', e.fest ? .9 : .35, e.fest ? .8 : 1.6, wo(e));
  if (!still) { zahl(V3(v1.x, v1.y + .9, v1.z), e.fest ? { arm: 'Arm ab', links: 'Stumpf ab', kopf: 'Kopf ab' }[k] : NAME(k), 'riss'); stopp(e.fest ? .16 : .06); beben(e.fest ? .9 : .28); P.en = Math.min(100, P.en + (P.modus > 0 ? 0 : e.fest ? 25 : 3)); }
  return true;
}
function gliedSchaden(e, dmg, nx, nz, schwer) {
  const k = glied(e, nx, nz); if (!k) return; const w = dmg * (schwer ? 1.7 : 1) * K.reissen; e.gs[k] = (e.gs[k] || 0) + w;
  if (e.fest) {
    if (e.gs[k] < e.maxhp * { arm: .26, links: .13, kopf: .2, bein: .16 }[k]) return;
    if (k === 'bein') { e.lahm = true; e.gs.bein = 0; e.f.fr.getWorldPosition(v1); truemmer(v1.x, .8, v1.z, 26, 1.1, .18); druckwelle(v1.x, v1.z, 2.6, 0xffb080); ton('fels', 1, .8); wankt(e, 'Das Bein bricht'); return; }
    if (reissAb(e, k, nx, nz)) { spruch({ arm: 'Der Arm ist ab', links: 'Der Stumpf ist ab', kopf: 'Kopflos' }[k], 1); wankt(e); zeitlupe(.7, .3); } return;
  }
  const grenze = e.maxhp * (k[0] === 's' ? .34 : .17); if (e.gs[k] >= grenze && e.hp > 0) { reissAb(e, k, nx, nz, schwer ? 1.25 : .9); if (schwer && e.gs[k] > grenze * 2.2) reissAb(e, glied(e, nx, nz), nx, nz, 1.2, true); }
}
function wankt(e, wort) { e.st = 'wankt'; e.t = 0; e.y = 0; e.vy = 0; e.f.k.spiel('OverhandThrow', { fade: .2, f: t => .3 + .12 * weich(0, 2, t) }); if (wort) spruch(wort, 1); ton('fels', .8, .8); truemmer(e.pos.x, 2.4, e.pos.z, 18, .9, .16); beben(.5); }
export function treffe(e, dmg, stoss, launch = 0, schwer = false) {
  if (e.treffer) return e.treffer(e, dmg, stoss, launch, schwer);
  if (e.st === 'tot' || e.unten) return; S.still = 0;
  const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, bauch = !e.fest && e.ruecken > .5;
  if (bauch) dmg *= 1.6; if (e.panzer > 0) { dmg *= .3; e.panzer -= schwer ? 1.5 : .4; if (e.panzer <= 0) { e.panzer = 0; e.f.mat.color.setHex(ART[e.typ].farbe); truemmer(e.pos.x, .7 * e.s, e.pos.z, 14, 1, .1); ton('krachen', .7, 1.3); zahl(V3(e.pos.x, 1.3 * e.s, e.pos.z), 'Panzer bricht', 'riss'); } }
  dmg = Math.max(1, Math.floor(dmg + Math.random())); e.hp -= dmg; e.bl = 1; e.zuck = 1; v1.set(nx, 0, nz);
  const px = e.fest ? P.pos.x + nx * (d - e.r * .8) : e.pos.x - nx * e.r * .4, pz = e.fest ? P.pos.z + nz * (d - e.r * .8) : e.pos.z - nz * e.r * .4, py = e.y + (e.fest ? clamp(P.y + 1.1, .6, 3) : Math.min(1, e.hoch * .8));
  if (!e.fest) {
    // Wer staendig getroffen wird, faengt an sich zu wehren
    e.trotz += schwer ? .5 : 1; e.trotzT = 1.6; const wehrt = S.welle >= 2 && !schwer && !launch && e.trotz > Math.max(1.5, 4.4 - S.welle * .3) && scheren(e) > 0, greift = e.st === 'holtaus' || e.st === 'sprung' || e.st === 'schere' || e.st === 'rammt' || e.st === 'wirbel';
    e.kb.set(nx, 0, nz).multiplyScalar(stoss * (e.zaeh || 1) * (e.panzer ? .4 : 1)); e.vel.multiplyScalar(.2);
    if (launch > 0 && !(e.panzer > 0)) { e.vy = launch * (e.zaeh ? .72 : 1); e.y = Math.max(e.y, .02); e.st = 'luft'; e.t = 0; e.dreh = 0; e.drall = rnd(5, 9) * (Math.random() < .5 ? -1 : 1); }
    else if (launch < 0 && e.y > 0) { e.vy = launch; e.st = 'luft'; e.spike = true; e.kb.multiplyScalar(.3); }
    else if (e.y > 0 && e.st === 'luft') { e.vy = Math.max(e.vy, 4.4); e.kb.multiplyScalar(.5); }
    else if (wehrt && e.st !== 'schere') { e.trotz = 0; e.st = 'schere'; e.t = .12; e.hi = 0; e.kb.multiplyScalar(.2); fx(B.stern, e.pos.x, .6 * e.s, e.pos.z, { col: 0xff5030, hell: 3, s0: .6, s1: 2.4, life: .2 }); }
    else if (e.st !== 'taucht' && e.st !== 'liegt' && !(!schwer && greift && (e.zaeh || e.panzer || e.st !== 'holtaus' && e.st !== 'schere' || e.t > e.aus * .45)) && (schwer || P.ziel === e || S.welle < 2)) { e.st = 'benommen'; e.t = schwer ? -.2 : .08; e.uhr = Math.min(e.uhr, .5); e.dreh = 0; }
  }
  funken({ x: px, y: py, z: pz }, schwer ? 13 : 7, bauch ? 0xff6a20 : 0xffc080, schwer ? 1.2 : .85, v1); fx(B.stern, px, py, pz, { col: 0xffe2bc, hell: 1.9, s0: schwer ? 1.2 : .8, s1: schwer ? 2.8 : 1.6, life: .11, rot: rnd(0, 6) }); if (schwer) fx(B.bogen, px, py, pz, { col: 0xa8d4ff, hell: 1.1, op: .8, s0: 1.4, s1: 2.6, life: .15, rot: rnd(0, 6) }); if (schwer || Math.random() < .5) truemmer(px, py, pz, schwer ? 5 : 2, .6, e.fest ? .1 : .05);
  tonEines(schwer ? 'wucht' : 'schlag', 3, schwer ? 1 : .8, 1, wo(e)); tonEines('stein', 3, schwer ? .55 : .3, e.fest ? .75 : 1.25, wo(e)); zahl(v2.set(px, py + .7, pz), '' + dmg, schwer || bauch ? 'gross' : '');
  P.combo++; P.comboT = 2.8; if (P.modus <= 0) P.en = Math.min(100, P.en + (2.2 + Math.min(3, P.combo * .08)) * K.kaze);
  if (e.typ === 'brut' && e.hp > 0 && e.st !== 'zuendet') { e.zuend = 1; }
  if (e.hp <= 0) { stirb(e, schwer, nx, nz); return; }
  if (!e.panzer) gliedSchaden(e, dmg, nx, nz, schwer);
  if (e.fest && e.hp / e.maxhp < e.marke && e.st !== 'wankt' && e.st !== 'fliegt') { e.marke -= .25; wankt(e, 'Der Koloss wankt'); }
}
function stirb(e, schwer, nx, nz) {
  e.st = 'tot'; e.t = 0; S.getoetet++;
  if (e.fest) { reissAb(e, 'kopf', nx, nz, 1.3, true); e.y = 0; e.f.k.spiel('Death01', { fade: .15, ts: .62 }); zeitlupe(1.5, .25); beben(1); ton('fels', 1, .6); ton('grollen', 1, .8); S.boss = null; Z.zoom = .7; for (let i = 0; i < 8; i++) blitz(V3(e.pos.x + rnd(-1, 1), rnd(1, 4), e.pos.z + rnd(-1, 1)), V3(e.pos.x + rnd(-5, 5), rnd(0, 4), e.pos.z + rnd(-5, 5)), { w: .16, life: .5, ast: 1 }); }
  else {
    e.kb.set(nx, 0, nz).multiplyScalar(schwer ? 13 : 6); e.vy = schwer ? 6.5 : 4; e.y = Math.max(e.y, .05); e.drall = rnd(10, 16) * (Math.random() < .5 ? -1 : 1); e.platz = schwer ? .3 : .13;
    let n = e.typ === 'brut' ? 0 : e.typ === 'klein' ? 1 : schwer ? 4 : 2; for (; n > 0; n--) reissAb(e, n === 1 ? glied(e, nx, nz) : wahl([...BEINE.map(b => b + 'L'), ...BEINE.map(b => b + 'R'), 'sL', 'sR'].filter(k => !e.ab.has(k))), nx, nz, schwer ? 1.35 : 1, true);
  }
  S.beiTod?.(e);
}
function explodiert(e, selbst) { const x = e.pos.x, z = e.pos.z, r = 2.7; druckwelle(x, z, r, 0xffa040, 2.4); krater(x, z, 1.4, 0xff7a30, 5); beben(.55); ton('krachen', .8, 1.2); ton('bass', .8, 1.1); funken({ x, y: .5, z }, 20, 0xffa040, 1.5); fx(B.glanz, x, .8, z, { col: 0xffa040, hell: 4, s0: 2, s1: 6, life: .22 });
  if (selbst && Math.hypot(P.pos.x - x, P.pos.z - z) < r && P.y < 1.7) schaden(e.dmg, e.pos, 1.4); for (const o of [...gegner]) if (o !== e && o.st !== 'tot' && Math.hypot(o.pos.x - x, o.pos.z - z) < r + o.r * .5) treffe(o, 5 + S.welle * 1.1, 9, 6, true); }
function zerspringe(e) {
  const x = e.pos.x, y = e.y + e.hoch * .5, z = e.pos.z, n = e.typ === 'gross' ? 20 : e.typ === 'klein' ? 5 : 10; truemmer(x, y, z, n, e.typ === 'gross' ? 1.1 : .8, .11 * Math.sqrt(e.s)); staub(x, z, e.typ === 'gross' ? 7 : 3, e.s); fx(B.glanz, x, y, z, { col: 0xff8a3c, hell: 3, s0: 1.2 * e.s, s1: 3 * e.s, life: .2 }); fx(B.rauch, x, y, z, { col: 0x3a3436, add: 0, op: .6, s0: .7 * e.s, s1: 2.4 * e.s, life: .6, rot: rnd(0, 6) }); funken({ x, y, z }, 8, 0xff8a3c, 1);
  tonEines('panzer', 3, .55, e.typ === 'klein' ? 1.5 : e.typ === 'gross' ? .75 : 1.1, wo(e)); splitterFallen(x, y, z, (e.typ === 'gross' ? 6 : e.typ === 'klein' ? 1 : 2) + (e.elite ? 6 : 0)); if (e.typ === 'speier') lache(x, z, 1.1, 2.5); weg(e); if (e.typ === 'brut') explodiert(e);
}
function weg(e) { if (e.weg) { e.weg(); const i = gegner.indexOf(e); if (i >= 0) gegner.splice(i, 1); return; } e.f.g.visible = false; scene.remove(e.f.g); e.f.mat.userData.u.uBlitz.value = 0; lager[e.fest ? 'koloss' : 'krabbe'].push(e.f); const i = gegner.indexOf(e); if (i >= 0) gegner.splice(i, 1); }
export function alleWeg() { for (const e of [...gegner]) weg(e); S.boss = null; for (const s of spl) s.an = 0; ringe.length = 0; teileWeg(); geschosseWeg(); }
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
  e.gang += dt * (3 + v * 3.4 / e.s) * (v > .15 ? 1 : 0); const n = v > .05 ? 1 / v : 0, zap = e.st === 'luft' || e.st === 'tot' || e.ruecken > .3, aush = e.ah, zu = e.zu;
  for (const l of f.gl) {
    if (e.ab.has(l.key)) { if (l.t === 'a') l.b.scale.setScalar(.001); continue; }
    if (l.n === 's') { // Scheren
      let y = 0, h = 0; const r = Math.sin(Z.zeit * 2.3 + e.gang * .2 + l.s) * .05, sc = e.sc[l.s > 0 ? 0 : 1];
      if (l.t === 'a') { y = l.s * (-.55 * aush + .35 * zu - .5 * sc); h = .12 + r + .95 * aush + .5 * Math.max(0, -sc) + (zap ? Math.sin(Z.zeit * 21 + l.s) * .5 : 0); } else { y = l.s * (.75 * aush - .7 * zu + 1.1 * sc); h = .2 * aush; }
      dreheGelenk(l, y, h, dt || 1); continue;
    }
    const ph = e.gang + (l.i % 2 ? Math.PI : 0) + (l.s > 0 ? 0 : Math.PI * .85) + l.i * .35, sw = Math.sin(ph), hb = Math.max(0, Math.cos(ph)) * a;
    if (zap) { const q = Math.sin(Z.zeit * 19 + l.i * 1.7 + l.s) * .5; if (l.t === 'a') dreheGelenk(l, q * .5, .35 + q * .6, dt || 1); else dreheGelenk(l, 0, -.4 + q * .5, dt || 1); }
    else if (l.t === 'a') dreheGelenk(l, -l.s * sw * a * vz * n * .5, hb * .5 + l.s * sw * a * vx * n * .28 - aush * .22 + zu * .4, dt || 1);
    else dreheGelenk(l, 0, l.s * sw * a * vx * n * .5 - hb * .25 + aush * .3 - zu * .5, dt || 1);
  }
  // fehlende Beine: der Leib haengt zur verletzten Seite und schleift
  const bl = beineAb(e, 'L'), br = beineAb(e, 'R'), neig = (bl - br) * -.085, hang = Math.min(.2, (bl + br) * .028);
  const wipp = v > .15 ? Math.sin(e.gang * 2) * (.025 + (bl + br) * .012) * a : Math.sin(Z.zeit * 2 + e.gang) * .012; let sink = -e.tief * 1.05 * e.s; if (e.st === 'taucht') sink = -(1 - weich(0, .55, e.t)) * .75 * e.s;
  f.kipp.position.y = wipp - aush * .09 - (zap ? 0 : hang) + e.zuck * .03; e.kippX = damp(e.kippX, aush * -.22 + zu * .35, 14, dt || 1); f.kipp.rotation.set(e.kippX + e.rollX, e.dreh, clamp(-vx * .03, -.15, .15) + Math.sin(e.gang) * .03 * a + (zap ? 0 : neig) + e.ruecken * Math.PI);
  if (e.ruecken > 0) f.kipp.position.y += e.ruecken * .42;
  const zi = e.zuck > .3 || e.st === 'zuendet' ? .04 : 0, q = 1 + e.zuck * .16 + (e.st === 'zuendet' ? e.t * .7 : 0); f.g.position.set(e.pos.x + rnd(-zi, zi), e.y + sink, e.pos.z + rnd(-zi, zi)); f.g.rotation.y = e.face; f.g.scale.set(e.s * q, e.s * (q - e.zuck * .36), e.s * q);
  const u = f.mat.userData.u; u.uBlitz.value = Math.max(e.bl * e.bl * .36, e.st === 'zuendet' && Math.sin(e.t * 45) > 0 ? .5 : 0); u.uGl.value = e.glut = damp(e.glut, aush > .1 || e.st === 'zuendet' || e.st === 'rammt' || e.st === 'schere' ? 6 : e.typ === 'brut' ? 3.5 : e.elite || e.typ === 'speier' ? 2.8 : 1.7, 14, dt || 1);
  for (let i = e.wund.length - 1; i >= 0; i--) { const w = e.wund[i]; w.t -= dt; if (w.t <= 0) { e.wund.splice(i, 1); continue; } if (Math.random() < dt * (w.t > 3.5 ? 40 : 7)) { w.kn.getWorldPosition(v3); fx(B.glanz, v3.x, v3.y, v3.z, { col: 0xff6a20, hell: 2.6, v: [rnd(-.8, .8), rnd(.4, 2), rnd(-.8, .8)], g: 10, life: rnd(.3, .6), s0: .15, s1: .04 }); } }
}
const setz = (e, st, aus) => { e.st = st; e.t = 0; e.hi = 0; e.traf = false; e.aus = aus * eile(); };
function erholt(e, lang) { e.st = 'erholt'; e.t = 0; e.ruh = lang * Math.max(.6, eile()); e.uhr = rnd(.9, 2.4) * HAERTE.pause(S.welle); e.dreh = 0; }
function waehle(e, nah, d) { // naechster Angriff, je nach Art und uebrigen Gliedern
  const w = S.welle, sch = scheren(e), bab = beineAb(e), r = Math.random();
  if (e.typ === 'brut') { if (nah < 1.1 || e.zuend) setz(e, 'zuendet', .75); return; }
  if (e.typ === 'speier') { if (d > 3.2 && d < 13) { setz(e, 'speit', .75); return; } if (nah < 1.5 && sch) { setz(e, 'schere', .3); return; } if (bab < 5) setz(e, 'holtaus', .42); return; }
  if (e.typ === 'gross') { if (nah > 2.8 && nah < 9 && bab < 6) { setz(e, 'zielt', .85); return; } if (nah < 2.4) { if (r < .5 && sch) setz(e, 'wirbel', .6); else if (bab < 7) setz(e, 'holtaus', .7); else setz(e, 'schere', .4); } return; }
  if (bab >= 7) { if (nah < 1.4 && sch) setz(e, 'schere', .4); return; }
  if (e.typ === 'krabbe' && w >= 4 && nah > 2 && nah < 10 && bab < 4 && r < .3 && gegner.filter(o => o.st === 'graebt').length < 1 + w / 5) { setz(e, 'graebt', 1.5); return; }
  if (nah < 1.35 && sch && r < .75) { setz(e, 'schere', .3); return; }
  if (nah < 2.8 + e.s * .5) setz(e, 'holtaus', e.typ === 'klein' ? .3 : .46);
}
const lauert = d => P.st !== 'tot';
function krabbe(e, dt, d, nx, nz, frei) {
  const v = v2.set(0, 0, 0); let blick = Math.atan2(nx, nz), ah = 0, zu = 0, sl = 0, sr = 0, eilt = 8; const nah = d - e.r, bab = beineAb(e), lahm = Math.max(.12, 1 - bab * .11), E = eile();
  e.trotzT -= dt; if (e.trotzT <= 0) e.trotz = 0;
  if (e.st === 'taucht') { if (Math.random() < dt * 14) staub(e.pos.x, e.pos.z, 1, e.s * .7); if (e.t > .6) { e.st = 'kommt'; e.t = 0; } }
  else if (e.st === 'kommt') {
    e.uhr -= dt; const fern = e.typ === 'speier' ? 7.5 : 3.4 + e.s, ring = e.typ === 'brut' ? 0 : e.typ === 'speier' ? fern : frei || e.uhr < 0 ? 1 : fern, rein = clamp((nah - ring) * 1.2, -.8, 1), kreis = e.typ === 'brut' ? 0 : nah < ring + 2.5 ? .75 : .25;
    v.set(nx * rein - nz * e.seit * kreis, 0, nz * rein + nx * e.seit * kreis); if (v.length() > 1) v.normalize(); v.multiplyScalar(e.tempo * lahm); if (Math.random() < dt * .25) e.seit *= -1;
    // schief laufen, wenn eine Seite fehlt
    const sch = beineAb(e, 'L') - beineAb(e, 'R'); if (Math.abs(sch) > 1) { const k = Math.sin(Z.zeit * 1.7 + e.gang * .1) * .2 + sch * .12, x = v.x; v.x = v.x * Math.cos(k) - v.z * Math.sin(k); v.z = x * Math.sin(k) + v.z * Math.cos(k); }
    if ((frei || e.typ === 'brut') && e.uhr <= 0 && lauert(d)) waehle(e, nah, d);
  } else if (e.st === 'holtaus') { ah = weich(0, e.aus, e.t); if (e.t > e.aus) { e.st = 'sprung'; e.t = 0; e.traf = false; e.dx = nx; e.dz = nz; e.vy = 5.2; e.y = .02; e.spr = (clamp(d - .3, 1.6, 4.8)) / .42; ton('schwung', .35, .8, wo(e)); staub(e.pos.x, e.pos.z, 3, e.s); } }
  else if (e.st === 'sprung') {
    zu = 1; v.set(e.dx, 0, e.dz).multiplyScalar(e.spr); e.vel.copy(v); blick = Math.atan2(e.dx, e.dz); if (!e.traf && d < e.r + .55 && Math.abs(P.y - e.y) < 1.1) { e.traf = true; schaden(e.dmg * (scheren(e) < 2 ? .7 : 1), e.pos, e.typ === 'gross' ? 1.4 : 1); }
    if (e.y <= 0 && e.t > .1) { staub(e.pos.x, e.pos.z, 4, e.s); ton('landen', .2, 1.4, wo(e)); if (e.typ === 'gross') { druckwelle(e.pos.x, e.pos.z, 2.2, 0xffa070); beben(.25); ton('stampfen', .4, 1.4); if (S.welle >= 6) stossring(e.pos.x, e.pos.z, 5.5, 7.5, Math.round(e.dmg * .5)); }
      if (e.sprunge < (S.welle >= 7 || e.elite ? 1 : 0) && !e.traf && bab < 4) { e.sprunge++; setz(e, 'holtaus', .24); } else { e.sprunge = 0; erholt(e, e.typ === 'gross' ? .95 : .55); } }
  }
  else if (e.st === 'schere') { // schnappt mit jeder Schere, die noch dran ist
    const T = e.aus, zwei = scheren(e) > 1, links = !e.ab.has('sL'), erste = links ? 0 : 1, zweite = 1; const setzS = (i, x) => { if (i === 0) sl = x; else sr = x; };
    if (!e.hi) { setzS(erste, -weich(0, T, e.t)); v.set(nx, 0, nz).multiplyScalar(nah > .7 ? 2.4 : 0); if (e.t > T) { e.hi = 1; e.kb.set(nx, 0, nz).multiplyScalar(5.5); schnapp(e, d, nx, nz); } }
    else if (e.hi === 1) { const t = e.t - T; setzS(erste, t < .16 ? 1 : 0); if (zwei) setzS(zweite, -weich(.06, .26, t)); if (zwei && t > .3 * Math.max(.8, E)) { e.hi = 2; e.kb.set(nx, 0, nz).multiplyScalar(5.5); schnapp(e, d, nx, nz); } else if (!zwei && t > .2) erholt(e, .5); }
    else { setzS(zweite, 1); if (e.t > T + .5) erholt(e, .5); }
  }
  else if (e.st === 'zielt') { ah = weich(0, e.aus, e.t); if (e.t < e.aus * .75) { e.dx = nx; e.dz = nz; } else blick = Math.atan2(e.dx, e.dz); if (!e.hi) { e.hi = 1; ton('grollen', .4, 1.7, wo(e)); } if (Math.random() < dt * 34) { const l = rnd(1, 9); fx(B.glanz, e.pos.x + e.dx * l, .08, e.pos.z + e.dz * l, { boden: 1, col: 0xff4020, hell: 1.2, s0: .9, s1: .5, life: .25 }); } if (e.t > e.aus) { e.st = 'rammt'; e.t = 0; e.traf = false; beben(.25); } }
  else if (e.st === 'rammt') { // stuermt geradeaus, prallt gegen Felsen
    zu = .7; blick = Math.atan2(e.dx, e.dz); v.set(e.dx, 0, e.dz).multiplyScalar(13.5 * Math.max(.5, lahm)); e.vel.copy(v); if (Math.random() < dt * 40) staub(e.pos.x, e.pos.z, 1, 1.3); if (!e.traf && d < e.r + .5 && P.y < 1.2) { e.traf = true; schaden(e.dmg * 1.2, e.pos, 1.7); }
    v3.copy(e.pos).addScaledVector(e.vel, dt); const ax = v3.x, az = v3.z; begrenze(v3, e.r * .6); if (e.t > .15 && Math.hypot(v3.x - ax, v3.z - az) > .02) { truemmer(e.pos.x, .8, e.pos.z, 16, 1, .12); beben(.6); ton('krachen', .8, 1); e.vel.set(0, 0, 0); e.kb.set(-e.dx, 0, -e.dz).multiplyScalar(5); e.st = 'liegt'; e.t = -.7; e.ruecken = 1; zahl(V3(e.pos.x, 1.6, e.pos.z), 'Aufgeprallt', 'riss'); } else if (e.t > .85) erholt(e, .8);
  }
  else if (e.st === 'wirbel') { if (e.t < e.aus) { ah = weich(0, e.aus, e.t); if (!e.hi) { e.hi = 1; warnung(e.pos.x, e.pos.z, e.r + 1.7, e.aus); } } else { const t = e.t - e.aus; e.dreh = t * 15; sl = sr = -.7; zu = .3; v.set(nx, 0, nz).multiplyScalar(3.2); if (Math.random() < dt * 40) sandspritzer(e.pos.x + rnd(-1, 1), e.pos.z + rnd(-1, 1), 1, 1); if (Math.floor(t / .42) + 2 > e.hi) { e.hi++; e.traf = false; ton('schwung2', .7, .9, wo(e)); } if (!e.traf && nah < 1.7 && P.y < 1.1) { e.traf = true; schaden(e.dmg * .75, e.pos, 1.3); } if (t > .84 + (S.welle > 8 ? .42 : 0)) erholt(e, 1.1); } }
  else if (e.st === 'speit') { ah = weich(0, e.aus, e.t); if (Math.random() < dt * 40) fx(B.glanz, e.pos.x + nx * .5 * e.s + rnd(-.3, .3), .5 * e.s, e.pos.z + nz * .5 * e.s, { col: 0xff6a20, hell: 2, s0: .5, s1: .1, life: .25 }); if (e.t > e.aus) { const n = S.welle >= 9 || e.elite ? 3 : S.welle >= 6 ? 2 : 1, vor = P.vel; for (let i = 0; i < n; i++) { const T = .85 + i * .13; wurf(e.pos.x + nx * .6, .7 * e.s, e.pos.z + nz * .6, P.pos.x + vor.x * T * .55 + (i ? rnd(-2.4, 2.4) : 0), P.pos.z + vor.z * T * .55 + (i ? rnd(-2.4, 2.4) : 0), { T, r: 1.45, dmg: e.dmg, von: e, lache: 2.6 + S.welle * .12 }); } e.kb.set(-nx, 0, -nz).multiplyScalar(4); ton('schwung2', .6, 1.4, wo(e)); ton('knistern', .6, 1.2); e.zuck = .6; erholt(e, .7); e.uhr = rnd(1.6, 3) * HAERTE.pause(S.welle); } }
  else if (e.st === 'zuendet') { if (!e.hi) { e.hi = 1; warnung(e.pos.x, e.pos.z, 2.7, e.aus, 0xffa030); ton('knistern', .8, 1.4, wo(e)); } v.set(nx, 0, nz).multiplyScalar(1.2); if (e.t > e.aus) { weg(e); S.getoetet++; explodiert(e, true); S.beiTod?.(e); return; } }
  else if (e.st === 'graebt') { // verschwindet im Sand und bricht unter Kai hervor
    if (e.t < .4) { e.tief = weich(0, .4, e.t); if (Math.random() < dt * 40) sandspritzer(e.pos.x, e.pos.z, 1, 1); } else if (!e.hi) { e.unten = true; e.tief = 1; v.set(nx, 0, nz).multiplyScalar(d > .4 ? 7.4 : 0); eilt = 14; if (Math.random() < dt * 46) { staub(e.pos.x, e.pos.z, 1, .9); sandspritzer(e.pos.x, e.pos.z, 1, .6); } if (e.t > e.aus + .4 || (d < .7 && e.t > .8)) { e.hi = 1; e.gt = e.t; e.vel.set(0, 0, 0); warnung(e.pos.x, e.pos.z, 1.5, .5 * E + .12); ton('grollen', .4, 2, wo(e)); } }
    else if (e.t - e.gt > .5 * E + .08) { e.unten = false; e.tief = 0; druckwelle(e.pos.x, e.pos.z, 2, 0xffb080, 1.2); sandspritzer(e.pos.x, e.pos.z, 16, 1.4); beben(.35); ton('stampfen', .5, 1.5, wo(e)); if (d < 1.6 && P.y < 1.2) schaden(e.dmg * 1.25, e.pos, 1.6); e.vy = 7; e.y = .02; e.st = 'erholt'; e.t = 0; e.ruh = .95; e.uhr = rnd(1, 2.5); }
  }
  else if (e.st === 'erholt') { if (e.t > (e.ruh ?? .6) && e.y <= 0) { e.st = 'kommt'; e.t = 0; } }
  else if (e.st === 'benommen') { if (e.t > .34 * Math.max(.6, E)) { e.st = 'kommt'; e.uhr = Math.min(e.uhr, .35); } }
  else if (e.st === 'liegt') { const L = .85 + bab * .12; e.ruecken = e.t < L ? 1 : 1 - weich(L, L + .3, e.t); if (e.t > L + .3) { e.ruecken = 0; e.st = 'kommt'; e.uhr = .4; } }
  if (e.st !== 'graebt') { e.unten = false; e.tief = 0; } if (e.st !== 'wirbel') e.dreh = 0;
  e.ah = damp(e.ah, ah, 24, dt); e.zu = damp(e.zu, zu, 24, dt); e.sc[0] = damp(e.sc[0], sl, 34, dt); e.sc[1] = damp(e.sc[1], sr, 34, dt);
  if (e.st === 'luft' || e.st === 'tot') { e.rollX += e.drall * dt; } else e.rollX = damp(Math.atan2(Math.sin(e.rollX), Math.cos(e.rollX)), 0, 16, dt);
  if (e.st !== 'sprung' && e.st !== 'rammt') { e.vel.x = damp(e.vel.x, v.x, eilt, dt); e.vel.z = damp(e.vel.z, v.z, eilt, dt); } e.pos.addScaledVector(e.vel, dt);
  if (!['benommen', 'luft', 'tot', 'liegt', 'taucht'].includes(e.st)) e.face = winkelDamp(e.face, blick, e.typ === 'gross' ? 5 : 9, dt);
  if (e.y > 0 || e.vy > 0) {
    e.vy -= (e.st === 'sprung' ? 24 : 21) * dt; e.y += e.vy * dt;
    if (e.y <= 0) {
      e.y = 0; const hart = e.spike; e.vy = 0; e.spike = false; staub(e.pos.x, e.pos.z, 3, e.s); if (e.st === 'luft') { e.rollX = 0; e.st = hart || Math.random() < .5 ? 'liegt' : 'benommen'; e.t = 0; e.ruecken = e.st === 'liegt' ? 1 : 0; ton('landen', .35, 1.1, wo(e)); }
      if (hart) { druckwelle(e.pos.x, e.pos.z, 2.6, 0x9fd4ff); krater(e.pos.x, e.pos.z, 1.1, 0x4fa8ff, 5); beben(.45); ton('bass', .6); for (const o of [...gegner]) if (o !== e && o.st !== 'tot' && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 2.6 + o.r && o.y < 1) treffe(o, 2 * K.schaden, 6, 4.5); treffe(e, 2 * K.schaden, 0, 0, true); }
    }
  }
}
function schnapp(e, d, nx, nz) { ton('schwung', .5, 1.3, wo(e)); tonEines('panzer', 3, .3, 1.7, wo(e)); const x = e.pos.x + nx * e.r, z = e.pos.z + nz * e.r; fx(B.bogen, x, .5 * e.s, z, { col: 0xffb080, hell: 1.3, op: .8, s0: e.s, s1: 1.7 * e.s, life: .13, rot: rnd(0, 6) }); if (d < e.r + 1.15 && P.y < .5 + .6 * e.s && nx * Math.sin(e.face) + nz * Math.cos(e.face) > .3) schaden(Math.round(e.dmg * .8), e.pos, 1); }
// ---------- Koloss ----------
function schlagBoden(e, x, z, r, ring) { druckwelle(x, z, r + .7, 0xffb080, 2); krater(x, z, r * .75, 0xff6a30, 9); truemmer(x, .2, z, 22, 1.1, .16); beben(1); stopp(.05); ton('krachen', 1, .9); ton('bass', 1, .8); ton('stampfen', 1, .8); if (Math.hypot(P.pos.x - x, P.pos.z - z) < r && P.y < 1.4) schaden(e.dmg, { x, z }, 1.6); stossring(x, z, ring, 8.4, Math.round(e.dmg * .55)); if (e.hp / e.maxhp < .5) stossring(x, z, ring, 5.2, Math.round(e.dmg * .55)); }
function kolossWaehlt(e, d, nx, nz) {
  const k = e.f.k, arm = !e.ab.has('arm'), blind = e.ab.has('kopf'), w = S.welle, r = Math.random(), wut = e.hp / e.maxhp < .5, T = Math.max(.72, 1 - w * .012) * (wut ? .82 : 1); let zx = P.pos.x, zz = P.pos.z; if (blind) { zx += rnd(-3.5, 3.5); zz += rnd(-3.5, 3.5); }
  const neu = st => { e.st = st; e.t = 0; e.hi = 0; e.T = T; e.traf = false; };
  if (e.ruf <= 0 && gegner.length < 13 && !blind) { neu('ruf'); e.ruf = 15; k.spiel('K_Spellcast_Raise', { fade: .3, f: t => Math.min(.9, t / 1.9) }); return; }
  if (e.t < (wut ? .35 : .8)) return;
  if (arm && d < 3.5 && r < .5) { neu('fegt'); k.spiel('Sword_Regular_A', { fade: .25, f: t => (t /= T) < .8 ? .3 * weich(0, .7, t) : .3 + .6 * weich(.8, .98, t) }); warnung(e.pos.x, e.pos.z, 4.1, .88 * T); }
  else if (arm && d < 6.2 && r < .85) { neu('haut'); const q = Math.min(1, 2.9 / d); e.zx = e.pos.x + (zx - e.pos.x) * q; e.zz = e.pos.z + (zz - e.pos.z) * q; k.spiel('OverhandThrow', { fade: .25, f: t => (t /= T) < 1 ? .19 * weich(0, .7, t) : t < 1.14 ? .19 + .13 * ((t - 1) / .14) ** 1.5 : t < 1.9 ? .32 + .06 * weich(1.14, 1.9, t) : .38 + .5 * weich(1.9, 2.7, t) }); warnung(e.zx, e.zz, 2.8, 1.12 * T); }
  else if (arm && d > 6 && r < .6) { neu('wirft'); k.spiel('OverhandThrow', { fade: .3, f: t => (t /= T) < .5 ? .36 : t < 1.2 ? .36 - .17 * weich(.5, 1, t) : t < 1.34 ? .19 + .13 * ((t - 1.2) / .14) : .32 + .5 * weich(1.5, 2.3, t) }); }
  else if (!e.lahm && d > 3.2 && (r < .8 || !arm)) { neu('fliegt'); k.spiel('OverhandThrow', { fade: .2, f: t => .34 }); e.zx = zx; e.zz = zz; }
  else if (d < 6.5 && (!arm || e.lahm)) { neu('stampft'); k.spiel('Sword_Attack', { fade: .25, f: t => (t /= T) < .8 ? .2 * weich(0, .8, t) : .2 + .12 * weich(.8, .95, t) + .5 * weich(1.3, 2, t) }); warnung(e.pos.x, e.pos.z, 3.4, .92 * T); }
}
function koloss(e, dt, d, nx, nz) {
  const k = e.f.k, wut = e.hp / e.maxhp < .5; let v = 0, blick = Math.atan2(nx, nz), dreh = e.ab.has('kopf') ? 1.2 : 2.4; e.ruf -= dt; const T = e.T ?? 1, t = e.t / T;
  if (e.st === 'taucht') { if (Math.random() < dt * 24) { staub(e.pos.x + rnd(-1, 1), e.pos.z + rnd(-1, 1), 1, 1.8); truemmer(e.pos.x + rnd(-1, 1), .2, e.pos.z + rnd(-1, 1), 1, .7, .12); } beben(.22); if (e.t > 1.5 && !e.br) { e.br = 1; ton('grollen', 1, 1.1); ton('fels', .8); beben(.8); } if (e.t > 2.6) { e.st = 'kommt'; e.t = 0; k.aus(.4); } }
  else if (e.st === 'kommt') {
    v = d > 2.8 ? e.tempo * (1 + S.welle * .02) * (wut ? 1.35 : 1) * (e.lahm ? .5 : 1) : 0; if (P.st !== 'tot') kolossWaehlt(e, d, nx, nz);
    const h = Math.floor(k.phase * 2); if (k.tempo > .4 && h !== e.schr) { e.schr = h; (h ? e.f.fl : e.f.fr).getWorldPosition(v1); staub(v1.x, v1.z, 5, 1.4); beben(clamp(.34 - d * .012, .08, .3)); ton('stampfen', clamp(.8 - d * .03, .2, .7), 1.1, wo(e)); fx(B.glanz, v1.x, .03, v1.z, { boden: 1, add: 0, col: 0x140d0a, op: .5, s0: 1.5, s1: 1.5, life: 6, aus: 5 }); }
  } else if (e.st === 'haut') {
    dreh = t < .6 ? 3 : 0; if (!e.hi && t > 1.12) { e.hi = 1; e.f.hand.getWorldPosition(v1); schlagBoden(e, v1.x * .5 + e.zx * .5, v1.z * .5 + e.zz * .5, 2.9, 10); } if (t > (wut ? 2.1 : 2.7)) { e.st = 'kommt'; e.t = 0; k.aus(.3); }
  } else if (e.st === 'fegt') { dreh = t < .6 ? 3 : 0; if (!e.hi && t > .88) { e.hi = 1; ton('schwung2', 1, .6); beben(.4); for (let i = 0; i < 14; i++) { const a = e.face + rnd(-1.2, 1.2); fx(B.rauch, e.pos.x + Math.sin(a) * 3.2, .4, e.pos.z + Math.cos(a) * 3.2, { col: 0xb59a80, add: 0, op: .5, v: [Math.cos(a) * 5, 1, -Math.sin(a) * 5], w: 2, life: .6, s0: .8, s1: 2, rot: rnd(0, 6) }); } if (d < 4.4 && P.y < 1.6 && nx * Math.sin(e.face) + nz * Math.cos(e.face) > -.1) schaden(Math.round(e.dmg * .8), e.pos, 1.8); } if (t > 1.7) { e.st = 'kommt'; e.t = 0; k.aus(.35); } }
  else if (e.st === 'wirft') { // reisst einen Brocken aus dem Strand
    dreh = 3; if (!e.hi && t > .45) { e.hi = 1; e.f.hand.getWorldPosition(v1); truemmer(v1.x, .3, v1.z, 12, .8, .14); ton('fels', .7, 1); } if (e.hi === 1 && t > 1.28) { e.hi = 2; e.f.hand.getWorldPosition(v1); const n = wut ? 3 : 1; for (let i = 0; i < n; i++) { const Tf = .85 + i * .16, s = e.ab.has('kopf') ? 3 : i ? 2.6 : 0; wurf(v1.x, Math.max(2, v1.y), v1.z, P.pos.x + P.vel.x * Tf * .6 + rnd(-s, s), P.pos.z + P.vel.z * Tf * .6 + rnd(-s, s), { T: Tf, r: 2.1, dmg: Math.round(e.dmg * .85), von: e, fels: i ? .7 : 1.1 }); } ton('schwung2', 1, .6); beben(.3); } if (t > 2.2) { e.st = 'kommt'; e.t = 0; k.aus(.4); }
  }
  else if (e.st === 'fliegt') { // springt auf Kai
    if (!e.hi) { if (t > .55) { e.hi = 1; const L = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) || 1, w = Math.min(1, 9 / L); e.zx = e.pos.x + (P.pos.x - e.pos.x) * w; e.zz = e.pos.z + (P.pos.z - e.pos.z) * w; e.vy = 13; e.y = .02; e.fx = (e.zx - e.pos.x) / 1.04; e.fz = (e.zz - e.pos.z) / 1.04; warnung(e.zx, e.zz, 3.2, 1.04); staub(e.pos.x, e.pos.z, 12, 2); beben(.6); ton('grollen', .8, 1.4); } }
    else if (e.hi === 1) { dreh = 0; e.pos.x += e.fx * dt; e.pos.z += e.fz * dt; e.vy -= 25 * dt; e.y += e.vy * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; e.hi = 2; e.t = 0; schlagBoden(e, e.pos.x, e.pos.z, 3.2, 11); } }
    else if (e.t > (wut ? .7 : 1.2)) { e.st = 'kommt'; e.t = 0; k.aus(.4); }
  }
  else if (e.st === 'stampft') { dreh = t < .6 ? 2 : 0; if (!e.hi && t > .92) { e.hi = 1; schlagBoden(e, e.pos.x + Math.sin(e.face), e.pos.z + Math.cos(e.face), 3.4, 9); } if (t > 1.9) { e.st = 'kommt'; e.t = 0; k.aus(.4); } }
  else if (e.st === 'ruf') { if (!e.hi && e.t > .7) { e.hi = 1; beben(.7); ton('grollen', 1, 1.2); fx(B.ring, e.pos.x, 3.6, e.pos.z, { col: 0xff8a50, hell: 2, s0: 1, s1: 11, life: .6 }); for (let i = 0; i < 3 + Math.floor(S.welle / 5); i++) { const a = rnd(0, 6.283); neuerGegner(S.welle >= 10 && i % 2 ? 'brut' : 'klein', clamp(e.pos.x + Math.cos(a) * 4, -ARENA.x, ARENA.x), clamp(e.pos.z + Math.sin(a) * 4, ARENA.zMin, ARENA.zMax)); } } if (e.t > 1.9) { e.st = 'kommt'; e.t = 0; k.aus(.3); } }
  else if (e.st === 'wankt') { dreh = 0; if (e.t > 2.2) { e.st = 'kommt'; e.t = 0; k.aus(.5); } }
  if (e.st !== 'tot') { e.face = winkelDamp(e.face, blick, dreh, dt); const s = Math.sin(e.face), c = Math.cos(e.face); e.vel.x = damp(e.vel.x, s * v, 4, dt); e.vel.z = damp(e.vel.z, c * v, 4, dt); e.pos.addScaledVector(e.vel, dt); } else e.vel.set(0, 0, 0);
  k.update(dt, e.vel.length()); for (const n in e.f.kn) e.f.kn[n].scale.setScalar(e.ab.has(n) ? .001 : 1);
  const sink = e.st === 'taucht' ? -(1 - weich(0, 1.7, e.t)) * 4.8 : e.st === 'tot' ? -weich(2.6, 4.2, e.t) * 2.2 : e.y; e.f.g.position.set(e.pos.x + (e.zuck > .3 ? rnd(-.03, .03) : 0), sink, e.pos.z); e.f.g.rotation.set(0, e.face, e.lahm && e.st !== 'tot' ? .07 + Math.sin(k.phase * 6.283) * .07 : 0);
  for (const w of e.wund) { w.t -= dt; if (w.t > 0 && e.st !== 'tot' && Math.random() < dt * (w.t > 7 ? 60 : 16)) { w.kn.getWorldPosition(v3); fx(B.glanz, v3.x, v3.y, v3.z, { col: 0xff6a20, hell: 3, v: [rnd(-1.4, 1.4), rnd(.5, 3), rnd(-1.4, 1.4)], g: 11, life: rnd(.4, .8), s0: .3, s1: .06 }); } }
  const u = e.f.mat.userData.u; u.uBlitz.value = e.bl * e.bl * .22; u.uGl.value = damp(u.uGl.value, ['haut', 'fegt', 'ruf', 'wirft', 'fliegt', 'stampft'].includes(e.st) ? 5 : e.st === 'tot' ? 0 : wut ? 3.4 : 2, 6, dt);
}
const GREIFT = new Set(['holtaus', 'sprung', 'schere', 'zielt', 'rammt', 'wirbel', 'speit', 'graebt']);
export function gegnerUpdate(dt) {
  // Niemand darf unerreichbar uebrig bleiben: nach langer Ruhe taucht der Rest neben Kai wieder auf
  S.still += dt; for (const e of gegner) if (e.st !== 'tot' && !e.lauf && (S.still > 20 || !Number.isFinite(e.pos.x + e.pos.z + e.y))) { const a = rnd(0, 6.283); e.pos.set(clamp(P.pos.x + Math.cos(a) * 5, -ARENA.x + 1, ARENA.x - 1), 0, clamp(P.pos.z + Math.sin(a) * 5, ARENA.zMin + 1, ARENA.zMax - 1)); e.vel.set(0, 0, 0); e.kb.set(0, 0, 0); e.y = 0; e.vy = 0; e.ruecken = 0; e.unten = false; e.st = 'taucht'; e.t = 0; }
  if (S.still > 20) S.still = 0;
  // Ohne Scheren und fast ohne Beine verglueht eine Krabbe von selbst
  for (const e of [...gegner]) if (!e.fest && !e.lauf && e.st !== 'tot' && e.typ !== 'speier' && beineAb(e) >= 7 && !scheren(e)) { e.hp -= e.maxhp * .12 * dt; if (e.hp <= 0) stirb(e, false, 0, 1); }
  let an = 0; for (const e of gegner) if (GREIFT.has(e.st)) an++; const max = HAERTE.angreifer(S.welle), reihe = gegner.filter(e => !e.fest && e.st === 'kommt').sort((a, b) => a.uhr - b.uhr), darf = new Set(reihe.slice(0, Math.max(0, max - an)));
  for (const e of [...gegner]) {
    if (!gegner.includes(e)) continue; e.t += dt; e.bl = Math.max(0, e.bl - Math.max(dt, 1 / 140) * 9); if (e.lauf) { e.lauf(e, dt); continue; } e.zuck = Math.max(0, e.zuck - dt * 7); const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
    if (e.fest) { koloss(e, dt, d, dx / d, dz / d); if (e.st === 'tot' && e.t > 1.5 && !e.auf) { e.auf = 1; beben(.8); ton('krachen', 1, .7); truemmer(e.pos.x, .6, e.pos.z, 30, 1.2, .2); druckwelle(e.pos.x, e.pos.z, 5, 0xffb080); splitterFallen(e.pos.x, 1, e.pos.z, 40); Z.zoom = 0; } if (e.st === 'tot' && e.t > 4.2) { weg(e); continue; } }
    else {
      krabbe(e, dt, d, dx / d, dz / d, darf.has(e)); if (!gegner.includes(e)) continue; if (e.st === 'tot' && (e.t > e.platz || (e.y <= 0 && e.t > .05))) { zerspringe(e); continue; }
      e.pos.addScaledVector(e.kb, dt); e.kb.multiplyScalar(Math.exp((e.y > 0 ? -2.4 : -7) * dt));
    }
    for (const o of gegner) if (o !== e && !o.lauf && o.st !== 'tot' && e.st !== 'tot' && !e.unten && !o.unten && Math.abs(o.y - e.y) < .8) { const ox = e.pos.x - o.pos.x, oz = e.pos.z - o.pos.z, m = e.r + o.r, q = ox * ox + oz * oz; if (q < m * m && q > 1e-6) { const od = Math.sqrt(q), s = (m - od) / od * (e.fest ? 0 : o.fest ? 1 : .5) * Math.min(1, dt * 14); e.pos.x += ox * s; e.pos.z += oz * s; } }
    if (e.st !== 'tot' && e.st !== 'taucht' && !e.unten && e.y < .5 && P.y < .9 && P.st !== 'rolle' && P.st !== 'faust') { const m = e.r + .32, px = e.pos.x - P.pos.x, pz = e.pos.z - P.pos.z, pd = Math.hypot(px, pz); if (pd < m && pd > 1e-4) { if (e.fest) { P.pos.x = e.pos.x - px / pd * m; P.pos.z = e.pos.z - pz / pd * m; } else { const s = Math.min(1, dt * 18); e.pos.x += (P.pos.x + px / pd * m - e.pos.x) * s; e.pos.z += (P.pos.z + pz / pd * m - e.pos.z) * s; } } }
    if (e.st !== 'tot' && !(e.fest && e.st === 'fliegt')) begrenze(e.pos, e.r * .6); if (!e.fest) setzePose(e, dt);
  }
  ringeUpdate(dt); splitterUpdate(dt); geschosseUpdate(dt, gegner, treffe); teileUpdate(dt, gegner, g => treffe(g, (4 + S.welle * .5) * K.schaden, 9, 3, true));
}
