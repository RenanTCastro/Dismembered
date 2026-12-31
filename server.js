"use strict";
/* Servidor do Dismembered para hospedar fora do claude.ai (Render, etc.): entrega o jogo e repassa as salas online. */
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const {WebSocketServer}=require('ws');

/* só o jogo é servido: a página e os scripts que ela carrega */
const pagina=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const arquivos={};
for(const nome of ['index.html',...[...pagina.matchAll(/<script src="([\w.-]+\.js)"><\/script>/g)].map(m=>m[1])]){
  const dados=fs.readFileSync(path.join(__dirname,nome));
  arquivos['/'+nome]={dados,gz:zlib.gzipSync(dados),tipo:(nome.endsWith('.js')?'text/javascript':'text/html')+'; charset=utf-8'};
}
const site=http.createServer((req,res)=>{
  const url=req.url.split('?')[0],a=arquivos[url=='/'?'/index.html':url];
  if(!a){res.writeHead(404);res.end('não encontrado');return}
  const gz=/\bgzip\b/.test(req.headers['accept-encoding']||'');
  res.writeHead(200,{'Content-Type':a.tipo,'Cache-Control':'no-cache',...(gz?{'Content-Encoding':'gzip'}:{})});
  res.end(gz?a.gz:a.dados);
});

/* salas: cada jogador tem um estado; quando muda, os outros recebem */
const wss=new WebSocketServer({server:site,path:'/ws',maxPayload:8192});
const gente=new Map();
const manda=(ws,m)=>{if(ws.readyState==1&&ws.bufferedAmount<1e6)ws.send(JSON.stringify(m))};
/* conexão lenta não acumula fotos velhas da partida: pula, a próxima já substitui */
const todos=(menos,m)=>{const foto=m.p&&m.p.st;for(const ws of gente.keys())if(ws!==menos&&!(foto&&ws.bufferedAmount>16000))manda(ws,m)};
wss.on('connection',ws=>{
  if(gente.size>=60){ws.close(1013,'cheio');return}
  const eu={id:crypto.randomBytes(8).toString('hex'),p:{},vivo:true};
  manda(ws,{voce:eu.id,todos:[...gente.values()].map(o=>[o.id,o.p])});
  gente.set(ws,eu);todos(ws,{id:eu.id,p:eu.p});
  ws.on('message',d=>{let p;try{p=JSON.parse(d)}catch(e){return}
    if(!p||typeof p!='object'||Array.isArray(p))return;
    eu.p=p;todos(ws,{id:eu.id,p})});
  ws.on('pong',()=>{eu.vivo=true});
  ws.on('error',()=>{});
  ws.on('close',()=>{gente.delete(ws);todos(ws,{id:eu.id,saiu:true})});
});
setInterval(()=>{for(const [ws,o] of gente){if(!o.vivo){ws.terminate();continue}o.vivo=false;ws.ping()}},15000);

const porta=process.env.PORT||3000;
site.listen(porta,()=>console.log('Dismembered em http://localhost:'+porta));
