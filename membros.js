"use strict";
/* ---------- braços e pernas perdidos durante a luta (voltam na próxima vida) ---------- */
const bracos=a=>!a.lost.armF+!a.lost.armB, pernas=a=>!a.lost.legF+!a.lost.legB;
const MEMBRO={armF:['uarmF','farmF'],armB:['uarmB','farmB'],legF:['thighF','shinF'],legB:['thighB','shinB']};
const LENTO=[.3,.55,1], PULO=[.6,.8,1]; /* por número de pernas que sobram */

/* solta o membro do corpo: a cópia vira pedaço no chão e o original some */
function duLose(a,m,vx){
  const Q=a.c.parts,[n1,n2]=MEMBRO[m],u=Q[n1],l=Q[n2],old=u.a,copy=p=>{const q=P(p.x,p.y);q.ox=p.x-vx*(dsOn()?.25:.7)-rnd(-1,1) /* no desmanche o membro cai perto */;q.oy=p.y+rnd(2,4);return q};
  const A=copy(u.a),B=copy(u.b),C=copy(l.b),c={face:a.c.face};
  const gu={...u,a:A,b:B,c},gl={...l,a:B,b:C,c};
  V.gibs.push({who:a.i,m,nasceu:V.t,parts:[gu,gl],pts:[A,B,C],l1:u.len,l2:l.len,t:dsOn()?1e9:900});if(V.gibs.length>10)V.gibs.shift();
  stump(gu,false);stump(Q[m[0]=='a'?'torso':'pelvis'],false);
  u.gone=u.cut=l.gone=l.cut=true;a.lost[m]=true;a.bleedT=150;a.bleedAt=m[0]=='a'?'torso':'pelvis';
  if(mode=='duelo')duFxLocal('estouro',old.x,old.y);
  bleed(old.x,old.y,70,vx,-2,2.4);if(mode=='duelo'){duSomLocal('osso');duSomLocal('membro')}else{snd(90,.18,.5,'sawtooth');noise(.2,.5)}shake=Math.max(shake,6);V.stop=Math.max(V.stop,8);
  V.msgs.push({t:80,x:a.x,y:a.y-80,c:TAGS[a.i],s:m[0]=='a'?'PERDEU O BRAÇO!':'PERDEU A PERNA!'});
  duDrop(a);
}
/* perdeu um braço, o que estava na mão cai (dá para apanhar de novo com a boca); o que já estava na boca fica */
function duDrop(a){
  const n=bracos(a);if(n==2)return;
  const gun=a.weapon=='pistol'||a.weapon=='shotgun'||a.weapon=='grenade';
  if(gun&&(a.weapon=='shotgun'?n==1:n==0)){V.items.push({k:a.weapon,ammo:a.ammo,x:a.x-a.c.face*22,y:a.y-40,landed:false,life:900});a.ammo=0;a.weapon=a.hasBlade?'blade':'fist'}
  if(n==0){if(a.hasBlade){a.hasBlade=false;V.knives.push({k:'blade',who:a.i,x:a.x,y:a.y-40,vx:-a.c.face*2,vy:-3,rot:0,live:false,stuck:false})}if(!duNaBoca(a))a.weapon='fist'}
}
/* quanto cada golpe machuca um membro; com APANHADO ele solta no próximo tiro que o acerte.
   Pistola: 4 tiros. Escopeta: cada chumbo vale meio, então um disparo cheio quase arranca. Facão também conta. */
const APANHADO=4,FERE={pistol:1,shotgun:.5,blade:1.5,knife:2,fist:.5,clube:1.5};
/* tiro no tronco pega o braço da frente dele, e no quadril a perna: vai sempre no mais machucado */
function duMembro(a,nome){
  const sobra=Object.keys(MEMBRO).filter(m=>!a.lost[m]),direto=sobra.find(m=>MEMBRO[m].includes(nome));
  if(direto)return direto;
  const tipo=nome=='torso'?'arm':nome=='pelvis'?'leg':null;if(!tipo)return null;
  return sobra.filter(m=>m.startsWith(tipo)).sort((x,y)=>(a.ferido[y]||0)-(a.ferido[x]||0))[0]||null;
}
/* lâmina e granada arrancam por sorte, com o dono já machucado; tiro só arranca membro muito apanhado */
function duMaim(a,q,vx,kind){
  const m=duMembro(a,q.name),peso=dsOn()&&kind=='grenade'?4:FERE[kind];if(m&&peso)a.ferido[m]=(a.ferido[m]||0)+peso;
  if(dsOn()){if(m&&a.ferido[m]>=APANHADO)duLose(a,m,vx);return} /* no desmanche não tem sorte: é membro muito apanhado */
  if(kind=='pistol'||kind=='shotgun'){if(m&&a.ferido[m]>=APANHADO)duLose(a,m,vx);return}
  const chance={blade:.3,knife:.6,grenade:.45}[kind];
  if(!chance||(duStage?a.pct<40:a.hp>70)||Math.random()>chance)return;
  const sobra=Object.keys(MEMBRO).filter(n=>!a.lost[n]);if(!sobra.length)return;
  duLose(a,sobra.find(n=>MEMBRO[n].includes(q.name))||pick(sobra),vx);
}
function duStepGibs(){
  for(let i=V.gibs.length-1;i>=0;i--){const G=V.gibs[i];if(--G.t<=0){V.gibs.splice(i,1);continue}
    for(const p of G.pts){const vx=(p.x-p.ox)*.98,vy=(p.y-p.oy)*.98;p.ox=p.x;p.oy=p.y;p.x+=vx;p.y+=vy+.25}
    for(let n=0;n<3;n++){
      for(const [p,q,len] of [[G.pts[0],G.pts[1],G.l1],[G.pts[1],G.pts[2],G.l2]]){const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1,k=(d-len)/d/2;p.x+=dx*k;p.y+=dy*k;q.x-=dx*k;q.y-=dy*k}
      for(const p of G.pts){const gy=duGround(p.x,p.oy-5);if(p.y>gy-2&&p.y>=p.oy&&p.oy<=gy+5){p.y=gy-2;p.ox=p.x-(p.x-p.ox)*.6}}}
  }
  for(let i=V.msgs.length-1;i>=0;i--){const m=V.msgs[i];m.y-=.4;if(--m.t<=0)V.msgs.splice(i,1)}
  for(const a of V.f)if(a.bleedT>0&&!a.down&&!a.out){a.bleedT--;if(a.bleedT%5==0){const p=a.c.parts[a.bleedAt].b;bleed(p.x,p.y,4,-a.c.face,-.5,.8)}}
}
