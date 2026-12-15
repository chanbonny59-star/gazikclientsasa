#!/usr/bin/env node
'use strict';
// GazikClient API starter. Put behind HTTPS reverse proxy before public deployment.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const PORT=Number(process.env.PORT||8787), HOST=process.env.HOST||'127.0.0.1';
const DATA=process.env.GAZIK_DATA_DIR||path.join(__dirname,'data');
fs.mkdirSync(DATA,{recursive:true});
const DB=path.join(DATA,'db.json');
const catalog=[
{id:'hat_classic',type:'hat',name:'Czapka klasyczna',icon:'🧢',rarity:'COMMON',color:'#b72d3b',price:0},
{id:'hat_crown',type:'hat',name:'Korona królewska',icon:'👑',rarity:'EPIC',color:'#b98a35',price:250},
{id:'hat_ninja',type:'hat',name:'Maska ninja',icon:'🥷',rarity:'RARE',color:'#56627e',price:120},
{id:'cape_red',type:'cape',name:'Peleryna Gazik Red',icon:'🧣',rarity:'RARE',color:'#e52d3e',price:150},
{id:'cape_shadow',type:'cape',name:'Peleryna Cienia',icon:'🌑',rarity:'EPIC',color:'#66527f',price:300},
{id:'cape_flame',type:'cape',name:'Peleryna Ognia',icon:'🔥',rarity:'LEGENDARY',color:'#d75b27',price:500},
{id:'pet_dragon',type:'pet',name:'Mały smok',icon:'🐉',rarity:'LEGENDARY',color:'#548b65',price:500},
{id:'pet_slime',type:'pet',name:'Slime',icon:'🟢',rarity:'COMMON',color:'#64a86c',price:0},
{id:'pet_bee',type:'pet',name:'Pszczółka',icon:'🐝',rarity:'RARE',color:'#c6a33d',price:100},
{id:'boots_neon',type:'boots',name:'Neonowe buty',icon:'👟',rarity:'RARE',color:'#398b9d',price:120},
{id:'boots_fire',type:'boots',name:'Ogniste buty',icon:'🥾',rarity:'EPIC',color:'#c85a31',price:250},
{id:'boots_diamond',type:'boots',name:'Diamentowe buty',icon:'💎',rarity:'LEGENDARY',color:'#4ba7ba',price:400}
];
function fresh(){return {users:[],tokens:{},friends:[],purchases:[]};}
function read(){try{return JSON.parse(fs.readFileSync(DB,'utf8'));}catch{return fresh();}}
function write(db){const t=DB+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,DB);}
function send(res,status,obj){const b=JSON.stringify(obj);res.writeHead(status,{'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(b),'access-control-allow-origin':'*','access-control-allow-headers':'content-type, authorization','access-control-allow-methods':'GET,POST,PUT,OPTIONS'});res.end(b);}
function hash(pass,salt){return crypto.scryptSync(pass,salt,64).toString('hex');}
function token(){return crypto.randomBytes(32).toString('hex');}
function auth(req,db){const t=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');const uid=db.tokens[t];return uid?db.users.find(u=>u.id===uid):null;}
function publicUser(u){return {id:u.id,username:u.username,minecraftName:u.minecraftName,equipment:u.equipment||{},owned:u.owned||['hat_classic','pet_slime'],coins:u.coins||0};}
async function body(req){let s='';for await(const c of req)s+=c;if(s.length>1e6)throw Error('Body too large');return s?JSON.parse(s):{};}
const server=http.createServer(async(req,res)=>{
 if(req.method==='OPTIONS')return send(res,204,{});
 try{
  const url=new URL(req.url,'http://localhost'), db=read(), p=url.pathname;
  if(req.method==='GET'&&p==='/health')return send(res,200,{ok:true,service:'gazikclient-api',version:1});
  if(req.method==='GET'&&p==='/v1/catalog')return send(res,200,{items:catalog});
  if(req.method==='GET'&&p.startsWith('/v1/player/')){
   const name=decodeURIComponent(p.slice('/v1/player/'.length)).toLowerCase();
   const u=db.users.find(x=>x.minecraftName.toLowerCase()===name);
   return send(res,200,{player:u?{minecraftName:u.minecraftName,equipment:u.equipment||{}}:{minecraftName:name,equipment:{}}});
  }
  if(req.method==='POST'&&p==='/v1/register'){
   const b=await body(req), username=String(b.username||'').trim(), password=String(b.password||''), mc=String(b.minecraftName||'').trim();
   if(!/^[A-Za-z0-9_]{3,16}$/.test(username)||password.length<10||!/^[A-Za-z0-9_]{3,16}$/.test(mc))return send(res,400,{error:'Nick konta i Minecraft: 3–16 znaków; hasło: minimum 10 znaków.'});
   if(db.users.some(u=>u.username.toLowerCase()===username.toLowerCase()||u.minecraftName.toLowerCase()===mc.toLowerCase()))return send(res,409,{error:'Konto lub nick Minecraft jest już zajęty.'});
   const salt=crypto.randomBytes(16).toString('hex'), u={id:crypto.randomUUID(),username,minecraftName:mc,salt,passwordHash:hash(password,salt),equipment:{},owned:['hat_classic','pet_slime'],coins:100,friends:[]};
   db.users.push(u);const t=token();db.tokens[t]=u.id;write(db);return send(res,201,{token:t,user:publicUser(u)});
  }
  if(req.method==='POST'&&p==='/v1/login'){
   const b=await body(req),u=db.users.find(x=>x.username.toLowerCase()===String(b.username||'').toLowerCase());
   if(!u||hash(String(b.password||''),u.salt)!==u.passwordHash)return send(res,401,{error:'Nieprawidłowy login lub hasło.'});
   const t=token();db.tokens[t]=u.id;write(db);return send(res,200,{token:t,user:publicUser(u)});
  }
  const u=auth(req,db);
  if(p==='/v1/me'||p.startsWith('/v1/me/')){
   if(!u)return send(res,401,{error:'Wymagane logowanie GazikClient.'});
   if(req.method==='GET'&&p==='/v1/me')return send(res,200,{user:publicUser(u)});
   if(req.method==='PUT'&&p==='/v1/me/equipment'){
    const b=await body(req), eq=b.equipment||{}, clean={};
    for(const [slot,id] of Object.entries(eq)){const item=catalog.find(x=>x.id===id&&x.type===slot);if(item&&(u.owned||[]).includes(id))clean[slot]=id;}
    u.equipment=clean;write(db);return send(res,200,{equipment:clean});
   }
   if(req.method==='GET'&&p==='/v1/me/friends')return send(res,200,{friends:(u.friends||[]).map(id=>publicUser(db.users.find(x=>x.id===id))).filter(Boolean)});
   if(req.method==='POST'&&p==='/v1/me/friends'){
    const b=await body(req),target=db.users.find(x=>x.minecraftName.toLowerCase()===String(b.minecraftName||'').toLowerCase());
    if(!target||target.id===u.id)return send(res,404,{error:'Nie znaleziono takiego konta.'});
    u.friends=u.friends||[];target.friends=target.friends||[];
    if(!u.friends.includes(target.id))u.friends.push(target.id);
    if(!target.friends.includes(u.id))target.friends.push(u.id);
    write(db);return send(res,200,{ok:true});
   }
  }
  if(req.method==='GET'&&p==='/v1/shop/catalog')return send(res,200,{items:catalog.map(({id,type,name,icon,rarity,color,price})=>({id,type,name,icon,rarity,color,price}))});
  if(req.method==='POST'&&p==='/v1/shop/purchase'){
   if(!u)return send(res,401,{error:'Zaloguj się do konta GazikClient.'});
   const b=await body(req),item=catalog.find(x=>x.id===b.itemId);
   if(!item)return send(res,404,{error:'Nie znaleziono kosmetyku.'});
   u.owned=u.owned||[];if(u.owned.includes(item.id))return send(res,200,{ok:true,alreadyOwned:true,user:publicUser(u)});
   if((u.coins||0)<item.price)return send(res,402,{error:'Za mało monet GazikClient.'});
   u.coins-=item.price;u.owned.push(item.id);db.purchases.push({id:crypto.randomUUID(),userId:u.id,itemId:item.id,at:new Date().toISOString()});write(db);
   return send(res,200,{ok:true,user:publicUser(u)});
  }
  return send(res,404,{error:'Endpoint not found.'});
 }catch(e){return send(res,400,{error:e.message||'Bad request'});}
});
server.listen(PORT,HOST,()=>console.log(`GazikClient API listening on http://${HOST}:${PORT}`));
