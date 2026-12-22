// Hextide — 3D board renderer (Three.js). Game logic lives in index.html; this module only draws and picks.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SC = 1 / 60;          // board pixel units -> world units (hex radius = 1)
const TOP = 0.26;           // tile top surface height
const SAND_TOP = 0.06;
const WATER_Y = -0.12;
const ICON = { wood: '🌲', brick: '🧱', wool: '🐑', grain: '🌾', ore: '⛏️' };
const RCOL = { wood: '#3d7a35', brick: '#b45a32', wool: '#7fae48', grain: '#cf9e33', ore: '#6f7586' };
const PCOL = ['#e0533d', '#3f7fd9', '#38a85a', '#9a5fd6'];

function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ease = { outCubic: k => 1 - Math.pow(1 - k, 3), inOut: k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2,
  outBack: k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); } };

/* ---------------- renderer / scene ---------------- */
const host = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#f0b07c', 35, 140);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 500);
camera.position.set(0, 26, 24);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0.4);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 6.5; controls.maxDistance = 26;
controls.minPolarAngle = 0.15; controls.maxPolarAngle = 1.18;
controls.rotateSpeed = 0.6; controls.zoomSpeed = 0.8;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

scene.add(new THREE.HemisphereLight('#ffe6c4', '#3a6680', 1.15));
const sun = new THREE.DirectionalLight('#ffd6a8', 2.7);
sun.position.set(-6, 11, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
scene.add(sun);
const rim = new THREE.DirectionalLight('#ff9858', 1.3);
rim.position.set(4, 3.5, -10);
scene.add(rim);

/* ---------------- sky ---------------- */
const SUN_DIR = new THREE.Vector3(0.12, 0.07, -1).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(220, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: SUN_DIR } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec3 vD; uniform vec3 sunDir;
    void main(){
      float h = vD.y;
      vec3 hor = vec3(1.0,.80,.55), mid = vec3(.97,.56,.34), zen = vec3(.25,.37,.62);
      vec3 c = mix(hor, mid, smoothstep(0.0,.16,h));
      c = mix(c, zen, smoothstep(.12,.62,h));
      float s = max(dot(normalize(vD), sunDir), 0.);
      c += vec3(1.,.72,.38)*pow(s,10.)*.55 + vec3(1.,.86,.6)*pow(s,120.)*.6;
      c = mix(c, vec3(1.,.95,.78), smoothstep(.9972,.9985,s));
      gl_FragColor = vec4(c,1.);
    }`
}));
scene.add(sky);

/* ---------------- ocean ---------------- */
const oceanMat = new THREE.ShaderMaterial({
  fog: false,
  uniforms: { uTime: { value: 0 }, sunDir: { value: SUN_DIR }, uLand: { value: new THREE.Vector2(1, 1) } }, // uLand: island size relative to the medium map
  vertexShader: `uniform float uTime; varying vec3 vW;
    void main(){ vec4 w = modelMatrix*vec4(position,1.);
      w.y += .035*sin(dot(w.xz, vec2(.95,.3))*1.2 + uTime*1.1) + .02*sin(dot(w.xz, vec2(-.4,.9))*1.9 + uTime*1.5);
      vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uTime; uniform vec3 sunDir; uniform vec2 uLand; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    vec2 waveD(vec2 p, vec2 d, float f, float s, float a){ float ph = dot(p,d)*f + uTime*s; return d*a*f*cos(ph); }
    void main(){
      vec2 p = vW.xz;
      vec2 g = waveD(p, normalize(vec2(1.,.3)), 1.2, 1.1, .035) + waveD(p, normalize(vec2(-.4,.9)), 1.9, 1.5, .02)
             + waveD(p, normalize(vec2(.7,-.7)), 4.3, 2.4, .012) + waveD(p, normalize(vec2(-.9,-.2)), 7.1, 3.1, .006);
      g += (vec2(noise(p*3.+uTime*.4), noise(p*3.1-uTime*.35)) - .5)*.08;
      vec3 N = normalize(vec3(-g.x, 1., -g.y));
      vec3 V = normalize(cameraPosition - vW);
      float d = length(p / uLand);
      vec3 deep = vec3(.04,.20,.36), shallow = vec3(.15,.60,.66);
      vec3 col = mix(deep, shallow, 1. - smoothstep(4.8, 9., d));
      float fres = pow(1. - max(dot(N,V),0.), 4.);
      col = mix(col, vec3(1.,.70,.45), fres*.6);
      vec3 H = normalize(sunDir + V);
      col += vec3(1.,.82,.55)*pow(max(dot(N,H),0.), 160.)*2.4;
      vec3 Hk = normalize(normalize(vec3(-6.,11.,6.)) + V);
      col += vec3(1.,.9,.75)*pow(max(dot(N,Hk),0.), 300.)*.8;
      float foamN = noise(p*5. + vec2(uTime*.3, -uTime*.2));
      float ring = smoothstep(5.75, 5.0, d) * smoothstep(.45, .7, foamN + .25*sin(d*14. - uTime*2.));
      col = mix(col, vec3(.95,.97,.95), ring*.75);
      float fd = smoothstep(22., 120., length(vW - cameraPosition));
      col = mix(col, vec3(1.,.78,.56), fd);
      gl_FragColor = vec4(col, 1.);
    }`
});
const ocean = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 220, 220).rotateX(-Math.PI / 2), oceanMat);
ocean.position.y = WATER_Y;
scene.add(ocean);

// distant islands
{
  const m = new THREE.MeshStandardMaterial({ color: '#5f7d55', flatShading: true, roughness: 1 });
  const R = mulberry(7);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (R() - .5) * 2.6 + (i % 2 ? Math.PI : 0) * (i > 4 ? 1 : 0);
    const d = 34 + R() * 30;
    const g = new THREE.ConeGeometry(2 + R() * 4, 1.5 + R() * 3, 7, 1);
    const isl = new THREE.Mesh(g, m);
    isl.position.set(Math.cos(a) * d, WATER_Y + 0.3, Math.sin(a) * d);
    isl.scale.y = 0.6;
    scene.add(isl);
  }
}

/* ---------------- materials ---------------- */
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const MODELS = {};
const mats = {};
const M = (key, color, o = {}) => mats[key] || (mats[key] = new THREE.MeshStandardMaterial({ color, roughness: .85, flatShading: true, ...o }));
const PM = {
  pineD: M('pineD', '#21512a'), pineL: M('pineL', '#367034'), leaf: M('leaf', '#4f8a35'), trunk: M('trunk', '#5b3a1f'),
  rock: M('rock', '#717683'), rockD: M('rockD', '#555a66'), snow: M('snow', '#f2f4f8', { roughness: .6 }), gold: M('gold', '#e0b53c', { metalness: .6, roughness: .35, emissive: '#3a2a00' }),
  clay: M('clay', '#b9592f'), clayD: M('clayD', '#7a3518'), brickM: M('brickM', '#9c3b20'), sheep: M('sheep', '#f7f5ec', { roughness: 1 }), sheepB: M('sheepB', '#2b2723'),
  wheat: M('wheat', '#ecc65c'), wheatD: M('wheatD', '#c89a35'), hay: M('hay', '#e2b951'), dune: M('dune', '#e6cb8d'), cactus: M('cactus', '#4c8a3c'),
  grass: M('grass', '#5f9a38'), fence: M('fence', '#8a5b33'), flowerY: M('flowerY', '#ffd84a'), flowerW: M('flowerW', '#ffffff'),
  wall: M('wall', '#efe6d6'), roof: M('roof', '#a94a32'), wood: M('woodp', '#8a5a2e'), woodD: M('woodD', '#5e3b1c'), sail: M('sail', '#f5efe0', { side: THREE.DoubleSide }),
  sand: new THREE.MeshStandardMaterial({ color: '#e5cc93', roughness: .95 }),
};

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); draw(x, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const TERRAIN = {
  wood: { base: '#3f7434', side: '#4a3a22' }, brick: { base: '#c46a3c', side: '#6e3a20' }, wool: { base: '#8cc153', side: '#4f6b2c' },
  grain: { base: '#d9ac48', side: '#6e5420' }, ore: { base: '#8a8e98', side: '#4b4e56' }, desert: { base: '#e3cb8e', side: '#8a7346' }
};
const terrainTex = {};
function getTerrainTex(type) {
  if (terrainTex[type]) return terrainTex[type];
  const R = mulberry(type.length * 1337);
  const t = canvasTex(512, (x, s) => {
    x.fillStyle = TERRAIN[type].base; x.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const l = R() < .5; x.fillStyle = l ? `rgba(255,255,230,${R() * .10})` : `rgba(30,20,0,${R() * .13})`;
      const r = 2 + R() * 9; x.beginPath(); x.arc(R() * s, R() * s, r, 0, 7); x.fill();
    }
    x.lineCap = 'round';
    if (type === 'grain') { for (let y = 0; y < s; y += 22) { x.strokeStyle = 'rgba(140,90,20,.35)'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, y); x.lineTo(s, y + 4); x.stroke(); } }
    if (type === 'wool' || type === 'wood') for (let i = 0; i < 900; i++) { const px = R() * s, py = R() * s; x.strokeStyle = type === 'wool' ? `rgba(60,110,30,${.3 + R() * .3})` : `rgba(20,50,20,${.3 + R() * .3})`; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 6, py - 6 - R() * 8); x.stroke(); }
    if (type === 'desert') for (let i = 0; i < 14; i++) { const y = R() * s; x.strokeStyle = 'rgba(170,130,70,.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(s * .3, y - 30, s * .6, y + 30, s, y); x.stroke(); }
    if (type === 'ore' || type === 'brick') for (let i = 0; i < 40; i++) { let px = R() * s, py = R() * s; x.strokeStyle = 'rgba(30,20,20,.25)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - .5) * 40; py += (R() - .5) * 40; x.lineTo(px, py); } x.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.5, .5); t.offset.set(.5, .5);
  return (terrainTex[type] = t);
}

/* ---------------- geometry helpers ---------------- */
function hexShape(r) {
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 30); const p = [r * Math.cos(a), r * Math.sin(a)]; k ? s.lineTo(...p) : s.moveTo(...p); }
  s.closePath(); return s;
}
const tileGeo = new THREE.ExtrudeGeometry(hexShape(0.9), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 1 })
  .rotateX(-Math.PI / 2).translate(0, TOP - 0.21, 0);
const hexFlat = r => new THREE.ShapeGeometry(hexShape(r)).rotateX(-Math.PI / 2);
const hexRing = (ro, ri) => { const s = hexShape(ro); s.holes.push(hexShape(ri)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };

const G_ = {
  cone7: new THREE.ConeGeometry(1, 1, 7), cone5: new THREE.ConeGeometry(1, 1, 5), cone4: new THREE.ConeGeometry(1, 1, 4), cone8: new THREE.ConeGeometry(1, 1, 8),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8), cyl12: new THREE.CylinderGeometry(1, 1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1), ico0: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1),
  dode: new THREE.DodecahedronGeometry(1, 0), sph: new THREE.SphereGeometry(1, 12, 8), oct: new THREE.OctahedronGeometry(1, 0),
};
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
function mtx(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
class Kit {
  constructor() { this.parts = new Map(); }
  add(mat, geo, m, parent) {
    const mm = parent ? parent.clone().multiply(m) : m;
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(mm);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  build(group) {
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
      list.forEach(g => g.dispose());
    }
  }
}

/* ---------------- props per terrain ---------------- */
function scatter(R, n, rMin, rMax, minD, taken = []) {
  const pts = [];
  for (let tries = 0; tries < 600 && pts.length < n; tries++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R() * (rMax * rMax - rMin * rMin) + rMin * rMin);
    const p = [Math.cos(a) * d, Math.sin(a) * d];
    if ([...pts, ...taken].every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > minD)) pts.push(p);
  }
  return pts;
}
const windmills = [], boats = [];
function propsFor(t, kit, group, R, cx, cz, firstGrain) {
  const y = TOP;
  const P = (x, z, ry = 0, s = 1) => mtx(cx + x, y, cz + z, s, s, s, 0, ry, 0);
  switch (t.type) {
    case 'wood':
      scatter(R, 15, .36, .78, .15).forEach(([x, z]) => {
        const s = .8 + R() * .55, par = P(x, z, R() * 6, s);
        kit.add(PM.trunk, G_.cyl6, mtx(0, .05, 0, .028, .1, .028), par);
        if (R() < .8) {
          const m = R() < .5 ? PM.pineD : PM.pineL;
          kit.add(m, G_.cone7, mtx(0, .2, 0, .15, .26, .15), par);
          kit.add(m, G_.cone7, mtx(0, .33, 0, .11, .2, .11), par);
        } else kit.add(PM.leaf, G_.ico0, mtx(0, .2, 0, .13, .12, .13), par);
      });
      scatter(R, 4, .3, .75, .1).forEach(([x, z]) => kit.add(PM.rockD, G_.dode, mtx(cx + x, y + .01, cz + z, .04, .03, .04, 0, R() * 6, 0)));
      break;
    case 'brick': {
      const mounds = scatter(R, 3, .42, .66, .38);
      mounds.forEach(([x, z]) => kit.add(PM.clay, G_.sph, mtx(cx + x, y - .01, cz + z, .3, .13 + R() * .05, .26, 0, R() * 6, 0)));
      scatter(R, 3, .38, .75, .2, mounds.map(p => p)).forEach(([x, z]) => {
        const par = P(x, z, R() * 6);
        for (let l = 0; l < 3; l++) for (let c = 0; c < 3 - l; c++) kit.add(PM.brickM, G_.box, mtx((c - (2 - l) / 2) * .095, .024 + l * .048, 0, .088, .044, .05), par);
      });
      const [px, pz] = scatter(R, 1, .4, .65, .1)[0] || [.5, 0];
      kit.add(PM.clayD, G_.cyl12, mtx(cx + px, y - .005, cz + pz, .13, .02, .1));
      scatter(R, 5, .3, .78, .1).forEach(([x, z]) => kit.add(PM.rock, G_.dode, mtx(cx + x, y + .01, cz + z, .035, .025, .035)));
      break;
    }
    case 'wool': {
      const sheep = scatter(R, 5, .4, .72, .17);
      sheep.forEach(([x, z]) => {
        const par = P(x, z, R() * 6, .9 + R() * .3);
        kit.add(PM.sheep, G_.ico1, mtx(0, .085, 0, .085, .065, .065), par);
        kit.add(PM.sheepB, G_.box, mtx(.085, .1, 0, .05, .05, .045), par);
        for (const [lx, lz] of [[.04, .03], [.04, -.03], [-.04, .03], [-.04, -.03]]) kit.add(PM.sheepB, G_.cyl6, mtx(lx, .025, lz, .01, .05, .01), par);
      });
      scatter(R, 22, .3, .8, .06, sheep).forEach(([x, z]) => kit.add(PM.grass, G_.cone5, mtx(cx + x, y + .03, cz + z, .03, .07, .03)));
      scatter(R, 12, .3, .8, .05, sheep).forEach(([x, z]) => kit.add(R() < .5 ? PM.flowerY : PM.flowerW, G_.ico0, mtx(cx + x, y + .02, cz + z, .016, .016, .016)));
      // fence arc
      const a0 = R() * 6;
      for (let i = 0; i < 6; i++) {
        const a = a0 + i * .23, r = .74;
        kit.add(PM.fence, G_.box, mtx(cx + Math.cos(a) * r, y + .05, cz + Math.sin(a) * r, .022, .1, .022));
        if (i < 5) {
          const a2 = a + .115, len = .23 * r;
          for (const h of [.045, .085]) kit.add(PM.fence, G_.box, mtx(cx + Math.cos(a2) * r, y + h, cz + Math.sin(a2) * r, .012, .014, len, 0, -a2, 0));
        }
      }
      break;
    }
    case 'grain': {
      let mill = null;
      if (firstGrain) {
        mill = [.42, -.4];
        const par = P(mill[0], mill[1]);
        kit.add(PM.wall, G_.cyl8, mtx(0, .19, 0, .075, .38, .075).multiply(new THREE.Matrix4().makeScale(1, 1, 1)), par);
        kit.add(PM.wall, G_.cyl8, mtx(0, .03, 0, .1, .06, .1), par);
        kit.add(PM.roof, G_.cone8, mtx(0, .44, 0, .1, .14, .1), par);
        kit.add(PM.woodD, G_.box, mtx(0, .08, .075, .04, .07, .01), par);
        const blades = new THREE.Group();
        for (let k = 0; k < 4; k++) {
          const b = new THREE.Mesh(G_.box, PM.wood); b.scale.set(.025, .3, .006); b.position.y = .15; const arm = new THREE.Group(); arm.add(b);
          const sail = new THREE.Mesh(G_.box, PM.sail); sail.scale.set(.06, .22, .003); sail.position.set(.035, .17, 0); arm.add(sail);
          arm.rotation.z = k * Math.PI / 2; blades.add(arm);
        }
        blades.position.set(cx + mill[0], y + .37, cz + mill[1] + .09);
        blades.traverse(o => { if (o.isMesh) o.castShadow = true; });
        group.add(blades); windmills.push(blades);
      } else {
        const [hx, hz] = scatter(R, 1, .45, .62, .1)[0];
        mill = [hx, hz];
        kit.add(PM.hay, G_.cyl12, mtx(cx + hx, y + .05, cz + hz, .09, .1, .09));
        kit.add(PM.hay, G_.cone8, mtx(cx + hx, y + .15, cz + hz, .095, .1, .095));
      }
      for (let rz = -.76; rz <= .76; rz += .085) for (let rx = -.76; rx <= .76; rx += .07) {
        const x = rx + (R() - .5) * .02, z = rz + (R() - .5) * .02, d = Math.hypot(x, z);
        if (d < .37 || Math.abs(z) > .74 || Math.abs(x) * .866 + Math.abs(z) * .5 > .7 || Math.abs(x) > .74) continue;
        if (Math.hypot(x - mill[0], z - mill[1]) < .17) continue;
        const h = .1 + R() * .05;
        kit.add(R() < .8 ? PM.wheat : PM.wheatD, G_.cone4, mtx(cx + x, y + h / 2, cz + z, .022, h, .022, 0, R() * 3, 0));
      }
      break;
    }
    case 'ore': {
      const peaks = scatter(R, 3, .4, .58, .36);
      peaks.forEach(([x, z], i) => {
        const r = .3 + R() * .12, h = .48 + R() * .3;
        const g = G_.cone7.clone(); const pos = g.attributes.position;
        for (let k = 0; k < pos.count; k++) { if (pos.getY(k) < .49) { pos.setX(k, pos.getX(k) * (.85 + R() * .3)); pos.setZ(k, pos.getZ(k) * (.85 + R() * .3)); } }
        const par = P(x, z, R() * 6);
        kit.add(i ? PM.rockD : PM.rock, g, mtx(0, h / 2 - .02, 0, r, h, r), par);
        kit.add(PM.snow, G_.cone7, mtx(0, h - h * .17 - .02, 0, r * .36, h * .34, r * .36), par);
      });
      scatter(R, 7, .3, .78, .1, peaks).forEach(([x, z]) => kit.add(PM.rock, G_.dode, mtx(cx + x, y + .015, cz + z, .045, .035, .045, 0, R() * 6, 0)));
      scatter(R, 5, .3, .78, .08, peaks).forEach(([x, z]) => kit.add(PM.gold, G_.oct, mtx(cx + x, y + .02, cz + z, .025, .03, .025, 0, R() * 6, 0)));
      break;
    }
    case 'desert':
      scatter(R, 4, .4, .7, .3).forEach(([x, z]) => kit.add(PM.dune, G_.sph, mtx(cx + x, y - .02, cz + z, .3, .09, .2, 0, R() * 3, 0)));
      scatter(R, 3, .42, .74, .25).forEach(([x, z]) => {
        const par = P(x, z, R() * 6, .9 + R() * .4);
        kit.add(PM.cactus, G_.cyl8, mtx(0, .11, 0, .03, .22, .03), par);
        kit.add(PM.cactus, G_.cyl8, mtx(.05, .12, 0, .018, .08, .018), par);
        kit.add(PM.cactus, G_.cyl8, mtx(.03, .085, 0, .04, .016, .016, 0, 0, Math.PI / 2), par);
        kit.add(PM.cactus, G_.cyl8, mtx(-.045, .1, 0, .016, .06, .016), par);
      });
      scatter(R, 5, .3, .78, .1).forEach(([x, z]) => kit.add(PM.rock, G_.dode, mtx(cx + x, y + .01, cz + z, .04, .03, .04)));
      break;
  }
}

/* ---------------- tokens / sprites ---------------- */
const tokenTex = {};
function getTokenTex(n) {
  if (tokenTex[n]) return tokenTex[n];
  const red = n === 6 || n === 8, pips = 6 - Math.abs(7 - n);
  return (tokenTex[n] = canvasTex(256, (x, s) => {
    x.fillStyle = '#f4e8cb'; x.fillRect(0, 0, s, s);
    x.strokeStyle = '#b99a66'; x.lineWidth = 10; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 14, 0, 7); x.stroke();
    x.fillStyle = red ? '#c0392b' : '#2b2014'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `bold ${red ? 118 : 104}px Georgia, serif`; x.fillText(n, s / 2, s / 2 - 12);
    for (let i = 0; i < pips; i++) { x.beginPath(); x.arc(s / 2 + (i - (pips - 1) / 2) * 20, s / 2 + 66, 7, 0, 7); x.fill(); }
  }));
}
function badgeTex(type) {
  const any = type === 'any';
  return canvasTex(256, (x, s) => {
    x.clearRect(0, 0, s, s);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.arc(s / 2, s / 2 + 8, 100, 0, 7); x.fill();
    x.fillStyle = any ? '#fdf6e3' : RCOL[type]; x.beginPath(); x.arc(s / 2, s / 2, 100, 0, 7); x.fill();
    x.strokeStyle = '#6e4420'; x.lineWidth = 12; x.stroke();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '80px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; x.fillStyle = '#5a3a1a';
    x.fillText(any ? '⚓' : ICON[type], s / 2, s / 2 - 26);
    x.font = 'bold 56px "Segoe UI", sans-serif'; x.fillStyle = any ? '#5a3a1a' : '#fff';
    x.fillText(any ? '3:1' : '2:1', s / 2, s / 2 + 52);
  });
}
const floatTex = {};
function getFloatTex(type, n) {
  const k = type + n; if (floatTex[k]) return floatTex[k];
  return (floatTex[k] = canvasTex(128, (x, s) => {
    x.fillStyle = 'rgba(20,20,20,.55)'; x.beginPath(); x.roundRect(6, 30, 116, 68, 34); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '44px "Segoe UI Emoji", sans-serif'; x.fillText(ICON[type], 48, 66);
    x.font = 'bold 34px "Segoe UI", sans-serif'; x.fillStyle = '#fff'; x.fillText('+' + n, 94, 66);
  }));
}

/* ---------------- pieces ---------------- */
const roofGeo = (() => { const s = new THREE.Shape(); s.moveTo(-.105, 0); s.lineTo(.105, 0); s.lineTo(0, .1); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .17, bevelEnabled: false }).translate(0, 0, -.085); })();
const pmat = {};
function playerMats(p) {
  if (pmat[p]) return pmat[p];
  const c = new THREE.Color(PCOL[p]);
  return (pmat[p] = {
    body: new THREE.MeshStandardMaterial({ color: c, roughness: .5, metalness: .05 }),
    roof: new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(.55), roughness: .6 }),
    road: new THREE.MeshStandardMaterial({ color: c, roughness: .55 }),
  });
}
const darkM = new THREE.MeshStandardMaterial({ color: '#2a1f18', roughness: .8 });
function mk(geo, mat, x, y, z, sx, sy, sz) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; return m; }
function makeSettlement(p) {
  const g = new THREE.Group(), m = playerMats(p);
  g.add(mk(G_.box, m.body, 0, .065, 0, .17, .13, .15));
  const r = new THREE.Mesh(roofGeo, m.roof); r.position.y = .13; r.scale.set(1.05, 1, 1.05); r.castShadow = true; g.add(r);
  g.add(mk(G_.box, darkM, 0, .04, .076, .04, .07, .01));
  g.add(mk(G_.box, m.roof, .05, .23, -.03, .03, .07, .03));
  g.scale.setScalar(1.15);
  return g;
}
function makeCity(p) {
  const g = new THREE.Group(), m = playerMats(p);
  g.add(mk(G_.box, m.body, .06, .065, 0, .2, .13, .17));
  const r = new THREE.Mesh(roofGeo, m.roof); r.position.set(.06, .13, 0); r.rotation.y = Math.PI / 2; r.scale.set(1, 1, 1.15); r.castShadow = true; g.add(r);
  g.add(mk(G_.box, m.body, -.08, .15, 0, .13, .3, .13));
  const pr = new THREE.Mesh(G_.cone4, m.roof); pr.position.set(-.08, .36, 0); pr.scale.set(.11, .13, .11); pr.rotation.y = Math.PI / 4; pr.castShadow = true; g.add(pr);
  g.add(mk(G_.box, darkM, -.08, .2, .066, .035, .05, .01));
  g.add(mk(G_.box, darkM, .1, .04, .086, .04, .07, .01));
  g.scale.setScalar(1.15);
  return g;
}
const robberMat = new THREE.MeshStandardMaterial({ color: '#2b2536', roughness: .35, metalness: .15 });
function makeRobber() {
  const pts = [[0, 0], [.17, 0], [.18, .03], [.14, .06], [.11, .2], [.1, .3], [.13, .36], [.12, .42], [.07, .46], [0, .47]].map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), robberMat); body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), robberMat); head.position.y = .53; head.castShadow = true; g.add(head);
  const eyes = new THREE.MeshBasicMaterial({ color: '#ffcf4a' });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), eyes); e.position.set(s * .032, .54, .078); g.add(e); }
  g.scale.setScalar(1.1);
  return g;
}

/* ---------------- tweens ---------------- */
const tweens = [];
function tween(dur, fn, done) { tweens.push({ t0: performance.now(), dur, fn, done }); }
function stepTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], k = Math.min(1, (now - tw.t0) / tw.dur);
    tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
  }
}

/* ---------------- board state ---------------- */
let B = null, boardGroup = null, dynGroup = null, markerGroup = null;
let land = 1; // island size relative to the medium map
let tileMeshes = [], tokens = [], robber = null, robberTile = -1;
const roadMeshes = new Map(), buildingMeshes = new Map();
let hitList = [], hovered = null, pendingKey = '';
const wpos = v => new THREE.Vector3(v.x * SC, 0, v.y * SC);

function disposeGroup(g) { if (!g) return; scene.remove(g); g.traverse(o => { if (o.geometry && !Object.values(G_).includes(o.geometry) && o.geometry !== tileGeo && o.geometry !== roofGeo) o.geometry.dispose(); }); }

function build(board, game) {
  B = board;
  disposeGroup(boardGroup); disposeGroup(dynGroup); disposeGroup(markerGroup);
  boardGroup = new THREE.Group(); dynGroup = new THREE.Group(); markerGroup = new THREE.Group();
  scene.add(boardGroup, dynGroup, markerGroup);
  windmills.length = 0; boats.length = 0; tileMeshes = []; tokens = [];
  roadMeshes.clear(); buildingMeshes.clear(); hitList = []; hovered = null; pendingKey = '';

  // sand base (union of enlarged hex prisms)
  const sandParts = [];
  B.tiles.forEach(t => sandParts.push(new THREE.CylinderGeometry(1.22, 1.42, .7, 6).translate(t.x * SC, SAND_TOP - .35, t.y * SC)));
  const sand = new THREE.Mesh(mergeGeometries(sandParts), PM.sand); sand.receiveShadow = true; boardGroup.add(sand);
  sandParts.forEach(g => g.dispose());

  // fit the water, shadows and camera to the island
  const hx = Math.max(...B.tiles.map(t => Math.abs(t.x))) * SC, hz = Math.max(...B.tiles.map(t => Math.abs(t.y))) * SC;
  oceanMat.uniforms.uLand.value.set((hx + 1.4) / (2 * Math.sqrt(3) + 1.4), (hz + 1.4) / 4.4);
  const prev = land; land = Math.max((hx + 1.4) / (2 * Math.sqrt(3) + 1.4), (hz + 1.4) / 4.4);
  const sh = 7 * Math.max(1, land); Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, far: 30 * Math.max(1, land) }); sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(-6, 11, 6).multiplyScalar(Math.max(1, land));
  controls.maxDistance = 26 * Math.max(1, land);
  if (introDone && land !== prev) resetView();

  const kit = new Kit();
  let firstGrain = true;
  B.tiles.forEach(t => {
    const cx = t.x * SC, cz = t.y * SC;
    const top = new THREE.MeshStandardMaterial({ map: getTerrainTex(t.type), roughness: .92 });
    const side = mats['side_' + t.type] || (mats['side_' + t.type] = new THREE.MeshStandardMaterial({ color: TERRAIN[t.type].side, roughness: .95 }));
    const R = mulberry(t.id * 977 + game.seed);
    let mesh;
    if (MODELS[t.type]) {
      // Blender-authored tile (public/models/tile_<type>.glb); invisible slab kept for picking
      const m = MODELS[t.type].clone(true);
      m.position.set(cx, 0, cz); m.rotation.y = Math.floor(R() * 6) * Math.PI / 3;
      m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } if (o.name.endsWith('_sails')) windmills.push(o); });
      boardGroup.add(m);
      mesh = new THREE.Mesh(tileGeo, hitMat);
    } else {
      mesh = new THREE.Mesh(tileGeo, [top, side]);
      mesh.receiveShadow = true; mesh.castShadow = true;
      propsFor(t, kit, boardGroup, R, cx, cz, t.type === 'grain' && firstGrain && !(firstGrain = false));
    }
    mesh.position.set(cx, 0, cz);
    mesh.userData = { k: 'tile', id: t.id };
    boardGroup.add(mesh); tileMeshes[t.id] = mesh;
    if (t.num) {
      const tk = new THREE.Mesh(new THREE.CylinderGeometry(.27, .29, .06, 40), [
        new THREE.MeshStandardMaterial({ color: '#d9c49a', roughness: .7, transparent: true }),
        new THREE.MeshStandardMaterial({ map: getTokenTex(t.num), roughness: .6, transparent: true }),
        new THREE.MeshStandardMaterial({ color: '#d9c49a', transparent: true })]);
      tk.position.set(cx, TOP + .03, cz); tk.castShadow = true; tk.receiveShadow = true;
      boardGroup.add(tk); tokens[t.id] = tk;
    }
  });
  kit.build(boardGroup);

  // harbors
  B.harbors.forEach((h, i) => {
    const e = B.E[h.edge], a = wpos(B.V[e.a]), b = wpos(B.V[e.b]), t = B.tiles[e.tiles[0]];
    const mid = a.clone().add(b).multiplyScalar(.5), c = new THREE.Vector3(t.x * SC, 0, t.y * SC);
    const dir = mid.clone().sub(c).setY(0).normalize();
    const plat = mid.clone().addScaledVector(dir, .62);
    const ang = Math.atan2(dir.x, dir.z);
    const hk = new Kit();
    [a, b].forEach(v => {
      const from = v.clone().addScaledVector(dir, .12), to = plat.clone();
      const len = from.distanceTo(to), m = from.clone().add(to).multiplyScalar(.5);
      const ry = Math.atan2(to.x - from.x, to.z - from.z);
      hk.add(PM.wood, G_.box, mtx(m.x, .1, m.z, .07, .025, len, 0, ry, 0));
      hk.add(PM.woodD, G_.cyl6, mtx(m.x, -.05, m.z, .02, .3, .02));
    });
    hk.add(PM.wood, G_.box, mtx(plat.x, .11, plat.z, .34, .035, .28, 0, ang, 0));
    for (const [ox, oz] of [[-.15, -.12], [.15, -.12], [-.15, .12], [.15, .12]]) {
      const o = new THREE.Vector3(ox, 0, oz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      hk.add(PM.woodD, G_.cyl6, mtx(plat.x + o.x, .0, plat.z + o.z, .025, .3, .025));
    }
    hk.add(PM.woodD, G_.cyl8, mtx(plat.x, .17, plat.z, .05, .08, .05)); // barrel
    hk.build(boardGroup);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex(h.type), depthWrite: false }));
    sp.position.set(plat.x, .62, plat.z); sp.scale.set(.5, .5, 1); sp.renderOrder = 5;
    boardGroup.add(sp);
    // pole
    boardGroup.add(mk(G_.cyl6, PM.woodD, plat.x, .25, plat.z, .012, .3, .012));
    // boat
    const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(i % 2 ? .42 : -.42);
    const boat = new THREE.Group();
    boat.add(mk(G_.box, PM.woodD, 0, 0, 0, .1, .06, .3));
    boat.add(mk(G_.cone4, PM.woodD, 0, 0, .19, .07, .09, .05).rotateX(Math.PI / 2));
    boat.add(mk(G_.cyl6, PM.wood, 0, .14, 0, .01, .26, .01));
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(.16, .18), PM.sail); sail.position.set(0, .17, -.01); sail.rotation.y = Math.PI / 2; sail.castShadow = true; boat.add(sail);
    boat.position.copy(plat).add(side).addScaledVector(dir, .1); boat.position.y = WATER_Y + .03;
    boat.rotation.y = ang + Math.PI / 2 + (R0() - .5) * .6;
    boat.userData.phase = i * 1.7;
    boardGroup.add(boat); boats.push(boat);
  });

  robber = makeRobber(); dynGroup.add(robber);
  robberTile = game.robber; placeRobberAt(game.robber, false);

  if (!introDone) intro();
  update(game, null);
}
const R0 = mulberry(99);

function robberPos(tid) { const t = B.tiles[tid]; return new THREE.Vector3(t.x * SC + (t.num ? .34 : 0), TOP, t.y * SC - (t.num ? .12 : 0)); }
function placeRobberAt(tid, animate) {
  const to = robberPos(tid);
  if (!animate) { robber.position.copy(to); return; }
  const from = robber.position.clone();
  tween(700, k => { const e = ease.inOut(k); robber.position.lerpVectors(from, to, e); robber.position.y = TOP + Math.sin(Math.PI * e) * 1.1; robber.rotation.y = e * Math.PI * 2; });
}

/* ---------------- dynamic sync ---------------- */
function update(G, pending) {
  if (!B) return;
  // robber
  if (G.robber !== robberTile) { robberTile = G.robber; placeRobberAt(G.robber, true); }
  tokens.forEach((tk, id) => { if (!tk) return; const o = id === G.robber ? .35 : 1; tk.material.forEach(m => m.opacity = o); });
  // roads
  B.E.forEach(e => {
    if (e.road === null || roadMeshes.has(e.id)) return;
    const a = wpos(B.V[e.a]), b = wpos(B.V[e.b]), m = a.clone().add(b).multiplyScalar(.5), len = a.distanceTo(b);
    const road = new THREE.Mesh(G_.box, playerMats(e.road).road);
    road.position.set(m.x, TOP + .045, m.z); road.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    road.castShadow = road.receiveShadow = true;
    const sz = new THREE.Vector3(.085, .07, len * .64);
    road.scale.set(sz.x, sz.y, .001); dynGroup.add(road); roadMeshes.set(e.id, road);
    tween(320, k => road.scale.z = Math.max(.001, sz.z * ease.outBack(k)));
  });
  // buildings
  B.V.forEach(v => {
    const cur = buildingMeshes.get(v.id);
    if (!v.b) { if (cur) { dynGroup.remove(cur.g); buildingMeshes.delete(v.id); } return; }
    if (cur && cur.city === v.b.city) return;
    if (cur) dynGroup.remove(cur.g);
    const g = v.b.city ? makeCity(v.b.p) : makeSettlement(v.b.p);
    const p = wpos(v); g.position.set(p.x, TOP + .9, p.z); g.rotation.y = (v.id * 1.3) % (Math.PI * 2);
    dynGroup.add(g); buildingMeshes.set(v.id, { g, city: v.b.city });
    tween(450, k => { g.position.y = TOP + .9 * (1 - ease.outCubic(k)); const s = 1.15 * (1 + Math.sin(Math.PI * k) * .15); g.scale.setScalar(s); });
  });
  // markers
  const key = pending ? pending.kind + ':' + [...pending.valid].sort((a, b) => a - b).join(',') + (pending.hints ? '|' + pending.hints.map(h => h.id).join(',') : '') : '';
  if (key !== pendingKey) { pendingKey = key; rebuildMarkers(pending); }
}

const markerMat = () => new THREE.MeshBasicMaterial({ color: '#ffd45a', transparent: true, opacity: .9, depthWrite: false, depthTest: false });
const ringGeo = new THREE.TorusGeometry(.12, .022, 8, 28).rotateX(Math.PI / 2);
const dotGeo = new THREE.SphereGeometry(.05, 12, 8);
const tileRingGeo = hexRing(.93, .8);
const hintTexes = new Map();
function hintTex(rank, pct) {
  const key = rank + ':' + pct; if (hintTexes.has(key)) return hintTexes.get(key);
  const t = canvasTex(256, x => {
    x.fillStyle = 'rgba(12,42,23,.94)'; x.strokeStyle = '#5df08a'; x.lineWidth = 8;
    x.beginPath(); x.roundRect(10, 74, 236, 108, 54); x.fill(); x.stroke();
    x.fillStyle = '#5df08a'; x.beginPath(); x.arc(66, 128, 38, 0, 7); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#0c2a17'; x.font = 'bold 56px sans-serif'; x.fillText(rank, 66, 131);
    x.fillStyle = '#ffffff'; x.font = 'bold 58px sans-serif'; x.fillText(pct + '%', 168, 131);
  });
  hintTexes.set(key, t); return t;
}
function rebuildMarkers(pending) {
  disposeGroup(markerGroup); markerGroup = new THREE.Group(); scene.add(markerGroup);
  hitList = []; hovered = null; renderer.domElement.style.cursor = '';
  if (!pending) return;
  if (pending.kind === 'vertex') pending.valid.forEach(id => {
    const p = wpos(B.V[id]), g = new THREE.Group(); g.position.set(p.x, TOP + .06, p.z);
    const hint = pending.hints && pending.hints.find(h => h.id === id);
    const mat = markerMat(); if (hint) { mat.color.set('#5df08a'); mat.opacity = 1; } else if (pending.hints) mat.opacity = .5;
    const r1 = new THREE.Mesh(ringGeo, mat), d1 = new THREE.Mesh(dotGeo, mat); r1.renderOrder = d1.renderOrder = 20; g.add(r1, d1);
    if (hint) {
      r1.scale.setScalar(1.5);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hintTex(hint.rank, hint.pct), depthTest: false, depthWrite: false, transparent: true }));
      sp.position.y = .42; sp.scale.set(.62, .62, 1); sp.renderOrder = 22; g.add(sp);
    }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(.19, 10, 8), hitMat); hit.userData = { k: 'vertex', id, marker: g, mat, base: hint ? '#5df08a' : '#ffd45a' }; g.add(hit);
    g.userData.pulse = true; markerGroup.add(g); hitList.push(hit);
  });
  if (pending.kind === 'edge') pending.valid.forEach(id => {
    const e = B.E[id], a = wpos(B.V[e.a]), b = wpos(B.V[e.b]), m = a.clone().add(b).multiplyScalar(.5), len = a.distanceTo(b);
    const g = new THREE.Group(); g.position.set(m.x, TOP + .08, m.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    const mat = markerMat(); mat.opacity = .75;
    const bar = new THREE.Mesh(G_.box, mat); bar.scale.set(.1, .04, len * .6); bar.renderOrder = 20; g.add(bar);
    const hit = new THREE.Mesh(G_.box, hitMat); hit.scale.set(.22, .25, len * .7); hit.userData = { k: 'edge', id, marker: g, mat }; g.add(hit);
    g.userData.pulse = true; markerGroup.add(g); hitList.push(hit);
  });
  if (pending.kind === 'tile') pending.valid.forEach(id => {
    const t = B.tiles[id], mat = markerMat(); mat.opacity = .8;
    const ring = new THREE.Mesh(tileRingGeo, mat); ring.renderOrder = 20; ring.position.set(t.x * SC, TOP + .03, t.y * SC); ring.userData.pulse = true;
    markerGroup.add(ring);
    const tm = tileMeshes[id]; tm.userData.marker = ring; tm.userData.mat = mat; hitList.push(tm);
  });
}
function setHover(o, on) {
  if (!o || !o.userData.mat) return;
  o.userData.mat.color.set(on ? '#ffffff' : o.userData.base || '#ffd45a');
  o.userData.marker.userData.hover = on;
}

/* ---------------- production flash ---------------- */
function flash(ids) {
  if (!B) return;
  ids.forEach(id => {
    const t = B.tiles[id];
    const mat = new THREE.MeshBasicMaterial({ color: '#fff2a8', transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending });
    const ov = new THREE.Mesh(hexFlat(.92), mat); ov.position.set(t.x * SC, TOP + .02, t.y * SC); dynGroup.add(ov);
    tween(1300, k => mat.opacity = .55 * (1 - k) * (0.6 + .4 * Math.sin(k * 18)), () => { dynGroup.remove(ov); ov.geometry.dispose(); mat.dispose(); });
    if (t.type === 'desert') return;
    t.v.forEach(vid => {
      const b = B.V[vid].b; if (!b) return;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getFloatTex(t.type, b.city ? 2 : 1), depthTest: false, transparent: true }));
      const p = wpos(B.V[vid]); sp.position.set(p.x, TOP + .5, p.z); sp.scale.set(.42, .42, 1); sp.renderOrder = 10; dynGroup.add(sp);
      tween(1500, k => { sp.position.y = TOP + .5 + k * .7; sp.material.opacity = k < .7 ? 1 : 1 - (k - .7) / .3; }, () => { dynGroup.remove(sp); sp.material.dispose(); });
    });
  });
}

/* ---------------- picking ---------------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function pickAt(ev) {
  if (!hitList.length) return null;
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const h = ray.intersectObjects(hitList, false);
  return h.length ? h[0].object : null;
}
const dom = renderer.domElement;
dom.addEventListener('pointermove', ev => {
  const o = pickAt(ev);
  if (o !== hovered) { setHover(hovered, false); hovered = o; setHover(o, true); }
  dom.style.cursor = o ? 'pointer' : '';
});
let down = null;
dom.addEventListener('pointerdown', ev => { down = [ev.clientX, ev.clientY]; });
dom.addEventListener('pointerup', ev => {
  if (!down) return; const moved = Math.hypot(ev.clientX - down[0], ev.clientY - down[1]); down = null;
  if (moved > 6) return;
  const o = pickAt(ev); if (o && window.onBoardPick) window.onBoardPick(o.userData.k, o.userData.id);
});

/* ---------------- camera intro / resize / loop ---------------- */
let introDone = false;
function homePos() { const w = host.clientWidth, a = (w > 860 ? w - 394 : w) / (host.clientHeight || 1) || 1.5; const k = Math.max(1, 1.36 / a) * land; return new THREE.Vector3(0, 8.6 * k, 9.2 * k); }
function intro() {
  introDone = true;
  const from = new THREE.Vector3(-6, 24, 22), to = homePos();
  camera.position.copy(from); controls.enabled = false;
  tween(2200, k => camera.position.lerpVectors(from, to, ease.outCubic(k)), () => controls.enabled = true);
}
function resetView() {
  const from = camera.position.clone(), to = homePos();
  tween(700, k => camera.position.lerpVectors(from, to, ease.inOut(k)));
}
function resize() {
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // centre the board in the part of the screen the panel leaves free (right side on desktop, bottom 44vh on phones)
  if (w > 860) camera.setViewOffset(w, h, 394 / 2, 0, w, h);
  else camera.setViewOffset(w, h, 0, (h * .44 - 60) / 2, w, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host); resize();

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const t = clock.getElapsedTime(), now = performance.now();
  oceanMat.uniforms.uTime.value = t;
  stepTweens(now);
  controls.update();
  const az = controls.getAzimuthalAngle();
  tokens.forEach(tk => { if (tk) tk.rotation.y = Math.PI / 2 + az; });
  windmills.forEach(w => { if (w.name.endsWith('_sails')) w.rotation.z = t * 1.2; else w.rotation.z = -t * 1.2; });
  boats.forEach(b => { b.position.y = WATER_Y + .03 + Math.sin(t * 1.4 + b.userData.phase) * .025; b.rotation.z = Math.sin(t * 1.1 + b.userData.phase) * .06; });
  if (markerGroup) markerGroup.children.forEach(g => { if (!g.userData.pulse) return; const s = (g.userData.hover ? 1.35 : 1) + Math.sin(t * 5) * .1; if (g.geometry === tileRingGeo) { g.position.y = TOP + .03 + Math.sin(t * 4) * .02; } else g.scale.setScalar(s); });
  renderer.render(scene, camera);
}
loop();

window.Board3D = { build, update, flash, resetView, renderer, scene, camera, controls, MODELS };
const loader = new GLTFLoader();
Promise.allSettled(['wood', 'brick', 'wool', 'grain', 'ore', 'desert'].map(t =>
  loader.loadAsync(`${import.meta.env.BASE_URL}models/tile_${t}.glb`).then(g => { MODELS[t] = g.scene; })
)).then(res => {
  const bad = res.filter(r => r.status === 'rejected');
  if (bad.length) console.warn('Tile models missing, using procedural tiles:', bad.map(r => r.reason && r.reason.message));
  if (window.bootGame) window.bootGame();
});
