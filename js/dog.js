// Yksi koira: malli, animaatiot ja käyttäytyminen (napautus, rapsutus, ruokailu, kävely).
//
// Koiralla on "tila" (mode), joka kertoo mitä se tekee juuri nyt:
//   idle       seisoo ja hengittää
//   react      reagoi napautukseen (hyppy tai korvien värähdys)
//   pet        sitä rapsutetaan: pää painuu alas ja häntä heiluu
//   petRelease rapsutus loppui, pää nousee takaisin
//   walk       kävelee jonnekin (esim. kupille)
//   eat        syö kupista
//   trick      tekee temppua
// Tilan avulla estetään esim. hyppääminen kesken syömisen.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DOG_HEIGHT = 1.0;     // koira skaalataan tämän korkuiseksi (Three.js-yksiköissä)
const WALK_SPEED = 0.6;     // yksikköä sekunnissa
const TURN_SPEED = 4.5;     // radiaania sekunnissa
const PET_HOLD_TIME = 1.4;  // kohta (s) pään laskuanimaatiossa, jossa pää on alimmillaan
const EAT_TIME = 4.5;       // kauanko syöminen kestää (s)
const EAT_REACH = 0.55;     // kuinka kaukana kupista koiran keskikohta seisoo syödessä
// Syömisanimaatiossa pää laskeutuu, pysyy kupissa ja nousee. Toistetaan vain keskiosaa
// (sekunteina), ettei pää nouse joka kierroksella. Arvot on katsottu tämän mallin animaatiosta.
const EAT_LOOP_START = 0.7;
const EAT_LOOP_END = 2.0;
const SPIN_TIME = 1.3;      // pyörähdyksen kesto (s)
const LAP_RADIUS = 0.5;     // juoksukierroksen säde
const LAP_SPEED = 1.7;      // laukan nopeus (yksikköä sekunnissa)
const PLAY_DEAD_TIME = 2.0; // kauanko koira makaa "Pum!"-tempussa (s)

// Etsii animaation nimen perusteella. Mallien animaatioiden nimet vaihtelevat,
// joten etsitään useammalla vaihtoehdolla järjestyksessä.
function findClip(clips, patterns, exclude = []) {
  for (const p of patterns) {
    const clip = clips.find((c) => p.test(c.name) && !exclude.includes(c));
    if (clip) return clip;
  }
  return null;
}

// Pienin kulmaero kahden suunnan välillä (-π…π).
function angleDiff(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export class Dog {
  constructor({ id, name, url, colors = {}, home = new THREE.Vector3(), homeYaw = 0 }) {
    this.id = id;
    this.name = name;
    this.url = url;
    this.colors = colors;          // materiaalin nimi → väri, esim. { Main: 0xffffff }
    this.home = home.clone();      // paikka, jossa koira yleensä seisoo
    this.homeYaw = homeYaw;        // suunta, johon koira katsoo kotipaikallaan

    this.root = new THREE.Group(); // tätä liikutetaan ja käännetään
    this.root.position.copy(home);
    this.root.rotation.y = homeYaw;

    this.mode = 'loading';
    this.mixer = null;
    this.actions = {};
    this.current = null;
    this.hitbox = null;
    this.tail = null;
    this.head = null;
    this.height = DOG_HEIGHT;
    this.wagUntil = 0;
    this.reactionCount = 0;
    this.eatLooping = false;
    this.now = 0;
    this.task = null;              // meneillään oleva liike: kävely, kääntyminen tai odotus

    this._savedTailQ = new THREE.Quaternion();
    this._tailModified = false;
  }

  get ready() { return this.mode !== 'loading'; }
  get busy() { return this.mode === 'walk' || this.mode === 'eat' || this.mode === 'trick'; }

  load() {
    return new Promise((resolve, reject) => {
      new GLTFLoader().load(this.url, (gltf) => { this.setup(gltf); resolve(this); }, undefined, reject);
    });
  }

  setup(gltf) {
    const model = gltf.scene;

    // Skaalataan koira sopivan kokoiseksi ja asetetaan se maahan keskelle.
    const box = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(DOG_HEIGHT / box.getSize(new THREE.Vector3()).y);
    box.setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -box.min.y, -center.z);

    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false; // animoidun mallin rajat muuttuvat, ei piiloteta vahingossa
        const color = this.colors[o.material.name];
        if (color !== undefined) {
          o.material = o.material.clone();
          o.material.color.set(color);
        }
      }
      if (o.isBone && !this.tail && /tail/i.test(o.name)) this.tail = o;
      if (o.isBone && !this.head && /^head$/i.test(o.name)) this.head = o;
    });
    this.root.add(model);

    // Napautusalue: koiraa hieman suurempi näkymätön laatikko.
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(size.x * 1.3, size.y * 1.4, size.z * 1.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitbox.position.y = size.y * 0.6;
    this.root.add(this.hitbox);
    this.height = size.y;

    // Animaatiot.
    const clips = gltf.animations;
    this.mixer = new THREE.AnimationMixer(model);
    const idle = findClip(clips, [/^idle$/i, /idle(?!.*(hit|react|head))/i]) || clips[0];
    const jump = findClip(clips, [/jump_?to_?idle/i, /jump/i], [idle]);
    const happy = findClip(clips, [/^idle_?2$/i, /wag/i], [idle, jump]);
    const pet = findClip(clips, [/head_?low/i], [idle]);
    const walk = findClip(clips, [/^walk$/i, /walk/i]);
    const eat = findClip(clips, [/^eating$/i, /(^|_)eat/i]); // huom: pelkkä /eat/ osuisi myös "Death"-animaatioon
    // Temppujen animaatiot:
    const speak = findClip(clips, [/^attack$/i, /bark/i]);         // syöksähdys eteenpäin = "Hau!"
    const playDead = findClip(clips, [/^death$/i]);                // kaatuu kyljelleen = "Pum!"
    const gallop = findClip(clips, [/^gallop$/i, /run/i]);         // laukka juoksukierrokseen
    const confused = findClip(clips, [/hit_?react_?1/i, /hit/i]);  // hämmentynyt, kun temppu ei onnistu

    const make = (clip, once) => {
      if (!clip) return null;
      const action = this.mixer.clipAction(clip);
      if (once) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      return action;
    };
    this.actions = {
      idle: make(idle), jump: make(jump, true), happy: make(happy, true), pet: make(pet, true),
      walk: make(walk), eat: make(eat, true),
      speak: make(speak, true), playDead: make(playDead, true), gallop: make(gallop), confused: make(confused, true),
    };

    // Kun kertaluonteinen animaatio loppuu, palataan idleen.
    this.mixer.addEventListener('finished', () => {
      if (this.mode === 'react' || this.mode === 'petRelease') this.toIdle();
    });

    this.toIdle(0);
  }

  fadeTo(action, duration = 0.25) {
    if (!action) return;
    if (this.current === action) return;
    action.reset().fadeIn(duration).play();
    if (this.current) this.current.fadeOut(duration);
    this.current = action;
  }

  toIdle(duration = 0.3) {
    this.mode = 'idle';
    this.fadeTo(this.actions.idle, duration);
  }

  // --- Napautus -------------------------------------------------------------

  // Palauttaa true, jos koira reagoi (muuten se on kiireinen, esim. syömässä).
  tap(now) {
    this.wagUntil = Math.max(this.wagUntil, now + 1.6);
    if (this.mode !== 'idle') return false;
    this.reactionCount++;
    const action = this.reactionCount % 2 === 1 ? this.actions.jump : this.actions.happy;
    if (action) {
      this.mode = 'react';
      this.fadeTo(action, 0.15);
    }
    return true;
  }

  // --- Rapsutus -------------------------------------------------------------

  startPetting() {
    if (this.busy || this.mode === 'pet') return this.mode === 'pet';
    this.mode = 'pet';
    const action = this.actions.pet;
    if (action) {
      action.paused = false;
      if (this.current !== action) this.fadeTo(action, 0.3);
    }
    return true;
  }

  stopPetting() {
    if (this.mode !== 'pet') return;
    if (this.actions.pet && this.current === this.actions.pet) {
      // Annetaan animaation jatkua loppuun: pää nousee, ja 'finished' palauttaa idleen.
      this.actions.pet.paused = false;
      this.mode = 'petRelease';
    } else {
      this.toIdle();
    }
  }

  // --- Ruokailu ---------------------------------------------------------------

  // Kävelee kupille, syö ja palaa kotipaikalleen. onEat(t) saa arvon 0…1 syömisen edetessä.
  async eatFrom(bowlPosition, onEat) {
    const toBowl = new THREE.Vector3().subVectors(bowlPosition, this.root.position).setY(0);
    toBowl.normalize();
    const spot = bowlPosition.clone().addScaledVector(toBowl, -EAT_REACH).setY(0);

    this.mode = 'walk';
    await this.walkTo(spot);
    await this.turnTo(Math.atan2(toBowl.x, toBowl.z));

    this.mode = 'eat';
    this.eatLooping = true;
    this.fadeTo(this.actions.eat, 0.4);
    await this.wait(EAT_TIME, onEat);
    // Annetaan animaation jatkua loppuun, jolloin pää nousee kupista.
    this.eatLooping = false;
    const eat = this.actions.eat;
    if (eat) await this.wait(Math.max(0, eat.getClip().duration - eat.time));

    this.mode = 'walk';
    await this.walkTo(this.home);
    await this.turnTo(this.homeYaw);
    this.toIdle();
  }

  walkTo(target) {
    this.fadeTo(this.actions.walk, 0.3);
    return new Promise((resolve) => { this.task = { type: 'walk', target: target.clone(), resolve }; });
  }

  turnTo(yaw) {
    return new Promise((resolve) => { this.task = { type: 'turn', yaw, resolve }; });
  }

  wait(seconds, onProgress) {
    return new Promise((resolve) => {
      this.task = { type: 'wait', elapsed: 0, seconds, onProgress, resolve };
    });
  }

  // --- Temput -------------------------------------------------------------------

  // Tekee tempun. hooks.say(teksti) näyttää puhekuplan koiran pään päällä.
  async performTrick(id, hooks = {}) {
    if (this.busy) return;
    if (this.mode === 'pet') this.stopPetting();
    this.mode = 'trick';
    this.wagUntil = 0;

    if (id === 'spin') {
      // Pyörähdys: käännetään koiraa täysi kierros kävelyanimaation aikana.
      this.fadeTo(this.actions.walk, 0.2);
      if (this.actions.walk) this.actions.walk.timeScale = 1.6;
      await this.spin(Math.PI * 2, SPIN_TIME);
      if (this.actions.walk) this.actions.walk.timeScale = 1;
    } else if (id === 'speak') {
      this.fadeTo(this.actions.speak, 0.15);
      await this.wait(0.35);
      hooks.say?.('Hau!');
      await this.wait(this.clipTime(this.actions.speak) - 0.35);
    } else if (id === 'lap') {
      // Juoksukierros: laukka ympyrää pitkin takaisin kotipaikalle.
      const center = this.home.clone().add(new THREE.Vector3(-LAP_RADIUS, 0, 0));
      this.fadeTo(this.actions.walk, 0.2);
      await this.turnTo(Math.PI); // ympyrän alussa koira juoksee poispäin kamerasta
      this.fadeTo(this.actions.gallop, 0.2);
      await this.runCircle(center, LAP_RADIUS, LAP_SPEED);
      this.fadeTo(this.actions.walk, 0.3);
      await this.turnTo(this.homeYaw);
    } else if (id === 'playDead') {
      hooks.say?.('Pum!');
      this.fadeTo(this.actions.playDead, 0.2);
      await this.wait(this.clipTime(this.actions.playDead) + PLAY_DEAD_TIME);
      // Ylös noustaan liukumalla hitaasti makuulta takaisin seisoma-asentoon.
      this.fadeTo(this.actions.idle, 0.9);
      await this.wait(0.9);
      this.wagUntil = 0;
    }

    this.root.position.copy(this.home);
    this.wagUntil = Math.max(this.wagUntil, this.now + 1.2);
    this.toIdle(0.3);
  }

  // Epäonnistunut yritys: koira katsoo hämmentyneenä ylös.
  async confused(hooks = {}) {
    if (this.busy) return;
    if (this.mode === 'pet') this.stopPetting();
    this.mode = 'trick';
    hooks.say?.('?');
    this.fadeTo(this.actions.confused, 0.2);
    await this.wait(this.clipTime(this.actions.confused) + 0.4);
    this.toIdle(0.4);
  }

  clipTime(action) {
    return action ? action.getClip().duration : 0.5;
  }

  spin(angle, seconds) {
    return new Promise((resolve) => {
      this.task = { type: 'spin', speed: angle / seconds, left: angle, resolve };
    });
  }

  // Juoksee täyden ympyrän keskipisteen ympäri. Koira aloittaa ympyrän itäisimmästä pisteestä.
  runCircle(center, radius, speed) {
    return new Promise((resolve) => {
      this.task = { type: 'circle', center, radius, omega: speed / radius, angle: 0, resolve };
    });
  }

  updateTask(dt) {
    const task = this.task;
    if (!task) return;
    const root = this.root;

    const turnToward = (yaw) => {
      const diff = angleDiff(root.rotation.y, yaw);
      const step = Math.sign(diff) * Math.min(Math.abs(diff), TURN_SPEED * dt);
      root.rotation.y += step;
      return Math.abs(diff - step);
    };

    let done = false;
    if (task.type === 'walk') {
      const dx = task.target.x - root.position.x;
      const dz = task.target.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.01) {
        root.position.x = task.target.x;
        root.position.z = task.target.z;
        done = true;
      } else {
        const remaining = turnToward(Math.atan2(dx, dz));
        // Liikutaan eteenpäin vasta, kun koira katsoo suunnilleen oikeaan suuntaan.
        if (remaining < 0.8) {
          const step = Math.min(dist, WALK_SPEED * dt * (1 - remaining / 0.8 * 0.6));
          root.position.x += (dx / dist) * step;
          root.position.z += (dz / dist) * step;
        }
      }
    } else if (task.type === 'turn') {
      done = turnToward(task.yaw) < 0.01;
    } else if (task.type === 'spin') {
      const step = Math.min(task.left, task.speed * dt);
      root.rotation.y += step;
      task.left -= step;
      done = task.left <= 0;
    } else if (task.type === 'circle') {
      // Kulma kasvaa tasaisesti; paikka lasketaan ympyrän yhtälöstä ja suunta tangentista.
      task.angle = Math.min(Math.PI * 2, task.angle + task.omega * dt);
      const a = task.angle;
      root.position.set(
        task.center.x + Math.cos(a) * task.radius,
        0,
        task.center.z - Math.sin(a) * task.radius,
      );
      root.rotation.y = Math.atan2(-Math.sin(a), -Math.cos(a));
      done = task.angle >= Math.PI * 2;
    } else if (task.type === 'wait') {
      task.elapsed += dt;
      task.onProgress?.(Math.min(1, task.elapsed / task.seconds));
      done = task.elapsed >= task.seconds;
    }

    if (done) {
      this.task = null;
      task.resolve();
    }
  }

  // --- Jokaisen kuvan päivitys -------------------------------------------------

  update(dt, now) {
    if (!this.ready) return;
    this.now = now;
    this.updateTask(dt);

    // Rapsutettaessa pää pysähtyy alas niin pitkäksi aikaa kuin sormi liikkuu.
    const pet = this.actions.pet;
    if (this.mode === 'pet' && pet && this.current === pet && pet.time >= PET_HOLD_TIME) pet.paused = true;
    if (this.mode === 'pet' || this.mode === 'eat') this.wagUntil = now + 0.4;
    const eat = this.actions.eat;
    if (this.eatLooping && eat && eat.time > EAT_LOOP_END) eat.time = EAT_LOOP_START;

    this.restoreTail();
    this.mixer.update(dt);
    this.applyTailWag(now);
  }

  // Hännän heilutus koodilla: käännetään häntäluuta sivusuunnassa animaation päälle.
  restoreTail() {
    if (this._tailModified) this.tail.quaternion.copy(this._savedTailQ);
    this._tailModified = false;
  }

  applyTailWag(now) {
    if (!this.tail || now > this.wagUntil) return;
    const strength = Math.min(1, (this.wagUntil - now) / 0.4) * 0.6;
    this._savedTailQ.copy(this.tail.quaternion);
    this._tailModified = true;
    // Kierretään maailman pystyakselin ympäri, muunnettuna luun omaan koordinaatistoon.
    const parentQ = this.tail.parent.getWorldQuaternion(new THREE.Quaternion());
    const wag = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(now * 22) * strength);
    this.tail.quaternion.premultiply(parentQ).premultiply(wag).premultiply(parentQ.invert());
  }

  // --- Apufunktiot ruudulla näyttämiseen ----------------------------------------

  // Pään kohta maailmassa (sydämet nousevat tästä).
  headPosition(target = new THREE.Vector3()) {
    if (this.head) {
      this.head.getWorldPosition(target);
      target.y += this.height * 0.08;
    } else {
      target.copy(this.root.position).setY(this.height);
    }
    return target;
  }

  // Nimilapun kohta: koiran yläpuolella, ei seuraa pään heilumista.
  labelPosition(target = new THREE.Vector3()) {
    return target.copy(this.root.position).setY(this.height * 1.3);
  }
}
