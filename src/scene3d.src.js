// Plateau en 3D derrière le jeu : horloge dorée, projecteurs, sol brillant, poussières de lumière.
import {WebGLRenderer,Scene as S,PerspectiveCamera,Group,Mesh,TorusGeometry,CylinderGeometry,ConeGeometry,CircleGeometry,RingGeometry,MeshStandardMaterial,MeshBasicMaterial,ExtrudeGeometry,Shape,Color,PointLight,AmbientLight,SpotLight,Points,BufferGeometry,BufferAttribute,PointsMaterial,AdditiveBlending,DoubleSide,ShaderMaterial,PMREMGenerator,ACESFilmicToneMapping,Fog} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const c=document.getElementById('scene3d'),calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
try{
  const r=new WebGLRenderer({canvas:c,antialias:devicePixelRatio<2,powerPreference:'low-power'});let dpr=Math.min(devicePixelRatio,1.6);r.toneMapping=ACESFilmicToneMapping;r.toneMappingExposure=.95;
  const s=new S(),cam=new PerspectiveCamera(42,1,.1,100);s.background=new Color('#0a1236');s.fog=new Fog('#0a1236',14,34);
  s.environment=new PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.55;
  const or=new MeshStandardMaterial({color:'#f4b030',metalness:1,roughness:.24}),nuit=new MeshStandardMaterial({color:'#16285f',metalness:.55,roughness:.42}),h=new Group();s.add(h);
  const ajoute=(g,m,z=0)=>{const x=new Mesh(g,m);x.position.z=z;h.add(x);return x};
  ajoute(new TorusGeometry(5.2,.26,20,110),or);ajoute(new TorusGeometry(4.05,.09,14,96),or,.1);
  const fond=new Mesh(new CylinderGeometry(5.1,5.1,.3,90),nuit);fond.rotation.x=Math.PI/2;fond.position.z=-.3;h.add(fond);
  const f=new Shape();{const w=.2,l=.42,q=.12;f.moveTo(-w+q,-l);f.lineTo(w-q,-l);f.quadraticCurveTo(w,-l,w,-l+q);f.lineTo(w,l-q);f.quadraticCurveTo(w,l,w-q,l);f.lineTo(-w+q,l);f.quadraticCurveTo(-w,l,-w,l-q);f.lineTo(-w,-l+q);f.quadraticCurveTo(-w,-l,-w+q,-l)}
  const gb=new ExtrudeGeometry(f,{depth:.12,bevelSize:.05,bevelThickness:.05,bevelSegments:3}),coups=[];
  for(let i=0;i<12;i++){const m=or.clone();m.emissive=new Color('#ffb52e');m.emissiveIntensity=.25;const b=new Mesh(gb,m),a=i/12*Math.PI*2;b.position.set(Math.sin(a)*4.62,Math.cos(a)*4.62,.02);b.rotation.z=-a;h.add(b);coups.push(m)}
  h.position.set(0,2.1,-6);
  const sol=new Mesh(new CircleGeometry(15,64),new MeshStandardMaterial({color:'#101d55',metalness:.75,roughness:.28}));sol.rotation.x=-Math.PI/2;sol.position.y=-3.6;s.add(sol);
  const anneaux=[2.6,4.4,6.6].map((x,i)=>{const m=new Mesh(new RingGeometry(x,x+.07,90),new MeshBasicMaterial({color:'#f4b73b',transparent:true,opacity:.55-.13*i,side:DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(0,-3.58,-2.5);s.add(m);return m});
  const faisceaux=[-6.5,-3,3,6.5].map((x,i)=>{const m=new ShaderMaterial({transparent:true,depthWrite:false,blending:AdditiveBlending,side:DoubleSide,uniforms:{c:{value:new Color('#6f8dff')},o:{value:.2}},vertexShader:'varying vec2 u;varying vec3 n,v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;uniform float o;varying vec2 u;varying vec3 n,v;void main(){float b=pow(abs(dot(n,v)),2.2);gl_FragColor=vec4(c,o*b*u.y*u.y);}'}),g=new ConeGeometry(1.9,13,36,1,true);g.translate(0,-6.5,0);const k=new Mesh(g,m);k.position.set(x,8.6,-4.5+(i%2));s.add(k);return k});
  const n=130,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*18;pos[i*3+1]=Math.random()*12-3.5;pos[i*3+2]=-Math.random()*9+1}
  const gp=new BufferGeometry();gp.setAttribute('position',new BufferAttribute(pos,3));const pou=new Points(gp,new PointsMaterial({color:'#ffd98a',size:.05,transparent:true,opacity:.7,blending:AdditiveBlending,depthWrite:false}));s.add(pou);
  s.add(new AmbientLight('#5b78ff',.5));const l1=new PointLight('#4c6dff',90,30);l1.position.set(0,3,1);s.add(l1);const l2=new SpotLight('#ffe2a0',260,30,.6,.7);l2.position.set(4,9,5);l2.target=h;s.add(l2);
  const H={'':'#4c6dff',vert:'#22d06c',orange:'#ff8a1e',rouge:'#ff1f3d',or:'#ffb52e'},but=new Color(H['']),teint=but.clone();let vit=0,vitB=0,choc=0,rot=0,vu=0,lents=0,av=0,mort=false;
  const taille=()=>{const w=innerWidth,y=innerHeight;r.setPixelRatio(dpr);r.setSize(w,y,false);cam.aspect=w/y;cam.position.z=w<y?13.5:9.5;cam.updateProjectionMatrix();if(calme)dessine(0)};
  const dessine=t=>{teint.lerp(but,.06);l1.color.copy(teint);l1.intensity=90+choc*160;s.background.copy(teint).multiplyScalar(.07).lerp(new Color('#0a1236'),.72);s.fog.color.copy(s.background);vit+=(vitB-vit)*.03;rot+=.0012+vit*.03;h.rotation.z=-rot*.35;h.rotation.y=Math.sin(t/4200)*.22;h.rotation.x=Math.cos(t/5300)*.08;h.scale.setScalar(1+choc*.05);choc*=.93;
    const k=Math.floor(t/260)%12;coups.forEach((m,i)=>m.emissiveIntensity=.2+(i==k?.9:0)+choc);faisceaux.forEach((b,i)=>{b.rotation.z=Math.sin(t/2600+i*1.7)*.28*(1+vit*.3);b.material.uniforms.c.value.copy(teint).lerp(new Color('#fff'),.35);b.material.uniforms.o.value=.2+choc*.25});
    anneaux.forEach((a,i)=>{a.material.color.copy(teint).lerp(new Color('#ffd070'),.5);a.scale.setScalar(1+Math.sin(t/900-i)*.015+choc*.1)});for(let i=0;i<n;i++){pos[i*3+1]+=.004+vit*.01;if(pos[i*3+1]>8.5)pos[i*3+1]=-3.5}gp.attributes.position.needsUpdate=true;
    cam.position.x=Math.sin(t/6100)*.7;cam.position.y=.9+Math.sin(t/4700)*.25;cam.lookAt(0,1.1,-4);r.render(s,cam)};
  addEventListener('resize',taille);taille();document.documentElement.classList.add('avec3d');
  // 30 images par seconde suffisent pour un décor ; si le téléphone rame, on allège puis on coupe
  const boucle=t=>{if(mort)return;requestAnimationFrame(boucle);if(document.hidden||t-vu<30)return;const d=t-vu;vu=t;const a=performance.now();dessine(t);const cout=performance.now()-a;if(d<400&&(d>70||cout>24))lents++;else lents=Math.max(0,lents-.5);
    if(lents>25){lents=0;if(av++==0){dpr=1;taille()}else{mort=true;document.documentElement.classList.remove('avec3d');r.dispose()}}};
  if(!calme)requestAnimationFrame(boucle);
  window.Scene={humeur:x=>{but.set(H[x]||H['']);if(calme){teint.copy(but);dessine(0)}},roule:v=>vitB=v,impact:(v=1)=>choc=Math.min(2,choc+v*.7)};window.Scene.humeur(document.body.dataset.h||'');
}catch(e){console.warn('Décor 3D indisponible, décor simple utilisé.',e)}
