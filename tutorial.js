"use strict";
/* ----- opções (ficam neste navegador) e tutorial jogável: arrancar, jogar, agarrar e recuperar ----- */
const OPCOES={tremor:true,dicas:true};
try{Object.assign(OPCOES,JSON.parse(localStorage.getItem('dismembered.opcoes'))||{})}catch(e){}
function poeOpcao(k,v){OPCOES[k]=v;try{localStorage.setItem('dismembered.opcoes',JSON.stringify(OPCOES))}catch(e){}}

let tut=null;
const tutAtivo=()=>!!tut&&tut.V===V&&!duNet;
const tutTecla=a=>Object.keys(KEYS[0]).filter(c=>KEYS[0][c]==a).map(salaTecla)[0]||'—';
function tutComeca(){
  duMap='abate';duCpu=true;salaPausa=false;salaFecha();audio();duNewMatch();
  V.intro=0;V.drop=1e9;const[a,o]=V.f;a.x=120;o.x=30;a.y=o.y=DS_POCO.y;a.c.face=-1;o.c.face=1; /* os golpes empurram para a parede, não para o poço */
  tut={V,n:1,golpes:0,doi:0,peca:null,moido:0,pronto:0};
}
/* tira o membro m de quem for, e devolve o pedaço que caiu */
function tutArranca(a,m){if(a.lost[m])return null;const antes=V.gibs.length;duLose(a,m,0);duDrop(a);return V.gibs.length>antes?V.gibs[V.gibs.length-1]:null}
function tutPasso(){
  if(!tutAtivo())return;
  const[a,o]=V.f;V.drop=1e9;V.score=[0,0];
  const vai=n=>{tut.n=n;tut.golpes=0;duSom('pegar')};
  if(tut.n==1){
    if(o.hurt>tut.doi)tut.golpes++;
    if(tut.golpes>=3&&!dsPerdidos(o))tutArranca(o,'armF');
    if(dsPerdidos(o))vai(2);
  }else if(tut.n==2){
    if(a.carga&&a.carga.who==1){tut.peca=a.carga;vai(3)}else if(!dsPerdidos(o))vai(1);
    else if(!V.gibs.some(G=>G.who==1)){ /* o pedaço caiu no poço antes da hora: arranca outro e deixa do lado do jogador */
      const G=tutArranca(o,['armF','armB','legF','legB'].find(m=>!o.lost[m])||'armF');
      if(G){const dx=clamp(a.x+(a.x<240?-40:40),DS_X0+20,DS_X1-20)-G.pts[1].x,dy=DS_POCO.y-6-G.pts[1].y;for(const p of G.pts){p.x+=dx;p.ox+=dx;p.y+=dy;p.oy+=dy}}}
  }else if(tut.n==3){
    if(a.carga!==tut.peca&&!V.gibs.includes(tut.peca)){
      if(!dsPerdidos(o))vai(1);
      else{ /* sem as pernas ele não levanta: dá para agarrar */
        for(const m of ['legF','legB']){const G=tutArranca(o,m);if(G)V.gibs.splice(V.gibs.indexOf(G),1)}
        o.x=clamp(a.x<240?110:370,DS_X0+40,DS_X1-40);o.y=DS_POCO.y;o.air=false;o.kx=0;vai(4)}}
  }else if(tut.n==4||tut.n==5){
    if((o.moido||0)>tut.moido){tut.espera=(tut.espera||0)+1;
      if(tut.espera>60){const G=tutArranca(a,a.lost.armF?'armB':'armF');
        if(G){const lado=a.x<240?-1:1,x=clamp(a.x+lado*80,DS_X0+30,DS_X1-30),dx=x-G.pts[1].x,dy=DS_POCO.y-6-G.pts[1].y;for(const p of G.pts){p.x+=dx;p.ox+=dx;p.y+=dy;p.oy+=dy}}
        tut.peca=G;vai(6)}}
    else if(tut.n==4&&a.leva)vai(5);else if(tut.n==5&&!a.leva&&!o.hitstun)vai(4);
  }else if(tut.n==6){
    if(!dsPerdidos(a))vai(7);else if(tut.peca&&a.carga!==tut.peca&&!V.gibs.includes(tut.peca))tut.peca=tutArranca(a,a.lost.armF?'armB':'armF');
  }else if(tut.n==7&&++tut.pronto>260){tut=null;salaPausa=false;salaAbre('inicio');return}
  if(tut){tut.doi=o.hurt;if(tut.n<4)tut.moido=o.moido||0}
}
function tutDesenha(){
  const E=tutTecla('toss'),F=tutTecla('hit');
  const[t,d]=[
    ['ARRANQUE UM MEMBRO DELE','Chegue perto e ataque: '+F+', clique ou X no controle.'],
    ['PEGUE O PEDAÇO','Passe por cima dele: vai direto para a sua mão.'],
    ['JOGUE NO TRITURADOR','Perto do triturador, mire nele e aperte '+E+' (B no controle).'],
    ['AGARRE O ADVERSÁRIO','Ele ficou sem as pernas. Encoste nele e aperte '+E+' (B).'],
    ['JOGUE ELE NO TRITURADOR','Leve até o triturador, mire nele e aperte '+E+' (B).'],
    ['RECUPERE O SEU BRAÇO','Arrancaram o seu! É só passar por cima que ele volta.'],
    ['PRONTO!','É isso. Agora é com você.']][tut.n-1];
  g.textAlign='center';g.fillStyle='rgba(12,13,16,.86)';g.fillRect(92,50,296,33);g.strokeStyle='#e8b04a';g.lineWidth=1;g.strokeRect(92.5,50.5,295,32);
  g.font='bold 9px monospace';g.fillStyle='#ffd479';g.fillText((tut.n<7?tut.n+'/6  ':'')+t,240,63);
  g.font='7px monospace';g.fillStyle='#e8ddc4';g.fillText(d,240,76);g.textAlign='left';
}
