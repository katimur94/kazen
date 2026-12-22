// Ryu Kagemori: Duell in Welle 10, danach Kampfgefaehrte
import { THREE, V3, Z, ARENA, rnd, clamp, damp, winkelDamp, weich, wahl, beben, stopp, zeitlupe } from './basis.js';
import { scene } from './bild.js';
import { fx, B, blitz, funken, staub, druckwelle, Schweif } from './fx.js';
import { tusche, umriss, Koerper } from './figuren.js';
import { ton, tonEines } from './ton.js';
import { P, K, schaden, begrenze } from './kai.js';
import { gegner, S, treffe, reissAb } from './gegner.js';
import { zahl, spruch, rede } from './anzeige.js';

const LILA = 0x8a5cff; let R = null; const v1 = V3(), v2 = V3(), v3 = V3(); const klingen = [];
export const F = { an: false, cd: 3, st: 'folgt', t: 0, pos: V3(), vel: V3(), face: 0, y: 0 };
export function ryuBauen(g) {
  const o = new THREE.Group(); o.add(g.scene); let me = null, mat = null; g.scene.traverse(q => { if (q.isSkinnedMesh) { me = q; mat = tusche(q.material.map, { rand: .9 }); mat.color.setRGB(1.9, 1.85, 2.1); q.material = mat; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; } }); const um = umriss(me, .012);
  const k = new Koerper(g.scene, g.animations, [['Idle_Loop', 0, 1], ['Walk_Loop', 1.7, 1.5], ['Jog_Fwd_Loop', 5, 3.2], ['Sprint_Loop', 8.6, 4.5]]); o.updateMatrixWorld(true);
  const hand = g.scene.getObjectByName('RightHand'), links = g.scene.getObjectByName('LeftHand'), sk = hand.getWorldScale(V3()).x, klinge = [];
  for (const h of [hand, links]) { // Katana: leicht gebogene Klinge, Stichblatt, Griff
    const s = new THREE.Group(), kg = new THREE.BoxGeometry(.012, .95, .042, 1, 8, 1); kg.translate(0, .6, 0); const p = kg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = clamp((y - .12) / .95, 0, 1); p.setZ(i, p.getZ(i) * (t > .97 ? .2 : 1) - t * t * .09); } kg.computeVertexNormals();
    const st = new THREE.Mesh(kg, new THREE.MeshLambertMaterial({ color: 0xdfe6f2, emissive: 0x5a4aa8, emissiveIntensity: .8 })), gr = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .26, 6), new THREE.MeshLambertMaterial({ color: 0x1c1a22 })), ts = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .014, 10), new THREE.MeshLambertMaterial({ color: 0x9a8f6a })); ts.position.y = .125; st.castShadow = true; s.add(st, gr, ts);
    const spitze = new THREE.Object3D(); spitze.position.set(0, 1.05, -.08); const fuss = new THREE.Object3D(); fuss.position.set(0, .3, 0); s.add(spitze, fuss); s.scale.setScalar(1 / sk); s.position.set(0, .07 / sk, 0); s.rotation.set(Math.PI / 2, 0, 0); h.add(s); klinge.push({ s, spitze, fuss, weg: new Schweif(0xa88aff) });
  }
  o.visible = false; scene.add(o); scene.remove(o); R = { o, k, mat, um, klinge };
}
const zeig = a => { if (a) scene.add(R.o); else { scene.remove(R.o); for (const k of R.klinge) k.weg.m.visible = false; } R.o.visible = a; };
function linie(x, z, dx, dz, l, dauer, col = 0xff4060) { for (const [b, s, h] of [[B.strich, .5, 2.4], [B.glanz, .9, .5]]) fx(b, x + dx * l / 2, .1, z + dz * l / 2, { col, hell: h, art: 2, v: [dx * .001, 0, dz * .001], lang: l * 1000, s0: s, s1: s * .8, life: dauer, ein: .2, aus: 7 }); }
function schnittLinie(ax, az, bx, bz, col = LILA) { const L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L; for (const [s, h, t] of [[.28, 5, .2], [1.1, 1.4, .3]]) fx(B.strich, (ax + bx) / 2, .95, (az + bz) / 2, { col, hell: h, art: 2, v: [dx * .001, 0, dz * .001], lang: L * 1150, s0: s, s1: s * .1, life: t }); for (let i = 0; i < 7; i++) { const k = i / 6; fx(B.rauch, ax + (bx - ax) * k, .8, az + (bz - az) * k, { col: 0x2a2140, add: .1, op: .6, s0: .8, s1: 1.6, life: rnd(.3, .6), rot: rnd(0, 6), v: [0, .6, 0] }); } }
const rauch = (x, z) => { for (let i = 0; i < 14; i++) { const a = rnd(0, 6.283); fx(B.rauch, x, rnd(.2, 1.6), z, { col: 0x1e1830, add: 0, op: .8, v: [Math.cos(a) * rnd(1, 3), rnd(0, 1.5), Math.sin(a) * rnd(1, 3)], w: 3, life: rnd(.35, .7), s0: .7, s1: 1.8, rot: rnd(0, 6) }); } };
function abstandLinie(ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((P.pos.x - ax) * dx + (P.pos.z - az) * dz) / L, 0, 1); return Math.hypot(P.pos.x - ax - dx * t, P.pos.z - az - dz * t); }
// ---------- Duell ----------
export function ryuKommt(x, z) {
  zeig(true); R.k.zurueck(); const w = S.welle, hp = 260 + w * 16;
  const e = { typ: 'ryu', name: 'Ryu Kagemori', s: 1, r: .42, pos: V3(x, 0, z), vel: V3(), kb: V3(), y: 0, vy: 0, face: Math.atan2(P.pos.x - x, P.pos.z - z), st: 'auftritt', t: 0, hp, maxhp: hp, dmg: Math.round(13 + w * .9), hoch: 1.7, ab: new Set(), gs: {}, wund: [], ruecken: 0, unten: true, deckung: 100, bl: 0, f: { g: R.o, mat: R.mat, k: R.k }, treffer: trifft, lauf: ryuUpdate, weg: () => zeig(false), folge: 0, letzte: '' };
  gegner.push(e); S.boss = e; rauch(x, z); R.k.spiel('Sword_Idle', { fade: 0, loop: 1 }); ton('donner', .8, .8); return e;
}
const los = (e, st) => { e.st = st; e.t = 0; e.hi = 0; e.letzte = st; e.vel.multiplyScalar(.2); };
function trifft(e, dmg, stoss, launch, schwer) {
  if (e.unten || e.st === 'knie') return; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, vorn = -(nx * Math.sin(e.face) + nz * Math.cos(e.face)) > .1, p = v1.set(e.pos.x - nx * .3, 1.1, e.pos.z - nz * .3).clone(); S.still = 0;
  if (vorn && (e.st === 'kommt' || e.st === 'block')) { // Deckung
    e.deckung -= schwer ? 34 : 13; e.st = 'block'; e.t = 0; R.k.spiel('Sword_Block', { fade: .05, f: t => Math.min(.6, .25 + t) }); funken(p, 14, 0xd8ccff, 1.2); fx(B.stern, p.x, p.y, p.z, { col: 0xe8e0ff, hell: 3, s0: .8, s1: 2.6, life: .12 }); ton('glocke', .28, rnd(1.7, 2.1)); tonEines('panzer', 3, .5, 1.8); e.kb.set(nx, 0, nz).multiplyScalar(schwer ? 7 : 3); stopp(.05); zahl(p, 'Block', '');
    if (e.deckung <= 0) { los(e, 'offen'); R.k.spiel('Hit_Knockback', { fade: .06, f: t => Math.min(.22, t * .5) }); spruch('Deckung gebrochen', 1); ton('krachen', .8, 1.4); stopp(.12); beben(.5); druckwelle(e.pos.x, e.pos.z, 2.4, LILA); } return;
  }
  const f = e.st === 'offen' ? 1.6 : .75; dmg = Math.max(1, Math.floor(dmg * f + Math.random())); e.hp -= dmg; e.bl = 1; funken(p, schwer ? 14 : 8, 0xffd0a0, 1); fx(B.stern, p.x, p.y, p.z, { hell: 2.2, s0: .8, s1: schwer ? 2.8 : 1.8, life: .11 }); tonEines(schwer ? 'wucht' : 'schlag', 3, 1); zahl(p, '' + dmg, schwer || e.st === 'offen' ? 'gross' : ''); e.kb.set(nx, 0, nz).multiplyScalar(stoss * .3); P.combo++; P.comboT = 2.8; if (P.modus <= 0) P.en = Math.min(100, P.en + 2.6 * K.kaze);
  if (e.hp <= 0) { e.hp = 0; los(e, 'knie'); klingen.length = 0; R.k.spiel('Jump_Land', { fade: .15, f: t => Math.min(.14, .08 + t * .1) }); zeitlupe(1.4, .25); beben(.7); stopp(.15); Z.zoom = 1; spruch('Ryu kniet nieder', 1); ton('bass', 1, .8); }
}
function klingeWerfen(e, a) { klingen.push({ x: e.pos.x + Math.sin(a) * .8, z: e.pos.z + Math.cos(a) * .8, a, t: 0, dmg: Math.round(e.dmg * .8), traf: false }); ton('schwung2', .8, 1.3); }
function hieb(e, weit, wucht = 1) { const d = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) || 1; ton('schwung2', .8, 1.4); if (d < weit && P.y < 1.6 && ((P.pos.x - e.pos.x) * Math.sin(e.face) + (P.pos.z - e.pos.z) * Math.cos(e.face)) / d > .2) schaden(e.dmg, e.pos, wucht); }
export function ryuUpdate(e, dt) {
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, wut = e.hp / e.maxhp < .5, T = wut ? .8 : 1, t = e.t / T, k = R.k; let v = v2.set(0, 0, 0), blick = Math.atan2(nx, nz), dreh = 9, sichtbar = true, weg = 0;
  if (e.st === 'auftritt') { if (!e.hi && e.t > 1.2) { e.hi = 1; rede('Ryu', 'Das Herz eines Kolosses. In einem Jungen. Zieh, oder stirb.', 4.5); } if (e.t > 3.1) { e.unten = false; k.aus(.3); los(e, 'kommt'); e.letzte = ''; ton('glocke', .5, 1.2); } }
  else if (e.st === 'kommt') {
    e.deckung = Math.min(100, e.deckung + dt * 7); const seit = Math.sin(Z.zeit * .9) > 0 ? 1 : -1, r = clamp((d - 3.4) * .9, -1, 1); v.set(nx * r - nz * seit * .55, 0, nz * r + nx * seit * .55).multiplyScalar(d > 7 ? 7 : 3.4);
    if (e.t > (wut ? .45 : .85) && P.st !== 'tot') { const m = ['iai', 'schatten', 'klinge']; if (d < 3.6) m.push('schnitt', 'schnitt'); if (wut) m.push('serie', 'serie'); los(e, wahl(m.filter(q => q !== e.letzte)));
      if (e.st === 'schnitt') k.spiel('Sword_Heavy_Combo', { fade: .1, f: t => Math.min(.86, t / T / 2.05) }); if (e.st === 'iai') { k.spiel('Sword_Dash', { fade: .12, f: t => (t /= T) < .62 ? .06 * weich(0, .4, t) : .06 + .24 * weich(.62, .74, t) + .4 * weich(.9, 1.4, t) }); e.dx = nx; e.dz = nz; linie(e.pos.x, e.pos.z, nx, nz, 9, .66 * T); ton('knistern', .5, 1.6); } if (e.st === 'klinge') k.spiel('Sword_Regular_A', { fade: .1, f: t => (t /= T) < .4 ? .3 * weich(0, .35, t) : .3 + .6 * weich(.4, .52, t) }); if (e.st === 'serie') { k.spiel('K_Spellcast_Raise', { fade: .1, f: t => Math.min(.35, t) }); spruch('Schattenserie'); ton('grollen', .8, 1.5); } }
  }
  else if (e.st === 'block') { if (e.t > .45) { k.aus(.15); los(e, 'kommt'); e.t = .5; if (Math.random() < .45 && d < 3) { los(e, 'schnitt'); k.spiel('Sword_Heavy_Combo', { fade: .06, f: t => Math.min(.86, .04 + t / T / 2.05) }); } } }
  else if (e.st === 'offen') { dreh = 0; if (e.t > 2.4) { e.deckung = 100; k.aus(.25); los(e, 'schatten'); } }
  else if (e.st === 'schnitt') { // vier Hiebe, dazwischen rueckt er nach
    const Z4 = [.23, .55, .86, 1.22]; if (e.hi < 4 && t > Z4[e.hi]) { hieb(e, 2.3, e.hi === 3 ? 1.6 : 1); e.hi++; e.kb.set(nx, 0, nz).multiplyScalar(d > 1.3 ? 8 : 2); } for (const q of Z4) if (t > q - .1 && t < q + .08) for (const s of R.klinge) s.weg.an = .03; dreh = 7; if (t > 1.75) { k.aus(.25); los(e, 'kommt'); }
  }
  else if (e.st === 'iai') { // Ziehschnitt: angezeigte Linie, dann mitten hindurch
    dreh = 0; blick = Math.atan2(e.dx, e.dz); e.face = blick; if (!e.hi && t > .66) { e.hi = 1; const ax = e.pos.x, az = e.pos.z; e.pos.x += e.dx * 9; e.pos.z += e.dz * 9; begrenze(e.pos, .4); schnittLinie(ax, az, e.pos.x, e.pos.z); if (abstandLinie(ax, az, e.pos.x, e.pos.z) < .85 && P.y < 1.5) schaden(Math.round(e.dmg * 1.4), { x: ax, z: az }, 1.5); ton('schwung2', 1, 1.5); ton('donner', .35, 2); beben(.35); } if (t > 1.35) { k.aus(.25); if (wut && e.folge < 2) { e.folge++; los(e, 'iai'); e.dx = nx; e.dz = nz; linie(e.pos.x, e.pos.z, nx, nz, 9, .66 * T); k.spiel('Sword_Dash', { fade: .1, f: t => (t /= T) < .62 ? .06 : .06 + .24 * weich(.62, .74, t) + .4 * weich(.9, 1.4, t) }); } else { e.folge = 0; los(e, 'kommt'); } }
  }
  else if (e.st === 'schatten') { // verschwindet und steht hinter Kai
    if (!e.hi) { e.hi = 1; e.unten = true; rauch(e.pos.x, e.pos.z); ton('stoff', 1, .8); } if (e.hi === 1) { sichtbar = false; if (t > .42) { e.hi = 2; e.unten = false; const s = Math.sin(P.face), c = Math.cos(P.face); e.pos.set(P.pos.x - s * 1.7, 0, P.pos.z - c * 1.7); begrenze(e.pos, .4); e.face = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z); rauch(e.pos.x, e.pos.z); fx(B.stern, e.pos.x, 1.5, e.pos.z, { col: 0xff4060, hell: 3, s0: .5, s1: 2.2, life: .3 }); ton('glocke', .3, 2.2); k.spiel('Sword_Attack', { fade: 0, f: t => (t = (t / T)) < .36 ? .18 * weich(0, .3, t) : .18 + .16 * weich(.36, .46, t) + .5 * weich(.6, 1.2, t) }); } }
    else { dreh = t < .7 ? 8 : 0; if (e.hi === 2 && t > .84) { e.hi = 3; hieb(e, 2.4, 1.6); R.klinge.forEach(s => { s.weg.an = .12; }); } if (t > 1.6) { k.aus(.25); los(e, 'kommt'); } }
  }
  else if (e.st === 'klinge') { const n = wut ? 5 : 3; if (!e.hi && t > .46) { e.hi = 1; for (let i = 0; i < n; i++) klingeWerfen(e, e.face + (i - (n - 1) / 2) * .3); R.klinge[0].weg.an = .12; } if (t > 1.05) { k.aus(.25); los(e, 'kommt'); } }
  else if (e.st === 'serie') { // fuenf Schnitte quer durch Kais Standort
    sichtbar = e.t < .4 || e.t > 2.5; e.unten = !sichtbar; if (!e.li) { e.li = []; for (let i = 0; i < 6; i++) e.li.push({ t: .5 + i * .3, s: 0 }); rauch(e.pos.x, e.pos.z); }
    for (const l of e.li) { if (!l.s && e.t > l.t) { l.s = 1; const a = rnd(0, 6.283), c = Math.cos(a), s = Math.sin(a); l.ax = P.pos.x + P.vel.x * .2 - c * 5; l.az = P.pos.z + P.vel.z * .2 - s * 5; l.dx = c; l.dz = s; linie(l.ax, l.az, c, s, 10, .5); } if (l.s === 1 && e.t > l.t + .5) { l.s = 2; const bx = l.ax + l.dx * 10, bz = l.az + l.dz * 10; schnittLinie(l.ax, l.az, bx, bz); ton('schwung2', .9, 1.5); if (abstandLinie(l.ax, l.az, bx, bz) < .75 && P.y < 1.5) schaden(e.dmg, { x: l.ax, z: l.az }, 1); e.pos.set(clamp(bx, -ARENA.x + 1, ARENA.x - 1), 0, clamp(bz, ARENA.zMin + 1, ARENA.zMax - 1)); } }
    if (sichtbar && e.t > 2.5 && !e.hi) { e.hi = 1; rauch(e.pos.x, e.pos.z); k.aus(.1); } if (e.t > 3) { e.li = null; e.unten = false; los(e, 'kommt'); e.letzte = 'serie'; }
  }
  else if (e.st === 'knie') { dreh = 0; if (!e.hi && e.t > .7) { e.hi = 1; Z.zoom = 0; rede('Ryu', 'Du hättest mich töten können. Ein Koloss hätte es getan.', 4); } if (e.hi === 1 && e.t > 4.6) { e.hi = 2; rede('Ryu', 'Mein Schwert steht an deiner Seite, Kai Arashi.', 4); } if (e.t > 5) { gegner.splice(gegner.indexOf(e), 1); S.boss = null; S.ryu = 1; k.aus(.4); freundAn(e.pos.x, e.pos.z, e.face); S.beiSieg?.('ryu'); return; } }
  e.kb.multiplyScalar(Math.exp(-8 * dt)); e.vel.x = damp(e.vel.x, v.x, 9, dt); e.vel.z = damp(e.vel.z, v.z, 9, dt); e.pos.addScaledVector(e.vel, dt).addScaledVector(e.kb, dt); begrenze(e.pos, .4); if (dreh) e.face = winkelDamp(e.face, blick, dreh, dt);
  if (!e.unten && e.st !== 'iai') { const m = e.r + .34; if (d < m && P.y < 1.2) { e.pos.x -= nx * (m - d); e.pos.z -= nz * (m - d); } }
  e.bl = Math.max(0, e.bl - Math.max(dt, 1 / 140) * 9); R.mat.userData.u.uBlitz.value = e.bl * e.bl * .35; koerper(e, dt, sichtbar, wut || e.st === 'serie');
}
function koerper(e, dt, sichtbar, glut) {
  R.o.visible = sichtbar; R.o.position.set(e.pos.x, e.y || 0, e.pos.z); R.o.rotation.y = e.face; R.k.update(dt, Math.hypot(e.vel.x, e.vel.z)); R.o.updateMatrixWorld(true); R.um.material.color.set(LILA).multiplyScalar(glut ? .8 + Math.sin(Z.zeit * 14) * .2 : 0).addScalar(.006); R.um.userData.u.uW.value = glut ? .024 : .012;
  for (const s of R.klinge) { s.spitze.getWorldPosition(v1); s.fuss.getWorldPosition(v3); s.weg.update(v1, v3, dt); }
  if (glut && sichtbar && Math.random() < dt * 26) fx(B.flamme, e.pos.x + rnd(-.35, .35), rnd(.1, 1.3), e.pos.z + rnd(-.35, .35), { col: LILA, hell: 1.1, add: .6, op: .7, v: [0, rnd(1.5, 3), 0], life: rnd(.3, .55), s0: rnd(.7, 1.1), s1: .2, ein: .2, rot: rnd(-.5, .5) });
}
export function klingenUpdate(dt) {
  for (let i = klingen.length - 1; i >= 0; i--) { const k = klingen[i]; k.t += dt; k.x += Math.sin(k.a) * 12.5 * dt; k.z += Math.cos(k.a) * 12.5 * dt; fx(B.bogen, k.x, .55, k.z, { col: LILA, hell: 2.6, art: 1, s0: 1.9, s1: 1.8, rot: k.a - Math.PI / 2, life: .06 }); fx(B.bogen, k.x, .5, k.z, { col: 0x140c24, add: 0, op: .5, art: 1, s0: 2.1, s1: 2.3, rot: k.a - Math.PI / 2, life: .22 });
    if (!k.traf && Math.hypot(P.pos.x - k.x, P.pos.z - k.z) < .85 && P.y < .9) { k.traf = true; schaden(k.dmg, k, 1); } if (k.t > 1.4) klingen.splice(i, 1); }
}
// ---------- Gefaehrte ----------
export function freundAn(x, z, face = 0) { F.an = true; F.st = 'folgt'; F.t = 0; F.cd = 3; F.pos.set(x, 0, z); F.vel.set(0, 0, 0); F.face = face; F.r = .42; zeig(true); rauch(x, z); }
export function freundUpdate(dt, kaempft) {
  klingenUpdate(dt); if (!F.an) return; F.t += dt; F.cd -= dt; R.mat.userData.u.uBlitz.value = 0; const s = Math.sin(P.face), c = Math.cos(P.face), zx = P.pos.x - s * 1.5 + c * 1.6, zz = P.pos.z - c * 1.5 - s * 1.6; v2.set(0, 0, 0); let blick = P.face;
  if (F.st === 'folgt') {
    const dx = zx - F.pos.x, dz = zz - F.pos.z, d = Math.hypot(dx, dz); if (d > .7) { const g = clamp(d * 2.2, 1.5, 9.5); v2.set(dx / d * g, 0, dz / d * g); blick = Math.atan2(dx, dz); } if (d > 16) { rauch(F.pos.x, F.pos.z); F.pos.set(zx, 0, zz); rauch(zx, zz); }
    if (kaempft && F.cd <= 0) { let b = null, bd = 11; for (const e of gegner) { if (e.st === 'tot' || e.st === 'taucht' || e.unten || e === S.boss && e.typ === 'ryu') continue; const q = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (q < bd) { bd = q; b = e; } } if (b) { F.ziel = b; F.st = 'schneidet'; F.t = 0; F.hi = 0; R.k.spiel('Sword_Dash', { fade: .08, f: t => t < .2 ? .06 : .06 + .24 * weich(.2, .3, t) + .5 * weich(.4, .9, t) }); } else F.cd = .5; }
  } else { const e = F.ziel, dx = e.pos.x - F.pos.x, dz = e.pos.z - F.pos.z, d = Math.hypot(dx, dz) || 1; if (!F.hi) { blick = Math.atan2(dx, dz); F.face = blick; if (F.t > .22) { F.hi = 1; const ax = F.pos.x, az = F.pos.z; F.pos.set(e.pos.x + dx / d * 1.8, 0, e.pos.z + dz / d * 1.8); begrenze(F.pos, .4); schnittLinie(ax, az, F.pos.x, F.pos.z); ton('schwung2', .7, 1.5); if (gegner.includes(e) && e.st !== 'tot') { const g = (6 + S.welle * 1.5) * (1 + (K.ryu || 0) * .4); treffe(e, g, 6, 0, true); if (!e.fest && e.st !== 'tot' && Math.random() < .5) { const l = ['sL', 'sR', 'b2L', 'b3R', 'b1L', 'b4R'].find(q => !e.ab.has(q)); reissAb(e, l, dx / d, dz / d, 1); } } R.klinge.forEach(q => { q.weg.an = .15; }); } } else blick = F.face; if (F.t > .75) { F.st = 'folgt'; F.cd = rnd(2.6, 3.8) / (1 + (K.ryu || 0) * .25); R.k.aus(.25); } }
  F.vel.x = damp(F.vel.x, v2.x, 8, dt); F.vel.z = damp(F.vel.z, v2.z, 8, dt); F.pos.addScaledVector(F.vel, dt); begrenze(F.pos, .35); F.face = winkelDamp(F.face, blick, 9, dt); koerper(F, dt, true, false);
}
export function ryuWeg() { F.an = false; klingen.length = 0; if (R) { R.k.zurueck(); zeig(false); } }
