// Laden, Material mit Lichtkante, Tuscheumriss und weich ueberblendete Bewegungen
import { THREE, V3, U, Z, clamp, weich, damp } from './basis.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const lader = new GLTFLoader(); lader.setMeshoptDecoder(MeshoptDecoder);
export const lade = n => lader.loadAsync('assets/' + n + '.glb');

// Lambert mit gemalter Textur, Lichtkante, gluehenden Rissen, Trefferblitz und leuchtendem Steinarm
export function tusche(map, o = {}) {
  const m = new THREE.MeshLambertMaterial({ map, color: o.col ?? 0xffffff });
  m.userData.u = { uBlitz: { value: 0 }, uBC: { value: new THREE.Color(1, 1, 1) }, uGl: { value: o.glut ? 1.6 : 0 }, uArm: { value: 0 }, uE: { value: V3() }, uH: { value: V3() }, uAC: { value: new THREE.Color(0x4fa8ff) }, uRK: { value: o.rand ?? .55 }, uGC: { value: new THREE.Color(0xff9440) }, uStein: { value: 0 }, uSM: { value: V3() }, uSR: { value: 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u, { uRand: U.uRand, uZeit: U.uZeit });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP2; varying float vSt; varying vec3 vRu; uniform vec3 uSM; uniform float uSR;').replace('#include <project_vertex>', '#include <project_vertex>\nvSt=length(position-uSM)/uSR; vRu=position/uSR; wP2=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wP2; varying float vSt; varying vec3 vRu; uniform float uStein; uniform float uBlitz,uGl,uArm,uZeit,uRK; uniform vec3 uBC,uRand,uE,uH,uAC,uGC;
      float hh(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <opaque_fragment>', `
      float ri=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6); outgoingLight+=uRand*ri*uRK*(.45+.55*saturate(normal.y+.4));
      if(uStein>0.){ float q=n3(vRu*13.)*.16+n3(vRu*34.)*.06; float s=uStein*1.12-(vSt+q-.11); float st=smoothstep(0.,.02,s); float l=dot(outgoingLight,vec3(.35,.45,.2)); float ko=n3(vRu*60.); vec3 fels=vec3(.62,.64,.68)*(l*.85+.03)*(.72+ko*.55); float ri2=smoothstep(.055,0.,abs(n3(vRu*21.)-.5)); fels*=1.-ri2*.55; outgoingLight=mix(outgoingLight,fels,st); outgoingLight+=uAC*(smoothstep(.05,0.,abs(s))*1.3*step(-.03,s)+ri2*st*.35)*step(uStein,.995); }
      outgoingLight*=1.4;
      if(uGl>0.){ float g=smoothstep(.16,.5,diffuseColor.r-diffuseColor.b); outgoingLight+=uGC*g*uGl*(.8+.2*sin(uZeit*3.+wP2.x*3.+wP2.z*2.)); }
      if(uArm>0.){ vec3 ab=uH-uE; float t=clamp(dot(wP2-uE,ab)/max(dot(ab,ab),1e-4),-.3,1.35); float d=length(wP2-(uE+ab*t)); float na=smoothstep(.21,.09,d/(1.+uArm*.55)); float q=n3(wP2*17.+vec3(0.,-uZeit*2.,0.)); float ad=smoothstep(.07,0.,abs(q-.5)); outgoingLight=mix(outgoingLight,outgoingLight*.55,na*min(uArm,1.)); outgoingLight+=uAC*na*min(uArm,1.6)*(ad*2.6+.1+ri*1.1); }
      outgoingLight=mix(outgoingLight,uBC*2.,uBlitz);
      #include <opaque_fragment>`);
  };
  return m;
}
export function umriss(mesh, w, col = 0x120c10) {
  const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide }), u = { uW: { value: w } };
  m.onBeforeCompile = s => { s.uniforms.uW = u.uW; s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition=vec4(transformed,1.); mvPosition=modelViewMatrix*mvPosition; { vec3 nn=normalize(normalMatrix*objectNormal); mvPosition.xyz+=nn*uW*(.5+min(-mvPosition.z,30.)*.05); } gl_Position=projectionMatrix*mvPosition;'); };
  const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, m) : new THREE.Mesh(mesh.geometry, m);
  if (mesh.isSkinnedMesh) { o.bind(mesh.skeleton, mesh.bindMatrix); o.bindMode = mesh.bindMode; }
  o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); o.frustumCulled = false; mesh.parent.add(o); o.userData.u = u; return o;
}

// Bewegungsebenen: Grundgang (nach Tempo gemischt) und darueber einzelne Aktionen mit weicher Blende
export class Koerper {
  constructor(wurzel, clips, gang) {
    this.mx = new THREE.AnimationMixer(wurzel); this.c = {}; for (const c of clips) this.c[c.name] = c;
    this.frei = {}; this.stapel = []; this.gang = []; this.phase = 0; this.tempo = 0;
    for (const [n, v, s] of gang) { const a = this.mx.clipAction(this.c[n]); a.play(); a.timeScale = 0; a.setEffectiveWeight(0); this.gang.push({ a, v, s, d: this.c[n].duration, w: 0 }); } // v: Tempo, s: Schrittlaenge je Durchlauf
    this.ruheT = Math.random();
  }
  hat(n) { return !!this.c[n]; }
  dauer(n) { return this.c[n]?.duration ?? 1; }
  // f: Funktion Zeit -> Anteil 0..1 im Clip, oder {ts, loop, von}
  spiel(n, o = {}) {
    const c = this.c[n]; if (!c) return null;
    if (o.halten && this.oben?.n === n && !this.oben.aus) return this.oben;
    const l = this.frei[n] ??= []; let a = l.pop(); if (!a) { a = this.mx.clipAction(l.zahl ? c.clone() : c); l.zahl = 1; }
    a.reset(); a.play(); a.timeScale = 0; a.enabled = true; a.setEffectiveWeight(0);
    const e = { n, a, d: c.duration, t: 0, w: this.stapel.length || o.fade !== 0 ? 0 : 1, fade: o.fade ?? .09, f: o.f, ts: o.ts ?? 1, loop: !!o.loop, von: o.von ?? 0, aus: 0 };
    this.stapel.push(e); this.oben = e; return e;
  }
  aus(fade = .18) { if (this.oben) { this.oben.aus = fade; this.oben = null; } }
  update(dt, tempo) {
    this.tempo = damp(this.tempo, tempo, 14, dt); const g = this.gang, v = this.tempo;
    let i = 0; while (i < g.length - 2 && v > g[i + 1].v) i++; const k = clamp((v - g[i].v) / (g[i + 1].v - g[i].v), 0, 1.15);
    for (let j = 0; j < g.length; j++) { const z = j === i ? 1 - Math.min(1, k) : j === i + 1 ? Math.min(1, k) : 0; g[j].w = z; }
    let s = 0, sw = 0; for (let j = 1; j < g.length; j++) { s += g[j].s * g[j].w; sw += g[j].w; } if (sw > .01) this.phase = (this.phase + v * dt / (s / sw)) % 1; this.ruheT = (this.ruheT + dt / g[0].d) % 1;
    let rest = 1;
    for (let j = this.stapel.length - 1; j >= 0; j--) {
      const e = this.stapel[j]; e.t += dt;
      if (e.aus) { e.w -= dt / e.aus; } else e.w = Math.min(1, e.w + dt / Math.max(.001, e.fade));
      const w = weich(0, 1, clamp(e.w, 0, 1)) * rest; rest -= w;
      let q = e.f ? e.f(e.t) : (e.von + e.t * e.ts / e.d); q = e.loop ? ((q % 1) + 1) % 1 : clamp(q, 0, .999);
      e.a.time = q * e.d; e.a.setEffectiveWeight(w); e.x = w;
      if ((e.aus && e.w <= 0) || (rest < .001 && w < .001)) { e.a.stop(); this.frei[e.n].push(e.a); this.stapel.splice(j, 1); }
    }
    for (const e of g) { e.a.time = (e.v === 0 ? this.ruheT : this.phase) * e.d * .9999; e.a.setEffectiveWeight(Math.max(0, e.w * rest)); }
    this.mx.update(0);
  }
  zurueck() { for (const e of this.stapel) { e.a.stop(); this.frei[e.n].push(e.a); } this.stapel.length = 0; this.oben = null; }
}
// Schlagkurve: ausholen (langsam, dann schnell), Treffer, ausschwingen
export const schlagkurve = (c0, c1, c2, T1, T2) => t => t < T1 ? c0 + (c1 - c0) * (t / T1) ** 1.8 : c1 + (c2 - c1) * (1 - (1 - Math.min(1, (t - T1) / T2)) ** 2.2);
