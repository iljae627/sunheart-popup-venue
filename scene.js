import * as THREE from "./vendor/three/three.module.min.js";
import { createProductModel } from "./product-models.js";
import { buildInterior } from "./interior.js";

const lookOrder = "YXZ";
const eye = 1.67;
const radius = 0.29;
const speed = 4.2;
const displayDepth = -4.9;
const rackCenters = [2.15, 6.15, 10.15];
const rackTitles = ["레이스웨어", "러닝 장비", "레이스 소품"];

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
  // A softbox reflection environment gives metal rims and curved lenses a highlight
  // even when their surface normals turn away from the direct fixtures.
  const studio=new THREE.Scene();
  studio.background=new THREE.Color(0x676d79);
  for (const [x,y,z,width,height] of [[4,2,2,3,1],[-3,4,-2,5,2],[0,5,1,4,1]]) {
    const lightCard=new THREE.Mesh(new THREE.PlaneGeometry(width,height),
      new THREE.MeshBasicMaterial({color:new THREE.Color(3.1,3.1,3.1),side:THREE.DoubleSide}));
    lightCard.position.set(x,y,z); lightCard.lookAt(0,0,0); studio.add(lightCard);
  }
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(studio,.035).texture;
  scene.environmentIntensity=.48;
  studio.children.forEach(({geometry,material})=>{geometry.dispose();material.dispose();});
  pmrem.dispose();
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
  const { obstacles,occluders,gateLeft,gateRight,gateLight }=
    buildInterior(scene,renderer,label,{ rackCenters,rackTitles,displayDepth });

  let gateOpen = false;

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
    // IDs define the exhibition layout independently of stock and API sort order.
    const bays = [[1,2,3,9],[4,5,6,10],[7,12,8,11]];
    for (const product of products) {
      const model = createProductModel(product.id);
      if (!model) continue;
      const number = parseInt(product.id.slice(-2),16);
      const bay = bays.findIndex((slots)=>slots.includes(number));
      const slot = bays[bay].indexOf(number);
      const raised = slot >= 2;
      const x = rackCenters[bay] + (slot%2 ? .78 : -.78);
      const y = raised ? 1.48 : .96;
      const z = displayDepth + (raised ? -.48 : .39);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      // Give small accessories a readable exhibition scale and preserve their proportions.
      const scale = Math.min(1.19/size.x,.81/size.y,.68/size.z);
      model.scale.setScalar(scale);
      model.rotation.y = slot%2 ? -.24 : .23;
      model.position.set(x,y-bounds.min.y*scale,z);
      model.traverse((part)=>{
        if (!part.isMesh) return;
        part.userData.product=product;
        productSurfaces.push(part);
      });
      merchandise.add(model);
      const name=product.name.replace(/^피니시 라인 /,"");
      const tag=panel(textTexture(name+"   "+product.price.toLocaleString("ko-KR")+"원","#edece6","#171e29"),
        x,y-.069,z+.435,1.15,.14,0,merchandise);
      tag.userData.product=product;
      productSurfaces.push(tag);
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
    if (camera.position.x <= radius || !productSurfaces.length || !gateOpen) {
      gazeTarget=null;
      if (shownProduct) {shownProduct=null;onGaze(null);}
      return;
    }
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
