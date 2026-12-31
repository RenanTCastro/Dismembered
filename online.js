"use strict";
/* ---------- online: quem cria a sala roda a partida; o segundo joga; os outros assistem ----------
   Tudo vai pelo estado de presença do recurso "room" da página:
   dono    {s:sala, r:'h', c:personagem, st:foto da partida}
   jogador {s:sala, r:'j', c, t:hora de entrada, in:controles}
   plateia {s:sala, r:'w'} */
let room,netPeers=[],netSig='',netAviso='';
const ARMAS=['fist','blade','pistol','shotgun','grenade','membro'],MBIT={armF:1,armB:2,legF:4,legB:8};
const CAMPOS=['x','y','vx','vy','air','anim','phase','swing','combo','shot','throwT','hurt','land','turn','duck','block','stun','flip','dash','dashGuard','safe','invul','out','tired','pct','stam','ammo','aim','hasBlade'];
const DESCE=['swing','shot','throwT','hurt','land','turn','dash'];
const r2=v=>typeof v=='number'?Math.round(v*100)/100:v===true?1:v===false?0:v;
const daSala=(s,r)=>netPeers.filter(p=>!p.sameTab&&p.presence.s===s&&p.presence.r===r);
const eu=()=>netPeers.find(p=>p.sameTab);
const charOk=c=>Number.isInteger(c)&&c>=0&&c<CHARS.length?c:0;
const num=v=>Number.isFinite(v)?v:0;
const manda=p=>{if(room)room.presence(p).catch(()=>{})};

/* ----- efeitos: o dono grava o que aconteceu e os outros repetem ----- */
let gravando=false,evs=[],evId=0,quadro=0;
const grava=(...e)=>{if(gravando){evs.push({f:quadro,e:[++evId,...e]});if(evs.length>120)evs.shift()}};
const snd0=snd,noise0=noise,bleed0=bleed,dust0=duDust,wound0=wound,duFx0=duFx,duSom0=duSom;
snd=(f,d,v,t)=>{grava('s',r2(f),d,v,t);snd0(f,d,v,t)};
noise=(d,v)=>{grava('n',d,v);noise0(d,v)};
bleed=(x,y,n,vx=0,vy=0,sp=1.5)=>{if(n>=6)grava('b',Math.round(x),Math.round(y),Math.round(n),r2(vx),r2(vy),sp);bleed0(x,y,n,vx,vy,sp)};
duDust=(x,y,n,d=0)=>{grava('d',Math.round(x),Math.round(y),n,d);dust0(x,y,n,d)};
duFx=(k,x,y,ang=0,esc=1)=>{grava('v',k,Math.round(x),Math.round(y),r2(ang),r2(esc));duFx0(k,x,y,ang,esc)};
duSom=k=>{grava('o',k);duSom0(k)};
wound=(q,x,y,r)=>{if(gravando){const i=V.f.findIndex(f=>f.c===q.c);if(i>=0)grava('w',i,q.name,r2(x-V.f[i].x),r2(y-V.f[i].y),r)}wound0(q,x,y,r)};
function repete([,t,...a]){
  if(t=='s')snd0(...a);else if(t=='n')noise0(...a);else if(t=='b')bleed0(...a);else if(t=='d')dust0(...a);
  else if(t=='w'){const f=V.f[a[0]],q=f&&f.c.parts[a[1]];if(q&&!q.gone)wound0(q,f.x+a[2],f.y+a[3],a[4])}
  else if(t=='k')V.sparks.push({x:a[0],y:a[1],t:9,a:rnd(0,6),big:!!a[2]});
  else if(t=='e')fx.push({boom:1,px:a[0],py:a[1],t:14});
  else if(t=='v'){if(FXART[a[0]])duFx0(...a);if(a[0]=='explosao')shake=Math.max(shake,10)}
  else if(t=='o')duSom0(a[0]);
  else if(t=='m')V.msgs.push({t:70,x:a[0],y:a[1],c:TAGS[a[2]?1:0],s:'TONTO!'});
  if(t=='e'||t=='k')shake=Math.max(shake,t=='e'?10:3);
}

/* ----- ligação direta (WebRTC) entre o dono e o jogador -----
   Só na hospedagem própria. A oferta e a resposta vão pela sala; depois a foto da partida e os controles
   vão direto de um computador para o outro, sem a volta pelo servidor. Se não fechar, tudo segue pela sala. */
const ICE=[{urls:'stun:stun.l.google.com:19302'}];
function fechaRtc(){const R=duNet&&duNet.rtc;if(!R)return;duNet.rtc=null;try{R.pc.close()}catch(e){}manda({rtc:null})}
const direto=()=>{const R=duNet&&duNet.rtc;return!!(R&&R.dc&&R.dc.readyState=='open'&&performance.now()-R.visto<1500)};
function canal(R,dc){
  R.dc=dc;
  dc.onopen=()=>{R.visto=performance.now();manda({rtc:null})};
  dc.onmessage=e=>{if(!duNet||duNet.rtc!==R)return;let m;try{m=JSON.parse(e.data)}catch(x){return}
    R.visto=performance.now();
    if(duNet.role=='h'){if(m&&m.q>R.q){R.q=m.q;R.in=m}}else aplicaNova(m)};
}
/* espera juntar os endereços (ou 2 s) para mandar tudo numa mensagem só */
const juntou=pc=>new Promise(ok=>{if(pc.iceGatheringState=='complete')return ok();pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState=='complete')ok()};setTimeout(ok,2000)});
async function ligaDireto(peer,oferta){
  fechaRtc();
  if(NO_CLAUDE||!window.RTCPeerConnection)return;
  const pc=new RTCPeerConnection({iceServers:ICE}),R=duNet.rtc={pc,peer,oferta,dc:null,visto:0,q:0,in:null},N=duNet;
  try{
    if(oferta){pc.ondatachannel=e=>canal(R,e.channel);await pc.setRemoteDescription({type:'offer',sdp:oferta})}
    else canal(R,pc.createDataChannel('jogo',{ordered:false,maxRetransmits:0})); /* pacote perdido não segura os seguintes */
    await pc.setLocalDescription(await(oferta?pc.createAnswer():pc.createOffer()));
    await juntou(pc);
    if(duNet===N&&N.rtc===R)manda({rtc:{para:peer,sdp:pc.localDescription.sdp}});
  }catch(e){}
}
const mandaDireto=m=>{const d=duNet.rtc&&duNet.rtc.dc;if(d&&d.readyState=='open'&&d.bufferedAmount<16000){d.send(JSON.stringify(m));return true}return false};

/* ----- foto da partida ----- */
let partida=0,vAtual=null;
function foto(){
  if(V!==vAtual){vAtual=V;partida++}
  const st={m:partida,q:quadro,ds:dsOn()?dsFoto():0,mp:duMap,p:duPick.slice(),g:duNet.p2,sc:V.score,ch:V.champion,ov:V.over,it:V.intro,
    f:V.f.map(a=>[...CAMPOS.map(k=>r2(a[k])),a.c.face,ARMAS.indexOf(a.weapon),Object.keys(MBIT).reduce((n,m)=>n|(a.lost[m]?MBIT[m]:0),0)]),
    i:V.items.slice(0,5).map(o=>[ARMAS.indexOf(o.k),r2(o.x),r2(o.y),r2(o.landed)]),
    k:V.knives.slice(0,4).map(o=>[ARMAS.indexOf(o.k),r2(o.x),r2(o.y),r2(o.rot),r2(o.stuck),o.who]),
    h:V.shots.slice(0,10).map(o=>[r2(o.x),r2(o.y),r2(o.vx),r2(o.vy),r2(o.k=='shotgun')]),
    n:V.nades.slice(0,4).map(o=>[r2(o.x),r2(o.y),r2(o.vx),o.t]),
    e:evs.filter(v=>quadro-v.f<20).map(v=>v.e).slice(-70)};
  while(JSON.stringify(st).length>3500&&st.e.length)st.e.shift();
  return st;
}
function aplica(st){
  if(!st||!Array.isArray(st.f)||st.f.length!=2||!Array.isArray(st.p))return;
  const N=duNet;
  const mapa=['porto','abate','ponte','elevador','anel','cruz'].includes(st.mp)?st.mp:'floresta';
  if(mapa!==duMap){duMap=mapa;N.partida=null}
  if(st.m!==N.partida){
    N.partida=st.m;duPick[0]=charOk(st.p[0]);duPick[1]=charOk(st.p[1]);duNewMatch();
    N.visto=Math.max(0,...(st.e||[]).map(e=>e[0]));
  }
  N.p2=st.g;V.score=st.sc;V.champion=st.ch;V.over=st.ov;V.intro=st.it;
  st.f.forEach((d,i)=>{
    let a=V.f[i];const o={};CAMPOS.forEach((k,j)=>o[k]=d[j]);
    const n=CAMPOS.length,face=d[n]<0?-1:1,arma=ARMAS[d[n+1]]||'blade',bits=d[n+2]|0;
    const voltou=a.out>0&&!o.out,inteiro=Object.keys(MBIT).some(m=>a.lost[m]&&!(bits&MBIT[m]));
    if(voltou||inteiro&&!dsOn()){a=V.f[i]=duFighter(i);a.tx=undefined}
    else if(inteiro)for(const m in MBIT)if(a.lost[m]&&!(bits&MBIT[m]))dsCola(a,m);
    for(const m in MBIT)if(bits&MBIT[m]&&!a.lost[m])duLose(a,m,0);
    const novo=a.tx===undefined||Math.abs(o.x-a.x)>70||Math.abs(o.y-a.y)>70;
    a.tx=num(o.x);a.ty=num(o.y);if(novo){a.x=a.tx;a.y=a.ty}
    delete o.x;delete o.y;Object.assign(a,o);
    for(const k of ['air','duck','block','dashGuard','hasBlade'])a[k]=!!a[k];
    if(typeof a.aim!='number')a.aim=null;
    a.c.face=face;a.weapon=arma;
  });
  V.items=(st.i||[]).map(([k,x,y,l])=>({k:ARMAS[k],x,y,landed:!!l,life:999}));
  V.knives=(st.k||[]).map(([k,x,y,rot,s,who])=>({k:ARMAS[k],x,y,rot,stuck:!!s,who:who?1:0,live:false}));
  V.shots=(st.h||[]).map(([x,y,vx,vy,e])=>({x,y,vx,vy,k:e?'shotgun':'pistol'}));
  V.nades=(st.n||[]).map(([x,y,vx,t])=>({x,y,vx,t}));
  if(dsOn())dsAplica(st.ds);
  for(const e of st.e||[])if(e[0]>N.visto){N.visto=e[0];repete(e)}
}

/* a foto pode chegar pelos dois caminhos: só vale a mais nova */
function aplicaNova(st){
  const N=duNet;if(!st||!(st.m>=(N.partida||0))||st.m===N.partida&&!(st.q>N.q))return;
  N.q=st.q;aplica(st);
}

/* ----- dono da sala ----- */
function aplicaControles(p){
  const P=duPad[1],N=duNet,c=direto()&&N.rtc.in||p.presence.in;if(!c)return;
  if(c.q<N.qin)return;N.qin=c.q;
  const h=c.h|0;
  ['left','right','jump','duck','hit','block','dash','toss','mouse'].forEach((k,i)=>P[k]=!!(h>>i&1));
  const n=Array.isArray(c.n)?c.n:[];
  if(N.cont)['jump','hit','block','dash','toss'].forEach((k,i)=>{if(n[i]>N.cont[i])P[k+'Tap']=true});
  if(N.cont&&n[5]>N.cont[5])duAim2.click=true;
  N.cont=n.slice();
  duAim2.on=Array.isArray(c.a);if(duAim2.on){duAim2.x=num(c.a[0]);duAim2.y=num(c.a[1])}
  duAim2.guard=!!c.g;
}
function limpaRemoto(){for(const k in duPad[1])duPad[1][k]=false;Object.assign(duAim2,{on:false,click:false,guard:false});duNet.cont=null;duNet.qin=0}
function donoUpdate(){
  const N=duNet,fila=daSala(N.code,'j').sort((a,b)=>num(a.presence.t)-num(b.presence.t)||(a.peer<b.peer?-1:1));
  const rival=fila.find(p=>p.peer===N.p2)||fila[0];
  quadro++;
  if(!rival){
    if(N.p2){N.p2=null;fechaRtc();limpaRemoto();netAviso='O adversário saiu. Esperando outro.';duNewMatch()}
    V.intro=70;
  }else{
    const c=charOk(rival.presence.c);
    if(rival.peer!==N.p2){N.p2=rival.peer;fechaRtc();limpaRemoto();netAviso='';duPick[1]=c;duNewMatch()}
    else if(c!==duPick[1]){duPick[1]=c;duNewMatch()}
    const pedido=rival.presence.rtc,me=eu();
    if(pedido&&me&&pedido.para===me.peer&&(!N.rtc||N.rtc.oferta!==pedido.sdp))ligaDireto(rival.peer,pedido.sdp);
    aplicaControles(rival);
    const antes=new Set(V.sparks),booms=new Set(fx),msgs=new Set(V.msgs),jogo=V;
    gravando=true;duUpdate();
    if(V===jogo){
      for(const s of V.sparks)if(!antes.has(s))grava('k',r2(s.x),r2(s.y),r2(s.big));
      for(const e of fx)if(e.boom&&!booms.has(e))grava('e',r2(e.px),r2(e.py));
      for(const m of V.msgs)if(!msgs.has(m)&&m.s=='TONTO!')grava('m',r2(m.x),r2(m.y),TAGS.indexOf(m.c));
    }
    gravando=false;
  }
  /* direto vai mais vezes; a sala só recebe a foto se precisar (sem ligação direta ou com plateia) */
  const d=direto(),sala=!d||daSala(N.code,'w').length>0;
  if(d&&quadro%2==0)mandaDireto(foto());
  if(sala&&quadro%3==0)manda({st:foto()});
}

/* ----- quem entrou ou está assistindo ----- */
const cont=[0,0,0,0,0,0];
function mandaControles(){
  const P=duPad[0],N=duNet;
  ['jump','hit','block','dash','toss'].forEach((k,i)=>{if(P[k+'Tap']){cont[i]++;P[k+'Tap']=false}});
  if(duAim.click){cont[5]++;duAim.click=false}
  const h=['left','right','jump','duck','hit','block','dash','toss','mouse'].reduce((n,k,i)=>n|(P[k]?1<<i:0),0);
  const c={h,n:cont.slice(),a:duAim.on?[Math.round(duAim.x),Math.round(duAim.y)]:null,g:duAim.guard?1:0},s=JSON.stringify(c),mudou=s!==N.enviado;
  N.enviado=s;c.q=++N.qout;
  /* direto: repete de vez em quando, porque pacote pode se perder */
  if((mudou||N.qout%4==0)&&mandaDireto(c)&&direto())return;
  if(mudou||N.porSala!==!direto()&&!direto())manda({in:c});
  N.porSala=!direto();
}
function visitaUpdate(){
  const N=duNet,dono=daSala(N.code,'h')[0];
  if(!dono){if(++N.semDono>240){sair('O dono da sala saiu.');salaAbre('inicio')}return}
  N.semDono=0;
  aplicaNova(dono.presence.st);
  if(duAim.on)[duAim.x,duAim.y]=arWorld(duAim.sx,duAim.sy);
  const me=eu();
  if(N.role=='j'&&me&&N.p2===me.peer){
    const r=dono.presence.rtc,R=N.rtc;
    if(!R||R.peer!==dono.peer)ligaDireto(dono.peer);
    else if(r&&r.para===me.peer&&R.pc.signalingState=='have-local-offer')R.pc.setRemoteDescription({type:'answer',sdp:r.sdp}).catch(()=>{});
    mandaControles();
  }
  frame++;V.t++;
  for(const a of V.f){
    if(a.out)continue;
    for(const k of DESCE)if(a[k]>0)a[k]--;
    if(a.tx!==undefined){a.x+=(a.tx-a.x)*.45;a.y+=(a.ty-a.y)*.45}
    a.anim++;duPose(a);
  }
  duStepGibs();fxStep();
  for(let i=V.dust.length-1;i>=0;i--){const d=V.dust[i];d.x+=d.vx;d.y+=d.vy;d.vx*=.92;d.vy*=.92;if(--d.t<=0)V.dust.splice(i,1)}
  for(let i=V.sparks.length-1;i>=0;i--)if(--V.sparks[i].t<=0)V.sparks.splice(i,1);
  for(let i=fx.length-1;i>=0;i--)if(--fx[i].t<=0)fx.splice(i,1);
  arDrops();
  if(shake>0)shake*=.85;
  arCamera();
}

function netUpdate(){const antes=netStatus();if(duNet.role=='h')donoUpdate();else visitaUpdate();if(duNet&&netStatus()!==antes)netUi()}
function netDraw(){
  duDraw();
  if(!duNet)return;
  const txt=(t,y,s,c)=>{g.font=`bold ${s}px monospace`;g.textAlign='center';g.fillStyle='#14161b';g.fillText(t,W/2+1,y+1);g.fillStyle=c;g.fillText(t,W/2,y);g.textAlign='left'};
  if(duNet.role=='h'&&!duNet.p2){g.fillStyle='rgba(10,10,16,.55)';g.fillRect(0,86,W,62);txt('SALA '+duNet.code,112,22,'#ffd479');txt('Esperando adversário...',134,10,'#fff')}
  else if(assistindo())txt('ASSISTINDO  •  SALA '+duNet.code,H-8,9,'#fff');
  else if(!NO_CLAUDE)txt(direto()?'CONEXÃO DIRETA':'PELO SERVIDOR',H-5,7,direto()?'#9be28a':'#ffd479');
}

/* ----- entrar e sair ----- */
const assistindo=()=>{const me=eu();return!!duNet&&duNet.role!='h'&&!(duNet.role=='j'&&(!duNet.p2||me&&duNet.p2===me.peer))};
function netStatus(){
  if(!duNet)return'';
  if(duNet.role=='h')return duNet.p2?'Sala '+duNet.code+': partida em andamento. '+daSala(duNet.code,'w').length+' assistindo.':'Sala '+duNet.code+' criada. Passe este código para o adversário.';
  if(assistindo())return'Sala '+duNet.code+': você está assistindo.'+(duNet.role=='j'?' Se uma vaga abrir, você entra.':'');
  return'Sala '+duNet.code+': você é o AZUL.';
}
function entrar(role,code){
  for(const k in duPad[0])duPad[0][k]=false;
  duNet={role,code,char:duPick[0],p2:null,cont:null,semDono:0,partida:null,visto:0,q:0,qin:0,qout:0,rtc:null};
  duCpu=false;netAviso='';partida+=1;
  if(role=='h')manda({s:code,r:'h',c:duNet.char,st:null,t:null,in:null,rtc:null});
  else manda({s:code,r:role,c:duNet.char,t:Date.now(),st:null,in:null,rtc:null});
  update=netUpdate;draw=netDraw;duNewMatch();
}
function sair(aviso=''){
  if(duNet&&duNet.role=='h')limpaRemoto();
  fechaRtc();
  duNet=null;netAviso=aviso;duCpu=true;manda({s:null,r:null,c:null,t:null,st:null,in:null,rtc:null});
  update=duUpdate;draw=duDraw;duNewMatch();
}
const criar=()=>{const L='ABCDEFGHJKLMNPRSTUVXZ';entrar('h',[0,1,2,3].map(()=>pick([...L])).join(''))};
function netPickChar(n){
  duNet.char=n;manda({c:n});
  if(duNet.role=='h'){duPick[0]=n;duNewMatch()}else duUi();
}

/* ----- painel ----- */
const salasAbertas=()=>netPeers.filter(p=>!p.sameTab&&p.presence.r=='h'&&/^[A-Z]{4}$/.test(p.presence.s)).map(p=>({code:p.presence.s,c:charOk(p.presence.c),cheia:daSala(p.presence.s,'j').length>0}));
function netUi(){
  const box=DU('net');if(!box)return;
  const salas=duNet?[]:salasAbertas();
  DU('duelo').classList.toggle('online',!!duNet);salaAtualiza();
  const msg=duNet?netStatus()+(netAviso?' '+netAviso:''):room===undefined?'Online: conectando...':room===null?SEM_ONLINE:netAviso||(salas.length?'Salas abertas:':'Online: nenhuma sala aberta.');
  /* quem assiste não tem controles (o resto do duelo pode reexibir, então vale a cada quadro) */
  DU('dpad0').hidden=DU('dsel0').hidden=assistindo();
  const sig=JSON.stringify([msg,salas,!!duNet,!!room,duNet&&duNet.role,assistindo()]);
  if(sig===netSig)return;netSig=sig;
  box.textContent='';
  const btn=(t,f,cls)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{b.blur();audio();f()};if(cls)b.className=cls;box.append(b);return b};
  const fala=document.createElement('span');fala.textContent=msg;
  if(duNet){box.append(fala);btn('Sair da sala',()=>{sair();salaAbre('inicio')})}
  else{btn('Pausa',()=>salaPausar(),'next')}
  /* o que só vale fora do online ou só para o dono */
  DU('dcpu').hidden=DU('dtwo').hidden=!!duNet;
  DU('dnew').hidden=DU('maps').hidden=!!duNet&&duNet.role!='h';
}

/* ----- conexão: no claude.ai usa o "room" da página; hospedado por conta própria, o server.js (mesma ideia) ----- */
const NO_CLAUDE=!!(window.claude&&window.claude.use);
const SEM_ONLINE=NO_CLAUDE?'Online indisponível aqui. Abra o link logado no claude.ai, com convite do dono do jogo.':'Sem conexão com o servidor do jogo. Tentando de novo…';
function salaServidor(){
  return new Promise(ok=>{
    if(!/^https?:$/.test(location.protocol))return ok(null);
    const ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws'),outros=new Map();
    let eu=null,meu={},ouve=null,caiu=null;
    const avisa=()=>{if(ouve&&eu)ouve({peers:[{peer:eu,presence:meu,sameTab:true},...[...outros].map(([peer,presence])=>({peer,presence,sameTab:false}))]})};
    const r={presence(patch){const n={...meu};for(const k in patch){if(patch[k]===null)delete n[k];else n[k]=patch[k]}meu=n;
        if(ws.readyState==1)ws.send(JSON.stringify(n));avisa();return Promise.resolve()},
      onPeers(f,erro){ouve=f;caiu=erro;setTimeout(avisa,0)}};
    ws.onmessage=e=>{const m=JSON.parse(e.data);
      if(m.voce){eu=m.voce;for(const [id,p] of m.todos)outros.set(id,p);ok(r)}
      else if(m.saiu)outros.delete(m.id);else outros.set(m.id,m.p);
      avisa()};
    ws.onclose=()=>{if(eu){if(caiu)caiu();setTimeout(liga,3000)}else{ok(null);setTimeout(liga,5000)}};
  });
}
async function liga(){
  try{room=NO_CLAUDE?await window.claude.use('room'):await salaServidor()}catch(e){room=null}
  if(room)room.onPeers(c=>{netPeers=c.peers;netUi()},()=>{room=null;netPeers=[];if(duNet){sair('A conexão online caiu.');salaAbre('inicio')}netUi()});
  netUi();
}
liga();

/* o jogo agora é só o duelo */
startDuel();
salaAbre('inicio');
