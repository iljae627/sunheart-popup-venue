import * as THREE from "./vendor/three/three.module.min.js";

const unitBox = new THREE.BoxGeometry(1,1,1);
const unitPlane = new THREE.PlaneGeometry(1,1);
const material = (color, roughness = .67, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const luminous = (color) => new THREE.MeshBasicMaterial({ color, toneMapped:false });

export function buildInterior(scene, renderer, label, { rackCenters, rackTitles, displayDepth }) {
  const loader = new THREE.TextureLoader();
  function map(name, u,v, normal = false) {
    const texture = loader.load("./assets/materials/" + name + ".jpg");
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(u,v);
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(),8);
    if (!normal) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const floor = new THREE.MeshStandardMaterial({
    map:map("stone-color",8,6), normalMap:map("stone-normal",8,6,true),
    color:0xc8cbd0, roughness:.42, normalScale:new THREE.Vector2(.42,.42),
  });
  const plaster = new THREE.MeshStandardMaterial({ map:map("plaster-color",3,1), color:0xc0b8a7, roughness:.92 });
  const oak = new THREE.MeshStandardMaterial({
    map:map("oak-color",1,.8), normalMap:map("oak-normal",1,.8,true),
    color:0xc2b4a3, roughness:.46, normalScale:new THREE.Vector2(.34,.34),
  });
  const enamelBlue=material(0x213cb4,.43);
  const green = material(0x202d59);
  const felt = material(0x545d51,.98);
  const metal = material(0x303632,.40,.50);
  const bronze = material(0xa78652,.34,.43);
  const pale = material(0xc8beaa,.54);
  const rubber = material(0x202723,.92);
  const gypsum = material(0xa1a39d,.88);
  const glass = new THREE.MeshPhysicalMaterial({
    color:0xaed9dd, roughness:.20, metalness:.08, transparent:true, opacity:.20,
    depthWrite:false, clearcoat:1, clearcoatRoughness:.20,
  });
  const warmLight = luminous(0xffd8a0);
  const daylight = luminous(0xc2e2f0);
  const batches = new Map();
  const form = new THREE.Object3D();
  const obstacles = [];
  const occluders = [];

  function part(x,y,z,w,h,d,finish) {
    if (!batches.has(finish)) batches.set(finish,[]);
    form.position.set(x,y,z);
    form.scale.set(w,h,d);
    form.updateMatrix();
    batches.get(finish).push(form.matrix.clone());
  }
  function obstacle(x,z,w,d) {
    obstacles.push({ x,z,w,d });
  }
  function object(x,y,z,w,h,d,finish,{ solid = false, occludes = true, cast = true } = {}) {
    if (solid) obstacle(x,z,w,d);
    const mesh = new THREE.Mesh(unitBox,finish);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    if (occludes) occluders.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  function surface(x,y,z,w,d,finish) {
    const mesh = new THREE.Mesh(unitPlane,finish);
    mesh.position.set(x,y,z);
    mesh.rotation.x = -Math.PI/2;
    mesh.scale.set(w,d,1);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  function screen(text,x,y,z,w,rotation=0) {
    label(text,x,y,z,w,rotation);
  }
  function plant(x,z,scale) {
    const planter=new THREE.Mesh(new THREE.CylinderGeometry(.27,.21,.42,14),pale);
    planter.position.set(x,.21*scale,z);
    planter.scale.setScalar(scale);
    planter.castShadow=true;
    planter.receiveShadow=true;
    scene.add(planter);
    const soil=new THREE.Mesh(new THREE.CylinderGeometry(.243,.243,.025,14),rubber);
    soil.position.set(x,.423*scale,z);
    soil.scale.setScalar(scale);
    scene.add(soil);

    const leafGeometry=new THREE.SphereGeometry(1,9,6);
    const leaves=new THREE.InstancedMesh(leafGeometry,material(0xa2b2a0,.79),17);
    const leaf=new THREE.Object3D();
    for (let index=0;index<17;index++) {
      const angle=index*2.39996;
      const height=.66+index%6*.12;
      const spread=.14+(index%5)*.041;
      leaf.position.set(x+Math.cos(angle)*spread*scale,height*scale,z+Math.sin(angle)*spread*scale);
      leaf.rotation.set(.47,angle,.56-index%3*.30);
      leaf.scale.set(.075*scale,.235*scale,.020*scale);
      leaf.updateMatrix();
      leaves.setMatrixAt(index,leaf.matrix);
      leaves.setColorAt(index,new THREE.Color([0x25432a,0x46623e,0x627448][index%3]));
    }
    leaves.castShadow=true;
    leaves.receiveShadow=true;
    scene.add(leaves);
  }
  function lamp(x,z,color,intensity,distance) {
    const light = new THREE.PointLight(color,intensity,distance,2);
    light.position.set(x,3.38,z);
    scene.add(light);
  }

  const porcelainStripe=material(0xe1e2d3);
  surface(0,-.035,0,25,18,floor);
  surface(-8.5,.005,4,1.5,7.1,rubber);
  surface(6,.001,2.75,8.7,3.1,material(0x344ca1,.91));
  for (const z of [1.32,2.26,3.2,4.14]) surface(6,.008,z,8.65,.033,porcelainStripe);
  for (const x of [-9.11,-7.89]) surface(x,.007,4.0,.032,7.05,bronze);
  for (const z of [6.3,5.3,4.3,3.3]) surface(-8.5,.009,z,.32,.034,bronze);
  for (const z of [-8.85,8.85]) {
    object(0,1.84,z,25,3.72,.27,plaster,{solid:true,cast:false});
    part(0,.10,z,25,.20,.31,green);
  }
  object(-12.35,1.84,0,.26,3.72,18,plaster,{solid:true,cast:false});
  part(-12.23,.10,0,.27,.20,18,green);
  part(0,3.76,0,25,.18,18,gypsum);

  // Storefront glazing looks out onto an original evening streetscape.
  obstacle(12.35,0,.36,18);
  const asphalt=material(0x242b34,.91);
  const pavement=material(0x747980,.82);
  const buildings=[material(0x33414e,.93),material(0x414a50,.91),material(0x283745,.88)];
  surface(21,-.15,0,19,46,asphalt);
  surface(14,-.07,0,3.3,37,pavement);
  part(15.7,-.06,0,.18,.17,40,pale);
  for (const z of [-18,-12,-6,0,6,12,18]) surface(21,-.143,z,.11,2.7,bronze);
  for (const [index,z] of [-15,-9,-3,3,9,15].entries()) {
    const height=5.5+(index%3)*2.2;
    part(28.5,height/2,z,5,height,5.4,buildings[index%3]);
    for (const y of [1.7,3.45,5.2]) {
      for (const shift of [-1.65,0,1.65]) {
        const lit=(index+Math.round(y)+Math.round(shift))%4===0;
        part(25.96,y,z+shift,.022,.78,.69,lit?warmLight:metal);
      }
    }
    if (index%2===0) {
      part(15.4,1.67,z,.07,3.37,.07,metal);
      part(15.63,3.28,z,.50,.09,.21,metal);
      part(15.76,3.22,z,.20,.036,.19,daylight);
    }
  }
  part(12.30,.14,0,.31,.28,18,metal);
  part(12.30,3.55,0,.32,.35,18,metal);
  for (const z of [-8.75,-5.84,-2.92,0,2.92,5.84,8.75]) part(12.29,1.84,z,.23,3.52,.075,metal);
  for (const z of [-7.30,-4.38,-1.46,1.46,4.38,7.30]) {
    object(12.37,1.91,z,.042,3.15,2.82,glass,{occludes:false,cast:false});
    part(12.32,1.07,z,.045,.021,2.82,bronze);
  }

  // Gate frames, translucent panels and the original collision aperture.
  for (const z of [-5.34,5.34]) {
    object(0,1.84,z,.28,3.68,7.10,green,{solid:true,cast:false});
    part(-.17,.10,z,.09,.20,7.10,bronze);
    part(.17,.12,z,.09,.23,7.10,oak);
    for (let offset=-3.36;offset<=3.4;offset+=.21) part(.19,1.55,z+offset,.08,2.78,.048,oak);
  }
  for (const z of [-1.81,1.81]) part(0,1.49,z,.33,2.98,.14,metal);
  part(0,2.85,0,.45,.56,3.55,metal);
  part(-.232,2.54,0,.03,.025,3.21,warmLight);
  part(.232,2.54,0,.03,.025,3.21,warmLight);
  screen("입장 게이트",-.25,2.83,0,2.63,-Math.PI/2);
  screen("피니시 라인 매장",.25,2.83,0,2.78,Math.PI/2);
  function glassDoor(z) {
    const group=new THREE.Group();
    group.position.z=z;
    const piece=(x,y,z,w,h,d,finish)=>{
      const member=new THREE.Mesh(unitBox,finish);
      member.position.set(x,y,z);
      member.scale.set(w,h,d);
      group.add(member);
    };
    piece(0,1.26,0,.068,2.46,1.58,glass);
    for (const edge of [-.82,.82]) piece(0,1.26,edge,.12,2.55,.055,metal);
    for (const y of [.055,2.47]) piece(0,y,0,.13,.085,1.64,metal);
    piece(0,1.04,0,.095,.027,1.6,bronze);
    scene.add(group);
    return group;
  }
  const gateLeft=glassDoor(-.86);
  const gateRight=glassDoor(.86);
  const gateLight=new THREE.Mesh(unitBox,luminous(0xffb95b));
  gateLight.position.set(0,2.43,0);
  gateLight.scale.set(.36,.057,.82);
  scene.add(gateLight);

  // Reception surfaces, tablet stand, queue ropes and upholstered bench.
  object(-8.5,.50,-.15,2.70,1,.95,green,{solid:true});
  object(-8.5,1.044,-.15,2.83,.10,1.07,oak,{occludes:true});
  part(-8.5,.09,.35,2.66,.10,.065,bronze);
  for (let x=-9.79;x<=-7.2;x+=.085) part(x,.50,.344,.038,.82,.050,oak);
  const tablet=object(-8.5,1.245,-.04,.51,.33,.036,metal,{cast:false});
  tablet.rotation.x=-.43;
  const monitor=object(-8.5,1.245,-.02,.43,.26,.017,daylight,{occludes:false,cast:false});
  monitor.rotation.x=-.43;
  part(-8.5,1.142,-.04,.26,.11,.18,metal);
  surface(-9.33,1.10,-.08,.29,.23,pale);
  // A full-height cobalt portal frames the check-in desk from the lobby entrance.
  for (const x of [-10.02,-6.98]) {
    object(x,1.46,-.68,.19,2.92,.36,enamelBlue,{solid:true});
    part(x,1.46,-.492,.029,2.76,.012,warmLight);
  }
  object(-8.5,2.79,-.68,3.22,.31,.36,enamelBlue);
  screen("현장 등록", -8.5,2.79,-.493,1.35);
  object(-10.9,.52,-3.35,1.8,1.03,1.35,oak,{solid:true});
  part(-10.9,1.11,-3.35,1.93,.12,1.4,metal);
  part(-11.2,1.40,-3.50,.62,.45,.08,metal);
  part(-11.2,1.40,-3.454,.55,.37,.015,daylight);
  screen("운영석",-10.9,1.91,-3.58,1.8);
  object(-5.9,.24,4.35,2.6,.48,.64,oak,{solid:true});
  part(-5.9,.52,4.35,2.54,.17,.60,felt);
  part(-5.9,.76,4.62,2.52,.45,.14,felt);
  for (const x of [-7.07,-5.91,-4.73]) part(x,.07,4.35,.09,.14,.54,metal);
  screen("대기 구역",-5.9,1.84,4.74,2.04);
  object(-11.37,1.94,-2.13,.078,1.38,2.23,metal,{cast:false});
  screen("입장 게이트 →",-11.32,2.22,-2.13,1.98,Math.PI/2);
  screen("번호를 확인하고 대기해 주세요",-11.32,1.72,-2.13,1.96,Math.PI/2);
  plant(-11.32,6.62,1.08);
  for (const x of [-11.14,-10.44,-6.52,-5.70]) {
    part(x,.48,1.75,.055,.96,.055,bronze);
    part(x,.032,1.75,.32,.064,.32,metal);
  }
  for (const x of [-10.79,-6.11]) part(x,.81,1.75,.70,.038,.043,rubber);

  // Freestanding two-tier exhibition islands let visitors view objects from both aisles.

  const porcelain=material(0xdcded6,.55);
  for (const [index,x] of rackCenters.entries()) {
    object(x,.42,displayDepth,3.15,.83,1.58,enamelBlue,{solid:true});
    part(x,.075,displayDepth,2.94,.15,1.47,metal);
    object(x,.885,displayDepth+.37,3.36,.15,.90,porcelain);
    object(x,1.13,displayDepth-.49,3.28,.54,.89,porcelain);
    object(x,1.44,displayDepth-.49,3.36,.08,.90,porcelain);
    part(x,.778,displayDepth+.816,3.18,.018,.014,warmLight);
    screen(rackTitles[index],x,.49,displayDepth+.797,1.39);
  }

  object(8.2,.54,7,4.10,1.08,1.22,green,{solid:true});
  object(8.2,1.11,7,4.26,.11,1.34,oak,{occludes:true});
  part(8.2,.08,6.38,4.10,.06,.035,warmLight);
  for (let x=6.24;x<10.2;x+=.09) part(x,.51,6.381,.03,.85,.035,oak);
  part(8.71,1.36,6.74,.67,.39,.06,metal);
  part(8.71,1.36,6.70,.59,.32,.02,daylight);
  part(7.60,1.22,6.60,.25,.14,.30,metal);
  part(9.52,1.19,6.63,.35,.08,.25,pale);
  screen("쇼핑 카운터",8.2,2.40,6.42,3.27,Math.PI);
  function mural(x,z,width,word,caption) {
    const canvas=document.createElement("canvas");
    canvas.width=2048; canvas.height=512;
    const c=canvas.getContext("2d");
    c.fillStyle="#203ba9";c.fillRect(0,0,2048,512);
    c.strokeStyle="#c7fd55";c.lineWidth=9;
    for(let i=0;i<6;i++){
      c.beginPath();c.moveTo(1000,530+i*35);
      c.bezierCurveTo(1530,450+i*35,1310,15+i*35,2150,-70+i*35);c.stroke();
    }
    c.fillStyle="#e9eee0";c.font="italic 900 215px Arial";
    c.fillText(word,72,315,1430);
    c.font="bold 38px Arial";c.fillText(caption,88,414);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const face=new THREE.Mesh(unitPlane,new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    face.position.set(x,1.86,z);face.scale.set(width,3.36,1);scene.add(face);
  }
  mural(-6.2,-8.69,11.8,"FINISH LINE","MARATHON POP-UP    /    CHECK-IN");
  mural(6.2,-8.69,11.8,"RACE DAY","FINISH LINE    /    RUNNING COLLECTION");
  plant(11.22,3.63,1.24);
  plant(1.20,7.89,.9);
  part(3.25,.052,7.84,1.74,.10,.52,metal);
  part(3.25,.30,7.84,1.68,.45,.49,oak);
  part(3.25,.55,7.84,1.74,.075,.54,pale);
  // Bent aluminium display rails and bust stands support upright soft goods.
  function displayStand(x,z,base,height,width) {
    part(x,base+.012,z,width*.68,.024,.24,metal);
    part(x,base+height/2,z-.04,.029,height,.029,metal);
    part(x,base+height,z-.04,width,.022,.032,metal);
  }
  displayStand(rackCenters[0]-.78,displayDepth+.30,.96,.74,.43);
  displayStand(rackCenters[0]+.78,displayDepth-.57,1.48,.70,.32);
  displayStand(rackCenters[2]-.78,displayDepth-.55,1.48,.78,.40);

  // A repeated ceiling system supplies diffuse warm light and narrow highlights.
  for (const z of [-6,-2,2.6,6.63]) {
    part(0,3.54,z,24.4,.148,.28,metal);
    for (const x of [-10.4,-5.6,-1.8,3.1,7.45,10.7]) {
      part(x,3.43,z,1.8,.10,.24,metal);
      part(x,3.365,z,1.61,.02,.154,warmLight);
      for (const dx of [-.64,-.32,0,.32,.64]) part(x+dx,3.36,z,.015,.013,.163,metal);
    }
  }
  lamp(-8,1.9,0xffdfba,20,12);
  lamp(5.8,-2.6,0xffddab,23,11);
  lamp(9.2,5.5,0xffe4c3,18,11);
  for (const [finish,matrices] of batches) {
    const mesh=new THREE.InstancedMesh(unitBox,finish,matrices.length);
    for (const [index,matrix] of matrices.entries()) mesh.setMatrixAt(index,matrix);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }

  return { obstacles,occluders,gateLeft,gateRight,gateLight };
}
