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
    color:0xc8cbd0, roughness:.63, normalScale:new THREE.Vector2(.42,.42),
  });
  const plaster = new THREE.MeshStandardMaterial({ map:map("plaster-color",3,1), color:0xc0b8a7, roughness:.92 });
  const oak = new THREE.MeshStandardMaterial({
    map:map("oak-color",1,.8), normalMap:map("oak-normal",1,.8,true),
    color:0xc2b4a3, roughness:.46, normalScale:new THREE.Vector2(.34,.34),
  });
  const lacquer = new THREE.MeshPhysicalMaterial({color:0x704331,roughness:.28,clearcoat:.72,clearcoatRoughness:.23});
  const green=material(0x283c36,.41,.19);
  const felt=new THREE.MeshPhysicalMaterial({color:0x8c7259,roughness:.58,sheen:.55,sheenColor:0xb49a7a});
  const metal=material(0x393d3b,.29,.72);
  const bronze=material(0xb39972,.30,.76);
  const pale=material(0xe4d8bf,.32,.06);
  const rubber=material(0x393730,.88);
  const gypsum=material(0xe0d8c8,.81);
  const glass=new THREE.MeshPhysicalMaterial({color:0xe1f0ea,roughness:.09,metalness:.22,transparent:true,opacity:.085,depthWrite:false,clearcoat:1});
  const warmLight = luminous(0xffd8a0);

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
    label(text,x,y,z,w,rotation,w*.19);
  }
  // Sample each fillet in world units so a thin stone lip and a wide counter
  // keep a circular radius and continuous normals around all twelve edges.
  const roundedCache=new Map();
  function furniture(x,y,z,w,h,d,r,finish,solid=false) {
    const key=[w,h,d,r].join("/");
    let geometry=roundedCache.get(key);
    if(!geometry) {
      geometry=new THREE.BoxGeometry(1,1,1,9,9,9);
      const pos=geometry.attributes.position,norm=geometry.attributes.normal;
      const core=[w,h,d].map(length=>length/2-r);
      for(let i=0;i<pos.count;i++) {
        const coords=[pos.getX(i),pos.getY(i),pos.getZ(i)];
        const dir=coords.map(t=>Math.sign(t)*(Math.abs(t)*9-1)/8);
        const length=Math.hypot(...dir);
        const point=coords.map((t,j)=>Math.sign(t)*core[j]+r*dir[j]/length);
        pos.setXYZ(i,...point);norm.setXYZ(i,...dir.map(n=>n/length));
      }
      roundedCache.set(key,geometry);
    }
    const mesh=new THREE.Mesh(geometry,finish);mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);occluders.push(mesh);
    if(solid) obstacle(x,z,w,d);return mesh;
  }
  function lathe(x,y,z,profile,finish) {
    const geometry=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),48);
    const mesh=new THREE.Mesh(geometry,finish);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);return mesh;
  }
  function pendant(x,z,height,r) {
    part(x,(3.65+height)/2,z,.012,3.65-height,.012,metal);
    lathe(x,height-.17,z,[[r,.00],[r,.022],[r*.95,.048],[r*.47,.132],[r*.12,.17],[.012,.18]],bronze);
    lathe(x,height-.18,z,[[.001,0],[r*.84,.003],[r*.96,.012]],warmLight);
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

    const greens=[material(0x374e32,.55),material(0x486544,.51),material(0x637651,.50)];
    const stemMaterial=greens[0];
    for(let i=0;i<11;i++) {
      const a=i*2.4, reach=.18+.08*(i%3),height=.78+(i%4)*.12;
      const root=new THREE.Vector3(x,.40*scale,z);
      const tip=new THREE.Vector3(x+Math.cos(a)*reach*scale,height*scale,z+Math.sin(a)*reach*scale);
      const bend=root.clone().lerp(tip,.59);bend.y+=.09*scale;
      const stalk=new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(root,bend,tip),8,.008*scale,5,false),stemMaterial);
      scene.add(stalk);
      const positions=[],indices=[];
      for(let j=0;j<=12;j++) {
        const t=j/12, spread=Math.sin(Math.PI*t)*.084*scale;
        const dx=Math.cos(a),dz=Math.sin(a);
        const h=tip.y+scale*(.15*Math.sin(t*Math.PI)-.11*t);
        for(const side of [-1,0,1])positions.push(tip.x+dx*t*.34*scale-dz*side*spread,
          h-.35*Math.abs(side)*spread,tip.z+dz*t*.34*scale+dx*side*spread);
        if(j)for(let k=0;k<2;k++){const v=j*3+k;indices.push(v-3,v,v+1,v-3,v+1,v-2);}
      }
      const geom=new THREE.BufferGeometry();geom.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
      geom.setIndex(indices);geom.computeVertexNormals();
      const leaf=new THREE.Mesh(geom,greens[i%3]);leaf.material.side=THREE.DoubleSide;leaf.castShadow=true;scene.add(leaf);
    }
    obstacle(x,z,.42*scale,.42*scale);
    contact(x,z,.94*scale,.76*scale);
  }
  function lamp(x,z,color,intensity,distance) {
    const light = new THREE.PointLight(color,intensity,distance,2);
    light.position.set(x,3.38,z);
    scene.add(light);
  }

  // Broad, soft contact darkening grounds furniture between the direct shadows.
  const shadeCanvas=document.createElement("canvas");shadeCanvas.width=shadeCanvas.height=128;
  const shadeCtx=shadeCanvas.getContext("2d");
  const gradient=shadeCtx.createRadialGradient(64,64,5,64,64,64);
  gradient.addColorStop(0,"rgba(38,25,17,.54)");gradient.addColorStop(.55,"rgba(38,25,17,.36)");
  gradient.addColorStop(1,"rgba(38,25,17,0)");shadeCtx.fillStyle=gradient;shadeCtx.fillRect(0,0,128,128);
  const shade=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  function contact(x,z,w,d) {surface(x,.007,z,w,d,shade);}
  surface(0,0,0,25,18,floor);
  // Flush brass expansion joints follow the gallery paving.
  for(const x of [-9,-6,-3,0,3,6,9]) surface(x,.002,0,.012,17.7,bronze);
  for(const z of [-6,-3,0,3,6]) surface(0,.003,z,24.6,.012,bronze);
  object(0,1.84,8.85,25,3.72,.27,plaster,{solid:true,cast:false});
  object(-12.35,1.84,0,.26,3.72,18,plaster,{solid:true,cast:false});
  object(6.18,1.84,-8.85,12.45,3.72,.27,plaster,{solid:true,cast:false});
  part(0,3.79,0,25,.18,18,gypsum);
  // A real courtyard panorama is visible through the two glazed elevations.
  obstacle(12.35,0,.24,18);obstacle(-6.15,-8.85,12.3,.24);
  for(const y of [.16,3.57]){
    part(-6.13,y,-8.80,12.25,.32,.19,metal);
    part(12.31,y,0,.19,.32,17.7,metal);
  }
  for(let x=-12.2;x<=0;x+=2.44)part(x,1.88,-8.81,.055,3.46,.12,metal);
  for(let z=-8.8;z<9;z+=2.93)part(12.31,1.88,z,.12,3.46,.055,metal);
  object(-6.13,1.85,-8.84,12.2,3.42,.025,glass,{occludes:false,cast:false});
  object(12.35,1.85,0,.025,3.42,17.6,glass,{occludes:false,cast:false});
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
  // Lettering painted directly onto the plaster. The back of the print cannot
  // intrude into the walking route or overlap the staff workstation.
  const print=document.createElement("canvas");print.width=1536;print.height=512;
  const ink=print.getContext("2d");
  ink.fillStyle="#3c483e";ink.font="italic 800 175px Arial";ink.fillText("FINISH LINE",42,235);
  ink.fillRect(50,277,1350,4);ink.font="48px Arial";ink.fillText("MARATHON POP-UP     /     RECEPTION",55,374);
  const printMap=new THREE.CanvasTexture(print);printMap.colorSpace=THREE.SRGBColorSpace;
  const wallPrint=new THREE.Mesh(unitPlane,new THREE.MeshStandardMaterial({map:printMap,transparent:true,depthWrite:false,roughness:.9}));
  wallPrint.position.set(-12.214,1.86,.48);wallPrint.rotation.y=Math.PI/2;
  wallPrint.scale.set(6.4,2.13,1);scene.add(wallPrint);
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

  // A stepped walnut and limestone reception island. Signs sit on furniture faces.
  furniture(-8.5,.12,-.23,2.97,.24,1.03,.10,metal,true);
  furniture(-8.5,.53,-.23,3.10,.81,1.13,.25,lacquer,true);
  furniture(-8.5,.986,-.23,3.21,.13,1.23,.06,pale,true);
  screen("현장 등록",-8.5,.59,.340,1.24);
  function terminal(x,y,z) {
    furniture(x,y+.02,z,.29,.04,.21,.019,metal);
    part(x,y+.105,z-.025,.046,.17,.044,bronze);
    const body=furniture(x,y+.24,z,.47,.30,.035,.016,metal);
    body.rotation.x=-.30;
    const face=furniture(x,y+.245,z+.018,.428,.252,.008,.003,green);
    face.rotation.x=-.30;
    const txt=label("대기 등록",x,y+.245,z+.029,.29,0,.10);
    txt.rotation.x=-.30;
  }
  terminal(-8.52,1.052,-.04);
  pendant(-9.40,-.29,2.77,.36);pendant(-8.33,-.29,2.98,.27);
  contact(-8.5,-.23,4.2,2.1);
  // Staff bay against the west wall with a desktop screen, keyboard and a tucked chair.
  furniture(-10.65,.54,-5.64,2.15,1.00,.86,.13,oak,true);
  furniture(-10.65,1.065,-5.64,2.29,.085,.98,.037,pale,true);
  screen("운영석",-10.65,.70,-5.204,.84);
  part(-10.89,1.18,-5.70,.10,.17,.095,metal);
  furniture(-10.89,1.42,-5.70,.65,.39,.043,.018,metal);
  furniture(-10.89,1.42,-5.672,.608,.344,.011,.004,green);
  furniture(-10.87,1.121,-5.41,.47,.027,.15,.01,rubber);
  furniture(-10.61,.47,-6.44,.56,.16,.53,.078,felt,true);
  furniture(-10.61,.73,-6.68,.57,.51,.10,.049,felt);
  lathe(-10.61,0,-6.44,[[.28,0],[.30,.023],[.055,.07],[.045,.42]],metal);
  contact(-10.65,-5.64,3.1,1.65);
  for(let row=0;row<4;row++)for(let col=0;col<13;col++)
    part(-11.075+col*.032,1.137,-5.453+row*.025,.024,.006,.018,metal);
  // Render a legible operations display at the exact face of the desktop monitor.
  const display=document.createElement("canvas");display.width=640;display.height=360;
  const ui=display.getContext("2d");ui.fillStyle="#e0e9e1";ui.fillRect(0,0,640,360);
  ui.fillStyle="#233e36";ui.fillRect(0,0,640,72);ui.fillStyle="white";ui.font="bold 34px sans-serif";ui.fillText("팝업 운영 현황",32,48);
  for(const [i,caption] of ["접수","대기","입장"].entries()) {
    ui.fillStyle="#bdd1c2";ui.fillRect(30,103+i*75,580,50);ui.fillStyle="#264039";ui.font="25px sans-serif";ui.fillText(caption,55,139+i*75);
  }
  const displayMap=new THREE.CanvasTexture(display);displayMap.colorSpace=THREE.SRGBColorSpace;
  const staffScreen=new THREE.Mesh(unitPlane,new THREE.MeshBasicMaterial({map:displayMap}));
  staffScreen.position.set(-10.89,1.42,-5.664);staffScreen.scale.set(.597,.332,1);scene.add(staffScreen);
  for(const x of [-7.10,-5.80]) {
    furniture(x,.28,4.43,1.26,.44,.66,.19,felt,true);
    furniture(x,.59,4.68,1.25,.37,.18,.089,felt);
    for(const dx of [-.39,.39])part(x+dx,.065,4.43,.055,.13,.43,bronze);
  }
  contact(-6.45,4.43,3.6,1.5);
  plant(-11.32,5.82,1.3);plant(-9.04,-7.53,1.6);
  // Spaced islands step out into the daylit aisle and share their depth with their products.
  for(const [index,x] of rackCenters.entries()) {
    const z=displayDepth[index];
    contact(x,z,4.0,2.55);
    furniture(x,.055,z,2.39,.16,1.16,.064,metal,true);
    furniture(x,.385,z,2.52,.75,1.23,.26,index===1?lacquer:oak,true);
    furniture(x,.866,z+.34,3.23,.188,.99,.089,pale,true);
    furniture(x,1.12,z-.49,2.91,.63,.79,.16,green,true);
    furniture(x,1.425,z-.49,3.23,.11,.92,.052,pale,true);
    if(index===1) for(let k=-8;k<=8;k++) {
      const rib=lathe(x+k*.127,.09,z+.60,[[.014,0],[.018,.02],[.018,.57],[.014,.60]],bronze);
      rib.receiveShadow=true;
    }
    screen(rackTitles[index],x,.54,z+(index===1?.628:.619),1.05);
  }
  furniture(8.2,.47,7,3.54,.93,1.16,.28,lacquer,true);
  furniture(8.2,.99,7,3.65,.12,1.28,.055,pale,true);
  screen("쇼핑 카운터",8.2,.57,6.415,1.40,Math.PI);
  pendant(7.56,7,2.80,.32);pendant(8.82,7,2.98,.25);
  furniture(8.59,1.09,6.91,.52,.08,.27,.032,metal);
  furniture(8.59,1.28,6.94,.53,.32,.054,.025,metal);
  furniture(8.59,1.28,6.908,.48,.26,.008,.003,green);
  function mural(x,z,width,word,caption) {
    const canvas=document.createElement("canvas");
    canvas.width=2048; canvas.height=512;
    const c=canvas.getContext("2d");
    c.fillStyle="#243a32";c.fillRect(0,0,2048,512);
    c.strokeStyle="#b79a68";c.lineWidth=9;
    for(let i=0;i<6;i++){
      c.beginPath();c.moveTo(1000,530+i*35);
      c.bezierCurveTo(1530,450+i*35,1310,15+i*35,2150,-70+i*35);c.stroke();
    }
    c.fillStyle="#e9eee0";c.font="italic 900 215px Arial";
    c.fillText(word,72,315,1430);
    c.font="bold 38px Arial";c.fillText(caption,88,414);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const face=new THREE.Mesh(unitPlane,new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    face.position.set(x,1.86,z);face.scale.set(width,width/4,1);scene.add(face);
  }

  mural(6.2,-8.69,7.5,"RACE DAY","FINISH LINE    /    RUNNING COLLECTION");
  plant(11.22,3.63,1.24);
  plant(1.20,7.89,.9);
  furniture(3.25,.24,7.84,1.70,.47,.53,.13,oak,true);
  furniture(3.25,.50,7.84,1.76,.12,.57,.057,felt);
  // Bent aluminium display rails and bust stands support upright soft goods.
  function displayStand(x,z,base,height,width) {
    part(x,base+.012,z,width*.68,.024,.24,metal);
    part(x,base+height/2,z-.04,.029,height,.029,metal);
    part(x,base+height,z-.04,width,.022,.032,metal);
  }
  displayStand(rackCenters[0]-.78,displayDepth[0]+.30,.96,.74,.43);
  displayStand(rackCenters[0]+.78,displayDepth[0]-.57,1.48,.70,.32);
  displayStand(rackCenters[2]-.78,displayDepth[2]-.55,1.48,.78,.40);

  // Recessed linear lights alternate with acoustic oak battens over the waiting lounge.
  for(let x=-12;x<-3;x+=.26)part(x,3.58,1,.070,.18,14.9,oak);
  for (const x of [-10.8,-6.1,2.0,6.0,10.0]) {
    part(x,3.54,0,.11,.10,15.7,metal);
    part(x,3.483,0,.045,.016,15.55,warmLight);
  }
  lamp(-8.5,.2,0xffe5bf,8,8);
  lamp(6,-3.8,0xffead2,12,10);
  for (const [finish,matrices] of batches) {
    const mesh=new THREE.InstancedMesh(unitBox,finish,matrices.length);
    for (const [index,matrix] of matrices.entries()) mesh.setMatrixAt(index,matrix);
    mesh.receiveShadow=true;
    scene.add(mesh);
  }

  return { obstacles,occluders,gateLeft,gateRight,gateLight };
}
