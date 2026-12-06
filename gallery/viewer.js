import "./account-bridge.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const canvas = document.querySelector("canvas"),
  button = document.querySelector("button"),
  status = document.querySelector("output");
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.toneMapping = T.ACESFilmicToneMapping;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(58, 1, 0.035, 60);
scene.background = new T.Color(0xe7e2d8);
const pm = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment();
scene.environment = pm.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.65;
pm.dispose();
room.dispose();
scene.add(new T.HemisphereLight(0xfff8ee, 0xc6b8a8, 1.3));
const sun = new T.DirectionalLight(0xfff4df, 2);
sun.position.set(-4, 8, 5);
scene.add(sun);

const $ = (s) => document.querySelector(s),
  panel = $("aside"),
  ray = new T.Raycaster(),
  center = new T.Vector2(),
  probe = new T.Vector2();
const groups = [
  ["의류", "Apparel", [-0.52, 1.48, -1.38], [[1, "셔츠", "Race_jerseys"]]],
  [
    "액세서리",
    "Eyewear_and_cap",
    [0.52, 1.36, 1.82],
    [
      [2, "모자", "Running_cap_display"],
      [10, "선글라스", "Sport_wrap_frame"],
    ],
  ],
  [
    "급수 용품",
    "Hydration",
    [0.04, 1.38, 1.43],
    [
      [4, "플라스크", "Flask_and_original_stand"],
      [5, "러닝 벨트", "Adjustable_running_belt"],
    ],
  ],
  [
    "패브릭",
    "Textiles",
    [3.78, 1.48, 1.67],
    [
      [6, "타월", "30_by_80_cm_microfiber_towel"],
      [11, "헤드밴드", "50_mm_elastic_headband"],
    ],
  ],
  [
    "레이스 키트",
    "Race_kit",
    [3.46, 1.37, 1.63],
    [
      [3, "양말", "Crew_socks_display"],
      [7, "번호표 클립", "Bib_clip_display"],
      [9, "기어백", "34_x_42_cm_drawstring_sack"],
    ],
  ],
  [
    "기념품",
    "Souvenirs",
    [0.46, 1.26, -0.1],
    [
      [8, "메달", "55_mm_finisher_medal_and_ribbon"],
      [12, "스티커 팩", "Warm_ivory_release_card"],
    ],
  ],
];
const catalog = new Map(),
  targets = new Map();
let rack,
  model,
  selected = null,
  timer,
  drag,
  idx;
function first(point) {
  ray.setFromCamera(point, camera);
  return ray.intersectObject(rack, true)[0]?.object;
}
function pick() {
  camera.updateMatrixWorld();
  const direct = first(center);
  if (direct?.userData.article) return direct.userData.article;
  if (idx === 1 && !direct?.userData.displayStand) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      probe.set(
        (12 * Math.cos(a)) / canvas.clientWidth,
        (12 * Math.sin(a)) / canvas.clientHeight,
      );
      if (first(probe)?.userData.article === 10) return 10;
    }
  }
  return null;
}
function refresh() {
  renderer.render(scene, camera);
  if (!rack) return;
  const n = pick();
  if (n === selected) return;
  selected = n;
  clearTimeout(timer);
  panel.hidden = true;
  if (n)
    timer = setTimeout(() => {
      if (pick() !== n) return;
      const p = catalog.get(n);
      if (!p) return;
      $("#add").disabled = !p.stock;
      $("aside h2").textContent = p.name;
      $("aside p").textContent = p.subtitle;
      $("aside strong").textContent = money(p.price);
      $("aside small").textContent = p.description;
      panel.hidden = false;
    }, 550);
}
function aim(pt) {
  camera.lookAt(pt);
  refresh();
}
function tag(group, id) {
  group.traverse((o) => {
    if (o.isMesh) o.userData.article = id;
  });
}
function mark(id, node) {
  if (id === 2 || id === 4) {
    for (const m of node.children[0].children)
      if (m.isMesh && !m.name.startsWith("Countertop_display_disc")) tag(m, id);
  } else if (id === 3) {
    for (const k of ["Left_sock_and_last", "Right_sock_and_last"])
      for (const c of node.getObjectByName(k).children)
        if (!c.name.startsWith("Exposed_maple")) tag(c, id);
  } else if (id === 7) {
    for (let i = 1; i <= 4; i++)
      tag(node.getObjectByName("Magnetic_clip_pair_" + i), id);
  } else tag(id === 12 ? node.parent : node, id);
}
function visit(i) {
  clearTimeout(timer);
  panel.hidden = true;
  selected = null;
  idx = i;
  const [, name, eye, items] = groups[i];
  rack = model.getObjectByName(name);
  camera.position.fromArray(eye);
  $("#choices").replaceChildren();
  if (i === 1)
    rack
      .getObjectByName("Three-point_optical_display")
      .traverse((o) => (o.userData.displayStand = true));
  for (const [id, label, nodeName] of items) {
    if (!targets.has(id)) {
      const node = rack.getObjectByName(nodeName);
      mark(id, node);
      const centers = [],
        box = new T.Box3();
      rack.traverse((o) => {
        if (o.userData.article === id) {
          const part = new T.Box3().setFromObject(o, true);
          centers.push(part.getCenter(new T.Vector3()));
          box.union(part);
        }
      });
      const mid = box.getCenter(new T.Vector3());
      centers.sort(
        (a, b) => a.distanceToSquared(mid) - b.distanceToSquared(mid),
      );
      const target = [mid, ...centers].find((p) => {
        camera.lookAt(p);
        return pick() === id;
      });
      if (!target) throw Error(label);
      targets.set(id, target);
    }
    const btn = document.createElement("button");
    btn.textContent = label + " 보기";
    btn.onclick = () => aim(targets.get(id));
    $("#choices").append(btn);
  }
  aim(targets.get(items[0][0]));
}
function money(n) {
  return n.toLocaleString("ko-KR") + "원";
}

window.setLiveProducts = (items) => {
  catalog.clear();
  for (const p of items) catalog.set(parseInt(p.id.slice(-2), 16), p);
};
let loading;
let movement = 0;
function frameSize() {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
}
function gateAngle(angle) {
  const gate = model.getObjectByName("Admission_gate");
  gate.getObjectByName("LeftWing").rotation.y = angle;
  gate.getObjectByName("RightWing").rotation.y = -angle;
}
window.stopVenueMotion = () => {
  movement++;
  rack = null;
  selected = null;
  clearTimeout(timer);
  panel.hidden = true;
  if (model) gateAngle(0);
};
window.lobbyView = async () => {
  window.stopVenueMotion();
  const generation = movement;
  if (!model) {
    loading ??= init().catch((e) => {
      loading = null;
      throw e;
    });
    await loading;
  }
  if (generation !== movement) return;
  frameSize();
  gateAngle(0);
  camera.position.set(-6.75, 1.3, -0.45);
  camera.lookAt(-4.55, 0.82, -2.1);
  renderer.render(scene, camera);
};
window.enterVenue = async () => {
  const generation = movement;
  if (loading) await loading;
  if (!model || generation !== movement) return false;
  frameSize();
  let lastFrame = performance.now(),
    elapsed = 0;
  const smooth = (t) => t * t * (3 - 2 * t);
  return new Promise((resolve) => {
    function frame(now) {
      if (generation !== movement) {
        resolve(false);
        return;
      }
      elapsed += Math.min(0.3, (now - lastFrame) / 1000);
      lastFrame = now;
      const t = elapsed,
        segment = (a, b) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
      gateAngle(((segment(0.4, 1.8) - segment(5.7, 6.6)) * Math.PI) / 2);
      const pan = segment(0, 1.2),
        walk = segment(1.2, 5.85),
        finish = segment(5.85, 7.1);
      camera.position.set(
        -6.75 + 6.1 * walk + 0.13 * finish,
        1.3 + 0.21 * segment(0, 1.4),
        -0.45 - 0.93 * finish,
      );
      camera.lookAt(
        camera.position.x + 2.2 * (1 - finish),
        0.82,
        -2.1 + 1.65 * pan - 2.8 * finish,
      );
      renderer.render(scene, camera);
      if (t < 7.1) requestAnimationFrame(frame);
      else {
        resolve(true);
      }
    }
    requestAnimationFrame(frame);
  });
};
window.showStation = () => {
  frameSize();
  visit(Number($("#station").value) || 0);
};
$("#add").onclick = () => {
  if (!panel.hidden && selected && pick() === selected)
    void window.accountAdd(catalog.get(selected));
};
function turn(dx, dy) {
  const e = new T.Euler().setFromQuaternion(camera.quaternion, "YXZ");
  e.y += dx;
  e.x = T.MathUtils.clamp(e.x + dy, -1.15, 0.7);
  camera.quaternion.setFromEuler(e);
  refresh();
}
canvas.onpointerdown = (e) => {
  if (!rack) return;
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  turn((e.clientX - drag[0]) * 0.004, (e.clientY - drag[1]) * 0.004);
  drag = [e.clientX, e.clientY];
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onkeydown = (e) => {
  if (!rack || !e.key.startsWith("Arrow")) return;
  e.preventDefault();
  turn(
    (Number(e.key === "ArrowLeft") - Number(e.key === "ArrowRight")) * 0.055,
    (Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown")) * 0.055,
  );
};
new ResizeObserver(() => {
  if (!canvas.clientHeight) return;
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
  if (rack) refresh();
  else if (model) renderer.render(scene, camera);
}).observe(canvas);
async function init() {
  const r = await fetch("./store.glb.gz");
  if (!r.ok) throw Error("매장 모델");
  const bytes = await r.arrayBuffer();
  const binary =
    new Uint8Array(bytes)[0] === 31
      ? await new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
        ).arrayBuffer()
      : bytes;
  model = (await new GLTFLoader().parseAsync(binary, "")).scene;
  scene.add(model);
  model.updateMatrixWorld(true);
  groups.forEach(([name], i) => $("#station").add(new Option(name, i)));
  $("#station").onchange = (e) => visit(Number(e.target.value));
  $("#verify").disabled = false;
}
