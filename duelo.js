"use strict";
/* ---------- DUELO: um contra um na floresta ---------- */
const DU=id=>document.getElementById(id);
const THROWN={blade:45,shotgun:14,pistol:10},BOOM=40; /* dano: facão arremessado > granada > armas de fogo */
const MAXC=2,SAFE=45; /* golpes corpo a corpo seguidos antes de soltar o outro */
const DASHES=2; /* dashes por vez no ar */
const TONTO=90,TONTO_AR=35; /* arma de fogo jogada não fere: deixa tonto (no ar dura menos, para dar tempo de voltar) */
const ARMS={fist:{name:'Soco',cd:16},blade:{name:'Facão',cd:19},pistol:{name:'Pistola',cd:13,ammo:6},shotgun:{name:'Escopeta',cd:32,ammo:3},grenade:{name:'Granada',cd:30,ammo:2}};
/* personagens para escolher; o ombro é o encaixe do braço no desenho */
const CHARS=[
  {name:'RENAN',set:'renan',neck:[-1.54,-1.48],shoulder:[6.45,5.15]},
  {name:'DIOGO',set:'diogo',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'VINICIUS',set:'vinicius',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'LUAN',set:'luan',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'MALA',set:'mala',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'JOÃO',set:'joao',nome:'João',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'GEOVANE',set:'geovane',neck:[.6,.9],shoulder:[8,4.2]},
  {name:'ESTAGIÁRIO',set:'estagiario',nome:'Estagiário',neck:[-4,-.05],shoulder:[6.45,5.15]},
  {name:'ZULEIDE',set:'zuleide',nome:'Zuleide',neck:[-3.29,1.55],shoulder:[6,7]},
  {name:'TONHÃO',set:'tonhao',nome:'Tonhão',neck:[-4,-1.43],shoulder:[7,6]},
  {name:'PIPOCA',set:'pipoca',nome:'Pipoca',neck:[-3.33,-.94],shoulder:[6.45,5.15]},
  {name:'REI DE PAPELÃO',set:'rei',nome:'Rei Papelão',neck:[-2.4,-1],shoulder:[7,6]},
  {name:'HOMEM DE PORCELANA',set:'porcelana',nome:'Porcelana',neck:[-.61,.08],shoulder:[7,6]},
  {name:'MERGULHADOR',set:'mergulhador',nome:'Mergulhador',neck:[-4,.43],shoulder:[7,6]}];
const TAGS=['#ffd479','#8fc3ff'],duPick=[0,1]; /* [você, inimigo] */
const look=i=>({...CHARS[duPick[i]],tag:TAGS[i]});
const KEYS=[{KeyA:'left',KeyD:'right',Space:'jump',KeyS:'duck',KeyF:'hit',KeyG:'block',KeyE:'toss',ShiftLeft:'dash'},
  {ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'duck',KeyL:'hit',KeyK:'block',Numpad1:'block',KeyJ:'toss',Numpad2:'toss',ShiftRight:'dash',KeyI:'dash',Enter:'hit',Numpad0:'hit'}];
const WIN=3;
const COST={blade:22,jump2:30,parry:30,toss:20,fist:10,dash:20,air:14}; /* dash: avanço no ar; air: facão no ar */ /* stamina: facão, pulo duplo e defesa */
let V=null,duCpu=true;
/* mira do mouse (ou do dedo): vale para o AMARELO */
const duAim={on:false,x:0,y:0,sx:0,sy:0,click:false,guard:false};
const duShoulder=a=>a.y-(!pernas(a)?22:a.duck?31:52);
const duAngle=a=>a.aim??(a.c.face>0?0:Math.PI);
const duPad=[{},{}];
/* partida online (ver online.js) e a mira do adversário remoto */
let duNet=null;
/* quem joga nesta tela perdeu? dois na mesma tela e quem só assiste veem a vitória */
const duPerdi=()=>{const eu=duNet?duNet.role=='h'?0:assistindo()?null:1:duCpu?0:null;return eu!==null&&V.champion!==eu};
const duAim2={on:false,x:0,y:0,click:false,guard:false},aimOf=a=>a.i==0?duAim:duAim2;

function duFighter(i){
  const x=duStage?(dsOn()?(dsCirc()?(i?362:118):dsRampa()?(i?499:-19):dsElev()?(i?488:-8):i?507:-27):i?340:140):(i?390:90),y0=duStage?arY(PLATS[0],x):groundY(x),L=look(i),c=spawn(x,y0,{set:L.set,skin:L.skin,shirt:L.shirt});people.pop();
  c.dead=true;c.face=i?-1:1;
  /* os braços saem de um ponto próprio, no encaixe desenhado no tronco */
  const sh=P(x,y0-52);c.parts.uarmF.a=sh;c.parts.uarmB.a=sh;
  /* a cabeça tem ponto próprio, para assentar no colarinho */
  const neck=P(x,y0-58);c.parts.head.a=neck;
  return{i,c,sh,x,y:y0,vx:0,vy:0,kx:0,air:false,jumps:0,hp:100,stam:100,rest:0,tired:0,block:false,stun:0,weapon:'blade',hasBlade:true,prevToss:false,dash:0,dashes:0,dashGuard:false,dashCd:0,prevDash:false,carga:null,cola:0,quer:false,lost:{},ferido:{},bleedT:0,neck,pct:0,out:0,invul:0,hitstun:0,jbuf:0,coyote:0,drop:0,dropP:null,prevDuck:false,taken:0,takenT:0,safe:0,hang:0,dir:1,prevBlock:false,ammo:0,cd:0,swing:0,combo:0,shot:0,throwT:0,hurt:0,land:0,turn:0,
    flip:0,phase:0,anim:rnd(0,60),aim:null,target:null,duck:false,down:false,prev:false,prevJump:false,face0:i?-1:1,rig:null,headV:0,trail:[],
    ai:{wait:30,duck:0,jump:false},state:'idle'};
}
function duNewRound(){
  people=[];drops=[];tips=[];fx=[];bombs=[];bl.clearRect(0,0,W,H);
  dsPlats();V.cir={d:0};V.esteira=1;V.pr=dsPrNovo();V.el=dsElNovo();
  V.f=[duFighter(0),duFighter(1)];V.items=[];V.knives=[];V.gibs=[];V.msgs=[];V.shots=[];V.nades=[];V.vfx=[];V.pocas=[];V.dust=[];V.sparks=[];V.stop=0;V.drop=20;V.over=0;V.intro=70;Object.assign(arCam,{x:240,y:130,z:.8});
  V.f.forEach(duPose);
}
function duNewMatch(){V={score:[0,0],round:1,champion:null,t:0};duNewRound();duUi()}
/* rostos para escolher, um para cada lado */
function duRoster(){
  for(let i=0;i<2;i++){const row=DU('dsel'+i);row.textContent='';row.hidden=!!duNet&&i==1;const meu=duNet&&i==0?duNet.char:duPick[i];
    const t=document.createElement('b');t.textContent=i==0?(duCpu||duNet?'Você':'Jogador 1'):(duCpu?'Inimigo':'Jogador 2');row.append(t);
    CHARS.forEach((C,n)=>{const b=document.createElement('button'),face=art('head',{set:C.set,skin:C.skin,shirt:C.shirt}),nm=document.createElement('span');
      const v=document.createElement('canvas');v.width=face.cv.width;v.height=face.cv.height;v.getContext('2d').drawImage(face.cv,0,0);
      nm.textContent=salaNome(C);b.title=nm.textContent;b.append(v,nm);b.classList.toggle('on',meu==n);b.setAttribute('aria-pressed',meu==n);
      b.onclick=()=>{b.blur();if(duNet)netPickChar(n);else{duPick[i]=n;duNewMatch()}};row.append(b)})}
}
function duUi(){
  duRoster();
  DU('dcpu').classList.toggle('on',duCpu);DU('dtwo').classList.toggle('on',!duCpu);
  DU('dpad1').hidden=duCpu||!!duNet;
  DU('dplat').classList.toggle('on',duStage);DU('dchao').classList.toggle('on',!duStage);
  DU('dplat').setAttribute('aria-pressed',duStage);DU('dchao').setAttribute('aria-pressed',!duStage);
  DU('dmsg').textContent=duCpu?'Mire com o mouse e clique para atacar. A e D andam, Espaço pula, S abaixa, G ou botão direito defende, E joga a arma, Shift ou toque duplo dá dash. Um pulo do chão e três no ar; quem sair da tela perde uma vida.'
    :duNet?'A e D andam, Espaço pula, S desce, mouse ou F ataca, G ou botão direito defende, E joga a arma, Shift dá dash.'
    :'JOGADOR 1: A D S, Espaço pula, mouse ou F ataca, G ou botão direito defende. E joga a arma, Shift dá dash. JOGADOR 2: setas, L ataca, K defende, J joga, I dá dash. ';
}

/* cada junta é um ângulo (0 = para baixo, positivo = para a frente) que persegue a pose desejada */
const SWING=16,HIT_AT=10;
const COMBO=[ /* preparação → golpe: [ombro, cotovelo, inclinação] */
  {a:[3.1,.5,-.22],b:[.55,.05,.55]},   /* de cima para baixo */
  {a:[-.7,.2,.45],b:[2.5,.25,-.12]},   /* de baixo para cima */
  {a:[-.6,2.2,-.05],b:[1.55,0,.6]}];   /* estocada */
function duTarget(a){
  const f=a.c.face,t=a.anim*.1,br=Math.sin(t),run=Math.min(1,Math.abs(a.vx)/1.9);
  const T={lean:.1+br*.025,head:0,sF:.45,eF:.95+br*.08,sB:.25+br*.07,eB:.65,hF:.2,kF:.3+br*.07,hB:-.16,kB:.2+br*.07,lift:0};
  const k={body:.42,arm:.42,leg:.5};
  if(run>.15&&!a.air){
    const ph=a.phase,q=ph+Math.PI,s=Math.sin;
    Object.assign(T,{lean:.32,head:-.08,hF:s(ph)*.95,kF:.3+Math.max(0,Math.cos(ph))*1.55,hB:s(q)*.95,kB:.3+Math.max(0,Math.cos(q))*1.55,
      sF:-s(ph)*1.05+.2,eF:1.35,sB:-s(q)*1.05+.2,eB:1.35,lift:Math.max(0,-Math.cos(ph*2))*3});k.leg=.7;k.arm=.55}
  if(a.air){
    if(a.vy<0)Object.assign(T,{lean:.18,hF:1.15,kF:1.9,hB:-.15,kB:1.35,sF:2.3,eF:.5,sB:2.7,eB:.3});
    else Object.assign(T,{lean:.02,hF:.6,kF:.55,hB:-.4,kB:.85,sF:1.7,eF:.4,sB:2.1,eB:.5});
    if(a.flip)Object.assign(T,{lean:.7,head:.4,hF:1.9,kF:2.4,hB:1.6,kB:2.3,sF:1.1,eF:1.6,sB:.9,eB:1.6})}
  if(a.duck){Object.assign(T,{lean:.95,head:-.55,hF:1.4,kF:2.35,hB:.25,kB:2.05,sF:.9,eF:1.1,sB:.6,eB:1.2});k.body=k.leg=.6}
  if(a.land>0){const e=a.land/9;T.hF+=.6*e;T.kF+=1.1*e;T.hB+=.25*e;T.kB+=.9*e;T.lean+=.25*e}
  const gun=a.weapon=='pistol'||a.weapon=='shotgun';
  if(gun){const m=a.aim===null?1.57:Math.atan2(Math.cos(a.aim)*f,Math.sin(a.aim)),r=a.shot/12;
    T.sF=m-.14+r*.5;T.eF=.2+r*.45;T.lean-=r*.28;if(a.weapon=='shotgun'){T.sB=m-.45+r*.3;T.eB=.75}k.arm=.6}
  if(a.swing>0){const step=SWING-a.swing,c=COMBO[a.combo];
    const pose=step<HIT_AT-4?c.a:c.b,[sF,eF,lean]=pose;T.sF=sF;T.eF=eF;T.lean=lean;
    T.sB=pose===c.a?.9:-.8;T.eB=.7;if(!a.air&&!run){T.hF=pose===c.a?.1:.75;T.kF=pose===c.a?.3:.7;T.hB=pose===c.a?-.3:-.55}
    k.arm=pose===c.a?.6:.8;k.body=.6}
  if(a.throwT>0){const wind=a.throwT>8;T.sF=wind?-2.3:1.9;T.eF=wind?.9:.1;T.lean=wind?-.3:.5;T.sB=wind?1.6:-.5;k.arm=.6;k.body=.55}
  if(a.block){Object.assign(T,{sF:1.25,eF:1.75,sB:.9,eB:1.8,lean:-.06,head:.12});if(!a.air&&!run){T.hF=.55;T.kF=.75;T.hB=-.45;T.kB=.65}k.arm=.75;k.body=.6}
  if(a.dash>0){Object.assign(T,{lean:.62,head:-.3,hF:-.1,kF:.9,hB:-.75,kB:1.15,sF:1.55,eF:1.1,sB:-.9,eB:.5});k.arm=.75;k.body=k.leg=.65}
  if(a.stun>0){Object.assign(T,{sF:-.15,eF:.25,sB:-.5,eB:.2,lean:-.3+Math.sin(a.anim*.25)*.18,head:Math.sin(a.anim*.3)*.45,hF:.4,kF:.7,hB:-.3,kB:.6})}
  if(a.hurt>0){const e=a.hurt/14;T.lean-=.65*e;T.head-=.7*e;T.sF+=1.1*e;T.sB+=1.8*e;T.hF+=.5*e;k.body=.6}
  return[T,k];
}
function duPose(a){
  if(a.down)return;
  const c=a.c,Q=c.parts,f=c.face,[T,k]=duTarget(a);
  if(!a.rig)a.rig={...T};
  const R=a.rig;
  for(const n in T){if(n=='head')continue;const sp=/^[se]/.test(n)?k.arm:/^[hk]/.test(n)&&n!='head'?k.leg:k.body;R[n]+=(T[n]-R[n])*sp}
  /* a cabeça tem mola: passa do ponto e volta */
  a.headV=(a.headV+(T.head-R.head)*.22)*.72;R.head+=a.headV;
  const set=(p,x,y)=>{p.x=p.ox=x;p.y=p.oy=y},go=(p,from,ang,len)=>set(p,from.x+f*Math.sin(ang)*len,from.y+Math.cos(ang)*len);
  const up=(p,from,ang,len)=>set(p,from.x+f*Math.sin(ang)*len,from.y-Math.cos(ang)*len);
  /* a altura do quadril vem das pernas: o pé mais baixo encosta no chão */
  const drop=(h,kn)=>17*Math.cos(h)+18*Math.cos(h-kn);
  const np=pernas(a),pulinho=np==1&&a.vx&&!a.air?Math.abs(Math.sin(a.anim*.3))*7:0;
  const hipY=a.y-(np?Math.max(8,a.lost.legF?0:drop(R.hF,R.kF),a.lost.legB?0:drop(R.hB,R.kB)):5+Math.abs(Math.sin(a.phase*1.6))*3)-(a.air?0:R.lift)-pulinho,hip=Q.pelvis.b;
  set(hip,a.x-f*Math.sin(R.lean)*4,hipY);
  up(Q.torso.b,hip,R.lean*.6,8);up(Q.torso.a,Q.torso.b,R.lean,17);{const n=Q.torso.a,m=Q.torso.b,L=Math.hypot(m.x-n.x,m.y-n.y)||1,dx=(m.x-n.x)/L,dy=(m.y-n.y)/L,[down,back]=look(a.i).neck||[0,0];
    set(a.neck,n.x+dx*down-f*dy*back,n.y+dy*down+f*dx*back)}
  up(Q.head.b,a.neck,R.lean*.45+R.head,12);
  for(const [s,h,kn] of [['F',R.hF,R.kF],['B',R.hB,R.kB]]){go(Q['thigh'+s].b,hip,h,17);go(Q['shin'+s].b,Q['thigh'+s].b,h-kn,18)}
  /* ombro no encaixe desenhado */
  const n=Q.torso.a,m=Q.torso.b,L=Math.hypot(m.x-n.x,m.y-n.y)||1,dx=(m.x-n.x)/L,dy=(m.y-n.y)/L,[down,back]=look(a.i).shoulder;
  set(a.sh,n.x+dx*down-f*dy*back,n.y+dy*down+f*dx*back);
  for(const [s,sh,el] of [['F',R.sF,R.eF],a.lost.armF?['B',R.sF,R.eF]:['B',R.sB,R.eB]]){go(Q['uarm'+s].b,a.sh,sh,13);go(Q['farm'+s].b,Q['uarm'+s].b,sh+el,13)}
  c.pts=[...new Set(Object.values(Q).flatMap(q=>[q.a,q.b]))];
  /* esmaga na queda e estica no salto */
  let sx=1,sy=1;
  if(a.land>0){sy=1-.13*a.land/9;sx=1+.1*a.land/9}else if(a.air&&!a.flip){const v=Math.min(1,Math.abs(a.vy)/6);sy=1+.09*v;sx=1-.06*v}
  if(a.turn>0)sx*=1-.45*a.turn/5;
  const cy=(a.y+n.y)/2,an=a.flip*f,cs=Math.cos(an),sn=Math.sin(an);
  for(const q of c.pts){let x=(q.x-a.x)*sx,y=a.y+(q.y-a.y)*sy;
    if(a.flip){const rx=x,ry=y-cy;x=rx*cs-ry*sn;y=cy+rx*sn+ry*cs}
    set(q,a.x+x,y)}
}
const duTop=a=>a.y-(!pernas(a)?46:a.duck?47:76);
const duHits=(a,x,y,r=0)=>!a.down&&!a.out&&!a.invul&&Math.abs(x-a.x)<9+r&&y>duTop(a)-r&&y<a.y+r;
function duNearest(a,x,y){
  let best=null,bd=1e9;
  for(const q of Object.values(a.c.parts)){if(q.gone)continue;const d=segDist(x,y,q);if(d<bd){bd=d;best=q}}
  return best;
}
function duDust(x,y,n,dir=0){for(let i=0;i<n;i++)V.dust.push({x:x+rnd(-5,5),y:y-rnd(0,3),vx:rnd(-.9,.9)-dir*rnd(.3,1.1),vy:-rnd(.1,.9),t:rnd(14,28),s:rnd(1.5,4)})}
/* defesa: segura o facão por inteiro e a maior parte dos tiros; gasta stamina */
function duParry(a,x,y,dmg,vx,kind){
  const o=V.f[1-a.i],melee=kind=='blade'||kind=='fist';
  a.stam-=(bracos(a)<2?2:1)*(kind=='fist'?COST.fist:melee||kind=='knife'?COST.parry:dmg*.9);a.rest=30;a.kx=clamp(a.kx+vx*.7,-7,7);
  if(melee){o.cd=Math.max(o.cd,28);o.kx=clamp(o.kx-vx*1.5,-7,7);o.hurt=10}
  else if(kind!='knife'&&kind!='thrown'){if(duStage)a.pct+=dmg*.25;else a.hp-=dmg*.25}
  V.sparks.push({x,y,t:9,a:rnd(0,6),big:false});V.stop=Math.max(V.stop,melee?5:2);shake=Math.max(shake,2);
  duSom('defesa');
  if(a.stam<=0){a.stam=0;a.block=false;duDust(a.x,a.y,12);duSom('exausto')}
  if(a.hp<=0)duKill(a,duNearest(a,x,y),vx,0,kind);
}
/* defender bala cansa a guarda: a pistola quebra no 2º tiro seguido e a escopeta já no 1º.
   O tiro que quebra ainda é defendido; o que vier depois pega */
const QUEBRA={pistol:1,shotgun:2};
function duGuarda(a,kind){
  a.tiros=(a.tirosT?a.tiros:0)+QUEBRA[kind];a.tirosT=180; /* 3 s sem levar tiro, zera */
  if(a.tiros<2)return;
  a.tiros=a.tirosT=0;a.block=false;a.swing=a.dash=0;a.stun=a.air?TONTO_AR:TONTO;a.quebra=10;
  duDust(a.x,a.y,12);duSom('exausto');duSom('voz_defesa');V.msgs.push({t:60,x:a.x,y:a.y-90,c:TAGS[a.i],s:'DEFESA QUEBRADA!'});
}
function duStrike(a,x,y,dmg,vx,vy,kind){
  const perto=kind=='blade'||kind=='fist';
  if(a.down||a.out||a.invul||V.over||perto&&a.safe)return;
  if(a.quebra&&kind=='shotgun')return; /* os outros chumbos do disparo que quebrou a guarda */
  if(a.block&&kind!='grenade'&&vx*a.c.face<0){duParry(a,x,y,dmg,vx,kind);if(QUEBRA[kind]&&!a.down)duGuarda(a,kind);return}
  if(kind=='thrown'){
    a.stun=a.air?TONTO_AR:TONTO;a.block=false;a.swing=a.dash=0;a.hurt=14;a.kx=clamp(a.kx+vx*.6,-7,7);
    V.stop=Math.max(V.stop,6);shake=Math.max(shake,4);V.sparks.push({x,y,t:9,a:rnd(0,6),big:true});
    V.msgs.push({t:70,x:a.x,y:duTop(a)-18,c:TAGS[a.i],s:'TONTO!'});duSom('tonto');return}
  if(kind!='fist')duFx('jato',x,y,Math.atan2(-.25,vx<0?-1:1),clamp(.5+dmg/40,.6,1.15));
  if(kind=='blade'||kind=='knife')duSom('corte');else if(kind=='fist'||kind=='clube')duSom('soco');
  if(dmg>=8)duSom('dano');
  const q=duNearest(a,x,y),dano=dmg*(q.name=='head'?1.35:1);
  if(dsOn())a.pct=30*dsPerdidos(a); /* sem membros, voa mais longe */
  else if(duStage)a.pct+=dano;else a.hp-=dano;
  if(kind!='fist'&&kind!='thrown')wound(q,x,y,kind=='blade'?4:3);
  bleed(x,y,30+dmg*2.5,vx*2.2,vy-1,2);bleed(x,y,12+dmg,-vx*.6,-2.2,1.2); /* jato para frente e respingo para cima */shake=Math.max(shake,2+dmg/12);
  if(duStage)arLaunch(a,dmg,vx);else a.kx=clamp(a.kx+vx*(kind=='blade'?1.5:.9),-7,7);
  a.hurt=14;V.stop=Math.max(V.stop,kind=='blade'?5:3);V.sparks.push({x,y,t:9,a:rnd(0,6),big:dmg>22});
  if(a.hp>0&&perto){
    a.taken=a.takenT?a.taken+1:1;a.takenT=50;
    if(a.taken>=MAXC){const o=V.f[1-a.i];a.taken=a.takenT=0;a.safe=SAFE;a.hang=o.hang=0;a.dash=0;
      if(!duStage){a.kx=vx>0?8:-8;if(!a.air){a.air=true;a.y-=1}a.vy=-3.2}o.cd=Math.max(o.cd,28)}}
  if(a.hp>0)duMaim(a,q,vx,kind);
  if(a.hp<=0)duKill(a,q,vx,vy,kind);
  else if(a.hp<45&&kind=='blade'&&Math.random()<.35)cutTip(a.c.parts.farmB,vx,-2);
}
function duKill(a,q,vx,vy,kind){
  a.hp=0;a.down=true;a.c.hp=0;a.c.stun=60;a.c.parts.uarmF.a=a.c.parts.uarmB.a=a.c.parts.head.a=a.c.parts.torso.a;V.stop=11;duPuffs(a);
  for(const p of a.c.pts){p.ox=p.x-vx*(kind=='grenade'?1.7:1.05)-rnd(-.8,.8);p.oy=p.y-vy*.7+rnd(2,3.8)}
  const cut=n=>{const p=a.c.parts[n];if(p&&!p.cut)sever(p,vx*.8,vy*.8-1)};
  if(kind=='grenade')for(const n of ['head','uarmF','uarmB','thighF','thighB'])if(Math.random()<.55)cut(n);
  if(kind!='grenade'&&kind!='fist'&&kind!='thrown')cut(q.name=='torso'||q.name=='pelvis'?pick(['head','uarmF','uarmB']):q.name);
  const w=V.f[1-a.i];
  if(!V.over){V.over=170;if(!w.down){V.score[w.i]++;if(V.score[w.i]>=WIN){V.champion=w.i}}}
  snd(70,.4,.7,'sawtooth');noise(.3,.7);
}

function duPuffs(a){duDust(a.x,a.y,14)}
/* gasta stamina; sem o bastante, a ação não sai e a barra pisca */
function duSpend(a,v){
  if(a.stam<v){if(!a.tired)duSom('exausto');a.tired=20;return false}
  a.stam-=v;a.rest=30;return true}
/* arremesso do facão: quem joga fica só no soco até buscar */
function duToss(a){
  if(dsOn()&&(a.carga||a.leva||a.cd<=0)&&dsInteract(a))return;
  const k=a.weapon;
  if(k=='fist'||a.cd>0||a.down||a.out||a.hitstun||a.block&&!a.air||a.stun||V.over||V.intro)return;
  if(k=='grenade'){duAttack(a);return} /* jogar granada é o arremesso normal dela */
  if(!duSpend(a,COST.toss))return;
  const ang=duAngle(a),cx=Math.cos(ang),sy=Math.sin(ang);
  V.knives.push({k,ammo:a.ammo,who:a.i,x:a.x+cx*16,y:duShoulder(a)+sy*16,vx:cx*9,vy:sy*9-.6,rot:ang,live:true,stuck:false});
  if(k=='blade')a.hasBlade=false;
  a.weapon=a.hasBlade?'blade':'fist';a.ammo=0;a.block=false;a.throwT=15;a.cd=16;duSom('jogar');
}
function duStepKnives(){
  for(let i=V.knives.length-1;i>=0;i--){const n=V.knives[i],a=V.f[n.who],o=V.f[1-n.who];
    if(!n.stuck){
      n.vy+=n.live?.13:.3;
      for(let s=0;s<3;s++){n.x+=n.vx/3;n.y+=n.vy/3;
        if(n.live&&duHits(o,n.x,n.y,3)){n.live=false;duStrike(o,n.x,n.y,THROWN[n.k],Math.sign(n.vx)*3,-1,n.k=='blade'?'knife':'thrown');n.vx*=-.15;n.vy=-2.2;break}}
      n.rot+=(n.live?.42:.2)*(n.vx<0?-1:1);
      if(!duStage&&(n.x<10||n.x>W-10)){n.x=clamp(n.x,10,W-10);n.vx*=-.2;n.live=false}
      const gy=duGround(n.x,n.y-Math.max(0,n.vy)+5)-7;
      /* caiu fora da arena: o facão volta para a mão do dono */
      if(duStage&&arOut(n.x,n.y)){if(n.k=='blade'){a.hasBlade=true;if(a.weapon=='fist')a.weapon='blade'}V.knives.splice(i,1);continue}
      if(n.y>=gy&&n.vy>0){n.y=gy;n.stuck=true;n.live=false;n.rot=Math.PI/2+(n.vx<0?.3:-.3);duDust(n.x,gy+7,6);noise(.06,.3)}
    }
    /* arma de fogo caída vira item: qualquer um pega, com a munição que sobrou */
    if(n.k!='blade'){if(n.stuck){V.items.push({k:n.k,ammo:n.ammo,x:n.x,y:n.y+1,landed:true,life:900});V.knives.splice(i,1)}continue}
    /* só o dono pega de volta, e só depois que o facão parou de voar */
    if(!n.live&&!a.down&&!a.out&&bracos(a)&&Math.abs(a.x-n.x)<14&&n.y>duTop(a)-4&&n.y<a.y+6){
      a.hasBlade=true;if(a.weapon=='fist'){a.weapon='blade';a.cd=8}V.knives.splice(i,1);duSom('pegar')}
  }
}
function duAttack(a){
  if(a.cd>0||a.down||a.out||a.leva||a.hitstun||a.block&&!a.air||a.stun||V.over||V.intro)return;
  if(a.air)a.block=false;
  const k=a.weapon,my=duShoulder(a),ang=duAngle(a),cx=Math.cos(ang),sy=Math.sin(ang);a.cd=Math.round(ARMS[k].cd*(bracos(a)<2?1.4:1));
  if(k=='membro'){if(!duSpend(a,COST.fist))return;a.swing=SWING;a.combo=0;duSom('ar');duSom('ataque');return}
  if(k=='blade'){if(!duSpend(a,a.air?COST.air:COST.blade))return;a.swing=SWING;a.combo=(a.combo+1)%3;a.trail=[];duSom('ar');if(Math.random()<.6)duSom('ataque');return}
  if(k=='fist'){if(!duSpend(a,COST.fist))return;a.swing=SWING;a.combo=2;noise(.06,.2);duSom('ataque');return}
  a.ammo--;
  const boca=duNaBoca(a),m=boca?duBoca(a):{x:a.x,y:my};
  if(boca){const [tras,cima]=COICE[k];a.kx=clamp(a.kx-cx*tras,-9,9);a.vy=Math.min(a.air?a.vy:0,-cima);if(!a.air){a.air=true;a.y-=1;a.jumps=Math.max(a.jumps,1)}}
  const gun=(q,sp,t,dmg)=>V.shots.push({who:a.i,x:m.x+cx*20,y:m.y+sy*20,vx:Math.cos(q)*sp,vy:Math.sin(q)*sp,t,dmg,k});
  if(k=='pistol'){a.shot=10;gun(ang,11,50,18);duFx('clarao_pistola',a.i,0);duSom('pistola');shake=Math.max(shake,1.5)}
  else if(k=='shotgun'){a.shot=12;duFx('clarao_escopeta',a.i,0);duFx('cartucho',a.x+cx*10,my+sy*10,ang);for(let i=0;i<6;i++)gun(ang+rnd(-.13,.13),rnd(8.5,11),16,10);duSom('escopeta');shake=5;if(!boca)a.kx=clamp(a.kx-cx*3.5,-7,7)}
  else{const x=a.x+cx*10,y=my-10,T=a.target;let vx=a.c.face*3.6+a.vx,vy=-3.2;
    if(T){const t=36;vx=clamp((T.x-x)/t,-7,7);vy=clamp((T.y-y)/t-.1*(t+1),-7,4)}
    a.throwT=15;V.nades.push({who:a.i,x,y,vx,vy,t:65});duSom('jogar')}
  if(a.ammo<=0){a.weapon=a.hasBlade?'blade':'fist';a.cd=Math.max(a.cd,16)}
}
function boomDuel(x,y){
  shake=12;duSom('granada');
  const chao=duGround(x,y-6);if(Math.abs(chao-y)<10)duFx('poeira',x,chao+2);
  duFx('explosao',x,y);for(let i=0;i<8;i++)duFx('estilhaco',x,y-4);
  for(const a of V.f){if(a.down||a.out)continue;const cy=(duTop(a)+a.y)/2,d=Math.hypot(a.x-x,cy-y);if(d>52)continue;
    const k=1-d/70,vx=(a.x-x>=0?1:-1)*k*6;duStrike(a,a.x+rnd(-4,4),cy+rnd(-10,10),BOOM*k,vx,-4*k,'grenade')}
}

/* ----- computador ----- */
function duThink(a){
  const o=V.f[1-a.i],m=a.ai,keys={left:false,right:false,jump:false,duck:false,hit:false,block:false};
  if(a.down||V.over||V.intro)return keys;
  const dx=o.x-a.x,d=Math.abs(dx),go=x=>{if(x<a.x-4)keys.left=true;else if(x>a.x+4)keys.right=true};
  const melee=a.weapon=='blade'||a.weapon=='fist',dist=p=>Math.abs(p.x-a.x);
  const mine=a.weapon=='fist'?V.knives.find(n=>n.who==a.i&&n.stuck):null;
  const item=mine||(melee?V.items.filter(i=>(i.landed||i.y>150)&&(i.k!='grenade'||bracos(a)>0)).sort((p,q)=>dist(p)-dist(q))[0]:null);
  if(a.weapon=='blade'&&!item&&d>70&&d<200&&!o.down&&Math.random()<.008){a.c.face=Math.sign(dx)||1;a.aim=Math.atan2((duTop(o)+o.y)/2-duShoulder(a)-d*.04,dx)+rnd(-.08,.08);keys.toss=true;keys.hit=false;return keys}
  if(V.knives.some(n=>n.who!=a.i&&n.live&&Math.abs(n.x-a.x)<70)&&Math.random()<.08)m.block=18;
  /* no ar, o computador avança e emenda golpes */
  if(a.air&&(a.weapon=='blade'||a.weapon=='fist')){
    if(a.dashes<DASHES&&d>35&&d<110&&Math.random()<.12){a.c.face=Math.sign(dx)||1;go(o.x);keys.block=true;return keys}
    if(d<48){a.c.face=Math.sign(dx)||1;keys.hit=!a.prev;return keys}}
  if(!a.air&&a.weapon=='blade'&&d>55&&d<130&&a.stam>60&&Math.random()<.02)keys.jump=true;
  if(a.stam>50&&(d>110&&d<260&&Math.random()<.012||V.shots.some(s=>s.who!=a.i&&Math.abs(s.x-a.x)<70&&(a.x-s.x)*s.vx>0)&&Math.random()<.06)){go(o.x);a.c.face=Math.sign(dx)||1;keys.dash=true;return keys}
  if(m.duck>0){m.duck--;keys.duck=true}
  /* decide uma vez por golpe se vai defender */
  if(!o.swing)m.seen=false;
  else if(!m.seen&&d<50){m.seen=true;if(Math.random()<.4)m.block=18}
  if(V.shots.some(s=>s.who!=a.i&&Math.abs(s.x-a.x)<70&&(a.x-s.x)*s.vx>0)&&Math.random()<.05)m.block=20;
  if(m.block>0){m.block--;keys.block=true;a.c.face=Math.sign(dx)||1;return keys}
  if(V.shots.some(s=>s.who!=a.i&&Math.abs(s.x-a.x)<90&&(a.x-s.x)*s.vx>0)&&Math.random()<.04)m.duck=26;
  if(V.nades.some(n=>Math.abs(n.x-a.x)<50)){go(a.x+(a.x<W/2?80:-80));return keys}
  let face=Math.sign(dx)||1,range;
  if(item)go(item.x);
  else if(a.weapon=='blade'){if(d>30)go(o.x);range=d<36&&a.stam>=COST.blade}
  else if(a.weapon=='fist'){if(d>20)go(o.x);range=d<28&&a.stam>=COST.fist}
  else if(a.weapon=='grenade'){if(d>120)go(o.x);else if(d<60)go(a.x-face*50);range=d>=55&&d<=125}
  else{const far=a.weapon=='shotgun'?70:130;if(d>far+30)go(o.x);else if(d<far-40)go(a.x-face*50);range=a.weapon=='shotgun'?d<110:d<320}
  if(!keys.left&&!keys.right)a.c.face=face;
  if(range&&!o.down){if(--m.wait<=0){a.c.face=face;a.target={x:o.x+rnd(-18,18),y:o.y-4};a.aim=Math.atan2((duTop(o)+o.y)/2-duShoulder(a),o.x-a.x)+rnd(-.14,.14);keys.hit=true;m.wait=Math.round(rnd(16,34))}}
  if(Math.random()<.004)keys.jump=true;
  return keys;
}

function duStepFighter(a){
  if(a.down){stepPerson(a.c);return}
  if(a.out){if(--a.out==0&&V.champion===null)arRespawn(a.i);else if(a.out<1)a.out=1;return}
  const k=a.i==1&&duCpu?(tutAtivo()?{}:dsOn()?dsThink(a):duStage?arThink(a):duThink(a)):duPad[a.i];
  a.quer=!!k.duck;
  if(a.preso){for(const n of ['cd','hurt','invul'])if(a[n]>0)a[n]--;dsPreso(a,k);return}
  for(const n of ['cd','shot','throwT','hurt','land','turn','stun','rest','tired','hang','takenT','safe','invul','hitstun','jbuf','coyote','drop','dashCd','quebra','tirosT'])if(a[n]>0)a[n]--;
  const free=!V.intro&&!a.stun&&!a.hitstun,f0=a.c.face;
  const guard=!!(k.block||aimOf(a).guard);
  /* apertar a defesa no ar: avança com a guarda levantada, uma vez por pulo */
  if(free&&!a.leva&&!dsCaido(a)&&(guard&&!a.prevBlock||k.blockTap)&&a.air&&!a.dash&&a.dashes<DASHES&&!a.swing&&duSpend(a,COST.dash)){
    a.dir=(k.right?1:0)-(k.left?1:0)||a.c.face;a.c.face=a.dir;a.dash=13;a.dashGuard=true;a.dashes++;a.vy=0;a.flip=0;a.cd=0;duSom('dash')}
  a.prevBlock=guard;k.blockTap=false;
  /* dash: no chão ou no ar, escapa dos golpes por um instante */
  const dash=k.dash&&!a.prevDash||k.dashTap;a.prevDash=!!k.dash;k.dashTap=false;
  if(dash&&free&&!a.leva&&!dsCaido(a)&&!a.dashCd&&!a.dash&&!(a.air&&a.dashes>=DASHES)&&duSpend(a,COST.dash)){
    a.dir=(k.right?1:0)-(k.left?1:0)||a.c.face;a.c.face=a.dir;a.dash=a.air?13:11;a.dashGuard=false;a.dashCd=24;a.invul=Math.max(a.invul,9);a.vx=0;a.flip=0;
    if(a.air){a.dashes++;a.vy=0}duDust(a.x-a.dir*8,a.y,8,a.dir);duSom('dash')}
  a.block=free&&bracos(a)>0&&(guard||a.dash>0&&a.dashGuard)&&a.stam>(a.block?0:15)&&!a.swing; /* sem fôlego a defesa cai, sem tontear; volta quando recupera um pouco */
  if(a.block){a.stam=Math.max(0,a.stam-.25);if(!a.stam){a.block=false;duSom('exausto')}}
  else if(!a.stun&&!a.rest)a.stam=Math.min(100,a.stam+.6);
  a.duck=free&&!!k.duck&&!a.air&&!a.block&&!a.dash&&pernas(a)>0;
  const want=free&&!a.duck&&!a.dash?((k.right?1:0)-(k.left?1:0))*(a.block?.8:2.2)*LENTO[pernas(a)]*(a.leva?.75:1):0;
  a.vx+=(want-a.vx)*(a.hitstun?.08:a.air?.38:.42);if(Math.abs(a.vx)<.12)a.vx=0;
  if(want&&!a.hurt)a.c.face=Math.sign(want);
  a.anim++;
  const M=aimOf(a),mine=M.on;
  if(mine){a.aim=Math.atan2(M.y-duShoulder(a),M.x-a.x);a.target={x:M.x,y:M.y}}
  else if(a.i==0||!a.shot&&!a.swing&&!k.hit&&!k.toss){a.aim=null;a.target=null}
  if(a.aim!==null&&(mine||a.shot>0||k.hit))a.c.face=Math.cos(a.aim)<0?-1:1;
  if(a.c.face!=f0){a.turn=5;if(!a.air)duDust(a.x,a.y,4,a.c.face)}
  a.phase+=a.vx*a.c.face*.125;
  if(dsRampa()&&!a.air&&Math.abs(a.vx)>.6&&a.anim%5==0&&Math.abs(dsChao(a.x+4)-dsChao(a.x-4))>1)duDust(a.x-a.vx*2,a.y,3,Math.sign(a.vx)); /* escorregando na rampa */
  if(Math.abs(a.vx)>1.4&&!a.air&&a.anim%9==0){duDust(a.x-a.vx*2,a.y,3,Math.sign(a.vx));noise(.03,.12)}
  a.x=duX(a.x+a.vx+a.kx);a.kx*=duStage&&a.air?.945:.8;
  if(Math.abs(a.kx)>5&&a.anim%3==0)duDust(a.x,a.y-25,2);if(Math.abs(a.kx)<.1)a.kx=0;
  /* pulo perdoa o dedo: vale um pouco antes de tocar o chão e um pouco depois de sair da beirada */
  if(k.jump&&!a.prevJump||k.jumpTap)a.jbuf=9;a.prevJump=!!k.jump;k.jumpTap=false;
  if(a.coyote&&a.jumps==1&&a.jbuf)a.jumps=0;
  if(a.jbuf&&free&&!a.duck&&!a.block&&a.jumps<(dsCaido(a)?1:duStage&&pernas(a)?4:2)){
    a.jbuf=0;a.coyote=0;a.air=true;a.vy=a.jumps?-8.4*Math.max(PULO[pernas(a)],.85):-7.9*PULO[pernas(a)];if(a.jumps){a.kx*=.3;a.dash=0} /* o pulo no ar também freia o arremesso */duSom('pulo');duDust(a.x,a.y,a.jumps?5:7);
    if(a.jumps)a.flip=.001;a.jumps++}
  /* abaixar numa plataforma fina faz descer por ela */
  const desce=free&&!!k.duck&&!a.prevDuck;a.prevDuck=!!k.duck;
  if(duStage&&desce&&!a.air){const p=arUnder(a.x,a.y-2);if(p&&p.fina){a.dropP=p;a.drop=14;a.air=true;a.vy=1;a.y+=2;a.jumps=1;a.duck=false}}
  if(a.dash>0){a.dash--;a.x=duX(a.x+a.dir*(a.air?(a.dashGuard?8.5:10):6.8)*LENTO[pernas(a)]**.5);if(a.dash%2)duDust(a.x-a.dir*14,a.y-(a.air?24:2),3,a.dir)}
  if(a.air){
    const antes=a.y;
    if(a.dash>0)a.vy=0;
    else{a.vy=Math.min(11,a.vy+(a.hang?.14:a.swing?.18:.36));a.y+=a.vy}
    if(a.flip){a.flip+=.34;if(a.flip>=Math.PI*2)a.flip=0}
    const gy=duGround(a.x,antes,a.drop?a.dropP:null);
    if(a.y>=gy&&a.vy>0){a.y=gy;a.air=false;a.vy=0;a.jumps=0;a.flip=0;a.dash=0;a.dashes=0;a.hitstun=0;a.land=9;duDust(a.x,a.y,5);duDust(a.x-6,a.y,5,1);duDust(a.x+6,a.y,5,-1);duSom('aterrissa')}}
  else if(duStage){const p=arUnder(a.x,a.y-2);
    if(p&&arY(p,a.x)-a.y<3)a.y=arY(p,a.x);else{a.air=true;a.vy=0;a.jumps=1;a.coyote=8}}
  else a.y=groundY(a.x);
  if(duStage&&arOut(a.x,a.y)){arRingOut(a);return}
  const click=M.click;
  /* segurar o mouse repete o ataque; no teclado, um toque por ataque */
  if(k.hit&&!a.prev||k.hitTap||click||mine&&k.mouse)duAttack(a);
  k.hitTap=false;
  a.prev=!!k.hit;
  if(k.toss&&!a.prevToss||k.tossTap)duToss(a);
  a.prevToss=!!k.toss;k.tossTap=false;M.click=false;
  if(a.swing>0){
    a.swing--;
    const step=SWING-a.swing;
    if(step==HIT_AT-4){if(!a.air)a.kx=clamp(a.kx+a.c.face*3.2,-7,7);noise(.1,.4);snd(340,.07,.2,'triangle')}
    if(step==HIT_AT-2){const o=V.f[1-a.i],f=a.c.face,ang=duAngle(a);
      const soco=a.weapon=='fist',clube=a.weapon=='membro';if(soco&&!bracos(a)&&!a.air)a.kx+=f*2;
      const alturas=a.air?[0,-16,16]:[0];
      acerto:for(let r=8;r<=(soco?22:38);r+=6)for(const dy of alturas){const x=a.x+Math.cos(ang)*r,y=duShoulder(a)+2+Math.sin(ang)*r*.8+dy;
        if(!duHits(o,x,y,soco?5:7))continue;
        const hp=o.hp,pct=o.pct,defendeu=o.block&&f*o.c.face<0;
        duStrike(o,x,y,soco?6:clube?14:a.combo==2?19:15,f*(soco?2:3),-1,soco?'fist':clube?'clube':'blade');snd(soco?140:220,.08,.5,'triangle');
        if(a.air&&!defendeu&&(duStage?o.pct>pct&&o.pct<55:o.hp<hp)&&!o.down&&!o.safe){a.dash=0;a.vy=-2.1;a.hang=o.hang=30;a.cd=Math.min(a.cd,5);a.kx=f*1.2;o.kx=f*1.2;
          if(!o.air){o.air=true;o.y-=1}o.vy=-2.3;o.flip=0;o.dash=0}
        break acerto}}
  }
  duPose(a);
}
function duUpdate(){
  if(salaPausado())return;
  if(salaEl&&!duNet)return; /* parado enquanto há uma tela aberta */
  frame++;V.t++;
  if(duAim.on&&duStage)[duAim.x,duAim.y]=arWorld(duAim.sx,duAim.sy);
  for(let i=V.sparks.length-1;i>=0;i--)if(--V.sparks[i].t<=0)V.sparks.splice(i,1);
  if(V.stop>0){V.stop--;return} /* congela um instante no impacto */
  for(let i=V.dust.length-1;i>=0;i--){const d=V.dust[i];d.x+=d.vx;d.y+=d.vy;d.vx*=.92;d.vy*=.92;if(--d.t<=0)V.dust.splice(i,1)}
  if(V.intro>0&&--V.intro==22)duSom('voz_lutem');
  V.f.forEach(duStepFighter);
  /* itens caindo do céu */
  if(!V.intro&&!V.over&&--V.drop<=0){V.drop=Math.round(rnd(140,260));
    if(V.items.length<3)V.items.push({k:pick(['pistol','pistol','shotgun','grenade']),x:dsOn()?dsItemX():duStage?(Math.random()<.7?rnd(90,390):pick([18,462])+rnd(-30,30)):rnd(50,430),y:duStage?-90:-12,landed:false,life:900})}
  for(let i=V.items.length-1;i>=0;i--){const it=V.items[i],gy=duGround(it.x,it.y+4)-6;
    if(it.y>BLAST.y1){V.items.splice(i,1);continue}
    if(!it.landed){it.y+=2;if(it.y>=gy){it.y=gy;it.landed=true;noise(.06,.3)}}
    const a=V.f.find(a=>!a.down&&!a.out&&a.weapon!='pistol'&&a.weapon!='shotgun'&&(it.k!='grenade'||bracos(a)>0)&&Math.abs(a.x-it.x)<13&&it.y>duTop(a)&&it.y<a.y+4);
    if(a){a.weapon=it.k;a.ammo=it.ammo??ARMS[it.k].ammo;a.cd=10;V.items.splice(i,1);duSom('pegar');continue}
    if(--it.life<=0)V.items.splice(i,1)}
  duStepKnives();
  duStepGibs();
  if(dsOn())dsStep();
  tutPasso();
  climaPasso();
  for(let i=V.shots.length-1;i>=0;i--){const s=V.shots[i],o=V.f[1-s.who];let gone=false;
    for(let n=0;n<3&&!gone;n++){s.x+=s.vx/3;s.y+=s.vy/3;if(duHits(o,s.x,s.y)){duStrike(o,s.x,s.y,s.dmg,Math.sign(s.vx)*2.4,0,s.k);gone=true}}
    const chao=!gone&&(duStage?PLATS.some(p=>!p.fina&&s.x>=p.x0&&s.x<=p.x1&&s.y>=arY(p,s.x)&&s.y<arY(p,s.x)+16):s.y>groundY(s.x));
    if(gone||chao)duFx(s.k=='shotgun'?'impacto_escopeta':'impacto_pistola',s.x,s.y,Math.atan2(s.vy,s.vx),s.k=='shotgun'?.6:1);
    if(gone||chao||--s.t<=0||(duStage?arOut(s.x,s.y):s.x<0||s.x>W))V.shots.splice(i,1)}
  for(let i=V.nades.length-1;i>=0;i--){const n=V.nades[i];n.vy+=.2;n.x+=n.vx;n.y+=n.vy;
    if(!duStage&&(n.x<6||n.x>W-6)){n.x=clamp(n.x,6,W-6);n.vx*=-.6}
    const gy=duGround(n.x,n.y-Math.max(0,n.vy)+1)-3;
    if(duStage&&arOut(n.x,n.y)){V.nades.splice(i,1);continue}
    if(n.y>gy){n.y=gy;n.vy*=-.4;n.vx*=.7}
    if(--n.t<=0||duHits(V.f[1-n.who],n.x,n.y,2)){V.nades.splice(i,1);boomDuel(n.x,n.y)}}
  if(!duStage)stepDrops();
  else arDrops();
  if(duStage)arCamera();
  fxStep();
  for(let i=fx.length-1;i>=0;i--){const e=fx[i];e.t--;if(e.x&&e.t%3==0){const s=Math.sin(e.t*.25);if(s>0)bleed(e.x.x,e.x.y,2+s*2,e.x.x-e.x.ox,-1.4*s,.6)}if(e.t<=0)fx.splice(i,1)}
  if(shake>0)shake*=.85;
  if(V.over>0&&--V.over==0){
    if(V.champion===null){V.round++;duNewRound()}
    else V.over=-1;
  }
  /* a câmera das camadas segue o meio da luta */
  mouse.x=(V.f[0].x+V.f[1].x)/2;
}

/* ----- desenho ----- */
/* desenha a arma com o cabo em (x,y); center centraliza, para os itens caídos */
function duWeaponShape(k,x,y,f,center){
  const a=ARMART[k];g.save();g.translate(x,y);g.scale(f,1);
  g.drawImage(a.img,center?-a.w/2:-a.gx,center?-a.h/2:-a.gy,a.w,a.h);g.restore();
}
/* ponta do cano da arma na mão, acompanhando a mira e o coice */
/* sem braço para segurar, a arma de fogo vai na boca: pistola sem nenhum, escopeta já com um só.
   Cada tiro joga para trás, a escopeta bem mais: [empurrão, tranco para cima] */
const duNaBoca=a=>a.weapon=='pistol'&&!bracos(a)||a.weapon=='shotgun'&&bracos(a)<2;
const COICE={pistol:[4.5,2.4],shotgun:[8,4.2]};
/* ponto do punho da arma: fica abaixo da boca o quanto o cano está acima dele, para o cano sair dos dentes */
function duBoca(a){const {a:n,b:t}=a.c.parts.head,w=ARMART[a.weapon];return{x:n.x+(t.x-n.x)*.3+a.c.face*8,y:n.y+(t.y-n.y)*.3+(w?w.gy-2.5:0)}}
function duCano(a,k){
  const h=duNaBoca(a)||a.weapon=='fist'&&!bracos(a)?duBoca(a):a.c.parts[a.lost.armF?'farmB':'farmF'].b,f=a.c.face,w=ARMART[k],ang=a.aim===null?(f>0?0:Math.PI):a.aim,
    r=Math.atan2(Math.sin(ang),Math.cos(ang)*f)-a.shot/12*.45,mx=w.w-w.gx,my=2.5-w.gy,c=Math.cos(r),s=Math.sin(r);
  return[h.x+f*(c*mx-s*my),h.y+s*mx+c*my,Math.atan2(s,f*c)];
}
function duDrawHeld(a){
  if(a.weapon=='membro'){if(!a.down)dsDrawCarga(a);return}
  if(a.down||a.weapon=='fist')return;
  const mao=a.c.parts[a.lost.armF?'farmB':'farmF'],h=mao.b,e=mao.a,f=a.c.face;
  if(a.weapon!='blade'){
    if(a.weapon=='grenade'){if(!a.throwT)duWeaponShape(a.weapon,h.x,h.y,f);return}
    const ang=a.block?(f>0?-1.3:Math.PI+1.3):a.aim===null?(f>0?0:Math.PI):a.aim;
    const m=duNaBoca(a)?duBoca(a):h;g.save();g.translate(m.x,m.y);g.scale(f,1);g.rotate(Math.atan2(Math.sin(ang),Math.cos(ang)*f)-a.shot/12*.45);duWeaponShape(a.weapon,0,0,1);g.restore();
    return}
  /* a lâmina segue o antebraço; o rastro marca o caminho da ponta */
  const fa=Math.atan2(h.y-e.y,h.x-e.x),ang=a.block?-Math.PI/2-f*.2:fa-f*(a.swing>0&&a.combo==2?0:.95);
  const tip=[h.x+Math.cos(ang)*24,h.y+Math.sin(ang)*24],mid=[h.x+Math.cos(ang)*9,h.y+Math.sin(ang)*9];
  if(a.swing>0&&SWING-a.swing>=HIT_AT-4&&SWING-a.swing<HIT_AT+2){if(!V.stop)a.trail.push([tip,mid])}else if(a.trail.length)a.trail.shift();
  if(a.trail.length>6)a.trail.shift();
  if(a.trail.length>1){g.fillStyle='rgba(235,248,255,.55)';g.beginPath();a.trail.forEach(([t],i)=>i?g.lineTo(...t):g.moveTo(...t));for(let i=a.trail.length-1;i>=0;i--)g.lineTo(...a.trail[i][1]);g.fill()}
  g.save();g.translate(h.x,h.y);g.rotate(ang);g.scale(1,f);duWeaponShape('blade',0,0,1);g.restore();
}
function duDraw(){
  const R=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w,h)};
  const text=(t,x,y,size,c,align='center')=>{g.font=`bold ${size}px monospace`;g.textAlign=align;g.fillStyle='#14161b';g.fillText(t,x+1,y+1);g.fillStyle=c;g.fillText(t,x,y);g.textAlign='left'};
  g.save();if(shake>.5&&OPCOES.tremor)g.translate(rnd(-shake,shake)|0,rnd(-shake,shake)|0);
  if(duStage){arBack();g.save();g.translate(W/2,H/2);g.scale(arCam.z,arCam.z);g.translate(-arCam.x,-arCam.y);g.imageSmoothingEnabled=true;arStageDraw();g.imageSmoothingEnabled=false}
  else{forestBack();g.drawImage(blood,0,0)}
  for(const a of V.f){
    if(a.out)continue;
    if(!a.down){const gy=duGround(a.x,a.y),w=Math.max(8,22-(gy-a.y)*.18);if(gy<1e8)R('rgba(10,14,12,.35)',a.x-w/2,gy-1,w,3)}
    g.globalAlpha=(a.safe||a.invul)&&!a.down&&frame%8<4?.45:1;
    for(const q of Object.values(a.c.parts).sort((p,q)=>p.z-q.z))if(!q.gone)drawPart(q);
    duDrawHeld(a);g.globalAlpha=1;
    if(a.block){const m=(duTop(a)+a.y)/2-6,c=a.c.face>0?0:Math.PI;g.strokeStyle=`rgba(190,225,255,${.35+a.stam/200})`;g.lineWidth=2.5;g.beginPath();g.arc(a.x,m,27,c-.9,c+.9);g.stroke()}
    if(a.stun)for(let i=0;i<3;i++){const t=frame*.18+i*2.09;R('#ffe9a0',a.x+Math.cos(t)*11-1,duTop(a)-14+Math.sin(t)*4,3,3)}
    if(!a.down){R(TAGS[a.i],a.x-3,duTop(a)-9,7,3);R(TAGS[a.i],a.x-1,duTop(a)-6,3,2)}
  }
  for(const d of V.dust){g.fillStyle=`rgba(214,196,160,${Math.min(.75,d.t/22)})`;g.fillRect(d.x|0,d.y|0,d.s,d.s)}
  for(const p of V.sparks){const r=(10-p.t)*(p.big?3.4:2.4);g.strokeStyle=p.t>6?'#fff':'#ffd479';g.lineWidth=2;g.beginPath();
    for(let i=0;i<6;i++){const an=p.a+i*1.047;g.moveTo(p.x+Math.cos(an)*r*.45,p.y+Math.sin(an)*r*.45);g.lineTo(p.x+Math.cos(an)*r,p.y+Math.sin(an)*r)}g.stroke()}
  drawTips();
  for(const G of V.gibs)G.parts.forEach(drawPart);
  {const usados=[],[ex,dx]=duFechada()?[DS_X0,DS_X1]:[arCam.x-W/2/arCam.z,arCam.x+W/2/arCam.z];
    for(const m of V.msgs)if(!avisoDesenha(m.s,m.x,m.y-3,Math.min(1,m.t/14),ex,dx,usados))text(m.s,m.x,m.y,9,m.c)}
  for(const it of V.items){
    if(!it.landed)dsPeca(ABATEART.paraquedas,it.x,it.y-1-ABATEART.paraquedas.h);
    else if(frame%40<26)R('rgba(255,212,121,.45)',it.x-11,it.y+4,22,2);
    duWeaponShape(it.k,it.x,it.y,1,true);text(ARMS[it.k].name,it.x,it.y-(it.landed?11:35),7,'#ffe9b0');
  }
  for(const n of V.knives){g.save();g.translate(n.x,n.y);g.rotate(n.rot);duWeaponShape(n.k,0,0,1,true);g.restore();
    if(n.stuck&&frame%40<28){if(!avisoDesenha('PEGAR',n.x,n.y-20)){const L=look(n.who);text('PEGAR',n.x,n.y-18,7,L.tag)}}}
  for(const s of V.shots)fxImg(s.k=='shotgun'?'chumbo':'bala',0,s.x,s.y,Math.atan2(s.vy,s.vx),s.k=='shotgun'?.7:1);
  for(const n of V.nades){g.save();g.translate(n.x,n.y);g.rotate(n.t*.35*(n.vx<0?1:-1));duWeaponShape('grenade',0,0,1,true);g.restore();R(frame%10<5?'#ff4030':'#501410',n.x-1,n.y-1,2,2)}
  for(const d of drops)if(d.s>1)fxGota(d);else R(d.c,d.x,d.y,d.s,d.s);
  fxDraw();
  for(const e of fx)if(e.boom){g.fillStyle=`rgba(255,${120+e.t*9},60,${e.t/14})`;g.beginPath();g.arc(e.px,e.py,(14-e.t)*5,0,7);g.fill()}
  if(!duStage)forestFront();
  if(duAim.on&&!V.f[0].down){const x=duAim.x|0,y=duAim.y|0;for(const [c,d] of [['#14161b',1],['#ffd479',0]]){R(c,x-7+d,y+d,4,1);R(c,x+4+d,y+d,4,1);R(c,x+d,y-7+d,1,4);R(c,x+d,y+4+d,1,4)}}
  if(duStage){g.restore();arFront();arOffscreen()}
  triLuz();
  climaLuzes();
  duHud();
  if(dsOn())dsHud();
  climaFaixa();
  if(tutAtivo())tutDesenha();
  if(V.intro>0){if(V.intro>22||!avisoDesenha('LUTEM!',240,102))text(V.intro>22?'PREPARAR...':'LUTEM!',240,110,22,'#ffd479');if(dsOn())text('JOGUE O OUTRO NO TRITURADOR',240,V.intro>22?126:136,9,'#e8ddc4')}
  if(!duStage&&V.over>0&&V.over<150){const w=V.f.find(a=>!a.down);text(w?w.c&&look(w.i).name+' LEVOU O ROUND':'EMPATE',240,110,18,w?TAGS[w.i]:'#fff')}
  /* fim da luta: a tela e o som aparecem juntos. É de cada tela: no online, um vence e o outro é derrotado */
  if(V.champion!==null&&V.over<0&&!salaEl&&!tutAtivo()){salaAbre('fim');for(const k of duPerdi()?['voz_derrotado']:['vitoria','voz_vitoria'])duSomLocal(k)}
  else if(V.champion===null&&salaTipo=='fim')salaFecha(); /* o dono da sala pediu revanche */
  g.restore();
}

/* ----- controles ----- */
/* guarda o toque curto que cairia no congelamento do impacto */
function duTap(i,a,e){if(!e.repeat&&(a=='hit'||a=='jump'||a=='toss'||a=='block'||a=='dash'))duPad[i][a+'Tap']=true;
  /* dois toques rápidos para o mesmo lado também dão o dash */
  if(!e.repeat&&(a=='left'||a=='right')){const t=performance.now(),m=duPad[i];if(m.lado==a&&t-m.quando<240){m.dashTap=true;m.quando=0}else{m.lado=a;m.quando=t}}}
addEventListener('keydown',e=>{
  if(mode!='duelo'||salaEl||e.ctrlKey||e.metaKey)return;
  let used=false;
  KEYS.forEach((map,i)=>{const a=map[e.code];if(a&&!((duCpu||duNet)&&i==1)){duPad[i][a]=true;used=true;duTap(i,a,e)}
    else if(a&&(duCpu||duNet)&&i==1){duPad[0][a]=true;used=true;duTap(0,a,e)}}); /* sozinho, as setas também valem */
  if(e.code=='Space'&&document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  if(used||e.code=='Space'){audio();e.preventDefault()}
  if(used)e.stopImmediatePropagation();
},true);
addEventListener('keyup',e=>{
  if(mode!='duelo'||salaEl)return;
  if(e.code=='Space')e.preventDefault();
  KEYS.forEach((map,i)=>{const a=map[e.code];if(a){duPad[i][a]=false;if((duCpu||duNet)&&i==1)duPad[0][a]=false}});
},true);
addEventListener('blur',()=>{for(const p of duPad)for(const k in p)p[k]=false;duAim.guard=false});
document.querySelectorAll('[data-pad]').forEach(b=>{
  const [i,a]=b.dataset.pad.split(':');
  const up=()=>{duPad[+i][a]=false};
  b.addEventListener('pointerdown',e=>{e.preventDefault();audio();duPad[+i][a]=true;duTap(+i,a,e)});
  for(const t of ['pointerup','pointercancel','pointerleave'])b.addEventListener(t,up);
  b.addEventListener('contextmenu',e=>e.preventDefault());
});
const duPoint=e=>{const [x,y]=pos(e);Object.assign(duAim,{on:true,x,y,sx:x,sy:y})};
cv.addEventListener('pointerdown',e=>{if(mode!='duelo')return;e.stopImmediatePropagation();e.preventDefault();audio();duAim.guard=!!(e.buttons&2);
  if(e.button>0){if(e.button==2){cv.setPointerCapture(e.pointerId);duPoint(e)}return}
  cv.setPointerCapture(e.pointerId);duPoint(e);duAim.click=true;duPad[0].mouse=true},true);
cv.addEventListener('contextmenu',e=>{if(mode=='duelo')e.preventDefault()});
cv.addEventListener('pointermove',e=>{if(mode=='duelo'&&e.pointerType=='mouse')duAim.guard=!!(e.buttons&2);if(mode=='duelo'&&(e.pointerType=='mouse'||duPad[0].mouse))duPoint(e)},true);
for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,e=>{if(mode!='duelo')return;duAim.guard=!!(e.buttons&2);if(e.buttons&1)return;duPad[0].mouse=false;if(e.pointerType!='mouse')setTimeout(()=>{if(!duPad[0].mouse)duAim.on=false},120)},true);
DU('dcpu').onclick=()=>{duCpu=true;duNewMatch()};
DU('dtwo').onclick=()=>{duCpu=false;duNewMatch()};
DU('dnew').onclick=()=>duNewMatch();
ctlVolume(DU('dvol'));
DU('dcheia').onclick=e=>{e.target.blur();const d=document;if(d.fullscreenElement)d.exitFullscreen();else if(d.documentElement.requestFullscreen)d.documentElement.requestFullscreen().catch(()=>{})};
addEventListener('fullscreenchange',()=>{DU('dcheia').textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia';fit()});
DU('dplat').onclick=()=>{duStage=true;duNewMatch()};
DU('dchao').onclick=()=>{duStage=false;duNewMatch()};

function leaveDuel(){document.body.classList.remove('cheia');DU('hint').classList.remove('duelo');duAim.on=false;duAim.guard=false;duAim.click=false;DU('duelo').hidden=true;DU('mDu').classList.remove('on');DU('bar').hidden=false;for(const p of duPad)for(const k in p)p[k]=false}
function startDuel(){
  leaveShop();leaveTurno();leaveAbrigo();if(K)K.drag=null;DU('end').hidden=true;mode='duelo';showMode(false);
  update=duUpdate;draw=duDraw;collide=baseCollide;hurt=baseHurt;sever=baseSever;explode=baseExplode;partsAt=basePartsAt;
  DU('duelo').hidden=false;DU('mFree').classList.remove('on');DU('mDu').classList.add('on');DU('bar').hidden=true;
  DU('hint').textContent='Armas caem do céu: passe por cima para pegar. Aperte ▼/S para descer de uma plataforma. No ar, a defesa dá um avanço: ataque em seguida para emendar o combo.';
  DU('hint').classList.add('duelo');duNewMatch();duFit();
}
for(const id of ['mAb','mShop','mTurn','mLab','mFree']){const go=DU(id).onclick;DU(id).onclick=()=>{leaveDuel();go()}}
DU('mDu').onclick=startDuel;
/* o teclado só chega ao jogo se ele tiver o foco: qualquer clique nele pega o foco (o canvas cancela o foco padrão) */
cv.tabIndex=0;cv.style.outline='none';
addEventListener('pointerdown',()=>{window.focus();cv.focus({preventScroll:true})},true);
const duSemFoco=()=>{if(mode!='duelo'||document.hasFocus()||matchMedia('(pointer:coarse)').matches)return;
  g.fillStyle='rgba(10,10,16,.8)';g.fillRect(W/2-118,H-44,236,22);g.font='bold 10px monospace';g.textAlign='center';g.fillStyle='#ffd479';g.fillText('CLIQUE NO JOGO PARA USAR O TECLADO',W/2,H-30);g.textAlign='left'};
(function aviso(){requestAnimationFrame(aviso);duSemFoco()})();
/* a tela ocupa tudo que o painel não usa */
function duFit(){document.body.classList.toggle('cheia',mode=='duelo'&&matchMedia('(pointer:fine)').matches);if(mode!='duelo')return;const h=DU('hint');window.EXTRA=DU('duelo').offsetHeight+(h.offsetHeight?h.offsetHeight+8:0)+14;fit()}
new ResizeObserver(duFit).observe(DU('duelo'));addEventListener('resize',duFit);
DU('dhelp').onclick=e=>{e.target.blur();const on=DU('duelo').classList.toggle('ajuda');e.target.classList.toggle('on',on);e.target.setAttribute('aria-pressed',on);duFit()};
