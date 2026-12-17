// Piha: nurmikko, aita, puut, koirankoppi, pilvet ja ruokakuppi.
// Kaikki on tehty Three.js:n perusmuodoista, joten erillisiä mallitiedostoja ei tarvita.

import * as THREE from 'three';

export function flat(color) {
  // flatShading tekee jokaisesta kolmiosta tasavärisen: siitä tulee "low poly" -ilme.
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });
}

export function buildYard() {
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
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.08), fenceMat);
    post.position.set(Math.cos(a) * 6, 0.45, Math.sin(a) * 6);
    post.rotation.y = -a + Math.PI / 2;
    post.castShadow = true;
    yard.add(post);
  }
  for (const h of [0.3, 0.7]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(6, 0.035, 4, 40, Math.PI * 0.9), fenceMat);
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

  const bowl = createBowl();
  yard.add(bowl.group);

  return { yard, clouds, bowl };
}

// Ruokakuppi, jossa on nappuloita. fill() täyttää kupin, setFoodLeft(0…1) vähentää ruokaa.
function createBowl() {
  const group = new THREE.Group();

  // Kuppi on "sorvattu" muoto: LatheGeometry pyöräyttää profiiliviivan akselin ympäri.
  const profile = [
    [0.0, 0.0], [0.17, 0.0], [0.2, 0.02], [0.23, 0.1], [0.21, 0.1], [0.17, 0.03], [0.0, 0.03],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bowlMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 14), flat(0x3b7dd8));
  bowlMesh.castShadow = true;
  bowlMesh.receiveShadow = true;
  group.add(bowlMesh);

  // Nappulat: pieniä ruskeita monitahokkaita kasana kupin pohjalla.
  const kibbleMat = flat(0x9c5b2e);
  const kibbleGeo = new THREE.DodecahedronGeometry(0.028, 0);
  const pieces = [];
  for (let i = 0; i < 22; i++) {
    const piece = new THREE.Mesh(kibbleGeo, kibbleMat);
    const a = i * 2.4, r = 0.03 + (i % 7) * 0.018;
    piece.position.set(Math.cos(a) * r, 0.05 + (i > 14 ? 0.03 : 0), Math.sin(a) * r);
    piece.rotation.set(i, i * 2, i * 3);
    piece.visible = false;
    group.add(piece);
    pieces.push(piece);
  }

  group.position.set(0.3, 0, 1.05);

  return {
    group,
    fill() { pieces.forEach((p) => { p.visible = true; }); },
    setFoodLeft(fraction) {
      const count = Math.round(pieces.length * Math.max(0, Math.min(1, fraction)));
      pieces.forEach((p, i) => { p.visible = i < count; });
    },
  };
}
