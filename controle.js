"use strict";
/* ----- controle (gamepad): joga e navega nas telas. Teclado e mouse continuam valendo -----
   Botões no padrão Xbox: A pula, X ou RT ataca, B joga/agarra (o E), LB ou RB defende, Y ou LT dá dash.
   Em "2 jogadores": com um controle só, ele é do Jogador 2 (o 1 fica no teclado); com dois, um para cada. */
const CT_BOTOES={jump:[0],hit:[2,7],toss:[1],block:[4,5],dash:[3,6]};
const ctAntes=new Map(); /* o que cada controle segurava no quadro anterior */

const ctLe=p=>{
  const b=n=>!!p.buttons[n]&&(p.buttons[n].pressed||p.buttons[n].value>.35),x=p.axes[0]||0,y=p.axes[1]||0;
  const s={left:b(14)||x<-.4,right:b(15)||x>.4,up:b(12)||y<-.6,duck:b(13)||y>.6,start:b(9),menu:b(8),ok:b(0),volta:b(1),ax:p.axes[2]||0,ay:p.axes[3]||0};
  for(const a in CT_BOTOES)s[a]=CT_BOTOES[a].some(b);
  return s;
};
/* só mexe no boneco quando algo muda no controle, para não apagar o que o teclado está segurando */
function ctManda(j,s,antes){
  for(const a of ['left','right','duck',...Object.keys(CT_BOTOES)])if(!!s[a]!=!!antes[a]){duPad[j][a]=!!s[a];if(s[a])duTap(j,a,{repeat:false})}
}
const ctSolta=id=>{const a=ctAntes.get(id);if(a&&a.j!==undefined){ctManda(a.j,{},a);if(a.mirando)(a.j?duAim2:duAim).on=false}ctAntes.delete(id)};

/* alavanca direita mira; solta, volta a mirar para onde o boneco olha */
function ctMira(j,s,antes){
  const M=j?duAim2:duAim,a=V&&V.f[j];
  if(!a||duNet&&j)return false;
  const forca=Math.hypot(s.ax,s.ay);
  if(forca>.35){
    M.on=true;M.x=a.x+s.ax/forca*90;M.y=duShoulder(a)+s.ay/forca*90;
    if(!j){const [sx,sy]=duStage?arScreen(M.x,M.y):[M.x,M.y];M.sx=sx;M.sy=sy}
    return true;
  }
  if(antes.mirando||!j&&CT_USADOS.some(k=>s[k]&&!antes[k]))M.on=false; /* o mouse parado não fica mandando na mira */
  return false;
}
const CT_USADOS=['left','right','duck',...Object.keys(CT_BOTOES)];

/* ----- telas: direcional escolhe o botão, A aperta, B volta ----- */
function ctTela(s,antes){
  const novo=k=>s[k]&&!antes[k];
  if(novo('start')){const ouro=salaEl.querySelectorAll('button.ouro:not(:disabled)');if(ouro.length==1)ouro[0].click();return} /* atalho para "Jogar" */
  if(!['left','right','up','duck','ok','volta'].some(novo))return;
  if(novo('volta')){if(salaTipo!='inicio')salaAbre('inicio');return}
  const bs=[...salaEl.querySelectorAll('button:not(:disabled)')].filter(b=>b.offsetParent),atual=bs.includes(document.activeElement)?document.activeElement:salaEl.querySelector('button.foco');
  const foca=b=>{for(const o of salaEl.querySelectorAll('button.foco'))o.classList.remove('foco');b.classList.add('foco');b.focus()};
  if(!bs.length)return;
  if(!atual||!bs.includes(atual)){foca(bs[0]);return}
  if(novo('ok')){atual.click();return}
  if(!atual.classList.contains('foco')){foca(atual);return} /* primeiro toque só mostra onde está */
  const dx=novo('left')?-1:novo('right')?1:0,dy=novo('up')?-1:novo('duck')?1:0,c=b=>{const r=b.getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]};
  const [x,y]=c(atual);let melhor=null,nota=1e9;
  for(const b of bs){if(b==atual)continue;const [u,v]=c(b),frente=(u-x)*dx+(v-y)*dy,lado=Math.abs((u-x)*dy)+Math.abs((v-y)*dx);
    if(frente>4&&frente+lado*2.5<nota){nota=frente+lado*2.5;melhor=b}}
  if(melhor)foca(melhor);
}

function ctPasso(){
  const lista=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(p=>p&&p.connected);
  for(const id of [...ctAntes.keys()])if(!lista.some(p=>p.index===id))ctSolta(id);
  const dupla=!duCpu&&!duNet;
  lista.forEach((p,n)=>{
    const s=ctLe(p),antes=ctAntes.get(p.index)||{};
    const j=!dupla?0:lista.length==1?1:Math.min(n,1);
    if(salaEl){if(antes.j!==undefined)ctSolta(p.index);ctTela(s,antes);ctAntes.set(p.index,{...s,j:undefined});return}
    if(mode!='duelo'){ctAntes.set(p.index,{...s,j:undefined});return}
    if(!dupla&&n>0){ctAntes.set(p.index,{...s,j:undefined});return}
    if(antes.j!==undefined&&antes.j!==j){ctSolta(p.index);ctAntes.set(p.index,{...s,j:undefined});return}
    /* quem ainda estava apertando na tela anterior só vale depois de soltar (o A de "Jogar" não vira pulo) */
    const base=antes.j===undefined?{...antes,j}:antes;
    ctManda(j,s,base);
    const mirando=ctMira(j,s,base);
    if(s.start&&!antes.start&&V&&V.champion!==null&&!(duNet&&duNet.role!='h'))duNewMatch();
    if(s.menu&&!antes.menu&&!duNet){ctSolta(p.index);salaAbre('inicio')} /* online não: um toque sem querer sairia da sala */
    ctAntes.set(p.index,{...s,j,mirando});
    if(CT_USADOS.some(k=>s[k]&&!antes[k]))audio();
  });
}
(()=>{
  const css=document.createElement('style');
  css.textContent='#sala button.foco{outline:4px solid #fff;outline-offset:3px}';
  document.head.append(css);
  addEventListener('pointerdown',()=>{for(const b of document.querySelectorAll('#sala button.foco'))b.classList.remove('foco')},true);
  addEventListener('gamepaddisconnected',e=>ctSolta(e.gamepad.index));
  const roda=()=>{ctPasso();requestAnimationFrame(roda)};
  requestAnimationFrame(roda);
})();
