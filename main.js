// Koirapiha, vaihe 3: temppujen oppiminen.
//
// Tämä tiedosto kokoaa osat yhteen:
//   js/yard.js    piha ja ruokakuppi
//   js/dog.js     koiran malli, animaatiot ja käyttäytyminen (myös temppujen liikkeet)
//   js/state.js   mittarit, temppujen taidot ja niiden tallennus
//   js/tricks.js  temppujen oppimisen säännöt
//   js/ui.js      mittarit, napit, temppulista ja sydämet ruudulla
// Täällä hoidetaan kamera, sormen eleet (napautus vai rapsutus), ruokinta, harjoittelu
// ja animaatiosilmukka.

import * as THREE from 'three';
import { buildYard } from './js/yard.js';
import { Dog } from './js/dog.js';
import { createUI } from './js/ui.js';
import { loadState, saveState, decay, add } from './js/state.js';
import {
  TRICKS, TRAINING, skillOf, isLearned, nextTrick, learnedTricks,
  cannotPracticeReason, rollPractice, recordPractice,
} from './js/tricks.js';

// Koiran tiedot. Kun pihalle tulee kolme koiraa, tähän tulee lista.
const DOG = {
  id: 'luna',
  name: 'Luna',
  url: 'assets/dog.glb',
  // Westie on valkoinen: värjätään mallin oranssi turkki (Main) ja vaaleat kohdat (Main_Light).
  colors: { Main: 0xf1eee6, Main_Light: 0xfbf9f3 },
  home: new THREE.Vector3(0, 0, 0),
  homeYaw: 0.55, // kolmen neljäsosan kulma näyttää koiran paremmin
};

// ---------------------------------------------------------------------------
// Three.js:n perusosat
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
const cameraTarget = new THREE.Vector3();

// Valot: taivaanvalo antaa pehmeän pohjavalon, aurinko luo varjot.
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8f4a, 1.6));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const { yard, clouds, bowl } = buildYard();
scene.add(yard);

// ---------------------------------------------------------------------------
// Koira, tila ja käyttöliittymä
// ---------------------------------------------------------------------------

const ui = createUI();
ui.setName(DOG.name);

const state = loadState(DOG.id);
ui.setMeters(state);

// Kutsutaan aina, kun mittarit muuttuvat: päivitetään ruutu ja tallennetaan.
function changed() {
  ui.setMeters(state);
  saveState(state);
}

const dog = new Dog(DOG);
scene.add(dog.root);
dog.load()
  .then(() => ui.loaded())
  .catch((err) => {
    console.error(err);
    ui.loadFailed('Koiramallia (assets/dog.glb) ei voitu ladata.');
  });

const timer = new THREE.Timer();
timer.connect(document); // pysäyttää ajan, kun välilehti on taustalla

// Muuntaa 3D-pisteen ruudun pikseleiksi.
const _v = new THREE.Vector3();
function toScreen(point) {
  _v.copy(point).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight };
}

function heartFromHead() {
  const p = toScreen(dog.headPosition(_v));
  ui.spawnHeart(p.x, p.y);
}

function sayAboveHead(text) {
  const p = toScreen(dog.headPosition(_v));
  ui.say(text, p.x, p.y - 30);
}

// ---------------------------------------------------------------------------
// Sormen eleet: napautus vai rapsutus?
// ---------------------------------------------------------------------------
// Kun sormi painetaan koiran päälle, ei vielä tiedetä, onko kyseessä napautus vai
// rapsutus. Jos sormi liikkuu yli 14 pikseliä, se on rapsutus. Jos sormi nousee
// ennen sitä, se oli napautus.

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const TAP_MOVE_LIMIT = 14;  // pikseliä
const PET_HEART_EVERY = 70; // pikseliä rapsutusta per sydän

function hitsDog(event) {
  if (!dog.hitbox) return false;
  // Muunnetaan kosketuskohta välille -1…1, jota Raycaster käyttää.
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObject(dog.hitbox).length > 0;
}

let gesture = null;

canvas.addEventListener('pointerdown', (event) => {
  if (!dog.ready || gesture || !hitsDog(event)) return;
  // Pointer capture: saamme sormen liikkeet, vaikka sormi lipsahtaisi koiran ohi.
  canvas.setPointerCapture(event.pointerId);
  gesture = {
    id: event.pointerId,
    lastX: event.clientX, lastY: event.clientY,
    moved: 0, stroke: 0, petting: false, lastHeart: 0, hearts: 0,
  };
});

canvas.addEventListener('pointermove', (event) => {
  if (!gesture || event.pointerId !== gesture.id) return;
  const d = Math.hypot(event.clientX - gesture.lastX, event.clientY - gesture.lastY);
  gesture.lastX = event.clientX;
  gesture.lastY = event.clientY;
  gesture.moved += d;

  if (!gesture.petting && gesture.moved > TAP_MOVE_LIMIT) {
    gesture.petting = true;
    dog.startPetting();
    ui.hideHint();
  }

  // Sydämiä tulee vain, kun sormi liikkuu koiran päällä.
  if (gesture.petting && hitsDog(event)) {
    gesture.stroke += d;
    const now = timer.getElapsed();
    if (gesture.stroke > PET_HEART_EVERY && now - gesture.lastHeart > 0.18) {
      gesture.stroke = 0;
      gesture.lastHeart = now;
      gesture.hearts++;
      ui.spawnHeart(event.clientX, event.clientY - 24);
      add(state, 'happiness', 1.5);
      changed();
    }
  }
});

function endGesture(event, cancelled) {
  if (!gesture || event.pointerId !== gesture.id) return;
  if (gesture.petting) {
    dog.stopPetting();
    if (gesture.hearts >= 3) {
      state.counts.pets++;
      changed();
    }
  } else if (!cancelled) {
    // Napautus.
    heartFromHead();
    if (dog.tap(timer.getElapsed())) {
      state.counts.taps++;
      add(state, 'happiness', 1);
      changed();
    }
    ui.hideHint();
  }
  gesture = null;
}

canvas.addEventListener('pointerup', (e) => endGesture(e, false));
canvas.addEventListener('pointercancel', (e) => endGesture(e, true));

// ---------------------------------------------------------------------------
// Ruokinta
// ---------------------------------------------------------------------------

const MEAL_FULLNESS = 60;
const MEAL_HAPPINESS = 8;

ui.onFeed(async () => {
  if (!dog.ready || dog.busy) return;
  decay(state);

  if (state.fullness > 85) {
    ui.toast(`${DOG.name} ei ole nyt nälkäinen.`);
    dog.tap(timer.getElapsed());
    return;
  }

  ui.setFeedEnabled(false);
  bowl.fill();
  const startFullness = state.fullness;

  await dog.eatFrom(bowl.group.position, (t) => {
    // Kuppi tyhjenee ja kylläisyysmittari nousee syömisen edetessä.
    bowl.setFoodLeft(1 - t);
    state.fullness = Math.min(100, startFullness + MEAL_FULLNESS * t);
    ui.setMeters(state);
  });

  add(state, 'happiness', MEAL_HAPPINESS);
  state.counts.meals++;
  changed();
  ui.toast(`${DOG.name} söi kupin tyhjäksi!`);
  for (let i = 0; i < 3; i++) setTimeout(heartFromHead, i * 180);
  ui.setFeedEnabled(true);
});

// ---------------------------------------------------------------------------
// Temput: harjoittelu ja näyttäminen
// ---------------------------------------------------------------------------

const trickHooks = { say: sayAboveHead };

function trainingStatus() {
  const reason = cannotPracticeReason(state, DOG.name);
  if (reason) return reason;
  if (!nextTrick(state)) return `${DOG.name} osaa kaikki temput! 🎉`;
  // Sarja nollautuu, jos edellisestä harjoituksesta on kulunut lepoajan verran.
  const fresh = Date.now() - state.training.lastAt > TRAINING.restMinutes * 60 * 1000;
  const left = TRAINING.practicesBeforeRest - (fresh ? 0 : state.training.streak);
  // Suomessa "1 harjoitusta" kuulostaa oudolta, joten yksi kirjoitetaan auki.
  const amount = left === 1 ? 'yhden harjoituksen' : `${left} harjoitusta`;
  return `${DOG.name} jaksaa vielä ${amount} ennen lepoa.`;
}

let lastTricksView = '';

function renderTricks() {
  const next = nextTrick(state);
  const practiceBlocked = cannotPracticeReason(state, DOG.name) !== null;
  const rows = TRICKS.map((trick) => {
    const learned = isLearned(state, trick.id);
    return {
      id: trick.id,
      name: trick.name,
      skill: skillOf(state, trick.id),
      learned,
      locked: !learned && trick !== next,
      disabled: !learned && practiceBlocked,
    };
  });
  const view = { dogName: DOG.name, rows, status: trainingStatus(), canAct: dog.ready && !dog.busy };
  // Piirretään uudelleen vain, jos jokin muuttui: muuten kesken olevan napin painallus voisi kadota.
  const signature = JSON.stringify(view);
  if (signature === lastTricksView) return;
  lastTricksView = signature;
  ui.renderTricks(view, onTrickAction);
}

async function onTrickAction(action, id) {
  if (!dog.ready || dog.busy) return;
  const trick = TRICKS.find((t) => t.id === id);

  if (action === 'show') {
    const done = dog.performTrick(id, trickHooks);
    renderTricks(); // napit pois päältä tempun ajaksi
    await done;
    add(state, 'happiness', 1);
    changed();
    heartFromHead();
    renderTricks();
    return;
  }

  decay(state);
  const reason = cannotPracticeReason(state, DOG.name);
  if (reason) {
    ui.toast(reason);
    renderTricks();
    return;
  }

  const success = rollPractice(state, trick);
  const done = success ? dog.performTrick(id, trickHooks) : dog.confused(trickHooks);
  renderTricks();
  await done;

  const { learnedNow, tired } = recordPractice(state, trick, success);
  // Palkkioksi herkku: vähän kylläisyyttä ja iloa.
  add(state, 'fullness', 2);
  add(state, 'happiness', success ? 3 : 1);
  changed();

  if (learnedNow) {
    ui.toast(`${DOG.name} oppi uuden tempun: ${trick.name}! 🎉`, 3500);
    for (let i = 0; i < 6; i++) setTimeout(heartFromHead, i * 150);
  } else if (success) {
    ui.toast(`Hienoa! ${trick.name} sujuu jo ${Math.round(skillOf(state, trick.id))} %.`);
    heartFromHead();
  } else {
    ui.toast(`${DOG.name} ei vielä ihan ymmärtänyt. Yritä uudestaan!`);
  }
  if (tired) {
    setTimeout(() => ui.toast(`${DOG.name} väsyi. Pidetään ${TRAINING.restMinutes} minuutin tauko.`, 3500), 2800);
  }
  renderTricks();
}

ui.onTricksOpen(() => {
  renderTricks();
  resize();
});
document.getElementById('tricks-close').addEventListener('click', () => resize());

// Tallennetaan myös, kun sivu suljetaan tai siirretään taustalle.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    decay(state);
    saveState(state);
  }
});

// ---------------------------------------------------------------------------
// Ruudun koko ja kamera
// ---------------------------------------------------------------------------

const hud = document.getElementById('hud');
const panel = document.getElementById('panel');
const sheetCard = document.querySelector('#tricks .sheet-card');

// Kameran tavoitearvot. Animaatiosilmukka liu'uttaa kameran niitä kohti, jolloin
// esim. temppulistan avautuminen ei saa kuvaa hyppäämään.
const cam = { dist: 0, shift: 0, targetDist: 0, targetShift: 0 };

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;

  // Vapaa alue otsikon ja alapaneelin välissä: koira ja kuppi sovitetaan siihen,
  // etteivät ne jää tekstien tai nappien alle.
  const freeTop = hud.getBoundingClientRect().bottom + 8;
  // Jos temppulista on auki, koira sovitetaan listan yläpuolelle.
  const bottomEl = ui.tricksOpen ? sheetCard : panel;
  const freeBottom = bottomEl.getBoundingClientRect().top - 8;
  const freeH = Math.max(h * 0.4, freeBottom - freeTop);

  // Kuinka kaukana kameran pitää olla, jotta näkymä (VIEW_W × VIEW_H yksikköä)
  // mahtuu sekä vapaan alueen korkeuteen että ruudun leveyteen.
  const VIEW_W = camera.aspect < 1 ? 2.1 : 2.6;
  const VIEW_H = 2.2;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(
    (VIEW_H / 2) / (tanHalf * (freeH / h)),
    (VIEW_W / 2) / (tanHalf * camera.aspect),
  );

  cam.targetDist = dist;
  // Kuvan keskikohta siirretään vapaan alueen keskelle (ei ruudun keskelle).
  cam.targetShift = (freeTop + freeBottom) / 2 - h / 2;
  if (!cam.dist) {
    cam.dist = cam.targetDist;
    cam.shift = cam.targetShift;
  }
  applyCamera();
}

function applyCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  cameraTarget.set(0.1, 0.5, 0.4);
  const dir = new THREE.Vector3(0, 0.42, 1).normalize();
  camera.position.copy(cameraTarget).addScaledVector(dir, cam.dist);
  camera.lookAt(cameraTarget);
  camera.setViewOffset(w, h, 0, -cam.shift, w, h);
  camera.updateProjectionMatrix();
}

function smoothCamera(dt) {
  const k = Math.min(1, dt * 6);
  if (Math.abs(cam.dist - cam.targetDist) < 1e-3 && Math.abs(cam.shift - cam.targetShift) < 0.5) return;
  cam.dist += (cam.targetDist - cam.dist) * k;
  cam.shift += (cam.targetShift - cam.shift) * k;
  applyCamera();
}

window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------------------
// Animaatiosilmukka: ajetaan noin 60 kertaa sekunnissa
// ---------------------------------------------------------------------------

let meterClock = 0;
let saveClock = 0;
let idleTime = 0;
let nextShowOff = 30; // sekuntia: kuinka kauan koira seisoo ennen kuin näyttää opitun tempun itsestään

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  // Rajataan aika-askel, ettei koira "hyppää" eteenpäin, kun välilehti palaa taustalta.
  const dt = Math.min(timer.getDelta(), 0.1);
  const now = timer.getElapsed();

  dog.update(dt, now);
  smoothCamera(dt);

  // Iloinen koira esittelee joskus oppimiaan temppuja itsestään.
  if (dog.mode === 'idle' && !gesture && !ui.tricksOpen) idleTime += dt;
  else idleTime = 0;
  if (idleTime > nextShowOff) {
    idleTime = 0;
    nextShowOff = 25 + Math.random() * 25;
    const learned = learnedTricks(state);
    if (learned.length > 0 && state.happiness > 60) {
      dog.performTrick(learned[Math.floor(Math.random() * learned.length)].id, trickHooks);
    }
  }

  if (dog.ready) {
    const tag = toScreen(dog.labelPosition(_v));
    ui.placeNameTag(tag.x, tag.y);
  }

  // Mittarit laskevat hitaasti: päivitetään kerran sekunnissa, tallennetaan 15 sekunnin välein.
  meterClock += dt;
  saveClock += dt;
  if (meterClock > 1 && !dog.busy) {
    meterClock = 0;
    decay(state);
    ui.setMeters(state);
    if (ui.tricksOpen) renderTricks(); // päivittää esim. lepoajan laskurin
  }
  if (saveClock > 15) {
    saveClock = 0;
    saveState(state);
  }

  for (const cloud of clouds) {
    cloud.position.x += dt * 0.25;
    if (cloud.position.x > 16) cloud.position.x = -16;
  }

  renderer.render(scene, camera);
});
