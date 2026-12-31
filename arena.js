"use strict";
/* ---------- arena de plataformas (estilo Brawlhalla): o golpe arremessa e quem sai da tela perde uma vida ---------- */
let duStage=true;
/* y é onde os pés pisam; sobra = quanto do desenho fica acima disso */
const arPlat=(k,cx,y,fina)=>{const p=PLATART[k];return{k,cx,y,fina,x0:cx-p.w/2+4,x1:cx+p.w/2-4,sobra:p.h*.3}};
const PLATS=[arPlat('gd',240,205,false),arPlat('pq',18,138,true),arPlat('pq',462,138,true),arPlat('md',240,72,true)];
const BLAST={x0:-270,x1:750,y0:-290,y1:410};
const arCam={x:240,y:130,z:.8};

/* altura da plataforma naquele ponto; o terreno (chão em rampa) é sólido em qualquer altura */
const arY=(p,x)=>p.terreno?p.terreno(x):p.y;
const arUnder=(x,y,skip)=>{let best=null,h=1e9;for(const p of PLATS)if(p!==skip&&x>=p.x0&&x<=p.x1){const py=arY(p,x);if((p.terreno||py>=y-1)&&py<h){best=p;h=py}}return best};
const duFechada=()=>duMap=='abate'||duMap=='ponte'||duMap=='elevador'; /* mapas com paredes e câmera parada */
const duGround=(x,y,skip)=>{if(!duStage)return groundY(x);const p=arUnder(x,y,skip);return p?arY(p,x):1e9};
const duX=x=>!duStage?clamp(x,16,W-16):duFechada()?clamp(x,DS_X0+8,DS_X1-8):x;
const arOut=(x,y)=>!duFechada()&&(x<BLAST.x0||x>BLAST.x1||y>BLAST.y1||y<BLAST.y0);
const arWorld=(sx,sy)=>[(sx-W/2)/arCam.z+arCam.x,(sy-H/2)/arCam.z+arCam.y];
const arScreen=(x,y)=>[(x-arCam.x)*arCam.z+W/2,(y-arCam.y)*arCam.z+H/2];

/* quanto mais dano acumulado, mais longe o golpe joga */
function arLaunch(a,dmg,vx){
  const dir=Math.sign(vx)||-a.c.face,p=Math.min(17,(2.2+a.pct*.055)*clamp(dmg/15,.35,2.2));
  a.kx=dir*Math.max(p,a.kx*dir);
  if(p>3){if(!a.air){a.air=true;a.y-=2}a.vy=-Math.min(9,1.2+p*.42);a.jumps=1;a.dashes=0;a.dash=0;a.flip=0;a.hitstun=Math.round(Math.min(20,p*1.6))}
}
function arRingOut(a){
  const w=V.f[1-a.i],x=clamp(a.x,arCam.x-W/2/arCam.z+14,arCam.x+W/2/arCam.z-14),y=clamp(a.y-30,arCam.y-H/2/arCam.z+14,arCam.y+H/2/arCam.z-14);
  V.score[w.i]++;a.out=80;a.kx=a.vx=a.vy=0;shake=14;fx.push({boom:1,px:x,py:y,t:14});bleed(x,y,90,(240-x)*.02,(130-y)*.02,4);
  duSom('caindo');
  if(V.score[w.i]>=WIN){V.champion=w.i;duSom('vitoria');V.over=80}
}
/* volta por cima, sem poder ser atingido por um instante */
function arRespawn(i){
  V.knives=V.knives.filter(n=>n.who!=i||n.k!='blade');
  const a=duFighter(i);a.x=i?290:190;a.y=-10;a.air=true;a.jumps=1;a.invul=100;a.safe=100;V.f[i]=a;duPose(a);
}

/* computador: não anda para o buraco, sobe nas plataformas e sabe voltar */
function arThink(a){
  const o=V.f[1-a.i],keys={left:false,right:false,jump:false,duck:false,hit:false,block:false};
  const fora=a.air&&(a.x<PLATS[0].x0-6||a.x>PLATS[0].x1+6||a.y>PLATS[0].y+4)&&!arUnder(a.x,a.y);
  if(fora){
    keys[a.x<240?'right':'left']=true;
    if(a.vy>.8&&a.jumps<4)keys.jump=!a.prevJump;
    else if(a.vy>1.5&&a.dashes<DASHES&&a.stam>=COST.dash)keys.block=!a.prevBlock;
    return keys}
  if(o.out){if(!a.air&&Math.abs(a.x-240)>40)keys[a.x<240?'right':'left']=true;return keys}
  const k=duThink(a),p=!a.air&&arUnder(a.x,a.y-2);
  if(o.y<a.y-35&&(!a.air&&Math.random()<.07||a.air&&a.vy>1&&a.jumps<4&&Math.random()<.2))k.jump=!a.prevJump;
  if(o.y>a.y+35&&p&&p.fina&&Math.random()<.08)k.duck=true;
  else if(p&&p.fina)k.duck=false;
  const dir=(k.right?1:0)-(k.left?1:0);
  if(dir&&!a.air&&!arUnder(a.x+dir*16,a.y-2)){
    if(o.y<=a.y+20&&(o.x-a.x)*dir>0)k.jump=!a.prevJump;else k.left=k.right=false}
  if(dir&&a.air&&a.vy>0&&!arUnder(a.x+dir*24,a.y))k.left=k.right=false;
  return k;
}

function arCamera(){
  if(duFechada()){Object.assign(arCam,{x:240,y:90,z:.75});return}
  const [a,b]=V.f,vivos=V.f.filter(f=>!f.out);
  const xs=vivos.map(f=>clamp(f.x,-160,640)),ys=vivos.map(f=>clamp(f.y-35,-110,250));
  const mx=xs.length?(Math.min(...xs)+Math.max(...xs))/2:240,my=ys.length?(Math.min(...ys)+Math.max(...ys))/2:130;
  const dx=xs.length?Math.max(...xs)-Math.min(...xs):0,dy=ys.length?Math.max(...ys)-Math.min(...ys):0;
  const z=clamp(Math.min(W/(dx+240),H/(dy+170)),.52,.82);
  arCam.z+=(z-arCam.z)*.06;arCam.x+=(clamp(240+(mx-240)*.6,170,310)-arCam.x)*.07;arCam.y+=(clamp(120+(my-120)*.5,75,160)-arCam.y)*.07;
}

/* ----- desenho ----- */
const arImg=(k,x,y,w,h)=>{const p=PLATART[k];if(p.img.complete)g.drawImage(p.img,x,y,w??p.w,h??p.h)};
function arBack(){
  if(duFechada()){dsBack();return}
  if(duMap=='porto'){ptBack();return}
  const px=(arCam.x-240),py=(arCam.y-130);
  g.fillStyle='#87988a';g.fillRect(-20,-20,W+40,H+40);
  g.imageSmoothingEnabled=true;
  sprite('fundo',-12-px*.04,-8-py*.03);
  g.globalAlpha=.7;
  for(const [x,w] of [[-30,150],[105,105],[300,125],[390,165]]){const h=w*PLATART.pinhos.h/PLATART.pinhos.w;arImg('pinhos',x-px*.15,H-h+22-py*.12,w,h)}
  g.globalAlpha=1;
  const f=g.createLinearGradient(0,H-90,0,H);f.addColorStop(0,'rgba(135,152,138,0)');f.addColorStop(1,'rgba(150,166,152,.75)');g.fillStyle=f;g.fillRect(-20,H-90,W+40,110);
}
function arStageDraw(){
  const m=PLATS[0];
  if(duFechada())dsStage();
  else if(duMap=='porto')ptStage();
  else{arImg('pedra',m.x0+44,m.y-PLATART.pedra.h+4);
    for(const p of PLATS){const a=PLATART[p.k];arImg(p.k,p.cx-a.w/2,p.y-p.sobra)}}
  g.imageSmoothingEnabled=true;for(const m of V.pocas||[])fxImg('mancha',m.n,m.x,m.y,0,m.e);
  for(const s of V.stains||[]){g.fillStyle=s.c;g.fillRect(s.x,s.y,s.w,s.h)}
  if(duFechada())dsPelicula();
}
/* onde cai muito sangue forma uma poça, que cresce até um limite */
function duPoca(x,p){
  if(x<p.x0+6||x>p.x1-6)return;
  const l=V.pocas||(V.pocas=[]),m=l.find(m=>m.p==p&&Math.abs(m.x-x)<12);
  if(m){m.e=Math.min(1.15,m.e+.025);return}
  if(Math.random()<.18){l.push({p,x,y:arY(p,x)+1,n:Math.random()*6|0,e:.4});if(l.length>30)l.shift()}
}
/* sangue no ar: o que cai sobre uma plataforma fica manchado até o fim da partida */
function arDrops(){
  const st=V.stains||(V.stains=[]);
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.vy+=.16;d.x+=d.vx;d.y+=d.vy;
    const p=d.vy>0&&PLATS.find(p=>!p.el&&d.x>=p.x0&&d.x<=p.x1&&d.y>=arY(p,d.x)&&d.y-d.vy<arY(p,d.x)+1);
    if(p){duPoca(d.x,p);if(Math.random()<.12)st.push({x:Math.round(d.x-d.s),y:Math.round(arY(p,d.x)+rnd(-2,3)),w:d.s*2+(Math.random()<.2?3:0),h:Math.random()<.25?2:1,c:d.c});if(st.length>160)st.shift();drops.splice(i,1)}
    else if(Math.random()<.012||d.y>BLAST.y1)drops.splice(i,1);
  }
}
function arFront(){
  if(duFechada()){dsFrente();return}
  if(duMap=='porto'){ptRain();return}
  g.imageSmoothingEnabled=true;
  const d=(arCam.x-240)*.25,a=PLATART.galho;
  arImg('galho',-40-d,-22);
  g.save();g.translate(W+40-d,-22);g.scale(-1,1);arImg('galho',0,0);g.restore();
  g.imageSmoothingEnabled=false;
}
/* quem sai da tela aparece numa bolinha na borda */
function arOffscreen(){
  for(const a of V.f){if(a.out)continue;const [x,y]=arScreen(a.x,a.y-35);
    if(x>6&&x<W-6&&y>6&&y<H-6)continue;
    const cx=clamp(x,16,W-16),cy=clamp(y,52,H-16);
    g.fillStyle='rgba(20,22,27,.75)';g.beginPath();g.arc(cx,cy,11,0,7);g.fill();g.strokeStyle=TAGS[a.i];g.lineWidth=2;g.stroke();
    g.fillStyle=TAGS[a.i];g.font='bold 9px monospace';g.textAlign='center';g.fillText(look(a.i).name[0],cx,cy+3);g.textAlign='left'}
}

/* ---------- Porto da Tempestade: mesma disposição de plataformas, outro cenário ---------- */
let duMap='floresta';
for(const k in PORTOART){const p=PORTOART[k];p.img=new Image();p.img.src=p.src}
const ptImg=(k,x,y)=>{const p=PORTOART[k];if(p.img.complete)g.drawImage(p.img,x,y,p.w,p.h)};
function ptBack(){
  const p=PORTOART.p_fundo,px=(arCam.x-240),py=(arCam.y-130),x=W/2-p.w/2-clamp(px*.08,-55,55),y=H/2-p.h/2-clamp(py*.08,-32,32);
  g.fillStyle='#1d2e33';g.fillRect(-20,-20,W+40,H+40);
  g.imageSmoothingEnabled=true;ptImg('p_fundo',x,y);g.imageSmoothingEnabled=false;
}
/* as peças do porto, na ordem de PLATS; o número é quanto do desenho fica acima da linha dos pés */
const PT_PLAT=[['p_gd',7],['p_pq',7],['p_pq2',8],['p_md',9]];
function ptStage(){
  const [m,,,t]=PLATS;
  ptImg('p_estacas',m.x0+36,m.y-PORTOART.p_estacas.h+3);
  ptImg('p_bandeiras',t.cx-40,t.y+30);
  ptImg('p_lanterna',t.cx+48,t.y+28);
  PLATS.forEach((p,i)=>{const [k,pe]=PT_PLAT[i];ptImg(k,p.cx-PORTOART[k].w/2,p.y-pe)});
  const l=g.createRadialGradient(t.cx+57,t.y+48,1,t.cx+57,t.y+48,30);l.addColorStop(0,'rgba(255,205,120,.3)');l.addColorStop(1,'rgba(255,205,120,0)');g.fillStyle=l;g.fillRect(t.cx+27,t.y+18,60,60);
}
/* chuva e, de vez em quando, um relâmpago; só enfeite */
function ptRain(){
  g.strokeStyle='rgba(200,215,220,.32)';g.lineWidth=.7;g.beginPath();
  for(let i=0;i<90;i++){const s=5+i%4,y=(i*47+frame*s)%(H+30)-15,x=((i*89-frame*s*.35)%(W+40)+W+40)%(W+40)-20;g.moveTo(x,y);g.lineTo(x-s*.35*1.6,y+s*1.6)}
  g.stroke();
  const c=frame%520;if(c<4||c>9&&c<13){g.fillStyle='rgba(225,235,255,.16)';g.fillRect(-20,-20,W+40,H+40)}
}
