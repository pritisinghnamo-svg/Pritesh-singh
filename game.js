import * as THREE from "three";

const wrap = document.querySelector("#scene-wrap");
const loading = document.querySelector("#scene-loading");
const eventSelect = document.querySelector("#tournament");
const bowlButton = document.querySelector("#bowl-button");
const shotButtons = [...document.querySelectorAll(".shot-button")];
const toast = document.querySelector("#toast");
const commentary = document.querySelector("#commentary");
const timingHint = document.querySelector("#timing-hint");
const scoreNode = document.querySelector("#score");
const oversNode = document.querySelector("#overs");
const rateNode = document.querySelector("#run-rate");
const remainingNode = document.querySelector("#balls-remaining");
const eventNode = document.querySelector("#match-event");
const modeButtons = [...document.querySelectorAll(".mode-card")];
let selectedMode = "Quick Match";
modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    modeButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    selectedMode = button.dataset.mode;
    eventNode.textContent = `${eventSelect.value} · ${selectedMode.toUpperCase()}`;
  });
});

const scene = new THREE.Scene();
scene.background = new THREE.Color("#91b9d1");
scene.fog = new THREE.Fog("#91b9d1", 36, 82);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 130);
camera.position.set(0, 10.5, 28);
camera.lookAt(0, 2.2, 0);

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
} catch (error) {
  loading.textContent = "Is device par WebGL 3D support nahi mil raha.";
  console.error("Could not create the WebGL renderer:", error);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute("aria-label", "Interactive 3D cricket stadium");
  wrap.prepend(renderer.domElement);
}

scene.add(new THREE.HemisphereLight("#e7f2ff", "#38503c", 2.1));
const sunlight = new THREE.DirectionalLight("#fff1d2", 3);
sunlight.position.set(-8, 18, 12);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(1024, 1024);
scene.add(sunlight);

const material = (color, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function addMesh(geometry, mat, position, parent = scene) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeStadium() {
  const grass = material("#397a3d");
  const darkGrass = material("#33713a");
  const turf = addMesh(new THREE.CylinderGeometry(18.5, 18.5, 0.25, 96), grass, [0, -0.15, 0]);
  turf.receiveShadow = true;

  for (let radius = 4; radius < 18; radius += 2.25) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 1.1, 96),
      darkGrass
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.015;
    scene.add(ring);
  }

  const boundary = new THREE.Mesh(
    new THREE.TorusGeometry(17.2, 0.09, 6, 112),
    material("#e4e6d8", 0.4)
  );
  boundary.rotation.x = Math.PI / 2;
  boundary.position.y = 0.01;
  scene.add(boundary);

  const pitch = addMesh(new THREE.BoxGeometry(2.6, 0.15, 15), material("#ad946b"), [0, 0.02, 0]);
  pitch.receiveShadow = true;
  const creaseMat = material("#faf3dd", 0.6);
  for (const z of [-6.25, 6.25]) {
    const crease = addMesh(new THREE.BoxGeometry(3.2, 0.03, 0.08), creaseMat, [0, 0.12, z]);
    crease.castShadow = false;
  }

  const standMaterials = ["#667b4c", "#8d814b", "#586c48", "#9d704c", "#486b62"].map((c) => material(c));
  for (let row = 0; row < 7; row += 1) {
    const radius = 21.3 + row * 0.95;
    const band = addMesh(
      new THREE.CylinderGeometry(radius + 0.4, radius, 0.9, 72, 1, true),
      material(row % 2 ? "#52674b" : "#6b7650"),
      [0, 1 + row * 0.72, 0]
    );
    band.castShadow = false;
    const seatGeometry = new THREE.BoxGeometry(0.32, 0.24, 0.3);
    const seats = new THREE.InstancedMesh(seatGeometry, standMaterials[0], 24 * 5);
    const dummy = new THREE.Object3D();
    const seatColors = standMaterials.map((m) => m.color);
    let index = 0;
    for (let angleIndex = 0; angleIndex < 24; angleIndex += 1) {
      const angle = angleIndex / 24 * Math.PI * 2;
      for (let seatRow = 0; seatRow < 5; seatRow += 1) {
        const seatRadius = radius + 0.8 + seatRow * 0.16;
        dummy.position.set(Math.sin(angle) * seatRadius, 1.45 + row * 0.72 + seatRow * 0.28, Math.cos(angle) * seatRadius);
        dummy.rotation.set(0, angle, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        seats.setMatrixAt(index, dummy.matrix);
        seats.setColorAt(index, seatColors[(angleIndex * 3 + seatRow + row) % seatColors.length]);
        index += 1;
      }
    }
    seats.instanceMatrix.needsUpdate = true;
    scene.add(seats);
  }

  const roof = addMesh(
    new THREE.CylinderGeometry(29.8, 28.5, 0.65, 72, 1, true),
    material("#384c3f", 0.65, 0.1),
    [0, 8.6, 0]
  );
  roof.castShadow = false;

  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const pole = addMesh(new THREE.CylinderGeometry(0.09, 0.14, 8, 8), material("#d2d1bd", 0.55), [Math.cos(angle) * 20.5, 4, Math.sin(angle) * 20.5]);
    pole.castShadow = false;
  }

  const floodlightMat = new THREE.MeshBasicMaterial({ color: "#fff2be" });
  for (const x of [-1, 1]) {
    const mast = addMesh(new THREE.CylinderGeometry(0.12, 0.22, 16, 8), material("#d6d4c2", 0.45), [x * 23, 8, -8]);
    mast.castShadow = false;
    const lamp = addMesh(new THREE.BoxGeometry(1.7, 0.3, 0.4), floodlightMat, [x * 23, 16, -8]);
    lamp.castShadow = false;
  }
}

function createWicket(z) {
  const wood = material("#f1e7c7", 0.65);
  for (let x = -0.22; x <= 0.23; x += 0.22) {
    addMesh(new THREE.CylinderGeometry(0.045, 0.05, 0.9, 8), wood, [x, 0.58, z]);
  }
  const bail = addMesh(new THREE.BoxGeometry(0.56, 0.07, 0.11), wood, [0, 1.03, z]);
  bail.castShadow = false;
}

function addLimb(parent, start, end, radius, mat) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.76, radius, direction.length(), 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function createPlayer(x, z, shirtColor, isBatter) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  const shirt = material(shirtColor, 0.72);
  const trousers = material("#263d32");
  const skin = material("#b87b59");
  const helmet = material(isBatter ? "#253f35" : "#202a26");
  addMesh(new THREE.CapsuleGeometry(0.37, 0.92, 4, 8), shirt, [0, 1.55, 0], group);
  addMesh(new THREE.SphereGeometry(0.26, 12, 10), skin, [0, 2.35, 0], group);
  addMesh(new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), helmet, [0, 2.44, 0], group);
  addLimb(group, [-0.17, 1.1, 0], [-0.22, 0.2, -0.04], 0.17, trousers);
  addLimb(group, [0.17, 1.1, 0], [0.22, 0.2, 0.04], 0.17, trousers);
  addLimb(group, [-0.34, 1.86, 0], [-0.47, 1.4, -0.2], 0.11, shirt);
  addLimb(group, [0.34, 1.86, 0], [0.42, 1.4, 0.22], 0.11, shirt);
  addMesh(new THREE.SphereGeometry(0.12, 8, 8), skin, [-0.47, 1.4, -0.2], group);
  addMesh(new THREE.SphereGeometry(0.12, 8, 8), skin, [0.42, 1.4, 0.22], group);
  if (isBatter) {
    const bat = new THREE.Group();
    bat.position.set(0.43, 1.34, 0.35);
    bat.rotation.z = -0.25;
    group.add(bat);
    addMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 8), material("#3f3028"), [0, 0.28, 0], bat);
    addMesh(new THREE.BoxGeometry(0.18, 1.05, 0.12), material("#d8bd83"), [0, 0.96, 0], bat);
    group.userData.bat = bat;
  }
  return group;
}

makeStadium();
createWicket(-6.3);
createWicket(6.3);
const bowler = createPlayer(0, -10.3, "#e1e6df", false);
const batter = createPlayer(0.2, 7.3, "#dce7dc", true);
batter.rotation.y = Math.PI;

const ball = addMesh(
  new THREE.SphereGeometry(0.19, 16, 12),
  material("#cf4335", 0.42),
  [0, 1.6, -9.5]
);
const seam = new THREE.Mesh(
  new THREE.TorusGeometry(0.13, 0.012, 5, 20),
  material("#f4d8c0", 0.55)
);
seam.rotation.set(0.7, 0.5, 0);
ball.add(seam);

const stadiumFloor = addMesh(new THREE.PlaneGeometry(200, 200), material("#355b40"), [0, -0.3, 0]);
stadiumFloor.rotation.x = -Math.PI / 2;
stadiumFloor.receiveShadow = true;

let match = { runs: 0, wickets: 0, balls: 0 };
let phase = "ready";
let delivery = null;
let toastTimer;
let lastFrame = 0;

function resize() {
  if (!renderer) return;
  const width = Math.max(1, wrap.clientWidth);
  const height = Math.max(1, wrap.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function renderLoop(time) {
  requestAnimationFrame(renderLoop);
  const seconds = time * 0.001;
  bowler.position.y = Math.sin(seconds * 2.1) * 0.025;
  batter.position.y = Math.sin(seconds * 1.7 + 1) * 0.018;
  if (delivery) {
    const progress = Math.min(1, (time - delivery.start) / delivery.duration);
    const eased = progress * progress * (3 - 2 * progress);
    ball.position.set(
      0.16 * Math.sin(progress * Math.PI),
      1.35 + Math.sin(progress * Math.PI) * 1.7,
      -9.5 + eased * 15.1
    );
    ball.rotation.x += 0.16;
    if (progress === 1) delivery = null;
  }
  if (renderer && time - lastFrame > 30) {
    renderer.render(scene, camera);
    lastFrame = time;
  }
}
requestAnimationFrame(renderLoop);
if (renderer) {
  resize();
  new ResizeObserver(resize).observe(wrap);
  loading.classList.add("done");
}

const outcomes = {
  defend: [[0, 72], [1, 25], ["w", 3]],
  drive: [[0, 20], [1, 38], [2, 20], [3, 4], [4, 15], [6, 1], ["w", 2]],
  loft: [[0, 14], [1, 18], [2, 20], [3, 4], [4, 21], [6, 13], ["w", 10]],
  sweep: [[0, 22], [1, 39], [2, 20], [3, 2], [4, 12], [6, 1], ["w", 4]]
};

function setShotsEnabled(enabled) {
  shotButtons.forEach((button) => { button.disabled = !enabled; });
}

function updateScore() {
  scoreNode.textContent = `${match.runs}/${match.wickets}`;
  oversNode.textContent = `${Math.floor(match.balls / 6)}.${match.balls % 6} ओवर`;
  rateNode.textContent = `रन रेट ${(match.balls ? match.runs / (match.balls / 6) : 0).toFixed(2)}`;
  remainingNode.textContent = `${12 - match.balls} गेंद · ${3 - match.wickets} विकेट`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}

function bowl() {
  if (!renderer || phase !== "ready") return;
  phase = "flight";
  bowlButton.disabled = true;
  setShotsEnabled(false);
  commentary.textContent = "गेंदबाज़ ने गेंद फेंकी…";
  timingHint.textContent = "गेंद का इंतज़ार करें";
  delivery = { start: performance.now(), duration: 1100 };
  window.setTimeout(() => {
    if (phase !== "flight") return;
    phase = "shot";
    setShotsEnabled(true);
    commentary.textContent = "अब शॉट खेलें!";
    timingHint.textContent = "टाइमिंग विंडो खुली है";
    window.setTimeout(() => settle("defend", true), 850);
  }, 460);
}

function settle(shot, timedOut = false) {
  if (phase !== "shot") return;
  phase = "result";
  setShotsEnabled(false);
  const roll = Math.random() * 100;
  let total = 0;
  let result = 0;
  for (const [value, weight] of outcomes[shot]) {
    total += weight;
    if (roll < total) {
      result = value;
      break;
    }
  }
  match.balls += 1;
  let message;
  if (result === "w") {
    match.wickets += 1;
    message = "आउट! विकेट गिरा";
  } else {
    match.runs += result;
    message = result === 0 ? (timedOut ? "शॉट का मौका छूटा · डॉट बॉल" : "अच्छी गेंद, कोई रन नहीं")
      : result === 4 ? "चौका! शानदार शॉट"
        : result === 6 ? "छक्का! गेंद बाउंड्री पार"
          : `${result} रन`;
  }
  const bat = batter.userData.bat;
  bat.rotation.z = -1.5;
  window.setTimeout(() => { bat.rotation.z = -0.25; }, 300);
  ball.position.set(0, 1.5, 6.1);
  commentary.textContent = message;
  timingHint.textContent = `शॉट: ${{ defend: "डिफेंड", drive: "ड्राइव", loft: "लॉफ्ट", sweep: "स्वीप" }[shot]}`;
  updateScore();
  showToast(message);

  if (match.balls >= 12 || match.wickets >= 3) {
    phase = "finished";
    bowlButton.textContent = "पारी समाप्त";
    document.querySelector("#balls-remaining").textContent = `पारी समाप्त · ${Math.floor(match.balls / 6)}.${match.balls % 6} ओवर`;
    showToast(`${match.runs}/${match.wickets} · पारी समाप्त`);
    return;
  }

  window.setTimeout(() => {
    if (phase !== "result") return;
    phase = "ready";
    bowlButton.disabled = false;
    commentary.textContent = "अगली गेंद के लिए तैयार";
    timingHint.textContent = "गेंद डालें और शॉट खेलें";
    ball.position.set(0, 1.6, -9.5);
  }, 750);
}

eventSelect.addEventListener("change", () => {
  eventNode.textContent = `${eventSelect.value} · ${selectedMode.toUpperCase()}`;
});
bowlButton.addEventListener("click", bowl);
shotButtons.forEach((button) => {
  button.disabled = true;
  button.addEventListener("click", () => settle(button.dataset.shot));
});
window.addEventListener("resize", resize);

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Could not enable offline support:", error);
    });
  });
}
