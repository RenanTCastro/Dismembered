"use strict";
/* ----- Ralos de Arrasto -----
   Pisos altos nas pontas, rampas e, no meio, a canaleta: as esteiras arrastam o que está solto para
   os dois ralos, onde ficam os trituradores. O piso é inteiro (ninguém cai); a ponte fixa é o lugar
   seguro para recuperar os membros. Lutador só é moído no ralo se foi jogado ali ou se está desmontado.
   Medidas do wireframe (1280×720) ampliadas para a arena ter o tamanho das outras. */
const dsRalo=()=>duMap=='ralos';
const RL_PERFIL=[[-70,150],[18,150],[121,205],[359,205],[462,150],[550,150]];
const RL_X=[149,332],RL_MEIA=26,RL_VEL=.5,RL_ESPERA=90; /* quadros até a esteira pegar um pedaço novo */
const RL_PLATS=[{...dsPlat(-70,550,205,false),terreno:dsChao},dsPlat(137,343,130,true)];
/* o ralo em que o ponto está, se estiver rente ao piso */
const rlNoRalo=(x,y,folga=0)=>y>DS_POCO.y-8?RL_X.find(r=>Math.abs(x-r)<RL_MEIA+folga):undefined;
const rlArrasta=(x,y)=>y>DS_POCO.y-10&&x>121&&x<359?(x<240?-RL_VEL:RL_VEL):0;
/* o ralo para onde o arremesso vai: o mais perto da mira ou, no teclado, o que está pela frente */
function rlBoca(a,T){
  const x=T?RL_X[T.x<240?0:1]:RL_X.filter(r=>(r-a.x)*a.c.face>0).sort((p,q)=>Math.abs(p-a.x)-Math.abs(q-a.x))[0];
  return x===undefined?null:{x,y:DS_POCO.y,min:120};
}
function rlStep(){
  if(V.intro)return;
  for(const a of V.f){
    if(a.out||a.down||a.preso)continue;
    if(rlNoRalo(a.x,a.y)!==undefined&&(a.jogado||dsCaido(a))&&!(a.invul>0)){dsTritura(a);a.cesta=null;a.jogado=0}
    else if(!a.air&&!a.cesta&&!a.hitstun)a.jogado=0; /* caiu em pé em outro lugar */
  }
  for(let i=V.gibs.length-1;i>=0;i--){const G=V.gibs[i],m=G.pts[1],r=G.pts.map(p=>rlNoRalo(p.x,p.y)).find(r=>r!==undefined);
    if(r!==undefined){V.gibs.splice(i,1);dsSangraPoco(r,70);duSom('osso');duSom(G.m[0]=='a'?'voz_braco':'voz_perna');V.msgs.push({t:70,x:r,y:150,c:TAGS[G.who],s:G.m[0]=='a'?'BRAÇO TRITURADO!':'PERNA TRITURADA!'});continue}
    const v=G.voa==null&&V.t-G.nasceu>RL_ESPERA?rlArrasta(m.x,m.y):0;
    if(v)for(const p of G.pts){p.x+=v;p.ox+=v}}
  for(let i=V.items.length-1;i>=0;i--){const it=V.items[i];if(!it.landed)continue;
    if(rlNoRalo(it.x,it.y)!==undefined){V.items.splice(i,1);continue}
    it.x+=rlArrasta(it.x,it.y)}
  for(let i=V.knives.length-1;i>=0;i--){const n=V.knives[i];
    if(rlNoRalo(n.x,n.y)!==undefined&&(n.stuck||n.y>DS_POCO.y-4)){const a=V.f[n.who];
      if(n.k=='blade'){a.hasBlade=true;if(a.weapon=='fist'&&bracos(a))a.weapon='blade'}V.knives.splice(i,1)}
    else if(n.stuck)n.x+=rlArrasta(n.x,n.y)}
}
/* computador: luta normal; com um pedaço ou o adversário nas mãos, joga no ralo mais perto */
function rlThink(a){
  if(!dsCarregando(a)){const k={...dsThinkPonte(a)};ciAltura(a,k,null);return k}
  const k={left:false,right:false,jump:false,duck:false,hit:false,block:false},r=RL_X[a.x<240?0:1],d=a.x-r;
  if(!a.air&&Math.abs(d)>30&&Math.abs(d)<125){a.c.face=d<0?1:-1;a.target={x:r,y:DS_POCO.y};a.aim=Math.atan2(30,-d);k.toss=!a.prevToss}
  else if(a.segura>300)dsLivra(a,k);
  else if(!a.air){const alvo=r+(d<0?-70:70);k.left=alvo<a.x-6;k.right=alvo>a.x+6}
  return k;
}
/* ----- desenho ----- */
function rlStage(){
  const Y=DS_POCO.y,a=ABATEART.ponte,poco=ABATEART.poco,t=frame*.16;
  dsTerreno();
  /* canaleta: setas correndo para os lados */
  g.fillStyle='#1c1e22';g.fillRect(121,Y,238,9);g.strokeStyle='#e8b04a';g.lineWidth=1.4;
  const anda=(frame*RL_VEL)%24;
  for(const lado of [-1,1])for(let i=0;i<5;i++){const x=240+lado*(6+i*24+anda);if(Math.abs(x-240)>112)continue;
    g.beginPath();g.moveTo(x-lado*3,Y+1.5);g.lineTo(x+lado*2,Y+4.5);g.lineTo(x-lado*3,Y+7.5);g.stroke()}
  /* ralos, com os trituradores embaixo */
  for(const r of RL_X){const x=r-RL_MEIA,l=RL_MEIA*2;
    g.fillStyle='#0f0b0b';g.fillRect(x,Y,l,62);
    const f=g.createLinearGradient(0,Y,0,Y+50);f.addColorStop(0,'rgba(224,57,43,0)');f.addColorStop(1,'rgba(224,57,43,.45)');g.fillStyle=f;g.fillRect(x,Y,l,62);
    dsRolo(r-12,Y+43,r<240?-t:t,.55);dsRolo(r+12,Y+43,r<240?t:-t,.55);
    if(poco.img.complete){const de=.6,h=poco.img.height;g.drawImage(poco.img,0,h*de,poco.img.width,h*(1-de),x-4,Y+47,l+8,18)}
    g.fillStyle='#8a9098';for(let i=x+3;i<x+l-2;i+=9)g.fillRect(i,Y,2.5,7); /* a grade */
    g.fillStyle='#c9a227';g.fillRect(x-4,Y,4,9);g.fillRect(x+l,Y,4,9)}
  /* a ponte fixa */
  for(const p of PLATS)if(p.fina){
    const l=p.x1-p.x0,w=l+6,h=a.h*w/a.w*.5,x=p.x0-3,y=p.y-h*.23,im=a.img;
    g.strokeStyle='#17191c';g.lineWidth=1.5;g.setLineDash([3,1.5]);for(const f of [.1,.5,.9]){g.beginPath();g.moveTo(x+w*f,DS_VIGA+8);g.lineTo(x+w*f,y+h*.14);g.stroke()}g.setLineDash([]);
    if(im.complete)g.drawImage(im,0,0,im.width,im.height*.46,x,y,w,h*.46);
  }
  dsViga(DS_X0,DS_X1,DS_VIGA);
  dsParedes();
}
