// Servidor en línea de Laberinto Arcano: sirve el juego y reparte el estado de cada sala (máx. 5 por sala).
const http=require('http'),fs=require('fs'),path=require('path');const {WebSocketServer}=require('ws');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('<!--WS-->','<script>window.LAB_WS=true</script>');
const RFILE=path.join(__dirname,'ranking.json');let RANK={solo:[],duo:[],trio:[],grupo:[]};try{Object.assign(RANK,JSON.parse(fs.readFileSync(RFILE,'utf8')))}catch(e){}
let rT=null;const saveR=()=>{clearTimeout(rT);rT=setTimeout(()=>fs.writeFile(RFILE,JSON.stringify(RANK),()=>{}),1000)};
function addRank(b){if(!b||typeof b.id!=='string'||!Array.isArray(b.names))return;const names=b.names.filter(n=>typeof n==='string').map(n=>n.replace(/[\u0000-\u001f<>]/g,'').slice(0,12)).filter(Boolean).slice(0,5);if(!names.length)return;
  const lvl=Math.max(1,Math.min(999,b.lvl|0)),pf=Math.max(1,Math.min(5,b.pf|0)),resets=Math.max(0,Math.min(9999,b.resets|0)),ms=Math.max(0,Math.min(864e5,b.ms|0)),id=b.id.slice(0,60);
  const mode=names.length===1?'solo':names.length===2?'duo':names.length===3?'trio':'grupo',L=RANK[mode];const old=L.find(e=>e.id===id);
  if(old){const better=lvl>old.lvl||(lvl===old.lvl&&pf>(old.pf||1));Object.assign(old,{names,lvl:Math.max(old.lvl,lvl),pf:better?pf:(old.pf||1),resets,ms,at:Date.now()})}else L.push({id,names,lvl,pf,resets,ms,at:Date.now()});
  L.sort((a,b)=>b.lvl-a.lvl||(b.pf||1)-(a.pf||1)||a.resets-b.resets||a.ms-b.ms);L.length=Math.min(L.length,50);saveR()}
const srv=http.createServer((q,r)=>{
  if(q.url==='/ranking'){r.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify(RANK));return}
  if(q.url==='/rank'&&q.method==='POST'){let d='';q.on('data',c=>{d+=c;if(d.length>4000)q.destroy()});q.on('end',()=>{try{addRank(JSON.parse(d))}catch(e){}r.writeHead(204);r.end()});return}
  r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(html)});
const wss=new WebSocketServer({server:srv,maxPayload:8192});const rooms=new Map();let seq=0;
function flush(n){const room=rooms.get(n);if(!room)return;room.t=null;const msg=JSON.stringify({t:'peers',list:[...room.m].map(c=>({id:c.id,s:c.s}))});for(const c of room.m)if(c.readyState===1)c.send(msg)}
function dirty(n){const room=rooms.get(n);if(room&&!room.t)room.t=setTimeout(()=>flush(n),50)}
wss.on('connection',c=>{c.id=String(++seq).padStart(9,'0');c.s={};c.send(JSON.stringify({t:'you',id:c.id}));
  c.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}
    if(m.t==='join'&&!c.room&&typeof m.room==='string'&&/^[a-z0-9-]{1,40}$/.test(m.room)){c.room=m.room;if(!rooms.has(c.room))rooms.set(c.room,{m:new Set(),t:null});rooms.get(c.room).m.add(c);dirty(c.room)}
    else if(m.t==='p'&&c.room&&m.s&&typeof m.s==='object'){c.s=m.s;dirty(c.room)}});
  c.on('close',()=>{if(!c.room)return;const room=rooms.get(c.room);room.m.delete(c);if(!room.m.size){clearTimeout(room.t);rooms.delete(c.room)}else dirty(c.room)})});
srv.listen(process.env.PORT||3000,()=>console.log('Laberinto Arcano en el puerto',process.env.PORT||3000));
