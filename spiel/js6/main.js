// Ablauf: Laden, Eingabe, Kamera, Wellen, Verbesserungen, Mira und Gen
import { THREE, V3, U, Z, ARENA, $, rnd, clamp, lerp, damp, weich, wackel, wahl, winkelDamp, beben } from './basis.js';
import { renderer, scene, camera, zeichne, messe, ende, Q } from './bild.js';
import { fx, B, fxUpdate, blitz, druckwelle, fxZahl } from './fx.js';
import { schiffBau, weltUpdate, stimmung, bestuecke, LAGER, hoehe, hindernisse, blitzLicht } from './welt.js';
import { lade, tusche, umriss, Koerper } from './figuren.js';
import { P, K, E, ein, STUFEN, kaiBauen, kaiUpdate, kaiNeu, ZUEGE } from './kai.js';
import { gegner, S, gegnerBauen, neuerGegner, gegnerUpdate, treffe, alleWeg } from './gegner.js';
import { ryuBauen, ryuKommt, freundUpdate, freundAn, ryuWeg, F } from './ryu.js';
import { zeigeLager, verdient, ryuBesiegt, schiffStufe, startGaben, mitRyu, lagerDaten } from './lager.js';
import { wurf } from './geschosse.js';
import { liegend } from './teile.js';
import { anzeigeUpdate, banner, rede, spruch } from './anzeige.js';
import { tonStart, ton, musik, tonSchalter, tonAn } from './ton.js';

let lauf = 'titel'; // titel, spiel, wahl, pause, ende
// ---------- Eingabe ----------
const keys = {}; const TASTE = { KeyJ: 'J', KeyK: 'K', Space: 'sprung', KeyL: 'rolle', KeyC: 'rolle', KeyE: 's1', KeyU: 's1', KeyR: 's2', KeyI: 's2', KeyQ: 's3', KeyO: 's3' };
addEventListener('keydown', e => {
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; } keys[e.code] = true;
  if (lauf === 'spiel') { const t = TASTE[e.code]; if (t) E[t] = 1; if (e.code === 'Escape' || e.code === 'KeyP') pause(); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); }
  else if (lauf === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) weiter(); else if (lauf === 'wahl' && /^Digit[123]$/.test(e.code)) $('karten').children[+e.code[5] - 1]?.click();
  if (e.code === 'KeyM') tonKnopf();
});
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; stab.id = null; stab.x = stab.y = 0; });
const cv = renderer.domElement; let maus = false;
cv.addEventListener('mousedown', e => { if (document.body.classList.contains('touch') || lauf !== 'spiel') return; if (e.button === 0) { E.J = 1; maus = true; } if (e.button === 2) E.K = 1; }); addEventListener('mouseup', () => { maus = false; });
addEventListener('contextmenu', e => e.preventDefault());
const touchAn = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) touchAn(); addEventListener('touchstart', touchAn, { passive: true, once: true });
// Steuerkreis erscheint dort, wo der Daumen aufsetzt
const stab = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; const st = $('stick'), kn = $('knauf'), feld = $('feld'); let schlagHalt = false, sprungHalt = false;
feld.addEventListener('pointerdown', e => { if (stab.id !== null) return; stab.id = e.pointerId; feld.setPointerCapture(e.pointerId); stab.ox = e.clientX; stab.oy = e.clientY; st.style.left = e.clientX - 60 + 'px'; st.style.top = e.clientY - 60 + 'px'; st.style.bottom = 'auto'; st.classList.add('an'); stab.x = stab.y = 0; kn.style.transform = ''; e.preventDefault(); });
feld.addEventListener('pointermove', e => { if (e.pointerId !== stab.id) return; let x = e.clientX - stab.ox, y = e.clientY - stab.oy; const l = Math.hypot(x, y), R = 52; if (l > R) { const zieh = l - R; if (zieh > 14) { stab.ox += x / l * (zieh - 14); stab.oy += y / l * (zieh - 14); st.style.left = stab.ox - 60 + 'px'; st.style.top = stab.oy - 60 + 'px'; } x *= R / l; y *= R / l; } stab.x = x / R; stab.y = y / R; kn.style.transform = `translate(${x}px,${y}px)`; });
const los = e => { if (e.pointerId !== stab.id) return; stab.id = null; stab.x = stab.y = 0; kn.style.transform = ''; st.classList.remove('an', 'renn'); st.removeAttribute('style'); }; feld.addEventListener('pointerup', los); feld.addEventListener('pointercancel', los);
// Knoepfe: tippen, halten oder von einem zum naechsten gleiten
const KNOPF = { bSchlag: 'J', bSchwer: 'K', bSprung: 'sprung', bRolle: 'rolle', s1: 's1', s2: 's2', s3: 's3' }, finger = new Map();
const WAHL = { gross: 1, links: 0, vib: 1 }; try { Object.assign(WAHL, JSON.parse(localStorage.getItem('kazen_steuerung') || '{}')); } catch { }
const TEXT = { gross: ['Klein', 'Normal', 'Groß'], links: ['Rechts', 'Links'], vib: ['Aus', 'An'] };
function wahlAn() { document.body.style.setProperty('--g', [.86, 1, 1.15][WAHL.gross]); document.body.classList.toggle('links', !!WAHL.links); Z.vib = WAHL.vib; for (const b of document.querySelectorAll('.wahlen button')) b.lastElementChild.textContent = TEXT[b.dataset.e][WAHL[b.dataset.e]]; }
for (const b of document.querySelectorAll('.wahlen button')) b.onclick = () => { const e = b.dataset.e; WAHL[e] = (WAHL[e] + 1) % TEXT[e].length; try { localStorage.setItem('kazen_steuerung', JSON.stringify(WAHL)); } catch { } wahlAn(); }; wahlAn();
const runter = (pid, id) => { finger.set(pid, id); const k = KNOPF[id]; E[k] = 1; $(id).classList.add('druck'); if (k === 'J') schlagHalt = true; if (k === 'sprung') sprungHalt = true; if (WAHL.vib && istTouch() && navigator.vibrate) navigator.vibrate(id === 'bSchlag' ? 7 : 12); };
const hoch = pid => { const id = finger.get(pid); if (!id) return; finger.delete(pid); if ([...finger.values()].includes(id)) return; $(id).classList.remove('druck'); if (KNOPF[id] === 'J') schlagHalt = false; if (KNOPF[id] === 'sprung') sprungHalt = false; };
for (const id in KNOPF) $(id).addEventListener('pointerdown', e => { if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); runter(e.pointerId, id); e.preventDefault(); });
addEventListener('pointermove', e => { if (!finger.has(e.pointerId)) return; const id = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tb,.sk')?.id; if (id && id !== finger.get(e.pointerId)) { hoch(e.pointerId); runter(e.pointerId, id); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => hoch(e.pointerId));
let voll = 0;
function eingabe(dt) {
  const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  if (stab.id !== null) { ein.set(stab.x, 0, stab.y); if (ein.length() < .16) ein.set(0, 0, 0); const l = ein.length(); if (l > .16) ein.multiplyScalar(Math.min(1, (l - .1) / .72) / l); voll = l > .9 ? voll + dt : l < .72 ? 0 : voll; P.renn = voll > .12; st.classList.toggle('renn', P.renn); }
  else { ein.set(x, 0, y); if (x || y) ein.normalize(); P.renn = !!(keys.ShiftLeft || keys.ShiftRight); }
  E.halt = maus || keys.KeyJ || schlagHalt ? 1 : 0; E.haltSprung = keys.Space || sprungHalt ? 1 : 0;
}
// ---------- Mira und Gen ----------
const npc = {}; const ball = { an: 0, p: V3(), a: V3(), b: V3(), t: 0 };
function baueNpc(n, g, x, z, ry, gang, start) {
  const o = new THREE.Group(); o.add(g.scene); let mesh = null; g.scene.traverse(q => { if (q.isSkinnedMesh) { mesh = q; q.material = tusche(q.material.map, { rand: .6 }); q.castShadow = true; q.frustumCulled = false; } }); umriss(mesh, .011);
  o.position.set(x, hoehe(x, z), z); o.rotation.y = ry; scene.add(o); hindernisse.push({ x, z, r: .4 }); const k = new Koerper(g.scene, g.animations, gang); if (start) k.spiel(start, { loop: 1, fade: 0 }); npc[n] = { o, k, hand: g.scene.getObjectByName('RightHand'), t: 6, wirft: 0 };
}
const MIRA = ['Blitzkugel, Deckung!', 'Kai, runter!', 'Fang mal, du Krabbe!', 'Version drei hält. Hoffentlich.'], RUHE = [['Mira', 'Atme kurz durch. Ich schraube dir was zusammen.'], ['Gen', 'Hmpf. Zu meiner Zeit waren die Krabben größer.'], ['Mira', 'Der Windfänger braucht noch eine Nacht. Halt durch!'], ['Gen', 'Nicht mit dem Arm denken, Junge. Mit den Füßen.'], ['Mira', 'Solange du hier bist, kommen sie wieder. Also mach sie platt.'], ['Gen', 'Weck mich, wenn einer mit einem Auge kommt.']];
function npcUpdate(dt) {
  const m = npc.Mira; if (!m) return; for (const k in npc) npc[k].k.update(dt, 0);
  const zu = Math.atan2(P.pos.x - m.o.position.x, P.pos.z - m.o.position.z); m.o.rotation.y = winkelDamp(m.o.rotation.y, zu, 3, dt); m.t -= dt * K.mira;
  if (m.t <= 0 && lauf === 'spiel' && !m.wirft) { const l = gegner.filter(e => e.st !== 'tot' && e.st !== 'taucht' && Math.hypot(e.pos.x - m.o.position.x, e.pos.z - m.o.position.z) < 27); if (l.length > 2 || S.boss) { m.ziel = wahl(l); m.wirft = .001; m.t = rnd(11, 15); m.k.spiel('OverhandThrow', { fade: .12, f: t => Math.min(1, t / 1.15) }); if (Math.random() < .6) rede('Mira', wahl(MIRA), 2.4); } else m.t = 2; }
  if (m.wirft) { m.wirft += dt; if (m.wirft > .3 && !m.los && m.ziel) { m.los = 1; ball.an = 1; ball.t = 0; m.hand.getWorldPosition(ball.a); } if (m.wirft > 1.15) { m.wirft = 0; m.los = 0; m.k.aus(.25); } }
  if (ball.an) {
    ball.t += dt / .8; const e = m.ziel; if (e && e.st !== 'tot') ball.b.set(e.pos.x, .3, e.pos.z); ball.p.lerpVectors(ball.a, ball.b, Math.min(1, ball.t)); ball.p.y += Math.sin(Math.min(1, ball.t) * Math.PI) * 4;
    ball.v ??= V3(); if (ball.t < .05) ball.v.copy(ball.p); for (let i = 1; i <= 4; i++) { kv.lerpVectors(ball.v, ball.p, i / 4); fx(B.glanz, kv.x, kv.y, kv.z, { col: 0x9fd0ff, hell: 1, s0: .55, s1: .1, life: .2 }); } ball.v.copy(ball.p); fx(B.stern, ball.p.x, ball.p.y, ball.p.z, { col: 0xeaf6ff, hell: 2, s0: .8, s1: .6, life: .05, rot: rnd(0, 6) }); if (Math.random() < dt * 40) blitz(ball.p, V3(ball.p.x + rnd(-.8, .8), ball.p.y + rnd(-.8, .8), ball.p.z + rnd(-.8, .8)), { n: 4, w: .05, life: .08, hell: 1 });
    if (ball.t >= 1) { ball.an = 0; druckwelle(ball.b.x, ball.b.z, 3, 0xcfeaff, 3); blitzLicht.position.set(ball.b.x, 1.5, ball.b.z); blitzLicht.intensity = 60; ton('donner', .5, 1.5); beben(.3); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; blitz(V3(ball.b.x, .4, ball.b.z), V3(ball.b.x + Math.cos(a) * 3, .2, ball.b.z + Math.sin(a) * 3), { w: .1, life: .2, hell: 1 }); } for (const g of [...gegner]) if (g.st !== 'tot' && Math.hypot(g.pos.x - ball.b.x, g.pos.z - ball.b.z) < 3 + g.r) treffe(g, 2 + S.welle * .3, 5, 5); }
  }
  blitzLicht.intensity = damp(blitzLicht.intensity, 0, 9, dt);
}
// ---------- Wellen ----------
let warten = [], pauseT = 1.5, rekord = 0, ruheT = 0; try { rekord = +localStorage.getItem('kazen_rekord') || 0; } catch { }
const ZEITEN = ['daemmer', 'glut', 'glut', 'glut', 'sturm', 'morgen', 'abend', 'daemmer', 'glut', 'sturm'];
const OMEN = [{ k: 'flut', n: 'Springflut', t: 'Viel mehr Krabben als sonst' }, { k: 'raserei', n: 'Raserei', t: 'Alle greifen schneller an' }, { k: 'steinhaut', n: 'Steinhaut', t: 'Schwere Schläge brechen ihre Panzer' }, { k: 'glutregen', n: 'Glutregen', t: 'Vom Himmel fällt Glut. Schlag sie zurück!' }]; let letztesOmen = null, regenT = 0;
function naechsteWelle() {
  const w = ++S.welle, duell = w === 10, boss = w % 5 === 0; stimmung(ZEITEN[(w - 1) % 10], w === 1 ? 5 : 8); banner('Welle ' + w, duell ? 'Ein Jäger tritt aus dem Sturm' : boss ? 'Ein Koloss erhebt sich' : ['Splitterkrabben aus der Brandung', 'Der Glutmond steigt', 'Eine Panzerkrabbe', 'Sie kommen von allen Seiten'][(w - 1) % 5] ?? ''); ton('glocke', .4, .7); musik(boss ? 'koloss' : 'kampf');
  if (duell) { S.omen = null; warten.push({ t: 1.6, typ: 'ryu' }); if (F.an) { ryuWeg(); rede('Ryu', 'Eine Prüfung noch, Kai. Halte nichts zurück.', 4); } return; }
  const neu = { 3: 'Glutspeier und eine Panzerkrabbe', 4: 'Glutbrut: sie sprengt sich selbst' }[w]; S.omen = !boss && w >= 5 && Math.random() < .75 ? wahl(OMEN.filter(o => o.k !== letztesOmen)).k : null; if (S.omen) letztesOmen = S.omen; const om = OMEN.find(o => o.k === S.omen); if (om) setTimeout(() => { if (S.omen === om.k && lauf === 'spiel') banner(om.n, om.t); }, 2900); else if (neu) setTimeout(() => { if (lauf === 'spiel') banner('Neue Gegner', neu); }, 2900); regenT = 4;
  const flut = S.omen === 'flut' ? 1.6 : 1, n = Math.round((5 + Math.min(12, w * 1.2)) * flut), kl = w >= 2 ? Math.round(Math.min(10, w * 1.6) * flut) : 0, gr = w >= 3 ? Math.min(4, Math.ceil((w - 2) / 3)) : 0, sp = w >= 3 ? Math.min(5, Math.ceil((w - 2) / 2)) : 0, br = w >= 4 ? Math.min(7, w - 2) : 0; let el = w >= 6 ? Math.min(5, Math.floor((w - 3) / 3)) : 0; const eng = Math.max(.45, 1 - w * .05);
  let t = .6; for (let i = 0; i < n; i++) warten.push({ t: t += (rnd(.2, .5) + (i % 6 === 5 ? 1.4 : 0)) * eng, typ: 'krabbe', elite: i % 2 === 1 && el-- > 0 }); for (let i = 0; i < kl; i++) warten.push({ t: 2 + i * .4, typ: 'klein' }); for (let i = 0; i < gr; i++) warten.push({ t: 3 + i * 5 * eng, typ: 'gross' }); for (let i = 0; i < sp; i++) warten.push({ t: 1.5 + i * 2.6 * eng, typ: 'speier' }); for (let i = 0; i < br; i++) warten.push({ t: 4 + i * 1.7 * eng, typ: 'brut' }); if (boss) { if (w < 15) warten = warten.filter((_, i) => i % 2); warten.push({ t: 2, typ: 'koloss' }); rede('Gen', 'Der kommt wegen dir, Junge. Wenn der Boden bebt: spring!', 5); }
  if (w === 1) rede('Mira', 'Sie kriechen aus der Brandung! Lass sie nicht ans Schiff!', 4.5);
}
function wellen(dt) {
  const voll = gegner.length >= (Z.handy ? 12 : 18);
  if (S.omen === 'glutregen' && P.st !== 'tot' && (gegner.length || warten.length)) { regenT -= dt; if (regenT <= 0) { regenT = Math.max(.7, 1.9 - S.welle * .06); const n = Math.random() < .5, x = P.pos.x + (n ? P.vel.x * .7 : rnd(-7, 7)), z = P.pos.z + (n ? P.vel.z * .7 : rnd(-5, 5)); wurf(x - 5, 15, z - 5, x, z, { T: 1.25, g: 9, r: 1.7, dmg: Math.round(8 + S.welle * 1.3), lache: 2.2 }); } }
  for (let i = warten.length - 1; i >= 0; i--) { const w = warten[i]; w.t -= dt; if (w.t > 0 || (voll && w.typ !== 'koloss')) continue; warten.splice(i, 1); if (w.typ === 'ryu') { const e = ryuKommt(clamp(P.pos.x + 1, -18, 18), clamp(P.pos.z - 6.5, ARENA.zMin + 1.5, 9)); film(e, 'Ryu Kagemori', 'Der letzte seines Clans', 3); continue; } let x, z, v = 0; do { if (Math.random() < .55) { x = P.pos.x + rnd(-13, 13); z = ARENA.zMin + rnd(0, 2.5); } else { const a = rnd(0, 6.283), r = rnd(8, 13); x = P.pos.x + Math.cos(a) * r; z = P.pos.z + Math.sin(a) * r; } x = clamp(x, -ARENA.x + 1, ARENA.x - 1); z = clamp(z, ARENA.zMin, ARENA.zMax - 1); if (w.typ === 'koloss') { x = clamp(P.pos.x + rnd(-4, 4), -14, 18); z = clamp(P.pos.z - 9, ARENA.zMin + 2, 4); } } while ((Math.hypot(x - P.pos.x, z - P.pos.z) < 6 || Math.hypot(x - LAGER.x, z - LAGER.z) < 5) && ++v < 25); const e = neuerGegner(w.typ, x, z, w.elite); if (w.typ === 'koloss') film(e, 'Einarmiger Koloss', S.welle > 5 ? 'Er ist stärker zurückgekehrt' : 'Vom Glutmond geweckt', 2.6); }
  if (!gegner.length && !warten.length && P.st !== 'tot') { pauseT -= dt; if (pauseT <= 0) { if (S.welle === 0) naechsteWelle(); else waehlen(); pauseT = 1.4; } }
}
// letzter Gegner der Welle: kurze Zeitlupe
S.beiSieg = () => { const neu = ryuBesiegt(); banner('Ryu schließt sich an', neu ? 'Im Lager wartet sein Pakt' : 'Er kämpft an deiner Seite'); P.en = 100; S.splitter += 60; };
// Boss-Auftritt: Balken, Kamerafahrt, Titel
const kino = { t: 0, max: 1, e: null }; function film(e, n, u, d) { kino.t = kino.max = d; kino.e = e; $('kino').classList.add('an'); document.body.classList.add('film'); $('kinon').textContent = n; $('kinou').textContent = u; P.inv = Math.max(P.inv, d + .4); }
S.beiTod = e => { if (!e.fest && gegner.filter(g => g.st !== 'tot').length === 0 && !warten.length) { Z.lupe = .55; Z.lupeF = .25; Z.zoom = .8; setTimeout(() => { if (P.st !== 'ausbruch') Z.zoom = 0; }, 700); } if (e.fest && K.stufe < 2) { K.stufe++; setTimeout(() => { banner('Koloss gefallen', 'Kaze-Stufe ' + (K.stufe + 2) + ': ' + STUFEN[K.stufe].n); P.en = 100; }, 1800); } };
// ---------- Verbesserungen ----------
const GABEN = [
  { z: '石', n: 'Steinhaut', t: '+25 Leben und voll geheilt', f: () => { K.maxhp += 25; P.hp = K.maxhp; } }, { z: '拳', n: 'Harte Faust', t: '+20 % Schaden', f: () => { K.schaden += .2; } }, { z: '風', n: 'Rückenwind', t: '+8 % Tempo', f: () => { K.tempo += .08; }, max: 4 },
  { z: '気', n: 'Kaze-Atem', t: 'Kaze lädt 30 % schneller', f: () => { K.kaze += .3; } }, { z: '雷', n: 'Donnerkind', t: 'Donner trifft 2 mehr und lädt schneller', f: () => { K.donnerZiele += 2; K.donnerCd = Math.max(4, K.donnerCd - 1.2); }, max: 4 }, { z: '岩', n: 'Felsbrecher', t: 'Steinfaust breiter und schneller bereit', f: () => { K.faustBreite += .3; K.faustCd = Math.max(2, K.faustCd - .8); }, max: 4 },
  { z: '波', n: 'Wellenschlag', t: 'Schwere Schläge lösen eine Druckwelle aus', f: () => { K.endWelle += 1.5; }, max: 4 }, { z: '血', n: 'Salzblut', t: 'Jeder Treffer heilt ein wenig', f: () => { K.raub += .35; }, max: 4 }, { z: '機', n: 'Miras Werkstatt', t: 'Mira wirft öfter Blitzkugeln', f: () => { K.mira += .7; }, max: 3 }, { z: '影', n: 'Windschritt', t: 'Mehr Zeit zum perfekten Ausweichen', f: () => { K.perfekt += .1; }, max: 2 }, { z: '命', n: 'Zweiter Atem', t: 'Steh einmal wieder auf', f: () => { K.atem++; }, max: 2 }, { z: '裂', n: 'Reißer', t: 'Scheren und Beine reißen 50 % leichter ab', f: () => { K.reissen += .5; }, max: 3 }, { z: '薬', n: 'Gens Sud', t: '45 % Stein weichen aus Kai, +20 Leben', stein: 1, f: () => { P.stein = Math.max(0, P.stein - 45); P.hp = Math.min(K.maxhp, P.hp + 20); } }, { z: '空', n: 'Himmelskampf', t: 'Drei Luftschläge mehr', f: () => { K.luft += 3; }, max: 2 },
]; let genommen = {};
function buchen() { verdient(S.splitter - (S.gebucht || 0)); S.gebucht = S.splitter; }
function waehlen(start) {
  buchen(); if (!start) P.stein = Math.max(0, P.stein - 16 - K.ruhe * 4); $('wahltitel').textContent = start ? 'Vom Windfänger' : 'Welle überstanden'; lauf = 'wahl'; P.hp = Math.min(K.maxhp, P.hp + 10); S.omen = null; if (!start) musik('ruhe'); const [w, t] = start ? ['Mira', 'Nimm was mit, das Schiff hat genug davon.'] : P.stein > 60 ? ['Gen', 'Der Stein steht dir bis zum Hals, Junge. Lass den Sturm ruhen.'] : RUHE[(S.welle - 1) % RUHE.length]; $('wahltext').textContent = `${w}: „${t}“`; const l = GABEN.filter(g => (!g.max || (genommen[g.n] || 0) < g.max) && (!g.stein || P.stein > 20)).sort((a, b) => (P.stein > 50 ? (b.stein || 0) - (a.stein || 0) : 0) || Math.random() - .5).slice(0, 3), k = $('karten'); k.innerHTML = '';
  for (const g of l) { const b = document.createElement('button'); b.className = 'karte'; b.innerHTML = '<i></i><b></b><span></span>'; b.children[0].textContent = g.z; b.children[1].textContent = g.n; b.children[2].textContent = g.t; b.onclick = () => { if (lauf !== 'wahl') return; genommen[g.n] = (genommen[g.n] || 0) + 1; g.f(); ton('glocke', .4, 1.2); $('wahl').classList.remove('an'); lauf = 'spiel'; if (start) { if (start > 1) waehlen(start - 1); } else naechsteWelle(); }; k.appendChild(b); }
  $('wahl').classList.add('an'); npc.Mira?.k.spiel('K_Cheer', { fade: .2, ts: 1 }); setTimeout(() => npc.Mira?.k.aus(.4), 1500);
}
// ---------- Ablauf ----------
let kamT = 0; const kam = { ziel: V3(0, 1, 0), pos: V3(), vor: V3(), d: 1, uebergang: 0, von: V3(), vonZ: V3() };
function neustart() { tonStart(); $('titel').classList.remove('an'); $('ende').classList.remove('an'); document.body.classList.add('spielt'); $('lager').classList.remove('an'); alleWeg(); ryuWeg(); kino.t = 0; kino.e = null; $('kino').classList.remove('an'); document.body.classList.remove('film'); S.gebucht = 0; S.boss = null; warten = []; genommen = {}; S.welle = 0; S.splitter = 0; S.getoetet = 0; S.abgerissen = 0; S.omen = null; S.still = 0; pauseT = 1.2; stimmung('daemmer', 2); kaiNeu(); P.pos.set(0, 0, 0); P.dir.set(0, 0, -1); kam.von.copy(camera.position); kam.vonZ.copy(kam.ziel); kam.uebergang = 1; lauf = 'spiel'; Z.lupe = 0; ton('glocke', .5, .8); if (mitRyu()) freundAn(-1.5, 1.5, Math.PI); const g = startGaben(); if (g) setTimeout(() => { if (lauf === 'spiel' && S.welle === 0) waehlen(g); }, 900); }
function lagerAuf() { tonStart(); musik('ruhe'); zeigeLager(() => schiffBau(schiffStufe())); $('lager').classList.add('an'); }
function vorbei() { lauf = 'ende'; buchen(); $('endtitel').textContent = P.versteint ? 'Kai ist zu Stein geworden' : 'Der Strand ist gefallen'; $('endgeld').textContent = lagerDaten.s + ' Splitter im Lager'; const w = S.welle - 1, neu = S.welle > rekord; if (neu) { rekord = S.welle; try { localStorage.setItem('kazen_rekord', rekord); } catch { } } $('endtext').textContent = `Du bist bis Welle ${S.welle} gekommen, hast ${S.getoetet} Gegner zerschlagen, ${S.abgerissen} Gliedmaßen abgerissen und ${S.splitter} Splitter gesammelt.`; $('endrekord').textContent = neu ? 'Neuer Rekord!' : 'Dein Rekord: Welle ' + rekord; $('ende').classList.add('an'); document.body.classList.remove('spielt'); musik('ruhe'); }
function pause() { if (lauf !== 'spiel') return; lauf = 'pause'; $('pause').classList.add('an'); } function weiter() { if (lauf !== 'pause') return; lauf = 'spiel'; $('pause').classList.remove('an'); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
// Querformat: wo der Browser es kann, dreht er selbst, sonst hilft ein Hinweis
let drehEgal = false; const istTouch = () => document.body.classList.contains('touch'), hochkant = () => istTouch() && innerHeight > innerWidth;
async function quer() { if (!istTouch()) return; try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { } }
function drehPruefen() { const z = hochkant() && !drehEgal && (lauf === 'spiel' || lauf === 'dreh'); if (z && lauf === 'spiel') lauf = 'dreh'; else if (!z && lauf === 'dreh') lauf = 'spiel'; $('dreh').classList.toggle('an', z); }
addEventListener('resize', () => setTimeout(drehPruefen, 60)); $('drehEgal').onclick = () => { drehEgal = true; drehPruefen(); };
const los2 = () => { quer(); neustart(); setTimeout(drehPruefen, 650); };
$('start').onclick = los2; $('nochmal').onclick = los2; for (const b of document.querySelectorAll('.zumlager')) b.onclick = lagerAuf; $('lagerzu').onclick = () => $('lager').classList.remove('an'); $('lagerlos').onclick = los2; $('bPause').onclick = pause; $('bWeiter').onclick = weiter; function tonKnopf() { const a = tonSchalter(); $('bTon').classList.toggle('aus', !a); } $('bTon').onclick = tonKnopf; $('bTon').classList.toggle('aus', !tonAn());
const vb = $('bVoll'); if (document.documentElement.requestFullscreen) vb.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); }; else vb.style.display = 'none';
// ---------- Kamera ----------
const kv = V3(), kz = V3(), kx = V3();
function kamera(dt) {
  kamT += dt; const hoch = clamp(1.25 - camera.aspect, 0, .8);
  if (lauf === 'titel') { // tiefer Blick aufs Meer mit Glutmond
    const a = Math.sin(kamT * .12) * .16; const q = clamp(hoch * 2.2, 0, 1); kz.set(P.pos.x + lerp(-1.5, .35, q), lerp(1.35, .55, q), P.pos.z - 2); kv.set(P.pos.x + Math.sin(a) * 5 + lerp(-1.1, -.2, q), lerp(1.25, 1.1, q), P.pos.z + 4.3 + hoch * 3); camera.position.copy(kv); kam.ziel.copy(kz); camera.lookAt(kz); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } return;
  }
  // Boss-Auftritt
  if (kino.t > 0) kino.t -= dt; if (kino.t <= 0 && kino.e) { kino.e = null; $('kino').classList.remove('an'); document.body.classList.remove('film'); }
  // Schwerpunkt: Kai, Blickrichtung und die naechsten Gegner
  let gx = 0, gz = 0, gn = 0; for (const e of gegner) { const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 9 && e.st !== 'tot') { const w = (1 - d / 9) * (e.fest ? 2.4 : 1); gx += dx * w; gz += dz * w; gn += w; } } if (gn > 0) { const k = .26 / Math.max(1, gn); gx *= k; gz *= k; }
  kv.set(P.pos.x + P.vel.x * .16 + gx, .9 + P.y * .3, P.pos.z + P.vel.z * .14 + gz); const L = 1 - Math.exp(-6.5 * dt); kam.vor.lerp(kv, L); kam.ziel.lerp(kam.vor, 1 - Math.exp(-11 * dt));
  const nb = S.boss ? clamp(1.4 - Math.hypot(S.boss.pos.x - P.pos.x, S.boss.pos.z - P.pos.z) / 14, 0, 1) : 0; kam.hb = damp(kam.hb ?? 0, nb, 2, dt); const weit = kam.hb * .34 + Math.min(.1, gegner.length * .008) + (P.renn && P.vel.length() > 7 ? .05 : 0) - Z.zoom * .16; kam.d = damp(kam.d, 1 + weit + hoch * .62, 3.2, dt);
  const D = 10.6 * kam.d, w = lerp(.63, .78, clamp(hoch * 1.4, 0, 1)); const hy = kam.ziel.y + kam.hb * 1.1; kv.set(kam.ziel.x, hy + Math.sin(w) * D, kam.ziel.z + Math.cos(w) * D);
  const tief = clamp(hoch * 2, 0, 1) * 1.3; kv.z += tief;
  Z.beben = Math.max(0, Z.beben - dt * 1.9); const b = Z.beben * Z.beben * (Z.sparsam ? .2 : 1), t = Z.zeit * 24; Z.stoss.multiplyScalar(Math.exp(-12 * dt)); kv.x += wackel(t) * b * .55 + Z.stoss.x; kv.y += wackel(t + 50) * b * .45 + Z.stoss.y; kv.z += Z.stoss.z;
  if (kam.uebergang > 0) { kam.uebergang = Math.max(0, kam.uebergang - dt / 1.6); const k = weich(0, 1, 1 - kam.uebergang); kv.lerpVectors(kam.von, kv, k); kz.copy(kam.ziel); kz.y = hy; kz.z += tief; kz.lerpVectors(kam.vonZ, kz, k); } else { kz.copy(kam.ziel); kz.y = hy; kz.z += tief; }
  if (kino.e || kam.k > .002) { if (kino.e) { kam.kp ??= V3(); kam.kp.copy(kino.e.pos); kam.kh = kino.e.fest ? 2.9 : 1.15; U.uKino.value.set(kam.kp.x, 0, kam.kp.z + (kino.e.fest ? 4.5 : 2)); } else U.uKino.value.x = 999; kam.k = damp(kam.k ?? 0, kino.e ? 1 : 0, kino.e ? 4.5 : 5, dt); const q = weich(0, 1, kam.k), b = kam.kh > 2, r = (1 - kino.t / kino.max) * .5 - .25; const ab = b ? 8.6 : 3.7, wx = kam.kp.x + Math.sin(r) * ab, wz = kam.kp.z + Math.cos(r) * ab; kv.lerp(kx.set(wx, b ? 1.5 : 1.0, wz), q); kz.lerp(kx.set(kam.kp.x, kam.kh, kam.kp.z), q); }
  camera.position.copy(kv); camera.lookAt(kz.x + wackel(t + 9) * b * .3, kz.y, kz.z); camera.rotation.z += wackel(t + 20) * b * .02; const fov = lerp(40, 44, clamp((P.vel.length() - 8) / 20, 0, 1)); if (Math.abs(camera.fov - fov) > .05) { camera.fov = damp(camera.fov, fov, 9, dt); camera.updateProjectionMatrix(); }
}
// ---------- Schleife ----------
export function schritt(dt) {
  Z.zeit += dt; let f = 1; if (Z.stopp > 0) { Z.stopp -= dt; f = .03; } else if (Z.lupe > 0) { Z.lupe -= dt; f = Z.lupe > .18 ? Z.lupeF : lerp(1, Z.lupeF, Z.lupe / .18); } const ld = dt * f;
  if (lauf === 'spiel' || lauf === 'ende') { if (lauf === 'spiel' && kino.t <= .2) eingabe(dt); else { ein.set(0, 0, 0); for (const k in E) E[k] = 0; } const n = ld > .02 ? 2 : 1; for (let i = 0; i < n; i++) { kaiUpdate(ld / n, dt / n); gegnerUpdate(ld / n); } if (lauf === 'spiel') { wellen(ld); if (P.st === 'tot' && P.t > 1.7) vorbei(); } }
  else if (lauf !== 'pause' && lauf !== 'dreh') { ein.set(0, 0, 0); kaiUpdate(dt, dt); gegnerUpdate(dt); }
  if (lauf !== 'pause' && lauf !== 'dreh') { freundUpdate(lauf === 'spiel' ? ld : dt, lauf === 'spiel' && P.st !== 'tot'); npcUpdate(ld); weltUpdate(dt, lauf === 'titel' ? P.pos : kam.ziel); fxUpdate(f < .1 ? dt * .35 : f < 1 ? dt * Math.max(f, .4) : dt); kamera(dt); }
  const e = ende.uniforms; e.uZeit.value = Z.zeit; e.uWeh.value = damp(e.uWeh.value, P.hp > 0 && P.hp / K.maxhp < .28 && lauf === 'spiel' ? .3 + Math.sin(Z.zeit * 5) * .08 : 0, 4, dt); e.uBlitz.value = Z.blitz * .3; e.uZug.value = damp(e.uZug.value, P.st === 'faust' && P.t > .3 ? .09 : P.st === 'ausbruch' && P.hi ? .06 : Z.lupe > .1 && Z.lupeF < .3 ? .05 : 0, 14, dt); e.uKaze.value = damp(e.uKaze.value, P.modus > 0 && K.stufe === 0 ? .2 : 0, 5, dt);
  anzeigeUpdate(dt, P, K, S, '#' + STUFEN[K.stufe].col.toString(16).padStart(6, '0')); if (P.hp > 0 && P.hp / K.maxhp < .28 && lauf === 'spiel') { ruheT -= dt; if (ruheT <= 0) { ruheT = 1.1; ton('herz', .7); } }
  zeichne();
}
let alt = 0, glatt = 1 / 60; function tick(t) { requestAnimationFrame(tick); const roh = Math.min(100, t - alt); alt = t; if (roh <= 0) return; messe(roh); glatt = lerp(glatt, roh / 1000, .35); schritt(Math.min(.05, glatt)); }
// ---------- Laden ----------
let fertig = 0; const DATEIEN = ['kai', 'krabbe', 'koloss', 'schiff', 'felsen', 'mira', 'gen', 'ryu']; const l1 = n => lade(n).then(g => { fertig++; $('lade').style.transform = `scaleX(${fertig / DATEIEN.length})`; return g; });
Promise.all(DATEIEN.map(l1)).then(([kai, krabbe, koloss, sch, felsen, mira, gen, ryu]) => {
  kaiBauen(kai); gegnerBauen(krabbe, koloss); const s = sch.scene; s.traverse(o => { if (o.isMesh) { o.material = tusche(o.material.map, { rand: .5 }); o.castShadow = true; } }); s.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(s), gr = bx.getSize(V3()), mi = bx.getCenter(V3()), sk = 15 / Math.max(gr.x, gr.z); s.position.set(-mi.x * sk, -bx.min.y * sk, -mi.z * sk); s.scale.multiplyScalar(sk); const sg = new THREE.Group(), sh = new THREE.Group(); sh.add(s); sh.rotation.y = .75; sg.add(sh); bestuecke(felsen.scene, sg);
  ryuBauen(ryu); schiffBau(schiffStufe());
  baueNpc('Mira', mira, LAGER.x + 2.3, LAGER.z + .8, 1, [['Idle_Loop', 0, 1], ['Jog_Fwd_Loop', 5, 3]]); baueNpc('Gen', gen, LAGER.x - 1.2, LAGER.z - 1.3, .7, [['Idle_FoldArms_Loop', 0, 1], ['Idle_Loop', 5, 3]], 'K_Sit_Floor_Idle');
  P.pos.set(0, 0, 0); P.dir.set(.35, 0, 1).normalize(); P.face = Math.atan2(P.dir.x, P.dir.z);
  // Shader vorab bauen, damit nichts beim ersten Schlag ruckelt
  neuerGegner('krabbe', 3, 0); neuerGegner('koloss', -4, -2); freundAn(2, 2); schritt(1 / 60); renderer.compile(scene, camera); schritt(1 / 60); alleWeg(); ryuWeg(); S.boss = null; Z.beben = 0; Z.stopp = 0;
  $('start').disabled = false; $('start').textContent = 'Kämpfen'; $('ladebalken').style.opacity = 0; if (rekord) $('titelrekord').textContent = 'Dein Rekord: Welle ' + rekord;
  window.G = { ryuKommt, freundAn, F, lagerDaten, zeigeLager, lagerAuf, film, schiffBau, schritt, E, ein, keys, P, K, S, gegner, neustart, neuerGegner, Z, Q, camera, scene, THREE, renderer, stimmung, stab, fxZahl, ZUEGE, wahl: () => $('karten').children[0]?.click(), get lauf() { return lauf; }, set lauf(v) { lauf = v; }, npc, liegend, wurf, warten: () => warten, welle: w => { S.welle = w - 1; warten = []; naechsteWelle(); } };
  document.body.classList.add('bereit'); requestAnimationFrame(t => { alt = t; tick(t); });
}).catch(e => { $('start').textContent = 'Fehler beim Laden'; console.error(e); });
