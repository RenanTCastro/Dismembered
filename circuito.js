"use strict";
/* ----- serra em circuito: Anel de Sucata e Cruzamento -----
   Piso inteiro (ninguém cai); a serra corre num trilho fechado que encosta no chão: tem que pular.
   Mesmas medidas do wireframe (1280×720), convertidas: mundo = wireframe/2 + (-80,-90). */
const dsCirc=()=>duMap=='anel'||duMap=='cruz';
const CI_R=17,CI_VEL=2.3;
const CI_PLATS={
  anel:[dsPlat(-70,550,205,false),dsPlat(23,133,125,true),dsPlat(347,457,125,true)],
  cruz:[dsPlat(-70,550,205,false),dsPlat(79,170,105,true),dsPlat(310,401,105,true),dsPlat(60,125,155,true),dsPlat(355,420,155,true)]};
/* trilho como lista de pontos com a distância acumulada */
function ciTrilho(pts){
  const l=[[...pts[0],0]];
  for(let i=1;i<=pts.length;i++){const [x,y]=pts[i%pts.length],u=l[l.length-1],d=Math.hypot(x-u[0],y-u[1]);if(d>.01)l.push([x,y,u[2]+d])}
  return l;
}
/* anel: retângulo de cantos redondos (teto, lado direito, chão, lado esquerdo) */
function ciAnel(){
  const x0=-20,x1=500,y0=-25,y1=188,r=30,p=[];
  const canto=(cx,cy,a)=>{for(let i=0;i<=8;i++){const t=a+i/8*Math.PI/2;p.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r])}};
  p.push([240,y0]);canto(x1-r,y0+r,-Math.PI/2);canto(x1-r,y1-r,0);canto(x0+r,y1-r,Math.PI/2);canto(x0+r,y0+r,Math.PI);
  return ciTrilho(p);
}
/* cruzamento: um oito, passando por estes pontos (curva suave) */
function ciOito(){
  const c=[[240,77],[310,15],[390,-14],[465,12],[493,80],[465,158],[395,187],[320,150],[240,77],[160,15],[90,-14],[15,12],[-13,80],[15,158],[85,187],[160,150]],n=c.length,p=[];
  for(let i=0;i<n;i++){const a=c[(i+n-1)%n],b=c[i],d=c[(i+1)%n],e=c[(i+2)%n];
    for(let j=0;j<10;j++){const t=j/10,f=k=>.5*(2*b[k]+(d[k]-a[k])*t+(2*a[k]-5*b[k]+4*d[k]-e[k])*t*t+(3*b[k]-a[k]-3*d[k]+e[k])*t*t*t);p.push([f(0),f(1)])}}
  return ciTrilho(p);
}
const CI_TRILHO={anel:ciAnel(),cruz:ciOito()};
function ciPonto(d){
  const l=CI_TRILHO[duMap],total=l[l.length-1][2];d=((d%total)+total)%total;
  let a=0,b=l.length-1;while(b-a>1){const m=a+b>>1;if(l[m][2]<=d)a=m;else b=m}
  const q=(d-l[a][2])/(l[b][2]-l[a][2]||1);return[l[a][0]+(l[b][0]-l[a][0])*q,l[a][1]+(l[b][1]-l[a][1])*q];
}
/* a serra em (sx,sy) pega o corpo de a? */
function ciPega(a,sx,sy){
  const topo=duTop(a)+6,px=clamp(sx,a.x-8,a.x+8),py=clamp(sy,Math.min(topo,a.y-8),a.y-2);
  return Math.hypot(sx-px,sy-py)<CI_R-2;
}
function ciStep(){
  if(V.intro)return;
  V.cir.d+=CI_VEL;
  const [sx,sy]=ciPonto(V.cir.d);
  for(const a of V.f)if(!a.out&&!a.down&&!a.preso&&!(a.invul>0)&&ciPega(a,sx,sy))dsTritura(a);
  for(let i=V.gibs.length-1;i>=0;i--)if(V.gibs[i].pts.some(p=>Math.hypot(p.x-sx,p.y-sy)<CI_R)){
    V.gibs.splice(i,1);bleed(sx,sy,60,rnd(-1,1),-4,3);duSom('osso')}
}
/* a luta normal só anda para os lados: em alturas diferentes ele ficava parado embaixo ou em cima do jogador */
function ciAltura(a,k,perigo){
  const o=V.f[1-a.i],dx=o.x-a.x,dy=o.y-a.y;
  if(o.out||a.leva||a.carga||Math.abs(dy)<30||perigo&&perigo.y>a.y-34)return;
  if(dy>0){ /* ele está embaixo: desce pela passarela */
    if(!a.air){const p=arUnder(a.x,a.y-2);
      if(p&&p.fina){if(Math.abs(dx)<90){k.duck=!a.prevDuck;k.jump=false;k.hit=false}else{k.left=dx<0;k.right=dx>0}}}
    return;
  }
  /* ele está em cima: vai até debaixo da passarela dele e pula (duas vezes, se precisar) */
  const p=PLATS.find(p=>p.fina&&o.x>=p.x0-10&&o.x<=p.x1+10&&Math.abs(p.y-o.y)<12);
  if(!p)return;
  const alvo=clamp(o.x,p.x0+14,p.x1-14);
  k.left=alvo<a.x-8;k.right=alvo>a.x+8;k.hit=false;
  if(Math.abs(alvo-a.x)<34&&(!a.air||a.vy>0&&a.y>o.y-6))k.jump=!a.prevJump;
}
/* segurando um pedaço ou o adversário: joga na serra quando ela está ao alcance; se demorar, joga assim mesmo */
function ciJoga(a){
  const o=V.f[1-a.i],k={left:false,right:false,jump:false,duck:false,hit:false,block:false},[x,y]=ciPonto(V.cir.d+CI_VEL*16),d=x-a.x;
  if(a.air)return k;
  if(Math.abs(d)<170&&Math.abs(d)>30&&a.segura>12){a.c.face=Math.sign(d);a.target={x,y};a.aim=Math.atan2(y-duShoulder(a),d);k.toss=!a.prevToss}
  else if(a.segura>150)dsLivra(a,k);
  else if(a.leva){k.left=d<-60;k.right=d>60} /* leva para o lado de onde a serra vem */
  else{const f=Math.sign(a.x-o.x)||1;k.left=f<0&&a.x>DS_X0+60;k.right=f>0&&a.x<DS_X1-60} /* com o pedaço, se afasta do dono */
  return k;
}
/* computador: luta normal e, se a serra vai passar por ele, pula por cima (ou sai de lado) */
function ciThink(a){
  const k={...(dsCarregando(a)?ciJoga(a):dsThinkPonte(a))},perigo=(()=>{
    for(let t=1;t<=30;t++){const [x,y]=ciPonto(V.cir.d+CI_VEL*t);if(Math.abs(x-a.x)<CI_R+12&&y+CI_R>a.y-60&&y-CI_R<a.y+2)return{t,x,y}}
    return null})();
  ciAltura(a,k,perigo);
  if(!perigo)return k;
  if(perigo.y>a.y-34){ /* vem pelo chão: pulo */
    if(!a.air&&perigo.t<=16||a.air&&a.vy>1&&perigo.t<=10)k.jump=!a.prevJump;
  }else{const foge=a.x<perigo.x?-1:1;k.left=foge<0;k.right=foge>0;k.jump=false}
  return k;
}
/* ----- desenho ----- */
function ciStage(){
  const Y=DS_POCO.y,a=ABATEART.ponte;
  dsPiso(-85,565,0);
  for(const p of PLATS)if(p.fina){
    const l=p.x1-p.x0,w=l+6,h=a.h*w/a.w*.7,x=p.x0-3,y=p.y-h*.23,im=a.img;
    g.strokeStyle='rgba(23,25,28,.8)';g.lineWidth=1.2;g.setLineDash([3,1.5]);for(const f of [.125,.88]){g.beginPath();g.moveTo(x+w*f,-100);g.lineTo(x+w*f,y+h*.14);g.stroke()}g.setLineDash([]);
    if(im.complete)g.drawImage(im,0,0,im.width,im.height*.46,x,y,w,h*.46);
  }
  /* o trilho da serra */
  const l=CI_TRILHO[duMap],risca=()=>{g.beginPath();l.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y));g.stroke()};
  g.lineJoin='round';g.strokeStyle='rgba(16,17,20,.75)';g.lineWidth=5;risca();
  g.strokeStyle='rgba(232,176,74,.55)';g.lineWidth=1.2;g.setLineDash([7,6]);risca();g.setLineDash([]);
  dsParedes();
}
/* a serra passa na frente dos lutadores */
function ciSerra(){
  if(!V||!V.cir)return;
  const [x,y]=ciPonto(V.cir.d),b=g.createRadialGradient(x,y,6,x,y,CI_R+12);
  b.addColorStop(0,'rgba(224,57,43,.45)');b.addColorStop(1,'rgba(224,57,43,0)');g.fillStyle=b;g.fillRect(x-30,y-30,60,60);
  dsRolo(x,y,frame*.3,CI_R*2/ABATEART.engrenagem.w);
}
