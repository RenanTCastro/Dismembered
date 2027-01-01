/* clima da luta: sangue que fica até o fim e a HORA EXTRA da última vida */

/* ----- sujeira: duas telas no tamanho do mundo, que só acumulam ----- */
const SJ={x:-90,y:-70,w:660,h:330,e:2,de:null,mapa:'',perdeu:[0,0],placar:[0,0]};
for(const k of['fundo','chao']){const c=document.createElement('canvas');c.width=SJ.w*SJ.e;c.height=SJ.h*SJ.e;SJ[k]=c.getContext('2d')}
/* luta nova ou mapa trocado: parede limpa */
function sjPronto(){
  if(SJ.de===V&&SJ.mapa==duMap)return;
  SJ.de=V;SJ.mapa=duMap;SJ.perdeu=[0,0];SJ.placar=[0,0];
  for(const c of[SJ.fundo,SJ.chao]){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,SJ.w*SJ.e,SJ.h*SJ.e);c.setTransform(SJ.e,0,0,SJ.e,-SJ.x*SJ.e,-SJ.y*SJ.e)}
}
const SJ_COR=['#5c0c0f','#6e0f11','#45070a','#641711'];
const sjCor=()=>SJ_COR[Math.random()*SJ_COR.length|0];
function sjBorrao(c,x,y,rx,ry,ang=0,alfa=.85,cor=sjCor()){
  c.globalAlpha=alfa;c.fillStyle=cor;c.beginPath();c.ellipse(x,y,rx,ry,ang,0,7);c.fill();c.globalAlpha=1;
}
/* fio de sangue escorrendo parede abaixo */
function sjEscorre(c,x,y,alfa){
  const l=rnd(4,16);c.globalAlpha=alfa;c.fillStyle=sjCor();c.fillRect(x,y,1,l);c.fillRect(x-.5,y+l-1,2,2);c.globalAlpha=1;
}
/* esguicho grande na parede do fundo, atrás de quem perdeu o membro */
function sjEsguicho(x,y,forca=1){
  const c=SJ.fundo,dir=Math.random()<.5?-1:1;
  for(let i=0;i<6;i++)sjBorrao(c,x+rnd(-9,9)*forca,y+rnd(-7,7)*forca,rnd(2,5)*forca,rnd(1.5,4)*forca,rnd(0,3),.4);
  for(let i=0;i<26*forca;i++){const an=(dir>0?0:Math.PI)+rnd(-1.4,1.4),d=rnd(8,44)*forca,t=rnd(.5,1.8);
    sjBorrao(c,x+Math.cos(an)*d,y+Math.sin(an)*d*.75,t*rnd(1,2.6),t*.7,an,.42)}
  for(let i=0;i<5;i++)sjEscorre(c,x+rnd(-10,10)*forca,y+rnd(-2,5),.5);
}
/* a cada quadro: membro arrancado ou morte nova suja a parede */
function sjVigia(){
  sjPronto();
  V.f.forEach((a,i)=>{const n=Object.values(a.lost||{}).filter(Boolean).length;
    if(n>SJ.perdeu[i])sjEsguicho(a.x,a.y-34);SJ.perdeu[i]=n;
    const p=V.score[i];if(p>SJ.placar[i]){const o=V.f[1-i];sjEsguicho(clamp(o.x,DS_X0+30,DS_X1-30),clamp(o.y-50,40,165),1.7)}SJ.placar[i]=p});
}
/* gota que bate no chão ou plataforma */
function sjPinga(d,p){
  if(Math.random()>.16||dsPrensa()&&!p.fina&&Math.abs(d.x-240)<PN_MEIA+10)return;
  const t=d.s*rnd(.6,1.5)+(Math.random()<.08?2.5:0);
  sjBorrao(SJ.chao,clamp(d.x,p.x0+t,p.x1-t),arY(p,d.x)+rnd(0,3.5),t,rnd(.5,1.2),0,.75);
}

/* ----- triturador vivo: sente quem chega perto, acelera, acende e toca o alarme ----- */
const TRI={nivel:0,giro:0,perto:false,descanso:0,bipes:0};
/* onde está o perigo de quem está por perto, ou null */
function triPerto(){
  if(!V||V.intro>0||V.champion!==null)return null;
  const vivos=V.f.filter(a=>!a.out);
  if(dsPrensa())return vivos.some(a=>Math.abs(a.x-240)<78&&a.y>140)?{x:240,y:DS_POCO.y}:null;
  if(dsPonte()){const p=dsPr(),f=dsPrFundo(p);return f>110&&vivos.some(a=>Math.abs(a.x-p.x)<62&&Math.abs(a.y-f)<80)?{x:p.x,y:f-14}:null}
  if(dsElev())return V.el&&V.el.y<EL_ABRE&&vivos.some(a=>a.x>EL_X0-34&&a.x<EL_X1+34&&a.y>150)?{x:240,y:DS_POCO.y+34}:null;
  if(dsCirc()&&V.cir){const [x,y]=ciPonto(V.cir.d);return vivos.some(a=>Math.hypot(a.x-x,a.y-30-y)<78)?{x,y}:null}
  return null;
}
let triOnde=null;
/* cada tela calcula o seu: acelera depressa e desacelera devagar */
function triVigia(){
  const p=triPerto();if(p)triOnde=p;
  TRI.nivel+=((p?1:0)-TRI.nivel)*(p?.16:.05);TRI.giro+=TRI.nivel*.3;
}
/* só no dono: dois bipes curtos quando alguém chega, sem repetir toda hora */
function triAlarme(){
  const p=!!triPerto();
  if(p&&!TRI.perto&&TRI.descanso<=0){TRI.bipes=20;TRI.descanso=dsCirc()?300:170}
  TRI.perto=p;if(TRI.descanso>0)TRI.descanso--;
  if(TRI.bipes>0&&(TRI.bipes--)%10==0)snd(520,.08,.11,'square');
}
/* luz vermelha e faíscas em cima de tudo, na posição do triturador */
function triLuz(){
  const n=TRI.nivel,o=triOnde;if(n<.03||!o)return;
  g.save();g.translate(W/2,H/2);g.scale(arCam.z,arCam.z);g.translate(-arCam.x,-arCam.y);g.globalCompositeOperation='lighter';
  const forte=n*(.7+.3*Math.sin(frame*.45)),r=72;
  const l=g.createRadialGradient(o.x,o.y,3,o.x,o.y,r);l.addColorStop(0,`rgba(255,45,25,${.55*forte})`);l.addColorStop(1,'rgba(255,30,10,0)');
  g.fillStyle=l;g.fillRect(o.x-r,o.y-r,r*2,r*2);
  for(let i=0;i<7;i++){const t=(frame*(1.7+i*.23)+i*13)%18,an=-Math.PI/2+Math.sin(i*2.4+(frame/18|0))*1.2;
    g.fillStyle=`rgba(255,${170+i*9},70,${n*(1-t/18)})`;g.fillRect(o.x+Math.cos(an)*(8+t*2),o.y+Math.sin(an)*(5+t*1.8),1.6,1.6)}
  g.restore();
}

/* ----- HORA EXTRA: alguém chegou na última vida ----- */
const heAtiva=()=>V&&V.champion===null&&!tutAtivo()&&Math.max(V.score[0],V.score[1])>=WIN-1;
/* só no dono da partida: a sirene é repetida para quem está online */
function climaPasso(){
  triAlarme();
  if(!heAtiva())return;
  /* a voz espera o "TRITURADO!" acabar (uma fala cortaria a outra) e a sirene vem depois dela */
  const t=V.heT=(V.heT??-1)+1;
  if(t==75)duSom('voz_hora_extra');
  if(t>=160&&t<280&&(t-160)%30==0)snd(760,.45,.16,'sawtooth');
}
let heDe=null,heDesde=0;
function climaLuzes(){
  if(!heAtiva())return;
  if(heDe!==V){heDe=V;heDesde=frame}
  const t=frame-heDesde;
  /* as luzes falham três vezes e depois o galpão fica um pouco mais escuro */
  const apaga=t<10||t>18&&t<26||t>40&&t<52;
  g.fillStyle=`rgba(6,4,8,${apaga?.62:.14})`;g.fillRect(-20,-20,W+40,H+40);
  g.save();g.globalCompositeOperation='lighter';
  for(const [x,fase] of[[168,0],[W-168,Math.PI]]){
    const ang=Math.PI/2+Math.sin(frame*.055+fase)*1.15,forte=.5+.5*Math.cos(frame*.11+fase*2);
    const luz=g.createRadialGradient(x,4,2,x,4,230);luz.addColorStop(0,'rgba(255,40,20,.34)');luz.addColorStop(1,'rgba(255,30,10,0)');
    g.fillStyle=luz;g.beginPath();g.moveTo(x,4);g.arc(x,4,230,ang-.2,ang+.2);g.closePath();g.fill();
    const halo=g.createRadialGradient(x,4,0,x,4,26);halo.addColorStop(0,`rgba(255,70,40,${.35+forte*.5})`);halo.addColorStop(1,'rgba(255,40,20,0)');
    g.fillStyle=halo;g.fillRect(x-26,-22,52,52);
  }
  g.restore();
  for(const x of[168,W-168]){g.fillStyle='#1b1c1f';g.fillRect(x-7,0,14,3);g.fillStyle='#e0392b';g.beginPath();g.arc(x,3,5,0,Math.PI);g.fill()}
}
/* a faixa entra, fica dois segundos e some */
function climaFaixa(){
  if(!heAtiva()||heDe!==V)return;
  const t=frame-heDesde;if(t>150)return;
  const entra=Math.min(1,t/10),sai=Math.min(1,(150-t)/18),y=86,h=38*entra;
  g.save();g.globalAlpha=sai;
  g.fillStyle='rgba(16,12,12,.88)';g.fillRect(-20,y-h/2,W+40,h);
  for(const yy of[y-h/2-5,y+h/2]){g.fillStyle='#d9a522';g.fillRect(-20,yy,W+40,5);g.fillStyle='#17181b';
    for(let x=-30+(t%16);x<W+20;x+=16){g.beginPath();g.moveTo(x,yy);g.lineTo(x+7,yy);g.lineTo(x+2,yy+5);g.lineTo(x-5,yy+5);g.fill()}}
  if(entra>=1){g.translate(240,y+1);const s=1+Math.max(0,22-t)*.035;g.scale(s,s);
    g.font='900 27px Georgia, serif';g.textAlign='center';g.textBaseline='middle';
    g.lineWidth=5;g.strokeStyle='#14090a';g.strokeText('HORA EXTRA!',0,0);g.fillStyle=t%20<10?'#ffd479':'#ff5a3c';g.fillText('HORA EXTRA!',0,0)}
  g.restore();
}
