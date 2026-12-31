"use strict";
/* ---------- ÚLTIMO ABRIGO: defesa lateral com a mão ---------- */
const AB=id=>document.getElementById(id);
const KINDS={
  comum:{hp:60,v:.32,dmg:6,kill:5,grind:8,sets:['colete','amarelo']},
  corredor:{hp:42,v:.85,dmg:4,kill:6,grind:8,sets:['corredor']},
  rastejante:{hp:40,v:.42,dmg:4,kill:6,grind:8,sets:['radio']},
  brutamontes:{hp:240,v:.22,dmg:18,kill:20,grind:30,sets:['bruto']}};
const WAVES=[
  {list:'cccccccc',gap:105},
  {list:'cccrccrcxrcc',gap:100,speed:1.05},
  {list:'ccrcxcbccrxcrccbcxr',gap:88,speed:1.1}];
const CODE={c:'comum',r:'corredor',x:'rastejante',b:'brutamontes'};
/* porta em DOOR; o triturador fica atrás dela, à esquerda */
const DOOR=44,DOORTOP=160,PIT=36,EVAC=2700,MUZZLE=[50,140];
const WEAPONS={pistol:{name:'Pistola',price:30,pack:12},shotgun:{name:'Escopeta',price:60,pack:8},grenade:{name:'Granada',price:45,pack:1},blade:{name:'Facão',price:50,pack:25,unit:' cortes'}};
const BREAK=20*60;
let D=null;
const baseSev=sever,freeGround=groundY;

function newGame(){
  if(D&&D.slowT)slow=D.userSlow;
  D={phase:'prep',wave:0,door:100,money:0,weapon:'hand',ammo:{pistol:0,shotgun:0,grenade:0,blade:0},slash:null,z:[],pieces:[],queue:[],nades:[],t:0,spawnT:0,held:null,hist:[],evac:0,slowT:0,userSlow:slow,msg:'',chain:0,mill:0,cool:0,timer:0,feed:[],chunks:[],pops:[]};
  people=[];drops=[];tips=[];fx=[];bombs=[];bl.clearRect(0,0,W,H);paintRoom();say2('Jogue os zumbis por cima da porta, no triturador. O dinheiro compra armas.');ui();
}
function say2(t){D.msg=t;AB('amsg').textContent=t}
function ui(){
  if(!D)return;const p=D.phase,w=D.wave,over=p=='win'||p=='lost';
  AB('astat').textContent=`Onda ${Math.min(w+1,3)} de 3 · Porta ${Math.max(0,D.door|0)}% · Dinheiro $${D.money}`+(w==2&&p=='wave'?` · Evacuação ${Math.min(100,D.evac/EVAC*100|0)}%`:'');
  const go=AB('ago');go.hidden=p=='wave';go.textContent=p=='prep'?(D.timer>0?`Começar onda ${w+1} já (${Math.ceil(D.timer/60)}s)`:`Começar onda ${w+1}`):'Jogar de novo';
  const label={hand:'1 Mão',pistol:`2 Pistola (${D.ammo.pistol})`,shotgun:`3 Escopeta (${D.ammo.shotgun})`,grenade:`4 Granada (${D.ammo.grenade})`,blade:`5 Facão (${D.ammo.blade})`};
  for(const k in label){const b=AB('w_'+k);b.textContent=label[k];b.classList.toggle('on',D.weapon==k);b.disabled=k!='hand'&&!D.ammo[k]}
  for(const k in WEAPONS){const b=AB('b_'+k),w_=WEAPONS[k];b.textContent=`Comprar ${w_.name} +${w_.pack}${w_.unit||''} · $${w_.price}`;b.disabled=over||D.money<w_.price}
  AB('arep').disabled=over||D.money<40||D.door>=100;
}
function pay(v){D.money+=v;ui()}
function choose(k){if(!D||k!='hand'&&!D.ammo[k])return;abRelease(false);D.slash=null;D.weapon=k;D.cool=0;ui()}
function buy(k){const w=WEAPONS[k];if(D.money<w.price||D.phase=='win'||D.phase=='lost')return;audio();D.money-=w.price;D.ammo[k]+=w.pack;snd(520,.1,.4,'triangle');choose(k)}
function addZombie(kind,x){
  const K0=KINDS[kind],c=spawn(x,groundY(x),{set:pick(K0.sets)});people.pop();
  c.dead=true;c.hp=K0.hp;c.face=-1;
  const z={c,kind,launched:false,x,y:groundY(x),state:'walk',anim:rnd(0,60),face:-1,duck:0,look:0,reach:true,t:0,cool:30,thrown:0,hit:new Set(),block:0,scale:kind=='brutamontes'?1.2:1};
  c.z=z;
  if(kind=='rastejante')for(const n of ['shinF','shinB'])dropPart(z,n);
  setPose(z);D.z.push(z);return z;
}
/* tira uma cadeia de partes do corpo sem mexer no esqueleto que anima */
function dropPart(z,name){const q=z.c.parts[name];if(q.gone)return;z.c.parts[name]={...q,a:P(q.a.x,q.a.y),b:P(q.b.x,q.b.y),gone:true,cut:true}}
const CHAINS={head:['head'],uarmF:['uarmF','farmF'],uarmB:['uarmB','farmB'],farmF:['farmF'],farmB:['farmB'],thighF:['thighF','shinF'],thighB:['thighB','shinB'],shinF:['shinF'],shinB:['shinB']};
onTip=(t,q)=>{if(mode!='abrigo')return;t.thrown=0;tips.splice(tips.indexOf(t),1);D.pieces.push(t);if(D.pieces.length>26)D.pieces.shift()};
function severAb(q,vx,vy){
  if(q.piece||q.name=='pelvis'||q.name=='torso'||q.cut||q.gone)return;
  baseSev(q,vx,vy);if(!q.cut)return;
  const z=q.c.z,qs=CHAINS[q.name].map(n=>q.c.parts[n]).filter(p=>!p.gone);
  for(const p of qs){dropPart(z,p.name);p.piece=true}
  const type=q.name=='head'?'cabeça':q.name.includes('arm')?'braço':'perna';
  D.pieces.push({parts:qs,pts:[...new Set(qs.flatMap(p=>[p.a,p.b]))],type,thrown:0,hit:new Set(),age:0});
  if(D.pieces.length>26)D.pieces.shift();
}
const legless=z=>['thighF','thighB','shinF','shinB'].some(n=>z.c.parts[n].gone);
const arms=z=>['farmF','farmB'].filter(n=>!z.c.parts[n].gone&&!z.c.parts[n].tip).length;
const lame=z=>['shinF','shinB'].some(n=>z.c.parts[n].tip);
function cutRandomTip(z,vx,vy){const q=z.c.parts[pick(['farmF','farmB','shinF','shinB'])];if(!q.gone)cutTip(q,vx,vy)}
const bodyPts=z=>[...new Set(Object.values(z.c.parts).filter(q=>!q.gone).flatMap(q=>[q.a,q.b]))];
const center=pts=>{let x=0,y=0;for(const p of pts){x+=p.x;y+=p.y}return[x/pts.length,y/pts.length]};
const speed=pts=>{let x=0,y=0;for(const p of pts){x+=p.x-p.ox;y+=p.y-p.oy}return[x/pts.length,y/pts.length]};
const dead=z=>z.c.hp<=0||z.c.parts.head.gone;

function setPose(z){
  if(z.kind=='rastejante'||legless(z)){
    const Q=z.c.parts,x=z.x,y=z.y,s=Math.sin(z.anim*.14),set=(p,a,b2)=>{p.x=p.ox=a;p.y=p.oy=b2+groundY(a)-y};
    set(Q.pelvis.b,x+17,y-4);set(Q.torso.b,x+9,y-6);set(Q.torso.a,x-7,y-10);set(Q.head.b,x-17,y-17);
    for(const [k,o] of [['F',s],['B',-s]]){set(Q['uarm'+k].b,x-13-o*5,y-7+o*3);set(Q['farm'+k].b,x-23-o*8,y-1-Math.max(0,o)*4);set(Q['thigh'+k].b,x+32+o*2,y-2);set(Q['shin'+k].b,x+49,y-1)}
    z.c.pts=bodyPts(z);
  }else{pose(z);z.c.pts=bodyPts(z)}
}
function knock(z,vx,vy,power){
  if(z.state=='dead'){for(const p of bodyPts(z)){p.ox-=vx*power;p.oy-=vy*power}return}
  if(z.state!='rag'){z.state='rag';z.anim=0;for(const p of z.c.pts){p.ox=p.x;p.oy=p.y}}
  for(const p of bodyPts(z)){p.ox-=vx*power;p.oy-=vy*power}
  z.t=60;z.thrown=40;z.launched=true;
}
function getUp(z){
  const [cx]=center(bodyPts(z));z.x=clamp(cx,DOOR+10,470);z.y=groundY(z.x);z.state='rise';z.t=30;z.c.stun=0;setPose(z);
}

/* câmera lenta só em momento que vale: curta e com intervalo mínimo */
function slowmo(msg){
  if(D.slowT||D.slowCd>0)return;D.slowCd=480;D.slowT=10;D.userSlow=slow;slow=true;say2(msg);
}
/* projéteis derrubam quem está de pé */
function collideThrown(src,pts,type){
  const [vx,vy]=speed(pts),sp=Math.hypot(vx,vy);if(sp<2.6)return;
  const power={corpo:1,cabeça:.7,mão:.5,pé:.6,braço:.55,perna:.85,tronco:1.3}[type]||1,wide=type=='perna'?9:type=='corpo'?5:3;
  const probes=type=='corpo'?[center(pts),...pts.filter((_,i)=>i%3==0).map(p=>[p.x,p.y])]:[center(pts),...pts.map(p=>[p.x,p.y])];
  for(const z of D.z){
    if(z===src||z===D.held?.z||src.hit.has(z)||z.state=='rag'&&z.thrown>0)continue;
    const body=Object.values(z.c.parts).filter(q=>!q.gone);
    const at=probes.find(([x,y])=>body.some(q=>segDist(x,y,q)<q.r*z.scale+wide));if(!at)continue;
    if(src.hit.size>=4)break;
    src.hit.add(z);const heavy=z.kind=='brutamontes';
    const q=z.c.parts.torso;bleed(at[0],at[1],5+sp,vx*.4,vy*.4);wound(q,at[0],at[1],2);
    z.c.hp-=sp*power*(heavy?2:3.2);
    if(sp>4&&Math.random()<.3)cutRandomTip(z,vx*.4,vy*.4);
    if(!heavy||sp*power>4.5){knock(z,vx,vy,.7*power*(heavy?.4:1));z.hit=src.hit;D.chain++}
    for(const p of pts){p.ox+=vx*.28;p.oy+=vy*.28}
    snd(90,.12,.5,'triangle');shake=Math.max(shake,2+sp*.3);
    if(z.x<DOOR+40&&D.door<=35&&D.phase=='wave')slowmo('Salvou a porta no último segundo!');
    else if(D.chain==4)slowmo('STRIKE! Um arremesso, quatro no chão.');
  }
}

/* ----- onda ----- */
function startWave(){
  D.phase='wave';D.timer=0;D.queue=[...WAVES[D.wave].list].map(k=>CODE[k]);D.spawnT=40;D.evac=0;
  say2(['Arremesse no chão ou na parede para machucar, depois jogue no triturador.','Corredores! Arremesse para longe para ganhar tempo.','O resgate está abrindo a evacuação: segure até o fim.'][D.wave]);ui();
}
function endWave(){
  D.wave++;
  if(D.wave==3){D.phase='win';say2('Evacuação concluída. O abrigo aguentou até o amanhecer.')}
  else{D.phase='prep';D.timer=BREAK;say2('Corra: moa os corpos antes da próxima onda. O que sobrar fica no chão.')}
  abRelease(false);ui();
}
function lose(){D.phase='lost';abRelease(false);say2('Arrombaram a porta. O abrigo caiu.');noise(.8,1);ui()}

function attack(z){
  if(--z.cool>0)return;const a=arms(z);z.cool=a==2?55:a==1?100:150;
  D.door-=KINDS[z.kind].dmg;if(D.door<=0){D.door=0;lose()}
  snd(60,.12,.5);shake=Math.max(shake,2);ui();
}
function die(z){
  if(z.state=='dead')return;if(z.state!='rag')knock(z,0,0,0);
  z.state='dead';D.money+=KINDS[z.kind].kill;ui();
}
/* a porta é uma parede: para chegar ao triturador, tem que passar por cima */
function doorWall(pts){for(const p of pts)if(p.y>DOORTOP){
  if(p.x<DOOR+4&&p.ox>=DOOR+4){p.x=DOOR+4;p.ox=p.x+(p.ox-p.x)*.3}
  else if(p.x>DOOR-4&&p.ox<=DOOR-4){p.x=DOOR-4;p.ox=p.x}}}
function stepZombie(z){
  const c=z.c;
  if(z.thrown>0)z.thrown--;
  if(D.held&&D.held.z===z){stepPerson(c);return}
  if(z.state=='rag'){
    const Q=c.parts,key=[Q.torso.a,Q.torso.b,Q.pelvis.b,Q.head.b],v0=key.map(p=>[p.x-p.ox,p.y-p.oy]);
    stepPerson(c);doorWall(bodyPts(z));
    /* pancada no chão, na parede ou na porta: quanto mais brusca a parada, mais dói */
    let hit=0;key.forEach((p,k)=>{const [vx,vy]=v0[k];if(Math.hypot(vx,vy)>3)hit=Math.max(hit,Math.hypot(vx-(p.x-p.ox),vy-(p.y-p.oy)))});
    if(z.bump>0)z.bump--;
    if(z.launched&&!z.bump&&hit>2.2){
      z.bump=15;c.hp-=Math.min(45,hit*6);const [x,y]=center(bodyPts(z));
      wound(c.parts.torso,x,y,2);bleed(x,y,6+hit*4,0,-1);noise(.12,.5);snd(80,.12,.45,'triangle');shake=Math.max(shake,1+hit)}
    const pts=bodyPts(z);
    z.down=(z.down||0)+1;
    if(dead(z)){die(z);return}
    const [vx,vy2]=speed(pts),still=Math.hypot(vx,vy2)<.6;
    if(still)z.launched=false;
    if(z.down>420||still&&--z.t<=0){z.down=0;z.launched=false;z.hit=new Set();getUp(z)}
    return;
  }
  if(z.state=='dead'){stepPerson(c);doorWall(bodyPts(z));return}
  if(dead(z)){die(z);return}
  z.anim++;z.y+=clamp(groundY(z.x)-z.y,-2,2);
  if(z.state=='rise'){setPose(z);if(--z.t<=0)z.state='walk';return}
  const goal=DOOR+10;
  /* brutamontes caído vira obstáculo por alguns segundos */
  const wall=D.z.find(o=>o!==z&&o.kind=='brutamontes'&&(o.state=='rag'||o.state=='dead')&&o.block<330&&Math.abs(center(bodyPts(o))[0]-(z.x-12))<14);
  if(wall){wall.block++;z.state='walk';setPose(z);return}
  if(z.x>goal){const v=KINDS[z.kind].v*(WAVES[Math.min(D.wave,2)].speed||1)*(legless(z)&&z.kind!='rastejante'?.6:lame(z)?.7:1);z.x-=v;z.anim+=z.kind=='corredor'?1:0;z.state='walk'}
  else{z.state='attack';z.x+=Math.sin(z.anim*.3)*.3;attack(z)}
  const st=z.state;if(st=='attack')z.state='walk';setPose(z);z.state=st;
}
function stepPiece(o){
  if(D.held&&D.held.o===o)return;o.age++;
  for(const p of o.pts){const vx=(p.x-p.ox)*.99,vy=(p.y-p.oy)*.99;p.ox=p.x;p.oy=p.y;p.x+=vx;p.y+=vy+.22}
  for(let i=0;i<4;i++){for(const q of o.parts)link(q.a,q.b,q.len);for(const p of o.pts)collide(p);doorWall(o.pts)}
  if(o.thrown>0){o.thrown--;collideThrown(o,o.pts,o.type)}else o.hit.clear();
}
/* ----- triturador ----- */
const mouthY=()=>groundY(10)-22;
/* cores tiradas da própria arte, para os pedaços que voam */
function colorsOf(parts){
  const out=['#e8ddc4','#8e0a0a','#a31212'];
  for(const q of parts){const d=q.cx.getImageData(0,0,q.cv.width,q.cv.height).data;let n=0;
    for(let t=0;t<60&&n<3;t++){const i=(Math.random()*d.length/4|0)*4;if(d[i+3]&&d[i]+d[i+1]+d[i+2]>90){out.push(`rgb(${d[i]},${d[i+1]},${d[i+2]})`);n++}}}
  return out;
}
/* põe um corpo ou peça na boca da máquina */
function feed(parts,pts,dur,scale,up){
  const [cx,cy]=center(pts);
  let rot=-Math.PI/2-Math.atan2(up[1],up[0]);rot=Math.atan2(Math.sin(rot),Math.cos(rot));
  const ys=pts.map(p=>(p.x-cx)*Math.sin(rot)+(p.y-cy)*Math.cos(rot));
  D.feed.push({parts,cx,cy,rot,scale,t:0,dur,h:(Math.max(...ys)-Math.min(...ys)+12)*scale,cols:colorsOf(parts)});
  noise(.2,.6);
}
function grind(){
  const inside=pts=>center(pts)[0]<PIT;
  const earn=v=>{D.pops.push({x:22,y:mouthY()-30,v,t:60});pay(v)};
  for(let i=D.z.length-1;i>=0;i--){const z=D.z[i],pts=bodyPts(z);if(D.held&&D.held.z===z||!inside(pts))continue;
    const k=KINDS[z.kind],v=k.grind+(z.state=='dead'?0:k.kill),Q=z.c.parts,h=Q.head.gone?Q.torso.a:Q.head.b;
    D.z.splice(i,1);feed(Object.values(Q).filter(q=>!q.gone).sort((a,b2)=>a.z-b2.z),pts,z.kind=='brutamontes'?80:45,z.scale,[h.x-Q.pelvis.b.x,h.y-Q.pelvis.b.y]);
    say2(`Triturando... +$${v}`);earn(v)}
  for(let i=D.pieces.length-1;i>=0;i--){const o=D.pieces[i];if(D.held&&D.held.o===o||!inside(o.pts))continue;
    const a=o.pts[0],b2=o.pts[o.pts.length-1];D.pieces.splice(i,1);feed(o.parts,o.pts,20,1,[a.x-b2.x,a.y-b2.y]);
    earn(o.type=='braço'||o.type=='perna'?3:1)}
}
/* triturar na mão: o que entra na boca vai sendo comido enquanto você segura */
const inMouth=p=>p.x<PIT+2&&p.y>mouthY()-1;
function munch(parts,x){
  const my=mouthY(),cols=colorsOf(parts);D.mill=12;
  bleed(x,my-3,26,1,-3.5,2.6);noise(.18,.7);snd(rnd(45,70),.18,.5,'sawtooth');shake=Math.max(shake,3.5);
  for(let k=0;k<9;k++)D.chunks.push({x:rnd(8,30),y:my-4,vx:rnd(-1.4,2.2),vy:rnd(-4.5,-1.5),c:pick(cols),s:rnd(1,3.4),t:rnd(40,90)});
}
function grindHeld(){
  const h=D.held;if(!h)return;
  const pts=h.o?h.o.pts:bodyPts(h.z);
  if(!pts.some(inMouth)){h.bite=0;return}
  D.mill=Math.max(D.mill,4);shake=Math.max(shake,1.5);
  if(frame%5==0){bleed(rnd(10,28),mouthY()-3,4,rnd(-.5,1.5),-3,2);noise(.08,.35)}
  h.bite=(h.bite||0)+1;if(h.bite<(h.z&&h.z.kind=='brutamontes'?16:9))return;h.bite=0;
  const pop=v=>{D.pops.push({x:22,y:mouthY()-30,v,t:60});pay(v)};
  if(h.o){const [x]=center(pts);abRelease(false);D.pieces.splice(D.pieces.indexOf(h.o),1);munch(h.o.parts,x);pop(h.o.type=='braço'||h.o.type=='perna'?3:1);return}
  const z=h.z,Q=z.c.parts,depth=q=>Math.max(inMouth(q.a)?q.a.y:-1,inMouth(q.b)?q.b.y:-1);
  const q=Object.values(Q).filter(q=>!q.gone&&depth(q)>0).sort((a,b2)=>depth(b2)-depth(a))[0];if(!q)return;
  const x=(q.a.x+q.b.x)/2;
  if(q.name=='torso'||q.name=='pelvis'){
    /* chegou no tronco: a máquina puxa o que sobrou */
    const k=KINDS[z.kind],v=k.grind+(z.state=='dead'?0:k.kill),rest=Object.values(Q).filter(o=>!o.gone).sort((a,b2)=>a.z-b2.z);
    abRelease(false);D.z.splice(D.z.indexOf(z),1);feed(rest,bodyPts(z),z.kind=='brutamontes'?60:34,z.scale,[0,-1]);
    munch([Q.torso],x);say2(`Triturado! +$${v}`);pop(v);return}
  const eaten=CHAINS[q.name].map(n=>Q[n]).filter(o=>!o.gone);
  munch(eaten,x);
  for(const o of eaten)dropPart(z,o.name);
  if(q.name=='head'){z.c.hp=0;die(z)}
  pop(1);
  if(D.held&&!bodyPts(z).includes(D.held.p))abRelease(false);
}
function stepMill(){
  const my=mouthY();
  for(let i=D.feed.length-1;i>=0;i--){const f=D.feed[i];f.t++;D.mill=8;
    if(f.t>8){ /* mordendo */
      if(f.t%3==0){bleed(rnd(8,30),my-3,6,rnd(-.5,1.5),-3.5,2);
        for(let k=0;k<2;k++)D.chunks.push({x:rnd(8,30),y:my-4,vx:rnd(-1.4,2.2),vy:rnd(-4.5,-1.5),c:pick(f.cols),s:rnd(1,3.4),t:rnd(40,90)})}
      if(f.t%7==0){noise(.13,.55);snd(rnd(45,70),.14,.45,'sawtooth')}
      shake=Math.max(shake,2.2);
    }
    if(f.t>=f.dur){D.feed.splice(i,1);bleed(19,my-4,40,1,-4,3);snd(40,.3,.6,'sawtooth');noise(.3,.8)}
  }
  for(let i=D.chunks.length-1;i>=0;i--){const c=D.chunks[i];c.vy+=.22;c.x+=c.vx;c.y+=c.vy;if(c.x<1){c.x=1;c.vx*=-.5}
    const gy=groundY(c.x);if(c.y>gy){c.y=gy;c.vy*=-.3;c.vx*=.6}if(--c.t<=0)D.chunks.splice(i,1)}
  if(D.chunks.length>160)D.chunks.splice(0,D.chunks.length-160);
  for(let i=D.pops.length-1;i>=0;i--){const q=D.pops[i];q.y-=.45;if(--q.t<=0)D.pops.splice(i,1)}
}
function drawMill(R){
  const gy=groundY(10),my=mouthY(),busy=D.feed.length>0||D.mill>0,spin=busy?frame*.28:frame*.03,j=busy&&frame%4<2?1:0;
  R('#14161b',0,my-6,PIT+2,gy-my+6);R('#5a626e',0,my-12,3,gy-my+12);R('#5a626e',PIT-1,my-12,4,gy-my+12);R('#8d96a3',0,my-13,4,2);R('#8d96a3',PIT-1,my-13,5,2);
  /* corpo sendo puxado para dentro */
  g.save();g.beginPath();g.rect(0,0,W,my+2);g.clip();
  for(const f of D.feed){
    const e=Math.min(1,f.t/8),sink=Math.max(0,(f.t-8)/(f.dur-8));
    const x=f.cx+(19-f.cx)*e+(f.t>8?rnd(-1.5,1.5):0),y=f.cy+(my-f.h/2-f.cy)*e+sink*f.h+(f.t>8?rnd(-1,1):0);
    g.save();g.translate(x,y);g.rotate(f.rot*e+(f.t>8?Math.sin(f.t*.7)*.09:0));g.scale(f.scale,f.scale);g.translate(-f.cx,-f.cy);f.parts.forEach(drawPart);g.restore();
  }
  g.restore();
  /* rolos dentados girando um contra o outro */
  for(const [cx,dir] of [[11,1],[28,-1]]){
    for(let k=0;k<8;k++){const a=spin*dir+k*Math.PI/4,c=Math.cos(a),sn=Math.sin(a);
      g.fillStyle='#d5dbe3';g.beginPath();g.moveTo(cx+c*11,my+5+sn*11);g.lineTo(cx+Math.cos(a-.3)*6,my+5+Math.sin(a-.3)*6);g.lineTo(cx+Math.cos(a+.3)*6,my+5+Math.sin(a+.3)*6);g.fill()}
    g.fillStyle=busy?'#7a2a2a':'#6b7380';g.beginPath();g.arc(cx,my+5,7,0,7);g.fill();g.fillStyle='#2a2e35';g.fillRect(cx-1,my+4,3,3);
  }
  R('#3a404a',j,my+12,PIT+2,gy-my-12);for(let x=0;x<PIT;x+=8)R('#e0b23a',x+j,my+13,4,3);
  if(busy){R('rgba(140,8,8,.85)',j+2,my+17,PIT-4,2);for(let x=4;x<PIT;x+=7)R('#8e0a0a',x+j,my+19,2,2+(frame+x)%5)}
  g.fillStyle='#ffd479';g.font='7px monospace';g.fillText('TRITURADOR',1,gy+10);
}
/* ----- armas ----- */
function damage(z,q,x,y,dmg,vx,vy){
  wound(q,x,y,2);bleed(x,y,6+dmg/3,vx,vy);
  z.c.hp-=dmg*(q.name=='head'?2.2:1);
  if(atTip(q,x,y)){cutTip(q,vx*.4,vy*.4)}
  else{q.hp-=dmg;if(q.hp<=0&&(q.name!='head'||z.c.hp<=0))severAb(q,vx*.4,vy*.4)}
  if(dead(z))die(z);
}
function targetAt(x,y,r){
  let best=null,bd=r;
  for(const z of D.z)for(const q of Object.values(z.c.parts)){if(q.gone)continue;const d=segDist(x,y,q)-q.r*z.scale;if(d<bd){bd=d;best={z,q}}}
  return best;
}
function tracer(x,y){fx.push({line:1,x1:MUZZLE[0],y1:MUZZLE[1],x2:x,y2:y,t:4})}
/* facão: corta o que o risco atravessar, uma vez por parte a cada golpe */
function stepSlash(){
  const s=D.slash;if(!s)return;
  const dx=mouse.x-s.x,dy=mouse.y-s.y,d=Math.hypot(dx,dy);
  s.trail.push([mouse.x,mouse.y]);if(s.trail.length>7)s.trail.shift();
  if(d>=3){
    const n=Math.ceil(d/3),vx=dx/d*2.5,vy=dy/d*2.5;
    for(let i=0;i<=n;i++){const x=s.x+dx*i/n,y=s.y+dy*i/n;
      for(const z of D.z)for(const q of Object.values(z.c.parts)){
        if(!D.ammo.blade||q.gone||s.hit.has(q)||segDist(x,y,q)>q.r*z.scale+1)continue;s.hit.add(q);D.ammo.blade--;
        wound(q,x,y,2);bleed(x,y,16,vx,vy);noise(.07,.4);snd(220,.07,.35,'triangle');shake=Math.max(shake,2);
        /* a vida só cai uma vez por zumbi em cada golpe */
        if(!s.zs.has(z)){s.zs.add(z);z.c.hp-=28*(q.name=='head'?2.2:1)}
        if(atTip(q,x,y))cutTip(q,vx*.6,vy*.6);else{q.hp-=46;if(q.hp<=0&&(q.name!='head'||z.c.hp<=0))severAb(q,vx*.6,vy*.6)}
        if(dead(z))die(z);
      }
    }
  }
  s.x=mouse.x;s.y=mouse.y;
  if(d>=3&&s.hit.size)ui();
  if(!D.ammo.blade){D.slash=null;D.weapon='hand';noise(.25,.8);say2('O facão quebrou. Compre outro.');ui()}
}
function shoot(x,y){
  const k=D.weapon;if(D.cool>0||!D.ammo[k])return;D.ammo[k]--;
  const dx=x-MUZZLE[0],dy=y-MUZZLE[1],d=Math.hypot(dx,dy)||1,vx=dx/d*3,vy=dy/d*3;
  if(k=='pistol'){D.cool=10;noise(.09,.5);tracer(x,y);const t=targetAt(x,y,4);
    if(t){damage(t.z,t.q,x,y,24,vx,vy);if(t.z.state!='dead'&&t.z.state!='rag')t.z.x+=2}}
  else if(k=='shotgun'){D.cool=30;noise(.2,.9);snd(70,.2,.7,'sawtooth');shake=Math.max(shake,5);const done=new Map();
    for(let i=0;i<7;i++){const px=x+rnd(-13,13),py=y+rnd(-13,13);tracer(px,py);const t=targetAt(px,py,5);if(t){damage(t.z,t.q,px,py,13,vx*1.6,vy*1.6);done.set(t.z,1)}}
    for(const z of done.keys()){if(z.state!='dead')knock(z,4,-1.5,z.kind=='brutamontes'?.25:.8);else for(const p of bodyPts(z)){p.ox-=3;p.oy+=1}}}
  else{D.cool=25;D.nades.push({x:MUZZLE[0],y:MUZZLE[1],vx:dx/38,vy:dy/38-.11*38,t:38});snd(200,.12,.3,'triangle')}
  if(!D.ammo[k]){D.weapon='hand';say2(`${WEAPONS[k].name} sem munição. Compre mais ou use a mão.`)}
  ui();
}
function boom(x,y){
  const alive=D.z.filter(z=>z.state!='dead').length;
  shake=12;snd(45,.7,.9,'sawtooth');noise(.6,.8);fx.push({boom:1,px:x,py:y,t:14});
  for(const z of D.z){const pts=bodyPts(z),[cx,cy]=center(pts),d=Math.hypot(cx-x,cy-y)||1;if(d>70)continue;
    const f=1-d/90,vx=(cx-x)/d*f*9,vy=(cy-y)/d*f*7-f*4;
    if(z.state!='dead')knock(z,vx,vy,.8);else for(const p of pts){p.ox-=vx*.7;p.oy-=vy*.7}
    z.c.hp-=f*110;bleed(cx,cy,14,vx*.5,vy*.5);
    for(const q of Object.values(z.c.parts))if(!q.gone&&Math.random()<f-.45)severAb(q,vx*.5,vy*.5);
    if(dead(z))die(z)}
  if(alive-D.z.filter(z=>z.state!='dead').length>=3)slowmo('Uma granada, três mortos.');
  for(const o of D.pieces){const [cx,cy]=center(o.pts),d=Math.hypot(cx-x,cy-y)||1;if(d<60)for(const p of o.pts){p.ox-=(cx-x)/d*5;p.oy-=(cy-y)/d*5-3}}
}
function stepNades(){
  for(let i=D.nades.length-1;i>=0;i--){const n=D.nades[i];n.vy+=.22;n.x+=n.vx;n.y+=n.vy;
    if(--n.t<=0||n.y>groundY(n.x)&&n.vy>0){D.nades.splice(i,1);boom(n.x,Math.min(n.y,groundY(n.x)))}}
}

/* ----- a mão ----- */
function grabAt(x,y){
  let best=null,bd=13;
  for(const o of D.pieces)for(const p of o.pts){const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;best={o,p}}}
  for(const z of D.z)for(const p of bodyPts(z)){const d=Math.hypot(p.x-x,p.y-y)/z.scale-(z.state=='dead'?0:2);if(d<bd){bd=d;best={z,p}}}
  if(!best)return false;
  const z=best.z;
  if(z){if(z.state!='rag'&&z.state!='dead'){z.state='rag';for(const p of z.c.pts){p.ox=p.x;p.oy=p.y}}
    z.hit=new Set();z.thrown=0;z.launched=false}
  else best.o.hit=new Set();
  best.p.grab=true;D.held=best;D.hist=[[x,y]];snd(300,.05,.25,'triangle');return true;
}
function abRelease(throwIt=true){
  const h=D&&D.held;if(!h)return;D.held=null;h.p.grab=false;
  if(h.z){h.z.t=50;h.z.down=0;}
  if(!throwIt)return;
  const a=D.hist[0],b2=D.hist[D.hist.length-1],n=Math.max(1,D.hist.length-1);
  let vx=(b2[0]-a[0])/n,vy=(b2[1]-a[1])/n;const sp=Math.hypot(vx,vy);if(sp>11){vx*=11/sp;vy*=11/sp}
  if(sp<1.2)return;
  const type=h.o?h.o.type:'corpo',mult=h.z?(h.z.kind=='brutamontes'?.45:h.z.state=='dead'?.95:1):{mão:1.5,pé:1.45,braço:1.35,perna:1.1,cabeça:1.2}[type]||1;
  const pts=h.o?h.o.pts:bodyPts(h.z);for(const p of pts){p.ox=p.x-vx*mult;p.oy=p.y-vy*mult}
  if(h.o){h.o.thrown=70;h.o.hit=new Set()}else{h.z.thrown=45;h.z.hit=new Set();h.z.launched=true}
  D.chain=0;noise(.07,.25);
  /* arremesso muito forte arranca um membro */
  if(h.z&&sp>6.5&&Math.random()<.35)cutRandomTip(h.z,vx*.5,vy*.5);
  if(h.z&&sp>8.5&&h.z.kind!='brutamontes'&&Math.random()<.45){const q=h.z.c.parts[pick(['uarmF','uarmB','thighF','thighB'])];if(!q.gone)severAb(q,vx*.5,vy*.5)}
}
function stepHeld(){
  const h=D.held;if(!h)return;
  const p=h.p,max=h.z&&h.z.kind=='brutamontes'?3.2:14;p.ox=p.x;p.oy=p.y;p.x+=clamp(mouse.x-p.x,-max,max);p.y+=clamp(clamp(mouse.y,34,groundY(p.x))-p.y,-max,max);
  if(h.o){for(const q of h.o.parts)link(q.a,q.b,q.len);const others=h.o.pts.filter(q=>q!==p);for(const q of others){const vx=(q.x-q.ox)*.9,vy=(q.y-q.oy)*.9;q.ox=q.x;q.oy=q.y;q.x+=vx;q.y+=vy+.22;collide(q)}for(const q of h.o.parts)link(q.a,q.b,q.len)}
  D.hist.push([p.x,p.y]);if(D.hist.length>5)D.hist.shift();
}

function abUpdate(){
  frame++;
  stepHeld();if(D.held){const h=D.held;doorWall(h.o?h.o.pts:bodyPts(h.z))}
  if(D.cool>0)D.cool--;if(D.slowCd>0)D.slowCd--;if(D.mill>0)D.mill--;
  if(D.phase=='wave'){
    if(D.queue.length&&--D.spawnT<=0){const w=WAVES[D.wave];addZombie(D.queue.shift(),465);D.spawnT=w.gap*rnd(.7,1.3)}
    if(D.wave==2){D.evac++;if(!D.queue.length&&D.evac<EVAC-500)D.queue.push(pick(['comum','comum','corredor','rastejante']));if(D.evac%30==0)ui();if(D.evac>=EVAC)endWave()}
    else if(!D.queue.length&&!D.z.some(z=>z.state!='dead'))endWave();
  }
  for(const z of [...D.z])if(D.phase=='wave'||z.state=='dead'||z.state=='rag')stepZombie(z);
  grindHeld();stepSlash();stepNades();grind();stepMill();
  if(D.phase=='prep'&&D.timer>0){if(--D.timer==0)startWave();else if(D.timer%60==0){ui();if(D.timer<=180)snd(440,.08,.3)}}
  D.pieces.forEach(stepPiece);stepTips();
  const corpses=D.z.filter(z=>z.state=='dead');if(corpses.length>24)D.z.splice(D.z.indexOf(corpses[0]),1);
  stepDrops();
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t--;if(f.x&&f.t%3==0){const s=Math.sin(f.t*.25);if(s>0)bleed(f.x.x,f.x.y,2+s*2,f.x.x-f.x.ox,-1.4*s,.6)}if(f.t<=0)fx.splice(i,1)}
  if(shake>0)shake*=.85;
  if(D.slowT&&--D.slowT==0)slow=D.userSlow;
}
/* ----- floresta em camadas -----
   o mundo (chão, zumbis, sangue) fica parado; as outras camadas deslizam em relação a ele
   conforme o mouse: fundo 15%, árvores 45%, chão 100%, folhagem da frente 120% */
const IMG={};for(const k in FOREST){const im=new Image();im.src=FOREST[k].src;IMG[k]=im}
let cam=0;
function sprite(k,x,y,flip){
  const f=FOREST[k],im=IMG[k];if(!im.complete)return;
  if(!flip){g.drawImage(im,x,y,f.w,f.h);return}
  g.save();g.translate(x+f.w,y);g.scale(-1,1);g.drawImage(im,0,0,f.w,f.h);g.restore();
}
/* item apoiado no chão: x é o centro, base é onde ele pisa */
const stand=(k,x,base,depth,flip)=>sprite(k,x-FOREST[k].w/2+cam*(1-depth),base-FOREST[k].h,flip);
function forestBack(){
  cam+=(clamp((mouse.x-240)/240,-1,1)*12-cam)*.05;
  g.fillStyle='#87988a';g.fillRect(-20,-20,W+40,H+40);
  g.imageSmoothingEnabled=true;
  sprite('fundo',-12+cam*.85,-8);
  stand('longe1',182,238,.3);stand('longe2',318,238,.3,true);
  stand('seca',250,240,.4);
  stand('torto',96,240,.45);stand('reto',408,236,.45);
  stand('arbusto',140,241,.8);stand('toco',208,240,.85);stand('pedra',318,240,.85);stand('arbusto',452,226,.8,true);
  sprite('chao',-12,23.4);
  g.imageSmoothingEnabled=false;
}
function forestFront(){
  g.imageSmoothingEnabled=true;
  const d=-.2*cam;
  sprite('galho',-26+d,-14,true);sprite('galho',W-FOREST.galho.w+26+d,-10);
  stand('samambaia',34,304,1.2);stand('samambaia',300,296,1.2,true);stand('folhas',458,282,1.2);
  g.imageSmoothingEnabled=false;
}
function abDraw(){
  const R=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w,h)};
  g.save();if(shake>.5)g.translate(rnd(-shake,shake)|0,rnd(-shake,shake)|0);
  forestBack();g.drawImage(blood,0,0);
  /* triturador atrás da porta, porta e evacuação */
  drawMill(R);
  {const gy=groundY(10);
   if(D.wave==2&&D.phase!='prep'){const o=Math.min(1,D.evac/EVAC);R('#1c1f26',2,92,30,40);R('#4d5662',4,94,26,36);R('#ffe9b0',4,94,26*o|0,36)}
   R('#1c1f26',DOOR-4,DOORTOP,9,gy-DOORTOP);R('#4d5662',DOOR-2,DOORTOP+2,5,gy-DOORTOP-2);R('#d8702a',DOOR-2,DOORTOP+22,5,4);
   R('#1c1f26',DOOR-18,DOORTOP-9,36,6);R('#c0392b',DOOR-17,DOORTOP-8,34*D.door/100|0,4)}
  g.save();g.beginPath();g.rect(-20,-20,W+40,H+40);g.rect(-20,mouthY()+2,PIT+22,H);g.clip('evenodd');
  const order=[...D.z].sort((a,b2)=>(a.state=='dead'?0:1)-(b2.state=='dead'?0:1));
  for(const z of order){
    g.save();if(z.scale!=1){const h=z.c.parts.pelvis.b,fy=h.y+35;g.translate(h.x,fy);g.scale(z.scale,z.scale);g.translate(-h.x,-fy)}
    /* braços desenhados na altura do ombro, um pouco abaixo do pescoço */
    const to=z.c.parts.torso,L=Math.hypot(to.b.x-to.a.x,to.b.y-to.a.y)||1,sx=(to.b.x-to.a.x)/L*5,sy=(to.b.y-to.a.y)/L*5;
    for(const q of Object.values(z.c.parts).filter(q=>!q.gone).sort((a,b2)=>a.z-b2.z)){
      if(q.name.includes('arm')){g.save();g.translate(sx,sy);drawPart(q);g.restore()}else drawPart(q)}
    g.restore();
    if(z.state!='dead'&&z.kind=='brutamontes'){const h=z.c.parts.head.b;R('#1c1f26',h.x-12,h.y-16,24,4);R('#c0392b',h.x-11,h.y-15,22*Math.max(0,z.c.hp)/240|0,2)}
  }
  for(const o of D.pieces)o.parts.forEach(drawPart);drawTips();g.restore();
  const h=D.held;if(h)R('#fff',h.p.x-2,h.p.y-2,4,4);
  if(D.slash&&D.slash.trail.length>1){g.strokeStyle='rgba(235,245,255,.85)';g.lineWidth=2;g.beginPath();D.slash.trail.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()}
  for(const n of D.nades){R('#2f3d28',n.x-3,n.y-3,6,6);R(frame%10<5?'#ff4030':'#501410',n.x-1,n.y-1,2,2)}
  for(const f of fx)if(f.boom){g.fillStyle=`rgba(255,${120+f.t*9},60,${f.t/14})`;g.beginPath();g.arc(f.px,f.py,(14-f.t)*5,0,7);g.fill()}
  if(D.weapon!='hand'&&D.phase!='win'&&D.phase!='lost'){if(D.weapon=='blade'){const x=mouse.x|0,y=mouse.y|0;R('#d5dbe3',x,y-9,3,10);R('#fff',x,y-9,1,10);R('#6b4326',x,y+1,3,5)}
    else{const x=mouse.x|0,y=mouse.y|0,r=D.weapon=='shotgun'?13:D.weapon=='grenade'?9:6;R('#fff',x-r,y,4,1);R('#fff',x+r-3,y,4,1);R('#fff',x,y-r,1,4);R('#fff',x,y+r-3,1,4)}}
  for(const d of drops)R(d.c,d.x,d.y,d.s,d.s);
  for(const c of D.chunks)R(c.c,c.x,c.y,c.s,c.s);
  for(const q of D.pops){g.font='bold 10px monospace';g.fillStyle='#14161b';g.fillText('+$'+q.v,q.x-9,q.y+1);g.fillStyle='#9fffbe';g.fillText('+$'+q.v,q.x-10,q.y)}
  if(D.phase=='prep'&&D.timer>0){const sec=Math.ceil(D.timer/60);g.textAlign='center';g.font='bold 16px monospace';g.fillStyle='#14161b';g.fillText('PRÓXIMA ONDA EM '+sec+'s',241,57);g.fillStyle=sec<=5?'#ff6a5a':'#ffd479';g.fillText('PRÓXIMA ONDA EM '+sec+'s',240,56);g.textAlign='left'}
  for(const f of fx)if(f.line){g.strokeStyle='rgba(255,230,160,.9)';g.lineWidth=1;g.beginPath();g.moveTo(f.x1,f.y1);g.lineTo(f.x2,f.y2);g.stroke()}
  forestFront();
  if(D.phase=='win'||D.phase=='lost'){R('rgba(10,10,16,.6)',0,90,W,60);g.fillStyle=D.phase=='win'?'#9fffbe':'#ff8a7a';g.font='bold 22px monospace';g.textAlign='center';g.fillText(D.phase=='win'?'EVACUADOS':'O ABRIGO CAIU',240,127);g.textAlign='left'}
  g.restore();
}

cv.addEventListener('pointerdown',e=>{
  if(mode!='abrigo')return;e.stopImmediatePropagation();audio();cv.setPointerCapture(e.pointerId);const [x,y]=pos(e);mouse.x=x;mouse.y=y;
  if(D.phase=='win'||D.phase=='lost')return;
  if(D.weapon=='hand')grabAt(x,y);else if(D.weapon=='blade')D.slash={x,y,hit:new Set(),zs:new Set(),trail:[[x,y]]};else shoot(x,y);
},true);
for(const t of ['pointerup','pointercancel'])cv.addEventListener(t,()=>{if(mode=='abrigo'){abRelease(t=='pointerup');D.slash=null}},true);
addEventListener('keydown',e=>{if(mode!='abrigo')return;const k={1:'hand',2:'pistol',3:'shotgun',4:'grenade',5:'blade'}[e.key];if(k){e.stopImmediatePropagation();choose(k)}},true);
AB('ago').onclick=()=>{audio();if(D.phase=='prep')startWave();else newGame()};
for(const k of ['hand','pistol','shotgun','grenade','blade'])AB('w_'+k).onclick=()=>choose(k);
for(const k in WEAPONS)AB('b_'+k).onclick=()=>buy(k);
AB('arep').onclick=()=>{D.money-=40;D.door=Math.min(100,D.door+35);ui()};
AB('anew').onclick=()=>newGame();

function leaveAbrigo(){
  if(D){abRelease(false);if(D.slowT){slow=D.userSlow;D.slowT=0}}
  AB('abrigo').hidden=true;AB('mAb').classList.remove('on');AB('bar').hidden=false;sever=baseSev;
}
function startAbrigo(){
  leaveShop();leaveTurno();if(K)K.drag=null;AB('end').hidden=true;mode='abrigo';showMode(false);
  update=abUpdate;draw=abDraw;collide=baseCollide;hurt=baseHurt;sever=severAb;explode=baseExplode;partsAt=basePartsAt;
  AB('abrigo').hidden=false;AB('mFree').classList.remove('on');AB('mAb').classList.add('on');AB('bar').hidden=true;
  AB('hint').textContent='Mão: arraste e solte em movimento, por cima da porta, para moer. Armas: clique no alvo. Facão: segure e risque. Teclas 1 a 5 trocam.';
  window.EXTRA=230;fit();tool='hand';newGame();
}
for(const id of ['mShop','mTurn','mLab','mFree']){const go=AB(id).onclick;AB(id).onclick=()=>{leaveAbrigo();go()}}
AB('mAb').onclick=startAbrigo;
startAbrigo();
