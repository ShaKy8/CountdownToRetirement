/* Browser QA: ordinary-input mission, local-only boundary fixtures, and mobile. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { browser, wait } from './lib/arcade-browser.mjs';
const origin=(process.argv[2]||'http://localhost:8137').replace(/\/$/,''), out=process.argv[3]||'/tmp/elevator-progression-qa';
const live=process.argv.includes('--live');
if(!live&&!/^http:\/\/(localhost|127\.0\.0\.1):/.test(origin))throw Error('Fixture tests only run against a local preview; use --live for production smoke tests.');
await mkdir(out,{recursive:true});
const b=await browser(), results=[];
const gate=(ok,name,detail)=>{results.push({ok:!!ok,name,detail});console.log(`${ok?'PASS':'FAIL'} ${name}${detail?' '+JSON.stringify(detail):''}`);assert.ok(ok,name);};
const snap=()=>b.E('Elevator86App.snapshot()');
const until=async(fn,ms=4000)=>{const end=Date.now()+ms;while(Date.now()<end){if(await fn())return true;await wait(35);}return false;};
const tap=async code=>{await b.key(code);await b.key(code,false);};
async function setFloor(text){
 await b.click('#start-floor');
 await b.S('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA',modifiers:2,commands:['selectAll']});
 await b.S('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA'});
 await b.S('Input.insertText',{text});
}
async function collect(){
 const before=(await snap()).collected;
 await b.key('KeyE');await until(async()=>(await snap()).collected>before);await b.key('KeyE',false);
}
async function touch(selector,done){
 const point=await b.E(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}})()`);
 await b.S('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 if(done) await until(done);
 await b.S('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await wait(100);
}
async function fight(name,phone=false){
 const initial=await snap(),boss=initial.boss;
 gate(boss?.name===name&&boss.phase==='warn','boss arrives with advance warning '+name);
 const slug=name.toLowerCase()+(phone?'-touch':'');
 await b.screenshot(out+'/'+slug+'.png');
 const firing=phone?'[data-action=fire]':'KeyX';
 if(phone){
  await touch('[data-action=down]',async()=>(await snap()).player.crouch);
  gate((await snap()).player.floor===initial.player.floor,'touch crouches during lockdown');
 }
 // Use only key presses or touches. Keep firing and react to the beam cue.
 let down=false,jumped=-1;
 const dodge=async()=>{
  const s=await snap(),a=s.boss;
  if(!a)return true;
  if(a.attack==='low'&&a.phase==='warn'&&a.timer<.36&&jumped!==a.cycle){
   jumped=a.cycle;
   if(phone)await secondFinger('[data-action=jump]',true);
   else await tap('Space');
  }
  if(phone&&jumped===a.cycle&&a.phase==='open'&&second)await secondFinger('[data-action=jump]',false);
  const duck=a.attack!=='low'&&a.phase!=='open';
  if(duck!==down){
   down=duck;
   if(phone)await secondFinger('[data-action=down]',duck);
   else await b.key('ArrowDown',duck);
  }
  return false;
 };
 const point=async(selector,id)=>b.E(`(()=>{const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:${id}}})()`);
 const finger=phone?await point(firing,1):null;
 let second=null;
 async function secondFinger(selector,active){
  second=active?await point(selector,2):null;
  // Chromium ends the entire gesture on touchEnd. Repress FIRE alone.
  if(!active)await b.S('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await b.S('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:second?[finger,second]:[finger]});
 }
 if(phone)await b.S('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
 else await b.key(firing);
 const won=await until(dodge,22000);
 if(phone)await b.S('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 else{await b.key(firing,false);await b.key('ArrowDown',false);}
 const result=await snap();
 gate(won&&result.bossesDefeated===initial.bossesDefeated+1&&result.score===initial.score+2500&&result.lives===initial.lives&&result.health===initial.health&&result.cards===initial.cards&&result.collected===initial.collected,'clean '+(phone?'touch':'keyboard')+' defeat of '+name,{score:result.score,health:result.health});
 await wait(160);await b.screenshot(out+'/'+slug+'-cleared.png');
}
async function walk(x,fire=false){
 let s=await snap();const dir=s.player.x<x?'ArrowRight':'ArrowLeft';
 if(fire)await b.key('KeyX');await b.key(dir);
 const arrived=await until(async()=>{s=await snap();return s.mode!=='playing'||Math.abs(s.player.x-x)<9;},6500);
 await b.key(dir,false);if(fire)await b.key('KeyX',false);
 gate(arrived,'walk reaches target',{x,actual:s.player.x,mode:s.mode});
}
async function ride(floor){
 let s=await snap();if(s.player.floor===floor&&s.player.riding===null)return;
 const dir=s.player.floor<floor?'ArrowDown':'ArrowUp';await b.key(dir);
 const arrived=await until(async()=>{s=await snap();return s.player.floor===floor&&s.player.riding===null;},45000);
 await b.key(dir,false);gate(arrived,'lift reaches requested floor',floor);
}
async function fixture(level){
 await b.E(`(()=>{const s=window.qaState;s.level=${level-1};s.mode='escaped';Elevator86.next(s);s.enemies=[];s.spawnClock=1e6;if(s.floors===20){s.boss=null;s.beaten.add(0);s.beaten.add(10);}})()`);
 await wait(150);
}
async function captureFixture(){
 await b.E(`(()=>{const start=Elevator86.start;Elevator86.start=s=>{window.qaState=s;start(s)};const draw=ElevatorRenderer.prototype.draw;ElevatorRenderer.prototype.draw=function(...args){const r=draw.apply(this,args);window.qaCamera={...this.cam,w:this.w,h:this.h};return r};})()`);
 await b.click('#primary');
}
try {
 await b.size(1280,900);
 if(!live){
  await b.nav(origin+'/tests/elevator-browser.html');await b.loaded('document.querySelector("#run")','/tests/elevator-browser.html');await b.click('#run');
  gate(await until(async()=>{await b.S('Page.captureScreenshot',{format:'jpeg',quality:1});return b.E('/passed, \\d+ failed/.test(document.querySelector("#summary").textContent)');},90000),'existing browser harness completes');
  const summary=await b.E('document.querySelector("#summary").textContent');
  const failures=await b.E('[...document.querySelectorAll("#results .fail")].map(e=>e.textContent)');
  gate(failures.length===0,'existing restart/combat/storage/touch/layout checks', {summary,failures});
 }
 await b.nav(origin+'/elevator/');await b.loaded('window.Elevator86App','/elevator/');
 await setFloor('10');gate(await b.E('document.querySelector("#panel-kicker").textContent.includes("BOSS")'),'F10 warns of lockdown in the picker');
 await b.click('#primary');await tap('KeyP');const bossPause=await snap();await wait(200);
 gate(bossPause.boss.name==='VESPER'&&(await snap()).boss.timer===bossPause.boss.timer,'pause freezes boss windup');
 await tap('KeyP');await fight('VESPER');await collect();await walk(246);await ride(1);
 gate((await snap()).collected===1,'first file and lift available after a roof boss');
 await b.nav(origin+'/elevator/');await b.loaded('window.Elevator86App','/elevator/');await b.screenshot(out+'/desktop-ready.png');await b.click('#primary');
 // Guards can kill the agent en route. Resume at the actual file checkpoint
 // and take the lift again instead of walking toward the car on the wrong floor.
 for(const file of [...(await snap()).docs, {floor:7,x:675}]){
  for(let attempt=0;attempt<3;attempt++){
   let current=await snap();
   if(current.mode!=='playing')break;
   if(current.player.floor!==file.floor){await walk(246,true);await ride(file.floor);}
   await walk(file.x,true);
   current=await snap();
   if(current.mode==='escaped'||current.player.floor===file.floor)break;
   gate(current.lives<3,'recover after checkpoint respawn',current.player.floor);
  }
  if(file.floor===7)break;
  await collect();
  gate((await snap()).docs.some(d=>d.floor===file.floor&&d.taken),'normal keyboard play collects file',file.floor);
 }
 let s=await snap();gate(s.mode==='escaped','ordinary-input mission one escape (no fixtures)',{score:s.score,lives:s.lives,health:s.health});
 gate((await b.E('document.querySelector("#panel-copy").textContent')).includes('Next: 9 floors, 4 files.'),'victory describes actual next quota');
 await b.screenshot(out+'/mission-one-escaped.png');await b.click('#primary');s=await snap();
 gate(s.level===2&&s.floors===9&&s.docs.length===4,'real Next action adds floor but no file on mission two');
 await tap('KeyP');const paused=(await snap()).time;await wait(150);gate((await snap()).time===paused,'pause freezes the progressed mission');
 if(!live){
  await b.nav(origin+'/elevator/');await captureFixture();await fixture(2);
  await b.E("(()=>{const s=qaState;s.docs.forEach(d=>{d.taken=true;s.secured.add(d.index)});Object.assign(s.player,{x:645,floor:s.floors-1,y:Elevator86.floorY(s.floors-1)})})()");
  await walk(675);await b.click('#primary');s=await snap();gate(s.level===3&&s.floors===10&&s.docs.length===5,'mission three adds the first extra required file (boundary fixture)');
  await fixture(13);s=await snap();gate(s.floors===20&&s.docs.length===10,'mission 13 reaches twenty floors and ten files');
  await walk(246);await ride(19);await wait(500);
  let cam=await b.E('qaCamera');s=await snap();
  gate(Math.abs(cam.y-(Elevator86WorldHeight(s)-cam.h))<2&&s.player.y-cam.y<cam.h-15,'twenty-floor camera reaches ground and keeps player visible',{cam,player:s.player});
  gate(await b.E('document.querySelectorAll(".map-floor").length===20&&document.querySelector("#floor").textContent==="F01"'),'HUD and minimap show all twenty floors');
  await b.screenshot(out+'/twenty-floor-ground.png');
  await ride(18);const lower=(await snap()).docs.at(-1);await walk(lower.x);await collect();
  gate((await snap()).docs.at(-1).taken,'lower-floor document is collectible after full descent');
  await b.E("(()=>{const s=qaState;s.health=1;s.player.invul=0;s.bullets=[{x:s.player.x-15,y:s.player.y-24,vx:210,hostile:true,life:2}]})()");
  // The simulation can advance slower than wall time in a headless browser.
  await until(async()=>(await snap()).health===3,6500);
  s=await snap();gate(s.health===3&&s.player.floor===18&&s.player.x===lower.x&&s.docs.at(-1).taken,'twenty-floor death returns to the lower checkpoint');
  const previousRoute=s.docs.map(d=>[d.floor,d.x]);
  await b.E('qaState.docs.forEach(d=>{d.taken=true;qaState.secured.add(d.index)})');await walk(246);await ride(19);await walk(675);
  const copy=await b.E('document.querySelector("#panel-copy").textContent');gate(copy.includes('Next: 21 floors, 10 files.'),'twenty-floor victory offers floor 21');
  await b.screenshot(out+'/twenty-victory.png');await b.click('#primary');s=await snap();
  gate(s.level===14&&s.floors===21&&s.docs.length===10&&JSON.stringify(s.docs.map(d=>[d.floor,d.x]))!==JSON.stringify(previousRoute),'mission 14 adds floor 21 with a different file route');
  await b.E("(()=>{const s=qaState;for(let i=0;i<s.files;i++)s.secured.add(i);Object.assign(s.player,{x:645,floor:s.floors-1,y:Elevator86.floorY(s.floors-1)})})()");
  await walk(675);gate(await b.E('document.querySelector("#panel-copy").textContent.includes("Next: 22 floors, 11 files.")'),'victory shows the first quota above ten');
  await b.click('#primary');s=await snap();
  gate(s.floors===22&&s.files===11&&s.collected===0,'mission 15 starts with eleven required files');
  await fixture(1000000);s=await snap();gate(s.floors===1000007&&s.files===500003&&s.docs.length<=12&&s.enemies.length<=40,'millionth mission renders with bounded active guards');
  await b.E("(()=>{const s=qaState;const floor=s.floors-2;Object.assign(s.player,{x:246,floor,y:Elevator86.floorY(floor)});Object.assign(s.lifts[0],{floor,target:floor,y:s.player.y})})()");
  await ride(1000006);await wait(550);cam=await b.E('qaCamera');s=await snap();
  gate(Math.abs(cam.y-(Elevator86WorldHeight(s)-cam.h))<2&&await b.E('document.querySelectorAll(".map-floor").length===20&&document.querySelector(".map-floor.current span").textContent==="01"'),'camera and scrolling map reach a distant lobby');
  await b.screenshot(out+'/million-ground.png');
  await b.click('#restart');await b.click('#secondary');gate((await snap()).level===1000000,'cancel restart keeps high mission');
  await b.click('#restart');await b.click('#primary');s=await snap();gate(s.level===1&&s.floors===8&&s.docs.length===4,'confirmed restart resets progression to 8/4');
  await b.size(390,844,true);await fixture(13);
  await b.E("(()=>{const s=qaState;Object.assign(s.player,{x:246,floor:18,y:Elevator86.floorY(18),riding:null,grounded:true});Object.assign(s.lifts[0],{floor:18,target:18,y:Elevator86.floorY(18),moving:false,dwell:0})})()");
  await wait(450);await b.S('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await touch('[data-action=down]',async()=>(await snap()).player.floor===19);await wait(400);
  s=await snap();cam=await b.E('qaCamera');gate(s.player.floor===19&&s.player.y-cam.y<cam.h-15,'emulated phone touch rides to floor 20 with camera tracking');
  await b.screenshot(out+'/phone-twenty-floor-ground.png');
 }
 await b.nav(origin+'/elevator/');await b.loaded('window.Elevator86App','/elevator/');
 for(const value of ['0','-4','3.5','1e9','999999999999999999999']){
  await setFloor(value);
  gate(await b.E('document.querySelector("#primary").disabled')&&(await snap()).mode==='ready','reject invalid start '+value);
 }
 for(const [floor,files] of [[22,11],[50,25],[1000000,500000],[25,12]]){
  await setFloor(String(floor));
  const preview=await b.E('document.querySelector("#floor-summary").textContent');
  gate(preview.startsWith(files+' files')&&(await snap()).files===files,'preview and mission agree on F'+floor,preview);
 }
 await b.screenshot(out+'/quota-25.png');
 await tap('ArrowUp');gate((await snap()).files===13,'step from 25 to 26 adds one file');await tap('ArrowDown');
 gate(await b.E('document.querySelector("#start-floor").value==="25"&&document.querySelector("#floor-summary").textContent.includes("F26")'),'keyboard previews a custom start');
 await tap('Enter');s=await snap();gate(s.floors===25&&s.files===12&&s.level===1&&s.score===0&&s.mode==='playing','Enter begins a fresh 25-floor tower');
 await collect();await wait(200);s=await snap();
 gate(s.docs[0].taken&&s.collected===1&&await b.E('document.querySelector("#objective").textContent.includes("1/12 FILES · ↓ F23")'),'nearest remaining file appears on the HUD');
 await b.screenshot(out+'/floor-25.png');
 await b.click('#restart');await setFloor('2');await b.click('#secondary');s=await snap();
 gate(s.floors===25&&s.score===500&&s.docs[0].taken,'cancel preserves custom run and score');
 // Take the first detour with normal controls. Keep the card through a
 // regular ride, then fly past intermediate floors to the next red door.
 await walk(246); await ride(1); await wait(150);
 s=await snap();gate(s.gold[0].x===98&&s.gold[0].floor===1&&s.cards===0,'guarded gold detour on the floor below the roof');
 await b.screenshot(out+'/gold-door.png');
 await walk(98,true);
 await b.key('KeyE');await until(async()=>(await snap()).cards===1);await b.key('KeyE',false);
 s=await snap();gate(s.goldCount===1&&s.cards===1&&s.collected===1&&s.score>=1500,'keyboard steals gold separately from required files');
 await wait(140);
 await b.screenshot(out+'/gold-loot.png');await walk(246);await ride(2);
 s=await snap();gate(s.cards===1,'a normal lift ride keeps the keycard');
 await walk(s.docs[1].x,true);await collect();await walk(246,true);await wait(170);
 s=await snap();const dest=s.docs[2].floor;
 const prompt=await b.E('document.querySelector("#objective").textContent');
 gate(s.collected===2&&dest>3&&prompt.includes('EXPRESS TO F'+(s.floors-dest)),'preview names the express destination',prompt);
 await b.screenshot(out+'/express-ready.png');
 await tap('KeyE');gate(await until(async()=>(await snap()).lifts[0].express),'E starts an express ride');
 await tap('KeyP');const frozen=await snap();await wait(180);
 gate(frozen.paused&&frozen.cards===0&&(await snap()).player.y===frozen.player.y,'pause holds the express car without a second charge');
 await tap('KeyP');await b.screenshot(out+'/express-ride.png');
 await until(async()=>{const p=(await snap()).player;return p.floor===dest&&p.riding===null;});
 s=await snap();gate(s.player.floor===dest&&s.cards===0&&s.collected===2&&!s.docs[2].taken,'express skips stops but leaves the file to steal');
 await fight('SWITCH');
 await wait(160);
 gate(s.gold.some(g=>g.floor===dest)&&await b.E('document.querySelector("#objective").textContent.includes("2/12 FILES · → F20")'),'red guidance wins when a floor also has gold');
 await walk(98,true);await b.key('KeyE');await until(async()=>(await snap()).goldCount===2);await b.key('KeyE',false);
 s=await snap();gate(s.goldCount===2&&s.lives===4&&s.cards===1&&s.collected===2,'second gold earns a life and leaves the red file untouched');
 gate(await until(()=>b.E('document.querySelector("#lives").textContent==="4 LIVES"')),'fourth life appears on the HUD');
 await b.screenshot(out+'/gold-life.png');
 await b.click('#restart');await setFloor('1');await b.click('#primary');await collect();await walk(675);
 s=await snap();gate(s.mode==='escaped'&&s.floors===1&&s.goldCount===0&&s.cards===0,'playable one-floor run still requires a file and getaway');
 await b.click('#primary');s=await snap();gate(s.level===2&&s.floors===2&&s.docs.length===1,'custom victory adds one floor');
 await b.S('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 for(const [width,height] of [[320,568],[320,700],[390,844],[844,390],[568,320]]){
  await b.size(width,height,true);await b.nav(origin+'/elevator/');await b.loaded('window.Elevator86App','/elevator/');
  const layout=await b.E(`(()=>{const c=document.querySelector('.play-area').getBoundingClientRect(),screen=document.querySelector('.screen').getBoundingClientRect(),p=document.querySelector('.panel').getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,bottom:c.bottom,panel:p.top>=screen.top&&p.bottom<=screen.bottom,buttons:[...document.querySelectorAll('[data-action],#lower,#start-floor,#higher')].map(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height}})}})()`);
  gate(layout.scroll<=width&&layout.bottom<=height+2&&layout.panel,'phone layout and briefing remain contained '+width+'x'+height,layout);
  gate(layout.buttons.length===10&&layout.buttons.every(r=>r.width>=44&&r.height>=44),'touch targets stay at least 44px');
  await b.screenshot(out+`/phone-${width}x${height}.png`);
 }
 await b.size(390,844,true);await wait(300);
 await touch('#higher');await touch('#higher');await touch('#lower');
 gate(await b.E('document.querySelector("#start-floor").value==="9"'),'touch stepper selects floor 9');
 await setFloor('49');await touch('#higher');
 gate((await snap()).files===25,'touch stepper updates the quota at floor 50');
 await b.screenshot(out+'/phone-50.png');
 await touch('#primary');await fight('SWITCH',true);await touch('[data-action=use]',async()=>(await snap()).docs[0].taken);
 await touch('[data-action=right]',async()=>(await snap()).player.x>=239);
 await touch('[data-action=down]',async()=>(await snap()).player.floor===1);
 s=await snap();gate(s.floors===50&&s.files===25&&s.collected===1&&s.player.floor===1&&s.docs[0].taken,'touch collects a file and takes the lift on a chosen roof');
 await b.screenshot(out+'/touch-ride.png');
 await touch('[data-action=left]',async()=>(await snap()).player.x<=105);
 await touch('[data-action=use]',async()=>(await snap()).cards===1);
 s=await snap();gate(s.cards===1&&s.collected===1&&s.goldCount===1,'touch steals the optional gold file and earns a keycard');
 await b.screenshot(out+'/touch-gold.png');
 await touch('[data-action=right]',async()=>(await snap()).player.x>=239);
 await wait(180);gate(await b.E('document.querySelector(".use").classList.contains("express")'),'touch USE lights up at an express lift');
 await b.screenshot(out+'/touch-express.png');
 const nextFile=s.docs[1].floor;
 await touch('[data-action=use]');await until(async()=>{const p=(await snap()).player;return p.floor===nextFile&&p.riding===null;});
 s=await snap();gate(s.player.floor===nextFile&&s.player.riding===null&&s.cards===0&&s.collected===1,'touch spends one card to reach the next file floor');
 await b.size(568,320,true);await b.nav(origin+'/elevator/');await b.loaded('window.Elevator86App','/elevator/');
 await setFloor('30');await touch('#primary');await fight('CIPHER',true);
 await touch('#restart');await touch('#primary');
 gate((await snap()).boss?.hp===7&&(await snap()).bossesDefeated===0,'restart restores boss and resets its reward');
 gate(b.errors.length===0,'no uncaught browser exceptions',b.errors);
} finally {await writeFile(out+'/results.json',JSON.stringify(results,null,2));await b.close();}
console.log(`${results.length} browser gates passed`);
function Elevator86WorldHeight(s){return 170+(s.floors-1)*112+60;}
