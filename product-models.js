import * as T from "./vendor/three/three.module.min.js";

const finish = (color, roughness = .72, metalness = 0) =>
  new T.MeshStandardMaterial({color, roughness, metalness, side:T.DoubleSide});
const yellow=finish(0xf6be26), forest=finish(0x126046), red=finish(0xb92338), bone=finish(0xf3ead7);
const ink=finish(0x252c2b), gold=finish(0xe3aa48,.28,.62), lens=finish(0x263b4a,.14,.42);
const bottle=finish(0x308c70,.26), steel=finish(0xafb5ad,.29,.65);
const v = (p) => new T.Vector3(...p);
function piece(group,geo,mat,x=0,y=0,z=0) {
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  return mesh;
}
function cord(group,points,radius,mat,closed=false) {
  const curve=new T.CatmullRomCurve3(points.map(v),closed);
  return piece(group,new T.TubeGeometry(curve,Math.max(18,points.length*6),radius,7,closed),mat);
}
function oval(group,mat,x,y,z,w,h,d) {
  const m=piece(group,new T.SphereGeometry(1,32,20),mat,x,y,z);
  m.scale.set(w,h,d);
  return m;
}
// Build a closed, shaped textile shell from elliptical cross sections. A small
// longitudinal ripple gives the fabric folds that continue around its back.
function sewn(group,mat,rows,fold=.025,open=false) {
  const n=48, pos=[], idx=[];
  for(const [y,w,d,x=0,z=0] of rows) {
    for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n, wrinkle=1+fold*(Math.cos(8*a+y*3)+.4*Math.cos(13*a));
      pos.push(x+w*Math.cos(a)*wrinkle,y,z+d*Math.sin(a)*wrinkle);
    }
  }
  for(let j=1;j<rows.length;j++) for(let i=0;i<n;i++) {
    const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
    idx.push(a,a+n,b,b,a+n,b+n);
  }
  if(!open) for(let i=1;i<n-1;i++) {
    const top=(rows.length-1)*n;
    idx.push(0,i,i+1,top,top+i+1,top+i);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return piece(group,geo,mat);
}
function outline(group,points,depth,mat,bevel=.012) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return piece(group,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,steps:1}),mat);
}
function rim(group,y,w,d,t,mat,x=0,z=0) {
  return cord(group,Array.from({length:20},(_,i)=>{
    const a=i*Math.PI/10;return [x+w*Math.cos(a),y,z+d*Math.sin(a)];
  }),t,mat,true);
}
function sun(group,x,y,z,r,mat) {
  const p=Array.from({length:32},(_,i)=>{
    const a=i*Math.PI/16,s=i%2?r:r*.8; return [Math.cos(a)*s,Math.sin(a)*s];
  });
  outline(group,p,.008,mat,.002).position.set(x,y,z);
}
let patchMaterial;
function badge(group,x,y,z,r) {
  if (!patchMaterial) {
    const map=new T.TextureLoader().load("./assets/mascot.webp");
    map.colorSpace=T.SRGBColorSpace;
    patchMaterial=new T.MeshStandardMaterial({map,roughness:.85});
  }
  const patch=piece(group,new T.CircleGeometry(r,40),patchMaterial,x,y,z);
  patch.castShadow=false;
}
function shirt(g) {
  sewn(g,yellow,[[0,.30,.105],[.06,.31,.11],[.29,.285,.13],[.52,.34,.15],[.61,.31,.125],[.68,.14,.09]],.046,true);
  for(const s of [-1,1]) {
    const sleeve=sewn(g,yellow,[[0,.142,.124],[.14,.15,.137],[.26,.157,.12]],.04,true);
    sleeve.rotation.z=s*.87; sleeve.position.set(s*.423,.425,0);
    cord(g,[[s*.14,.672,.005],[s*.244,.64,.08],[s*.35,.56,.12]],.006,bone);
  }
  rim(g,.68,.142,.091,.021,forest);
  rim(g,.02,.297,.106,.007,yellow);
  badge(g,.105,.46,.146,.061);
}
function cap(g) {
  sewn(g,forest,[[.09,.32,.28],[.13,.33,.29],[.23,.303,.266],[.32,.24,.22],[.39,.145,.14],[.418,.024,.024]],.009);
  const bill=oval(g,forest,0,.107,.266,.325,.033,.25);bill.rotation.x=.13;
  for(const a of [0,1.05,2.1,3.15,4.2,5.25]) {
    cord(g,[[.322,.133],[.30,.23],[.232,.325],[.14,.39],[.015,.418]].map(([r,y])=>[r*Math.cos(a),y,r*.88*Math.sin(a)]),.0045,bone);
  }
  oval(g,forest,0,.423,0,.029,.012,.029); badge(g,0,.246,.267,.057);
}
function socks(g) {
  for(const x of [-.16,.16]) {
    sewn(g,bone,[[.016,.108,.172,x,.105],[.064,.12,.21,x,.10],[.115,.117,.195,x,.09],[.173,.105,.113,x,-.015],[.27,.103,.093,x,-.03],[.47,.114,.101,x,-.03]],.036,true);
    for(const [y,m] of [[.375,yellow],[.409,red],[.47,bone]])rim(g,y,.112,.100,.011,m,x,-.03);
  }
}
function flask(g) {
  sewn(g,bottle,[[0,.126,.076],[.04,.174,.091],[.12,.16,.096],[.20,.184,.11],[.28,.16,.1],[.41,.176,.102],[.48,.125,.074],[.52,.079,.059]],.034);
  for(const [y,w,h,m] of [[.53,.093,.064,yellow],[.578,.057,.042,ink],[.615,.04,.045,bone]])piece(g,new T.CylinderGeometry(w,w,h,32),m,0,y,0);
  for(let i=0;i<4;i++) cord(g,[[-.07,.18+i*.052,.093],[-.014,.18+i*.052,.104]],.004,bone);
}
function belt(g) {
  sewn(g,ink,[[.12,.452,.226],[.206,.452,.226]],0,true);
  oval(g,red,0,.17,.174,.33,.143,.108);
  cord(g,[[-.26,.17,.231],[-.12,.22,.266],[.1,.22,.268],[.25,.19,.239]],.011,ink);
  cord(g,[[.19,.211,.266],[.20,.176,.28],[.19,.153,.28]],.009,steel);
}
function towel(g) {
  // Spiral cross section swept along the width shows the rolled cloth at both ends.
  const pts=[];
  for(let i=0;i<=126;i++){
    const a=i*.128,r=.023+.0092*a;pts.push([Math.cos(a)*r,Math.sin(a)*r]);
  }
  const border=[...pts,...[...pts].reverse().map(([x,y])=>[x*.92,y*.92])];
  const roll=outline(g,border,.54,yellow,.003);roll.rotation.y=Math.PI/2;roll.position.set(-.27,.181,0);
  for(const x of [-.224,.224]) {
    const ring=piece(g,new T.TorusGeometry(.164,.009,8,48),forest,x,.181,0);ring.rotation.y=Math.PI/2;
  }
}
const heart=[[0,-.12],[-.135,.011],[-.137,.063],[-.109,.105],[-.053,.111],[0,.067],[.053,.111],[.109,.105],[.137,.063],[.135,.011]];
function clips(g) {
  for(const x of [-.156,.156])for(const z of [-.10,.10]){
    const clip=outline(g,heart,.034,red,.012);clip.rotation.x=-1.09;clip.position.set(x,.120,z);
    oval(g,steel,x,.088,z-.024,.082,.063,.028);
  }
}
function medal(g) {
  for(const s of [-1,1]) {
    const ribbon=outline(g,[[0,0],[.065,0],[s*.148+.065,.36],[s*.148,.36]],.013,red,.002);
    ribbon.position.set(-.033,.348,-.012);
  }
  const disc=piece(g,new T.CylinderGeometry(.169,.169,.043,64),gold,0,.169,.033);disc.rotation.x=Math.PI/2;
  for(const [r,y,z] of [[.149,.169,.058],[.034,.355,.031]])piece(g,new T.TorusGeometry(r,.009,8,48),gold,0,y,z);
  sun(g,0,.169,.06,.108,gold);
}
function bag(g) {
  sewn(g,forest,[[0,.218,.078],[.055,.268,.105],[.27,.261,.137],[.48,.243,.105],[.56,.19,.077],[.59,.184,.071]],.092);
  for(const s of [-1,1])cord(g,[[s*.18,.56,0],[s*.257,.535,.012],[s*.308,.25,-.012],[s*.253,.05,.002],[s*.215,.075,.065]],.012,bone);
  badge(g,0,.29,.155,.082);
}
function glasses(g) {
  for(const s of [-1,1]) {
    const path=[[.038,.15,.196],[.13,.165,.203],[.308,.159,.14],[.338,.126,.112],[.266,.046,.16],[.133,.029,.207],[.065,.056,.21]];
    const lensPart=outline(g,path.map(([x,y])=>[s*x,y]),.016,lens);
    lensPart.rotation.y=s*.22;lensPart.position.z=.195;
    cord(g,path.map(([x,y])=>[s*x,y,.206-Math.sin(.22)*x]),.014,forest,true);
    cord(g,[[s*.319,.145,.125],[s*.327,.15,.045],[s*.30,.114,-.13],[s*.282,.074,-.19]],.015,forest);
  }
  cord(g,[[-.069,.123,.20],[0,.143,.22],[.069,.123,.20]],.018,forest);
}
function band(g) {
  sewn(g,forest,[[.01,.244,.181],[.05,.25,.185],[.169,.243,.177],[.178,.237,.175]],.015,true);
  rim(g,.122,.247,.182,.012,yellow);rim(g,.151,.243,.178,.005,bone);
}
function stickers(g) {
  for(let i=0;i<5;i++) {
    const group=new T.Group();g.add(group);
    group.position.set((i-2)*.096,.067+i*.012,(i%2)*.093);
    group.rotation.set(-1.08,0,(i-2)*.24);
    if(i%2===0)sun(group,0,0,0,.134,i===2?forest:yellow);
    else outline(group,heart,.009,red,.004);
  }
}
const collection=[shirt,cap,socks,flask,belt,towel,clips,medal,bag,glasses,band,stickers];
export function createProductModel(id) {
  const index=collection.findIndex((_,i)=>id==="65ed000000000000000000"+(i+1).toString(16).padStart(2,"0"));
  if(index<0)return null;
  const group=new T.Group();
  collection[index](group);
  return group;
}
