import * as THREE from "./vendor/three/three.module.min.js";
import { buildInterior } from "./interior.js";

const lookOrder = "YXZ";
const eye = 1.67;
const radius = 0.29;
const speed = 4.2;
const displayDepth = -4.9;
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
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:"high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.55));
  renderer.setClearColor(0x273345);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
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

  scene.fog=new THREE.FogExp2(0x5e7186,.018);
  scene.add(new THREE.HemisphereLight(0xffeee1,0x888279,1.55));
  const lamp=new THREE.DirectionalLight(0xcbe3ff,2.25);
  lamp.position.set(13,6,5);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(1024,1024);
  lamp.shadow.camera.left=-17;
  lamp.shadow.camera.right=17;
  lamp.shadow.camera.top=12;
  lamp.shadow.camera.bottom=-12;
  lamp.shadow.camera.far=46;
  lamp.shadow.normalBias=.045;
  lamp.shadow.bias=-.0001;
  scene.add(lamp);
  const fill=new THREE.DirectionalLight(0xffdab0,.55);
  fill.position.set(-6,5,-4);
  scene.add(fill);

  const merchandise=new THREE.Group();
  const productSurfaces=[];
  scene.add(merchandise);
  function panel(texture, x,y,z,w,h,rotation=0,parent=scene) {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
      new THREE.MeshBasicMaterial({map:texture,toneMapped:false,side:THREE.DoubleSide}));
    mesh.position.set(x,y,z);
    mesh.rotation.y=rotation;
    parent.add(mesh);
    return mesh;
  }
  const label=(text,x,y,z,w,rotation)=>
    panel(textTexture(text,"#26362f","#f0e5cf"),x,y,z,w,.34,rotation);
  const textureLoader=new THREE.TextureLoader();
  const loadTexture=(url)=>textureLoader.loadAsync(url).then((texture)=>{
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
    return texture;
  });
  const { obstacles,occluders,gateLeft,gateRight,gateLight,packaging }=
    buildInterior(scene,renderer,label,loadTexture,{ rackCenters,rackTitles,displayDepth });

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
      const packageBox=new THREE.Mesh(new THREE.BoxGeometry(.89,.696,.215),packaging);
      packageBox.position.set(x,y,z);
      packageBox.castShadow=true;
      packageBox.receiveShadow=true;
      merchandise.add(packageBox);
      packageBox.userData.product = product;
      productSurfaces.push(packageBox);
      const title = panel(textTexture(product.name, "#e7decc", "#202d25"),x,y-.268,z+.110,.866,.133,0,merchandise);
      const price = panel(textTexture(product.price.toLocaleString("ko-KR") + "원", "#ceaf75", "#222a24"),
        x+.295,y+.267,z+.112,.25,.086,0,merchandise);
      price.userData.product = product;
      productSurfaces.push(price);
      title.userData.product = product;
      productSurfaces.push(title);
      if (product.image) void loadTexture(product.image).then((map) => {
        if (version !== productsVersion) {
          map.dispose();
          return;
        }
        const photoAspect = map.image.width / map.image.height;
        const height = Math.min(.505,.84/photoAspect);
        const face = panel(map,x,y+.035,z+.112,height*photoAspect,height,0,merchandise);
        face.userData.product = product;
        productSurfaces.push(face);
      }).catch(() => {});
    }
    renderer.shadowMap.needsUpdate=true;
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
  let cadence = 0;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const intersections = [];
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now-last)/1000,.04);
    last = now;
    const yaw = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    const pitch = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));
    if (yaw || pitch) turn(yaw*1.65*dt,pitch*1.22*dt);
    const forward = Number(keys.has("w"))-Number(keys.has("s"));
    const stride = Number(keys.has("d"))-Number(keys.has("a"));
    const previousX=camera.position.x;
    const previousZ=camera.position.z;
    if (forward || stride) {
      camera.getWorldDirection(direction);
      direction.y = 0;
      direction.normalize();
      right.crossVectors(direction,up);
      movement.copy(direction).multiplyScalar(forward).addScaledVector(right,stride).normalize().multiplyScalar(dt*speed);
      if (canMove(camera.position.x+movement.x,camera.position.z)) camera.position.x += movement.x;
      if (canMove(camera.position.x,camera.position.z+movement.z)) camera.position.z += movement.z;
    }
    const walked=Math.hypot(camera.position.x-previousX,camera.position.z-previousZ);
    if (!reducedMotion) {
      cadence += walked*5.5;
      camera.position.y=THREE.MathUtils.lerp(camera.position.y,eye+(walked>.001?Math.sin(cadence)*.023:0),.24);
    }
    const slide = gateOpen ? 2.58 : .86;
    gateLeft.position.z = THREE.MathUtils.damp(gateLeft.position.z,-slide,7.5,dt);
    gateRight.position.z = -gateLeft.position.z;
    onStep(camera.position.x,camera.position.z);
    renderer.render(scene,camera);
    if (camera.position.x <= radius || !productSurfaces.length || !gateOpen) return;
    ray.setFromCamera(center,camera);
    ray.far = 5.2;
    intersections.length = 0;
    ray.intersectObjects(occluders,false,intersections);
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
