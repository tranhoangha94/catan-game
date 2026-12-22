// Hextide — 3D dice throw shown in a transparent overlay above the board.
// Dice3D.roll(a, b, accentColor, speed) -> Promise that resolves once both dice settle on a and b.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const layer = document.getElementById('diceLayer');
const sumEl = document.getElementById('diceSum');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
layer.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
camera.position.set(0, 7.5, 6.2);
camera.lookAt(0, 0, .2);
scene.add(new THREE.HemisphereLight('#fff1dc', '#5a7590', 1.6));
const key = new THREE.DirectionalLight('#ffe2bf', 2.6);
key.position.set(-3, 8, 4); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
key.shadow.radius = 4;
scene.add(key);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .38 }));
floor.receiveShadow = true;
scene.add(floor);

// --- dice faces: BoxGeometry material order is +x, -x, +y, -y, +z, -z
const FACE_VALUE = [1, 6, 2, 5, 3, 4];
const FACE_NORMAL = { 1: [1, 0, 0], 6: [-1, 0, 0], 2: [0, 1, 0], 5: [0, -1, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const PIPS = { 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]],
  5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]], 6: [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]] };
function faceTex(v, body, pip) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = body; x.fillRect(0, 0, 256, 256);
  const g = x.createRadialGradient(128, 128, 40, 128, 128, 190); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.10)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (const [u, w] of PIPS[v]) {
    const r = v === 1 ? 30 : 22;
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(u * 256 + 2, w * 256 + 3, r, 0, 7); x.fill();
    x.fillStyle = v === 1 ? '#b8322a' : pip; x.beginPath(); x.arc(u * 256, w * 256, r, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeDie(body, pip) {
  const mats = FACE_VALUE.map(v => new THREE.MeshStandardMaterial({ map: faceTex(v, body, pip), roughness: .35, metalness: 0 }));
  const m = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 5, .14), mats);
  m.castShadow = true; m.scale.setScalar(.72);
  return m;
}
const dice = [makeDie('#fbf5e6', '#2a1d10'), makeDie('#f2c45a', '#3a2208')];
dice.forEach(d => { d.visible = false; scene.add(d); });

function resize() {
  const w = layer.clientWidth, h = layer.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const k = Math.max(1, 1.2 / camera.aspect); camera.position.set(0, 7.5 * k, 6.2 * k); camera.lookAt(0, 0, .2);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(layer); resize();

const up = new THREE.Vector3(0, 1, 0);
function finalQuat(v) {
  const n = new THREE.Vector3(...FACE_NORMAL[v]);
  const q = new THREE.Quaternion().setFromUnitVectors(n, up);
  return new THREE.Quaternion().setFromAxisAngle(up, (Math.random() - .5) * 1.4).multiply(q);
}
const easeOut = k => 1 - Math.pow(1 - k, 3);

let anim = null, raf = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (anim) {
    const k = Math.min(1, (now - anim.t0) / anim.dur);
    anim.items.forEach(it => {
      const e = easeOut(k);
      it.mesh.position.x = it.from.x + (it.to.x - it.from.x) * e;
      it.mesh.position.z = it.from.z + (it.to.z - it.from.z) * e;
      // decaying bounces: |cos| arcs whose height shrinks to zero
      const b = Math.abs(Math.cos(Math.PI * (k * 2.5 + it.phase * .1))) * Math.pow(1 - k, 2.2);
      it.mesh.position.y = .36 + it.h * b;
      const spin = it.spin * Math.pow(1 - k, 2.4);
      it.mesh.quaternion.copy(it.qEnd).multiply(new THREE.Quaternion().setFromAxisAngle(it.axis, spin));
    });
    if (k >= 1 && !anim.landed) { anim.landed = true; anim.onLand(); }
  }
  renderer.render(scene, camera);
}

function roll(a, b, accent = '#f2c45a', speed = 1) {
  return new Promise(resolve => {
    resize();
    const dur = 1250 * Math.max(.4, speed);
    const side = Math.random() < .5 ? -1 : 1;
    const items = [a, b].map((v, i) => {
      const mesh = dice[i]; mesh.visible = true;
      const to = new THREE.Vector3((i ? .62 : -.62) + (Math.random() - .5) * .25, 0, (Math.random() - .5) * .5);
      const from = new THREE.Vector3(side * (3.8 + Math.random()), 0, -1.6 + Math.random() * 1.2 + i * .5);
      return { mesh, from, to, h: 2.4 + Math.random() * .8, phase: i, qEnd: finalQuat(v),
        axis: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), spin: (5 + Math.random() * 3) * Math.PI };
    });
    sumEl.className = ''; sumEl.textContent = '';
    layer.classList.add('show');
    if (speed >= .2) { // the bounce curve touches the table at these fractions of the throw
      const sfx = (n, v) => window.Sfx && window.Sfx.play(n, v);
      sfx('shake');
      [[.16, .8], [.2, 1], [.56, .5], [.6, .6], [.8, .15], [.96, .22]].forEach(([k, v]) => setTimeout(() => sfx('diceHit', v), dur * k));
      if (a + b !== 7) setTimeout(() => sfx('total'), dur + 60);
    }
    if (!raf) raf = requestAnimationFrame(frame);
    anim = { t0: performance.now(), dur, items, landed: false, onLand: () => {
      sumEl.textContent = a + b; sumEl.style.color = a + b === 7 ? '' : accent;
      sumEl.className = 'show' + (a + b === 7 ? ' seven' : '');
      setTimeout(() => {
        layer.classList.remove('show'); sumEl.className = '';
        resolve();
        setTimeout(() => { if (!layer.classList.contains('show')) { anim = null; dice.forEach(d => d.visible = false); cancelAnimationFrame(raf); raf = 0; } }, 400);
      }, 750 * Math.max(.4, speed));
    } };
  });
}

window.Dice3D = { roll };
