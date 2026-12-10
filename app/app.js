"use strict";
// Slither: a lesson-path app for learning to identify snakes, one country ("course") at a time.
// Species lists, names and photos load live from iNaturalist and are cached in this browser for a week.
// ID tips (ids.js), the world list (world.js) and the Costa Rica / Japan / Australia settings (quiz-countries.js)
// come from the Snake Quiz. All progress is stored in localStorage only.

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rnd=n=>Math.random()*n|0;
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[rnd(a.length)];
const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const QC=window.QUIZ_COUNTRIES||{},PHOTO_BLOCK=window.QUIZ_PHOTO_BLOCK||new Set(),IDS=window.SNAKE_ID||{};
const API="https://api.inaturalist.org/v1/";
const DATA_V=3,UNIT=5,HEART_MS=30*60e3,MAX_HEARTS=5,REFILL=350;

// ---------- courses ----------
// Snake courses first, then salamander courses (kind:"sal"); both kinds share every screen.
const COURSES=[...window.SLITHER_COURSES,...(window.SLITHER_SAL_COURSES||[])];
const course=k=>COURSES.find(c=>c.key===k);
// Wording for the open course: "snake(s)" or "salamander(s)".
const isSal=k=>(course(k)||{}).kind==="sal";
const ANI=pl=>isSal(S.course)?(pl?"salamanders":"salamander"):(pl?"snakes":"snake");
const cname=c=>c.short||c.name;
const flag=(c,big)=>c.cc?`<img class="flag${big?" big":""}" src="https://flagcdn.com/w160/${c.cc}.png" alt="${esc(c.name)} flag">`:`<span class="globe${big?" big":""}">🌍</span>`;

// ---------- snake groups and venom (rules live in venom.js, shared with the data build) ----------
const {groupOf,venomOf:venomRule}=window.SLITHER_VENOM;
const venomOf=(key,sci,grp)=>venomRule(key,sci,grp,QC);
const SUP={sal:"sal",viper:"viper",elapid:"elapid",sea:"elapid",boa:"boa",blind:"colubrid",dipsadine:"colubrid",colubrine:"colubrid",natricine:"colubrid",colubrid:"colubrid",atractaspid:"colubrid"};
const GROUP_NAME={sal:"Salamander",viper:"Viper",elapid:"Cobra, coral snake & kin",sea:"Sea snake",boa:"Boa or python",blind:"Blind snake",dipsadine:"Typical snake",colubrine:"Typical snake",natricine:"Water snake or keelback",colubrid:"Typical snake",atractaspid:"Burrowing snake"};
const VTXT={v:"Dangerously venomous",m:"Mild venom: not dangerous to people",h:"Harmless to people"};
// Salamander labels: "m" means toxic skin (newts), not venom.
const STXT={m:"Toxic skin: don't lick or handle",h:"Harmless to people"};
const vtxt=v=>isSal(S.course)?(STXT[v]||STXT.h):VTXT[v];

// ---------- data loading ----------
// First choice: app/data/<course>.json, built by tools/build-data.mjs (research-grade species, CC-licensed field photos).
// If that file is missing, the course loads live from iNaturalist and is cached in this browser for a week.
async function getJSON(u,tries=3){
 for(let i=0;;i++){
  try{const r=await fetch(u);if(r.status===429)throw new Error("busy");if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}
  catch(e){if(i>=tries-1)throw e;await sleep(1200*(i+1))}
 }
}
const DATA={};
const dkey=k=>"slither-data-"+k;
async function loadCourse(key,onProgress){
 if(DATA[key])return DATA[key];
 try{
  const r=await fetch("data/"+key+".json");
  if(r.ok){const d=await r.json();if(d.photos&&d.list&&d.list.length){d.list.forEach(s=>s.ex=1);d.list.static=true;return DATA[key]=d.list}}
 }catch(e){}
 try{const c=JSON.parse(localStorage.getItem(dkey(key)));if(c&&c.v===DATA_V&&Date.now()-c.t<7*864e5)return DATA[key]=c.list}catch(e){}
 const list=key==="world"?await loadWorld(onProgress):await loadCountry(key);
 DATA[key]=list;saveData(key);
 return list;
}
function saveData(key){
 const list=DATA[key];if(!list||list.static)return;
 try{localStorage.setItem(dkey(key),JSON.stringify({v:DATA_V,t:Date.now(),list}))}
 catch(e){console.warn("Slither: could not cache",key,e.message);try{localStorage.removeItem(dkey(key))}catch(e2){}}
}
const ccOK=credit=>/some rights reserved|no rights reserved|\(CC/i.test(credit||"");
function photoOf(t,fx){
 const ph=t.default_photo;
 if(fx&&ccOK(fx[1]))return [[fx[0],fx[1]]];
 return ph&&ph.medium_url&&ph.license_code?[[ph.medium_url,ph.attribution||"iNaturalist"]]:[];
}
function addPhotos(s,t){
 if(!t.taxon_photos)return;
 for(const tp of t.taxon_photos){
  const p=tp.photo;if(s.ph.length>=6)break;
  if(!p||!p.medium_url||!p.license_code||PHOTO_BLOCK.has(p.id)||s.ph.some(x=>x[0]===p.medium_url))continue;
  s.ph.push([p.medium_url,p.attribution||"iNaturalist"]);
 }
}
async function loadCountry(key){
 const co=course(key),q=QC[key]||{};
 const base=`${API}observations/species_counts?place_id=${co.place}&taxon_id=85553&per_page=500&quality_grade=research&locale=`;
 const locs=co.locale==="en"?["en"]:[co.locale,"en"];
 const res=await Promise.all(locs.map(l=>getJSON(base+l)));
 const enName={};res[res.length-1].results.forEach(x=>enName[x.taxon.id]=x.taxon.preferred_common_name||"");
 let list=res[0].results.filter(x=>x.taxon.rank==="species"&&x.taxon.default_photo&&!(q.exclude||[]).includes(x.taxon.name)).map(x=>{
  const t=x.taxon,sci=t.name,fx=(q.fix||{})[sci],grp=groupOf(sci,t.ancestor_ids);
  const en=cap((q.en||{})[sci]||enName[t.id]||"");
  let loc=co.locale==="en"?"":((q.local||{})[sci]||cap(t.preferred_common_name||""));
  if(loc===en||(key==="jp"&&/^[A-Za-z]/.test(loc)))loc="";
  const first=loc.split(",")[0].trim();
  return {sci,tid:t.id,en,loc,ro:key==="jp"&&first&&window.QUIZ_ROMAJI?window.QUIZ_ROMAJI(first):"",grp,v:venomOf(key,sci,grp),
   f:(q.facts||{})[sci]||"",obs:x.count,ph:photoOf(t,fx),ex:0};
 });
 // Australia: about 45 blind snake species can't be told apart from photos, so they count as one answer (as in the Snake Quiz).
 if(q.lump){
  const L=q.lump,g=list.filter(s=>s.grp===L.grp);
  if(g.length>1)list=list.filter(s=>s.grp!==L.grp).concat([{sci:L.sci,tid:L.tid,en:L.en,loc:"",ro:"",grp:L.grp,v:"h",f:L.f,
   obs:g.reduce((a,s)=>a+s.obs,0),ph:g.flatMap(s=>s.ph).slice(0,4),ex:1,lump:1}]);
 }
 // Live mode keeps only species whose iNaturalist photo has an open licence.
 list=list.filter(s=>s.ph.length);
 list.sort((a,b)=>b.obs-a.obs);
 return list;
}
async function loadWorld(onProgress){
 const rows=window.WORLD_LIST||[],out=[];
 for(let k=0;k<rows.length;k+=30){
  onProgress&&onProgress(k/rows.length);
  const part=rows.slice(k,k+30),r=await getJSON(API+"taxa/"+part.map(x=>x[1]).join(","));
  const by={};r.results.forEach(t=>by[t.id]=t);
  for(const [sci,tid,en,range,v,f,reg] of part){
   const t=by[tid];if(!t)continue;
   const fx=(QC.world&&QC.world.fix||{})[sci];
   const s={sci,tid,en,loc:"",ro:"",range,grp:groupOf(sci,t.ancestor_ids),v:v==="v"?"v":v==="m"?"m":"h",f:f||"",
    obs:t.observations_count||0,ph:photoOf(t,fx),ex:1,reg:(reg||"").split(",")[0]};
   addPhotos(s,t);if(s.ph.length)out.push(s);
  }
 }
 // Most-seen first within each world region, then take one from each region in turn so every unit spans several continents.
 const by={};out.sort((a,b)=>b.obs-a.obs).forEach(s=>(by[s.reg]=by[s.reg]||[]).push(s));
 const regs=Object.values(by),mixed=[];
 for(let i=0;mixed.length<out.length;i++)for(const r of regs)if(r[i])mixed.push(r[i]);
 return mixed;
}
// Live mode only: extra photos for the species in a lesson.
async function loadExtras(key,species){
 const need=species.filter(s=>!s.ex);if(!need.length)return;
 const by={};need.forEach(s=>by[s.tid]=s);
 for(let k=0;k<need.length;k+=30){
  try{
   const r=await getJSON(API+"taxa/"+need.slice(k,k+30).map(s=>s.tid).join(","),1);
   r.results.forEach(t=>{const s=by[t.id];if(s){addPhotos(s,t);s.ex=1}});
  }catch(e){}
 }
 saveData(key);
}
const nm=s=>s.en||s.loc||s.sci;
const alt=s=>[s.loc&&s.loc!==nm(s)?s.loc.split(",")[0]+(s.ro?` (${s.ro})`:""):"",`<i>${esc(s.sci)}</i>`].filter(Boolean);
const tipOf=s=>IDS[s.sci]||s.f||"";

// ---------- saved state ----------
const today=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const yesterday=()=>{const d=new Date();d.setDate(d.getDate()-1);return today(d)};
const DEF={course:null,courses:{},xp:0,gems:500,hearts:MAX_HEARTS,heartT:0,streak:0,last:null,days:[],daily:{},goal:20,sound:true,st:{},ach:[],lessons:0,perfect:0,tab:"learn",best:{}};
let S;
try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem("slither-state")||"{}"))}catch(e){S=Object.assign({},DEF)}
// Theme: dark unless the learner switched it off in Profile.
function applyTheme(){const d=S.theme!=="light";document.documentElement.classList.toggle("dark",d);const m=document.querySelector('meta[name="theme-color"]');if(m)m.content=d?"#131f24":"#58cc02"}
applyTheme();
// Progress lives in this browser's localStorage. If storage is full, drop the cached live course lists
// (they can be fetched again) and retry, so progress is never the thing that fails to save.
const save=()=>{const j=JSON.stringify(S);
 try{localStorage.setItem("slither-state",j)}
 catch(e){try{Object.keys(localStorage).filter(k=>k.startsWith("slither-data-")).forEach(k=>localStorage.removeItem(k));localStorage.setItem("slither-state",j)}catch(e2){console.warn("Slither: could not save progress",e2.message)}}
};
// Ask the browser to keep this site's storage, so progress isn't cleared when space runs low.
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
function daily(){if(S.daily.d!==today())S.daily={d:today(),xp:0,lessons:0,combo:0,perfect:0,claimed:[]};return S.daily}
function streakNow(){return S.last===today()||S.last===yesterday()?S.streak:0}
function tickHearts(){
 if(S.hearts>=MAX_HEARTS){S.heartT=0;return}
 if(!S.heartT)S.heartT=Date.now();
 const n=Math.floor((Date.now()-S.heartT)/HEART_MS);
 if(n>0){S.hearts=Math.min(MAX_HEARTS,S.hearts+n);S.heartT=S.hearts>=MAX_HEARTS?0:S.heartT+n*HEART_MS;save()}
}
function loseHeart(){if(S.hearts>=MAX_HEARTS)S.heartT=Date.now();S.hearts=Math.max(0,S.hearts-1);save()}
const cs=k=>S.courses[k]||(S.courses[k]={pos:0,xp:0});
const stOf=(k,sci)=>{const a=S.st[k]||(S.st[k]={});return a[sci]||(a[sci]={c:0,w:0})};
// Strength 0-5 follows the review box, one step lower once the snake is overdue for review.
const level=(k,sci)=>{const x=(S.st[k]||{})[sci];if(!x)return -1;const b=boxOf(x);return Math.max(0,Math.min(5,b)-(x.due<Date.now()-BOX_DAYS[b]*864e5?1:0))};
const learned=k=>Object.keys(S.st[k]||{}).length;

// ---------- sound (synthesised, no files) ----------
let AC;
function tone(freqs,type="sine",dur=.12,gap=.08,vol=.16){
 if(!S.sound)return;
 try{
  AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  freqs.forEach((f,i)=>{
   const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+i*gap;
   o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+dur);
   o.connect(g).connect(AC.destination);o.start(t);o.stop(t+dur+.02);
  });
 }catch(e){}
}
const SND={good:()=>tone([880,1318.5],"triangle",.16,.09),bad:()=>tone([196,155.6],"square",.18,.11,.07),
 done:()=>tone([523,659,784,1046.5],"triangle",.22,.11),tap:()=>tone([660],"sine",.05,0,.05),match:()=>tone([1046.5],"triangle",.1,0,.1)};

// ---------- artwork ----------
const MASCOT=`<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="111" rx="42" ry="6" fill="#000" opacity=".08"/>
<ellipse cx="60" cy="97" rx="46" ry="14" fill="#46a302"/><ellipse cx="60" cy="93" rx="46" ry="14" fill="#58cc02"/>
<ellipse cx="44" cy="92" rx="6" ry="3" fill="#89e219"/><ellipse cx="78" cy="95" rx="6" ry="3" fill="#89e219"/>
<ellipse cx="60" cy="77" rx="33" ry="11" fill="#46a302"/><ellipse cx="60" cy="73" rx="33" ry="11" fill="#58cc02"/>
<ellipse cx="72" cy="73" rx="5" ry="2.5" fill="#89e219"/>
<path d="M47 73c-4-14 0-24 10-30h18c-6 6-9 14-4 30z" fill="#58cc02"/>
<ellipse cx="62" cy="35" rx="31" ry="24" fill="#58cc02"/><ellipse cx="62" cy="44" rx="20" ry="9" fill="#89e219"/>
<circle cx="50" cy="31" r="10" fill="#fff"/><circle cx="75" cy="31" r="10" fill="#fff"/>
<circle cx="52" cy="32" r="5.5" fill="#3c3c3c"/><circle cx="77" cy="32" r="5.5" fill="#3c3c3c"/>
<circle cx="54" cy="30" r="1.8" fill="#fff"/><circle cx="79" cy="30" r="1.8" fill="#fff"/>
<ellipse cx="41" cy="43" rx="5" ry="3" fill="#ff86d0" opacity=".55"/><ellipse cx="84" cy="43" rx="5" ry="3" fill="#ff86d0" opacity=".55"/>
<path d="M54 45q8 6 16 0" stroke="#3c3c3c" stroke-width="3" fill="none" stroke-linecap="round"/>
<path d="M62 49v8l-4 4M62 57l4 4" stroke="#ff4b4b" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
const IC={
 heart:`<svg viewBox="0 0 24 24"><path fill="#ff4b4b" d="M12 21s-7.5-4.6-9.6-9.3C.8 8 3 4 6.8 4c2.2 0 3.6 1.3 5.2 3 1.6-1.7 3-3 5.2-3C21 4 23.2 8 21.6 11.7 19.5 16.4 12 21 12 21z"/><path fill="#fff" opacity=".35" d="M6.5 6.5c-1.5.3-2.6 1.6-2.4 3.2.6-1.3 1.6-2.2 3-2.6z"/></svg>`,
 heartG:`<svg viewBox="0 0 24 24"><path fill="#e5e5e5" d="M12 21s-7.5-4.6-9.6-9.3C.8 8 3 4 6.8 4c2.2 0 3.6 1.3 5.2 3 1.6-1.7 3-3 5.2-3C21 4 23.2 8 21.6 11.7 19.5 16.4 12 21 12 21z"/></svg>`,
 fire:`<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.5c1 4.2 6.5 6.4 6.5 12.6A6.5 6.5 0 015.5 14c0-3.2 1.6-5.3 3.2-6.8 0 2.2 1 3.7 2.6 3.7C11.8 8 10 4.8 12 1.5z"/><path fill="#ffc800" d="M12 11.5c.6 2 3 3 3 5.6a3 3 0 01-6 0c0-1.5.8-2.5 1.6-3.2.1 1 .6 1.7 1.3 1.7.3-1.4-.4-2.6.1-4.1z"/></svg>`,
 gem:`<svg viewBox="0 0 24 24"><path fill="#1cb0f6" d="M6 3h12l4 6-10 12L2 9z"/><path fill="#84d8ff" d="M6 3l3 6h6l3-6zM2 9h7l3 12z"/><path fill="#fff" opacity=".5" d="M9 9l3-6 3 6z"/></svg>`,
 bolt:`<svg viewBox="0 0 24 24"><path fill="#ffc800" d="M14 1.5L4 14h7l-1.5 8.5L20 10h-7z"/></svg>`,
 star:`<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.2l3 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.4l-6.2 3.4 1.4-6.8L2.1 9.3 9 8.5z"/></svg>`,
 check:`<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
 lock:`<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="11" rx="3" fill="currentColor"/><path d="M8 10.5V8a4 4 0 018 0v2.5" stroke="currentColor" stroke-width="2.6" fill="none"/></svg>`,
 x:`<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
 dumbbell:`<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 9h2V7h3v10H5v-2H3zM21 9h-2V7h-3v10h3v-2h2zM8 11h8v2H8z"/></svg>`,
 chest:`<svg viewBox="0 0 64 64"><rect x="8" y="26" width="48" height="28" rx="5" fill="#cd7900"/><path d="M8 30c0-12 6-18 24-18s24 6 24 18z" fill="#ff9600"/><rect x="8" y="27" width="48" height="6" fill="#a35f00"/><rect x="27" y="24" width="10" height="14" rx="3" fill="#ffc800"/><rect x="30.5" y="29" width="3" height="5" rx="1.5" fill="#a35f00"/><path d="M14 36h4v14h-4zM46 36h4v14h-4z" fill="#a35f00" opacity=".5"/></svg>`,
 trophy:`<svg viewBox="0 0 64 64"><path d="M18 8h28v14a14 14 0 01-28 0z" fill="#ffc800"/><path d="M18 12H9a9 9 0 009 12M46 12h9a9 9 0 01-9 12" stroke="#e5a400" stroke-width="4" fill="none"/><rect x="28" y="34" width="8" height="10" fill="#e5a400"/><rect x="18" y="44" width="28" height="9" rx="3" fill="#cd7900"/><path d="M26 14l2 5 5 .5-4 3.5 1.2 5L26 25.5 21.8 28 23 23l-4-3.5 5-.5z" fill="#fff" opacity=".7"/></svg>`
};

// ---------- toasts, modals, confetti ----------
function toast(t){const d=document.createElement("div");d.className="toast";d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2200)}
function modal(html,bind){
 const d=document.createElement("div");d.className="modal";d.innerHTML=`<div class="box">${html}</div>`;
 d.addEventListener("click",e=>{if(e.target===d||e.target.closest("[data-close]"))d.remove()});
 $("#layer").appendChild(d);bind&&bind(d);return d;
}
function lightbox(img,credit){
 const d=document.createElement("div");d.className="lightbox";
 d.innerHTML=`<div><img src="${esc(img.replace("/medium.","/large."))}" alt=""><p>${esc(credit)}</p></div>`;
 d.onclick=()=>d.remove();$("#layer").appendChild(d);
}
function confetti(){
 const c=document.createElement("canvas");c.className="confetti";c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);
 const x=c.getContext("2d"),cols=["#58cc02","#1cb0f6","#ffc800","#ff4b4b","#ce82ff","#ff9600"];
 const P=Array.from({length:140},()=>({x:Math.random()*c.width,y:-20-Math.random()*c.height*.5,vx:(Math.random()-.5)*4,vy:2+Math.random()*4,r:Math.random()*6.3,s:6+Math.random()*6,c:pick(cols)}));
 let f=0;(function step(){x.clearRect(0,0,c.width,c.height);
  for(const p of P){p.x+=p.vx;p.y+=p.vy;p.vy+=.05;p.r+=.1;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()}
  if(++f<170)requestAnimationFrame(step);else c.remove()})();
}

// ---------- navigation ----------
const TABS=[["learn","🏠","Learn"],["practice","🏋️","Practice"],["collection","📚","Collection"],["quests","📜","Quests"],["profile","🐍","Profile"]];
function renderNav(){
 const items=TABS.map(([k,i,t])=>`<button class="navbtn${S.tab===k?" on":""}" data-tab="${k}"><span class="ico">${i}</span><span>${t}</span></button>`).join("");
 $("#nav").innerHTML=`<div class="logo">${MASCOT}slither</div>${kindSwitch()}${items}`;
 bindKind();
 $("#tabbar").innerHTML=items;
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;save();render()});
}
// Snakes and salamanders are separate sections. A two-part switch shows both and marks the
// one you're in (above Learn on desktop, under the top bar on phones). Tapping the other side
// goes back to its last course, or to its country picker the first time.
function kindSwitch(cls){if(!(window.SLITHER_SAL_COURSES||[]).length)return "";const sal=isSal(S.course);
 const seg=(k,ico,t,on)=>`<button role="tab" aria-selected="${on}" class="${on?"on":""}" data-kind="${k}"><span>${ico}</span>${t}</button>`;
 return `<div class="kindsw${cls?" "+cls:""}" role="tablist" aria-label="Section">${seg("snake","🐍","Snakes",!sal)}${seg("sal","🦎","Salamanders",sal)}</div>`}
function bindKind(){document.querySelectorAll("[data-kind]").forEach(b=>b.onclick=()=>goKind(b.dataset.kind))}
function goKind(kind){if((kind==="sal")===isSal(S.course))return;const k=kind==="sal"?S.lastSal:S.lastSnake;
 if(k&&course(k)){S.course=k;S.tab="learn";save();render()}else coursePicker(true,kind)}
function statsBar(){
 tickHearts();
 const c=course(S.course),st=streakNow();
 return `<div class="stats">
  <button class="stat" data-s="course" title="Change course">${flag(c)}</button>
  <button class="stat fire${S.last===today()?"":" cold"}" data-s="streak" title="Day streak">${IC.fire}${st}</button>
  <button class="stat gem" data-s="gems" title="Gems">${IC.gem}${S.gems}</button>
  <button class="stat heart" data-s="hearts" title="Hearts">${IC.heart}${S.hearts}</button></div>${kindSwitch("mob")}`;
}
function bindStats(){
 const on=(k,f)=>document.querySelectorAll('[data-s="'+k+'"]').forEach(x=>x.onclick=f);
 on("course",()=>coursePicker(true));bindKind();
 on("hearts",heartsModal);
 on("streak",()=>modal(`<div class="flame-big">🔥</div><h2>${streakNow()} day streak</h2><p>${S.last===today()?"You've practiced today. Come back tomorrow to keep it going!":"Do a lesson today to keep your streak."}</p>${weekHtml()}<button class="btn wide" data-close>Got it</button>`));
 on("gems",()=>modal(`<div style="margin:auto;width:70px">${IC.gem}</div><h2>${S.gems} gems</h2><p>Earn gems from chests, quests and perfect lessons. Spend ${REFILL} to refill your hearts.</p><button class="btn wide" data-close>Got it</button>`));
}
function heartsModal(){
 tickHearts();
 const full=S.hearts>=MAX_HEARTS,next=full?"":`Next heart in ${Math.max(1,Math.ceil((HEART_MS-(Date.now()-S.heartT))/60e3))} min.`;
 modal(`<h2>Hearts</h2><div class="hearts-row">${Array.from({length:MAX_HEARTS},(_,i)=>i<S.hearts?IC.heart:IC.heartG).join("").replace(/<svg/g,'<svg width="40" height="40"')}</div>
  <p>${full?"You have full hearts. Keep learning!":`You lose a heart for each mistake in a lesson. ${next}`}</p>
  ${full?"":`<button class="btn blue wide" id="refill"${S.gems<REFILL?" disabled":""}>Refill for ${REFILL} gems</button><button class="btn ghost wide" id="practiceH">Practice to earn a heart</button>`}
  <button class="btn plain wide" data-close>Close</button>`,d=>{
  const r=d.querySelector("#refill");if(r)r.onclick=()=>{S.gems-=REFILL;S.hearts=MAX_HEARTS;S.heartT=0;save();d.remove();render();toast("Hearts refilled!")};
  const p=d.querySelector("#practiceH");if(p)p.onclick=()=>{d.remove();startPractice("review")};
 });
}
function weekHtml(){
 const d=new Date(),out=[];d.setDate(d.getDate()-6);
 for(let i=0;i<7;i++){const k=today(d);out.push(`<div class="${S.days.includes(k)?"on":""}"><i></i>${"SMTWTFS"[d.getDay()]}</div>`);d.setDate(d.getDate()+1)}
 return `<div class="week">${out.join("")}</div>`;
}

// ---------- safety ----------
function safetyNotice(first){
 modal(`<div style="font-size:54px">🐍</div><h2>Before you start</h2>
  <p style="text-align:left;color:var(--text)">Slither teaches you to recognize snakes from photos. It can't make a snake safe to approach, and photo ID can be wrong.</p>
  <ul style="text-align:left;margin:0;padding-left:20px;line-height:1.5;color:var(--text);font-weight:600">
   <li>Never pick up, corner or kill a snake. Most bites happen that way.</li>
   <li>Not sure what it is? Treat it as dangerous and back away slowly.</li>
   <li>If someone is bitten: call emergency services, keep them calm and still, remove rings and watches, and get to a hospital. Don't cut, suck, ice or put a tourniquet on the bite.</li>
   <li>Venom in the eyes from a spitting cobra: rinse with lots of clean water and get medical help.</li>
  </ul>
  <p style="font-size:14px">Danger labels follow the Snake Quiz for Costa Rica, Japan and Australia. For the other countries they were set by snake group and genus, and checked genus by genus.</p>
  <button class="btn wide" data-close>${first?"I understand":"Close"}</button>`);
 if(first){S.safety=1;save()}
}

// Salamander safety note, shown once, the first time a salamander course opens.
function salSafety(){
 modal(`<div style="font-size:54px">🦎</div><h2>Salamanders: look, don't grab</h2>
  <ul style="text-align:left;margin:0;padding-left:20px;line-height:1.5;color:var(--text);font-weight:600">
   <li>Salamanders breathe through their skin. Salt, sunscreen or insect repellent on your hands can hurt them, so look without touching.</li>
   <li>Newts carry strong skin toxins. Never lick or eat one, and wash your hands if you did touch one.</li>
   <li>Moving one off a road? Wet your hands first and put it down on the side it was heading to.</li>
   <li>Many species are protected, such as the giant salamanders of Japan and China and Mexico's axolotl. Don't collect them.</li>
  </ul>
  <p style="font-size:14px">"Toxic skin" labels mark newts and fire salamanders, set by genus. Not a substitute for expert advice.</p>
  <button class="btn wide" data-close>I understand</button>`);
 S.safetySal=1;save();
}

// ---------- course picker ----------
function coursePicker(switching,kind){
 // One animal at a time: the button under Sly switches between snakes and salamanders.
 kind=kind||(isSal(S.course)?"sal":"snake");const sal=kind==="sal";
 const card=c=>{const p=S.courses[c.key],w=c.kind==="sal"?"salamanders":"snakes",total=c.n?` of ${c.n}`:"";
  return `<button class="course${c.key===S.course?" on":""}" data-c="${c.key}">${flag(c,1)}<b>${esc(cname(c))}</b><small>${p?`${learned(c.key)}${total} ${w} learned`:c.n?`${c.n} ${w}${c.lang?` · ${c.lang}`:""}`:c.lang?`+ ${c.lang} names`:"&nbsp;"}</small></button>`};
 const snakes=COURSES.filter(c=>c.kind!=="sal"),sals=COURSES.filter(c=>c.kind==="sal");
 const html=`<div class="picker"><div class="hero"><div style="width:150px">${MASCOT}</div><div class="bubble">${switching?"What do you want to learn next?":`Hi! I'm Sly. Which country's ${sal?"salamanders":"snakes"} do you want to learn to identify?`}</div></div>
 <h1>I want to learn the ${sal?"salamanders":"snakes"} of…</h1><div class="grid">${(sal?sals:snakes).map(card).join("")}</div>
 ${switching?`<p><button class="btn plain" id="back">Back</button></p>`:""}</div>`;
 $("#app").classList.add("hide");
 let pg=$("#pickerPage");if(!pg){pg=document.createElement("div");pg.id="pickerPage";document.body.appendChild(pg)}
 pg.innerHTML=html;pg.classList.remove("hide");
 pg.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{S.course=b.dataset.c;S.tab="learn";cs(S.course);save();pg.classList.add("hide");$("#app").classList.remove("hide");render()});
 const bk=pg.querySelector("#back");if(bk)bk.onclick=()=>{pg.classList.add("hide");$("#app").classList.remove("hide")};
 scrollTo(0,0);
}

// ---------- the lesson path ----------
const UCOL=[["#58cc02","#58a700"],["#ce82ff","#a568cc"],["#00cd9c","#00a47d"],["#1cb0f6","#1899d6"],["#ff9600","#cd7900"],["#ff86d0","#d469ac"],["#ff4b4b","#d33131"]];
const NODES=["lesson","lesson","chest","lesson","lesson","trophy"];
const OFF=[0,-48,-74,-48,0,48,74,48];
async function render(){
 renderNav();
 const firstRun=!S.safety;if(firstRun)safetyNotice(true);
 if(!S.course)return coursePicker(false);
 // Remember the last course of each section for the Snakes / Salamanders nav button.
 if(isSal(S.course))S.lastSal=S.course;else S.lastSnake=S.course;
 // One note at a time: the salamander note waits until the general one has been seen.
 if(!firstRun&&isSal(S.course)&&!S.safetySal)salSafety();
 const col=$("#col");
 col.innerHTML=statsBar()+`<div class="loader">${MASCOT}<div id="ldTxt">Loading the ${ANI(1)} of ${esc(course(S.course).name)} from iNaturalist…</div></div>`;
 bindStats();renderSide(null);
 let list;
 try{list=await loadCourse(S.course,p=>{const t=$("#ldTxt");if(t)t.textContent=`Loading the world's snakes… ${Math.round(p*100)}%`})}
 catch(e){col.querySelector(".loader").innerHTML=`${MASCOT}<div>Couldn't reach iNaturalist (${esc(e.message)}). Check your connection.</div><button class="btn" onclick="location.reload()">Try again</button>`;return}
 const page={learn:renderPath,practice:renderPractice,collection:renderCollection,quests:renderQuests,profile:renderProfile}[S.tab]||renderPath;
 col.innerHTML=statsBar()+`<div id="pg"></div>`;bindStats();
 page(list,$("#pg"));renderSide(list);
}
const unitsOf=list=>{const u=[];for(let i=0;i<list.length;i+=UNIT)u.push(list.slice(i,i+UNIT));return u};
function renderPath(list,el){
 const units=unitsOf(list),pos=cs(S.course).pos,due=dueList(list).length;
 let html=`<div class="sechead">${isSal(S.course)?"🦎 Salamanders":"🐍 Snakes"} · ${esc(cname(course(S.course)))}</div>`+(due?`<button class="row" id="dueBtn" style="margin-top:6px;border-color:var(--orange)"><div class="big">⏰</div><div class="grow"><b>Review due: ${due} ${ANI(due>1)}</b><small>${due>1?"Ones":"One"} you're about to forget. A quick review keeps them strong.</small></div></button>`:""),g=0;
 units.forEach((us,u)=>{
  const [c,cd]=UCOL[u%UCOL.length];
  const names=us.slice(0,2).map(nm).join(", ")+(us.length>2?` & ${us.length-2} more`:"");
  html+=`<section class="unit" style="--c:${c};--cd:${cd}"><div class="unit-head"><div><small>Unit ${u+1}</small><b>Meet ${esc(names)}</b></div><button class="btn" data-guide="${u}">📖 Guidebook</button></div><div class="path">`;
  NODES.forEach((kind,i)=>{
   const idx=u*NODES.length+i,state=idx<pos?"done":idx===pos?"cur":"locked",off=OFF[g++%OFF.length];
   const ico=kind==="chest"?IC.chest:kind==="trophy"?IC.trophy:state==="done"?IC.check:state==="locked"?IC.lock:IC.star;
   html+=`<div class="node-wrap" style="transform:translateX(${off}px)">${state==="cur"?`<div class="start-tip">${kind==="chest"?"OPEN":"START"}</div>`:""}
    <button class="node ${kind==="lesson"?"":kind} ${state==="locked"?"locked":state==="done"&&kind==="lesson"?"done":""}" data-n="${idx}" aria-label="${kind} ${i+1}">${ico}</button></div>`;
  });
  html+=`</div></section>`;
 });
 html+=`<p style="text-align:center;color:var(--faint);margin:30px 0 60px">${list.length} ${ANI()} species with iNaturalist records in ${esc(course(S.course).name)}, most-seen first.</p>`;
 el.innerHTML=html;
 const db=el.querySelector("#dueBtn");if(db)db.onclick=()=>startPractice("due");
 el.querySelectorAll("[data-guide]").forEach(b=>b.onclick=()=>guidebook(units[+b.dataset.guide],+b.dataset.guide));
 el.querySelectorAll("[data-n]").forEach(b=>b.onclick=e=>{e.stopPropagation();nodePop(b,+b.dataset.n,units)});
 const cur=el.querySelector(".start-tip");if(cur)setTimeout(()=>cur.parentElement.scrollIntoView({block:"center",behavior:"smooth"}),60);
}
document.addEventListener("click",e=>{if(!e.target.closest(".pop"))document.querySelectorAll(".pop").forEach(p=>p.remove())});
function nodePop(btn,idx,units){
 document.querySelectorAll(".pop").forEach(p=>p.remove());
 const pos=cs(S.course).pos,u=Math.floor(idx/NODES.length),i=idx%NODES.length,kind=NODES[i],us=units[u];
 const state=idx<pos?"done":idx===pos?"cur":"locked";
 if(kind==="chest"&&state==="cur")return openChest();
 const p=document.createElement("div");p.className="pop"+(state==="locked"?" locked":"");
 const li=[0,1,null,2,3][i];
 let title,txt,act;
 if(kind==="trophy"){title=`Unit ${u+1} review`;txt=state==="done"?"Unit complete! Review it again for extra XP.":`Prove you know all the ${ANI(1)} in this unit.`;act=state==="done"?"Practice +5 XP":"Start +20 XP"}
 else if(kind==="chest"){title="Treasure chest";txt=state==="done"?"Already opened.":"Reach this chest to open it.";act=null}
 else{title=`Lesson ${li+1} of 4`;txt=i===0?`Meet ${us.slice(0,3).map(nm).join(", ")}.`:i===1?`Meet ${us.slice(3).map(nm).join(", ")||"the rest"}, and review.`:i===3?`Practice this unit's ${ANI(1)}.`:"Harder: type the names and match pairs.";
  act=state==="done"?"Practice +5 XP":"Start +10 XP"}
 if(state==="locked"){txt="Complete all levels above to unlock this!";act="Locked"}
 p.innerHTML=`<h4>${esc(title)}</h4><p>${esc(txt)}</p>${act?`<button class="btn ${state==="locked"?"off":"white"} wide">${act}</button>`:""}`;
 btn.parentElement.appendChild(p);
 const b=p.querySelector(".btn");if(b&&state!=="locked")b.onclick=()=>{p.remove();startNode(idx,units,state==="done")};
}
function openChest(){
 const g=10+rnd(3)*5;S.gems+=g;cs(S.course).pos++;save();SND.done();
 modal(`<div style="width:110px;margin:auto">${IC.chest}</div><h2>You found ${g} gems!</h2><p>Spend them to refill your hearts.</p><button class="btn wide" data-close>Collect</button>`);
 render();
}
function guidebook(us,u){
 modal(`<h2>Unit ${u+1} guidebook</h2><p>Key features to recognize each ${ANI()}.</p>${us.map(s=>`
  <div class="card" style="text-align:left;padding:12px;display:flex;gap:12px">
   <img src="${esc(s.ph[0][0])}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:10px;flex:none">
   <div><b>${esc(nm(s))}</b><div style="font-size:14px;color:var(--muted)">${alt(s).join(" · ")}</div>
   <span class="pill ${s.v}">${vtxt(s.v)}</span><div style="font-size:14px;margin-top:6px;font-weight:600">${esc(tipOf(s))}</div></div></div>`).join("")}
  <button class="btn wide" data-close>Got it</button>`);
}

// ---------- side panel ----------
function quests(){
 const d=daily();
 return [{id:"xp",ico:"⚡",t:`Earn ${S.goal} XP`,v:d.xp,g:S.goal,gem:10},{id:"ls",ico:"🎯",t:"Complete 2 lessons",v:d.lessons,g:2,gem:10},
  {id:"combo",ico:"🔗",t:"Get 8 in a row correct",v:d.combo,g:8,gem:15},{id:"perf",ico:"💯",t:"Finish a lesson with no mistakes",v:d.perfect,g:1,gem:15}];
}
function claimQuests(){
 const d=daily();let got=0;
 for(const q of quests())if(q.v>=q.g&&!d.claimed.includes(q.id)){d.claimed.push(q.id);S.gems+=q.gem;got+=q.gem}
 save();return got;
}
function questHtml(){
 return quests().map(q=>`<div class="side-q"><div class="ico">${q.ico}</div><div style="flex:1"><b>${esc(q.t)}</b>
  <div style="display:flex;align-items:center;gap:8px;margin-top:6px"><div class="bar"><i style="width:${Math.min(100,q.v/q.g*100)}%"></i></div>
  <span style="font-size:13px;color:var(--faint)">${Math.min(q.v,q.g)} / ${q.g}</span>${daily().claimed.includes(q.id)?"✅":""}</div></div></div>`).join("");
}
function renderSide(list){
 const c=course(S.course);
 $("#side").innerHTML=statsBar()+
 `<div class="card"><h3>Daily quests</h3>${questHtml()}</div>
  ${list?`<div class="card"><h3>${esc(cname(c))} ${ANI(1)}</h3><div style="display:flex;gap:10px;align-items:center"><div class="bar green"><i style="width:${learned(S.course)/list.length*100}%"></i></div><b>${learned(S.course)}/${list.length}</b></div><div class="bar-txt">species learned</div></div>`:""}
  <div class="card" style="font-size:14px;color:var(--muted);font-weight:600">Photos, names and species lists come from <a href="https://www.inaturalist.org" target="_blank" rel="noopener">iNaturalist</a>; photographers are credited on each photo. ID tips adapted from the Snake Quiz. <a href="#" id="safetyLink">Snake safety</a></div>`;
 bindStats();
 const sl=document.getElementById("safetyLink");if(sl)sl.onclick=e=>{e.preventDefault();safetyNotice(false)};
}
function renderQuests(list,el){
 el.innerHTML=`<div class="page"><h1>Daily quests</h1><p class="sub">New quests every day. Finish one to earn gems.</p><div class="card">${questHtml()}</div>
  <h1 style="margin-top:30px">Daily goal</h1><p class="sub">How much XP do you want to earn each day?</p>
  ${[[10,"Casual"],[20,"Regular"],[30,"Serious"],[50,"Intense"]].map(([x,t])=>`<button class="row" data-goal="${x}" style="${S.goal===x?"border-color:var(--blue-b);background:var(--blue-l)":""}"><div class="grow"><b>${t}</b></div><small>${x} XP per day</small></button>`).join("")}</div>`;
 el.querySelectorAll("[data-goal]").forEach(b=>b.onclick=()=>{S.goal=+b.dataset.goal;save();render()});
}

// ---------- practice, collection, profile ----------
function renderPractice(list,el){
 const m=mistakes(list).length,n=learned(S.course);
 el.innerHTML=`<div class="page"><h1>Practice hub</h1><p class="sub">Practice doesn't cost hearts, and each session gives one back.</p>
  <button class="row" data-p="review"><div class="big">🔁</div><div class="grow"><b>Review</b><small>${dueList(list).length} due for review · ${m} you've mixed up</small></div></button>
  <button class="row" data-p="speed"><div class="big">⏱️</div><div class="grow"><b>Speed round</b><small>Name as many ${ANI(1)} as you can in 60 seconds${S.best[S.course]?` · best ${S.best[S.course]}`:""}</small></div></button>
  ${courseChecked()?`<button class="row" data-p="venom"><div class="big">☠️</div><div class="grow"><b>Dangerous or not?</b><small>10 snakes: is it dangerously venomous?</small></div></button>`:""}
  <button class="row" data-p="type"><div class="big">⌨️</div><div class="grow"><b>Type it</b><small>No choices: write each name from memory</small></div></button>
  ${n<4?`<p class="sub">Tip: finish the first lesson to unlock practice with your own ${ANI(1)}.</p>`:""}</div>`;
 el.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>startPractice(b.dataset.p));
}
function renderCollection(list,el){
 el.innerHTML=`<div class="page"><h1>Collection</h1><p class="sub">${learned(S.course)} of ${list.length} ${ANI(1)} learned. Bars show how well you know each one.</p>
  <div class="species-grid">${list.map((s,i)=>{const lv=level(S.course,s.sci);return `<button class="sp${lv<0?" unseen":""}" data-i="${i}"><img loading="lazy" src="${esc(s.ph[0][0])}" alt=""><div>${lv<0?"???":esc(nm(s))}<i>${lv<0?`Unit ${Math.floor(i/UNIT)+1}`:esc(s.sci)}</i>
   <div class="lvl">${[1,2,3,4,5].map(k=>`<span class="${lv>=k?"f":""}"></span>`).join("")}</div></div></button>`}).join("")}</div></div>`;
 el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{const s=list[+b.dataset.i];if(level(S.course,s.sci)<0)return toast("Reach this snake's unit to meet it");speciesCard(s)});
}
function speciesCard(s){
 const x=stOf(S.course,s.sci);
 modal(`<img src="${esc(s.ph[0][0])}" alt="" style="width:100%;border-radius:12px;aspect-ratio:4/3;object-fit:cover"><h2>${esc(nm(s))}</h2>
  <p>${alt(s).join(" · ")}</p><div><span class="pill ${s.v}">${vtxt(s.v)}</span></div><p style="color:var(--text);font-weight:600;text-align:left">${esc(tipOf(s))}</p>
  ${s.f&&s.f!==tipOf(s)?`<p style="text-align:left">${esc(s.f)}</p>`:""}<p>Answered right ${x.c}×, wrong ${x.w}×</p>
  <a class="btn ghost wide" href="https://www.inaturalist.org/taxa/${s.tid}" target="_blank" rel="noopener">More on iNaturalist</a><button class="btn wide" data-close>Close</button>`);
}
const ACH=[["🐣","First steps","Finish your first lesson",()=>S.lessons>=1,"#58cc02","#58a700"],["🔥","Week warrior","Reach a 7-day streak",()=>S.streak>=7,"#ff9600","#cd7900"],
 ["⚡","Scholar","Earn 1,000 XP",()=>S.xp>=1000,"#ffc800","#e5a400"],["💯","Sharp eyes","Finish 5 lessons with no mistakes",()=>S.perfect>=5,"#1cb0f6","#1899d6"],
 ["🏆","Unit master","Finish a unit review",()=>Object.values(S.courses).some(c=>c.pos>=NODES.length),"#ce82ff","#a568cc"],
 ["🐍","Herpetologist","Learn 50 snakes",()=>Object.keys(S.st).reduce((a,k)=>a+learned(k),0)>=50,"#00cd9c","#00a47d"],
 ["🌎","Globetrotter","Start 3 courses",()=>Object.keys(S.st).filter(k=>learned(k)>0).length>=3,"#ff86d0","#d469ac"]];
function renderProfile(list,el){
 const tot=Object.keys(S.st).reduce((a,k)=>a+learned(k),0),units=Object.values(S.courses).reduce((a,c)=>a+Math.floor(c.pos/NODES.length),0);
 el.innerHTML=`<div class="page"><h1>Your progress</h1><p class="sub">Saved in this browser only.</p>
  <div class="statgrid"><div class="sg"><span class="ico">🔥</span><div><b>${streakNow()}</b><small>Day streak</small></div></div><div class="sg"><span class="ico">⚡</span><div><b>${S.xp}</b><small>Total XP</small></div></div>
  <div class="sg"><span class="ico">🐍</span><div><b>${tot}</b><small>Species learned</small></div></div><div class="sg"><span class="ico">🏆</span><div><b>${units}</b><small>Units finished</small></div></div></div>
  <h1>Achievements</h1>${ACH.map(([i,t,d,f,c,cd])=>`<div class="ach${f()?"":" lock"}" style="--c:${c};--cd:${cd}"><div class="medal">${i}</div><div><b>${t}</b><small>${d}</small></div></div>`).join("")}
  <h1 style="margin-top:30px">Courses</h1>${COURSES.filter(c=>S.courses[c.key]).map(c=>`<button class="row" data-c="${c.key}">${flag(c)}<div class="grow"><b>${esc(cname(c))}</b><small>${learned(c.key)} ${c.kind==="sal"?"salamanders":"snakes"} learned · ${S.courses[c.key].xp||0} XP</small></div></button>`).join("")}
  <button class="row" id="addC"><div class="big">➕</div><div class="grow"><b>Add a course</b></div></button>
  <h1 style="margin-top:30px">Settings</h1>
  <button class="row" id="safe"><div class="big">⛑️</div><div class="grow"><b>Snake safety</b><small>What to do around snakes and after a bite</small></div></button>
  <button class="row" id="thm"><div class="big">${S.theme==="light"?"☀️":"🌙"}</div><div class="grow"><b>Dark mode</b><small>${S.theme==="light"?"Off":"On"}</small></div></button>
  <button class="row" id="snd"><div class="big">${S.sound?"🔊":"🔇"}</div><div class="grow"><b>Sound effects</b><small>${S.sound?"On":"Off"}</small></div></button>
  <button class="row" id="reset"><div class="big">🗑️</div><div class="grow"><b>Reset ${esc(cname(course(S.course)))} progress</b><small>Start this course over</small></div></button></div>`;
 el.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{S.course=b.dataset.c;S.tab="learn";save();render()});
 $("#addC").onclick=()=>coursePicker(true);
 $("#safe").onclick=()=>safetyNotice(false);
 $("#thm").onclick=()=>{S.theme=S.theme==="light"?"dark":"light";save();applyTheme();render()};
 $("#snd").onclick=()=>{S.sound=!S.sound;save();render()};
 $("#reset").onclick=()=>modal(`<h2>Reset this course?</h2><p>Your path position and snake strengths for ${esc(cname(course(S.course)))} will be cleared. XP and streak stay.</p><button class="btn red wide" id="yes">Reset</button><button class="btn plain wide" data-close>Cancel</button>`,d=>d.querySelector("#yes").onclick=()=>{delete S.courses[S.course];delete S.st[S.course];save();d.remove();render()});
}

// ---------- building lessons ----------
// Wrong answers come from snakes the learner has already met, closest relatives first.
// Later lessons (ctx.look) may also use same-group lookalikes from the next unit.
function confused(aSci,bSci){
 const c=S.conf=S.conf||{};const k=S.course;c[k]=c[k]||{};
 c[k][aSci]=c[k][aSci]||{};c[k][aSci][bSci]=(c[k][aSci][bSci]||0)+1;
 c[k][bSci]=c[k][bSci]||{};c[k][bSci][aSci]=(c[k][bSci][aSci]||0)+1;
 save();
}
// Her past mix-ups for this snake, most-confused first.
function confusers(s){
 const m=(S.conf&&S.conf[S.course]&&S.conf[S.course][s.sci])||null;if(!m)return [];
 return Object.keys(m).sort((a,b)=>m[b]-m[a]);
}
function distract(ctx,s,k){
 const met=ctx.met,seen=new Set([nm(s)]),out=[];
 const conf=confusers(s);
 const tiers=[conf.length?met.filter(x=>conf.includes(x.sci)):[],met.filter(x=>x.grp===s.grp),met.filter(x=>SUP[x.grp]===SUP[s.grp]),met];
 if(ctx.look)tiers.push(ctx.list.slice(0,ctx.lookTo).filter(x=>x.grp===s.grp));
 for(const t of tiers){for(const x of shuffle(t)){if(out.length>=k)return out;if(x!==s&&!seen.has(nm(x))){seen.add(nm(x));out.push(x)}}}
 // Not enough met snakes yet (very first lesson): top up from the start of the course.
 if(out.length<2)for(const x of ctx.list.slice(0,30)){if(out.length>=2)break;if(x!==s&&!seen.has(nm(x))){seen.add(nm(x));out.push(x)}}
 return out;
}
function metCtx(list,upTo,look,lookTo){
 const a=S.st[S.course]||{},met=list.slice(0,upTo);
 list.slice(upTo).forEach(x=>{if(a[x.sci])met.push(x)});
 return {list,met,look,lookTo:lookTo||upTo};
}
const anyPh=s=>rnd(s.ph.length);
function mkEx(type,s,ctx,avoid){
 switch(type){
  case "name3":case "name":{const o=shuffle([s,...distract(ctx,s,type==="name3"?2:3)]);return {t:"name",s,o,p:anyPh(s)}}
  case "photo":{const o=shuffle([s,...distract(ctx,s,3)]);return {t:"photo",s,o,p:o.map(x=>x===s?photoNot(s,avoid):anyPh(x))}}
  case "tf":{const yes=Math.random()<.5,c=yes?s:distract(ctx,s,1)[0]||s;return {t:"tf",s,c,p:photoNot(s,avoid)}}
  case "venom":return {t:"venom",s,p:photoNot(s,avoid)};
  case "type":return {t:"type",s,p:photoNot(s,avoid)};
 }
}
// A photo other than the one shown on the intro card, when the species has more than one.
const photoNot=(s,avoid)=>{if(s.ph.length<2||avoid==null)return anyPh(s);let i;do{i=rnd(s.ph.length)}while(i===avoid);return i};
function mkMatch(pool){const ss=[],names=new Set();for(const x of shuffle(pool)){if(ss.length>=5)break;if(!names.has(nm(x))){names.add(nm(x));ss.push(x)}}return ss.length>=3?{t:"match",ss,p:ss.map(anyPh)}:null}
// kind: 0 meet 1-3, 1 meet 4-5, 2 practice, 3 harder, 4 unit review
function buildLesson(list,u,kind){
 const start=u*UNIT,us=list.slice(start,start+UNIT),prev=list.slice(Math.max(0,start-15),start);
 const ctx=kind===0?metCtx(list,start+3):kind===1?metCtx(list,start+UNIT):metCtx(list,start+UNIT,true,start+2*UNIT);
 const ex=[],introPh={};
 const easy=["name3","name","photo","tf","venom"],hard=["name","photo","type","type","tf","venom"];
 let newS=[],pool=us,n,types;
 if(kind===0){newS=us.slice(0,3);pool=newS;n=7;types=easy}
 else if(kind===1){newS=us.slice(3);pool=us;n=8;types=easy}
 else if(kind===2){pool=us.concat(prev.slice(-5));n=11;types=["name","photo","tf","venom","name","type"]}
 else if(kind===3){pool=us.concat(prev.slice(-5));n=11;types=hard}
 else {pool=us;n=13;types=hard.concat(["name"])}
 // Meet snake A, meet B, quiz A, meet C, quiz B, quiz C: never quiz a snake right after its own intro card.
 newS.forEach((s,i)=>{introPh[s.sci]=anyPh(s);ex.push({t:"intro",s,p:introPh[s.sci]});if(i>0)ex.push(mkEx("name3",newS[i-1],ctx,introPh[newS[i-1].sci]))});
 if(newS.length)ex.push(mkEx("name3",newS[newS.length-1],ctx,introPh[newS[newS.length-1].sci]));
 const body=[];
 for(let i=0;i<n;i++){const s=i<pool.length&&kind>=2?pool[i]:pick(pool);let t=pick(types);if(t==="venom"&&!courseChecked())t="name";body.push(mkEx(t,s,ctx,introPh[s.sci]))}
 const m=mkMatch(kind===0?newS:us);if(m&&kind!==0)body.splice(rnd(body.length),0,m);else if(m&&newS.length>=3)body.push(m);
 return ex.concat(shuffle(body));
}
// Venom labels were checked for every course (see venom.js); a course added later stays unchecked until it is.
const courseChecked=()=>{const c=course(S.course);return !!(c&&c.checked!==false)};

// ---------- spaced review ----------
// Each snake sits in a box 0-6. A lesson with no mistakes on it moves it up a box; any mistake sends it back to 0.
// The box sets when it is due again: 12 hours, then 1, 3, 7, 14, 30 and 60 days.
const BOX_DAYS=[.5,1,3,7,14,30,60];
function boxOf(x){if(x.b==null){x.b=Math.max(0,Math.min(6,Math.floor((x.c-x.w*1.5)/2)));x.due=Date.now()}return x.b}
function schedule(k,sci,wrong){
 const x=stOf(k,sci);boxOf(x);
 x.b=wrong?0:Math.min(6,x.b+1);x.due=Date.now()+BOX_DAYS[x.b]*864e5;
}
function dueList(list){
 const a=S.st[S.course]||{},now=Date.now();
 return list.filter(s=>{const x=a[s.sci];return x&&(boxOf(x),x.due<=now)}).sort((p,q)=>a[p.sci].due-a[q.sci].due);
}
function mistakes(list){
 const a=S.st[S.course]||{};
 return list.filter(s=>a[s.sci]&&a[s.sci].w>0).sort((x,y)=>(a[y.sci].w*2-a[y.sci].c)-(a[x.sci].w*2-a[x.sci].c));
}
function seenList(list){const a=S.st[S.course]||{},s=list.filter(x=>a[x.sci]);return s.length>=4?s:list.slice(0,Math.max(10,s.length))}
async function startPractice(kind){
 const list=await loadCourse(S.course),seen=seenList(list),ctx={list,met:seen,look:true,lookTo:Math.min(list.length,seen.length+10)};
 let ex=[],opts={practice:true,xp:10,title:"Practice"};
 if(kind==="review"||kind==="due"){
  const due=dueList(list),miss=mistakes(list);
  let pool=(kind==="due"?due:due.concat(miss.filter(s=>!due.includes(s)))).slice(0,8);
  if(pool.length<4){const a=S.st[S.course]||{};pool=pool.concat(seen.filter(s=>!pool.includes(s)).sort((x,y)=>((a[x.sci]||{c:0}).c)-((a[y.sci]||{c:0}).c)).slice(0,6-pool.length))}
  const types=courseChecked()?["name","photo","type","tf","venom"]:["name","photo","type","tf"];
  for(let i=0;i<12;i++)ex.push(mkEx(pick(types),pool[i%pool.length],ctx));
  const m=mkMatch(pool);if(m)ex.splice(5,0,m);
  if(kind==="due")opts.title="Review";
 }else if(kind==="venom"){for(const s of shuffle(seen).slice(0,10))ex.push(mkEx("venom",s,ctx));opts.xp=8}
 else if(kind==="type"){for(const s of shuffle(seen).slice(0,10))ex.push(mkEx("type",s,ctx))}
 else if(kind==="speed"){opts={practice:true,timed:60,title:"Speed round",gen:()=>mkEx("name",pick(seen),ctx)};ex=[opts.gen(),opts.gen()]}
 runLesson(ex,opts);
}
async function startNode(idx,units,redo){
 const u=Math.floor(idx/NODES.length),i=idx%NODES.length,kind=NODES[i]==="trophy"?4:[0,1,null,2,3][i];
 tickHearts();
 if(!redo&&S.hearts<=0)return heartsModal();
 const list=await loadCourse(S.course);
 const ex=buildLesson(list,u,kind);
 runLesson(ex,{node:redo?null:idx,practice:!!redo,xp:redo?5:kind===4?20:10,unit:u,title:kind===4?"Unit review":"Lesson"});
}

// ---------- running a lesson ----------
let L=null;
const PRAISE=["Nicely done!","Great job!","Correct!","Excellent!","You got it!","Awesome!","Spot on!"];
// For my wife: every 6th correct answer swaps the praise for one of these.
// Drawn from a shuffled bag, so none repeats until all have shown. Starts after the one-time notes (6th and 7th answer).
const WIFE=["My wife is so smart","Uuu, my wife is smarter than yours","Damn, you're so pretty","Holy smokes, my wife is hot","Amor, toda bonita","Why are you smiling like that?","Esa carita 😍","Mi esposa toda preciosa",
 "Look at you, snake genius","She's so smart and so pretty","Smartest wife in the world, no contest","Okay, smarty pants","Is it hot in here or is it just you?","I married a genius","Pretty and knows her snakes. She's perfect","Stop being so cute, I'm trying to teach","10/10 wife, 10/10 answer","Why are you so pretty?","Nailed it, just like you nailed my heart","She knows ball","The snek is jealous, you're cuter than him","Proud of you, mi amor",
 "Qué inteligente mi esposa","Mi amor is so smart","You look so gorgeous rn","Mi cielo bonita","Stop smiling, you're gonna give me a heart attack","Te amo, preciosa","Mi esposa, la más bonita del mundo","¿Por qué tan linda?","Toda bella, mi amor","Mi amorcito, love you","Qué hermosa, like wtf","Mi vida, eres increíble","Yeah, that's my wife","So proud of my wife"];
function praise(){
 if(L.opts.timed||!S.loveDone)return pick(PRAISE);
 S.goodIds=(S.goodIds||0)+1;save();if(S.goodIds%6)return pick(PRAISE);
 if(!S.wifeBag||!S.wifeBag.length)S.wifeBag=shuffle(WIFE.map((_,i)=>i));
 const m=WIFE[S.wifeBag.pop()];save();return m||pick(PRAISE);
}
async function runLesson(ex,opts){
 const box=$("#lesson");box.classList.remove("hide");document.body.style.overflow="hidden";
 box.innerHTML=`<div class="loader">${MASCOT}<div>Getting the photos ready…</div></div>`;
 const sp=new Set();ex.forEach(e=>{if(e.s)sp.add(e.s);(e.o||[]).forEach(x=>sp.add(x));(e.ss||[]).forEach(x=>sp.add(x));if(e.c)sp.add(e.c)});
 await Promise.race([loadExtras(S.course,[...sp]),sleep(5000)]);
 // Re-pick photos now that extra photos may have arrived.
 ex.forEach(e=>{if(e.s&&e.t!=="intro")e.p=anyPh(e.s);if(e.t==="photo")e.p=e.o.map(anyPh);if(e.t==="match")e.p=e.ss.map(anyPh)});
 ex.forEach(e=>{const urls=[];if(e.s)urls.push(e.s.ph[e.p|0]||e.s.ph[0]);(e.o||[]).forEach((x,i)=>e.t==="photo"&&urls.push(x.ph[e.p[i]]));(e.ss||[]).forEach((x,i)=>urls.push(x.ph[e.p[i]]));urls.forEach(u=>{if(u){const im=new Image();im.src=u[0]}})});
 L={ex,i:0,total:ex.length,ok:0,wrong:0,combo:0,maxCombo:0,start:Date.now(),opts,phase:"answer",sel:null,requeued:new Set(),seen:new Set(),res:{}};
 if(opts.timed)L.end=Date.now()+opts.timed*1000;
 box.innerHTML=`<div class="l-top"><button class="x" id="quit" aria-label="Quit">${IC.x}</button><div class="bar" style="position:relative" id="pbar"><i style="width:0"></i></div><div id="lstat"></div></div>
  <div class="l-body"><div class="ex" id="exb"></div></div><div class="l-foot" id="foot"><div class="in" id="footin"></div></div>`;
 $("#quit").onclick=quitLesson;
 if(opts.timed)L.timer=setInterval(()=>{const left=Math.max(0,L.end-Date.now());const st=$("#lstat");if(st)st.innerHTML=`<span class="timer">⏱ ${Math.ceil(left/1000)}</span>`;
  const b=$("#pbar>i");if(b)b.style.width=(100-left/(opts.timed*10))+"%";if(left<=0&&L.phase==="answer"){finishLesson()}},200);
 showEx();
}
function quitLesson(){
 if(!L)return;
 if(L.opts.timed||L.ok===0)return closeLesson();
 modal(`<div style="width:110px;margin:auto">${MASCOT}</div><h2>Wait, don't go!</h2><p>You'll lose your progress in this lesson if you quit now.</p><button class="btn blue wide" data-close>Keep learning</button><button class="btn plain wide" id="endq" style="color:var(--red)">End session</button>`,d=>d.querySelector("#endq").onclick=()=>{d.remove();closeLesson()});
}
function closeLesson(){if(L&&L.timer)clearInterval(L.timer);L=null;$("#lesson").classList.add("hide");$("#lesson").innerHTML="";document.body.style.overflow="";render()}
function hud(){
 if(!L.opts.timed){$("#pbar>i").style.width=(L.ok/L.total*100)+"%";
  $("#lstat").innerHTML=L.opts.practice?`<span class="stat heart">${IC.heart}∞</span>`:`<span class="stat heart">${IC.heart}${S.hearts}</span>`}
 const pb=$("#pbar");pb.querySelector(".combo")?.remove();
 if(L.combo>=3){const c=document.createElement("div");c.className="combo";c.textContent=`${L.combo} in a row!`;pb.appendChild(c)}
}
const ph=(s,i)=>s.ph[i]||s.ph[0];
function photoBox(s,i,big){const [img,cr]=ph(s,i);return `<div class="photo"${big?' style="max-height:46vh"':""}><img src="${esc(img)}" alt="${ANI()} photo"><span class="cr">${esc(cr)}</span><button class="zoom" data-zoom title="Enlarge">🔍</button></div>`}
function showEx(){
 if(L.opts.timed&&Date.now()>=L.end)return finishLesson();
 if(L.i>=L.ex.length){if(L.opts.timed){L.ex.push(L.opts.gen())}else return finishLesson()}
 const e=L.ex[L.i];L.phase="answer";L.sel=null;L.cur=e;hud();
 const b=$("#exb"),f=$("#foot");f.className="l-foot";
 const isNew=e.s&&e.t!=="intro"&&e.t!=="match"&&!L.seen.has(e.s.sci)&&level(S.course,e.s.sci)<0;
 const tag=e.again?`<div class="tag mist">↻ Previous mistake</div>`:isNew?`<div class="tag new">✦ New ${ANI()}</div>`:"";
 let h="";
 if(e.t==="intro"){const s=e.s;L.seen.add(s.sci);
  h=`<div class="tag new">✦ New ${ANI()}</div><div class="speech"><div style="width:96px">${MASCOT}</div><div class="bubble">Meet the ${esc(nm(s))}!</div></div>
   <div class="intro">${photoBox(s,0,1)}${s.ph.length>1?`<div class="thumbs">${s.ph.slice(1).map((p,i)=>`<img src="${esc(p[0])}" data-ti="${i+1}" alt="">`).join("")}</div>`:""}
   <div class="names"><b>${esc(nm(s))}</b><div>${alt(s).join(" · ")}</div><span class="pill ${s.v}">${vtxt(s.v)}</span> <span class="pill" style="background:var(--soft);color:var(--muted)">${esc(GROUP_NAME[s.grp]||"Snake")}</span></div>
   ${tipOf(s)?`<div class="tip"><b>How to recognize it:</b> ${esc(tipOf(s))}</div>`:""}${s.f&&s.f!==tipOf(s)?`<div class="tip fact">${esc(s.f)}</div>`:""}</div>`;
 }else if(e.t==="name"){
  h=`${tag}<h2>Which ${ANI()} is this?</h2>${photoBox(e.s,e.p)}<div class="opts${e.o.length>3?" two":""}">${e.o.map((o,i)=>`<button class="opt" data-o="${i}"><span class="k">${i+1}</span><span class="nm">${esc(nm(o))}</span></button>`).join("")}</div>`;
 }else if(e.t==="photo"){
  h=`${tag}<h2>Select the ${esc(nm(e.s))}</h2><div class="imgs">${e.o.map((o,i)=>`<button class="imgopt" data-o="${i}"><img src="${esc(ph(o,e.p[i])[0])}" alt="Option ${i+1}"><span class="k">${i+1}</span></button>`).join("")}</div>`;
 }else if(e.t==="tf"){
  h=`${tag}<h2>Is this a ${esc(nm(e.c))}?</h2>${photoBox(e.s,e.p)}<div class="opts two"><button class="opt" data-o="0"><span class="k">1</span>Yes</button><button class="opt" data-o="1"><span class="k">2</span>No</button></div>`;
 }else if(e.t==="venom"){
  h=`${tag}<h2>Is this snake dangerous to people?</h2>${photoBox(e.s,e.p)}<div class="opts two"><button class="opt" data-o="0"><span class="k">1</span>☠️ Dangerously venomous</button><button class="opt" data-o="1"><span class="k">2</span><span class="nm">🙂 Not dangerous<small>harmless, or mild venom</small></span></button></div>`;
 }else if(e.t==="type"){
  h=`${tag}<h2>Type the name of this ${ANI()}</h2>${photoBox(e.s,e.p)}<textarea class="typebox" id="tb" rows="2" placeholder="Type the common or scientific name" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>`;
 }else if(e.t==="match"){
  const L2=shuffle(e.ss.map((s,i)=>i)),R2=shuffle(e.ss.map((s,i)=>i));e.L=L2;e.R=R2;e.done=new Set();
  h=`<h2>Match the pairs</h2><div class="match"><div class="colm">${L2.map((i,k)=>`<button class="mt" data-side="l" data-i="${i}"><span class="k">${k+1}</span><img src="${esc(ph(e.ss[i],e.p[i])[0])}" alt=""><span class="mzoom" role="button" title="Enlarge photo" data-mz="${esc(ph(e.ss[i],e.p[i])[1])}">🔍</span></button>`).join("")}</div>
   <div class="colm">${R2.map((i,k)=>`<button class="mt" data-side="r" data-i="${i}"><span class="k">${k+1+e.ss.length}</span>${esc(nm(e.ss[i]))}</button>`).join("")}</div></div>`;
 }
 b.innerHTML=h;b.classList.toggle("is-intro",e.t==="intro");$(".l-body").scrollTop=0;
 b.querySelectorAll("[data-zoom]").forEach(z=>z.onclick=()=>{const im=z.parentElement.querySelector("img");lightbox(im.src,z.parentElement.querySelector(".cr").textContent)});
 if(e.t==="intro"&&e.s.ph.length>1){const pb=b.querySelector(".intro .photo"),n=e.s.ph.length;let k=0;
  pb.insertAdjacentHTML("beforeend",`<span class="phn">1/${n}</span>`);
  pb.onclick=ev=>{if(ev.target.closest("[data-zoom]"))return;k=(k+1)%n;pb.querySelector("img").src=e.s.ph[k][0];pb.querySelector(".cr").textContent=e.s.ph[k][1];pb.querySelector(".phn").textContent=(k+1)+"/"+n}}
 b.querySelectorAll("[data-ti]").forEach(t=>t.onclick=()=>{const s=e.s,k=+t.dataset.ti,big=b.querySelector(".photo img");big.src=s.ph[k][0];b.querySelector(".photo .cr").textContent=s.ph[k][1]});
 b.querySelectorAll("[data-o]").forEach(o=>o.onclick=()=>select(+o.dataset.o));
 if(e.t==="match")b.querySelectorAll(".mt").forEach(t=>t.onclick=()=>matchTap(t));
 // Match photos are small: the magnifier opens the photo full size without picking the tile.
 b.querySelectorAll("[data-mz]").forEach(z=>z.onclick=ev=>{ev.stopPropagation();lightbox(z.parentElement.querySelector("img").src,z.dataset.mz)});
 const tb=$("#tb");if(tb){tb.oninput=()=>{L.sel=tb.value.trim()?tb.value:null;footer()};setTimeout(()=>tb.focus(),50)}
 footer();
}
function footer(){
 const fi=$("#footin"),e=L.cur;
 if(e.t==="intro"){fi.innerHTML=`<span></span><button class="btn" id="go">Continue</button>`;$("#go").onclick=()=>{L.ok++;L.i++;showEx()};return}
 if(e.t==="match"){fi.innerHTML=`<button class="btn ghost" id="skip">Skip</button><span></span>`;$("#skip").onclick=()=>check(true);return}
 fi.innerHTML=`<button class="btn ghost" id="skip">Skip</button><button class="btn" id="go"${L.sel===null?" disabled":""}>Check</button>`;
 $("#go").onclick=()=>check();$("#skip").onclick=()=>check(true);
}
function select(i){
 if(L.phase!=="answer")return;SND.tap();L.sel=i;
 document.querySelectorAll("#exb [data-o]").forEach(o=>o.classList.toggle("sel",+o.dataset.o===i));footer();
}
function matchTap(t){
 const e=L.cur;if(L.phase!=="answer"||t.classList.contains("ok"))return;
 const side=t.dataset.side;
 document.querySelectorAll(`#exb .mt[data-side="${side}"]`).forEach(x=>x!==t&&x.classList.remove("sel"));
 t.classList.toggle("sel");
 const a=$('#exb .mt.sel[data-side="l"]'),b=$('#exb .mt.sel[data-side="r"]');
 if(!a||!b)return SND.tap();
 if(a.dataset.i===b.dataset.i){
  SND.match();[a,b].forEach(x=>{x.classList.remove("sel");x.classList.add("okflash")});
  setTimeout(()=>[a,b].forEach(x=>{x.classList.remove("okflash");x.classList.add("ok")}),350);
  e.done.add(+a.dataset.i);stOf(S.course,e.ss[+a.dataset.i].sci).c++;mark(e.ss[+a.dataset.i].sci,true);
  if(e.done.size===e.ss.length)setTimeout(()=>check(false,true),450);
 }else{
  SND.bad();e.miss=(e.miss||0)+1;stOf(S.course,e.ss[+a.dataset.i].sci).w++;mark(e.ss[+a.dataset.i].sci,false);
  [a,b].forEach(x=>{x.classList.remove("sel");x.classList.add("badflash")});setTimeout(()=>[a,b].forEach(x=>x.classList.remove("badflash")),400);
 }
}
const norm=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9぀-ヿ一-鿿฀-๿]+/g," ").trim();
function lev(a,b){const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i]);for(let j=1;j<=n;j++)d[0][j]=j;
 for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function typeCheck(s,v){
 const a=norm(v);if(!a)return {ok:false};
 const ans=[s.en,s.sci,...(s.loc||"").split(","),s.ro].filter(Boolean).map(norm);
 if(ans.includes(a))return {ok:true};
 let best=99,which="";for(const x of ans){const d=lev(a,x);if(d<best){best=d;which=x}}
 return best<=Math.max(1,Math.floor(which.length/7))?{ok:true,typo:true}:{ok:false};
}
const mark=(sci,ok)=>{if(!ok)L.res[sci]="w";else if(!L.res[sci])L.res[sci]="c"};
function check(skip,matchDone){
 if(L.phase!=="answer")return;
 const e=L.cur;let ok=false,typo=false;
 if(skip)ok=false;
 else if(e.t==="match")ok=true;
 else if(e.t==="name"||e.t==="photo")ok=e.o[L.sel]===e.s;
 else if(e.t==="tf")ok=(nm(e.c)===nm(e.s))===(L.sel===0);
 else if(e.t==="venom")ok=(e.s.v==="v")===(L.sel===0);
 else if(e.t==="type"){const r=typeCheck(e.s,L.sel||"");ok=r.ok;typo=r.typo}
 L.phase="feedback";
 if(!S.loveDone)S.answered=(S.answered||0)+1;
 // Mark options
 document.querySelectorAll("#exb [data-o]").forEach(o=>{const i=+o.dataset.o;o.classList.remove("sel");
  let right;if(e.t==="name"||e.t==="photo")right=e.o[i]===e.s;else if(e.t==="tf")right=(i===0)===(nm(e.c)===nm(e.s));else if(e.t==="venom")right=(i===0)===(e.s.v==="v");
  if(right)o.classList.add("good");else if(i===L.sel)o.classList.add("bad");else o.classList.add("dim")});
 const tb=$("#tb");if(tb)tb.disabled=true;
 if(e.s&&e.t!=="match"){const x=stOf(S.course,e.s.sci);ok?x.c++:x.w++;x.t=Date.now();mark(e.s.sci,ok)}
 // Confuse pairs: when she picks the wrong species on a name/photo question, remember which two she mixed up,
 // so later lessons draw that wrong answer as a distractor more often (closer practice on her real mix-ups).
 if(!ok&&!skip&&(e.t==="name"||e.t==="photo")&&e.o[L.sel]){confused(e.s.sci,e.o[L.sel].sci)}
 // Danger calls: calling a dangerous snake safe costs two hearts; calling a harmless one dangerous costs none.
 const missedDanger=!ok&&!skip&&e.t==="venom"&&e.s.v==="v",overCautious=!ok&&!skip&&e.t==="venom"&&e.s.v!=="v";
 if(ok){L.ok++;L.combo++;L.maxCombo=Math.max(L.maxCombo,L.combo);SND.good()}
 else{
  L.wrong++;L.combo=0;SND.bad();
  if(!L.opts.practice&&!L.opts.timed&&!overCautious){loseHeart();if(missedDanger)loseHeart()}
  if(!L.opts.timed){const again=e.t==="match"?mkMatch(e.ss):Object.assign({},e,{again:1});if(e.t==="tf")again.c=Math.random()<.5?e.s:again.c;L.ex.push(again)}
 }
 save();hud();
 const f=$("#foot"),fi=$("#footin");f.className="l-foot "+(ok?"good":"bad");
 const s=e.s,tip=s?tipOf(s):"";
 let msg;
 if(ok){msg=`<h3>${typo?"You have a typo.":esc(praise())}</h3>${s?`<p>${typo?"Correct spelling: ":""}<b>${esc(nm(s))}</b> · <i>${esc(s.sci)}</i>${e.t==="venom"?` · ${vtxt(s.v)}`:""}</p>${tip?`<p class="why">${esc(tip)}</p>`:""}`:matchDone&&e.miss?`<p>${e.miss} mix-up${e.miss>1?"s":""} along the way.</p>`:""}`}
 else if(e.t==="match"){msg=`<h3>Skipped</h3><p class="why">These pairs will come back at the end.</p>`}
 else{
  let ans=`<b>${esc(nm(s))}</b> <i>${esc(s.sci)}</i>`;
  if(e.t==="tf")ans=nm(e.c)===nm(s)?`Yes, it is a ${esc(nm(s))}.`:`No, this is a <b>${esc(nm(s))}</b>.`;
  if(e.t==="venom")ans=missedDanger?`<b>⚠️ This is a ${esc(nm(s))}: dangerously venomous.</b> When you're not sure, treat a snake as dangerous and keep your distance.`
   :`<b>${esc(nm(s))}: ${vtxt(s.v).toLowerCase()}.</b> Backing away was still the safe call.`;
  const chosen=(e.t==="name"||e.t==="photo")&&L.sel!==null?e.o[L.sel]:e.t==="tf"&&nm(e.c)!==nm(s)?e.c:null;
  msg=`<h3>${skip?"Skipped":"Correct answer:"}</h3><p>${ans}</p>${tip?`<p class="why">${esc(tip)}</p>`:""}${chosen&&tipOf(chosen)?`<p class="why"><b>${esc(nm(chosen))}:</b> ${esc(tipOf(chosen))}</p>`:""}`;
 }
 fi.innerHTML=`<div class="fb"><div class="badge">${ok?IC.check.replace("currentColor","#58cc02"):IC.x.replace("currentColor","#ff4b4b")}</div><div>${msg}</div></div><button class="btn${ok?"":" red"}" id="go">Continue</button>`;
 $("#go").onclick=next;setTimeout(()=>$("#go")&&$("#go").focus(),30);
}
function next(){
 if(L.phase!=="feedback")return;
 if(!L.opts.practice&&!L.opts.timed&&S.hearts<=0){return outOfHearts()}
 if(!L.opts.timed&&!S.loveDone&&LOVE[S.answered]&&!(S.loveSeen||[]).includes(S.answered))return loveNote(S.answered);
 L.i++;showEx();
}
// A note for my wife: shown once ever, after her 6th and 7th answered snakes.
const LOVE={6:"My wife is so smart 💚",7:"Te amo, you're the love of my life ❤️"};
function loveNote(n){
 S.loveSeen=(S.loveSeen||[]).concat(n);if(n>=7)S.loveDone=1;save();
 L.phase="love";SND.done();confetti();
 $("#foot").className="l-foot";
 const hearts=Array.from({length:7},(_,i)=>`<span style="left:${10+Math.random()*80}%;animation-delay:${i*.18}s">💚</span>`).join("");
 $("#exb").innerHTML=`<div class="done-screen" style="padding:40px 0"><div class="love-mascot">${MASCOT}<span class="heartpop">💚</span></div><div class="love-bubble bubble" style="font-size:28px;font-weight:900;max-width:520px;text-align:center"><div class="love-hearts">${hearts}</div>${esc(LOVE[n])}</div></div>`;
 $("#footin").innerHTML=`<span></span><button class="btn" id="go">Continue</button>`;
 $("#go").onclick=()=>{L.phase="feedback";L.i++;showEx()};
 setTimeout(()=>$("#go")&&$("#go").focus(),30);
}
function outOfHearts(){
 modal(`<div class="hearts-row">${IC.heartG.replace("<svg",'<svg width="70" height="70"')}</div><h2>You ran out of hearts!</h2><p>Refill to keep going, or practice to earn hearts back.</p>
  <button class="btn blue wide" id="rf"${S.gems<REFILL?" disabled":""}>Refill for ${REFILL} gems</button><button class="btn plain wide" id="qq" style="color:var(--red)">End lesson</button>`,d=>{
  d.onclick=null;
  d.querySelector("#rf").onclick=()=>{S.gems-=REFILL;S.hearts=MAX_HEARTS;S.heartT=0;save();d.remove();L.i++;showEx()};
  d.querySelector("#qq").onclick=()=>{d.remove();closeLesson()};
 });
}
function finishLesson(){
 if(L.timer)clearInterval(L.timer);
 const o=L.opts,secs=Math.round((Date.now()-L.start)/1000),perfect=L.wrong===0&&!o.timed;
 let xp=o.timed?L.ok:o.xp+(perfect?5:0);
 const d=daily();
 S.xp+=xp;d.xp+=xp;d.lessons++;d.combo=Math.max(d.combo,L.maxCombo);if(perfect){d.perfect++;S.perfect++}S.lessons++;
 for(const [sci,r] of Object.entries(L.res))schedule(S.course,sci,r==="w");
 const c=cs(S.course);c.xp=(c.xp||0)+xp;
 if(o.node!=null&&o.node===c.pos)c.pos++;
 if(o.practice&&S.hearts<MAX_HEARTS){S.hearts++;if(S.hearts>=MAX_HEARTS)S.heartT=0}
 if(o.timed&&L.ok>(S.best[S.course]||0))S.best[S.course]=L.ok;
 let ext=false;
 if(S.last!==today()){S.streak=S.last===yesterday()?S.streak+1:1;S.last=today();ext=true}
 if(!S.days.includes(today()))S.days=S.days.concat(today()).slice(-30);
 const gems=claimQuests();
 save();SND.done();confetti();
 const answered=L.ok+L.wrong,acc=answered?Math.round(L.ok/(answered)*100):100;
 const accT=acc===100?"Amazing":acc>=85?"Great":acc>=70?"Good":"Keep going";
 const box=$("#lesson");
 // For my wife: her first finished lesson ever gets this headline, once.
 const firstEver=!o.timed&&!S.firstDone;if(firstEver){S.firstDone=1;save()}
 box.innerHTML=`<div class="done-screen"><div class="mascot">${MASCOT}</div><h1>${o.timed?`${L.ok} ${ANI(1)} in ${o.timed} seconds!`:firstEver?"Perfect, just like you":perfect?"Perfect lesson!":o.title==="Unit review"?"Unit complete!":"Lesson complete!"}</h1>
  <div class="tiles"><div class="tile" style="--c:var(--gold)"><small>Total XP</small><div>${IC.bolt}${xp}</div></div>
  <div class="tile" style="--c:var(--green)"><small>${accT}</small><div>🎯 ${acc}%</div></div>
  <div class="tile" style="--c:var(--blue)"><small>${secs<90?"Speedy":"Time"}</small><div>⏱ ${Math.floor(secs/60)}:${String(secs%60).padStart(2,"0")}</div></div></div>
  ${gems?`<p style="color:var(--blue-d)">Quest complete! +${gems} gems</p>`:""}${o.practice&&!o.timed?`<p style="color:var(--red)">+1 heart for practicing</p>`:""}
  <button class="btn" id="cont" style="min-width:240px">Continue</button></div>`;
 $("#cont").onclick=()=>ext?streakScreen():closeLesson();
 setTimeout(()=>$("#cont")&&$("#cont").focus(),50);
}
function streakScreen(){
 const box=$("#lesson");
 box.innerHTML=`<div class="done-screen"><div class="flame-big">🔥</div><div class="streak-num">${S.streak}</div><h1 style="color:var(--orange)">day streak!</h1>${weekHtml()}
  <p style="max-width:380px;color:var(--muted)">${S.streak===1?"You started a streak! Do a lesson every day to build it up.":"Keep it up! Practice every day to grow your streak."}</p>
  <button class="btn" id="cont" style="min-width:240px">Continue</button></div>`;
 $("#cont").onclick=closeLesson;setTimeout(()=>$("#cont").focus(),50);
}
document.addEventListener("keydown",e=>{
 if(!L)return;
 if($("#layer .modal"))return;
 if(e.key==="Escape")return quitLesson();
 const typing=document.activeElement&&document.activeElement.id==="tb";
 if(e.key==="Enter"){
  if(typing&&!e.shiftKey)e.preventDefault();
  const g=$("#go"),c=$("#cont");
  if(c){if(document.activeElement!==c)c.click();return}
  if(g&&!g.disabled&&document.activeElement!==g)g.click();
  return;
 }
 if(typing||L.phase!=="answer")return;
 const n=e.key==="0"?10:parseInt(e.key,10);if(!n)return;
 const cur=L.cur;
 if(cur.t==="match"){const k=cur.ss.length,side=n<=k?"l":"r",pos=n<=k?n-1:n-1-k,t=document.querySelectorAll(`#exb .mt[data-side="${side}"]`)[pos];if(t)t.click();return}
 if(document.querySelector(`#exb [data-o="${n-1}"]`))select(n-1);
});

// ---------- start ----------
setInterval(()=>{if(!L&&S.hearts<MAX_HEARTS){const h=S.hearts;tickHearts();if(S.hearts!==h)render()}},60e3);
render();
