import * as T from "./vendor/three/three.module.min.js";

const finish = (color, roughness = .72, metalness = 0) =>
  new T.MeshStandardMaterial({color, roughness, metalness, side:T.DoubleSide});
const knitMap=new T.TextureLoader().load("./assets/materials/knit-normal.jpg");
knitMap.wrapS=knitMap.wrapT=T.RepeatWrapping;
knitMap.repeat.set(8,5);
function fabric(color) {
  return new T.MeshPhysicalMaterial({color,side:T.DoubleSide,roughness:.66,sheen:.65,
    sheenColor:new T.Color(color).lerp(new T.Color(0xffffff),.40),sheenRoughness:.64,
    normalMap:knitMap,normalScale:new T.Vector2(.32,.32)});
}
const yellow=fabric(0xeebc3d), forest=fabric(0x245e48), red=fabric(0xac3543), bone=fabric(0xe9e4d7);
const ink=finish(0x252c2b), gold=finish(0xdba453,.22,.83), steel=finish(0xafb5ad,.24,.83);
const shell=new T.MeshPhysicalMaterial({color:0x174736,clearcoat:.95,roughness:.24});
const lens=new T.MeshPhysicalMaterial({color:0x354d57,metalness:.6,roughness:.13,clearcoat:1,iridescence:.28,side:T.DoubleSide});
const bottle=new T.MeshPhysicalMaterial({color:0x378d75,roughness:.30,clearcoat:.67});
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
  const n=48, pos=[], uv=[], idx=[];
  for(const [y,w,d,x=0,z=0] of rows) {
    for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n, wrinkle=1+fold*(Math.cos(8*a+y*3)+.4*Math.cos(13*a));
      uv.push(i/n,y);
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
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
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
  // The body, shoulders and sleeves share a single contoured fabric surface.
  const columns=48, rows=24, pos=[],uv=[],idx=[];
  function cloth(u,t,side) {
    const a=Math.abs(u), shoulder=Math.min(1,a/.30);
    const top=.64+.06*shoulder-.16*Math.max(0,(a-.46)/.54);
    const hem=.018+.027*Math.cos(u*4)+.387*Math.min(1,Math.max(0,(a-.59)/.085));
    const y=T.MathUtils.lerp(hem,top,t);
    const width=.486+.015*t;
    const depth=(.025+.123*Math.sqrt(1-a*a))*(.92+.12*Math.sin(t*3.4));
    return [u*width,y,side*(depth+.014*Math.sin(u*21+t*3)*(1-t*.52))];
  }
  const stride=columns+1, layer=stride*(rows+1);
  for(const side of [1,-1])for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,t=j/rows;
    pos.push(...cloth(u*2-1,t,side));uv.push(u,t);
    const k=pos.length/3-1;
    if(i&&j)idx.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
  }
  for(let i=0;i<columns;i++) {
    if(Math.abs((i+.5)/columns-.5)<.112)continue;
    const k=rows*stride+i;idx.push(k,k+1,k+1+layer,k,k+1+layer,k+layer);
  }
  for(let i=0;i<columns;i++) {
    if(Math.abs((i+.5)/columns-.5)<.295)continue;
    idx.push(i,i+layer,i+layer+1,i,i+layer+1,i+1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  piece(g,geo,yellow);
  const neck=[];
  for(const side of [1,-1])for(let i=0;i<=12;i++)neck.push(cloth(side*(i/12-.5)*.42,1,side));
  cord(g,neck,.010,forest,true);
  for(const side of [-1,1])cord(g,Array.from({length:12},(_,i)=>cloth(side*(.4+i*.045),1,1)),.004,yellow);
  badge(g,.125,.49,.158,.047);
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
    cord(g,path.map(([x,y])=>[s*x,y,.206-Math.sin(.22)*x]),.014,shell,true);
    cord(g,[[s*.319,.145,.125],[s*.327,.15,.045],[s*.30,.114,-.13],[s*.282,.074,-.19]],.015,shell);
  }
  cord(g,[[-.069,.123,.20],[0,.143,.22],[.069,.123,.20]],.018,shell);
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
