// Strand von Horai: Boden, Meer, Himmel, Licht, Pflanzen, Lager und Wetter
import { THREE, V3, U, Z, ARENA, rnd, lerp, weich, wackel, wahl } from './basis.js';
import { scene, schattenVon, ende } from './bild.js';
import { fx, B, blitz, setzeStaub } from './fx.js';
import { ton } from './ton.js';

const zM = ARENA.zMin.toFixed(1);
const NOISE = `float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
uniform sampler2D uN; float rau(vec2 p){ p=mat2(.8,.6,-.6,.8)*p; return texture2D(uN,p/64.).r; }
float fbm(vec2 p){ p=mat2(.8,.6,-.6,.8)*p; return texture2D(uN,p/64.).g; }
float ufer(float x,float t){ return ${zM}-1.6+sin(x*.13+1.)*.9+sin(x*.31)*.35+sin(t*.55+x*.05)*.85+sin(t*.37+x*.11+2.)*.5; }`;
export const ufer = (x, t) => ARENA.zMin - 1.6 + Math.sin(x * .13 + 1) * .9 + Math.sin(x * .31) * .35 + Math.sin(t * .55 + x * .05) * .85 + Math.sin(t * .37 + x * .11 + 2) * .5;

// ---------- Licht ----------
export const licht = new THREE.DirectionalLight(0xffffff, 2); licht.castShadow = true;
{ const c = licht.shadow.camera, r = 19; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 70; licht.shadow.bias = -.0006; licht.shadow.normalBias = .035; licht.shadow.radius = 3; }
scene.add(licht, licht.target);
const himmelL = new THREE.HemisphereLight(0xffffff, 0x403040, 1); scene.add(himmelL);
export const kaiLicht = new THREE.PointLight(0x4fa8ff, 0, 11, 1.8); scene.add(kaiLicht);
export const blitzLicht = new THREE.PointLight(0xbfe0ff, 0, 22, 1.4); scene.add(blitzLicht);
const feuerLicht = new THREE.PointLight(0xff8a3c, 14, 13, 1.7); scene.add(feuerLicht);
scene.fog = new THREE.Fog(0x000000, 26, 120);

// Stimmungen: Licht, Himmel oben/unten, Horizont, Zenit, Wasser tief/flach, Mond, Glut, Regen, Sterne, Lichtkante, Staub, Farbton
const S = (l, li, ho, hu, hi, hor, zen, w, f, mond, glut, regen, st, rand, stb, ton) => ({ l, li, ho, hu, hi, hor, zen, w, f, mond, glut, regen, st, rand, stb, ton });
const STIMMUNG = {
  abend: S(0xffc48c, 3.1, 0xa9a6cc, 0x7a5a44, 1.1, 0xe08a58, 0x3c4a78, 0x1d4a5c, 0x5f8f8a, 0xffc27a, .12, 0, .1, 0xffb070, 0xc9a37a, 0xfff4ea),
  daemmer: S(0xffcfa6, 2.15, 0x93a6e4, 0x5c4a50, 1.0, 0xa85870, 0x1d2350, 0x173a58, 0x3f7488, 0xff9a70, .55, 0, .5, 0xff8a78, 0xa88a80, 0xfff0f4),
  glut: S(0xffbf98, 1.85, 0x6c84d0, 0x40384e, 1.15, 0x6a2c3e, 0x0a0d24, 0x0a2440, 0x24607c, 0xff5a38, 1, 0, 1, 0xff7050, 0x8f7c80, 0xf2f2ff),
  sturm: S(0xb8ccff, 1.5, 0x7490c4, 0x34343e, 1.15, 0x2c3a4c, 0x080b14, 0x0c2230, 0x2c5a68, 0xa04030, .8, 1, 0, 0x9fc0ff, 0x7c7f86, 0xeaf2ff),
  morgen: S(0xffe6c4, 3.2, 0xaccbe8, 0x8a7050, 1.25, 0xf2c8a0, 0x5a86b8, 0x2a6c86, 0x7ab4ac, 0xfff0c8, 0, 0, 0, 0xffe0b0, 0xd8bc92, 0xfffaf0),
};
for (const s of Object.values(STIMMUNG)) for (const n of ['l', 'ho', 'hu', 'hor', 'zen', 'w', 'f', 'mond', 'rand', 'stb', 'ton']) s[n] = new THREE.Color(s[n]);
const kopie = s => { const o = {}; for (const n in s) o[n] = s[n].isColor ? s[n].clone() : s[n]; return o; };
const ist = kopie(STIMMUNG.glut); let von = null, nach = null, uk = 1, dauer = 6, name = 'glut';
export function stimmung(n, d = 6) { if (n === name) return; name = n; von = kopie(ist); nach = STIMMUNG[n]; uk = 0; dauer = d; }
function stimmungUpdate(dt) {
  if (nach) {
    uk = Math.min(1, uk + dt / dauer); const e = weich(0, 1, uk);
    for (const n in ist) { if (ist[n].isColor) ist[n].lerpColors(von[n], nach[n], e); else ist[n] = lerp(von[n], nach[n], e); }
    if (uk >= 1) nach = null;
  }
  licht.color.copy(ist.l); licht.intensity = ist.li; himmelL.color.copy(ist.ho); himmelL.groundColor.copy(ist.hu); himmelL.intensity = ist.hi + Z.blitz * 5;
  scene.fog.color.copy(ist.hor).lerp(ist.zen, .35); U.uHorizont.value.copy(ist.hor); U.uZenit.value.copy(ist.zen);
  U.uLicht.value.copy(ist.l).multiplyScalar(ist.li); U.uHimmel.value.copy(ist.ho).multiplyScalar(ist.hi + Z.blitz * 3);
  U.uWasser.value.copy(ist.w); U.uFlach.value.copy(ist.f); U.uMond.value.copy(ist.mond); U.uGlut.value = ist.glut; U.uRegen.value = ist.regen; U.uSterne.value = ist.st;
  U.uRand.value.copy(ist.rand); ende.uniforms.uTon.value.copy(ist.ton); setzeStaub(ist.stb.getHex());
}
stimmungUpdate(0);

// ---------- Himmel mit Glutmond ----------
{
  const m = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 v; void main(){ v=normalize(position); vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 v; uniform vec3 uHorizont,uZenit,uMond; uniform float uZeit,uSterne,uGlut; ${NOISE}
    void main(){
      vec3 d=normalize(v); float y=max(d.y,0.); vec3 c=mix(uHorizont,uZenit,pow(smoothstep(0.,.55,y),.7));
      vec3 md=normalize(vec3(.16,.2,-1.)); float q=acos(clamp(dot(d,md),-1.,1.)); float s=smoothstep(.142,.134,q);
      float fl=fbm((d.xy-md.xy)*9.+3.)*.55+.55;
      c+=uMond*(pow(max(0.,1.-q*1.05),5.)*.55+pow(max(0.,1.-q*.55),3.)*.18);
      float w=fbm(vec2(d.x*3.2+uZeit*.006,d.y*13.)*1.4); float wo=smoothstep(.46,.72,w)*smoothstep(0.,.1,y);
      c=mix(c,uMond*2.3*fl,s); c=mix(c,mix(uHorizont,uZenit,.45)*.75+uMond*.12*pow(max(0.,1.-q),3.),wo*.75);
      vec2 g=vec2(atan(d.x,-d.z),d.y)*55.; float st=h21(floor(g)); vec2 gf=fract(g)-.5;
      c+=vec3(.9,.95,1.)*step(.955,st)*smoothstep(.16,0.,length(gf))*(.6+.4*sin(uZeit*2.+st*60.))*uSterne*(1.-s)*(1.-wo)*smoothstep(.04,.2,y);
      float berg=.035+.055*fbm(vec2(d.x*4.+7.,1.))+.03*fbm(vec2(d.x*17.,4.)); float bb=smoothstep(berg+.003,berg,d.y)*smoothstep(.18,.5,abs(d.x-.16));
      c=mix(c,mix(uHorizont,uZenit,.75)*.5,bb); if(d.y<0.) c=mix(uHorizont,uZenit,.35)*.8;
      gl_FragColor=vec4(c,1.); }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; scene.add(m);
}

// ---------- Boden ----------
const T = new THREE.TextureLoader();
const tex = (n, srgb) => { const t = T.load('assets/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const rauJ = (x, z) => Math.sin(x * .31 + z * .17) * .5 + Math.sin(x * .13 - z * .29 + 2) * .5;
export function hoehe(x, z) {
  const u = ARENA.zMin - 1.2; let h = z < u ? -(u - z) * .085 : 0;
  h += weich(ARENA.x + 1.5, ARENA.x + 16, Math.abs(x)) * (2.6 + rauJ(x, z) * 1.3) * weich(u - 8, u + 6, z);
  h += weich(ARENA.zMax + 1, ARENA.zMax + 13, z) * (1.6 + rauJ(x * 1.3, z) * .9); return h;
}
{
  const g = new THREE.PlaneGeometry(150, 100, 110, 80); g.rotateX(-Math.PI / 2); g.translate(0, 0, 6);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hoehe(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * .2, p.getZ(i) * .2);
  const m = new THREE.MeshStandardMaterial({ map: tex('sand.webp', 1), normalMap: tex('sand_n.webp'), normalScale: new THREE.Vector2(.55, .55), roughness: .95, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uN: U.uN, uZeit: U.uZeit, uGlut: U.uGlut, uRegen: U.uRegen });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 wP; uniform float uZeit,uGlut,uRegen; ${NOISE}\nfloat nass;`)
      .replace('#include <map_fragment>', `
        vec3 t1=texture2D(map,vMapUv).rgb, t2=texture2D(map,vMapUv*.31+vec2(.37,.11)).rgb; float gr=dot(mix(t1,t2,.45),vec3(.4,.4,.2));
        float br=fbm(wP.xz*.09); vec3 sand=mix(vec3(.66,.52,.33),vec3(.84,.71,.48),br); sand*=mix(.7,1.3,smoothstep(.05,.42,gr));
        float rip=sin((wP.z*1.6+wP.x*.35+fbm(wP.xz*.35)*5.)*3.2); sand*=1.+rip*.1*smoothstep(.35,.6,fbm(wP.xz*.12+4.));
        float sch=fbm(wP.xz*.05+vec2(uZeit*.035,uZeit*.012)); sand*=mix(1.,.72,smoothstep(.45,.7,sch));
        float zu=wP.z-(${zM}-1.6+sin(wP.x*.13+1.)*.9+sin(wP.x*.31)*.35); nass=1.-smoothstep(.9,2.6+br*1.6,zu); nass=max(nass,uRegen*(.55+.45*smoothstep(.42,.6,fbm(wP.xz*.3))));
        sand=mix(sand,sand*vec3(.42,.42,.46),nass*.9); diffuseColor.rgb*=sand;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.22,nass);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),nass*.75));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float d=wP.z-ufer(wP.x,uZeit); float gl=smoothstep(1.3,0.,d)*step(-.4,d); float pk=smoothstep(.56,.8,rau(wP.xz*5.+uZeit*.25)); totalEmissiveRadiance+=vec3(.04,.5,.95)*gl*uGlut*(.1+pk*1.1); }`);
  };
  const b = new THREE.Mesh(g, m); b.receiveShadow = true; scene.add(b);
}

// ---------- Meer ----------
{
  const g = new THREE.PlaneGeometry(190, 90, 60, 60); g.rotateX(-Math.PI / 2); g.translate(0, 0, ARENA.zMin - 41);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, fogColor: { value: scene.fog.color } }, transparent: true,
    vertexShader: `varying vec3 w; uniform float uZeit; ${NOISE}
    void main(){ vec3 p=position; float a=smoothstep(0.,14.,ufer(p.x,uZeit)-p.z); p.y=-.06+a*(sin(p.z*.55-uZeit*1.3+sin(p.x*.12)*2.)*.16+sin(p.x*.4+uZeit*.9)*.06); p.y=max(p.y,min(0.,(p.z-(${zM}-1.2))*.085)+.06); w=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec3 w; uniform float uZeit,uGlut,uRegen; uniform vec3 uWasser,uFlach,uHorizont,uZenit,uMond,uLicht,uHimmel,uLichtR,fogColor; ${NOISE}
    float nahW; float hw(vec2 p,float t){ return rau(p*.55+vec2(t*.22,t*.35))+(rau(p*1.5+vec2(-t*.4,t*.5))*.5+rau(p*4.+vec2(t*.6,-t*.3))*.16)*nahW; }
    void main(){
      float d=ufer(w.x,uZeit)-w.z; if(d<0.) discard; vec2 p=w.xz; float t=uZeit; nahW=1.-smoothstep(12.,42.,length(cameraPosition-w))*.8;
      float n0=hw(p,t); vec3 n=normalize(vec3((n0-hw(p+vec2(.2,0.),t))*1.6,1.,(n0-hw(p+vec2(0.,.2),t))*1.6)); vec3 v=normalize(cameraPosition-w);
      float fr=pow(1.-max(dot(n,v),0.),4.)*.75+.05, tief=smoothstep(0.,11.,d);
      vec3 li=uLicht*.28+uHimmel*.5, c=mix(uFlach,uWasser,tief)*li*.62; c=mix(c,mix(uHorizont,uZenit,.35),fr);
      vec3 md=normalize(vec3(.16,.2,-1.)), r=reflect(-v,n); float gs=pow(max(dot(normalize(r*vec3(1.,.55,1.)),normalize(md*vec3(1.,.55,1.))),0.),90.);
      c+=uMond*gs*1.5*(1.-uRegen*.8)+uLicht*pow(max(dot(n,normalize(uLichtR+v)),0.),180.)*.5;
      float ru=fbm(p*1.3+vec2(t*.15,-t*.1)), rf=rau(p*6.+t*.3), sch=smoothstep(.75,0.,d)*smoothstep(.2,.5,rf*.5+ru*.6)*1.2;
      for(int i=0;i<3;i++){ float fi=float(i), ph=fract(t*.055+fi/3.+sin(p.x*.05+fi*2.)*.05), z=(1.-ph)*15.+.3, l=(d-z-ru*1.6+.8)/mix(.35,.75,ph);
        float kamm=exp(-l*l*2.5), nl=smoothstep(0.,1.,l)*exp(-l*.55)*.45;
        sch+=(kamm*smoothstep(.3,.62,rf*.45+ru*.7)*1.25+nl*smoothstep(.45,.7,ru*.6+rf*.5))*smoothstep(0.,.3,ph)*(1.-smoothstep(.93,1.,ph)); }
      sch=clamp(sch,0.,1.); c=mix(c,li*.9+.04,sch*.85);
      c+=vec3(.04,.5,.95)*uGlut*(sch*.5+smoothstep(.58,.85,rau(p*4.+t*.35))*smoothstep(8.,0.,d)*.6*nahW);
      c+=uRegen*smoothstep(.7,.9,rau(p*6.+vec2(0.,t*9.)))*.12;
      c=mix(c,fogColor,smoothstep(30.,95.,length(cameraPosition-w))*.85);
      gl_FragColor=vec4(c,smoothstep(0.,.35,d)*mix(.72,.97,tief)); }`,
  });
  const w = new THREE.Mesh(g, m); w.frustumCulled = false; scene.add(w);
}

// ---------- Bauten ----------
export const hindernisse = []; // {x,z,r}
const mat = (c, f) => new THREE.MeshLambertMaterial({ color: c, flatShading: !!f });
const holz = mat(0x4a3626), rot = mat(0xa8321f), stein = mat(0xb0aca4, 1), dunkel = mat(0x24201e), warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(3) });
const setze = (g, m, x, y, z, e, rx, ry, rz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; e.add(o); return o; };
const kiste = (w, h, d, m, x, y, z, e, ry = 0, rz = 0) => setze(new THREE.BoxGeometry(w, h, d), m, x, y, z, e, 0, ry, rz);
const zyl = (r1, r2, h, m, x, y, z, e, rz = 0, n = 10) => setze(new THREE.CylinderGeometry(r1, r2, h, n), m, x, y, z, e, 0, 0, rz);
{ // Torii im flachen Wasser
  const x = 9.5, z = ARENA.zMin - 12, g = new THREE.Group();
  for (const s of [-1, 1]) { zyl(.2, .25, 5, rot, s * 2, 2.5, 0, g, -s * .035); zyl(.3, .34, .5, dunkel, s * 2.08, .2, 0, g); }
  kiste(5, .28, .24, rot, 0, 3.7, 0, g); kiste(.24, .7, .2, rot, 0, 4.2, 0, g);
  const f = new THREE.CatmullRomCurve3([V3(-3.2, 5.25, 0), V3(-1.6, 4.9, 0), V3(0, 4.82, 0), V3(1.6, 4.9, 0), V3(3.2, 5.25, 0)]), q = (a, b) => new THREE.Vector2(a, b);
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape([q(-.2, -.24), q(.2, -.24), q(.2, .24), q(-.2, .24)]), { steps: 16, extrudePath: f });
  setze(geo, rot, 0, 0, 0, g, 0, 0, 0); setze(geo, dunkel, 0, .34, 0, g, 0, 0, 0).scale.x = 1.05;
  g.position.set(x, hoehe(x, z) - .2, z); g.scale.setScalar(1.7); g.rotation.y = -.12; scene.add(g);
}
const laternen = [], fackeln = [];
for (const [x, z] of [[-9, -9.5], [16.5, -7.5], [-19, 9], [19.5, 9], [2, 13.4]]) {
  const g = new THREE.Group(); zyl(.34, .4, .18, stein, 0, .09, 0, g, 0, 6); zyl(.13, .17, .75, stein, 0, .55, 0, g, 0, 6); zyl(.34, .2, .16, stein, 0, 1, 0, g, 0, 6);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) kiste(.07, .34, .07, stein, a * .17, 1.24, b * .17, g);
  const l = new THREE.Mesh(new THREE.BoxGeometry(.24, .28, .24), warm); l.position.y = 1.24; g.add(l); zyl(.08, .4, .24, stein, 0, 1.53, 0, g, 0, 6); zyl(.02, .1, .2, stein, 0, 1.76, 0, g, 0, 6);
  g.position.set(x, hoehe(x, z), z); g.rotation.y = rnd(0, 6); scene.add(g); hindernisse.push({ x, z, r: .42 }); laternen.push(V3(x, hoehe(x, z) + 1.24, z));
}
for (const [x, z] of [[-14.5, -4.2], [-10.2, -11.2], [12, 11.5]]) {
  const g = new THREE.Group(); zyl(.05, .07, 1.9, holz, 0, .95, 0, g, .06, 6); zyl(.12, .07, .26, dunkel, -.06, 1.95, 0, g, 0, 7);
  g.position.set(x, hoehe(x, z), z); scene.add(g); hindernisse.push({ x, z, r: .22 }); fackeln.push(V3(x - .06, hoehe(x, z) + 2.1, z));
}
export const LAGER = V3(-15.5, 0, -7.4);
{ // Lagerfeuer und Baumaterial fuer das Schiff
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; setze(new THREE.DodecahedronGeometry(.2, 0), stein, Math.cos(a) * .55, .08, Math.sin(a) * .55, g, a, a * 2, 0); }
  for (let i = 0; i < 4; i++) zyl(.05, .07, .8, dunkel, 0, .18, 0, g, 1.1, 6).rotation.y = i * .8;
  g.position.copy(LAGER); scene.add(g); hindernisse.push({ x: LAGER.x, z: LAGER.z, r: .75 }); feuerLicht.position.set(LAGER.x, 1.1, LAGER.z);
  const k = new THREE.Group(); kiste(.7, .55, .7, holz, 0, .27, 0, k, .2); kiste(.55, .45, .55, holz, .1, .76, .05, k, -.3); zyl(.3, .3, .75, holz, .85, .37, .15, k, 0, 12);
  for (const y of [.2, .56]) zyl(.31, .31, .05, dunkel, .85, y, .15, k, 0, 12);
  for (let i = 0; i < 5; i++) kiste(2.6, .06, .28, holz, -1.9 + rnd(-.1, .1), .05 + i * .06, .6 + rnd(-.1, .1), k, rnd(-.12, .12));
  k.position.set(LAGER.x - 3.4, 0, LAGER.z + 1.6); scene.add(k); hindernisse.push({ x: LAGER.x - 3.1, z: LAGER.z + 1.7, r: 1.2 });
}
{ // Fahnen (Nobori) mit dem Wappen von Horai: Welle unter dem Mond
  const fg = new THREE.PlaneGeometry(.75, 2.6, 5, 12); fg.translate(.4, 0, 0);
  const c = document.createElement('canvas'); c.width = 96; c.height = 330; const g = c.getContext('2d');
  g.fillStyle = '#e9dfc9'; g.fillRect(0, 0, 96, 330); g.fillStyle = '#b8321f'; g.fillRect(0, 0, 96, 46); g.beginPath(); g.arc(48, 105, 27, 0, 7); g.fill(); g.strokeStyle = '#1d1a18'; g.lineWidth = 7;
  for (let i = 0; i < 3; i++) { g.beginPath(); for (let x = 0; x <= 96; x += 4) g.lineTo(x, 185 + i * 34 + Math.sin(x * .14 + i) * 9); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uZeit = U.uZeit; s.vertexShader = 'uniform float uZeit;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; { float k=position.x, o=modelMatrix[3][0]; transformed.z+=sin(uZeit*5.+k*4.+position.y*1.3+o)*.22*k; transformed.y+=sin(uZeit*4.+k*3.+o)*.05*k; }'); };
  for (const [x, z, r] of [[-20.5, -3.5, .2], [-6.6, -11.4, -.1], [14.5, -10, .1], [20.5, 3, -.3]]) {
    const p = new THREE.Group(); zyl(.035, .05, 4.1, holz, 0, 2.05, 0, p, 0, 6); kiste(.8, .04, .04, holz, .4, 3.95, 0, p); setze(fg, m, .02, 2.6, 0, p, 0, 0, 0);
    p.position.set(x, hoehe(x, z), z); p.rotation.y = r; scene.add(p); hindernisse.push({ x, z, r: .15 });
  }
}

// ---------- Susuki-Gras ----------
{
  const GN = Z.handy ? 260 : 620, g = new THREE.InstancedBufferGeometry(), v = [], uv = [], ix = [];
  for (let b = 0; b < 2; b++) { const a = b * Math.PI / 2, c = Math.cos(a) * .5, s = Math.sin(a) * .5; for (let j = 0; j < 3; j++) { const y = j / 2; v.push(-c, y, -s, c, y, s); uv.push(0, y, 1, y); if (j) { const k = b * 6 + j * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const p = new Float32Array(GN * 4);
  for (let i = 0; i < GN; i++) {
    let x, z; do {
      const r = Math.random();
      if (r < .42) { x = (Math.random() < .5 ? -1 : 1) * rnd(ARENA.x + .8, ARENA.x + 13); z = rnd(ARENA.zMin + 1, ARENA.zMax + 8); }
      else if (r < .86) { x = rnd(-ARENA.x - 4, ARENA.x + 4); z = rnd(ARENA.zMax + .4, ARENA.zMax + 9); }
      else { const a = i % 7 * 2.4; x = Math.cos(a) * 17 + rnd(-1.6, 1.6); z = 5 + Math.sin(a) * 10 + rnd(-1.2, 1.2); }
    } while (Math.hypot(x, z - 3) < 8);
    p.set([x, hoehe(x, z) - .05, z, rnd(.7, 1.45)], i * 4);
  }
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4)); g.instanceCount = GN; const t = T.load('assets/gras.webp'); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, t: { value: t }, fogColor: { value: scene.fog.color } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iP; varying vec2 vU; varying float vH,vF; uniform float uZeit; uniform vec3 uKai,uKino;
    void main(){ vU=uv; float a=fract(iP.x*7.31+iP.z*3.7)*6.28,s=iP.w; vec3 p=position; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz*s*1.2; p.y*=s*1.3; float b=uv.y*uv.y;
      float w=sin(uZeit*1.7+iP.x*.35+iP.z*.2)*.5+sin(uZeit*3.3+iP.x*1.1)*.22; p.x+=(w*.32+.14)*b*s; p.z+=w*.12*b;
      p*=smoothstep(2.2,3.6,length((iP.xz-uKino.xz)*vec2(1.,.62))); vec2 d=iP.xz-uKai.xz; p.xz+=normalize(d+1e-3)*smoothstep(1.5,.2,length(d))*b*.9; vH=uv.y; vec4 q=viewMatrix*vec4(iP.xyz+p,1.); vF=smoothstep(26.,100.,-q.z); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec2 vU; varying float vH,vF; uniform sampler2D t; uniform vec3 uLicht,uHimmel,fogColor;
    void main(){ vec4 c=texture2D(t,vU); if(c.a<.42) discard; vec3 k=c.rgb*(uHimmel*.5+uLicht*(.12+.32*vH*vH))*(.35+.65*vH); gl_FragColor=vec4(mix(k,fogColor,vF),1.); }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o);
}

// ---------- Blueten im Wind und Regen (rechnet die Grafikkarte) ----------
function schwarm(n, vsMitte, fs) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = Math.random(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uM: { value: V3() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 iS; varying vec2 v; varying float vA; uniform float uZeit,uRegen; uniform vec3 uM;\n' + vsMitte, fragmentShader: fs }));
  m.frustumCulled = false; m.renderOrder = 8; scene.add(m); return m;
}
const blueten = schwarm(Z.handy ? 70 : 150, `void main(){ v=position.xy; vec3 b=vec3(34.,9.,30.),o=iS.xyz*b; o.x+=uZeit*(1.6+iS.w*1.4); o.z+=sin(uZeit*.7+iS.w*20.)*1.4+uZeit*.3; o=mod(o-uM+b*.5,b)-b*.5+uM; o.y=mod(iS.y*9.-uZeit*(.35+iS.w*.3),9.);
  float a=uZeit*(2.+iS.w*3.)+iS.x*20.,c=cos(a*.7),s=sin(a*.7); vec3 p=vec3(position.x*.085*cos(a),position.y*.13,position.x*.085*sin(a)); p.yz=mat2(c,-s,s,c)*p.yz; vA=(1.-uRegen)*smoothstep(0.,.6,o.y)*smoothstep(3.5,6.5,length(cameraPosition-o)); gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.); }`,
  'varying vec2 v; varying float vA; uniform vec3 uLicht,uHimmel; void main(){ vec2 p=v*2.; if(p.x*p.x*1.3+p.y*p.y>1.||(abs(p.x)<.16&&p.y<-.7)) discard; gl_FragColor=vec4(vec3(.95,.62,.68)*(uLicht*.25+uHimmel*.42),vA*.95); }');
const regen = schwarm(Z.handy ? 420 : 1000, `void main(){ v=position.xy; vec3 b=vec3(30.,13.,26.),o=iS.xyz*b; o.x+=uZeit*4.; o=mod(o-uM+b*.5,b)-b*.5+uM; o.y=mod(iS.y*13.-uZeit*(19.+iS.w*6.),13.); vec3 d=normalize(vec3(.2,-1.,0.)),s=normalize(cross(d,cameraPosition-o)); vA=uRegen*smoothstep(4.,7.,length(cameraPosition-o));
  gl_Position=projectionMatrix*viewMatrix*vec4(o+d*position.y*(.7+iS.w*.5)+s*position.x*.022,1.); }`,
  'varying vec2 v; varying float vA; uniform vec3 uHimmel; void main(){ gl_FragColor=vec4(uHimmel*.55+.12,vA*.34*(1.-abs(v.y*2.))); }');

// ---------- Felsen und Schiff aus Dateien ----------
let schiff = null; const schnitt = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99); export function schiffBau(stufe) { schnitt.constant = [1.5, 2.3, 3.1, 4.2, 7, 9.5, 99][stufe]; }
function felsMat(m) {
  const n = new THREE.MeshStandardMaterial({ map: m.map, normalMap: m.normalMap, roughness: .85 }); n.color.setRGB(1.35, 1.35, 1.4);
  n.onBeforeCompile = s => { Object.assign(s.uniforms, { uRand: U.uRand, uRegen: U.uRegen }); s.fragmentShader = 'uniform vec3 uRand; uniform float uRegen;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(vec3(dot(outgoingLight,vec3(.3,.5,.2))),outgoingLight,.45)*vec3(.98,1.,1.1)*1.25; outgoingLight*=1.-uRegen*.25; outgoingLight+=uRand*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*.35;\n#include <opaque_fragment>'); };
  return n;
}
export function bestuecke(felsen, sch) {
  const teile = {}; felsen.updateWorldMatrix(true, true); felsen.traverse(o => { if (o.isMesh) teile[o.name] = o; });
  const arten = Object.keys(teile).filter(n => !/muschel/.test(n)), orte = arten.map(() => []); let nr = 0;
  const setz = (x, z, s, h = 1) => orte[nr++ % arten.length].push([x, z, s, h]);
  for (const [x, z, s] of [[-20, 3, 3.4], [21.5, -4, 3.8], [9, 13.6, 2.2], [-9, 12.8, 2.6], [15, 5.5, 1.9], [-5.8, -11.8, 1.7], [20, 14, 3.6], [-22, 14, 3.4], [5.4, -11.6, 1.5]]) { setz(x, z, s, .9); hindernisse.push({ x, z, r: s * .43 }); setz(x + s * .55, z + rnd(-.6, .6), s * .35, .8); }
  for (let i = 0; i < 26; i++) setz((i % 2 ? 1 : -1) * rnd(ARENA.x + 1.5, ARENA.x + 14), rnd(ARENA.zMin - 10, ARENA.zMax + 4), rnd(2, 6), rnd(.8, 1.5));
  for (let i = 0; i < 9; i++) setz(rnd(-34, 34), ARENA.zMin - rnd(7, 24), rnd(1.5, 4.2), rnd(1, 1.6));
  for (let i = 0; i < 26; i++) setz(rnd(-ARENA.x, ARENA.x), rnd(ARENA.zMin, ARENA.zMax), rnd(.12, .38), .8);
  const d = new THREE.Object3D(), viele = (o, m, l) => { const n = new THREE.InstancedMesh(o.geometry, m, l.length); l.forEach((f, j) => { f(d); d.updateMatrix(); n.setMatrixAt(j, d.matrix.clone().multiply(o.matrixWorld)); }); n.receiveShadow = true; n.frustumCulled = false; scene.add(n); return n; };
  arten.forEach((n, i) => { viele(teile[n], felsMat(teile[n].material), orte[i].map(([x, z, s, h]) => o => { o.position.set(x, hoehe(x, z) - s * .07, z); o.rotation.set(rnd(-.12, .12), rnd(0, 6.28), rnd(-.12, .12)); o.scale.set(s, s * h, s); })).castShadow = true; });
  const mu = Object.values(teile).find(o => /muschel/.test(o.name));
  if (mu) viele(mu, new THREE.MeshLambertMaterial({ map: mu.material.map }), Array.from({ length: 16 }, () => o => { o.position.set(rnd(-ARENA.x, ARENA.x), .02, ARENA.zMin + rnd(-.5, 6)); o.rotation.set(0, rnd(0, 6), rnd(-.3, .3)); o.scale.setScalar(rnd(.22, .4)); }));
  schiff = sch; sch.traverse(o => { if (o.isMesh) { o.material.clippingPlanes = [schnitt]; o.material.clipShadows = true; } }); scene.add(sch); sch.position.set(-20.5, -.55, ARENA.zMin - 6.5); hindernisse.push({ x: -20, z: ARENA.zMin + .5, r: 2.4 });
}

// ---------- je Bild ----------
let gewitter = 4, feuerT = 0, tropf = 0;
export function weltUpdate(dt, mitte) {
  stimmungUpdate(dt); U.uZeit.value = Z.zeit;
  blueten.material.uniforms.uM.value.set(mitte.x, 0, mitte.z); regen.material.uniforms.uM.value.set(mitte.x, 0, mitte.z + 2); regen.visible = ist.regen > .02; blueten.visible = ist.regen < .98;
  const r = 38 / licht.shadow.mapSize.x; licht.target.position.set(Math.round(mitte.x / r) * r, 0, Math.round(mitte.z / r) * r); licht.position.copy(licht.target.position).addScaledVector(U.uLichtR.value, 32);
  feuerLicht.intensity = 12 * (1 + wackel(Z.zeit * 6) * .22);
  feuerT -= dt; if (feuerT <= 0) {
    feuerT = .045; const L = LAGER, f = wahl(fackeln);
    fx(B.flamme, L.x + rnd(-.18, .18), .3, L.z + rnd(-.18, .18), { col: 0xff7a28, hell: 1.9, v: [rnd(-.2, .4), rnd(1.2, 2.2), 0], life: rnd(.4, .7), s0: rnd(.8, 1.2), s1: .25, rot: rnd(-.4, .4), spin: rnd(-1, 1), ein: .15 });
    fx(B.flamme2, f.x + rnd(-.04, .04), f.y, f.z, { col: 0xff8a30, hell: 2, v: [rnd(0, .3), rnd(.8, 1.4), 0], life: rnd(.35, .6), s0: rnd(.45, .7), s1: .12, rot: rnd(-.4, .4), ein: .15 });
    if (Math.random() < .25) { const q = Math.random() < .6 ? L : f; fx(B.glanz, q.x + rnd(-.2, .2), q === L ? .7 : f.y, q.z, { col: 0xff9a40, hell: 4, v: [rnd(.2, 1), rnd(1, 2.4), rnd(-.4, .4)], life: rnd(.8, 1.8), s0: .07, s1: .03 }); }
    if (Math.random() < .3) { const l = wahl(laternen); fx(B.glanz, l.x, l.y, l.z, { col: 0xff9a48, hell: 1.1, op: .6, life: 1.1, s0: 1.7, s1: 1.9, ein: .5 }); }
  }
  if (schiff) { schiff.position.y = -.55 + Math.sin(Z.zeit * .8) * .1; schiff.rotation.z = Math.sin(Z.zeit * .6) * .02 + .03; schiff.rotation.x = Math.sin(Z.zeit * .47) * .015; }
  if (ist.regen > .4) {
    gewitter -= dt; if (gewitter <= 0) {
      gewitter = rnd(3.5, 8); const x = mitte.x + rnd(-24, 24), z = ARENA.zMin - rnd(6, 26);
      blitz(V3(x + rnd(-4, 4), 24, z), V3(x, 0, z), { n: 16, j: 1.3, w: .3, life: .3, ast: 4, astL: 4, hell: 1 }); Z.blitz = .8; ton('donner', .5, rnd(.8, 1.1), (x - mitte.x) / 24);
    }
    tropf -= dt; if (tropf <= 0) { tropf = .03; const x = mitte.x + rnd(-11, 11), z = mitte.z + rnd(-9, 7); if (z > ARENA.zMin) fx(B.ring, x, .05, z, { boden: 1, col: 0xaac4e0, hell: .6, op: .5, s0: .05, s1: .45, life: .3 }); }
  }
  Z.blitz = Math.max(0, Z.blitz - dt * 3.2);
  if (Math.random() < dt * 2.5) fx(B.rauch, mitte.x - 14 + rnd(0, 18), .3, mitte.z + rnd(-9, 7), { col: ist.stb.getHex(), add: 0, op: .1, v: [rnd(2, 4), .1, rnd(-.3, .3)], life: rnd(2, 3.4), s0: 1.5, s1: 4, rot: rnd(0, 6), ein: .3 });
}
schattenVon(licht);
