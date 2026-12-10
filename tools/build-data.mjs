// Builds app/data/<course>.json from iNaturalist, so visitors load one static file instead of calling the API.
// Usage: node tools/build-data.mjs [course ...] [--lists-only]
//   --lists-only  skip the per-species photo requests (fast; used for the venom audit CSV)
// Species: research-grade records only, subspecies folded into their species, most-observed first.
// Photos: up to 16 per species from research-grade observations with a Creative Commons licence or CC0,
// at most 2 per photographer, plus the iNaturalist taxon photo when it is CC-licensed.
// Photo results are cached in tools/cache/ so a re-run only fetches what's missing. About 1 request per second.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const ROOT=path.dirname(path.dirname(fileURLToPath(import.meta.url))),APP=path.join(ROOT,"app"),CACHE=path.join(ROOT,"tools","cache");
globalThis.window=globalThis;
for(const f of ["courses.js","venom.js","world.js","quiz-countries.js","ids.js"])(0,eval)(fs.readFileSync(path.join(APP,f),"utf8"));
const {SLITHER_COURSES:SNAKE_COURSES,SLITHER_SAL_COURSES:SAL_COURSES,SLITHER_VENOM:V,QUIZ_COUNTRIES:QC,WORLD_LIST,QUIZ_ROMAJI,QUIZ_PHOTO_BLOCK,SNAKE_ID}=globalThis;
const COURSES=[...SNAKE_COURSES,...(SAL_COURSES||[])];
const API="https://api.inaturalist.org/v1/";
const LIC="cc0,cc-by,cc-by-nc,cc-by-sa,cc-by-nd,cc-by-nc-sa,cc-by-nc-nd";
const args=process.argv.slice(2),listsOnly=args.includes("--lists-only"),want=args.filter(a=>!a.startsWith("--"));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
let last=0;
async function get(u){
 for(let i=0;;i++){
  const wait=1000-(Date.now()-last);if(wait>0)await sleep(wait);last=Date.now();
  try{const r=await fetch(u,{headers:{"User-Agent":"slither-snake-app-builder"}});if(r.ok)return await r.json();if(r.status!==429&&r.status<500)throw new Error("HTTP "+r.status+" "+u)}
  catch(e){if(i>=4)throw e}
  await sleep(3000*(i+1));
 }
}
const ccOK=credit=>/some rights reserved|no rights reserved|\(CC/i.test(credit||"");
const med=u=>u.replace(/\/(square|small|thumb|large|original)\./,"/medium.");

async function taxa(ids,locale){
 const out={};
 for(let k=0;k<ids.length;k+=30){const r=await get(API+"taxa/"+ids.slice(k,k+30).join(",")+(locale?"?locale="+locale:""));r.results.forEach(t=>out[t.id]=t)}
 return out;
}
async function countryList(co){
 const q=QC[co.key]||{},locs=co.locale==="en"?["en"]:[co.locale,"en"];
 const base=`${API}observations/species_counts?place_id=${co.place}&taxon_id=${co.taxon||85553}&quality_grade=research&per_page=500&locale=`;
 const res=[];for(const l of locs)res.push(await get(base+l));
 const enRes=res[res.length-1],enName={};enRes.results.forEach(x=>enName[x.taxon.id]=x.taxon.preferred_common_name||"");
 // Fold subspecies (and other ranks below species) into their species.
 const sp={},parents=new Set();
 for(const x of res[0].results){
  const t=x.taxon;if(t.rank_level>10||!t.name.includes(" "))continue;
  if(t.rank==="species"){sp[t.id]=sp[t.id]||{t,count:0};sp[t.id].t=t;sp[t.id].count+=x.count}
  else{const pid=t.ancestor_ids[t.ancestor_ids.length-2];sp[pid]=sp[pid]||{t:null,count:0,child:t};sp[pid].count+=x.count;if(!sp[pid].t)parents.add(pid)}
 }
 if(parents.size){
  const loc=await taxa([...parents],co.locale),en=co.locale==="en"?loc:await taxa([...parents],"en");
  for(const id of parents){if(loc[id]){sp[id].t=loc[id];enName[id]=en[id]&&en[id].preferred_common_name||""}}
 }
 let list=Object.entries(sp).filter(([,x])=>x.t&&!(q.exclude||[]).includes(x.t.name)).map(([id,x])=>{
  const t=x.t,sci=t.name,sal=co.kind==="sal",grp=sal?"sal":V.groupOf(sci,t.ancestor_ids),fx=(q.fix||{})[sci];
  const en=cap((q.en||{})[sci]||enName[t.id]||"");
  let loc=co.locale==="en"?"":((q.local||{})[sci]||cap(t.preferred_common_name||""));
  if(loc===en||(co.locale==="ja"&&/^[A-Za-z]/.test(loc)))loc="";
  const first=loc.split(",")[0].trim();
  const dp=t.default_photo||(x.child&&x.child.default_photo);
  const intro=fx&&ccOK(fx[1])?[fx[0],fx[1]]:dp&&dp.license_code?[med(dp.medium_url||dp.url),dp.attribution]:null;
  return {sci,tid:t.id,en,loc,ro:co.locale==="ja"&&first?QUIZ_ROMAJI(first):"",grp,v:sal?V.salToxinOf(sci):V.venomOf(co.key,sci,grp,QC),f:(q.facts||{})[sci]||"",obs:x.count,ph:intro?[intro]:[],pid:dp&&dp.id};
 });
 if(q.lump){
  const L=q.lump,g=list.filter(s=>s.grp===L.grp);
  if(g.length>1)list=list.filter(s=>s.grp!==L.grp).concat([{sci:L.sci,tid:L.tid,en:L.en,loc:"",ro:"",grp:L.grp,v:"h",f:L.f,obs:g.reduce((a,s)=>a+s.obs,0),ph:g.flatMap(s=>s.ph).slice(0,4),lump:g.map(s=>s.tid)}]);
 }
 return list.sort((a,b)=>b.obs-a.obs);
}
async function worldList(){
 const by=await taxa(WORLD_LIST.map(r=>r[1]),"en"),out=[];
 for(const [sci,tid,en,range,v,f,reg] of WORLD_LIST){
  const t=by[tid];if(!t)continue;const dp=t.default_photo,fx=(QC.world.fix||{})[sci];
  const intro=fx&&ccOK(fx[1])?[fx[0],fx[1]]:dp&&dp.license_code?[med(dp.medium_url||dp.url),dp.attribution]:null;
  out.push({sci,tid,en,loc:"",ro:"",range,reg:(reg||"").split(",")[0],grp:V.groupOf(sci,t.ancestor_ids),v:v==="v"?"v":v==="m"?"m":"h",f:f||"",obs:t.observations_count||0,ph:intro?[intro]:[],pid:dp&&dp.id});
 }
 // Most-seen first within each region, then one region at a time so every unit spans several continents.
 const reg={};out.sort((a,b)=>b.obs-a.obs).forEach(s=>(reg[s.reg]=reg[s.reg]||[]).push(s));
 const R=Object.values(reg),mixed=[];for(let i=0;mixed.length<out.length;i++)for(const r of R)if(r[i])mixed.push(r[i]);
 return mixed;
}
async function photos(s,place,cache){
 const key=s.lump?"lump-"+s.tid:place+"-"+s.tid;
 if(cache[key])return cache[key];
 const pick=[],users={};
 const ids=s.lump?s.lump.join(","):s.tid;
 for(const pl of place?[place,null]:[null]){
  const r=await get(`${API}observations?taxon_id=${ids}&quality_grade=research&photo_license=${LIC}&photos=true&order_by=votes&per_page=60${pl?"&place_id="+pl:""}`);
  for(const o of r.results){
   const p=(o.photos||[]).find(p=>p.license_code&&!QUIZ_PHOTO_BLOCK.has(p.id));if(!p)continue;
   const u=o.user&&o.user.login||"?";if((users[u]||0)>=2||pick.some(x=>x[2]===p.id))continue;
   users[u]=(users[u]||0)+1;pick.push([med(p.url),p.attribution,p.id]);if(pick.length>=16)break;
  }
  if(pick.length>=8)break;
 }
 return cache[key]=pick;
}
fs.mkdirSync(path.join(APP,"data"),{recursive:true});fs.mkdirSync(CACHE,{recursive:true});
const audit=[];
for(const co of COURSES){
 if(want.length&&!want.includes(co.key))continue;
 console.log("Course",co.key);
 const list=co.key==="world"?await worldList():await countryList(co);
 list.forEach(s=>audit.push([co.key,s.sci,s.grp,s.v,s.en.replace(/,/g,";"),s.obs]));
 if(!listsOnly){
  const cf=path.join(CACHE,"photos-"+co.key+".json");let cache={};try{cache=JSON.parse(fs.readFileSync(cf,"utf8"))}catch(e){}
  let n=0;
  for(const s of list){
   const extra=await photos(s,co.place,cache);
   for(const p of extra)if(s.ph.length<16&&!s.ph.some(x=>x[0]===p[0])&&p[2]!==s.pid)s.ph.push([p[0],p[1]]);
   if(++n%20===0){fs.writeFileSync(cf,JSON.stringify(cache));console.log(`  ${n}/${list.length}`)}
  }
  fs.writeFileSync(cf,JSON.stringify(cache));
 }
 const kept=list.filter(s=>s.ph.length);
 kept.forEach(s=>{delete s.pid;delete s.lump});
 fs.writeFileSync(path.join(APP,"data",co.key+".json"),JSON.stringify({built:new Date().toISOString().slice(0,10),photos:!listsOnly,list:kept}));
 console.log(`  wrote ${kept.length} species (${list.length-kept.length} without a usable photo)`);
}
const af=path.join(ROOT,"tools","venom-audit.csv");
fs.writeFileSync(af,"course,sci,group,venom,english,records\n"+audit.map(r=>r.join(",")).join("\n"));
console.log("Audit table:",af);
