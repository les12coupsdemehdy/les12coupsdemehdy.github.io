// La Trappe : le plateau en 3D. Tout est dessiné par le code (aucun modèle extérieur).
// La page dit quoi montrer (Plateau.trappes, Plateau.argent, Plateau.ouvre…) et place ses boutons sur les rectangles rendus par Plateau.rects().
import {WebGLRenderer,Scene,PerspectiveCamera,Group,Mesh,InstancedMesh,Object3D,BoxGeometry,PlaneGeometry,CylinderGeometry,TorusGeometry,ConeGeometry,ExtrudeGeometry,ShapeGeometry,Shape,Path,MeshStandardMaterial,MeshBasicMaterial,ShaderMaterial,Color,Vector3,CanvasTexture,SRGBColorSpace,RepeatWrapping,AdditiveBlending,DoubleSide,BackSide,DirectionalLight,PointLight,HemisphereLight,PMREMGenerator,ACESFilmicToneMapping,Fog,Points,PointsMaterial,BufferGeometry,BufferAttribute,DynamicDrawUsage} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const FLUO='#39ff5a',NOIR='#040805',ROUGE='#ff2b3d',calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
const L=2.7,P=1.95,H=1.5,OL=2.28,OP=1.52; // socle : largeur, profondeur, hauteur, puis l'ouverture
const c=document.getElementById('plateau3d');
try{
  const r=new WebGLRenderer({canvas:c,antialias:true,powerPreference:'high-performance'});let dpr=Math.min(devicePixelRatio||1,1.75);
  r.toneMapping=ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  const s=new Scene(),cam=new PerspectiveCamera(36,1,.1,90);s.background=new Color(NOIR);s.fog=new Fog(NOIR,13,30);
  s.environment=new PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.42;
  const toile=(w,h,f)=>{const k=document.createElement('canvas');k.width=w;k.height=h;f(k.getContext('2d'),w,h);const t=new CanvasTexture(k);t.colorSpace=SRGBColorSpace;t.anisotropy=4;return t};
  // ---------- matières ----------
  const metal=new MeshStandardMaterial({color:'#101512',metalness:.85,roughness:.38}),porte=new MeshStandardMaterial({color:'#2a322d',metalness:.8,roughness:.34}),neon=new MeshBasicMaterial({color:FLUO,toneMapped:false});
  const billet=toile(256,132,(x,w,h)=>{x.fillStyle='#bff7c6';x.fillRect(0,0,w,h);x.fillStyle='#1fae45';x.fillRect(5,5,w-10,h-10);x.strokeStyle='#bff7c6';x.lineWidth=4;x.strokeRect(16,16,w-32,h-32);x.fillStyle='#0b5a26';x.beginPath();x.arc(w/2,h/2,38,0,7);x.fill();x.fillStyle='#d9ffe0';x.beginPath();x.moveTo(w/2,h/2-24);x.lineTo(w/2+25,h/2+22);x.lineTo(w/2+11,h/2+22);x.lineTo(w/2,h/2+2);x.lineTo(w/2-11,h/2+22);x.lineTo(w/2-25,h/2+22);x.fill();for(const a of[40,w-40]){x.beginPath();x.arc(a,h/2,9,0,7);x.fill()}});
  const dessus=toile(256,132,(x,w,h)=>{x.drawImage(billet.image,0,0);x.fillStyle='#f4f7f2';x.fillRect(w*.39,0,w*.22,h);x.fillStyle='#c9d2c8';x.fillRect(w*.39,0,3,h);x.fillRect(w*.61-3,0,3,h);x.fillStyle='#14321c';x.font='800 30px Saira,sans-serif';x.textAlign='center';x.save();x.translate(w/2,h/2);x.rotate(-Math.PI/2);x.fillText('25 000',0,11);x.restore()});
  const tranche=toile(128,32,(x,w,h)=>{for(let i=0;i<h;i+=4){x.fillStyle=i%8?'#7fe295':'#178a37';x.fillRect(0,i,w,4)}x.fillStyle='#eef3ec';x.fillRect(w*.39,0,w*.22,h)}),bout=toile(32,32,(x,w,h)=>{for(let i=0;i<h;i+=4){x.fillStyle=i%8?'#7fe295':'#178a37';x.fillRect(0,i,w,4)}});
  const mb=t=>new MeshStandardMaterial({map:t,roughness:.62,metalness:0,emissive:'#ffffff',emissiveMap:t,emissiveIntensity:.16});
  const lueur=toile(256,256,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);x.shadowColor='#fff';x.fillStyle='#fff';x.shadowBlur=60;x.shadowOffsetX=1000;for(let i=0;i<2;i++)x.fillRect(66-1000,66,w-132,h-132)});
  const halo=(col,o)=>new MeshBasicMaterial({map:lueur,color:col,transparent:true,opacity:o,blending:AdditiveBlending,depthWrite:false,toneMapped:false});
  // ---------- décor : sol, anneau et barres de néon de l'affiche ----------
  const dalle=toile(256,256,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#d5d5d5';x.fillRect(0,0,w/2,h/2);x.fillRect(w/2,h/2,w/2,h/2);x.strokeStyle='#5a5a5a';x.lineWidth=3;x.strokeRect(0,0,w/2,h/2);x.strokeRect(w/2,h/2,w/2,h/2)});dalle.wrapS=dalle.wrapT=RepeatWrapping;dalle.repeat.set(.16,.16);
  const matSol=new MeshStandardMaterial({color:'#0a130d',map:dalle,metalness:.7,roughness:.42,envMapIntensity:.45});let sol=null;
  const poseSol=trous=>{if(sol){s.remove(sol);sol.geometry.dispose()}const f=new Shape();f.moveTo(-30,-30);f.lineTo(30,-30);f.lineTo(30,30);f.lineTo(-30,30);for(const[x,z]of trous){const p=new Path(),a=OL/2+.05,b=OP/2+.05;p.moveTo(x-a,-z-b);p.lineTo(x-a,-z+b);p.lineTo(x+a,-z+b);p.lineTo(x+a,-z-b);f.holes.push(p)}sol=new Mesh(new ShapeGeometry(f),matSol);sol.rotation.x=-Math.PI/2;s.add(sol)};
  const anneau=new Group();s.add(anneau);
  {const bande=new Mesh(new CylinderGeometry(4.6,4.6,.95,60,1,true),new MeshStandardMaterial({color:'#0d120f',metalness:.9,roughness:.3,side:DoubleSide}));anneau.add(bande);
   for(const y of[-.5,.5]){const t=new Mesh(new TorusGeometry(4.6,y<0?.075:.03,10,90),neon);t.rotation.x=Math.PI/2;t.position.y=y;anneau.add(t)}
   for(let i=0;i<12;i++){const a=i/12*Math.PI*2,m=new Mesh(new BoxGeometry(.09,1.02,.09),metal);m.position.set(Math.cos(a)*4.63,0,Math.sin(a)*4.63);m.rotation.y=-a;anneau.add(m)}}
  const barres=[];for(const[x,y,z,a,l]of[[-7.4,4.2,-7,.62,9],[-8.8,3,-6,-.62,8],[7.4,4.2,-7,-.62,9],[8.8,3,-6,.62,8],[-6,1,-9.5,-.62,6],[6,1,-9.5,.62,6]]){const m=new Mesh(new BoxGeometry(.34,l,.12),new MeshBasicMaterial({color:FLUO,toneMapped:false}));m.position.set(x,y,z);m.rotation.z=a;s.add(m);const g=new Mesh(new PlaneGeometry(3.6,l*1.75),halo(FLUO,.22));g.position.set(x,y,z-.1);g.rotation.z=a;s.add(g);barres.push(m.material)}
  const matF=()=>new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,side:DoubleSide,uniforms:{c:{value:new Color(FLUO)},o:{value:.16}},vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;uniform float o;varying vec2 u;varying vec3 n,v;void main(){float b=pow(abs(dot(n,v)),2.);gl_FragColor=vec4(c,o*b*u.y*u.y);}'});
  const faisceaux=[-5,-1.8,1.8,5].map(x=>{const g=new ConeGeometry(1.5,13,30,1,true);g.translate(0,-6.5,0);const m=new Mesh(g,matF());m.position.set(x,11,-5.5);s.add(m);return m});
  s.add(new HemisphereLight('#c9ffd4','#06130a',.7));const cle=new DirectionalLight('#f3fff5',1.7);cle.position.set(2.5,9,6);s.add(cle);const vert=new PointLight(FLUO,55,26);vert.position.set(0,5,-2.5);s.add(vert);
  const np=90,pp=new Float32Array(np*3);for(let i=0;i<np;i++){pp[i*3]=(Math.random()-.5)*17;pp[i*3+1]=Math.random()*9;pp[i*3+2]=-Math.random()*11+4}
  const gp=new BufferGeometry();gp.setAttribute('position',new BufferAttribute(pp,3));s.add(new Points(gp,new PointsMaterial({color:'#9dffae',size:.045,transparent:true,opacity:.75,blending:AdditiveBlending,depthWrite:false})));
  // le podium de l'écran de fin
  const podium=new Group();podium.visible=false;s.add(podium);
  {const b=new Mesh(new CylinderGeometry(2.5,2.85,.8,64),metal);b.position.y=.4;podium.add(b);const t=new Mesh(new TorusGeometry(2.36,.06,10,80),neon);t.rotation.x=Math.PI/2;t.position.y=.82;podium.add(t);const t2=new Mesh(new TorusGeometry(2.87,.045,8,80),neon);t2.rotation.x=Math.PI/2;t2.position.y=.04;podium.add(t2);const g=new Mesh(new PlaneGeometry(11,11),halo(FLUO,.4));g.rotation.x=-Math.PI/2;g.position.y=.02;podium.add(g)}
  // ---------- les trappes ----------
  const rond=(f,l,p,q)=>{const x=l/2,y=p/2;f.moveTo(-x+q,-y);f.lineTo(x-q,-y);f.quadraticCurveTo(x,-y,x,-y+q);f.lineTo(x,y-q);f.quadraticCurveTo(x,y,x-q,y);f.lineTo(-x+q,y);f.quadraticCurveTo(-x,y,-x,y-q);f.lineTo(-x,-y+q);f.quadraticCurveTo(-x,-y,-x+q,-y);return f};
  const cadre=(l,p,q,e,h)=>{const f=rond(new Shape(),l,p,q);f.holes.push(rond(new Path(),l-e*2,p-e*2,Math.max(.01,q-e)));return new ExtrudeGeometry(f,{depth:h,bevelEnabled:false,curveSegments:6})};
  const fs=rond(new Shape(),L-.08,P-.08,.16);fs.holes.push(rond(new Path(),OL,OP,.03));
  const G={socle:new ExtrudeGeometry(fs,{depth:H-.08,bevelSize:.04,bevelThickness:.04,bevelSegments:2,curveSegments:6}),bord:cadre(OL+.13,OP+.13,.07,.055,.03),pied:cadre(L+.1,P+.1,.2,.05,.04),porte:new BoxGeometry(OL/2-.015,.09,OP-.03),filet:new BoxGeometry(.03,.012,OP-.1),puits:new BoxGeometry(OL,7,OP),face:cadre(L-.3,H-.22,.1,.028,.012),fond:new PlaneGeometry(L*2.1,P*2.3)};
  const matPuits=()=>new ShaderMaterial({side:BackSide,uniforms:{c:{value:new Color(FLUO)},o:{value:.9}},vertexShader:'varying float y;void main(){y=(position.y+3.5)/7.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float o;varying float y;void main(){gl_FragColor=vec4(mix(vec3(.004,.012,.006),c,o*pow(y,5.)),1.);}'});
  let T=[];
  const place={4:[[-1.46,-1.95],[1.46,-1.95],[-1.46,1.95],[1.46,1.95]],3:[[-1.46,-1.95],[1.46,-1.95],[0,1.95]],2:[[-1.46,0],[1.46,0]]},large={4:[-4.65,-1.55,1.55,4.65],3:[-3.1,0,3.1],2:[-1.65,1.65]};
  function cree(x,z){const g=new Group();g.position.set(x,0,z);const m=new MeshBasicMaterial({color:FLUO,toneMapped:false}),hal=halo(FLUO,.3),pu=matPuits();
    const so=new Mesh(G.socle,metal.clone());so.rotation.x=-Math.PI/2;so.position.y=.04;g.add(so);
    const bo=new Mesh(G.bord,m);bo.rotation.x=-Math.PI/2;bo.position.y=H+.002;g.add(bo);const pi=new Mesh(G.pied,m);pi.rotation.x=-Math.PI/2;pi.position.y=.01;g.add(pi);
    const fa=new Mesh(G.face,m);fa.position.set(0,H/2+.01,P/2+.002);g.add(fa);const fo=new Mesh(G.fond,hal);fo.rotation.x=-Math.PI/2;fo.position.y=.012;g.add(fo);
    const pt=new Mesh(G.puits,pu);pt.position.y=H-3.5;g.add(pt);
    const v=[-1,1].map(k=>{const p=new Group();p.position.set(k*OL/2,H-.05,0);const d=new Mesh(G.porte,porte);d.position.x=-k*(OL/4);p.add(d);const f=new Mesh(G.filet,m);f.position.set(-k*(OL/2-.03),.05,0);p.add(f);g.add(p);return p});
    s.add(g);return{g,x,z,m,hal,pu,v,so:so.material,ang:0,vit:0,but:0,n:0,etat:'',cible:new Color(FLUO),fort:1,montre:0}}
  function retire(t){s.remove(t.g);t.m.dispose();t.hal.dispose();t.pu.dispose();t.so.dispose()}
  // ---------- les liasses ----------
  const MAX=64,LB=.66,HB=.165,PB=.36,o3=new Object3D(),lias=new InstancedMesh(new BoxGeometry(LB,HB,PB),[mb(bout),mb(bout),mb(dessus),mb(dessus),mb(tranche),mb(tranche)],MAX);lias.instanceMatrix.setUsage(DynamicDrawUsage);lias.frustumCulled=false;s.add(lias);
  const B=[...Array(MAX)].map(()=>({e:0,p:new Vector3(0,-50,0),b:new Vector3(),v:new Vector3(),r:new Vector3(),w:new Vector3(),j:0,t:0,tr:-1,k:0}));
  const NV=90,vol=new InstancedMesh(new PlaneGeometry(.62,.32),new MeshStandardMaterial({map:billet,side:DoubleSide,roughness:.7,emissive:'#ffffff',emissiveMap:billet,emissiveIntensity:.25}),NV);vol.instanceMatrix.setUsage(DynamicDrawUsage);vol.frustumCulled=false;s.add(vol);const V=[...Array(NV)].map(()=>({e:0,p:new Vector3(0,-50,0),v:new Vector3(),r:new Vector3(),w:new Vector3(),t:0}));
  const NO=26,piece=new InstancedMesh(new CylinderGeometry(.2,.2,.05,24),new MeshStandardMaterial({color:'#ffc53d',metalness:1,roughness:.22,emissive:'#a86400',emissiveIntensity:.35}),NO);piece.instanceMatrix.setUsage(DynamicDrawUsage);piece.frustumCulled=false;s.add(piece);const O=[...Array(NO)].map(()=>({e:0,p:new Vector3(0,-50,0),v:new Vector3(),r:new Vector3(),w:new Vector3(),t:0}));
  const al=a=>(Math.random()-.5)*a;
  function range(tr){ // place les liasses d'une trappe (ou du podium, -2) en piles régulières
    const l=B.filter(b=>b.tr==tr&&b.e==1).sort((a,b)=>a.k-b.k),n=l.length,max=tr==-2?6:tr>=0&&T.length==2?7:6,col=tr==-2?Math.min(9,Math.ceil(n/5)):Math.min(6,Math.ceil(n/max)),li=col>6?3:col>3?2:1,pl=Math.ceil(col/li),x0=tr==-2?0:T[tr].x,z0=tr==-2?0:T[tr].z,y0=tr==-2?.83:H+.03;
    l.forEach((b,i)=>{const q=i%col,a=q%pl,z=Math.floor(q/pl),nb=z==li-1?col-pl*(li-1):pl;b.b.set(x0+(a-(nb-1)/2)*(LB+.05)+Math.sin(b.j*9)*.02,y0+HB/2+Math.floor(i/col)*(HB+.004),z0+(z-(li-1)/2)*(PB+.07)+Math.cos(b.j*7)*.02);b.ry=Math.sin(b.j*13)*.09})}
  let ordre=0;
  function argent(tr,n){n=Math.max(0,Math.min(40,n));const l=B.filter(b=>b.tr==tr&&b.e==1).sort((a,b)=>a.k-b.k);
    while(l.length>n){const b=l.pop();b.e=3;b.t=0;b.v.set(al(1),3.2,al(1))}
    let k=l.length,d=0;while(k<n){const b=B.find(b=>!b.e)||B.find(b=>b.e>1);if(!b)break;b.e=1;b.tr=tr;b.k=ordre++;b.j=Math.random();b.t=-(d++)*(n-l.length>12?.018:.035);b.neuf=true;b.v.set(0,0,0);b.r.set(al(.6),0,al(.6));k++}
    range(tr);for(const b of B)if(b.neuf){b.neuf=false;b.p.set(b.b.x+al(.2),b.b.y+2.3+Math.random()*.5,b.b.z+al(.2))}
    if(tr>=0&&T[tr])T[tr].n=n}
  function videTout(){for(const b of B){b.e=0;b.p.y=-50;b.tr=-1}for(const v of[...V,...O]){v.e=0;v.p.y=-50}}
  function envol(x,y,z,n,haut){for(const v of V){if(n<=0)break;if(v.e)continue;n--;v.e=1;v.t=0;v.p.set(x+al(1.8),y+Math.random()*.4,z+al(1.1));v.v.set(al(2.6),haut+Math.random()*2.6,al(2)+.6);v.r.set(al(6),al(6),al(6));v.w.set(al(9),al(9),al(9))}}
  function pluie(or){for(const v of V){v.e=2;v.t=0;v.p.set(al(9),6+Math.random()*9,al(5)+1);v.v.set(0,-1.5-Math.random()*1.3,0);v.r.set(al(6),al(6),al(6));v.w.set(al(4),al(4),al(4))}if(or)for(const v of O){v.e=2;v.t=0;v.p.set(al(8),6+Math.random()*9,al(4)+1);v.v.set(0,-3-Math.random()*2,0);v.r.set(al(6),al(6),al(6));v.w.set(al(8),al(8),al(8))}}
  // ---------- caméra ----------
  let zone=null,mode='menu',ouBase=new Vector3(0,1,0),posBase=new Vector3(0,3,12),ou=new Vector3(0,1,0),pos=new Vector3(0,3,12),butOu=new Vector3(),butPos=new Vector3(),vite=.06,secousse=0,tens=0,tensB=0,voixV=0,W=0,Y=0,tempsV=0;
  const v3=new Vector3(),dir=new Vector3();
  const portrait=()=>!zone||zone.w/zone.h<1.55;
  function optique(){cam.fov=mode=='jeu'?(portrait()?25:20):36;const z=zone||{x:0,y:0,w:W,h:Y};cam.aspect=z.w/z.h;cam.setViewOffset(z.w,z.h,-z.x,-z.y,W,Y);cam.updateProjectionMatrix()}
  function cadre3(){ // recule juste assez pour que les trappes remplissent la zone
    optique();const lat=portrait();const a=(mode=='jeu'?(lat?52:36):mode=='fin'?15:16)*Math.PI/180;dir.set(0,Math.sin(a),Math.cos(a));
    if(mode!='jeu'){const h=mode=='fin'?1.45:2.2;ouBase.set(0,h,0);const f=Math.tan(cam.fov*Math.PI/360),d=Math.max((mode=='fin'?3.3:5)/f/cam.aspect,(mode=='fin'?2.6:4)/f);posBase.copy(ouBase).addScaledVector(dir,Math.min(d,26));return}
    const pts=[];for(const t of T)for(const x of[-L/2,L/2])for(const z of[-P/2,P/2])for(const y of[0,H+(z<0?.55:0)])pts.push([t.x+x,y,t.z+z]);
    let d=14;ouBase.set(0,H/2,0);const sauve=[cam.position.clone(),cam.quaternion.clone()];
    for(let i=0;i<9;i++){cam.position.copy(ouBase).addScaledVector(dir,d);cam.lookAt(ouBase);cam.updateMatrixWorld();cam.clearViewOffset();cam.updateProjectionMatrix();let x0=9,x1=-9,y0=9,y1=-9;for(const q of pts){v3.set(q[0],q[1],q[2]).project(cam);x0=Math.min(x0,v3.x);x1=Math.max(x1,v3.x);y0=Math.min(y0,v3.y);y1=Math.max(y1,v3.y)}
      const k=Math.max((x1-x0)/1.98,(y1-y0)/1.98);const f=Math.tan(cam.fov*Math.PI/360)*d,my=(y0+y1)/2*f;ouBase.z-=my*Math.sin(a);ouBase.y+=my*Math.cos(a);d*=1+(k-1)*.8}
    posBase.copy(ouBase).addScaledVector(dir,d);cam.position.copy(sauve[0]);cam.quaternion.copy(sauve[1]);optique()}
  let suivi=null,sig='';
  function rects(){cam.updateMatrixWorld();const px=(x,y,z)=>{v3.set(x,y,z).project(cam);return[(v3.x+1)/2*W,(1-v3.y)/2*Y]};
    return T.map(t=>{const a=px(t.x-L/2+.12,H-.08,t.z+P/2),b=px(t.x+L/2-.12,.1,t.z+P/2),h=px(t.x-L/2,H,t.z-P/2),h2=px(t.x+L/2,H,t.z-P/2),g=px(t.x-L/2+.12,.1,t.z+P/2),d=px(t.x+L/2-.12,H-.08,t.z+P/2),x=Math.min(h[0],a[0]),x2=Math.max(h2[0],d[0]),fx=Math.max(a[0],g[0]),f2=Math.min(b[0],d[0]);return{x,y:h[1],w:x2-x,h:b[1]-h[1],fx,fy:a[1],fw:f2-fx,fh:b[1]-a[1]}})}
  const taille=()=>{W=innerWidth;Y=innerHeight;r.setPixelRatio(dpr);r.setSize(W,Y,false);cadre3();butOu.copy(ouBase);butPos.copy(posBase);sig=''};
  // ---------- animation ----------
  const but=new Color(FLUO),cc=new Color();
  function anime(dt,t){
    for(const q of T){ // portes à ressort, puis couleurs
      const f=(q.but-q.ang)*(q.but>.1?95:60)-q.vit*(q.but>.1?6.5:13);q.vit+=f*dt;q.ang+=q.vit*dt;if(q.ang<0){q.ang=0;q.vit=0}q.v[0].rotation.z=-q.ang;q.v[1].rotation.z=q.ang;
      const batt=tens&&!q.etat?.72+.28*Math.sin(t*.021+q.x):1;cc.copy(q.cible).multiplyScalar(q.fort*batt);q.m.color.lerp(cc,1-Math.pow(.0002,dt));q.hal.color.copy(q.m.color);q.hal.opacity+=((q.etat=='sauve'?.75:q.n?.46:q.etat=='masque'?0:.24)-q.hal.opacity)*.1;q.pu.uniforms.c.value.copy(q.cible);
      q.g.position.x=q.x+(tens&&!q.etat?al(.022*tens):0)}
    for(const b of B){if(!b.e)continue;b.t+=dt;if(b.t<0)continue;
      if(b.e==1){v3.copy(b.b).sub(b.p);if(b.p.y>b.b.y+.02){b.v.y-=26*dt;b.p.y=Math.max(b.b.y,b.p.y+b.v.y*dt);if(b.p.y==b.b.y)b.v.y=0;b.p.x+=v3.x*.2;b.p.z+=v3.z*.2}else b.p.lerp(b.b,.25);b.r.x*=.86;b.r.z*=.86;b.r.y+=((b.ry||0)-b.r.y)*.2}
      else if(b.e==2){b.v.y-=17*dt;b.p.addScaledVector(b.v,dt);b.r.addScaledVector(b.w,dt);const q=T[b.tr];if(q&&b.p.y<H){b.p.x=Math.max(q.x-OL/2+.3,Math.min(q.x+OL/2-.3,b.p.x));b.p.z=Math.max(q.z-OP/2+.2,Math.min(q.z+OP/2-.2,b.p.z))}if(b.p.y<-7){b.e=0;b.p.y=-50}}
      else{b.v.y+=9*dt;b.p.addScaledVector(b.v,dt);if(b.t>.28){b.e=0;b.p.y=-50}}}
    for(const l of[V,O])for(const v of l){if(!v.e)continue;v.t+=dt;if(v.e==1){v.v.y-=6*dt;v.v.multiplyScalar(1-1.1*dt);if(v.t>3.2){v.e=0;v.p.y=-50}}else{v.p.x+=Math.sin(t*.0016+v.r.y)*dt*.7;if(v.p.y<-1)v.p.y+=11}v.p.addScaledVector(v.v,dt);v.r.addScaledVector(v.w,dt)}
    const ecrit=(im,l)=>{l.forEach((b,i)=>{o3.position.copy(b.p);o3.rotation.set(b.r.x,b.r.y,b.r.z);const k=b.e==3?Math.max(.01,1-b.t/.28):1;o3.scale.setScalar(k);o3.updateMatrix();im.setMatrixAt(i,o3.matrix)});im.instanceMatrix.needsUpdate=true};ecrit(lias,B);ecrit(vol,V);ecrit(piece,O);
    tens+=(tensB-tens)*.08;voixV+=((window.Son&&window.Son.bouche?window.Son.bouche():0)-voixV)*.35;
    const p=1+Math.sin(t*.0021)*.06+voixV*.9;neon.color.set(FLUO).multiplyScalar(.82*p+.18);barres.forEach((m,i)=>m.color.set(FLUO).multiplyScalar(.55+.35*Math.sin(t*.0012+i*1.3)*(1-tens*.4)+voixV*.4-tens*.2));
    anneau.position.set(0,mode=='jeu'?6.6:mode=='fin'?5:5.6,mode=='jeu'?-6.6:-1.2);anneau.rotation.set(.1+Math.sin(t*.0005)*.05,t*.00012,Math.sin(t*.0004)*.05);anneau.scale.setScalar(mode=='fin'?.82:1);
    vert.intensity=55+voixV*60-tens*28;vert.color.copy(but);faisceaux.forEach((f,i)=>{f.rotation.z=Math.sin(t*.0004+i*1.9)*.32;f.material.uniforms.o.value=.13+voixV*.1-tens*.06;f.material.uniforms.c.value.copy(but)});
    for(let i=0;i<np;i++){pp[i*3+1]+=dt*.12;if(pp[i*3+1]>9)pp[i*3+1]=0}gp.attributes.position.needsUpdate=true;
    // caméra
    const k=1-Math.pow(1-vite,dt*60);ou.lerp(butOu,k);pos.lerp(butPos,k);secousse*=Math.pow(.02,dt);cam.position.copy(pos);if(mode!='jeu'&&!calme){cam.position.x+=Math.sin(t*.00025)*1.1;cam.position.y+=Math.sin(t*.00032)*.18}
    if(tens>.05)cam.position.addScaledVector(v3.copy(ou).sub(pos),tens*.05);cam.position.x+=al(secousse);cam.position.y+=al(secousse);cam.lookAt(ou);const db=cam.position.distanceTo(ou);s.fog.near=db+2;s.fog.far=db+17}
  let haut=true,vu=0,lents=0,av=0,mort=false,actif=true;
  function image(t){if(mort)return;requestAnimationFrame(image);if(document.hidden||!actif)return;const calmeJeu=mode!='jeu';if(calmeJeu&&t-vu<30)return;const dt=Math.min(.045,(t-vu)/1000||.016),ec=t-vu;vu=t;anime(dt,t);r.render(s,cam);
    if(mode=='jeu'&&suivi){const q=[cam.position.x,cam.position.y,cam.position.z,W,Y,zone&&zone.y,T.length].map(x=>Math.round((x||0)*400)).join();if(q!=sig){sig=q;suivi(rects())}}
    if(ec<400&&ec>(calmeJeu?72:44))lents++;else lents=Math.max(0,lents-.34);if(lents>45&&av<2){lents=0;av++;dpr=av==1?1.2:.85;taille()}}
  addEventListener('resize',taille);taille();ou.copy(ouBase);pos.copy(posBase);poseSol([]);document.documentElement.classList.add('avec3d');requestAnimationFrame(image);
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();mort=true;document.documentElement.classList.remove('avec3d');window.Plateau=null;dispatchEvent(new Event('plateauperdu'))});
  window.Plateau={
    actif(b){actif=b;vu=0},
    zone(z){zone=z;taille()},suit(f){suivi=f;sig=''},rects:()=>{const a=[cam.position.clone(),cam.quaternion.clone()];cam.position.copy(posBase);cam.lookAt(ouBase);const l=rects();cam.position.copy(a[0]);cam.quaternion.copy(a[1]);return l},
    menu(){mode='menu';zone=null;suivi=null;tensB=0;but.set(FLUO);T.forEach(retire);T=[];videTout();podium.visible=false;poseSol([]);taille();vite=.05},
    // n trappes neuves, fermées et vides
    trappes(n,direct){mode='jeu';podium.visible=false;tensB=0;but.set(FLUO);T.forEach(retire);videTout();haut=portrait();const l=haut?place[n]:large[n].map(x=>[x,0]);T=l.map(([x,z])=>cree(x,z));poseSol(l);cadre3();butOu.copy(ouBase);butPos.copy(posBase);vite=.075;if(direct){ou.copy(ouBase);pos.copy(posBase)}else{ou.copy(ouBase);pos.copy(posBase).addScaledVector(dir,3.5);pos.x+=2.4}sig=''},
    tourne:()=>T.length>0&&haut!=portrait(), // le téléphone a pivoté : il faut ranger les trappes autrement
    argent(c,n){if(T[c])argent(c,n)},
    masque(c){const q=T[c];if(!q||q.etat)return;q.etat='masque';q.cible.set('#0d2413');q.fort=1;q.so.color.set('#070a08');argent(c,0)},
    tension(b){tensB=b?1:0},
    ouvre(c,fort){const q=T[c];if(!q)return;q.etat='ouverte';q.cible.set(fort?ROUGE:'#2b5a36');q.but=1.62;if(fort){secousse=.16;vite=.11;butOu.copy(ouBase).lerp(v3.set(q.x,H,q.z),.5);butPos.copy(posBase).lerp(v3.set(q.x,H,q.z),.24)}else secousse=Math.max(secousse,.035);
      const l=B.filter(b=>b.tr==c&&b.e==1);for(const b of l){b.e=2;b.t=0;b.v.set(al(1.3),-.4-Math.random()*1.2,al(1));b.w.set(al(9),al(5),al(9))}if(l.length)envol(q.x,H+.3,q.z,Math.min(34,8+l.length),2.4);q.n=0},
    revient(){vite=.05;butOu.copy(ouBase);butPos.copy(posBase)},
    sauve(c){const q=T[c];if(!q)return;q.etat='sauve';q.cible.set(FLUO);q.fort=1.5;tensB=0},
    // le bouclier : tout remonte
    remonte(c,n){const q=T[c];if(!q)return;q.but=0;q.etat='sauve';q.cible.set(FLUO);q.fort=1.5;argent(c,n)},
    fin(n){mode='fin';suivi=null;tensB=0;T.forEach(retire);T=[];videTout();podium.visible=true;poseSol([]);taille();pos.copy(posBase);pos.y+=3;ou.copy(ouBase);butPos.copy(posBase);butOu.copy(ouBase);vite=.035;but.set(n?FLUO:ROUGE);if(n){setTimeout(()=>mode=='fin'&&argent(-2,Math.min(40,n)),350);if(!calme)pluie(n>=20)}},
    intro(){mode='menu';zone=null;taille();pos.copy(posBase);pos.y+=6;pos.z+=7;vite=.028;butPos.copy(posBase);butOu.copy(ouBase);if(!calme)pluie(false)},
    secoue(k){secousse=k||.1}};
  dispatchEvent(new Event('plateaupret'));
}catch(e){console.warn('3D indisponible',e&&e.message);window.Plateau=null}
