'use strict';
// Loft the last, outsole and lining from matching plan contours. The ankle
// joins the bottom ring of the leg in body coordinates.
const footwear=(()=>{
 const T=THREE, V=T.Vector3, {sin,cos,pow,abs}=Math;
 const ambient=new T.HemisphereLight(0xfff6ea,0xa3aecb,1.55);
 scene.add(ambient);
 for(const [x,y,z,k] of [[-3,5,4,2.05],[3,2,-4,1.35]]){
  const light=new T.DirectionalLight(0xffffff,k);light.position.set(x,y,z);scene.add(light);
 }
 const material=(color,shininess=34,specular=0x383638)=>new T.MeshPhongMaterial({color,shininess,specular,side:T.DoubleSide});
 const sole=material(0x221c24),welt=material(0x876044);
 const pairs=new Map(),targets=[];
 function makePair(id){
  const group=new T.Group(),style=wardrobe.shoes[id],boot=id===3||id===4,flat=id<0;
  const leather=style&&material(style.color,id===2?86:32,id===2?0x91877c:0x3d3c41);
  const trim=style&&material(style.trim,62,0xffffff);
  for(const side of [-1,1]){
   const root=new T.Group(),origin=legCenter(0,side);
   root.position.set(origin.x,stanceHeight(0,side),origin.z);
   root.rotation.y=side*.095;group.add(root);
   function add(g,m){
    const mesh=new T.Mesh(g,m);root.add(mesh);return mesh;
   }
   function bead(x,y,z,rx,ry,rz,mat=trim){
    const b=add(new T.SphereGeometry(1,20,12),mat);
    b.scale.set(rx,ry,rz);b.position.set(x,y,z);return b;
   }
   function piping(points,r,mat=trim,loop=false){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points,loop),Math.max(12,points.length*2),r,6,loop),mat);
   }
   const leg=legs[side<0?0:1],open=id<2;
   const heel=flat?0:id===0?.294:id===1?.32:boot?.117:id===2?.144:.366;
   const floor=-.412-heel;
   const ankle=(u,gap=0)=>{
    const a=(u-.5)*TAU;
    return new V((.15+gap)*sin(a),0,(.17+gap)*cos(a)).applyAxisAngle(new V(0,1,0),-root.rotation.y);
   };
   // Match the normals at the planted ankle across independently sampled rings.
   function seamNormal(i,U,mesh){
    const column=leg.U*i/U,lo=Math.floor(column),hi=Math.ceil(column);
    const attr=mesh.geometry.attributes.normal;
    return new V().fromBufferAttribute(attr,lo).lerp(new V().fromBufferAttribute(attr,hi),column-lo)
      .normalize().applyAxisAngle(new V(0,1,0),-root.rotation.y);
   }
   // Bake only the knit into body space so the same spring solver, picking
   // plane and glove work with both flat feet and raised heels.
   function cover(W,point,chartLength){
    const U=leg.U;
    root.updateMatrix();
    const g=grid(U,W,point),{position,normal,uv}=g.attributes;
    const course=new Float32Array(position.count*3);
    const p=new V(),q=new V(),mobility=new Float32Array(position.count);
    for(let k=0;k<position.count;k++){
     const next=k+U+1<position.count?k+U+1:k;
     p.fromBufferAttribute(position,next).sub(q.fromBufferAttribute(position,k>U?k-U-1:k)).normalize().toArray(course,k*3);
     uv.setY(k,(uv.getY(k)-1)*chartLength/torsoHeight);
     p.fromBufferAttribute(position,k).addScaledVector(q.fromBufferAttribute(normal,k),.005);
     if(k>=position.count-U-1){
      p.copy(ankle(uv.getX(k),.004));
 
     }
     // Fade the pull into the insole, straps and closed shoe rim.
     const a=(uv.getX(k)-.5)*TAU,v=Math.floor(k/(U+1))/W;
     let free=1;
     if(!flat&&open){
      const strap=id===0?.687:.748;
      free=smooth(-.007,.055,p.y-bed(p.z))*smooth(.014,.067,abs(p.z-strap));
      if(id===1)free*=smooth(.018,.071,abs(p.y+.05));
     }else if(!open)free=smooth(0,.095,v-(id===2?.155:.17+.062*cos(a)));
     mobility[k]=free;
     position.setXYZ(k,p.x,p.y,p.z);
    }
    g.setAttribute('restWale',new T.BufferAttribute(course,3));
    g.setAttribute('stretch',new T.BufferAttribute(new Float32Array(position.count),1));
    g.setAttribute('riseWeave',new T.BufferAttribute(new Float32Array(position.count*3),3));
    g.applyMatrix4(root.matrix);
    g.attributes.restWale.transformDirection(root.matrix);
    const knit=new T.Mesh(g,leg.cloth.material);
    group.add(knit);knit.frustumCulled=false;knit.renderOrder=leg.cloth.renderOrder;
    knit.userData.sock=true;
    const base=position.array.slice(),normals=normal.array.slice(),rest=base.slice();
    const seam=W*(U+1);
    // Use the current pose's foot mesh but keep one damage atlas per side.
    const owner={U,V:W,side,cloth:knit,rest,mobility,stocking:leg,fit,align};
    knit.userData.leg=owner;
    function align(){
     const top=leg.cloth.geometry.attributes.normal;
     for(let i=0;i<=U;i++)normal.copyAt(seam+i,top,i);
     if(open){
      const front=new V(side*.095,0,1).normalize();
      for(let i=0;i<=U;i++)normal.setXYZ(i,front.x,0,front.z);
     }
     normal.needsUpdate=true;
    }
    function fit(){
     owner.version=leg.texture.version;
     for(let k=0;k<position.count;k++){
      const open=openAt(leg.openings,uv.getX(k),uv.getY(k));
      const rim=.009*4*open*(1-open)*mobility[k];
      for(let axis=0;axis<3;axis++){
       const n=k*3+axis;
       const val=k>=seam?leg.rest[n-seam*3]:base[n]+rim*normals[n];
       position.array[n]+=val-rest[n];rest[n]=val;
      }
     }
     position.needsUpdate=true;
     g.computeVertexNormals();closeNormalSeam(g,U,W);align();g.computeBoundingSphere();
    }
   }
   function surface(U,W,point){
    const skin=grid(U,W,point);
    const footMesh=add(skin,leg.skin.material);
    if(U===96){
     const {position,normal}=skin.attributes;
     for(let i=0;i<=U;i++){
      const k=position.count-1-U+i,p=ankle(i/U);
      position.setXYZ(k,p.x,p.y,p.z);
      const n=seamNormal(i,U,leg.skin);normal.setXYZ(k,n.x,n.y,n.z);
     }
     footMesh.userData.ankleSegments=U;
    }
    if(open){
     // All samples along a closed toe tip meet at the same point.
     const n=skin.attributes.normal;
     for(let i=0;i<=U;i++)n.setXYZ(i,0,0,1);
    }
   }
   // Raised-heel lasts pivot around the ball, leaving a flat toe platform.
   function fall(z){return heel*smooth(.025,.54,z)}
   function bed(z){return floor+heel-fall(z)}
   const shade=add(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 coord;void main(){coord=uv-.5;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
     center.xy+=position.xy*vec2(1.24,.123);gl_Position=projectionMatrix*center;}`,
    fragmentShader:`varying vec2 coord;void main(){gl_FragColor=vec4(.04,.065,.095,.32*exp(-dot(coord,coord)*21.));}`
   }));
   shade.position.set(0,floor-(flat?.045:.085),.31);shade.userData.shadow=true;

   if(open){
    // Sections: station, width, dorsal and plantar heights, front and rear.
    const rows=[
     [0,0,-.328,-.328,.714,.714],[.06,.15,-.285,-.369,.693,.681],
     [.14,.204,-.239,-.393,.643,.622],[.24,.223,-.194,-.405,.565,.523],
     [.36,.202,-.16,-.39,.463,.35],[.49,.171,-.132,-.37,.365,.121],
     [.63,.151,-.099,-.402,.281,-.103],[.725,.153,-.079,-.364,.228,-.181],
     [.824,.158,-.054,-.246,.187,-.183],[.92,.153,-.027,-.096,.172,-.172],
     [1,.150,0,0,.17,-.17]
    ],slopes=curveSlopes(rows);
    const envelope=[
     [0,0,-.338,-.338,.877,-.115],[.022,.099,-.272,-.401,.849,-.085],
     [.045,.155,-.260,-.409,.810,-.049],[.075,.201,-.249,-.413,.762,-.014],
     [.12,.224,-.225,-.413,.69,0],[.17,.227,-.21,-.412,.63,0],
     [.24,.227,-.189,-.411,.567,0]
    ],tangents=curveSlopes(envelope);
    function foot(u,v,wrapped=false){
     const a=(u-.5)*TAU,c=cos(a),s=sin(a),lateral=s*side;
     const [w,high,low,front,back]=[1,2,3,4,5].map(k=>sampleCurve(rows,slopes,v,k));
     let z=(front+back+(front-back)*c)*.5-.046*lateral*(1-smooth(.10,.38,v))*smooth(0,.05,v);
     let x=w*s,y=low+(high-low)*(.5+.5*c);
     y+=.061*gauss(z,.28,.14)*Math.max(0,-lateral)*Math.max(0,-c);
     y+=.004*cos(73*x+z*2)*gauss(z,.46,.17)*Math.max(0,c);
     if(wrapped&&v<.24){
      const [width,top,bottom,depth,shift]=[1,2,3,4,5].map(k=>sampleCurve(envelope,tangents,v,k));
      const mix=1-smooth(.10,.24,v);
      x+=(width*s+shift*side-x)*mix;
      const smaller=smooth(-.12,.21,x*side)*(1-smooth(.06,.185,v));
      const ceiling=top-.046*smaller*smooth(0,.02,v);
      y+=(bottom+(ceiling-bottom)*(.5+.5*Math.sign(c)*pow(abs(c),.57))-y)*mix;
      const skew=(.038*smooth(0,.20,x*side)+.006*lateral)*smooth(0,.075,v);
      z+=(depth-skew-z)*mix;
     }
     y-=fall(z)*(1-smooth(.57,.93,v));
     const p=new V(x,y,z);
     if(v>.88){
      const contact=ankle(u);
      contact.y=y;
      p.lerp(contact,smooth(.88,1,v));
     }
     return p;
    }
    surface(96,60,foot);
    const nails=material(0xb78780,36,0x26221e);
    for(let j=0;j<5;j++){
     const x=[-.143,-.041,.038,.105,.161][j]*side;
     const r=[.057,.043,.037,.033,.028][j],end=[.863,.854,.825,.783,.73][j],base=.535-.014*j;
     const axis=t=>x*(.88+.12*t)+side*(j-1)*.003*t;
     const center=t=>floor+r*1.05+.008+.019*(1-t)+.004*sin(t*TAU);
     const radius=t=>r*(1+.034*cos(3*Math.PI*t))*Math.sqrt(1-Math.max(0,(t-.76)/.24)**2);
     surface(32,30,(u,v)=>{
      const a=(u-.5)*TAU,t=1-v,rad=radius(t);
      return new V(axis(t)+rad*sin(a),center(t)+rad*cos(a),base+t*(end-base));
     });
     // A curved nail plate follows the toe instead of floating above it.
     add(grid(24,8,(u,v)=>{
      const a=TAU*u,t=.805+.105*v*cos(a),theta=.68*v*sin(a);
      const rad=radius(t)+.0009+.0011*(1-v*v);
      return new V(axis(t)+rad*sin(theta),center(t)+rad*cos(theta),base+t*(end-base));
     }),nails);
    }
    cover(84,(u,v)=>foot(u,v,true),1.19);
    if(flat)continue;
    const gold=id===0,edge=gold?trim:material(0xb2bfd1,64,0xeeeeff);
    // Platform and contoured insole share a continuous perimeter.
    const outline=(u,v)=>{
     const a=TAU*u,t=.5+.5*cos(a),z=-.236+1.224*t;
     const width=.203+.135*gauss(t,.78,.152)+.115*gauss(t,.122,.125);
     return new V(width*sin(a),bed(z)-.043+.041*v,z);
    };
    const rim=Array.from({length:112},(_,i)=>outline(i/112,.87));
    add(grid(112,4,outline),leather);piping(rim,.004,edge,true);
    for(const level of [0,1])add(grid(112,22,(u,v)=>{
     const p=outline(u,level);p.x*=v;p.z=.35+(p.z-.35)*v;p.y=bed(p.z)-.043+.041*level;return p;
    }),level?material(gold?0xe3bc92:0xf3e9df):sole);
    const arc=(t,z)=>new V(-.237*cos(t*Math.PI),floor+.177*pow(Math.max(0,sin(t*Math.PI)),.65),z);
    if(gold){
     for(let i=0;i<3;i++){
      const leaf=(u,v)=>{
       const t=(i+u)/3,fold=.008*sin(65*u);
       const p=arc(t,.692-.089*v);
       p.y+=v*(.145+.082*sin(Math.PI*u)-.052*gauss(u,.52,.055)+fold);
       p.x+=(u-.5)*.082*v;
       return p;
      };
      add(grid(70,8,leaf),leather);
      for(const v of [0,1])piping(Array.from({length:50},(_,k)=>leaf(k/49,v)),.004,trim);
     }
     for(let i=0;i<4;i++)piping(Array.from({length:14},(_,k)=>{
      const v=k/13,a=i*Math.PI/2+v*1.9,r=.044+.049*sin(v*Math.PI);
      return new V(r*sin(a),floor-.03+v*(heel-.007),-.075+r*cos(a));
     }),.023,trim);
     bead(0,floor-.038,-.075,.092,.015,.089);
    }else{
     add(grid(40,16,(u,v)=>new V((.016+.057*v**8)*sin(u*TAU),floor-.04+v*heel,-.077+(.016+.06*v**8)*cos(u*TAU))),edge);
     for(let k=0;k<3;k++)piping(Array.from({length:37},(_,i)=>arc(i/36,.724+.024*k)),.01,leather);
     for(let k=0;k<3;k++)for(let i=0;i<=24;i++){
      const p=arc(i/24,.724+.024*k);bead(p.x,p.y+.003,p.z,.014,.014,.014,edge);
     }
     add(grid(72,4,(u,v)=>new V(.174*sin(TAU*u),-.076+.054*v,.20*cos(TAU*u))),leather);
     add(grid(44,12,(u,v)=>new V(.174*sin((u-.5)*2.7),bed(0)+.37*v,-.213*cos((u-.5)*2.7))),leather);
     for(const d of [-1,1]){
      const wing=(u,v)=>{
       const spread=sin(v*Math.PI)*(.065+.011*cos(u*25));
       return new V(d*(.064+v*.164),-.158+v*(.39*u-.126)+spread,-.19-.173*v-.074*sin(u*Math.PI)*v+.067*gauss(u,.38,.077)*v);
      };
      add(grid(48,18,wing),material(0xa0bde5,48,0xa2eaff));
      piping(Array.from({length:32},(_,i)=>wing(i/31,1)),.004,edge);
      for(let i=1;i<6;i++)piping(Array.from({length:15},(_,j)=>wing(i/6,j/14)),.002,edge);
     }
    }
    continue;
   }
   const len=id===5?.997:boot||id===2?.875:.94;

   function contour(u){
    const a=TAU*u,c=cos(a),t=.5+.5*c;
    const z=-.212+(len+.212)*t;
    const width=.166+.038*cos(t*TAU)+.072*gauss(t,.76,.15);
    const pointed=id===5;
    const x=sin(a)*width*(1-(pointed?.42:.12)*smooth(.72,1,t))*(1+.32*gauss(t,.12,.14));
    const bottom=floor+heel*(1-smooth(.08,.62,t))+.014*smooth(.81,1,t);
    return {x,z,bottom,t};
   }
   function bandPoint(u,v){
    const {x,z,bottom,t}=contour(u);
    const height=.149+.141*(1-smooth(0,.30,t))+.045*smooth(.48,.80,t)-.079*smooth(.78,1,t);
    const inset=1-.044*v+.037*sin(v*PI);
    return new V(x*inset,bottom+height*v,(z-.29)*inset+.29);
   }
   const PI=Math.PI;
   // The vamp wraps over the toes while the throat narrows to the ankle.
   function instep(u,v){
    const p=bandPoint(u,1),a=u*TAU;
    const arc=smooth(0,1,v),reach=1-pow(1-v,1.65);
    const rise=0;
    p.x+=(.151*sin(a)-p.x)*arc;
    p.z+=(.171*cos(a)-p.z)*reach;
    p.y+=(rise-p.y)*v+.009*sin(PI*v);
    return p.lerp(ankle(u+.5),smooth(.86,1,v));
   }
   if(boot)add(grid(80,16,bandPoint),leather);
   if(boot)add(grid(80,28,instep),leather);
   else{
    const upper=(u,v)=>{
     const p=instep(u+.5,v),inset=.128*(1-smooth(.07,.25,v));
     p.x*=1-inset;p.z+=(.25-p.z)*inset;
     return p;
    };
    surface(96,36,upper);cover(52,upper,.85);
   }
   add(grid(80,6,(u,v)=>{
    const {x,z,bottom}=contour(u);
    return new V(x*v,bottom-.046,.30+(z-.30)*v);
   }),sole);
   add(grid(80,6,(u,v)=>{
    const {x,z,bottom}=contour(u),s=1+.017*sin(v*PI);
    return new V(x*s,bottom-.046*(1-v),.30+(z-.30)*s);
   }),sole);

   const ring=fn=>Array.from({length:80},(_,i)=>fn(i/80));
   piping(ring(u=>bandPoint(u,0)),.003,boot?welt:trim,true);
   add(grid(48,10,(u,v)=>{
    const radius=(boot?.133:id===2?.092:.017)+.003*(1-v)+(boot?.027:.08)*v**4;
    return new V(radius*sin(u*TAU),floor-.046+heel*v,-.064+.023*(1-v)+radius*.82*cos(u*TAU));
   }),leather);
   if(boot){
    const top=id===3?.38:1.23;
    function shaft(u,h){
     const y=h*top,a=TAU*u,c=legCenter(y,side),w=.034+.036*gauss(y,.045,.078)+.016*smooth(.78,.99,h);
     const x=(sampleProfile(y,1)+w)*sin(a)+c.x-origin.x;
     const z=(halfDepth(y)+w)*cos(a)+c.z-origin.z;
     return new V(x*cos(.095)-side*z*sin(.095),y,z*cos(.095)+side*x*sin(.095));
    }
    add(grid(80,38,shaft),leather);
    add(grid(80,8,(u,v)=>instep(u,.76).lerp(shaft(u,0),v)),leather);
    for(const h of [.12,.92,1])piping(ring(u=>shaft(u,h)),h===1?.016:.007,h===.92?trim:leather,true);
    add(grid(80,4,(u,v)=>shaft(u,1).lerp(new V(0,top-.02,0),v*.36)),leather);
    piping(Array.from({length:26},(_,i)=>shaft(side*.25,i/25)),.006,welt);
    if(id===3){
     for(let j=0;j<20;j++){const p=shaft(j/20,.93);bead(p.x,p.y,p.z,.028,.028,.028)}
     for(let j=0;j<6;j++){
      const a=j*PI/3; piping([new V(0,.18,.237),new V(.045*sin(a),.18+.045*cos(a),.237),new V(.09*sin(a),.18+.09*cos(a),.231)],.009)
     }
     bead(0,.18,.238,.033,.033,.033);
    }else{
     for(const h of [.16,.82]){
      add(grid(72,4,(u,v)=>{const p=shaft(u,h+.048*v);p.x*=1.055;p.z*=1.055;return p}),welt);
      const p=shaft(side*.18,h+.024);
      const buckle=add(new T.TorusGeometry(.05,.009,8,24),trim);
      buckle.position.copy(p.multiply(new V(1.09,1,1.09)));buckle.rotation.y=side*1.2;
     }
    }
   }else{
    function opening(u){return id===2?.155:.17+.062*cos(u*TAU)}
    // Round the toe box through the lip of the vamp, sharing the boundary
    // with the side walls instead of stacking a second cap on the edge.
    function upperEdge(u,v){
     const p=instep(u,v*opening(u));
     p.y+=.014;p.x*=1.08;p.z+=.012*cos(TAU*u);
     return p;
    }
    function shell(u,t){
     if(t<.39)return bandPoint(u,t/.58);
     if(t>.78)return upperEdge(u,(t-.58)/.42);
     const a=bandPoint(u,.39/.58),b=upperEdge(u,.20/.42);
     const mid=upperEdge(u,0);
     const q=(t-.39)/.39;
     return a.multiplyScalar((1-q)**2).addScaledVector(mid,2*q*(1-q)).addScaledVector(b,q*q);
    }
    add(grid(112,42,shell),leather);
    piping(ring(u=>shell(u,1)),.005,leather,true);
    if(id===2){
     add(grid(72,5,(u,v)=>{const p=instep(u,.61+.135*v);p.y+=.008;p.x*=1.06;return p}),leather);
     const p=instep(side*.21,.674);
     bead(p.x*1.07,p.y+.016,p.z,.027,.043,.043);
    }else{
     const center=shell(0,.875);center.y+=.009;
     for(let j=0;j<4;j++){
      const star=bead(0,center.y,center.z,.006,j%2?.043:.072,.006);
      star.rotation.x=.56;star.rotateZ(j*PI/4);
     }
     bead(0,center.y+.004,center.z,.014,.014,.014);
     bead(0,floor-.034,-.041,.021,.011,.018);
    }
   }
  }
  body.add(group);return group;
 }
 return {targets,update(){
  const id=fabric.wear[2]?fabric.shoe:-1;
  if(!pairs.has(id))pairs.set(id,makePair(id));
  for(const [k,g] of pairs)g.visible=k===id;
  this.floor=[-.75,-.78,-.61,-.58,-.58,-.83][id]??-.412;
  this.height=[1.50,1.57,1.54,1.72,2.68,1.62][id]??1.36;
  targets.length=0;
  for(const leg of legs)leg.foot=null;
  pairs.get(id).traverse(o=>{
   if(o.userData.sock){
    o.visible=fabric.wear[0];
    const foot=o.userData.leg;
    foot.stocking.foot=foot;
    if(foot.version!==foot.stocking.texture.version)foot.fit();
   }
   if(o.isMesh&&o.visible&&!o.userData.shadow)targets.push(o);
  });
 }};
})();
