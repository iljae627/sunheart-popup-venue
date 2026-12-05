import * as THREE from "./vendor/three/three.module.min.js";

const lookOrder = "YXZ";
const eye = 1.67;
const radius = 0.29;
const speed = 4.2;
const displayDepth = -4.9;
const tones = { green:0x235746, pale:0xeef0db, gold:0xeabe56, oak:0xb88450, wall:0xe6e5cd, trim:0x63927d };
const rackCenters = [2.15, 6.15, 10.15];
const rackTitles = ["의류·기념품", "러닝 장비", "러닝 소품"];

export const places = {
  tablet: { x:-8.5, z:1.2, label:"등록 테이블", action:"현장 등록 열기" },
  wait: { x:-5.9, z:2.8, label:"대기 구역", action:"고객 휴대폰 보기" },
  gate: { x:0, z:0, label:"입장 게이트" },
  counter: { x:8.2, z:5.7, label:"쇼핑 카운터", action:"쇼핑몰 계정 연결" },
};

function textTexture(text, background, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 840;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = "bold 68px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 420, 100, 805);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createVenue(container, { keys, onGaze, onStep }) {
  const renderer = new THREE.WebGLRenderer({ antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  renderer.setClearColor(0xe8e5d4);
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 46);
  camera.position.set(-8.5, eye, 6.4);
  camera.rotation.order = lookOrder;
  const resize = new ResizeObserver(([{ contentRect }]) => {
    if (!contentRect.width || !contentRect.height) return;
    renderer.setSize(contentRect.width, contentRect.height, false);
    camera.aspect = contentRect.width / contentRect.height;
    camera.updateProjectionMatrix();
  });
  resize.observe(container);

  scene.add(new THREE.HemisphereLight(0xfff4dd, 0x7c8275, 2.15));
  const lamp = new THREE.DirectionalLight(0xffead3, 2.0);
  lamp.position.set(-4, 8, 7);
  scene.add(lamp);
  const fill = new THREE.DirectionalLight(0xdcecf4, .8);
  fill.position.set(9, 7, -10);
  scene.add(fill);

  const materials = new Map();
  const obstacles = [];
  const surfaces = [];
  const merchandise = new THREE.Group();
  const productSurfaces = [];
  scene.add(merchandise);

  function box(x, y, z, w, h, d, color, solid = false, parent = scene) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness:.82 }));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), materials.get(color));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    if (solid) obstacles.push({ x, z, w, d });
    if (parent === scene) surfaces.push(mesh);
    return mesh;
  }
  function panel(texture, x, y, z, w, h, rotation = 0, parent = scene) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), new THREE.MeshBasicMaterial({ map:texture, side:THREE.DoubleSide }));
    mesh.position.set(x,y,z);
    mesh.rotation.y = rotation;
    parent.add(mesh);
    return mesh;
  }
  const label = (text, x, y, z, w, rotation = 0) =>
    panel(textTexture(text, "#214f3d", "#fff5cc"), x,y,z,w,.43,rotation);

  box(0,-.12,0,25,.19,18,0xd8c19e);
  box(6,-.025,0,12,.045,17.6,0xb9c9ad);
  const grid = new THREE.GridHelper(25, 25, 0x947e62, 0xaaa68e);
  grid.scale.z = .71;
  grid.position.y = .002;
  grid.material.transparent = true;
  grid.material.opacity = .40;
  scene.add(grid);
  for (const z of [-8.85, 8.85]) {
    box(0,1.65,z,25,3.3,.27,tones.wall,true);
    box(0,.17,z,25,.35,.32,tones.green);
  }
  for (const x of [-12.35, 12.35]) {
    box(x,1.65,0,.26,3.3,18,tones.wall,true);
    box(x,.17,0,.34,.35,18,tones.green);
  }

  for (const z of [-5.34, 5.34]) {
    box(0,1.58,z,.28,3.16,7.1,tones.green,true);
    box(-.16,2.4,z,.03,.08,7.1,tones.gold);
  }
  box(0,2.8,0,.45,.74,3.55,tones.green);
  label("입장 게이트", -.26, 2.88, 0, 2.75, -Math.PI/2);
  label("피니시 라인 매장", .26, 2.88, 0, 2.75, Math.PI/2);
  const gateLeft = box(0,1.15,-.86,.13,2.3,1.72,tones.gold);
  const gateRight = box(0,1.15,.86,.13,2.3,1.72,tones.gold);
  const gateLight = new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.85),
    new THREE.MeshBasicMaterial({ color:0xffbb43 }));
  gateLight.position.set(0,2.45,0);
  scene.add(gateLight);

  const textureLoader = new THREE.TextureLoader();
  const loadTexture = (url) => textureLoader.loadAsync(url).then((texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  });

  box(-8.5,.52,-.15,2.7,1.04,.95,tones.oak,true);
  box(-8.5,1.08,-.15,2.85,.12,1.04,tones.pale);
  box(-8.5,1.24,-.03,.55,.26,.36,tones.green);
  label("현장 등록", -8.5,2.03,-.42,2.6);
  label("대기 구역", -5.9,1.95,3.85,2.1);
  box(-5.9,.31,4.35,2.6,.52,.64,tones.oak,true);
  box(-5.9,.64,4.61,2.6,.46,.12,tones.trim);
  box(-10.9,.53,-3.35,1.8,1,1.35,tones.trim,true);
  label("운영석", -10.9,1.85,-3.7,1.8);
  label("피니시 라인 팝업", -7.3,2.46,-8.69,5.0);
  void loadTexture("./assets/mascot.webp").then((map) => {
    panel(map,-7.3,1.32,-8.67,1.38,1.38);
    panel(map,10.05,2.08,8.69,1.16,1.16,Math.PI);
  }).catch(() => {});

  for (const [index, x] of rackCenters.entries()) {
    box(x,1.12,displayDepth-.46,3.55,2.24,.14,tones.green);
    box(x,.23,displayDepth,3.55,.46,.98,tones.oak,true);
    box(x,.91,displayDepth,3.55,.105,.98,tones.oak);
    box(x,1.74,displayDepth,3.55,.105,.98,tones.oak);
    for (const side of [-1,1]) box(x+side*1.72,1.12,displayDepth,.12,2.24,.98,tones.trim);
    label(rackTitles[index],x,2.64,displayDepth+.45,2.65);
  }
  box(8.2,.55,7,4.1,1.1,1.22,tones.green,true);
  box(8.2,1.12,7,4.25,.11,1.32,tones.oak);
  box(8.5,1.35,6.8,.7,.37,.26,tones.pale);
  label("쇼핑 카운터",8.2,2.17,7.48,3.4,Math.PI);
  label("상품을 바라보세요",6.15,2.92,-8.69,4.5);
  for (const x of [-9,-5,3,7,11]) {
    box(x,3.12,-1.5,2.1,.095,.28,0xffebb0);
    box(x,3.12,4.2,2.1,.095,.28,0xffebb0);
  }

  let gateOpen = false;
  let productsVersion = 0;
  let drag = null;
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector2();
  const direction = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0,1,0);
  const movement = new THREE.Vector3();
  let gazeTarget = null;
  let gazeSince = 0;
  let shownProduct = null;

  function setProducts(products) {
    const version = ++productsVersion;
    merchandise.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      if (object.material.isMeshBasicMaterial) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
    merchandise.clear();
    productSurfaces.length = 0;
    gazeTarget = null;
    if (shownProduct) onGaze(null);
    shownProduct = null;
    for (const [index, product] of products.entries()) {
      const column = index % 6;
      const layer = Math.floor(index / 6);
      const x = rackCenters[Math.floor(column/2)] + (column % 2 === 0 ? -.84 : .84);
      const y = layer === 0 ? 1.29 : 2.12;
      const z = displayDepth+.31;
      const packageBox = box(x,y,z,.98,.68,.21,tones.pale,false,merchandise);
      packageBox.userData.product = product;
      productSurfaces.push(packageBox);
      const title = panel(textTexture(product.name, "#fbf1c7", "#1e4d3b"),x,y-.253,z+.107,.92,.155,0,merchandise);
      title.userData.product = product;
      productSurfaces.push(title);
      if (product.image) void loadTexture(product.image).then((map) => {
        if (version !== productsVersion) {
          map.dispose();
          return;
        }
        const face = panel(map,x,y+.063,z+.11,.92,.50,0,merchandise);
        face.userData.product = product;
        productSurfaces.push(face);
      }).catch(() => {});
    }
  }
  function setGate(open) {
    gateOpen = open;
    gateLight.material.color.setHex(open ? 0x78ffad : 0xffbb43);
    if (!open && camera.position.x >= -radius) camera.position.set(-1.1, eye, 0);
  }
  function canMove(x,z) {
    const overlaps = (box) => Math.abs(x-box.x) < box.w/2+radius && Math.abs(z-box.z) < box.d/2+radius;
    return x > -12 && x < 12 && z > -8.5 && z < 8.5 && !obstacles.some(overlaps)
      && (gateOpen || !overlaps({ x:0, z:0, w:.26, d:3.5 }));
  }
  function turn(dx,dy) {
    camera.rotation.y -= dx;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x-dy,-1.15,1.15);
  }

  document.addEventListener("mousemove", (event) => {
    if (document.pointerLockElement === container) turn(event.movementX * .0024,event.movementY * .0024);
  });
  container.addEventListener("pointerdown", (event) => {
    container.focus({ preventScroll:true });
    if (document.pointerLockElement === container) return;
    drag = { x:event.clientX, y:event.clientY, id:event.pointerId };
    container.setPointerCapture(event.pointerId);
  });
  container.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    turn((event.clientX-drag.x)*.007,(event.clientY-drag.y)*.007);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  container.addEventListener("lostpointercapture", () => { drag = null; });

  let last = 0;
  const intersections = [];
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now-last)/1000,.04);
    last = now;
    const yaw = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    const pitch = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));
    if (yaw || pitch) turn(yaw*1.65*dt,pitch*1.22*dt);
    const forward = Number(keys.has("w"))-Number(keys.has("s"));
    const stride = Number(keys.has("d"))-Number(keys.has("a"));
    if (forward || stride) {
      camera.getWorldDirection(direction);
      direction.y = 0;
      direction.normalize();
      right.crossVectors(direction,up);
      movement.copy(direction).multiplyScalar(forward).addScaledVector(right,stride).normalize().multiplyScalar(dt*speed);
      if (canMove(camera.position.x+movement.x,camera.position.z)) camera.position.x += movement.x;
      if (canMove(camera.position.x,camera.position.z+movement.z)) camera.position.z += movement.z;
    }
    const slide = gateOpen ? 2.58 : .86;
    gateLeft.position.z = THREE.MathUtils.lerp(gateLeft.position.z,-slide,.12);
    gateRight.position.z = -gateLeft.position.z;
    onStep(camera.position.x,camera.position.z);
    renderer.render(scene,camera);
    if (camera.position.x <= radius || !productSurfaces.length || !gateOpen) return;
    ray.setFromCamera(center,camera);
    ray.far = 5.2;
    intersections.length = 0;
    ray.intersectObjects(surfaces,false,intersections);
    ray.intersectObjects(productSurfaces,false,intersections);
    const product = intersections[0]?.object.userData.product ?? null;
    if (gazeTarget !== product) {
      gazeTarget = product;
      gazeSince = now;
    }
    if (shownProduct !== gazeTarget && now-gazeSince >= (gazeTarget ? 300 : 440)) {
      shownProduct = gazeTarget;
      onGaze(shownProduct);
    }
  });
  return { setGate, setProducts };
}
