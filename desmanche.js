"use strict";
/* ---------- DESMANCHE: modo do abatedouro ----------
   Sem porcentagem nem queda para fora. O golpe arranca membros; o membro vira objeto
   (pegar, bater, jogar, recolocar) e o triturador no meio do chão destrói para sempre.
   O modo vale nos mapas 'abate' (poço no chão), 'ponte' (triturador pendurado numa ponte rolante)
   e 'elevador' (o piso do meio sobe e abre o poço); o resto do jogo não muda. */
const dsOn=()=>duMap=='abate'||duMap=='ponte'||duMap=='elevador';
const dsPonte=()=>duMap=='ponte';
const dsElev=()=>duMap=='elevador';
const dsPerdidos=a=>Object.keys(MEMBRO).filter(m=>a.lost[m]).length;
const DS_POCO={x0:195,x1:285,y:205},DS_MEU=60,DS_DELE=25, /* idade mínima do membro para voltar sozinho / ser pego sozinho: senão volta antes de cair */
  DS_PARADO=240; /* quadros até a esteira começar a levar um membro novo */
const dsPlat=(x0,x1,y,fina,esteira=0)=>({k:'ds',cx:(x0+x1)/2,x0,x1,y,fina,sobra:0,esteira});
/* medidas dos desenhos das arenas, esticadas para ocupar os 640 de largura que a câmera a 75% mostra */
let DS_X0=-70,DS_X1=550; /* paredes */
const DS_ALAV=[];
const DS_PLATS=[dsPlat(-70,195,205,false,1),dsPlat(285,550,205,false,-1),dsPlat(192,288,109,true),dsPlat(17,148,155,true),dsPlat(332,463,155,true)];
/* ponte rolante, simétrica: recuo alto nas pontas, rampas e o piso central onde a máquina desce.
   É um chão só, de altura variável (terreno), para ninguém atravessar a emenda num dash */
const DS_PERFIL=[[-70,162],[31,162],[133,205],[347,205],[449,162],[550,162]];
function dsChao(x){
  for(let i=1;i<DS_PERFIL.length;i++){const [x1,y1]=DS_PERFIL[i],[x0,y0]=DS_PERFIL[i-1];if(x<=x1)return y0+(y1-y0)*clamp((x-x0)/(x1-x0),0,1)}
  return DS_PERFIL[DS_PERFIL.length-1][1];
}
const DS_PONTE=[{...dsPlat(-70,550,205,false),terreno:dsChao}];
/* elevador de sucata: o piso do meio sobe 66 e abre o fosso; os dois lados são fixos */
const EL_X0=157,EL_X1=323,EL_ALTO=139;
const DS_ELEV=[dsPlat(-70,EL_X0,205,false),dsPlat(EL_X1,550,205,false),{...dsPlat(EL_X0,EL_X1,205,false),el:true}];
const EL_DUR={fechada:420,aviso:90,sobe:60,alto:420,descendo:60},EL_FASES=Object.keys(EL_DUR);
const dsElNovo=()=>({f:'fechada',t:360,y:205});
/* o poço só abre com a plataforma bem acima do piso: antes disso, o que está em cima dela ainda
   estaria na altura da boca e seria engolido */
const EL_ABRE=185;
/* põe o elevador na altura y */
function dsElPoe(y){
  const p=DS_ELEV[2],aberto=y<EL_ABRE;p.y=y;p.fina=y<203;
  DS_POCO.x0=aberto?EL_X0:-999;DS_POCO.x1=aberto?EL_X1:-999;
}
function dsElStep(){
  const E=V.el,antes=E.y;if(V.intro)return;
  if(--E.t<=0){E.f=EL_FASES[(EL_FASES.indexOf(E.f)+1)%EL_FASES.length];E.t=EL_DUR[E.f];
    if(E.f=='aviso')duSom('defesa');if(E.f=='fechada'||E.f=='alto'){duSom('aterrissa');shake=Math.max(shake,5)}}
  const u=1-E.t/EL_DUR[E.f];
  E.y=E.f=='sobe'?205+(EL_ALTO-205)*u:E.f=='alto'?EL_ALTO:E.f=='descendo'?EL_ALTO+(205-EL_ALTO)*u:205;
  const dy=E.y-antes,em=(x,y)=>x>=EL_X0&&x<=EL_X1&&Math.abs(y-antes)<8;
  if(dy){ /* leva junto o que está em cima */
    for(const a of V.f)if(!a.air&&em(a.x,a.y))a.y+=dy;
    for(const G of V.gibs)if(G.pts.some(p=>em(p.x,p.y)))for(const p of G.pts){p.y+=dy;p.oy+=dy}
    for(const it of V.items)if(it.landed&&em(it.x,it.y+6))it.y+=dy;
    for(const n of V.knives)if(n.stuck&&em(n.x,n.y+7))n.y+=dy}
  if(antes<EL_ABRE&&E.y>=EL_ABRE){ /* fechando: quem ficou lá embaixo é esmagado nas engrenagens */
    for(const a of V.f)if(!a.out&&!a.preso&&a.y>207&&a.x>EL_X0&&a.x<EL_X1)dsTritura(a);
    for(let i=V.gibs.length-1;i>=0;i--)if(V.gibs[i].pts.some(p=>p.y>208&&p.x>EL_X0&&p.x<EL_X1))V.gibs.splice(i,1)}
  dsElPoe(E.y);
}
const DS_ARENA=PLATS.slice();
ARMS.membro={name:'Membro',cd:20};
/* troca o chão conforme o mapa escolhido */
function dsPlats(){
  const ponte=dsPonte();
  PLATS.splice(0,PLATS.length,...(ponte?DS_PONTE:dsElev()?DS_ELEV:dsOn()?DS_PLATS:DS_ARENA));
  DS_POCO.x0=ponte?-999:195;DS_POCO.x1=ponte?-999:285; /* na ponte não há poço */
  if(dsElev())dsElPoe(205);
  DS_ALAV.splice(0,DS_ALAV.length,...(ponte||dsElev()?[]:[160,320]));
}
const dsItemX=()=>dsPonte()?rnd(-50,530):dsElev()?(Math.random()<.5?rnd(-50,140):rnd(340,530)):Math.random()<.5?rnd(-50,180):rnd(300,530);

/* ----- o triturador da ponte rolante: anda no trilho, avisa, desce, mói e sobe ----- */
const DS_ZONAS=[163,240,317],DS_FASES=['pausa','anda','aviso','desce','baixo','sobe'];
const DS_DUR={pausa:100,aviso:75,desce:14,baixo:110,sobe:35},PR_ALTO=64,PR_MEIA=30,PR_ALT=34;
const dsPrNovo=()=>({x:240,alvo:240,f:'pausa',t:200});
const dsPrFundo=p=>p.f=='baixo'?205:p.f=='desce'?PR_ALTO+(205-PR_ALTO)*(1-p.t/DS_DUR.desce):p.f=='sobe'?PR_ALTO+(205-PR_ALTO)*p.t/DS_DUR.sobe:PR_ALTO;
/* o ponto está dentro da máquina, com ela baixa o bastante para morder? */
const dsNaMaquina=(x,y,folga=0)=>{const p=V.pr,f=dsPrFundo(p);return f>165&&Math.abs(x-p.x)<PR_MEIA+folga&&y>f-PR_ALT&&y<f+40};
function dsPrStep(){
  const p=V.pr;if(V.intro)return;
  if(p.f=='anda'){p.x+=clamp(p.alvo-p.x,-2.6,2.6);if(p.x==p.alvo){p.f='aviso';p.t=DS_DUR.aviso;duSom('defesa')}return}
  if(--p.t>0)return;
  if(p.f=='pausa'){p.alvo=pick(DS_ZONAS.filter(z=>z!=p.alvo));p.f='anda';return}
  p.f=p.f=='aviso'?'desce':p.f=='desce'?'baixo':p.f=='baixo'?'sobe':'pausa';p.t=DS_DUR[p.f];
  if(p.f=='baixo'){shake=Math.max(shake,9);duSom('granada')}
}
/* boca que dá para mirar agora: o poço, ou a máquina enquanto está embaixo */
const dsBoca=()=>dsElev()?(DS_POCO.x0>0?{x:240,y:DS_POCO.y+45,min:175}:null):!dsPonte()?{x:240,y:DS_POCO.y+45,min:175}:V.pr.f=='desce'||V.pr.f=='baixo'?{x:V.pr.x,y:196,min:150}:null;

/* ----- desmontado: não foge e pode ser agarrado ----- */
const DS_SOLTA=6; /* apertos para se soltar */
const dsCaido=a=>dsOn()&&(!pernas(a)||dsPerdidos(a)>=3);
function dsMorre(a,texto){
  const w=V.f[1-a.i];
  if(a.preso){a.preso=false;w.leva=false}
  a.out=1e9;a.kx=a.vx=a.vy=0;shake=14;duSom('osso');duSom('dano');
  V.msgs.push({t:120,x:240,y:110,c:TAGS[a.i],s:texto});
  if(!V.over){V.over=170;V.score[w.i]++;if(V.score[w.i]>=WIN){V.champion=w.i;duSom('vitoria')}}
}
function dsLarga(a){const o=V.f[1-a.i];if(!a.leva)return;a.leva=false;o.preso=false;o.flip=0;o.air=true;o.vy=0;o.jumps=1}
function dsAgarra(a){
  const o=V.f[1-a.i];
  if(!bracos(a)||o.out||o.preso||!dsCaido(o)||Math.abs(o.x-a.x)>24||Math.abs(o.y-a.y)>34)return false;
  if(a.carga){a.carga.nasceu=V.t;dsSoltaCarga(a)} /* larga o membro para agarrar com as mãos */
  a.leva=true;a.cd=10;o.preso=true;o.escapa=0;o.aperto=true;o.dash=o.swing=0;o.block=false;duSom('pegar');
  V.msgs.push({t:60,x:a.x,y:a.y-100,c:TAGS[a.i],s:'AGARROU!'});return true;
}
/* joga o corpo onde o mouse aponta; no teclado, para a frente */
/* arremesso no poço: mirando a boca (ou, no teclado, de frente para ela e perto), o voo é um arco
   certo até as engrenagens, que passa pela ponte; senão a jogada é livre, como antes */
const dsNaBoca=(a,T)=>{const B=dsBoca();return!!B&&(T?Math.abs(T.x-B.x)<45&&T.y>B.min&&Math.abs(a.x-B.x)<170:(B.x-a.x)*a.c.face>0&&Math.abs(a.x-B.x)<130)};
const dsVoo=(x,y)=>{const B=dsBoca();return{t:0,x,y,bx:B.x,by:B.y}};
const DS_VOO=28;
function dsArco(c){const u=Math.min(1,++c.t/DS_VOO);
  return[c.x+(c.bx-c.x)*u,c.y+(c.by-c.y)*u-60*Math.sin(Math.PI*u)+Math.max(0,c.t-DS_VOO)*4]}
function dsArremessa(a){
  const o=V.f[1-a.i],T=a.target;dsLarga(a);
  o.x=a.x+a.c.face*10;o.y=a.y-52;
  o.kx=T?clamp((T.x-o.x)/13.5,-9,9):a.c.face*5;o.vy=T?clamp((T.y-o.y)/24-4.5,-8,2):-3;o.hitstun=30;o.flip=.001;
  if(dsNaBoca(a,T))o.cesta=dsVoo(o.x,o.y);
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
    G.voa=a.i;G.nasceu=V.t;if(dsNaBoca(a,T))G.cesta=dsVoo(G.pts[1].x,G.pts[1].y);a.semPegar=90;a.throwT=15;a.cd=16;duSom('jogar');return true}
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
  if(a.down||a.out||V.over)return;
  const solto=(G,idade,dx=24)=>G.voa==null&&V.t-G.nasceu>idade&&dsPerto(a,G,dx);
  /* o seu volta na hora em que você encosta */
  const meu=a.carga&&a.carga.who==a.i?a.carga:V.gibs.find(G=>G.who==a.i&&solto(G,DS_MEU,30));
  if(meu){
    if(a.carga===meu){a.carga=null;a.weapon=dsArmaDaMao(a)}else V.gibs.splice(V.gibs.indexOf(meu),1);
    dsCola(a,meu.m);duSom('pegar');duSom('osso');V.msgs.push({t:70,x:a.x,y:a.y-80,c:TAGS[a.i],s:'REMENDADO!'});return}
  /* quem está com arma de fogo não troca sozinho */
  if(a.carga||a.leva||a.stun||a.hurt||a.semPegar||!bracos(a)||a.weapon!='blade'&&a.weapon!='fist')return;
  const G=V.gibs.find(G=>G.who!=a.i&&solto(G,DS_DELE));
  if(G){V.gibs.splice(V.gibs.indexOf(G),1);a.carga=G;a.weapon='membro';a.cd=8;duSom('pegar')}
}
function dsSangraPoco(x,n){bleed(x,DS_POCO.y+(dsPonte()?-12:28),n,rnd(-1,1),-6,3.2);shake=Math.max(shake,6)}
/* caiu no triturador: inteiro ou quase, ele arranca um membro e cospe de volta; já desmontado, leva o tronco */
function dsTritura(a){
  if(a.carga)dsSoltaCarga(a);
  dsLarga(a);
  dsSangraPoco(a.x,90);duSom('osso');duSom('membro');
  const perdidos=dsPerdidos(a);
  if(perdidos<2){
    const m=pick(Object.keys(MEMBRO).filter(m=>!a.lost[m])),antes=V.gibs.length;
    duLose(a,m,0);if(V.gibs.length>antes)V.gibs.pop(); /* esse não volta */
    let lado;
    if(dsPonte()){lado=a.x<V.pr.x?-1:1;a.x=V.pr.x+lado*(PR_MEIA+8);a.y=Math.min(a.y,dsChao(a.x)-4)} /* cospe para o lado livre */
    else{lado=a.x<240?-1:1;a.y=DS_POCO.y-4;
      if(dsElev())a.x=lado<0?EL_X0-6:EL_X1+6} /* o fosso é largo: cospe já na beirada */
    a.vy=-9;a.vx=0;a.kx=lado*4.5;a.air=true;a.jumps=1;a.invul=50;a.hitstun=14;a.pct=30*dsPerdidos(a);
    V.msgs.push({t:80,x:240,y:120,c:TAGS[a.i],s:'O TRITURADOR PEGOU '+(m[0]=='a'?'UM BRAÇO!':'UMA PERNA!')});
    return}
  duSom('granada');dsSangraPoco(a.x,160);dsMorre(a,'TRITURADO!');
}
function dsStep(){
  const passo=V.intro||dsPonte()||dsElev()?0:.3*V.esteira; /* parada até o "LUTEM!"; só o abate tem esteira */
  if(dsPonte())dsPrStep();
  if(dsElev())dsElStep();
  for(const a of V.f){
    if(a.out||a.down)continue;
    if(a.carga&&!bracos(a))dsSoltaCarga(a);
    if(a.leva&&(!bracos(a)||a.stun||a.hurt))dsLarga(a);
    if(a.preso)continue;
    if(a.cesta){const [x,y]=dsArco(a.cesta);a.x=x;a.y=y;a.vx=a.vy=a.kx=0;a.air=true;a.hitstun=4;duPose(a);if(dsPonte()&&a.cesta.t>=DS_VOO)a.cesta=null}
    const p=!a.air&&arUnder(a.x,a.y-2);/* empurra o lutador só até perto da borda: quem joga ele no poço é o adversário */
    if(p&&p.esteira){const para=p.esteira>0?DS_POCO.x0-16:DS_POCO.x1+16,x=a.x+passo*p.esteira;
      if((para-a.x)*(para-x)>0||(x-a.x)*(para-a.x)>0&&Math.abs(para-a.x)>Math.abs(passo)){a.x=x;duPose(a)}}
    if(a.y>DS_POCO.y+18&&a.x>DS_POCO.x0-4&&a.x<DS_POCO.x1+4){dsTritura(a);a.cesta=null;continue}
    if(dsPonte()&&!(a.invul>0)&&dsNaMaquina(a.x,a.y,-2)){dsTritura(a);a.cesta=null;continue}
    dsAuto(a);
  }
  const chao=(x,y)=>Math.abs(y-DS_POCO.y)<9?x<DS_POCO.x0?passo:x>DS_POCO.x1?-passo:0:0;
  for(let i=V.gibs.length-1;i>=0;i--){const G=V.gibs[i],meio=G.pts[1],v=V.t-G.nasceu<DS_PARADO?0:chao(meio.x,meio.y);
    for(const p of G.pts){p.x+=v;p.ox+=v;
      const h=dsPonte()?dsChao(p.x):DS_POCO.y; /* não afunda no piso (nem na rampa) */
      if((p.x<DS_POCO.x0||p.x>DS_POCO.x1)&&p.y>h-2&&(dsPonte()||p.y<h+30)){p.y=h-2;p.oy=p.y}
      if(p.x<DS_X0+4){p.x=DS_X0+4;p.ox=p.x}if(p.x>DS_X1-4){p.x=DS_X1-4;p.ox=p.x}}
    if(G.cesta){const [x,y]=dsArco(G.cesta);
      G.pts.forEach((p,i)=>{p.x=x+(i-1)*4;p.y=y+(i-1)*3;p.ox=p.x;p.oy=p.y})}
    else if(G.pts.some(p=>p.x>DS_POCO.x0-10&&p.x<DS_POCO.x1+10&&p.y>DS_POCO.y-12&&p.y<DS_POCO.y+40)){
      /* encostou na boca: as engrenagens puxam, em vez de o membro ficar pendurado na beirada */
      for(const p of G.pts){p.x+=clamp(240-p.x,-2.5,2.5);p.y+=1.6;p.ox=p.x;p.oy=p.y}}
    if(G.voa!=null){const o=V.f[1-G.voa];
      if(G.pts.some(p=>duHits(o,p.x,p.y,3))){duStrike(o,meio.x,meio.y,12,Math.sign(meio.x-meio.ox)*3,-1,'thrown');for(const p of G.pts)p.ox=p.x+(p.x-p.ox)*.2;G.voa=null}
      else if(!G.cesta&&Math.hypot(meio.x-meio.ox,meio.y-meio.oy)<1.5)G.voa=null}
    if(G.cesta&&dsPonte()&&G.cesta.t>=DS_VOO)G.cesta=null;
    if(G.pts.every(p=>p.y>DS_POCO.y+22)||dsPonte()&&G.pts.some(p=>dsNaMaquina(p.x,p.y))){V.gibs.splice(i,1);dsSangraPoco(meio.x,70);duSom('osso');V.msgs.push({t:70,x:meio.x,y:130,c:TAGS[G.who],s:(G.m[0]=='a'?'BRAÇO':'PERNA')+' TRITURADO!'})}
  }
  for(let i=V.items.length-1;i>=0;i--){const it=V.items[i];if(it.landed){it.x+=chao(it.x,it.y+6);if(it.x>DS_POCO.x0&&it.x<DS_POCO.x1&&it.y>DS_POCO.y-12||dsPonte()&&dsNaMaquina(it.x,it.y))V.items.splice(i,1)}}
  for(let i=V.knives.length-1;i>=0;i--){const n=V.knives[i];
    if(n.stuck)n.x+=chao(n.x,n.y+7);
    if(n.x<DS_X0+6||n.x>DS_X1-6){n.x=clamp(n.x,DS_X0+6,DS_X1-6);n.vx*=-.2;n.live=false}
    /* o facão que cai no poço volta para o dono; arma de fogo vira sucata */
    if(n.x>DS_POCO.x0&&n.x<DS_POCO.x1&&n.y>DS_POCO.y-9&&(n.stuck||n.y>DS_POCO.y+20)||dsPonte()&&dsNaMaquina(n.x,n.y)){const a=V.f[n.who];if(n.k=='blade'){a.hasBlade=true;if(a.weapon=='fist'&&bracos(a))a.weapon='blade'}V.knives.splice(i,1)}
  }
}

/* ----- computador ----- */
function dsThink(a){
  const o=V.f[1-a.i],vazio={left:false,right:false,jump:false,duck:false,hit:false,block:false};
  if(a.down||V.over||V.intro)return vazio;
  if(a.preso){vazio.hit=frame%16<2;return vazio}
  if(dsPonte()||dsElev()&&DS_POCO.x0<0)return dsThinkPonte(a); /* sem poço aberto, luta normal */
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

/* computador na ponte: foge da zona avisada, pega membros e joga na máquina quando ela está embaixo */
function dsThinkPonte(a){
  const o=V.f[1-a.i],p=V.pr,vazio={left:false,right:false,jump:false,duck:false,hit:false,block:false};
  let k=vazio,alvo=null;
  const perigo=p.f=='aviso'||p.f=='desce'||p.f=='baixo',baixo=p.f=='desce'||p.f=='baixo',d=a.x-p.x;
  /* margens diferentes para fugir e para voltar: com uma só, ele saía da área, tentava voltar e
     ficava virando de um lado para o outro. Aqui ele sai até SEGURO e lá espera a máquina subir */
  const lado=d<0?-1:1,SEGURO=PR_MEIA+44;
  const joga=a.leva||a.carga&&a.carga.who!=a.i;
  if(joga&&baixo&&Math.abs(d)>PR_MEIA+4&&Math.abs(d)<130&&!a.air){a.c.face=d<0?1:-1;a.target={x:p.x,y:196};a.aim=Math.atan2(20,-d);k.toss=!a.prevToss;return k}
  if(perigo&&Math.abs(d)<SEGURO)alvo=p.x+lado*(SEGURO+10);
  else if(joga)alvo=baixo||p.f=='aviso'?p.x+lado*90:o.x;
  else if(dsCaido(o)&&!o.out&&bracos(a)){if(Math.abs(o.x-a.x)<20&&Math.abs(o.y-a.y)<30)k.toss=!a.prevToss;else alvo=o.x}
  else{const G=V.gibs.find(G=>G.who==a.i&&Math.abs(G.pts[1].y-a.y)<30);
    if(G&&(Math.abs(o.x-a.x)>70||o.out)&&!a.carga)alvo=G.pts[1].x;
    else{k=duThink(a);if(a.carga&&!o.out&&Math.abs(o.x-a.x)<34)k.hit=!a.prev}}
  if(alvo!==null){k.left=alvo<a.x-6;k.right=alvo>a.x+6}
  /* com a máquina armada, não volta para perto nem atravessa: para e encara o adversário */
  const dir=(k.right?1:0)-(k.left?1:0);
  if(perigo&&Math.abs(d)>=SEGURO){
    const vai=alvo!==null?alvo:a.x+dir*14;
    if(dir&&(vai-p.x)*d<SEGURO*Math.abs(d)){k.left=k.right=false;k.dash=k.jump=false}
    if(!k.left&&!k.right){a.c.face=Math.sign(o.x-a.x)||a.c.face;if(Math.abs(o.x-a.x)>60){k.hit=false;a.aim=null}}
  }
  if(!a.air&&o.y<a.y-30&&Math.abs(o.x-a.x)<90&&Math.random()<.06)k.jump=!a.prevJump;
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
/* partículas do galpão: só enfeite, calculadas pelo relógio (nada a sincronizar no online) */
const dsAcaso=n=>{const v=Math.sin(n*91.7+13.1)*43758.5;return v-Math.floor(v)};
function dsPoeira(x,y){ /* grãos âmbar lentos, dentro do facho da luminária */
  for(let i=0;i<16;i++){
    const q=(dsAcaso(i+x)+frame*(.0007+dsAcaso(i*3)*.0008))%1,meia=5+q*26;
    const px=x+(dsAcaso(i*7+x)*2-1)*meia*.85+Math.sin(frame*.012+i*2)*3,a=Math.sin(q*Math.PI)*(.35+.3*Math.sin(frame*.05+i*5)**2);
    g.fillStyle=`rgba(255,193,94,${a.toFixed(2)})`;g.fillRect(px,y+4+q*72,.8,.8)}
}
function dsVapor(x,y,lado,periodo,fase){ /* sopro curto da válvula, em intervalos irregulares */
  const t=(frame+fase)%periodo,ciclo=Math.floor((frame+fase)/periodo),atraso=dsAcaso(ciclo+x)*periodo*.5,forca=.6+dsAcaso(ciclo*5+x)*.6;
  for(let i=0;i<10;i++){const v=t-atraso-i*3;if(v<0||v>44)continue;const q=v/44;
    g.fillStyle=`rgba(178,184,180,${((1-q)*.16*forca).toFixed(3)})`;
    g.beginPath();g.arc(x+lado*(q*17*forca+dsAcaso(i+ciclo)*3),y-q*q*13+(dsAcaso(i*3+ciclo)-.5)*4*q,1+q*5.5*forca,0,7);g.fill()}
}
const dsFreio={f:'',t:-999,dir:1};
function dsFaiscas(p){ /* faíscas nas rodas quando o carro freia */
  if(p.f=='anda'){dsFreio.dir=Math.sign(p.alvo-p.x)||dsFreio.dir}else if(dsFreio.f=='anda')dsFreio.t=frame;
  dsFreio.f=p.f;
  const v=frame-dsFreio.t;if(v<0||v>16)return;
  g.lineWidth=.9;
  for(let i=0;i<3;i++){const vx=dsFreio.dir*(.7+i*.45),vy=-.9+i*.35,x=p.x+dsFreio.dir*19+vx*v,y=3+vy*v+.11*v*v;
    g.strokeStyle=`rgba(255,${210-v*7},${110-v*5},${(1-v/17).toFixed(2)})`;g.beginPath();g.moveTo(x,y);g.lineTo(x-vx*2.2,y-(vy+.22*v)*2.2);g.stroke()}
}
/* fundo pintado (arte/abate_fundo.webp), preso à tela; a cor lisa vale enquanto a imagem carrega */
function dsBack(){
  if(dsElev()){fsFundo();return}
  g.fillStyle='#22231f';g.fillRect(-20,-20,W+40,H+40);
  const p=ABATEART.fundo;if(!p.img.complete)return;
  g.imageSmoothingEnabled=true;g.drawImage(p.img,0,-8,p.w,p.h);g.imageSmoothingEnabled=false;
  dsPoeira(83,95);dsPoeira(399,95);
  dsVapor(141,146,1,230,0);dsVapor(372,160,-1,310,97);
}
const dsImg=(k,x,y,w,h)=>{const p=ABATEART[k];if(p.img.complete)g.drawImage(p.img,x,y,w??p.w,h??p.h)};
function dsRolo(cx,cy,giro,tam=1){const p=ABATEART.engrenagem;g.save();g.translate(cx,cy);g.rotate(giro);g.scale(tam,tam);dsImg('engrenagem',-p.w/2,-p.h/2);g.restore()}
const DS_VIGA=36; /* altura da viga nos mapas com plataforma pendurada */
/* viga de aço onde as correntes se prendem: pontas inteiras e o meio repetido até fechar o vão */
function dsViga(x0,x1,y){
  const p=ABATEART.viga,im=p.img;if(!im.complete)return;
  const ponta=p.ponta/3,passo=p.passo/3;
  g.imageSmoothingEnabled=true;
  for(let x=x0+ponta;x<x1-ponta;x+=passo){const l=Math.min(passo,x1-ponta-x);g.drawImage(im,p.ini,0,l*3,im.height,x,y,l+.3,p.h)}
  g.drawImage(im,0,0,p.ponta,im.height,x0,y,ponta,p.h);
  g.drawImage(im,im.width-p.ponta,0,p.ponta,im.height,x1-ponta,y,ponta,p.h);
}
function dsCabo(x,y0,y1){g.strokeStyle='#17191c';g.lineWidth=1.5;g.setLineDash([3,1.5]);g.beginPath();g.moveTo(x,y0);g.lineTo(x,y1);g.stroke();g.setLineDash([])}
function dsParedes(){
  for(const [borda,lado] of [[DS_X0,-1],[DS_X1,1]]){const x=lado<0?borda-100:borda,Y=DS_POCO.y;
    g.fillStyle='#17181b';g.fillRect(x,-100,100,400);
    const p=lado<0?ABATEART.paredeE:ABATEART.paredeD; /* trilho pintado, com o pé no chão */
    dsPeca(p,borda+lado*p.w/2,Y-p.h);
  }
}
function dsPiso(x0,x1,passa){
  const Y=DS_POCO.y,a=ABATEART.piso,l=x1-x0;
  g.fillStyle='#24262b';g.fillRect(x0,Y+40,l,80);
  g.save();g.beginPath();g.rect(x0,Y-2,l,100);g.clip();for(let x=x0;x<x1;x+=a.w)dsImg('piso',x,Y-2);g.restore();
  g.fillStyle='#1c1e22';g.fillRect(x0,Y,l,6);g.fillStyle='#8a9098';const desl=((passa%14)+14)%14;
  for(let x=x0+desl-14;x<x1;x+=14)if(x+6>x0)g.fillRect(Math.max(x0,x),Y+1.5,Math.min(6,x1-x),3);
}
const dsPr=()=>V&&V.pr||dsPrNovo();
/* a máquina pendurada: trilho ao fundo; a caixa com as engrenagens passa na frente de todos quando desce */
/* peça pintada, pelo centro e pelo topo */
function dsPeca(p,x,y,h=p.h){
  if(!p.img.complete)return;
  g.imageSmoothingEnabled=true;g.drawImage(p.img,x-p.w/2,y,p.w,h);g.imageSmoothingEnabled=false;
}
/* haste entre dois olhais: as argolas ficam do mesmo tamanho e só o meio estica */
function dsHaste(x,y0,y1){
  const p=ABATEART.haste,im=p.img;if(!im.complete)return;
  const o=p.w/2,c=p.w*4; /* raio da argola em unidades do jogo e em pixels da imagem */
  g.imageSmoothingEnabled=true;
  if(y1-y0>p.w)g.drawImage(im,0,c,c,im.height-c*2,x-o,y0+o-.2,p.w,y1-y0-p.w+.4);
  g.drawImage(im,0,0,c,c,x-o,y0-o,p.w,p.w);g.drawImage(im,0,im.height-c,c,c,x-o,y1-o,p.w,p.w);
  g.imageSmoothingEnabled=false;
}
function dsMaquina(){
  const p=dsPr(),f=dsPrFundo(p),x=p.x,topo=f-PR_ALT,t=frame*(f>165?.3:.1),poco=ABATEART.poco;
  g.fillStyle='#17181b';g.fillRect(x-PR_MEIA+4,topo,PR_MEIA*2-8,PR_ALT-8);
  dsRolo(x-13,f-12,t,.55);dsRolo(x+13,f-12,-t,.55);
  if(poco.img.complete){const de=.6,h=poco.img.height;g.drawImage(poco.img,0,h*de,poco.img.width,h*(1-de),x-PR_MEIA,f-11,PR_MEIA*2,11)}
  dsPeca(ABATEART.trave,x,topo-9.4);
  dsHaste(x-12.6,15,topo-6.4);dsHaste(x+12.6,15,topo-6.4);
  g.fillStyle=p.f=='aviso'&&frame%16<8?'#ff5a46':'#5a1f1a';g.beginPath();g.arc(x,topo-7,2.6,0,7);g.fill();
}
/* o piso em rampa: a chapa do piso recortada no perfil, com uma borda de aço marcando onde se pisa */
function dsTerreno(){
  const a=ABATEART.piso,perfil=()=>DS_PERFIL.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y));
  g.save();g.beginPath();perfil();g.lineTo(DS_X1,300);g.lineTo(DS_X0,300);g.closePath();g.clip();
  g.fillStyle='#24262b';g.fillRect(DS_X0,150,DS_X1-DS_X0,160);
  for(let x=DS_X0;x<DS_X1;x+=a.w){dsImg('piso',x,162);dsImg('piso',x,162+a.h-2)}
  g.restore();
  g.lineJoin='round';
  for(const [cor,larg,desce] of [['#1c1e22',7,3],['#aeb6bc',2,0],['#c9a227',1.5,6]]){g.strokeStyle=cor;g.lineWidth=larg;g.save();g.translate(0,desce);g.beginPath();perfil();g.stroke();g.restore()}
}
/* ----- Fosso das Raízes: o mapa do elevador na floresta. Só muda o desenho ----- */
const fsOk=k=>FOSSOARTE[k].img.complete;
function fsImg(k,x,y,w,h){if(fsOk(k)){const i=FOSSOARTE[k].img;g.drawImage(i,x,y,w,h===undefined?w*i.height/i.width:h)}}
/* peça comprida: as duas pontas inteiras e o miolo repetido (em pé, se 'alto') */
function fsComprida(k,x,y,tam,larg,ponta,alto){
  if(!fsOk(k))return;
  const i=FOSSOARTE[k].img,comp=alto?i.height:i.width,esp=alto?i.width:i.height,e=larg/esp,p=ponta*e,meio=(comp-ponta*2)*e;
  const tira=(de,n,em,d)=>alto?g.drawImage(i,0,de,esp,n,x,y+em,larg,d):g.drawImage(i,de,0,n,esp,x+em,y,d,larg);
  for(let em=p;em<tam-p;em+=meio){const d=Math.min(meio,tam-p-em);tira(ponta,d/e,em,d+.3)}
  tira(0,ponta,0,p);tira(comp-ponta,ponta,tam-p,p);
}
function fsFundo(){
  g.fillStyle='#2b241a';g.fillRect(-20,-20,W+40,H+40);
  g.imageSmoothingEnabled=true;fsImg('fundo',-8,-5,496,279);g.imageSmoothingEnabled=false;
  dsPoeira(79,93);dsPoeira(399,93);
}
function fsRotor(x,y,ang,d){
  if(!fsOk('rotor'))return;
  g.save();g.translate(x,y);g.rotate(ang);g.drawImage(FOSSOARTE.rotor.img,-d/2,-d/2,d,d);g.restore();
}
function fsGalho(x,y,lado,fase){ /* balança devagar, preso pela ponta */
  if(!fsOk('galho'))return;
  g.save();g.translate(x,y);g.scale(lado,1);g.rotate(Math.sin(frame*.013+fase)*.018);fsImg('galho',-170,-8,172);g.restore();
}
function fsLuz(x,y){
  const l=g.createRadialGradient(x,y,2,x,y,34),a=.26+Math.sin(frame*.11+x)*.03;
  l.addColorStop(0,`rgba(255,184,82,${a.toFixed(3)})`);l.addColorStop(1,'rgba(255,184,82,0)');g.fillStyle=l;g.fillRect(x-34,y-34,68,68);
}
function dsElevStage(){
  const Y=DS_POCO.y,E=V&&V.el||dsElNovo(),aberto=E.y<EL_ABRE,t=frame*(aberto?.16:.025),l=EL_X1-EL_X0,pisca=frame%16<8;
  g.imageSmoothingEnabled=true;
  fsImg('arvoreE',-115,-95,326);fsImg('arvoreD',269,-95,326);
  fsGalho(-80,-92,-1,0);fsGalho(560,-92,1,2.4);
  /* fosso e rotores */
  g.fillStyle='#120c08';g.fillRect(EL_X0,Y,l,100);
  if(aberto){const f=g.createLinearGradient(0,Y,0,Y+65);f.addColorStop(0,'rgba(224,57,43,0)');f.addColorStop(1,'rgba(224,57,43,.42)');g.fillStyle=f;g.fillRect(EL_X0,Y,l,65)}
  for(let i=0;i<4;i++)fsRotor(EL_X0+22+i*40.7,Y+53,i%2?-t:t,45);
  fsImg('margemE',-85,Y-4,EL_X0+90,99);fsImg('margemD',EL_X1-5,Y-4,570-EL_X1,99);
  /* trave amarrada nas duas árvores, com uma lanterna de cada lado */
  fsComprida('trave',DS_X0-6,DS_VIGA,DS_X1-DS_X0+12,16,54);
  for(const x of [-22,488])if(fsOk('trave')){const i=FOSSOARTE.trave.img;g.drawImage(i,0,0,54,i.height,x,DS_VIGA-1,54*18/i.height,18)}
  fsLuz(25,31);fsLuz(452,31);
  fsImg('lanternaE',1.5,8,38);fsImg('lanternaD',437.5,8,38);
  /* por onde a ponte sobe e até onde vai */
  g.strokeStyle='rgba(214,196,160,.3)';g.lineWidth=1.3;g.setLineDash([5,4]);
  for(const x of [EL_X0,EL_X1]){g.beginPath();g.moveTo(x,DS_VIGA+16);g.lineTo(x,Y-6);g.stroke()}
  if(!aberto){g.strokeStyle='rgba(232,176,74,.45)';g.strokeRect(EL_X0+1,EL_ALTO,l-2,12)}
  g.setLineDash([]);
  /* a ponte e as cordas */
  fsImg('ponte',EL_X0-5,E.y-3,l+10,23);
  for(const x of [EL_X0+10,EL_X1-10])fsComprida('corda',x-4.5,DS_VIGA+2,E.y-DS_VIGA+3,9,52,true);
  if(E.f=='aviso'){g.fillStyle=pisca?'rgba(224,57,43,.45)':'rgba(224,57,43,.18)';g.fillRect(EL_X0,E.y,l,13)}
  if(E.f=='alto'&&E.t<90&&pisca){g.fillStyle='rgba(232,176,74,.6)';g.fillRect(EL_X0,E.y,l,13)} /* vai descer */
  g.imageSmoothingEnabled=false;
}
function dsPonteStage(){
  const Y=DS_POCO.y,p=dsPr();
  dsTerreno();
  /* zonas onde a máquina pode descer; a escolhida pisca no aviso */
  for(const z of DS_ZONAS){g.strokeStyle='rgba(232,176,74,.55)';g.lineWidth=1.5;g.setLineDash([6,4]);g.beginPath();g.moveTo(z-PR_MEIA,Y-2);g.lineTo(z+PR_MEIA,Y-2);g.stroke();g.setLineDash([])}
  if(p.f=='aviso'||p.f=='desce'){const forte=frame%14<7;
    g.fillStyle=forte?'rgba(224,57,43,.34)':'rgba(224,57,43,.16)';g.fillRect(p.alvo-PR_MEIA,Y-PR_ALT,PR_MEIA*2,PR_ALT);
    g.strokeStyle='#ff6a55';g.lineWidth=1;g.setLineDash([4,3]);g.strokeRect(p.alvo-PR_MEIA,Y-PR_ALT,PR_MEIA*2,PR_ALT);g.setLineDash([])}
  /* trilho e carro */
  const t0=DS_ZONAS[0]-18,t1=DS_ZONAS[2]+18;dsCabo(t0+4,-66,6);dsCabo(t1-4,-66,6);
  dsViga(t0,t1,1); /* o trilho é a própria viga */
  g.fillStyle='#c9a227';for(const z of DS_ZONAS)g.fillRect(z-.75,11,1.5,9);
  dsPeca(ABATEART.carro,p.x,-3.5);
  dsFaiscas(p);
  if(dsPrFundo(p)<=PR_ALTO+1)dsMaquina();
  dsParedes();
}
/* na frente dos lutadores (chamado fora da câmera, por isso repete a transformação dela) */
function dsFrente(){
  if(!dsPonte()||dsPrFundo(dsPr())<=PR_ALTO+1)return;
  g.save();g.translate(W/2,H/2);g.scale(arCam.z,arCam.z);g.translate(-arCam.x,-arCam.y);g.imageSmoothingEnabled=true;dsMaquina();g.restore();g.imageSmoothingEnabled=false;
}
function dsStage(){
  if(dsPonte()){dsPonteStage();return}
  if(dsElev()){dsElevStage();return}
  const esteira=V&&V.esteira||1,t=frame*.12,Y=DS_POCO.y,meio=(DS_POCO.x0+DS_POCO.x1)/2,poco=ABATEART.poco,px=meio-poco.w/2,py=Y-12;
  g.fillStyle='#0f0b0b';g.fillRect(DS_POCO.x0-2,Y+2,DS_POCO.x1-DS_POCO.x0+4,100);
  /* a esteira corre por cima do piso, mostrando para que lado leva */
  for(const p of PLATS)if(!p.fina)dsPiso(p.x0,p.x1,frame*.3*esteira*p.esteira);
  /* poço: moldura ao fundo, engrenagens e a frente da moldura por cima delas */
  dsImg('poco',px,py);dsRolo(meio-18,Y+11,t);dsRolo(meio+18,Y+11,-t);
  if(poco.img.complete){const de=.6,h=poco.img.height;g.drawImage(poco.img,0,h*de,poco.img.width,h*(1-de),px,py+poco.h*de,poco.w,poco.h*(1-de))}
  for(const p of PLATS)if(p.fina){
    const l=p.x1-p.x0,a=ABATEART.ponte,w=l+6,h=a.h*w/a.w*.7,x=p.x0-3,y=p.y-h*.23,im=a.img;
    g.strokeStyle='#17191c';g.lineWidth=1.5;g.setLineDash([3,1.5]);for(const f of [.125,.88]){g.beginPath();g.moveTo(x+w*f,DS_VIGA+8);g.lineTo(x+w*f,y+h*.14);g.stroke()}g.setLineDash([]);
    if(im.complete)g.drawImage(im,0,0,im.width,im.height*.46,x,y,w,h*.46); /* sem a treliça, para não poluir */
  }
  dsViga(DS_X0,DS_X1,DS_VIGA);
  const al=ABATEART.alavanca,ap=ABATEART.apoio,pivo=Y-ap.h*.65;
  for(const x of DS_ALAV){
    g.save();g.translate(x,pivo);g.rotate(.6*esteira);dsImg('alavanca',-al.w/2,-al.h*.9);g.restore();
    dsImg('apoio',x-ap.w/2,Y-ap.h);
  }
  dsParedes();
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
  g.textAlign='left';
}

/* ----- online: a posição dos membros vem de quem criou a sala ----- */
const DS_NOMES=Object.keys(MEMBRO);
const dsLinha=G=>[G.who,DS_NOMES.indexOf(G.m),...G.pts.flatMap(p=>[Math.round(p.x),Math.round(p.y)])];
const dsFoto=()=>({e:V.esteira,h:[EL_FASES.indexOf(V.el.f),V.el.t|0,Math.round(V.el.y*10)/10],m:[Math.round(V.pr.x),Math.round(V.pr.alvo),DS_FASES.indexOf(V.pr.f),V.pr.t|0],r:V.f.map(a=>[a.preso?1:0,a.leva?1:0]),c:V.f.map(a=>a.carga?dsLinha(a.carga).slice(0,2):0),g:V.gibs.slice(0,8).map(dsLinha)});
function dsAplica(s){
  if(!s)return;
  V.esteira=s.e<0?-1:1;
  if(s.h){V.el={f:EL_FASES[s.h[0]]||'fechada',t:+s.h[1]||0,y:+s.h[2]||205};if(dsElev())dsElPoe(V.el.y)}
  if(s.m)V.pr={x:+s.m[0]||0,alvo:+s.m[1]||0,f:DS_FASES[s.m[2]]||'pausa',t:+s.m[3]||0};
  const faz=([who,m,...n])=>V.f[who]&&DS_NOMES[m]?dsGib(V.f[who],DS_NOMES[m],[[n[0]||0,n[1]||0],[n[2]||0,n[3]||0],[n[4]||0,n[5]||0]]):null;
  V.gibs=(s.g||[]).map(faz).filter(Boolean);
  V.f.forEach((a,i)=>{const c=s.c&&s.c[i],r=s.r&&s.r[i]||[];a.preso=!!r[0];a.leva=!!r[1];
    if(!c)a.carga=null;else if(!a.carga||a.carga.who!=c[0]||a.carga.m!=DS_NOMES[c[1]]){a.carga=faz(c)}});
}
