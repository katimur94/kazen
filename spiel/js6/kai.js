// Kai: Bewegung mit Schwung, Kombos, Luftkampf, Steinarm und Kaze
import { THREE, V3, U, Z, ARENA, rnd, clamp, damp, winkelDamp, weich, wahl, beben, stopp, zeitlupe } from './basis.js';
import { scene, camera, ende } from './bild.js';
import { fx, B, blitz, funken, staub, sandspritzer, druckwelle, krater, Schweif, blitzFarbe, truemmer } from './fx.js';
import { tusche, umriss, Koerper, schlagkurve } from './figuren.js';
import { hindernisse, kaiLicht, blitzLicht, ufer } from './welt.js';
import { ton, tonEines } from './ton.js';
import { gegner, treffe } from './gegner.js';
import { anwenden } from './lager.js';
import { wegtreten } from './teile.js';
import { zurueckschlagen } from './geschosse.js';
import { zahl, spruch } from './anzeige.js';

export const K = { // Werte, die Verbesserungen veraendern
  schaden: 1, tempo: 1, maxhp: 100, kaze: 1, donnerZiele: 6, donnerCd: 9, faustCd: 5, faustBreite: 1, raub: 0, endWelle: 0, perfekt: .24, atem: 0, luft: 3, mira: 1, stufe: 0, reissen: 1, konter: 0, wirbel: 0, hagel: 0, ruhe: 0, ryu: 0,
};
const K0 = { ...K };
export const STUFEN = [{ n: 'Bö', col: 0x4fa8ff, f: 2 }, { n: 'Sturm', col: 0xffb52e, f: 2.5 }, { n: 'Orkan', col: 0xff4030, f: 3 }];
export const P = { obj: new THREE.Group(), neig: new THREE.Group(), dreh: new THREE.Group(), pos: V3(0, 0, 4), vel: V3(), y: 0, vy: 0, face: 0, dir: V3(0, 0, -1), hp: 100, en: 0, st: 'frei', t: 0, zug: null, hi: 0, puffer: null, pT: 0, inv: 0, spruenge: 0, luftZ: 0, modus: 0, arm: 1, cd1: 0, cd2: 0, combo: 0, comboT: 0, getroffen: new Set(), stein: 0, konter: 0, letzter: 0, mutT: 0, quetsch: 0, salto: 0, koyote: 0, schritt: 0, ziel: null, treffer: 0 };
P.neig.add(P.dreh); P.obj.add(P.neig); scene.add(P.obj);
const stufe = () => STUFEN[K.stufe];
const mult = () => K.schaden * (P.modus > 0 ? stufe().f * (P.letzter ? 1.6 : 1) : 1) * (1 + P.stein * .006) * (P.konter > 0 ? 3 : 1);

// c: Anteile im Clip (Start, Treffer, Ende), T: Sekunden (ausholen, ausschwingen), hand: Schweif, dreh: Drehung der Figur
const ZUEGE = {
  L1: { clip: 'Punch_Jab', c: [.05, .24, .75], T: [.085, .27], dmg: 1, w: 1.5, st: 3, vor: .55, hand: 'L', next: { J: 'L2', K: 'UP' } },
  L2: { clip: 'Punch_Cross', c: [.05, .29, .75], T: [.095, .28], dmg: 1, w: 1.6, st: 3.5, vor: .6, hand: 'R', next: { J: 'L3', K: 'UP' } },
  L3: { clip: 'K_Unarmed_Melee_Attack_Kick', c: [.2, .5, .96], T: [.15, .32], dmg: 2, w: 2, st: 7, vor: .7, hand: 'F', dreh: 1, next: { J: 'L4', K: 'SLAM' } },
  L4: { clip: 'Sword_Regular_C', c: [.03, .33, .72], T: [.24, .42], dmg: 4, w: 3, st: 16, vor: 1.1, arm: 2, hand: 'R', schwer: 1, hupf: 4.6, wort: 'Steinschlag', next: {} },
  SERIE: { clip: 'Sword_Heavy_Combo', c: [.02, .60, .86], T: [.98, .4], mehr: [.17, .4, .62], dmg: 2, w: 3.2, st: 6, vor: 2.4, arm: 2.1, hand: 'R', schwer: 1, linear: 1, wort: 'Sturmserie', next: { K: 'SLAM' } },
  H: { clip: 'Sword_Regular_A', c: [.08, .56, 1], T: [.17, .3], dmg: 2, w: 3, st: 9, rund: 1, arm: 1.6, hand: 'R', schwer: 1, vor: .4, next: { K: 'H2', J: 'L2' } },
  H2: { clip: 'Sword_Regular_B', c: [.08, .43, 1], T: [.15, .32], dmg: 2, w: 3, st: 9, rund: 1, arm: 1.7, hand: 'R', schwer: 1, vor: .5, next: { K: 'SLAM', J: 'L3' } },
  UP: { clip: 'OverhandThrow', c: [.4, .255, .17], T: [.13, .3], dmg: 1, w: 2.5, st: 1, launch: 11, sprung: 10.2, arm: 1.6, hand: 'R', vor: .5, wort: 'Aufwärtshaken', next: { J: 'A1', K: 'DIVE' } },
  SLAM: { clip: 'Sword_Attack', c: [.03, .32, .85], T: [.26, .45], dmg: 4, w: 3.8, rund: 1, st: 11, launch: 6.5, welle: 3.8, arm: 2.1, hand: 'R', schwer: 1, hupf: 5.2, vor: .5, wort: 'Erdspalter', next: { K: 'HAGEL' } },
  HAGEL: { clip: 'Sword_Attack', c: [.05, .32, .85], T: [.24, .5], dmg: 3, w: 2.4, st: 8, launch: 7, arm: 2.4, hand: 'R', schwer: 1, vor: .3, hagel: 1, wort: 'Steindornen', next: {} },
  WIRBEL: { clip: 'K_2H_Melee_Attack_Spin', c: [.24, .5, .82], T: [.3, .3], mehr: [.45], dmg: 3, w: 2.7, rund: 1, st: 12, arm: 1.8, hand: 'R', schwer: 1, vor: .4, dreh: 2, wort: 'Wirbelsturm', next: { J: 'L3', K: 'SLAM' } },
  TRITT: { clip: 'Slide_Start', c: [.3, .9, 1], T: [.16, .3], dmg: 2, w: 2.3, st: 10, vor: 4.4, hand: 'F', hupf: 4.4, durch: 1, wort: 'Windtritt', next: { J: 'L2', K: 'UP' } },
  DASH: { clip: 'Sword_Dash', c: [.02, .19, .8], T: [.14, .4], dmg: 3, w: 2.8, st: 12, vor: 4.6, arm: 1.8, hand: 'R', schwer: 1, durch: 1, wort: 'Sturmangriff', next: { J: 'L3', K: 'SLAM' } },
  A1: { clip: 'Punch_Jab', c: [.05, .24, .75], T: [.08, .24], dmg: 1, w: 2.6, st: 1, luft: 1, hand: 'L', next: { J: 'A2', K: 'DIVE' } },
  A2: { clip: 'K_Unarmed_Melee_Attack_Kick', c: [.2, .5, .96], T: [.13, .26], dmg: 1, w: 2.7, st: 1, luft: 1, hand: 'F', dreh: 1, next: { J: 'A3', K: 'DIVE' } },
  A3: { clip: 'Sword_Attack', c: [.05, .32, .85], T: [.17, .32], dmg: 3, w: 3, st: 5, luft: 1, launch: -22, arm: 1.9, hand: 'R', schwer: 1, wort: 'Schmetterschlag', next: { K: 'DIVE' } },
};
export { ZUEGE };
let koerper = null, modell = null; const kn = {}, schweif = { R: new Schweif(0x8fd0ff), L: new Schweif(0xcfe4ff), F: new Schweif(0xcfe4ff) };
const v1 = V3(), v2 = V3(), v3 = V3(), v4 = V3(), hand = V3(), ell = V3(), dauerT = { b: 0, a: 0 };
let mat = null, rand = null;
export function kaiBauen(g) {
  modell = g.scene; P.dreh.add(modell); modell.traverse(o => { if (o.isSkinnedMesh) { mat = tusche(o.material.map, { rand: .8 }); o.material = mat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; kn.mesh = o; } });
  { // Ausgangspunkt der Versteinerung: die rechte Hand in der Ruhehaltung
    const g = kn.mesh.geometry, ix = g.attributes.skinIndex, sw = g.attributes.skinWeight, h = kn.mesh.skeleton.bones.findIndex(b => b.name === 'RightHand'), p = g.attributes.position, m = V3(), q = V3(); let n = 0, r = 0; for (let i = 0; i < p.count; i++) if (ix.getX(i) === h && sw.getX(i) > .5) { m.add(q.fromBufferAttribute(p, i)); n++; } m.divideScalar(Math.max(1, n)); for (let i = 0; i < p.count; i++) r = Math.max(r, q.fromBufferAttribute(p, i).distanceTo(m)); mat.userData.u.uSM.value.copy(m); mat.userData.u.uSR.value = r;
  }
  rand = umriss(kn.mesh, .011); kn.mesh.renderOrder = rand.renderOrder = 2;
  { // Umrissfarbe, wenn Kai hinter Felsen oder Fahnen steht
    const m = new THREE.MeshBasicMaterial({ color: 0x4f86c8, depthFunc: THREE.GreaterDepth, depthWrite: false }), o = new THREE.SkinnedMesh(kn.mesh.geometry, m); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5) discard;'); };
    o.bind(kn.mesh.skeleton, kn.mesh.bindMatrix); o.position.copy(kn.mesh.position); o.quaternion.copy(kn.mesh.quaternion); o.scale.copy(kn.mesh.scale); o.frustumCulled = false; o.renderOrder = 1; kn.mesh.parent.add(o);
  }
  for (const [k, n] of Object.entries({ arm: 'RightArm', ell: 'RightForeArm', R: 'RightHand', L: 'LeftHand', LE: 'LeftForeArm', F: 'RightToeBase', FK: 'RightLeg', fl: 'LeftFoot', fr: 'RightFoot', brust: 'Spine', kopf: 'Head' })) kn[k] = modell.getObjectByName(n);
  koerper = new Koerper(modell, g.animations, [['Idle_Loop', 0, 1], ['Walk_Loop', 1.7, 1.45], ['Jog_Fwd_Loop', 5, 3.1], ['Sprint_Loop', 8.6, 4.4]]); P.koerper = koerper;
}
const G = 27;
const abkling = (n, v) => { P[n] = v; };
function naechster(maxd, nurVorn) {
  let b = null, bd = maxd; for (const e of gegner) { if (e.st === 'tot' || e.st === 'taucht' || e.unten) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) - e.r; let s = d; if (nurVorn) { const c = (dx * nurVorn.x + dz * nurVorn.z) / (d + e.r + 1e-3); s = d * (1.7 - c); if (c < -.2) s += 3; } if (d < maxd && s < bd + 2) { if (!b || s < bd) { bd = s; b = e; } } } return b;
}
function zielen(maxd) { const z = naechster(maxd, ein.lengthSq() > .02 ? ein : P.dir); P.ziel = z; if (z) P.dir.set(z.pos.x - P.pos.x, 0, z.pos.z - P.pos.z).normalize(); else if (ein.lengthSq() > .02) P.dir.copy(ein).normalize(); return z; }
function starte(k) {
  const m = ZUEGE[k]; P.st = 'zug'; P.zug = k; P.t = 0; P.hi = 0; P.puffer = null; P.getroffen.clear();
  const z = zielen(m.vor > 2 ? 8 : 5.2); const tf = P.modus > 0 ? .84 : 1; P.T1 = m.T[0] * tf; P.T2 = m.T[1] * tf;
  let weg = m.vor ?? .3; if (z && !m.durch) { const d = Math.hypot(z.pos.x - P.pos.x, z.pos.z - P.pos.z) - z.r - .42; weg = clamp(d, 0, m.rund ? 1.6 : 2.7); } P.weg = weg; P.wegIst = 0; P.wegT = P.T1 + (m.durch ? .12 : .03);
  const f = m.linear ? t => t < P.T1 ? m.c[0] + (m.c[1] - m.c[0]) * t / P.T1 : m.c[1] + (m.c[2] - m.c[1]) * Math.min(1, (t - P.T1) / P.T2) : schlagkurve(m.c[0], m.c[1], m.c[2], P.T1, P.T2);
  koerper.spiel(m.clip, { fade: k[0] === 'A' ? .05 : .07, f }); P.vel.multiplyScalar(.2);
  if (m.luft) { P.vy = Math.max(P.vy, 2.4); P.luftZ++; if (z && z.y > .3) P.vy = clamp((z.y - P.y) * 5 + 2, 1, 6); }
  if (m.hupf && P.y <= 0) { P.y = .001; P.vy = m.hupf; P.hupf = 1; }
  ton(m.schwer ? 'schwung2' : 'schwung', m.schwer ? .8 : .5, m.schwer ? .9 : rnd(1, 1.25));
  if (m.wort) spruch(m.wort);
}
function trefferBereich(m, dm, st) {
  let n = 0; const w = m.w * (P.modus > 0 ? 1.2 : 1);
  for (const e of [...gegner]) {
    if (e.st === 'tot' || e.unten) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d - e.r > w) continue;
    if (!m.rund && d > .9 && (dx * P.dir.x + dz * P.dir.z) / d < .25) continue; if (Math.abs(e.y - P.y) > 2.4 && !e.fest) continue;
    treffe(e, dm * mult(), st ?? m.st, m.launch || 0, !!m.schwer); n++;
  } return n;
}
function aufprall(m, letzter = true) {
  const n = trefferBereich(m, m.dmg, letzter ? undefined : 2.5), hp = kn[m.hand === 'F' ? 'F' : m.hand].getWorldPosition(v4), c = stufe().col;
  wegtreten(P.pos.x, P.pos.z, P.dir, 1.7); zurueckschlagen(P.dir, 2.5);
  if (n) { P.treffer += n; stopp(m.schwer ? .085 : .042); beben(m.schwer ? .42 : .16); Z.stoss.addScaledVector(P.dir, m.schwer ? .3 : .12); if (K.raub) P.hp = Math.min(K.maxhp, P.hp + K.raub * n); }
  if (m.schwer || P.modus > 0) fx(B.glanz, hp.x, hp.y, hp.z, { col: P.modus > 0 ? c : 0xbfe4ff, hell: 2.5, s0: .8, s1: 2.6, life: .13 });
  if (m.schwer && n) { blitz(hp, v1.copy(hp).add(v2.set(rnd(-1.2, 1.2), rnd(-.4, 1.2), rnd(-1.2, 1.2))), { n: 6, w: .15, life: .14, ast: 1 }); ton('bass', .55); }
  if (n && P.konter > 0) { P.konter = 0; spruch('Konter', 1); beben(.6); stopp(.12); }
  if (m.hagel) for (let i = 1; i <= 7; i++) dornen.push({ x: P.pos.x + P.dir.x * i * 1.35, z: P.pos.z + P.dir.z * i * 1.35, t: -i * .055, hi: 0 });
  if (m.dreh === 2) druckwelle(P.pos.x, P.pos.z, 2.8, c, 1.2);
  if (m.welle && P.y < .7) welle(m.welle, 0);
  if (letzter && K.endWelle && m.schwer && n && !m.welle) { druckwelle(P.pos.x + P.dir.x, P.pos.z + P.dir.z, 2.4, c); trefferBereich({ w: 3.4, rund: 1, launch: 4 }, K.endWelle, 8); }
  if (m.luft && n) P.vy = Math.max(P.vy, 3.6);
  if (m.sprung) { if (n) { P.vy = m.sprung; P.y = Math.max(P.y, .01); P.spruenge = 1; P.luftZ = 0; } }
  return n;
}
function welle(r, dmg, col = P.modus > 0 ? stufe().col : 0x9fd4ff) {
  const x = P.pos.x + P.dir.x * .8, z = P.pos.z + P.dir.z * .8; druckwelle(x, z, r, col); krater(x, z, r * .55, P.modus > 0 ? col : 0x3f8fd8); truemmer(x, .1, z, Math.round(4 + r * 2), .8, .07 + r * .012); beben(.55); ton('bass', .9); tonEines('stein', 3, .8, .8); ton('krachen', .35, 1.2);
  if (P.modus > 0) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rnd(-.2, .2); blitz(V3(x, .35, z), V3(x + Math.cos(a) * r, .15, z + Math.sin(a) * r), { w: .13, life: .22, ast: 1 }); }
  if (dmg) for (const e of [...gegner]) if (e.st !== 'tot' && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.r < r && e.y < 2) treffe(e, dmg * mult(), 10, 7, true);
}
function sturz() { P.st = 'sturz'; P.t = 0; P.vy = 3.5; koerper.spiel('Sword_Attack', { fade: .06, f: t => .05 + Math.min(1, t / .16) * .19 }); spruch('Sturzschlag'); ton('schwung2', .8, .8); P.quetsch = -.1; }
function landen(v) {
  P.spruenge = 0; P.luftZ = 0; P.salto = 0; const im = ufer(P.pos.x, Z.zeit) > P.pos.z; staub(P.pos.x, P.pos.z, 4, .8); ton(im ? 'platschen' : 'landen', im ? .35 : .4); P.quetsch = clamp(-v * .016, .05, .24); P.hupf = 0;
  if (P.st === 'sturz') { P.st = 'land'; P.t = 0; P.dauer = .3; koerper.spiel('Sword_Attack', { fade: .03, f: t => .32 + Math.min(1, t / .5) * .4 }); welle(4.2, 4); stopp(.09); beben(.75); Z.stoss.y -= .5; return; }
  if (P.st === 'zug' && ZUEGE[P.zug].luft) P.st = 'frei';
  if (P.st === 'frei') { if (P.vel.length() < 2.5 && v < -9) { koerper.spiel('Jump_Land', { fade: .04, f: t => .1 + t / .7 * .9 }); P.landA = .4; } else koerper.aus(.12); }
}
export function schaden(d, von, wucht = 1) {
  if (P.st === 'tot') return false;
  if (P.st === 'rolle' && P.t < K.perfekt + .1) { if (!P.perf) { P.perf = 1; zeitlupe(.75, .28); P.en = Math.min(100, P.en + 22); P.stein = Math.max(0, P.stein - 2); if (K.konter) P.konter = 2.6; spruch('Windschritt', 1); ton('glocke', .25, 1.6); fx(B.ring, P.pos.x, 1, P.pos.z, { col: 0xbfe8ff, hell: 2, s0: .5, s1: 5, life: .4 }); } return false; }
  if (P.inv > 0) return false;
  d = Math.round(P.modus > 0 ? d * .6 : d);
  P.hp -= d; P.inv = .75; beben(.5); P.combo = 0; ende.uniforms.uWeh.value = .85; stopp(.06); if (Z.vib && navigator.vibrate) navigator.vibrate(35);
  const p = V3(P.pos.x, P.y + 1.1, P.pos.z); funken(p, 9, 0xff6040); zahl(p, '-' + d, 'weh'); tonEines('wucht', 3, .9, .85);
  if (P.hp <= 0) {
    if (K.atem > 0) { K.atem--; P.hp = Math.round(K.maxhp * .5); spruch('Zweiter Atem', 1); P.en = 100; kazen(); return true; }
    P.hp = 0; P.st = 'tot'; P.t = 0; P.modus = 0; koerper.spiel('Death01', { fade: .1, ts: 1 }); zeitlupe(1.2, .3); ton('fels', .7, .7); return true;
  }
  if (P.st === 'faust' || P.st === 'ausbruch' || P.modus > 0 || !wucht) return true;
  P.st = 'getroffen'; P.t = 0; P.dauer = .3 + wucht * .06; koerper.spiel(wucht > 1 ? 'Hit_Knockback' : 'Hit_Chest', { fade: .04, f: wucht > 1 ? t => Math.min(.35, t * .7) : t => t / .42 });
  P.vel.set(P.pos.x - von.x, 0, P.pos.z - von.z).normalize().multiplyScalar(7 * wucht); if (wucht > 1 && P.y <= 0) { P.y = .01; P.vy = 5; } return true;
}
export function begrenze(pos, r) {
  pos.x = clamp(pos.x, -ARENA.x, ARENA.x); pos.z = clamp(pos.z, ARENA.zMin, ARENA.zMax);
  for (const f of hindernisse) { const dx = pos.x - f.x, dz = pos.z - f.z, m = f.r + r, q = dx * dx + dz * dz; if (q < m * m && q > 1e-6) { const d = Math.sqrt(q); pos.x = f.x + dx / d * m; pos.z = f.z + dz / d * m; } }
}
function rolle() {
  if (ein.lengthSq() > .02) P.dir.copy(ein).normalize(); P.st = 'rolle'; P.t = 0; P.perf = 0; P.inv = Math.max(P.inv, .12); koerper.spiel('Roll', { fade: .05, f: t => .04 + Math.min(1, t / .52) * .8 }); staub(P.pos.x, P.pos.z, 5, .8); ton('stoff', .7); ton('schwung', .4, .8);
}
function steinAuf(n) { P.stein = Math.min(P.letzter ? 100 : 99, P.stein + n); }
function versteinern() { P.st = 'tot'; P.t = 0; P.hp = 0; P.stein = 100; P.versteint = 1; P.vel.set(0, 0, 0); zeitlupe(1.2, .3); ton('fels', 1, .6); ton('grollen', .8, .7); beben(.6); spruch('Kai wird zu Stein', 1); }
function steinfaust() { steinAuf(1); P.cd1 = K.faustCd * (P.modus > 0 ? .5 : 1); P.st = 'faust'; P.t = 0; P.hi = 0; P.getroffen.clear(); zielen(13); P.vel.set(0, 0, 0); koerper.spiel('Melee_Hook', { fade: .07, f: t => t < .3 ? .12 + .24 * weich(0, .22, t) : .36 + .5 * weich(.3, .4, t) }); spruch('Steinfaust'); ton('grollen', .5, 1.6); ton('knistern', .7); }
function donner() { steinAuf(1); P.cd2 = K.donnerCd * (P.modus > 0 ? .5 : 1); P.st = 'donner'; P.t = 0; P.hi = 0; P.vel.set(0, 0, 0); koerper.spiel('K_Spellcast_Raise', { fade: .08, f: t => .04 + Math.min(1, t / .26) * .3 }); spruch('Schwarzer Donner'); ton('knistern', .9, .8); }
function kazen() {
  P.letzter = P.stein + 10 >= 100 ? 1 : 0; steinAuf(10); if (P.letzter) { P.stein = 99; spruch('Letzter Sturm', 1); }
  P.modus = 12; P.en = 100; P.st = 'ausbruch'; P.t = 0; P.hi = 0; P.inv = 1.5; P.vel.set(0, 0, 0); koerper.spiel('Jump_Land', { fade: .08, f: t => .1 + Math.min(.1, t * .12) }); blitzFarbe.value.set(stufe().col); mat.userData.u.uAC.value.set(stufe().col); schweif.R.u.col.value.set(stufe().col); zeitlupe(.75, .4); Z.zoom = 1; ton('herz', 1, .9); ton('grollen', .7, .8);
}
function ausbruchKnall() {
  const c = stufe().col, x = P.pos.x, z = P.pos.z; koerper.spiel('K_Cheer', { fade: .06, f: t => .2 + Math.min(.3, t * .4) }); druckwelle(x, z, 7.5, c, 1.8); krater(x, z, 3, c); beben(1); stopp(.1); Z.blitz = .2; ton('kraft', 1); ton('donner', .8, 1.1); ton('bass', 1, .8); truemmer(x, .2, z, 26, 1.3, .1); spruch('Kaze: ' + stufe().n, 1);
  for (let i = 0; i < 28; i++) { const a = rnd(0, 6.283), r = rnd(.3, 4); fx(B.flamme, x + Math.cos(a) * r, .4, z + Math.sin(a) * r, { col: c, hell: 1.1, v: [Math.cos(a) * 2, rnd(3, 8), Math.sin(a) * 2], w: 1, life: rnd(.4, .9), s0: rnd(1, 2.2), s1: .4, rot: rnd(-.5, .5) }); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rnd(-.2, .2); blitz(V3(x, 1.1, z), V3(x + Math.cos(a) * 6.5, .2, z + Math.sin(a) * 6.5), { w: .26, life: .4, ast: 2, j: .5, n: 11 }); }
  for (const e of [...gegner]) if (e.st !== 'tot' && Math.hypot(e.pos.x - x, e.pos.z - z) < 7.5) treffe(e, 3 * K.schaden, 16, 8, true);
}
// Steindornen: brechen nacheinander aus dem Sand
const dornen = [], DN = 14, dg = new THREE.ConeGeometry(.42, 1.9, 5); dg.translate(0, .75, 0); const dm = new THREE.InstancedMesh(dg, new THREE.MeshLambertMaterial({ color: 0x8f949c, emissive: 0x0a2038, flatShading: true }), DN), d3 = new THREE.Object3D(); dm.frustumCulled = false; dm.castShadow = true; scene.add(dm);
function dornenUpdate(dt) {
  for (let i = dornen.length - 1; i >= 0; i--) { const s = dornen[i]; s.t += dt; if (!s.hi && s.t > 0) { s.hi = 1; krater(s.x, s.z, .8, 0x4fa8ff, 4); truemmer(s.x, .2, s.z, 5, .9, .09); sandspritzer(s.x, s.z, 5); tonEines('stein', 3, .7, .8); beben(.25); for (const e of [...gegner]) if (e.st !== 'tot' && Math.hypot(e.pos.x - s.x, e.pos.z - s.z) < 1.1 + e.r && !P.getroffen.has(e)) { P.getroffen.add(e); treffe(e, 5 * mult(), 5, 9, true); } } if (s.t > 1.1) dornen.splice(i, 1); }
  for (let i = 0; i < DN; i++) { const s = dornen[i], h = s && s.t > 0 ? weich(0, .1, s.t) * (1 - weich(.75, 1.1, s.t)) : 0; if (s) { d3.position.set(s.x, -.1, s.z); d3.rotation.set(P.dir.z * .3, i * 1.7, -P.dir.x * .3); } d3.scale.setScalar(Math.max(.0001, h * (1 + (i % 3) * .18))); d3.updateMatrix(); dm.setMatrixAt(i, d3.matrix); } dm.instanceMatrix.needsUpdate = true;
}
export const ein = V3(); export const E = { J: 0, K: 0, sprung: 0, rolle: 0, s1: 0, s2: 0, s3: 0, halt: 0, haltSprung: 0 }; // Druecke dieses Bildes
export function kaiUpdate(dt, echt) {
  P.inv = Math.max(0, P.inv - dt); P.t += dt; P.cd1 = Math.max(0, P.cd1 - dt); P.cd2 = Math.max(0, P.cd2 - dt); P.koyote -= dt; P.pT -= echt; P.konter = Math.max(0, P.konter - dt); P.mutT -= echt; dornenUpdate(dt);
  if (P.modus > 0 && P.st !== 'ausbruch') { P.modus -= dt; P.en = Math.max(0, P.modus / 12 * 100); if (P.modus <= 0) { P.modus = 0; P.en = 0; if (P.letzter && P.st !== 'tot') { P.letzter = 0; versteinern(); } blitzFarbe.value.set(0x3f92ff); mat.userData.u.uAC.value.set(0x4fa8ff); schweif.R.u.col.value.set(0x8fd0ff); } }
  if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.combo = 0; }
  const m0 = ein.length(), bewegt = m0 > .15, luft = P.y > 0 || P.vy > 0, rennt = m0 > .93 && P.renn;
  for (const k of ['J', 'K', 'sprung', 'rolle', 's1', 's2', 's3']) if (E[k]) { P.puffer = k; P.pT = .34; } if (P.pT <= 0) P.puffer = null; if (!P.puffer && E.halt) P.puffer = 'J', P.pT = .05;
  const kann = k => k === 's1' ? P.cd1 <= 0 : k === 's2' ? P.cd2 <= 0 : k === 's3' ? P.en >= 100 && P.modus <= 0 : true;
  const nimm = () => { const k = P.puffer; P.puffer = null; return k; };
  let armZ = P.modus > 0 ? 1.75 : 1, ziel = 0, lenk = 14; const vmax = (rennt ? 8.4 : 5.4 * clamp(m0 * 1.08, 0, 1)) * K.tempo * (P.modus > 0 ? 1.18 : 1) * (1 - P.stein * .0022);
  const aktion = (nurFertig) => { // versucht den gepufferten Knopf auszufuehren
    const k = P.puffer; if (!k || !kann(k)) return false;
    if (k === 's3') { nimm(); if (P.stein + 10 >= 100 && P.mutT <= 0) { P.mutT = 2.2; spruch('Kai würde versteinern! Noch einmal drücken', 1); ton('herz', 1); return false; } kazen(); } else if (k === 's1') { nimm(); steinfaust(); } else if (k === 's2') { nimm(); donner(); }
    else if (k === 'rolle') { if (luft) return false; nimm(); rolle(); }
    else if (k === 'sprung') { if (P.spruenge >= 2 && !(P.koyote > 0 && !P.spruenge)) return false; nimm(); springe(); }
    else if (k === 'J') { if (luft) { if (P.luftZ >= K.luft) return false; nimm(); starte('A' + (P.luftZ % 3 + 1)); } else { nimm(); starte(rennt && P.vel.length() > 6 ? 'TRITT' : 'L1'); } }
    else if (k === 'K') { if (luft) { if (P.y < .5) return false; nimm(); sturz(); } else { nimm(); starte(rennt && P.vel.length() > 6 ? 'DASH' : 'H'); } }
    return true;
  };
  function springe() { const d2 = luft && P.koyote <= 0; P.st = 'frei'; P.vy = d2 ? 9.2 : 10; P.y = Math.max(P.y, .01); P.spruenge = d2 ? 2 : 1; P.koyote = 0; if (bewegt) { P.dir.copy(ein).normalize(); if (d2) P.vel.copy(P.dir).multiplyScalar(Math.max(P.vel.length(), 5)); }
    if (d2) { P.salto = 1; koerper.spiel('NinjaJump_Idle_Loop', { fade: .06, loop: 1 }); fx(B.ring, P.pos.x, P.y + .1, P.pos.z, { col: 0xdff0ff, hell: 1.5, art: 1, s0: .4, s1: 2.6, life: .3 }); ton('schwung', .5, 1.4); } else { koerper.spiel('Jump_Start', { fade: .05, f: t => .1 + Math.min(.85, t * 1.1) }); staub(P.pos.x, P.pos.z, 4, .7); ton('stoff', .6, 1.2); } P.quetsch = -.12; }

  if (P.st === 'tot') { }
  else if (P.st === 'getroffen') { P.vel.multiplyScalar(Math.exp(-7 * dt)); if (P.t >= P.dauer) { P.st = 'frei'; koerper.aus(.2); } else if (P.t > .14 && P.puffer === 'rolle') aktion(); }
  else if (P.st === 'rolle') {
    const k = P.t / .5; P.vel.copy(P.dir).multiplyScalar(12.4 * (1 - k * k * .62)); if (Math.random() < dt * 20) staub(P.pos.x, P.pos.z, 1, .6);
    if (P.t > .32 && P.puffer === 'J' && K.wirbel) { nimm(); starte('WIRBEL'); } else if (P.t > .4 && P.puffer && aktion()) { } else if (P.t >= .5) { P.st = 'frei'; koerper.aus(.16); if (!bewegt) P.vel.multiplyScalar(.35); }
  }
  else if (P.st === 'ausbruch') { armZ = 2.3; if (P.hi === 0) { for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) { const a = rnd(0, 6.283); blitz(V3(P.pos.x + Math.cos(a) * 1.6, .1, P.pos.z + Math.sin(a) * 1.6), V3(P.pos.x, 1, P.pos.z), { n: 6, w: .12, life: .1 }); fx(B.glanz, P.pos.x + Math.cos(a) * 3, rnd(.2, 2), P.pos.z + Math.sin(a) * 3, { col: stufe().col, hell: 3, s0: .25, s1: .05, v: [-Math.cos(a) * 9, 0, -Math.sin(a) * 9], life: .3 }); } if (P.t > .38) { P.hi = 1; ausbruchKnall(); } } else if (P.t > .85) { P.st = 'frei'; koerper.aus(.2); Z.zoom = 0; } }
  else if (P.st === 'land') { if (P.t >= P.dauer * .7 && aktion()) { } else if (P.t >= P.dauer) { P.st = 'frei'; koerper.aus(.2); } }
  else if (P.st === 'sturz') { armZ = 2.2; if (P.t > .14) { P.vy = -34; if (Math.random() < dt * 60) fx(B.glanz, P.pos.x, P.y + 1.4, P.pos.z, { col: 0x8fd0ff, hell: 1.6, s0: .9, s1: .2, life: .2 }); } P.vel.set(ein.x * 3, 0, ein.z * 3); }
  else if (P.st === 'faust') {
    armZ = 2.7;
    if (P.t < .3) { if (Math.random() < dt * 55) blitz(hand, v1.copy(hand).add(v2.set(rnd(-1, 1), rnd(-.3, 1.2), rnd(-1, 1))), { n: 5, w: .11, life: .09 }); if (Math.random() < dt * 30) { const a = rnd(0, 6.283); fx(B.glanz, hand.x + Math.cos(a) * 1.2, hand.y + rnd(-.6, .8), hand.z + Math.sin(a) * 1.2, { col: P.modus > 0 ? stufe().col : 0x6fc0ff, hell: 3, s0: .2, s1: .04, v: [-Math.cos(a) * 5, 0, -Math.sin(a) * 5], life: .22 }); } P.vel.copy(P.dir).multiplyScalar(-1.2); }
    else {
      if (P.hi === 0) { P.hi = 1; P.inv = Math.max(P.inv, .4); beben(.35); Z.zoom = -.6; ton('donner', .45, 1.7); ton('schwung2', 1, .7); druckwelle(P.pos.x, P.pos.z, 1.8, 0x8fd0ff); }
      const q = (P.t - .3) / .27; P.vel.copy(P.dir).multiplyScalar(30 * (1 - q * .45)); schweif.R.an = .08;
      fx(B.rauch, P.pos.x + rnd(-.3, .3), rnd(.2, .8), P.pos.z + rnd(-.3, .3), { col: 0x9fb4c8, add: 0, op: .35, life: .4, s0: .9, s1: 2.2, rot: rnd(0, 6) }); fx(B.glanz, hand.x, hand.y, hand.z, { col: P.modus > 0 ? stufe().col : 0x5fb4ff, hell: 1.8, s0: 1.4, s1: .5, life: .16 });
      if (Math.random() < dt * 60) blitz(hand, v1.copy(hand).addScaledVector(P.dir, -rnd(1.5, 3)).add(v2.set(rnd(-.6, .6), rnd(-.4, .6), rnd(-.6, .6))), { n: 6, w: .15, life: .15 });
      for (const e of [...gegner]) { if (e.st === 'tot' || P.getroffen.has(e)) continue; if (Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) - e.r < 1.5 * K.faustBreite && e.y < 2.4) { P.getroffen.add(e); treffe(e, 5 * mult(), 19, 6, true); stopp(.05); beben(.4); ton('bass', .6); if (e.fest) P.t = Math.max(P.t, .55); } }
      if (P.t > .57) { P.st = 'frei'; koerper.aus(.22); P.vel.multiplyScalar(.25); druckwelle(P.pos.x + P.dir.x, P.pos.z + P.dir.z, 2.4); krater(P.pos.x + P.dir.x, P.pos.z + P.dir.z, 1.3, 0x4fa8ff); Z.zoom = 0; }
    }
  }
  else if (P.st === 'donner') {
    armZ = 2; P.vel.multiplyScalar(Math.exp(-10 * dt)); if (P.hi === 0 && Math.random() < dt * 50) blitz(hand, v1.copy(hand).add(v2.set(rnd(-.8, .8), rnd(.3, 1.6), rnd(-.8, .8))), { n: 5, w: .11, life: .1 });
    if (P.hi === 0 && P.t > .3) {
      P.hi = 1; koerper.spiel('Sword_Attack', { fade: .05, f: t => .24 + Math.min(1, t / .1) * .08 + weich(.1, .5, t) * .4 }); beben(.7); Z.blitz = .3; ton('donner', 1, rnd(.95, 1.15)); ton('bass', .8);
      const zs = gegner.filter(e => e.st !== 'tot').map(e => [Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z), e]).filter(a => a[0] < 15).sort((a, b) => a[0] - b[0]).slice(0, K.donnerZiele + (P.modus > 0 ? 3 : 0)).map(a => a[1]);
      const schlag = (x, y, z, w) => { blitz(V3(x + rnd(-1.5, 1.5), 9, z - rnd(2, 5)), V3(x, y, z), { n: 13, j: .5, w, life: .3, ast: 3, astL: 1.5 }); fx(B.glanz, x, y + .3, z, { col: P.modus > 0 ? stufe().col : 0x6fb8ff, hell: 1.8, s0: 1, s1: 3, life: .2 }); krater(x, z, .8, P.modus > 0 ? stufe().col : 0x4fa8ff, 4); sandspritzer(x, z, 5); };
      for (const e of zs) { schlag(e.pos.x, e.y + .2, e.pos.z, .26); treffe(e, 4 * mult(), 5, 6, true); }
      for (let i = zs.length; i < 4; i++) { const a = rnd(0, 6.283), r = rnd(3, 8); schlag(P.pos.x + Math.cos(a) * r, .1, P.pos.z + Math.sin(a) * r, .15); }
    }
    if (P.t > .52 && aktion()) { } else if (P.t > .75) { P.st = 'frei'; koerper.aus(.2); }
  }
  else if (P.st === 'zug') {
    const m = ZUEGE[P.zug], T = P.T1 + P.T2; if (m.arm) armZ = Math.max(armZ, m.arm + (P.modus > 0 ? .4 : 0));
    // Schritt zum Ziel: weich angeschoben statt konstant geschoben
    { const k = clamp(P.t / P.wegT, 0, 1), s = P.weg * (m.durch ? 1 - (1 - k) ** 2 : weich(0, 1, k)), d = s - P.wegIst; P.wegIst = s; P.vel.multiplyScalar(Math.exp(-14 * dt)); P.pos.addScaledVector(P.dir, d); }
    if (P.ziel && P.t < P.T1 && P.ziel.st !== 'tot') { v1.set(P.ziel.pos.x - P.pos.x, 0, P.ziel.pos.z - P.pos.z); if (v1.lengthSq() > .1) P.dir.lerp(v1.normalize(), 1 - Math.exp(-16 * dt)).normalize(); }
    if (P.t > P.T1 * .45 && P.t < P.T1 + .1) schweif[m.hand].an = .03; schweif[m.hand].breit = m.schwer ? 1.25 : .8;
    if (m.mehr) while (P.hi < m.mehr.length && P.t >= P.T1 * m.mehr[P.hi]) { P.hi++; zielen(4); aufprall(m, false); schweif.R.an = .1; ton('schwung2', .6, 1.1); }
    const nr = (m.mehr?.length ?? 0);
    if (P.hi === nr && P.t >= P.T1) { P.hi = nr + 1; aufprall(m); }
    if (P.hi > nr) {
      const f = (P.t - P.T1) / P.T2, k = P.puffer;
      if (k && k[0] === 's' && k !== 'sprung' && kann(k)) { if (!luft || k !== 's3') aktion(); }
      else if (k === 'rolle' && !luft) aktion();
      else if (k === 'sprung' && f > .15 && P.spruenge < 2) aktion();
      else if ((k === 'J' || k === 'K') && f > (m.schwer ? .34 : .2)) {
        let n = m.next[k]; if (n === 'HAGEL' && !K.hagel) n = null; if (n === 'L4' && P.modus > 0) n = 'SERIE';
        if (n === 'DIVE') { if (P.y > .3) { nimm(); sturz(); } else n = null; } else if (n && ZUEGE[n].luft && P.y <= .3) n = k === 'J' ? 'L1' : null; else if (n && ZUEGE[n].luft && P.luftZ >= K.luft) n = null;
        if (n && n !== 'DIVE' && (!luft || ZUEGE[n].luft || P.hupf)) { nimm(); starte(n); } else if (!n && f > .62) { P.st = 'frei'; if (!aktion()) koerper.aus(.2); }
      }
      else if (bewegt && f > (m.schwer ? .6 : .42) && !luft) { P.st = 'frei'; koerper.aus(.2); }
      if (P.st === 'zug' && P.t >= T) { P.st = 'frei'; koerper.aus(.22); }
    }
  }
  if (P.st === 'frei' && !aktion()) {
    ziel = 1; if (bewegt) { P.dir.lerp(v1.copy(ein).normalize(), 1 - Math.exp(-(luft ? 7 : 16) * dt)); if (P.dir.lengthSq() < .01) P.dir.copy(v1); P.dir.normalize(); }
    v1.copy(ein); if (bewegt) v1.normalize().multiplyScalar(vmax); else v1.set(0, 0, 0); lenk = luft ? 5 : bewegt ? 11 : 13; P.vel.x = damp(P.vel.x, v1.x, lenk, dt); P.vel.z = damp(P.vel.z, v1.z, lenk, dt);
    if (P.landA > 0) { P.landA -= dt; if (P.landA <= 0 || bewegt) { P.landA = 0; koerper.aus(.2); } }
    if (luft && P.vy < -3 && P.salto <= 0) koerper.spiel('Jump_Loop', { halten: 1, loop: 1, fade: .18 });
  }
  if (P.st !== 'zug') P.pos.addScaledVector(P.vel, dt); else P.pos.addScaledVector(P.vel, dt);
  // Hoehe: kurzer Druck = kleiner Sprung
  if (P.y > 0 || P.vy > 0) {
    const g = P.st === 'zug' && ZUEGE[P.zug].luft ? 11 : P.st === 'faust' || P.st === 'donner' ? 5 : P.st === 'sturz' ? (P.t < .14 ? 20 : 0) : P.vy > 0 && !E.haltSprung && P.st === 'frei' && !P.salto ? G * 1.7 : P.vy < 0 ? G * 1.2 : G;
    P.vy -= g * dt; P.y += P.vy * dt; if (P.y <= 0) { const v = P.vy; P.y = 0; P.vy = 0; landen(v); }
  } else P.koyote = .1;
  begrenze(P.pos, .4);
  // Haltung: in Kurven legen, beim Anlaufen vorbeugen, Stauchen beim Landen
  P.face = winkelDamp(P.face, Math.atan2(P.dir.x, P.dir.z), P.st === 'zug' ? 26 : 15, dt);
  const s = Math.sin(P.face), c = Math.cos(P.face), va = P.velAlt ??= V3(), ax = (P.vel.x - va.x) / Math.max(dt, .004), az = (P.vel.z - va.z) / Math.max(dt, .004); va.copy(P.vel);
  const vorn = clamp((ax * s + az * c) * .0042, -.2, .22) + (P.st === 'frei' ? P.vel.length() * .006 : 0), seit = clamp((ax * c - az * s) * .0052, -.3, .3);
  P.nv = damp(P.nv ?? 0, P.st === 'frei' || P.st === 'rolle' ? vorn : 0, 9, dt); P.ns = damp(P.ns ?? 0, P.st === 'frei' ? seit : 0, 9, dt);
  P.neig.rotation.set(P.nv, 0, -P.ns);
  const zu = P.st === 'zug' && ZUEGE[P.zug].dreh ? weich(0, P.T1 * 1.25, P.t) * 6.283 * ZUEGE[P.zug].dreh : 0; P.dreh.rotation.y = zu;
  if (P.salto > 0) { P.salto = Math.max(0, P.salto - dt / .42); P.dreh.rotation.x = (1 - P.salto) * 6.283; P.dreh.position.set(0, .8 - Math.cos(P.dreh.rotation.x) * .8, -Math.sin(P.dreh.rotation.x) * .8); if (P.salto <= 0) koerper.spiel('Jump_Loop', { loop: 1, fade: .15 }); } else { P.dreh.rotation.x = 0; P.dreh.position.set(0, 0, 0); }
  P.quetsch = damp(P.quetsch, 0, 11, dt); P.neig.scale.set(1 + P.quetsch * .5, 1 - P.quetsch, 1 + P.quetsch * .5);
  P.obj.position.set(P.pos.x, P.y, P.pos.z); P.obj.rotation.y = P.face;
  mat.userData.u.uBlitz.value = P.inv > 0 && P.st === 'getroffen' ? .32 * Math.max(0, 1 - P.t / .3) : 0; mat.userData.u.uBC.value.setRGB(1, .25, .15);
  { const u = mat.userData.u.uStein; u.value = damp(u.value, P.versteint ? 1.2 : P.stein < 1 ? 0 : .1 + P.stein * .0078, P.versteint ? 2.2 : 3, dt); }
  koerper.update(P.versteint ? 0 : dt, P.st === 'frei' && !luft ? P.vel.length() : 0);
  // Schritte
  if (P.st === 'frei' && !luft && koerper.tempo > 2) { const h = Math.floor(koerper.phase * 2); if (h !== P.schritt) { P.schritt = h; const f = h ? kn.fl : kn.fr; f.getWorldPosition(v1); const w = ufer(v1.x, Z.zeit) > v1.z - .2; if (w) { ton('platschen', .12, 1.6); fx(B.ring, v1.x, .05, v1.z, { boden: 1, col: 0xcfeaff, hell: 1, s0: .2, s1: 1.2, life: .4 }); sandspritzer(v1.x, v1.z, 2, .5); } else { tonEines('schritt', 3, rennt ? .32 : .2, .9); staub(v1.x, v1.z, rennt ? 2 : 1, rennt ? .7 : .45, .08); fx(B.fuss, v1.x, .025, v1.z, { boden: 1, add: 0, col: 0x1c120c, op: .42, s0: .42, s1: .42, rot: P.face + Math.PI, life: 7, aus: 5 }); } } }
  // Steinarm
  P.arm = damp(P.arm, armZ, 15, dt); if (kn.arm) kn.arm.scale.set(P.arm, 1 + (P.arm - 1) * .25, P.arm); P.obj.updateMatrixWorld(true);
  kn.R.getWorldPosition(hand); kn.ell.getWorldPosition(ell); const u = mat.userData.u, ar = clamp(P.arm - 1, 0, 1.6); u.uH.value.copy(hand); u.uE.value.copy(ell); u.uArm.value = P.st === 'tot' ? 0 : ar > .04 ? .35 + ar : .1; P.hand = hand;
  if (ar > .3 && P.st !== 'tot') { dauerT.b -= dt * (ar > .9 ? 24 : 9); if (dauerT.b <= 0) { dauerT.b = rnd(.6, 1.4); blitz(hand, v1.copy(hand).add(v2.set(rnd(-1, 1), rnd(-.3, 1.1), rnd(-1, 1)).multiplyScalar(.45 + ar * .5)), { n: 5, j: .16, w: .09, life: .09 }); } }
  v3.copy(hand).lerp(ell, .9); schweif.R.update(hand, v3, dt); kn.L.getWorldPosition(v1); kn.LE.getWorldPosition(v2); v2.lerp(v1, .25); schweif.L.update(v1, v2, dt); kn.F.getWorldPosition(v1); kn.FK.getWorldPosition(v2); v2.lerp(v1, .3); schweif.F.update(v1, v2, dt);
  { const u = rand.userData.u.uW, an = P.modus > 0 && P.st !== 'tot'; P.rs = damp(P.rs ?? 0, an ? 1 : 0, 8, dt); u.value = .011 + P.rs * (.02 + Math.sin(Z.zeit * 22) * .004); rand.material.color.set(stufe().col).multiplyScalar(1.25 * P.rs).addScalar(.006); }
  if (P.modus > 0 && P.st !== 'tot') { // Aura
    const col = stufe().col; dauerT.a -= dt; if (dauerT.a <= 0) { dauerT.a = Z.handy ? .035 : .022; const a = rnd(0, 6.283), r = rnd(.25, .5); fx(Math.random() < .5 ? B.flamme : B.flamme2, P.pos.x + Math.cos(a) * r, P.y + rnd(.1, 1.1), P.pos.z + Math.sin(a) * r, { col, hell: 1.25, add: .75, op: .85, v: [P.vel.x * .55, rnd(2, 4.4), P.vel.z * .3], life: rnd(.35, .6), s0: rnd(.9, 1.4), s1: .25, rot: rnd(-.6, .6), ein: .2 }); if (Math.random() < .25) fx(B.glanz, P.pos.x + Math.cos(a) * 1.2, rnd(.1, .6), P.pos.z + Math.sin(a) * 1.2, { col, hell: 4, v: [0, rnd(1, 3), 0], life: rnd(.5, 1), s0: .1, s1: .03 }); }
    if (Math.random() < dt * 5) { const a = rnd(0, 6.283), r = rnd(1, 2.4); blitz(V3(P.pos.x, P.y + 1, P.pos.z), V3(P.pos.x + Math.cos(a) * r, .1, P.pos.z + Math.sin(a) * r), { n: 6, w: .12, life: .12 }); }
  }
  const hl = P.st === 'tot' ? 0 : (P.modus > 0 ? 3 : 0) + ar * 6; kaiLicht.intensity = damp(kaiLicht.intensity, hl, 12, dt); kaiLicht.color.set(P.modus > 0 ? stufe().col : 0x4fa8ff); kaiLicht.position.set(P.pos.x + (hand.x - P.pos.x) * 1.6, P.y + 2.1, P.pos.z + .9 + (hand.z - P.pos.z) * 1.6);
  U.uKai.value.set(P.pos.x, 0, P.pos.z); for (const k in E) if (!k.startsWith('halt')) E[k] = 0;
}
export function kaiNeu() {
  Object.assign(K, K0); anwenden(K); dornen.length = 0; Object.assign(P, { hp: K.maxhp, en: 0, st: 'frei', t: 0, inv: 0, y: 0, vy: 0, modus: 0, cd1: 0, cd2: 0, combo: 0, spruenge: 0, luftZ: 0, puffer: null, salto: 0, treffer: 0, zug: null, hupf: 0, landA: 0, stein: 0, konter: 0, letzter: 0, versteint: 0, mutT: 0 }); P.vel.set(0, 0, 0); koerper.zurueck(); Z.zoom = 0;
  blitzFarbe.value.set(0x3f92ff); mat.userData.u.uAC.value.set(0x4fa8ff); schweif.R.u.col.value.set(0x8fd0ff);
}
