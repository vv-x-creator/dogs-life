// Koirapiha, vaihe 1: yksi koira pihalla.
//
// Rakenne:
//   1. Luodaan Three.js:n perusosat: renderöijä, kamera ja näkymä (scene).
//   2. Rakennetaan piha yksinkertaisista low poly -muodoista.
//   3. Ladataan koiramalli (GLB) ja sen animaatiot.
//   4. Kun koiraa napautetaan, se hyppää tai heiluttaa häntää ja ilmaan nousee sydän.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DOG_URL = 'assets/dog.glb';
const DOG_HEIGHT = 1.0; // koira skaalataan tämän korkuiseksi (Three.js-yksiköissä)

// ---------------------------------------------------------------------------
// 1. Perusosat
// ---------------------------------------------------------------------------

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
// Puhelimissa pikselitiheys voi olla 3; rajataan 2:een, jotta akku ja suorituskyky kestävät.
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe3ff);
scene.fog = new THREE.Fog(0xbfe3ff, 14, 32);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
const cameraTarget = new THREE.Vector3(0, 0.55, 0);

// Valot: taivaanvalo antaa pehmeän pohjavalon, aurinko luo varjot.
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8f4a, 1.6));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -4;
sun.shadow.camera.right = 4;
sun.shadow.camera.top = 4;
sun.shadow.camera.bottom = -4;
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------------------------------------------------------------------------
// 2. Piha
// ---------------------------------------------------------------------------

function flat(color) {
  // flatShading tekee jokaisesta kolmiosta tasavärisen: siitä tulee "low poly" -ilme.
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });
}

function buildYard() {
  const yard = new THREE.Group();

  // Nurmikko: matala, hieman kumpuileva kiekko.
  const groundGeo = new THREE.CircleGeometry(16, 48, 0, Math.PI * 2);
  groundGeo.rotateX(-Math.PI / 2);
  const pos = groundGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 3) pos.setY(i, (Math.sin(x * 1.3) + Math.cos(z * 1.1)) * 0.08 * (r / 16));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, flat(0x7cc35a));
  ground.receiveShadow = true;
  yard.add(ground);

  // Aita kaarena koiran taakse.
  const fenceMat = flat(0xf4e6c8);
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * (0.05 + 0.9 * (i / 22)) + Math.PI;
    const x = Math.cos(a) * 6, z = Math.sin(a) * 6;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.08), fenceMat);
    post.position.set(x, 0.45, z);
    post.rotation.y = -a + Math.PI / 2;
    post.castShadow = true;
    yard.add(post);
  }
  for (const h of [0.3, 0.7]) {
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(6, 0.035, 4, 40, Math.PI * 0.9),
      fenceMat,
    );
    rail.rotation.x = Math.PI / 2;
    rail.rotation.z = Math.PI * 0.05 + Math.PI;
    rail.position.y = h;
    yard.add(rail);
  }

  // Puita.
  const trunkMat = flat(0x8b5a2b);
  const leafMats = [flat(0x4f9d3a), flat(0x3f8a34), flat(0x5fae45)];
  const trees = [[-4.2, -3.5, 1.2], [3.8, -4.2, 1.4], [-6.5, -1, 1], [6.8, -1.6, 1.1], [-2.6, -8, 1.6]];
  trees.forEach(([x, z, s], i) => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), trunkMat);
    trunk.position.y = 0.4;
    tree.add(trunk);
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9 - k * 0.22, 1, 7), leafMats[(i + k) % 3]);
      cone.position.y = 1.1 + k * 0.5;
      cone.rotation.y = k;
      tree.add(cone);
    }
    tree.traverse((o) => { o.castShadow = true; });
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    yard.add(tree);
  });

  // Koirankoppi.
  const house = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.1), flat(0xc0392b));
  body.position.y = 0.45;
  const roofMat = flat(0x5d4037);
  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 1.25), roofMat);
    roof.position.set(side * 0.3, 1.08, 0);
    roof.rotation.z = -side * 0.62;
    house.add(roof);
  }
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), new THREE.MeshBasicMaterial({ color: 0x2a1a12 }));
  door.position.set(0, 0.38, 0.551);
  house.add(body, door);
  house.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  house.position.set(-1.25, 0, -2.3);
  house.rotation.y = 0.35;
  yard.add(house);

  // Pilviä, jotka liikkuvat hitaasti (päivitetään animaatiosilmukassa).
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true });
  const clouds = [];
  for (let i = 0; i < 4; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 + Math.random() * 0.3, 0), cloudMat);
      puff.position.set(k * 0.7 - 0.7, Math.random() * 0.2, Math.random() * 0.3);
      cloud.add(puff);
    }
    cloud.position.set(-12 + i * 7, 5 + Math.random() * 1.5, -10 - Math.random() * 4);
    clouds.push(cloud);
    yard.add(cloud);
  }

  return { yard, clouds };
}

const { yard, clouds } = buildYard();
scene.add(yard);

// ---------------------------------------------------------------------------
// 3. Koira ja animaatiot
// ---------------------------------------------------------------------------

const dog = {
  root: null,     // koiran 3D-objekti
  hitbox: null,   // näkymätön laatikko, joka helpottaa napauttamista sormella
  mixer: null,    // AnimationMixer toistaa mallin animaatioita
  actions: {},    // idle / jump / happy
  current: null,
  busy: false,
  tail: null,     // hännän luu, jos mallista löytyy
  head: null,     // pään luu: sydän nousee sen kohdalta
  wagUntil: 0,
  hopStart: -1,   // varahyppy, jos mallissa ei ole hyppyanimaatiota
  height: DOG_HEIGHT,
};

// Etsii animaation nimen perusteella. Mallien animaatioiden nimet vaihtelevat
// (esim. "AnimalArmature|Idle"), joten etsitään useammalla vaihtoehdolla.
function findClip(clips, patterns, exclude = []) {
  for (const p of patterns) {
    const clip = clips.find((c) => p.test(c.name) && !exclude.includes(c));
    if (clip) return clip;
  }
  return null;
}

function loadDog() {
  const loader = new GLTFLoader();
  loader.load(
    DOG_URL,
    (gltf) => {
      const model = gltf.scene;

      // Skaalataan koira sopivan kokoiseksi ja asetetaan se maahan keskelle.
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const scale = DOG_HEIGHT / size.y;
      model.scale.setScalar(scale);
      box.setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y;

      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          // Animoidun mallin rajat muuttuvat, joten ei piiloteta sitä vahingossa.
          o.frustumCulled = false;
        }
        if (o.isBone && !dog.tail && /tail/i.test(o.name)) dog.tail = o;
        if (o.isBone && !dog.head && /^head$/i.test(o.name)) dog.head = o;
      });

      const root = new THREE.Group();
      root.add(model);
      root.rotation.y = 0.55; // kolmen neljäsosan kulma näyttää koiran paremmin
      scene.add(root);
      dog.root = root;

      // Napautusalue: koiraa hieman suurempi näkymätön laatikko.
      const hitSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      dog.hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(hitSize.x * 1.3, hitSize.y * 1.4, hitSize.z * 1.3),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      dog.hitbox.position.y = hitSize.y * 0.6;
      root.add(dog.hitbox);
      dog.height = hitSize.y;

      // Animaatiot.
      const clips = gltf.animations;
      console.log('Koiran animaatiot:', clips.map((c) => c.name));
      dog.mixer = new THREE.AnimationMixer(model);

      const idle = findClip(clips, [/(^|\|)idle$/i, /idle(?!.*(hit|react))/i, /stand/i]) || clips[0];
      const jump = findClip(clips, [/jump_?to_?idle/i, /jump/i, /hop/i], [idle]);
      const happy = findClip(clips, [/wag/i, /happy/i, /idle_?2/i, /sit/i, /eat/i], [idle, jump]);

      if (idle) dog.actions.idle = dog.mixer.clipAction(idle);
      for (const [name, clip] of [['jump', jump], ['happy', happy]]) {
        if (!clip) continue;
        const action = dog.mixer.clipAction(clip);
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
        dog.actions[name] = action;
      }

      // Kun kertaluonteinen animaatio loppuu, palataan idleen.
      dog.mixer.addEventListener('finished', () => playIdle());

      playIdle(0);
      document.getElementById('loading').classList.add('hidden');
    },
    undefined,
    (err) => {
      console.error(err);
      document.getElementById('loading').textContent =
        'Koiramallia (assets/dog.glb) ei löytynyt tai sitä ei voitu ladata.';
    },
  );
}

function fadeTo(action, duration = 0.25) {
  if (!action) return;
  action.reset().fadeIn(duration).play();
  if (dog.current && dog.current !== action) dog.current.fadeOut(duration);
  dog.current = action;
}

function playIdle(duration = 0.3) {
  dog.busy = false;
  fadeTo(dog.actions.idle, duration);
}

let reactionCount = 0;

function react(now) {
  spawnHeart();
  if (dog.busy) return;

  // Vuorotellaan hyppyä ja hännänheilutusta.
  reactionCount++;
  const wantJump = reactionCount % 2 === 1;

  dog.wagUntil = now + 1.6; // häntä heiluu joka kerta, jos häntäluu löytyy

  if (wantJump && dog.actions.jump) {
    dog.busy = true;
    fadeTo(dog.actions.jump, 0.15);
  } else if (!wantJump && dog.actions.happy) {
    dog.busy = true;
    fadeTo(dog.actions.happy, 0.2);
  } else if (wantJump || !dog.tail) {
    // Varahyppy koodilla, jos mallissa ei ole sopivaa animaatiota.
    dog.hopStart = now;
  }
}

// Hännän heilutus koodilla: käännetään häntäluuta sivusuunnassa animaation päälle.
const _savedTailQ = new THREE.Quaternion();
const _parentQ = new THREE.Quaternion();
const _wagQ = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
let tailModified = false;

function restoreTail() {
  if (tailModified) dog.tail.quaternion.copy(_savedTailQ);
  tailModified = false;
}

function applyTailWag(now) {
  if (!dog.tail || now > dog.wagUntil) return;
  const left = dog.wagUntil - now;
  const strength = Math.min(1, left / 0.4) * 0.6;
  _savedTailQ.copy(dog.tail.quaternion);
  tailModified = true;
  // Kierretään maailman pystyakselin ympäri, muunnettuna luun omaan koordinaatistoon.
  dog.tail.parent.getWorldQuaternion(_parentQ);
  _wagQ.setFromAxisAngle(_up, Math.sin(now * 22) * strength);
  const inv = _parentQ.clone().invert();
  dog.tail.quaternion.premultiply(_parentQ).premultiply(_wagQ).premultiply(inv);
}

// ---------------------------------------------------------------------------
// 4. Napautus ja sydämet
// ---------------------------------------------------------------------------

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const timer = new THREE.Timer();
timer.connect(document); // pysäyttää ajan, kun välilehti on taustalla

canvas.addEventListener('pointerdown', (event) => {
  if (!dog.hitbox) return;
  // Muunnetaan kosketuskohta välille -1…1, jota Raycaster käyttää.
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.intersectObject(dog.hitbox).length > 0) {
    react(timer.getElapsed());
    document.getElementById('hint').style.opacity = 0;
  }
});

const heartLayer = document.getElementById('hearts');
const _headPos = new THREE.Vector3();

function spawnHeart() {
  // Lasketaan koiran pään kohta ruudulla ja lisätään sydän siihen.
  if (dog.head) {
    dog.head.getWorldPosition(_headPos);
    _headPos.y += dog.height * 0.08;
  } else {
    dog.root.updateWorldMatrix(true, false);
    _headPos.set(0, dog.height, 0).applyMatrix4(dog.root.matrixWorld);
  }
  _headPos.project(camera);
  const rect = canvas.getBoundingClientRect();
  const x = (_headPos.x * 0.5 + 0.5) * rect.width + (Math.random() - 0.5) * 30;
  const y = (-_headPos.y * 0.5 + 0.5) * rect.height;

  const heart = document.createElement('div');
  heart.className = 'heart';
  heart.style.left = `${x}px`;
  heart.style.top = `${y}px`;
  heart.style.setProperty('--drift', `${(Math.random() - 0.5) * 60}px`);
  heartLayer.appendChild(heart);
  heart.addEventListener('animationend', () => heart.remove());
}

// ---------------------------------------------------------------------------
// Ruudun koko ja animaatiosilmukka
// ---------------------------------------------------------------------------

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;

  // Sovitetaan kamera niin, että koira ja sen ympäristö mahtuvat ruutuun
  // sekä pysty- että vaakasuunnassa. Pystypuhelimessa kamera menee kauemmas.
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const portrait = camera.aspect < 1;
  const viewW = portrait ? 1.8 : 2.2, viewH = 2.4;
  // Pystyruudulla katsotaan hieman ylemmäs, jolloin koira asettuu alemmas ja piha näkyy sen takana.
  cameraTarget.y = portrait ? 0.8 : 0.55;
  const dist = Math.max(
    (viewH / 2) / Math.tan(halfFov),
    (viewW / 2) / (Math.tan(halfFov) * camera.aspect),
  );
  const dir = new THREE.Vector3(0, 0.38, 1).normalize();
  camera.position.copy(cameraTarget).addScaledVector(dir, dist);
  camera.lookAt(cameraTarget);
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  // Rajataan aika-askel, ettei koira "hyppää" eteenpäin, kun välilehti palaa taustalta.
  const dt = Math.min(timer.getDelta(), 0.1);
  const now = timer.getElapsed();

  if (dog.mixer) {
    if (dog.tail) restoreTail();
    dog.mixer.update(dt);
    if (dog.tail) applyTailWag(now);
  }

  // Varahyppy: koira nousee ja laskee siniaallon mukaisesti.
  if (dog.root && dog.hopStart >= 0) {
    const t = (now - dog.hopStart) / 0.5;
    if (t >= 1) {
      dog.root.position.y = 0;
      dog.hopStart = -1;
    } else {
      dog.root.position.y = Math.sin(t * Math.PI) * 0.35;
    }
  }

  for (const cloud of clouds) {
    cloud.position.x += dt * 0.25;
    if (cloud.position.x > 16) cloud.position.x = -16;
  }

  renderer.render(scene, camera);
});

loadDog();
