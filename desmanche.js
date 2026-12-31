"use strict";
/* ---------- DESMANCHE: modo do abatedouro ----------
   Sem porcentagem nem queda para fora. O golpe arranca membros; o membro vira objeto
   (pegar, bater, jogar, recolocar) e o triturador no meio do chão destrói para sempre.
   O modo vale quando o mapa é 'abate'; o resto do jogo não muda. */
const dsOn=()=>duMap=='abate';
const dsPerdidos=a=>Object.keys(MEMBRO).filter(m=>a.lost[m]).length;
const DS_POCO={x0:195,x1:285,y:205},DS_COLAR=20, /* quadros em cima do seu membro até ele voltar */
  DS_MEU=150,DS_DELE=25, /* idade mínima do membro para voltar sozinho / ser pego sozinho: senão volta antes de cair */
  DS_PARADO=240; /* quadros até a esteira começar a levar um membro novo */
const dsPlat=(x0,x1,y,fina,esteira=0)=>({k:'ds',cx:(x0+x1)/2,x0,x1,y,fina,sobra:0,esteira});
/* medidas do desenho da arena (1280×720 = 640×360 aqui): paredes, plataformas a 50 e 96 do piso, alavancas no chão */
const DS_X0=3,DS_X1=477,DS_ALAV=[170,310];
const DS_PLATS=[dsPlat(DS_X0,DS_POCO.x0,205,false,1),dsPlat(DS_POCO.x1,DS_X1,205,false,-1),dsPlat(204,276,109,true),dsPlat(73,171,155,true),dsPlat(309,407,155,true)];
const DS_ARENA=PLATS.slice();
ARMS.membro={name:'Membro',cd:20};
/* troca o chão conforme o mapa escolhido */
function dsPlats(){PLATS.splice(0,PLATS.length,...(dsOn()?DS_PLATS:DS_ARENA))}
const dsItemX=()=>Math.random()<.5?rnd(20,180):rnd(300,460);

/* ----- desmontado: não foge e pode ser agarrado ----- */
const DS_SOLTA=6; /* apertos para se soltar */
const dsCaido=a=>dsOn()&&(!pernas(a)||dsPerdidos(a)>=3);
function dsMorre(a,texto){
  const w=V.f[1-a.i];
  if(a.preso){a.preso=false;w.leva=false}
  a.out=1e9;a.kx=a.vx=a.vy=0;a.cola=0;shake=14;duSom('osso');duSom('dano');
  V.msgs.push({t:120,x:240,y:110,c:TAGS[a.i],s:texto});
  if(!V.over){V.over=170;V.score[w.i]++;if(V.score[w.i]>=WIN){V.champion=w.i;duSom('vitoria')}}
}
function dsLarga(a){const o=V.f[1-a.i];if(!a.leva)return;a.leva=false;o.preso=false;o.flip=0;o.air=true;o.vy=0;o.jumps=1}
function dsAgarra(a){
  const o=V.f[1-a.i];
  if(!bracos(a)||o.out||o.preso||!dsCaido(o)||Math.abs(o.x-a.x)>24||Math.abs(o.y-a.y)>34)return false;
  if(a.carga){a.carga.nasceu=V.t;dsSoltaCarga(a)} /* larga o membro para agarrar com as mãos */
  a.leva=true;a.cd=10;o.preso=true;o.escapa=0;o.aperto=true;o.dash=o.swing=o.cola=0;o.block=false;duSom('pegar');
  V.msgs.push({t:60,x:a.x,y:a.y-100,c:TAGS[a.i],s:'AGARROU!'});return true;
}
/* joga o corpo onde o mouse aponta; no teclado, para a frente */
/* arremesso no poço: mirando a boca (ou, no teclado, de frente para ela e perto), o voo é um arco
   certo até as engrenagens, que passa pela ponte; senão a jogada é livre, como antes */
const dsNaBoca=(a,T)=>T?Math.abs(T.x-240)<45&&T.y>175&&Math.abs(a.x-240)<170:(240-a.x)*a.c.face>0&&Math.abs(a.x-240)<130;
const DS_VOO=28;
function dsArco(c){const u=Math.min(1,++c.t/DS_VOO);
  return[c.x+(240-c.x)*u,c.y+(DS_POCO.y+45-c.y)*u-60*Math.sin(Math.PI*u)+Math.max(0,c.t-DS_VOO)*4]}
function dsArremessa(a){
  const o=V.f[1-a.i],T=a.target;dsLarga(a);
  o.x=a.x+a.c.face*10;o.y=a.y-52;
  o.kx=T?clamp((T.x-o.x)/13.5,-9,9):a.c.face*5;o.vy=T?clamp((T.y-o.y)/24-4.5,-8,2):-3;o.hitstun=30;o.flip=.001;
  if(dsNaBoca(a,T))o.cesta={t:0,x:o.x,y:o.y};
  a.throwT=15;a.cd=20;duSom('jogar');
}
/* preso: vai em cima de quem carrega e tenta se soltar apertando ataque ou pulo */
function dsPreso(a,k){
  const o=V.f[1-a.i],M=aimOf(a),aperta=!!(k.hit||k.jump);
  if(o.out||!o.leva){a.preso=false;a.flip=0;return}
  if(aperta&&!a.aperto||k.hitTap||k.jumpTap||M.click)a.escapa++;
  a.aperto=aperta;k.hitTap=k.jumpTap=k.tossTap=k.dashTap=false;M.click=false;
  a.x=o.x;a.y=o.y-50;a.vx=a.vy=a.kx=0;a.air=false;a.flip=Math.PI/2;a.invul=2;a.anim++;
  if(a.escapa>=DS_SOLTA){dsLarga(o);a.invul=30;a.vy=-5;a.kx=-o.c.face*4;o.stun=30;duSom('soco');V.msgs.push({t:60,x:a.x,y:a.y-50,c:TAGS[a.i],s:'SOLTOU!'})}
  duPose(a);
}

/* ----- membro solto como objeto ----- */
function dsGib(a,m,pts){
  const [n1,n2]=MEMBRO[m],u=a.c.parts[n1],l=a.c.parts[n2],[A,B,C]=pts.map(p=>P(p[0],p[1])),c={face:a.c.face};
  const gu={...u,a:A,b:B,c,gone:false,cut:false},gl={...l,a:B,b:C,c,gone:false,cut:false};
  return{who:a.i,m,nasceu:V.t,parts:[gu,gl],pts:[A,B,C],l1:u.len,l2:l.len,t:1e9};
}
const dsPerto=(a,G,dx=36)=>G.pts.some(p=>Math.abs(p.x-a.x)<dx&&p.y>a.y-60&&p.y<a.y+22);
/* qual membro o E pega: primeiro o do adversário, e o mais perto */
function dsAoAlcance(a){
  const d=G=>Math.abs(G.pts[1].x-a.x)+(G.who==a.i?1000:0);
  return V.gibs.filter(G=>dsPerto(a,G)).sort((p,q)=>d(p)-d(q))[0];
}
const dsArmaDaMao=a=>a.hasBlade?'blade':'fist';
function dsSoltaCarga(a,vx=0,vy=0){
  const G=a.carga;if(!G)return null;a.carga=null;a.weapon=dsArmaDaMao(a);
  const h=a.c.parts[a.lost.armF?'farmB':'farmF'].b;
  G.pts.forEach((p,i)=>{p.x=h.x+a.c.face*i*9;p.y=h.y+i*2;p.ox=p.x-vx;p.oy=p.y-vy});
  V.gibs.push(G);return G;
}
/* E: pega um membro do chão, joga o que está na mão ou puxa a alavanca. true = a tecla já foi usada */
function dsInteract(a){
  if(a.down||a.out||a.preso||a.stun||a.hitstun||V.over||V.intro)return true;
  if(a.leva){dsArremessa(a);return true}
  if(dsAgarra(a))return true;
  if(a.carga){
    /* cai onde o mouse aponta (as contas compensam o atrito do ar); no teclado, um arremesso curto para a frente */
    const h=a.c.parts[a.lost.armF?'farmB':'farmF'].b,T=a.target;
    const G=dsSoltaCarga(a,T?clamp((T.x-h.x-a.c.face*9)/22.3,-8,8):a.c.face*3.5+a.vx,T?clamp((T.y-h.y-96)/22.3,-8,5):-2.5);
    G.voa=a.i;G.nasceu=V.t;if(dsNaBoca(a,T))G.cesta={t:0,x:G.pts[1].x,y:G.pts[1].y};a.semPegar=90;a.throwT=15;a.cd=16;duSom('jogar');return true}
  if(bracos(a)){
    const G=dsAoAlcance(a);
    if(G){V.gibs.splice(V.gibs.indexOf(G),1);G.voa=null;a.carga=G;a.weapon='membro';a.cd=8;duSom('pegar');return true}}
  if(DS_ALAV.some(x=>Math.abs(a.x-x)<15)&&Math.abs(a.y-DS_POCO.y)<8){V.esteira*=-1;duSom('defesa');V.msgs.push({t:60,x:240,y:80,c:'#ffd479',s:'ESTEIRA INVERTIDA'});return true}
  return false;
}
/* devolve o membro ao corpo */
function dsCola(a,m){
  const Q=a.c.parts;
  for(const n of MEMBRO[m]){const q=Q[n];Object.assign(q,art(n,a.c.o));q.gone=q.cut=false}
  delete a.lost[m];a.ferido[m]=1; /* remendado aguenta menos */
  if(a.hasBlade&&a.weapon=='fist'&&bracos(a))a.weapon='blade';
}
/* sem apertar nada: passando por cima, o seu volta ao corpo e o do adversário vai para a mão */
function dsAuto(a){
  if(a.semPegar>0)a.semPegar--;
  if(a.down||a.out||V.over){a.cola=0;return}
  const solto=(G,idade)=>G.voa==null&&V.t-G.nasceu>idade&&dsPerto(a,G,24);
  const meu=a.carga&&a.carga.who==a.i?a.carga:V.gibs.find(G=>G.who==a.i&&solto(G,DS_MEU));
  if(!meu)a.cola=0;
  else if(!a.hurt&&!a.stun&&++a.cola>=DS_COLAR){ /* apanhar só atrasa */
    a.cola=0;
    if(a.carga===meu){a.carga=null;a.weapon=dsArmaDaMao(a)}else V.gibs.splice(V.gibs.indexOf(meu),1);
    dsCola(a,meu.m);duSom('pegar');duSom('osso');V.msgs.push({t:70,x:a.x,y:a.y-80,c:TAGS[a.i],s:'REMENDADO!'});return}
  /* quem está com arma de fogo não troca sozinho */
  if(a.carga||a.leva||a.stun||a.hurt||a.semPegar||!bracos(a)||a.weapon!='blade'&&a.weapon!='fist')return;
  const G=V.gibs.find(G=>G.who!=a.i&&solto(G,DS_DELE));
  if(G){V.gibs.splice(V.gibs.indexOf(G),1);a.carga=G;a.weapon='membro';a.cd=8;duSom('pegar')}
}
function dsSangraPoco(x,n){bleed(x,DS_POCO.y+28,n,rnd(-1,1),-6,3.2);shake=Math.max(shake,6)}
/* caiu no triturador: inteiro ou quase, ele arranca um membro e cospe de volta; já desmontado, leva o tronco */
function dsTritura(a){
  if(a.carga)dsSoltaCarga(a);
  dsLarga(a);
  dsSangraPoco(a.x,90);duSom('osso');duSom('membro');
  const perdidos=dsPerdidos(a);
  if(perdidos<2){
    const m=pick(Object.keys(MEMBRO).filter(m=>!a.lost[m])),antes=V.gibs.length;
    duLose(a,m,0);if(V.gibs.length>antes)V.gibs.pop(); /* esse não volta */
    const lado=a.x<240?-1:1;a.y=DS_POCO.y-4;a.vy=-9;a.vx=0;a.kx=lado*4.5;a.air=true;a.jumps=1;a.invul=50;a.hitstun=14;a.pct=30*dsPerdidos(a);
    V.msgs.push({t:80,x:240,y:120,c:TAGS[a.i],s:'O TRITURADOR PEGOU '+(m[0]=='a'?'UM BRAÇO!':'UMA PERNA!')});
    return}
  duSom('granada');dsSangraPoco(a.x,160);dsMorre(a,'TRITURADO!');
}
function dsStep(){
  const passo=V.intro?0:.3*V.esteira; /* parada até o "LUTEM!" */
  for(const a of V.f){
    if(a.out||a.down)continue;
    if(a.carga&&!bracos(a))dsSoltaCarga(a);
    if(a.leva&&(!bracos(a)||a.stun||a.hurt))dsLarga(a);
    if(a.preso)continue;
    if(a.cesta){const [x,y]=dsArco(a.cesta);a.x=x;a.y=y;a.vx=a.vy=a.kx=0;a.air=true;a.hitstun=4;duPose(a)}
    const p=!a.air&&arUnder(a.x,a.y-2);/* empurra o lutador só até perto da borda: quem joga ele no poço é o adversário */
    if(p&&p.esteira){const para=p.esteira>0?DS_POCO.x0-16:DS_POCO.x1+16,x=a.x+passo*p.esteira;
      if((para-a.x)*(para-x)>0||(x-a.x)*(para-a.x)>0&&Math.abs(para-a.x)>Math.abs(passo)){a.x=x;duPose(a)}}
    if(a.y>DS_POCO.y+18&&a.x>DS_POCO.x0-4&&a.x<DS_POCO.x1+4){dsTritura(a);a.cesta=null;continue}
    dsAuto(a);
  }
  const chao=(x,y)=>Math.abs(y-DS_POCO.y)<9?x<DS_POCO.x0?passo:x>DS_POCO.x1?-passo:0:0;
  for(let i=V.gibs.length-1;i>=0;i--){const G=V.gibs[i],meio=G.pts[1],v=V.t-G.nasceu<DS_PARADO?0:chao(meio.x,meio.y);
    for(const p of G.pts){p.x+=v;p.ox+=v;
      if((p.x<DS_POCO.x0||p.x>DS_POCO.x1)&&p.y>DS_POCO.y-2&&p.y<DS_POCO.y+30){p.y=DS_POCO.y-2;p.oy=p.y} /* não afunda no piso */
      if(p.x<DS_X0+4){p.x=DS_X0+4;p.ox=p.x}if(p.x>DS_X1-4){p.x=DS_X1-4;p.ox=p.x}}
    if(G.cesta){const [x,y]=dsArco(G.cesta);
      G.pts.forEach((p,i)=>{p.x=x+(i-1)*4;p.y=y+(i-1)*3;p.ox=p.x;p.oy=p.y})}
    else if(G.pts.some(p=>p.x>DS_POCO.x0-10&&p.x<DS_POCO.x1+10&&p.y>DS_POCO.y-12&&p.y<DS_POCO.y+40)){
      /* encostou na boca: as engrenagens puxam, em vez de o membro ficar pendurado na beirada */
      for(const p of G.pts){p.x+=clamp(240-p.x,-2.5,2.5);p.y+=1.6;p.ox=p.x;p.oy=p.y}}
    if(G.voa!=null){const o=V.f[1-G.voa];
      if(G.pts.some(p=>duHits(o,p.x,p.y,3))){duStrike(o,meio.x,meio.y,12,Math.sign(meio.x-meio.ox)*3,-1,'thrown');for(const p of G.pts)p.ox=p.x+(p.x-p.ox)*.2;G.voa=null}
      else if(!G.cesta&&Math.hypot(meio.x-meio.ox,meio.y-meio.oy)<1.5)G.voa=null}
    if(G.pts.every(p=>p.y>DS_POCO.y+22)){V.gibs.splice(i,1);dsSangraPoco(meio.x,70);duSom('osso');V.msgs.push({t:70,x:240,y:130,c:TAGS[G.who],s:(G.m[0]=='a'?'BRAÇO':'PERNA')+' TRITURADO!'})}
  }
  for(let i=V.items.length-1;i>=0;i--){const it=V.items[i];if(it.landed){it.x+=chao(it.x,it.y+6);if(it.x>DS_POCO.x0&&it.x<DS_POCO.x1&&it.y>DS_POCO.y-12)V.items.splice(i,1)}}
  for(let i=V.knives.length-1;i>=0;i--){const n=V.knives[i];
    if(n.stuck)n.x+=chao(n.x,n.y+7);
    if(n.x<DS_X0+6||n.x>DS_X1-6){n.x=clamp(n.x,DS_X0+6,DS_X1-6);n.vx*=-.2;n.live=false}
    /* o facão que cai no poço volta para o dono; arma de fogo vira sucata */
    if(n.x>DS_POCO.x0&&n.x<DS_POCO.x1&&n.y>DS_POCO.y-9&&(n.stuck||n.y>DS_POCO.y+20)){const a=V.f[n.who];if(n.k=='blade'){a.hasBlade=true;if(a.weapon=='fist'&&bracos(a))a.weapon='blade'}V.knives.splice(i,1)}
  }
}

/* ----- computador ----- */
function dsThink(a){
  const o=V.f[1-a.i],vazio={left:false,right:false,jump:false,duck:false,hit:false,block:false};
  if(a.down||V.over||V.intro)return vazio;
  if(a.preso){vazio.hit=frame%16<2;return vazio}
  let k=vazio,alvo=null;
  const longe=Math.abs(o.x-a.x)>70||o.out;
  const meu=V.gibs.find(G=>G.who==a.i),dele=V.gibs.find(G=>G.who!=a.i&&Math.abs(G.pts[1].x-a.x)<130&&Math.abs(G.pts[1].y-a.y)<30);
  const colado=!o.out&&Math.abs(o.x-a.x)<34&&Math.abs(o.y-a.y)<30;
  if(a.carga&&colado){a.c.face=Math.sign(o.x-a.x)||1;a.aim=null;k.hit=!a.prev;if(a.carga.who!=a.i)return k}
  if(a.carga&&a.carga.who!=a.i&&!a.air&&a.x>DS_POCO.x0&&a.x<DS_POCO.x1){a.aim=Math.PI/2;a.target={x:a.x,y:240};k.toss=!a.prevToss;return k} /* de cima do poço é só soltar */
  if(a.leva){
    const borda=a.x<240?DS_POCO.x0-14:DS_POCO.x1+14,perto=Math.abs(a.x-borda)<14||a.x>DS_POCO.x0&&a.x<DS_POCO.x1;
    if(perto&&!a.air){a.c.face=a.x<240?1:-1;a.target={x:240,y:235};a.aim=Math.atan2(30,240-a.x);k.toss=!a.prevToss}else alvo=borda}
  else if(dsCaido(o)&&!o.out&&bracos(a)){
    if(Math.abs(o.x-a.x)<20&&Math.abs(o.y-a.y)<30)k.toss=!a.prevToss;else{alvo=o.x;if(o.y<a.y-30&&!a.air&&Math.random()<.1)k.jump=!a.prevJump}}
  else if(a.carga){
    if(a.carga.who==a.i){alvo=longe?null:a.x<240?40:440}
    else{const borda=a.x<240?DS_POCO.x0-14:DS_POCO.x1+14;alvo=borda;
      if(Math.abs(a.x-borda)<12&&!a.air){a.c.face=a.x<240?1:-1;a.target={x:240,y:232};a.aim=Math.atan2(30,240-a.x);k.toss=!a.prevToss;alvo=null}}}
  else if(meu&&longe&&Math.abs(meu.pts[1].y-a.y)<30){if(!dsPerto(a,meu,16))alvo=meu.pts[1].x}
  else if(dele&&longe&&bracos(a)){if(dsPerto(a,dele,16))k.toss=!a.prevToss;else alvo=dele.pts[1].x}
  else{k=duThink(a);
    if(o.y<a.y-40&&!a.air&&Math.random()<.08)k.jump=!a.prevJump}
  if(alvo!==null){k.left=alvo<a.x-6;k.right=alvo>a.x+6}
  /* não anda para dentro do triturador: pula por cima */
  const dir=(k.right?1:0)-(k.left?1:0);
  if(dir&&!a.air&&!arUnder(a.x+dir*18,a.y-2)){
    if(pernas(a))k.jump=!a.prevJump;else k.left=k.right=false}
  /* adversário mais alto e perto: sobe */
  if(!a.carga&&!a.air&&o.y<a.y-30&&Math.abs(o.x-a.x)<90&&Math.random()<.06)k.jump=!a.prevJump;
  if(a.air&&a.x>DS_POCO.x0-10&&a.x<DS_POCO.x1+10&&a.y>175){const d=a.x<240?-1:1,vai=a.kx?d:Math.sign(o.x-a.x)||d;k.left=vai<0;k.right=vai>0;if(a.vy>0)k.jump=!a.prevJump}
  return k;
}

/* ----- desenho ----- */
function dsDrawCarga(a){
  const G=a.carga;if(!G)return;
  const mao=a.c.parts[a.lost.armF?'farmB':'farmF'],h=mao.b,e=mao.a,f=a.c.face;
  const ang=Math.atan2(h.y-e.y,h.x-e.x)-f*(a.swing>0?0:.9),[A,B,C]=G.pts,cs=Math.cos(ang),sn=Math.sin(ang);
  A.x=h.x-cs*3;A.y=h.y-sn*3;B.x=A.x+cs*G.l1;B.y=A.y+sn*G.l1;C.x=B.x+cs*G.l2;C.y=B.y+sn*G.l2;
  for(const p of G.pts){p.ox=p.x;p.oy=p.y}
  for(const q of G.parts){q.c.face=f;drawPart(q)}
}
function dsBack(){
  g.fillStyle='#2b2421';g.fillRect(-20,-20,W+40,H+40);
  g.fillStyle='#362d29';for(let y=-10;y<H;y+=22)for(let x=-20+((y/22|0)&1)*16;x<W+20;x+=32)g.fillRect(x,y,30,20);
  g.fillStyle='rgba(120,20,20,.22)';for(const [x,y,r] of [[60,90,20],[300,40,14],[420,150,26],[150,170,12]]){g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillRect(x-2,y,4,r+22)}
  g.strokeStyle='#1a1614';g.lineWidth=2;
  for(const [x,l] of [[96,64],[176,44],[304,44],[384,64]]){const s=Math.sin(frame*.03+x)*3;g.beginPath();g.moveTo(x,-12);g.lineTo(x+s,l);g.arc(x+s-5,l,5,0,Math.PI*.9);g.stroke()}
  for(const x of [120,360]){const l=g.createRadialGradient(x,20,2,x,20,150);l.addColorStop(0,'rgba(255,200,120,.28)');l.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=l;g.fillRect(x-150,-20,300,300);g.fillStyle='#ffd99a';g.fillRect(x-5,18,10,5)}
}
const dsImg=(k,x,y,w,h)=>{const p=ABATEART[k];if(p.img.complete)g.drawImage(p.img,x,y,w??p.w,h??p.h)};
function dsRolo(cx,cy,giro){const p=ABATEART.engrenagem;g.save();g.translate(cx,cy);g.rotate(giro);dsImg('engrenagem',-p.w/2,-p.h/2);g.restore()}
function dsStage(){
  const esteira=V&&V.esteira||1,t=frame*.12,Y=DS_POCO.y,meio=(DS_POCO.x0+DS_POCO.x1)/2,poco=ABATEART.poco,px=meio-poco.w/2,py=Y-12;
  g.fillStyle='#0f0b0b';g.fillRect(DS_POCO.x0-2,Y+2,DS_POCO.x1-DS_POCO.x0+4,100);
  for(const p of PLATS)if(!p.fina){
    const l=p.x1-p.x0,a=ABATEART.piso;
    g.fillStyle='#24262b';g.fillRect(p.x0,Y+40,l,80);
    g.save();g.beginPath();g.rect(p.x0,Y-2,l,100);g.clip();for(let x=p.x0;x<p.x1;x+=a.w)dsImg('piso',x,Y-2);g.restore();
    /* a esteira corre por cima, mostrando para que lado leva */
    g.fillStyle='#1c1e22';g.fillRect(p.x0,Y,l,6);g.fillStyle='#8a9098';const desl=((frame*.3*esteira*p.esteira)%14+14)%14;
    for(let x=p.x0+desl-14;x<p.x1;x+=14)if(x+6>p.x0)g.fillRect(Math.max(p.x0,x),Y+1.5,Math.min(6,p.x1-x),3);
  }
  /* poço: moldura ao fundo, engrenagens e a frente da moldura por cima delas */
  dsImg('poco',px,py);dsRolo(meio-18,Y+11,t);dsRolo(meio+18,Y+11,-t);
  if(poco.img.complete){const de=.6,h=poco.img.height;g.drawImage(poco.img,0,h*de,poco.img.width,h*(1-de),px,py+poco.h*de,poco.w,poco.h*(1-de))}
  for(const p of PLATS)if(p.fina){
    const l=p.x1-p.x0,a=ABATEART.ponte,w=l+6,h=a.h*w/a.w*.7,x=p.x0-3,y=p.y-h*.23,im=a.img;
    g.strokeStyle='#17191c';g.lineWidth=1.5;g.setLineDash([3,1.5]);for(const f of [.125,.88]){g.beginPath();g.moveTo(x+w*f,-100);g.lineTo(x+w*f,y+h*.14);g.stroke()}g.setLineDash([]);
    if(im.complete)g.drawImage(im,0,0,im.width,im.height*.46,x,y,w,h*.46); /* sem a treliça, para não poluir */
  }
  const al=ABATEART.alavanca,ap=ABATEART.apoio,pivo=Y-ap.h*.65;
  for(const x of DS_ALAV){
    g.save();g.translate(x,pivo);g.rotate(.6*esteira);dsImg('alavanca',-al.w/2,-al.h*.9);g.restore();
    dsImg('apoio',x-ap.w/2,Y-ap.h);
  }
  /* paredes: fecham as pontas da arena */
  for(const [borda,lado] of [[DS_X0,-1],[DS_X1,1]]){const x=lado<0?borda-100:borda;
    g.fillStyle='#17181b';g.fillRect(x,-100,100,400);
    g.fillStyle='#3a3d43';g.fillRect(lado<0?borda-9:borda,-100,9,Y+100);
    g.fillStyle='#c9a227';g.fillRect(lado<0?borda-2:borda,-100,2,Y+100);
    g.fillStyle='#8a9098';for(let y=-80;y<Y;y+=26)g.fillRect(lado<0?borda-7:borda+4,y,3,3);
  }
}
/* HUD: o boneco no lugar do "4/4"; a peça some quando o membro é arrancado */
function dsSilhueta(a,cx,topo,espelho){
  g.save();g.translate(cx,topo);if(espelho)g.scale(-1,1);g.imageSmoothingEnabled=true;
  for(const k of ['armB','legB','tronco','legF','armF']){if(k!='tronco'&&a.lost[k])continue;const p=SILART[k];if(p.img.complete)g.drawImage(p.img,p.x,p.y,p.w,p.h)}
  g.restore();
}
/* dicas na tela e a barra de recolocar */
function dsHud(){
  g.textAlign='center';g.font='bold 7px monospace';g.fillStyle='rgba(0,0,0,.55)';g.fillRect(70,52,340,11);
  g.fillStyle='#e8ddc4';g.fillText('Passe por cima: o seu volta, o dele vai pra mão  •  E: jogar e agarrar',240,60);
  /* marca cada membro solto, na cor do dono, com a tecla que vale para quem está perto */
  for(const G of V.gibs){const m=G.pts[1],[x,y]=arScreen(m.x,m.y-13),b=Math.sin(frame*.12)*1.5;
    g.fillStyle=TAGS[G.who];g.beginPath();g.moveTo(x-4,y-5+b);g.lineTo(x+4,y-5+b);g.lineTo(x,y+b);g.fill();
    const dono=V.f[G.who],outro=V.f[1-G.who],t=!outro.out&&!outro.carga&&dsPerto(outro,G)?'E':'';
    if(t){g.fillStyle='#14161b';g.fillText(t,x+1,y-7+b);g.fillStyle=TAGS[1-G.who];g.fillText(t,x,y-8+b)}}
  for(const a of V.f)if(a.preso){const [x,y]=arScreen(a.x,a.y-40);g.fillStyle=frame%30<15?'#ffd479':'#fff';g.fillText('APERTE ATAQUE!',x,y)}
  for(const a of V.f)if(a.cola){const [x,y]=arScreen(a.x,a.y-88);g.fillStyle='#14161b';g.fillRect(x-17,y,34,6);g.fillStyle='#9be28a';g.fillRect(x-16,y+1,32*a.cola/DS_COLAR,4)}
  g.textAlign='left';
}

/* ----- online: a posição dos membros vem de quem criou a sala ----- */
const DS_NOMES=Object.keys(MEMBRO);
const dsLinha=G=>[G.who,DS_NOMES.indexOf(G.m),...G.pts.flatMap(p=>[Math.round(p.x),Math.round(p.y)])];
const dsFoto=()=>({e:V.esteira,r:V.f.map(a=>[a.preso?1:0,a.leva?1:0]),c:V.f.map(a=>a.carga?dsLinha(a.carga).slice(0,2):0),p:V.f.map(a=>a.cola|0),g:V.gibs.slice(0,8).map(dsLinha)});
function dsAplica(s){
  if(!s)return;
  V.esteira=s.e<0?-1:1;
  const faz=([who,m,...n])=>V.f[who]&&DS_NOMES[m]?dsGib(V.f[who],DS_NOMES[m],[[n[0]||0,n[1]||0],[n[2]||0,n[3]||0],[n[4]||0,n[5]||0]]):null;
  V.gibs=(s.g||[]).map(faz).filter(Boolean);
  V.f.forEach((a,i)=>{const c=s.c&&s.c[i],r=s.r&&s.r[i]||[];a.cola=s.p&&s.p[i]|0;a.preso=!!r[0];a.leva=!!r[1];
    if(!c)a.carga=null;else if(!a.carga||a.carga.who!=c[0]||a.carga.m!=DS_NOMES[c[1]]){a.carga=faz(c)}});
}
