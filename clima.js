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
/* uma mancha desenhada, com a largura pedida; ancora: 0 = pendurada pelo topo, .5 = centro */
function sjCarimbo(c,nome,x,y,larg,alfa,ancora=.5,vira=false){
  const p=CLIMART[nome];if(!p.complete||!p.naturalWidth)return;
  const alt=p.height*larg/p.width;c.save();c.globalAlpha=alfa;c.imageSmoothingEnabled=true;c.translate(x,y);if(vira)c.scale(-1,1);c.drawImage(p,-larg/2,-alt*ancora,larg,alt);c.restore();
}
const sjQual=nome=>nome+(Math.random()*4|0);
/* esguicho grande na parede do fundo, atrás de quem perdeu o membro, com um escorrido embaixo */
function sjEsguicho(x,y,forca=1){
  const c=SJ.fundo;
  sjCarimbo(c,sjQual('esguicho'),x+rnd(-6,6),y+rnd(-4,4),rnd(40,52)*forca,.62,.5,Math.random()<.5);
  sjCarimbo(c,sjQual('escorrido'),x+rnd(-8,8),y+rnd(-2,6),rnd(18,24)*forca,.55,0);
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
  if(Math.random()>.1||dsPrensa()&&!p.fina&&Math.abs(d.x-240)<PN_MEIA+10)return;
  const t=d.s*rnd(.6,1.5)+(Math.random()<.08?2.5:0);
  sjBorrao(SJ.chao,clamp(d.x,p.x0+t,p.x1-t),arY(p,d.x)+rnd(0,3.5),t,rnd(.5,1.2),0,.75);
}

/* ----- triturador vivo: sente quem chega perto, acelera e acende ----- */
const TRI={nivel:0,giro:0};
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
/* luz vermelha e faíscas em cima de tudo, na posição do triturador */
function triLuz(){
  const n=TRI.nivel,o=triOnde;if(n<.03||!o)return;
  g.save();g.translate(W/2,H/2);g.scale(arCam.z,arCam.z);g.translate(-arCam.x,-arCam.y);g.globalCompositeOperation='lighter';
  const forte=n*(.7+.3*Math.sin(frame*.45)),r=72;
  const l=g.createRadialGradient(o.x,o.y,3,o.x,o.y,r);l.addColorStop(0,`rgba(255,45,25,${.55*forte})`);l.addColorStop(1,'rgba(255,30,10,0)');
  g.fillStyle=l;g.fillRect(o.x-r,o.y-r,r*2,r*2);
  const fa=CLIMART.faiscas;
  if(fa.complete&&fa.naturalWidth){g.imageSmoothingEnabled=true;g.globalAlpha=Math.min(1,n*1.2);
    for(const [dx,atraso,alt] of[[-13,0,44],[14,9,36]]){const q=((frame+atraso)/5|0)%4,w=alt*220/270;
      g.drawImage(fa,q*220,0,220,270,o.x+dx-w/2,o.y+4-alt,w,alt)}}
  g.restore();
}

/* ----- HORA EXTRA: alguém chegou na última vida ----- */
const heAtiva=()=>V&&V.champion===null&&!tutAtivo()&&Math.max(V.score[0],V.score[1])>=WIN-1;
/* só no dono da partida: a sirene é repetida para quem está online */
function climaPasso(){
  if(!heAtiva())return;
  /* a voz espera o "TRITURADO!" acabar (uma fala cortaria a outra) e a sirene vem depois dela */
  const t=V.heT=(V.heT??-1)+1;
  if(t==75)duSom('voz_hora_extra');
  if(t==155)duSom('sirene_hora');
}
let heDe=null,heDesde=0;
function climaLuzes(){
  if(!heAtiva())return;
  if(heDe!==V){heDe=V;heDesde=frame}
  const t=frame-heDesde;
  /* as luzes falham três vezes e depois o galpão fica um pouco mais escuro */
  const apaga=t<10||t>18&&t<26||t>40&&t<52;
  g.fillStyle=`rgba(6,4,8,${apaga?.62:.14})`;g.fillRect(-20,-20,W+40,H+40);
  const facho=CLIMART.facho,lampadas=[[168,0],[W-168,Math.PI]];
  g.save();g.imageSmoothingEnabled=true;
  /* o facho nasce no vidro da lâmpada e varre o galpão; na imagem a origem está em (128,19) */
  if(facho.complete&&facho.naturalWidth){g.globalCompositeOperation='lighter';
    for(const [x,fase] of lampadas){const e=.86;g.save();g.translate(x,24);g.rotate(-Math.sin(frame*.055+fase)*1.05);g.globalAlpha=.7;g.drawImage(facho,-128*e,-19*e,256*e,384*e);g.restore()}}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  for(const [x,fase] of lampadas){const forte=.5+.5*Math.cos(frame*.11+fase*2),w=26,h=w*128/90;
    for(const [p,a] of[[CLIMART.apagada,1],[CLIMART.acesa,forte]])if(p.complete&&p.naturalWidth){g.globalAlpha=a;g.drawImage(p,x-p.width*h/p.height/2,-2,p.width*h/p.height,h)}
    g.globalAlpha=1;g.globalCompositeOperation='lighter';
    const halo=g.createRadialGradient(x,24,0,x,24,30);halo.addColorStop(0,`rgba(255,60,30,${.5*forte})`);halo.addColorStop(1,'rgba(255,40,20,0)');
    g.fillStyle=halo;g.fillRect(x-30,-6,60,60);g.globalCompositeOperation='source-over'}
  g.restore();
}
/* a faixa entra, fica dois segundos e some */
function climaFaixa(){
  if(!heAtiva()||heDe!==V)return;
  const t=frame-heDesde;if(t>150)return;
  const entra=Math.min(1,t/10),sai=Math.min(1,(150-t)/18),y=86,h=72*entra,faixa=CLIMART.faixa,letra=CLIMART.letreiro;
  if(!faixa.naturalWidth||!letra.naturalWidth)return;
  g.save();g.globalAlpha=sai;g.imageSmoothingEnabled=true;
  /* pontas com os rebites no tamanho certo; só o meio estica até fechar a tela */
  const F=faixa.width,FH=faixa.height,p=60,e=72/FH,x0=1,larg=W-2;
  g.drawImage(faixa,0,0,p,FH,x0,y-h/2,p*e,h);g.drawImage(faixa,F-p,0,p,FH,x0+larg-p*e,y-h/2,p*e,h);
  g.drawImage(faixa,p,0,F-2*p,FH,x0+p*e-.5,y-h/2,larg-2*p*e+1,h);
  if(entra>=1){const s=1+Math.max(0,22-t)*.035,lh=56*s,lw=letra.width*lh/letra.height;
    /* o letreiro pisca mais claro nos primeiros instantes */
    g.drawImage(letra,240-lw/2,y-lh/2,lw,lh);
    if(t<60&&t%20<10){g.globalCompositeOperation='lighter';g.globalAlpha=sai*.28;g.drawImage(letra,240-lw/2,y-lh/2,lw,lh)}}
  g.restore();
}
