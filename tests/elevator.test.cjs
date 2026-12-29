const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../elevator/engine.js');
const run = (s, input = {}, seconds = 1) => { for (let i = 0; i < Math.round(seconds * 60); i++) E.update(s, { ...input, jumpPressed: input.jumpPressed && i === 0 }); };
const game = (quiet = true) => { const s = E.createGame(86); E.start(s); if (quiet) { s.enemies = []; s.spawnClock = 1e6; } return s; };
const place = (s, x, floor = 0) => Object.assign(s.player, { x, floor, y: E.floorY(floor), vy: 0, grounded: true, riding: null, invul: 0 });
const guard = (x, floor = 0) => ({ x, y: E.floorY(floor), floor, dir: -1, speed: 0, cool: 99, aim: 0, alive: true, stun: 0, walk: 0 });

test('seeded missions are reproducible and have a reachable exit and distinct files', () => {
  const a = E.createGame(86), b = E.createGame(86); assert.deepEqual(a.enemies, b.enemies); assert.equal(a.floors, 8); assert.equal(a.docs.length, 4); assert.equal(a.lives, 3); assert.ok(a.docs.every(d => d.floor < a.floors - 1));
});
// Traversal-only fixtures model a return trip through already cleared floors.
function clearedRoute(s) {
  for(let f=s.floors%10; f<Math.min(s.floors,100); f+=10) s.beaten.add(f);
  s.boss=null;
}
function duel(roof=10) {
  const s=E.createGame(86,roof);E.start(s);E.update(s);
  assert.ok(s.boss);return s;
}
function untilPhase(s,phase) {
  for(let i=0;i<300 && s.boss && s.boss.phase!==phase;i++) E.update(s);
  assert.equal(s.boss?.phase,phase);
}
test('the displayed floor sets the boss, including a chosen roof and the first ten-floor mission',()=>{
  for(const h of [1,8,9,10,11,20,30,40,1000000,1000000000000]){
    const s=E.createGame(3,h);E.start(s);E.update(s);
    assert.equal(!!s.boss,h%10===0);
    assert.ok(s.enemies.every(e=>(h-e.floor)%10!==0));
    if(s.boss)assert.ok(s.boss.hp>=5&&s.boss.hp<=7);
  }
  const s=mission(3);E.update(s);assert.equal(s.boss.name,'VESPER');
  assert.equal(duel(20).boss.name,'SWITCH');assert.equal(duel(30).boss.name,'CIPHER');
  assert.equal(duel(40).boss.name,'VESPER');
});
test('landing locks both lifts, protects cards and allows crouching on the platform',()=>{
  const s=E.createGame(86,11);E.start(s);s.player.x=246;s.cards=1;
  run(s,{down:true},1.3);assert.equal(s.player.floor,1);assert.equal(s.boss.name,'VESPER');
  assert.ok(s.player.crouch);assert.equal(s.player.riding,null);assert.equal(E.expressTarget(s),null);
  for(const l of s.lifts){
    s.player.x=l.x;E.update(s,{usePressed:true});E.update(s,{up:true});
    assert.equal(s.cards,1);assert.ok(!l.moving);assert.equal(s.player.riding,null);
  }
  assert.ok(!s.enemies.some(e=>e.floor===1));
});
test('shield blocks gunfire, high beams punish standing and permit crouching',()=>{
  const s=duel(),b=s.boss;s.player.invul=0;
  run(s,{fire:true},1);assert.equal(b.hp,b.maxHp);assert.equal(s.health,3);
  untilPhase(s,'beam');run(s,{},.12);assert.equal(s.health,2);
  const safe=duel();safe.player.invul=0;run(safe,{down:true},3);
  assert.equal(safe.health,3);assert.ok(safe.events.some(e=>e.type==='beam'));
});
test('low beam can be jumped on cue but still hits a crouching player',()=>{
  for(const jump of [true,false]){
    const s=duel(20);s.player.invul=0;
    while(s.boss.phase==='warn'&&s.boss.timer>.32) E.update(s);
    assert.equal(s.boss.attack,'low');
    run(s,{jumpPressed:jump,down:!jump},.52);assert.equal(s.health,jump?3:2);
  }
});
test('a ceiling lamp breaks the shield once and creates a firing window',()=>{
  const s=duel(20),b=s.boss,l=s.lights[0];
  s.bullets.push({x:l.x-14,y:l.y,vx:560,hostile:false,life:1});run(s,{},.7);
  assert.ok(l.broken);assert.equal(b.hp,b.maxHp-2);assert.equal(b.phase,'open');
  run(s,{fire:true},.8);assert.ok(b.hp<b.maxHp-2);
});
test('all three bosses can be beaten without damage through normal inputs and pay exactly once',()=>{
  for(const roof of [10,20,30,1000000]){
    const s=duel(roof);s.player.invul=0;
    for(let i=0;i<1800&&s.boss;i++){
      const b=s.boss;
      E.update(s,{fire:true,down:b.attack!=='low'&&b.phase!=='open',jumpPressed:b.phase==='warn'&&b.attack==='low'&&b.timer<.32&&s.player.grounded});
    }
    assert.equal(s.health,3);assert.equal(s.boss,null);assert.equal(s.score,2500);
    assert.equal(s.kills,1);assert.equal(s.beaten.size,1);assert.equal(s.secured.size,0);
    assert.equal(s.events.filter(e=>e.type==='bossDown').length,1);
    s.player.x=246;run(s,{down:true},.1);run(s,{},1.1);run(s,{up:true},.2);run(s,{},1);
    assert.equal(s.player.floor,0);assert.equal(s.boss,null);assert.equal(s.score,2500);
    s.mode='escaped';E.next(s);assert.equal(s.beaten.size,0);
  }
});
test('boss health persists through a checkpoint death, retries get a fresh warning',()=>{
  const s=duel();s.player.invul=0;
  while(s.boss.phase!=='open')E.update(s,{down:true});
  run(s,{fire:true},1.2);const hp=s.boss.hp;assert.ok(hp<s.boss.maxHp);
  s.health=1;for(let i=0;i<180&&s.boss;i++) E.update(s);run(s,{},1.7);
  assert.equal(s.lives,2);assert.equal(s.health,3);assert.equal(s.boss.hp,hp);
  assert.equal(s.boss.phase,'warn');assert.ok(s.boss.timer>1);assert.equal(s.boss.clean,false);
});
test('taking a hit removes the flawless bonus, and holding Down after a win cannot ride away',()=>{
  const s=duel();s.player.x=246;s.player.invul=0;
  untilPhase(s,'beam');assert.equal(s.health,2);
  for(let i=0;i<700&&s.boss;i++)E.update(s,{down:true,fire:true});
  assert.equal(s.boss,null);assert.equal(s.score,2000);run(s,{down:true},1.3);
  assert.equal(s.player.floor,0);assert.equal(s.player.riding,null);
  E.update(s,{});E.update(s,{down:true});assert.equal(s.player.riding,0);
});
test('Cipher fires two distinct high pulses with a safe gap, then a low attack',()=>{
  const s=duel(30);run(s,{down:true},4.1);
  assert.equal(s.events.filter(e=>e.type==='beam').length,2);assert.equal(s.health,3);
  assert.equal(s.boss.attack,'low');assert.equal(E.bossHint(s.boss),'GET READY');
});
test('a jump shot from the roof spawn drops the lamp using normal controls',()=>{
  const s=duel(20);run(s,{fire:true,jumpPressed:true},1.5);
  assert.ok(s.lights[0].broken);assert.equal(s.boss.phase,'open');assert.ok(s.boss.hp<=4);
});
test('express skips intermediate bosses but engages on a boss landing',()=>{
  const s=E.createGame(86,11);E.start(s);s.cards=1;s.player.x=246;s.secured.add(0);
  E.update(s,{usePressed:true});run(s,{},1);assert.equal(s.player.floor,2);assert.equal(s.boss,null);assert.equal(s.beaten.size,0);
  const t=E.createGame(86,12);E.start(t);t.cards=1;t.player.x=246;t.secured.add(0);
  E.update(t,{usePressed:true});run(t,{},1);assert.equal(t.player.floor,2);assert.equal(t.boss.name,'VESPER');
});
test('ready, escaped and gameover states freeze simulation', () => { for (const mode of ['ready', 'escaped', 'gameover']) { const s = game(); s.mode = mode; const before = JSON.stringify(s); run(s, { right: true, fire: true }); assert.equal(JSON.stringify(s), before); } });
test('walking is frame-rate independent at fixed simulation steps and clamped to walls', () => { const s = game(); run(s, { right: true }); assert.ok(Math.abs(s.player.x - 273) < .001); run(s, { left: true }, 20); assert.equal(s.player.x, 30); run(s, { right: true }, 20); assert.equal(s.player.x, 738); });
test('jump rises above head-height shots and returns to the same floor', () => { const s = game(); run(s, { jumpPressed: true }, .2); assert.ok(s.player.y < E.floorY(0) - 35); assert.equal(s.player.grounded, false); run(s, {}, 1); assert.equal(s.player.y, E.floorY(0)); assert.equal(s.player.grounded, true); });
test('ducking slows movement and a standing-height enemy shot passes over', () => { const s = game(); place(s, 150); s.bullets.push({ x: 100, y: E.floorY(0) - 24, vx: 210, hostile: true, life: 2 }); run(s, { down: true }, .5); assert.equal(s.health, 3); assert.equal(s.player.crouch, true); const x = s.player.x; run(s, { down: true, right: true }, .2); assert.ok(s.player.x - x < 15); });
test('standing takes a hit, invulnerability prevents burst deaths', () => { const s = game(); place(s, 150); for (let i = 0; i < 4; i++) s.bullets.push({ x: 120 - i, y: E.floorY(0) - 24, vx: 210, hostile: true, life: 2 }); run(s, {}, .4); assert.equal(s.health, 2); assert.ok(s.player.invul > 0); });
test('holding fire rate-limits shots; bullets kill and score', () => { const s = game(); s.enemies = [guard(240)]; run(s, { fire: true }, .6); assert.equal(s.kills, 1); assert.equal(s.score, 100); assert.ok(s.events.filter(e => e.type === 'shot').length <= 3); });
test('fast consecutive kills build a score chain and timeout resets it', () => { const s = game(); s.enemies = [guard(240), guard(340)]; run(s, { fire: true }, 1); assert.equal(s.kills, 2); assert.equal(s.score, 300); run(s, {}, 5); s.enemies = [guard(240)]; run(s, { fire: true }); assert.equal(s.chain, 1); assert.equal(s.score, 400); });
test('enemy telegraphs before firing and difficulty remains bounded', () => { const s = game(); place(s, 150); const e = guard(300); e.cool = 0; s.enemies = [e]; run(s, {}, .1); assert.ok(e.aim > 0); assert.equal(s.bullets.length, 0); run(s, {}, .6); assert.ok(s.bullets.some(b => b.hostile)); });
test('jump shots drop ceiling lights, killing underneath and stunning nearby guards', () => { const s = game(); const l = s.lights[0]; s.enemies = [guard(l.x), guard(l.x + 90)]; s.bullets = [{ x: l.x - 30, y: l.y, vx: 560, hostile: false, life: 2 }]; run(s, {}, .8); assert.equal(l.broken, true); assert.equal(s.kills, 1); assert.equal(s.score, 250); assert.ok(s.enemies[0].stun > 0); });
test('file requires a deliberate hold, can be cancelled, and scores only once', () => { const s = game(); run(s, { use: true }, .2); assert.equal(s.docs[0].taken, false); run(s, {}, .3); assert.equal(s.docs[0].progress, 0); run(s, { up: true }, .7); assert.equal(s.docs[0].taken, true); assert.equal(s.score, 500); run(s, { use: true }, 2); assert.equal(s.score, 500); assert.equal(s.checkpoint.floor, 0); });
test('a lift takes the player exactly one floor and can be ridden repeatedly', () => { const s = game(); place(s, 246); run(s, { down: true }, .1); assert.equal(s.player.riding, 0); run(s, {}, 1); assert.equal(s.player.floor, 1); assert.equal(s.player.y, E.floorY(1)); run(s, { down: true }, 1.1); assert.ok(s.player.floor >= 2); });
test('an absent lift can be called, arrives without moving its caller, then boards', () => { const s = game(); place(s, 514, 0); run(s, { down: true }, .05); assert.equal(s.lifts[1].target, 0); assert.equal(s.player.riding, null); run(s, {}, 3); assert.equal(s.lifts[1].floor, 0); assert.equal(s.player.floor, 0); run(s, { down: true }, .1); assert.equal(s.player.riding, 1); });
test('E calls a nearby car and does not teleport to a distant lift', () => { const s = game(); place(s, 470, 0); E.update(s, { usePressed: true }); assert.equal(s.lifts[1].target, 0); assert.equal(s.player.x, 470); });
test('lifts stop at roof and ground; jumping cannot detach from a moving car', () => { const s = game(); place(s, 246); run(s, { up: true }, 1); assert.equal(s.player.floor, 0); run(s, { down: true }, .2); E.update(s, { jumpPressed: true, right: true }); assert.equal(s.player.grounded, true); assert.equal(s.player.x, 246); run(s, { down: true }, 20); assert.equal(s.player.floor, 7); assert.equal(s.player.riding, null); });
test('medkits are one-shot and health is capped', () => { const s = game(); place(s, 370, 3); s.health = 2; run(s, {}, .1); assert.equal(s.health, 3); assert.equal(s.score, 100); s.health = 1; run(s, {}, .2); assert.equal(s.health, 1); });
test('death spends one life, respawns at last document, and preserves files', () => { const s = game(); place(s, 664, 2); run(s, { use: true }, .7); assert.equal(s.docs[1].taken, true); place(s, 500, 3); s.health = 1; s.bullets = [{ x: 485, y: s.player.y - 24, vx: 210, hostile: true, life: 2 }]; run(s, {}, .1); assert.equal(s.lives, 2); run(s, {}, 2); assert.equal(s.health, 3); assert.equal(s.player.floor, 2); assert.equal(s.player.x, 664); assert.ok(s.player.invul > 0); assert.ok(s.docs[1].taken); });
test('last life shows gameover without a negative life or score', () => { const s = game(); place(s, 150); s.health = 1; s.lives = 1; s.bullets = [{ x: 130, y: s.player.y - 24, vx: 210, hostile: true, life: 2 }]; run(s, {}, 1); assert.equal(s.mode, 'gameover'); assert.equal(s.lives, 0); assert.equal(s.health, 0); });
test('escape is locked until every file has been secured', () => { const s = game(); place(s, 690, 7); run(s, {}, .1); assert.equal(s.mode, 'playing'); s.docs.forEach(d => { d.taken = true; s.secured.add(d.index); }); run(s, {}, .1); assert.equal(s.mode, 'escaped'); assert.ok(s.bonus > 0); const score = s.score; run(s, {}, 5); assert.equal(s.score, score); });
test('next mission increases floors and guards, preserves score, and replenishes life/health', () => { const s = game(); s.mode = 'escaped'; s.score = 4200; s.health = 2; E.next(s); assert.equal(s.level, 2); assert.equal(s.floors, 9); assert.equal(s.score, 4200); assert.equal(s.lives, 4); assert.equal(s.health, 3); assert.equal(s.mode, 'playing'); assert.ok(s.enemies.length > 8); assert.ok(s.docs.every(d => !d.taken)); });
test('twenty wins add twenty floors while lives, guards and shots stay bounded', () => { const s = game(); for (let i = 0; i < 20; i++) { s.mode = 'escaped'; E.next(s); } assert.equal(s.floors, 28); assert.equal(s.lives, 5); run(s, { fire: true }, 30); assert.ok(s.enemies.length <= 60); assert.ok(s.bullets.length < 50); assert.ok(s.particles.length < 250); });
test('entire mission is traversable using only movement, lift and use inputs', () => {
  const s = game();
  const walk = x => { let limit = 600; while (s.mode === 'playing' && Math.abs(s.player.x - x) > 2 && limit--) E.update(s, { left: s.player.x > x, right: s.player.x < x }); assert.ok(limit > 0); };
  const ride = f => { walk(246); let limit = 1800; while ((s.player.floor !== f || s.player.riding !== null) && limit--) E.update(s, { down: s.player.floor < f, up: s.player.floor > f }); assert.ok(limit > 0); };
  for (const d of s.docs) { ride(d.floor); walk(d.x); run(s, { use: true }, .7); assert.equal(d.taken, true); }
  ride(s.floors - 1); walk(665); assert.equal(s.mode, 'escaped'); assert.equal(s.totalDocs, 4); assert.ok(s.score >= 2000);
});
test('every game asset is explicitly deployed, stamped and discoverable', () => {
  const root = path.join(__dirname, '..'), deploy = fs.readFileSync(path.join(root, '.github/workflows/deploy.yml'), 'utf8');
  for (const file of fs.readdirSync(path.join(root, 'elevator'))) assert.ok(deploy.includes(`--include 'elevator/${file}'`), `${file} must deploy`);
  assert.ok(deploy.includes("- 'elevator/**'"));
  for (const file of ['index.html', '404.html', 'sitemap.xml']) assert.ok(fs.readFileSync(path.join(root, file), 'utf8').includes('/elevator/'));
  assert.ok(fs.readFileSync(path.join(root, 'scripts/stamp-assets.mjs'), 'utf8').includes("'elevator/index.html'"));
});

function mission(level, quiet = true) {
  const s = game(false);
  if (level > 1) { s.level = level - 1; s.mode = 'escaped'; E.next(s); }
  if (quiet) { s.enemies = []; s.spawnClock = 1e6; }
  return s;
}

test('the chosen height sets the quota even beyond twenty floors', () => {
  for (const [roof, files] of [[1,1],[2,1],[3,2],[8,4],[9,4],[20,10],[21,10],[22,11],[25,12],[26,13],[50,25],[101,50],[1000000,500000],[1000000000000,500000000000]]) {
    assert.equal(E.missionPlan(1, roof).files, files, 'F' + roof);
    if (roof >= 8) assert.equal(E.missionPlan(roof - 7).files, files);
  }
});
test('one floor each mission adds another file every other mission', () => {
  const expected = [[8,4],[9,4],[10,5],[11,5],[12,6],[13,6],[14,7],[15,7],
    [16,8],[17,8],[18,9],[19,9],[20,10],[21,10],[22,11],[23,11],[24,12]];
  const s = game();
  expected.forEach(([floors, files], i) => {
    assert.equal(s.level, i + 1);
    assert.equal(s.floors, floors, `mission ${i + 1} height`);
    assert.equal(s.files, files, `mission ${i + 1} required files`);
    s.mode = 'escaped'; E.next(s);
  });
});
test('a selected roof starts a fresh run, adds one on escape and keeps the score', () => {
  for (const roof of [1, 2, 3, 4, 7, 8, 19, 20, 21, 50, 1000000]) {
    const s = E.createGame(86, roof); E.start(s);
    assert.equal(s.floors - s.player.floor, roof);
    assert.equal(s.level, 1); assert.equal(s.score, 0);
    assert.ok(s.lifts.every(l => l.floor >= 0 && l.floor < roof));
    assert.ok(s.supplies.every(m => m.floor >= 0 && m.floor < roof));
    assert.equal(new Set(s.docs.map(d => d.floor)).size, s.docs.length);
    assert.ok(s.docs.length > 0 && s.docs.every(d => d.floor >= 0 && d.floor < roof));
    run(s, {use:true}, .7); assert.ok(s.docs[0].taken);
    if (roof === 1000000) {
      assert.equal(s.files, 500000); assert.ok(s.docs.length <= 12);
      place(s, 680, roof - 1); E.update(s); assert.equal(s.mode, 'playing');
      s.mode = 'escaped';
    } else {
      for (let i=1; i<s.files; i++) s.secured.add(i);
      place(s, 680, roof - 1); E.update(s);
    }
    assert.equal(s.mode, 'escaped'); const score = s.score;
    E.next(s); assert.equal(s.floors, roof + 1); assert.equal(s.score, score);
    assert.equal(s.level, 2); assert.equal(s.player.floor, 0);
  }
});
test('all missions distribute unique reachable documents from roof through the lower floors', () => {
  for (const level of [...Array.from({length:60}, (_,i)=>i+1), 999, 1000000, Number.MAX_SAFE_INTEGER]) {
    const s = mission(level);
    assert.equal(s.docs[0].floor, 0);
    assert.equal(s.docs[0].x, 98, 'familiar first document stays beside spawn');
    assert.equal(E.documentAt(s,s.files-1).floor, s.floors - 2, `mission ${level} has a file just above getaway`);
    const maxGap = Math.ceil((s.floors - 2) / (s.files - 1)) + 1;
    let previous = -1;
    for (let i = 0; i < s.files; i++) {
      const d = E.documentAt(s,i);
      assert.ok(d.floor > previous && d.floor < s.floors - 1 && [98,664].includes(d.x));
      assert.ok(d.floor-previous <= maxGap, 'files span the full height evenly');
      previous = d.floor;
    }
    assert.equal(s.worldH, E.floorY(s.floors-1)+60);
  }
});
test('growing towers rotate file routes and guard posts past twenty', () => {
  const twenty = [13,14,15,16].map(level=>mission(level,false));
  assert.equal(new Set(twenty.map(s=>JSON.stringify(s.docs.map(d=>[d.floor,d.x])))).size, 4);
  assert.notDeepEqual(twenty[0].enemies.map(e=>[e.x,e.dir]),twenty[1].enemies.map(e=>[e.x,e.dir]));
  assert.ok(twenty[2].enemies.some(e=>e.sentry));
  assert.ok(twenty[2].enemies.some(e=>!e.sentry));
  assert.notDeepEqual(twenty[2].enemies.filter(e=>e.sentry).map(e=>e.floor),twenty[3].enemies.filter(e=>e.sentry).map(e=>e.floor));
  for (const s of twenty) { assert.equal(s.floors, s.level + 7); assert.equal(s.files,Math.floor(s.floors/2)); assert.equal(s.enemies.length, s.floors===20?34:s.floors===23?32:33); }
});
test('sentries hold their post and telegraph shots; patrollers keep moving', () => {
  const s=mission(15,false);s.spawnClock=1e6;
  const sentry=s.enemies.find(e=>e.sentry), patrol=s.enemies.find(e=>!e.sentry);
  const sx=sentry.x, px=patrol.x;run(s,{},.5);
  assert.equal(sentry.x,sx);assert.equal(sentry.walk,0);assert.notEqual(patrol.x,px);
  place(s,sentry.x-80,sentry.floor);sentry.cool=0;run(s,{},.05);
  assert.ok(sentry.aim>0);assert.equal(sentry.x,sx);
});
test('very high missions retain bounded difficulty, effects and entity counts', () => {
  const s=mission(1000000,false);s.player.invul=1e6;
  assert.equal(s.floors,1000007);assert.equal(s.files,500003);assert.ok(s.docs.length<=12);assert.equal(s.lights.length,20);
  assert.ok(s.enemies.every(e=>Number.isFinite(e.speed)&&e.speed<=60));
  run(s,{fire:true},60);
  assert.ok(s.enemies.length<=57);assert.ok(s.bullets.length<50);assert.ok(s.particles.length<250);
  assert.ok(s.bullets.every(b=>Math.abs(b.vx)<=560));
  assert.ok(s.spawnClock<=8);assert.ok(Number.isFinite(s.player.y));
});
test('both elevators traverse all twenty floors in both directions and stop at boundaries', () => {
  for (const lift of [0,1]) {
    const s=mission(13);clearedRoute(s);place(s,s.lifts[lift].x,0);
    run(s,{down:true},26);assert.equal(s.player.floor,19);assert.equal(s.player.y,E.floorY(19));assert.equal(s.player.riding,null);
    run(s,{up:true},24);assert.equal(s.player.floor,0);assert.equal(s.player.y,E.floorY(0));assert.equal(s.player.riding,null);
  }
});
test('tall tower checkpoint deaths preserve the lower-floor objective and cleanly respawn', () => {
  const s=mission(16);clearedRoute(s);
  s.player.x=246;s.player.invul=100;
  while(s.player.floor<s.floors-2 && s.time<30) E.update(s,{down:true});
  const file=s.docs.at(-1);assert.equal(file.floor,s.floors-2);
  place(s,file.x,file.floor);run(s,{use:true},.7);
  assert.ok(file.taken);place(s,500,s.floors-1);s.health=1;
  s.bullets=[{x:485,y:s.player.y-24,vx:210,hostile:true,life:2}];run(s,{},2);
  assert.equal(s.lives,3);assert.equal(s.player.floor,s.floors-2);assert.equal(s.player.x,file.x);assert.equal(s.health,3);assert.ok(file.taken);
});
test('expanded building gets proportionate alarm and escape-time budgets', () => {
  const first=mission(1), twenty=mission(13);
  assert.equal(first.alarmAt,150);assert.equal(first.escapeBudget,1800);
  assert.equal(twenty.alarmAt,270);assert.equal(twenty.escapeBudget,2400);
  const later=mission(1000000);assert.ok(later.alarmAt>twenty.alarmAt);assert.ok(later.escapeBudget>twenty.escapeBudget);
  twenty.time=200;twenty.docs.forEach(d=>{d.taken=true;twenty.secured.add(d.index);});place(twenty,690,19);E.update(twenty);
  assert.equal(twenty.mode,'escaped');assert.equal(twenty.bonus,2000);
});
test('growing layouts beyond twenty can be fully cleared using walking, lifts, boss combat and collection', () => {
  for (const level of [2,3,12,13,14,15,16,81]) {
    const s=mission(level);s.player.invul=1e5;
    const walk=x=>{let limit=600;while(s.mode==='playing'&&Math.abs(s.player.x-x)>2&&limit--)E.update(s,{left:s.player.x>x,right:s.player.x<x});assert.ok(limit>0,`mission ${level} walk`);};
    const ride=f=>{walk(246);let limit=2400;while((s.player.floor!==f||s.player.riding!==null||s.boss)&&limit--)E.update(s,s.boss?{fire:true}:{down:s.player.floor<f,up:s.player.floor>f});assert.ok(limit>0,`mission ${level} lift`);};
    for(let i=0;i<s.files;i++){const file=E.documentAt(s,i);ride(file.floor);walk(file.x);run(s,{use:true},.7);assert.ok(s.secured.has(i));}
    ride(s.floors-1);walk(665);assert.equal(s.mode,'escaped');assert.equal(s.totalDocs,s.files);assert.equal(s.beaten.size,Math.floor(s.floors/10));
  }
});
test('invalid start values cannot build a broken tower', () => {
  for (const n of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER, '14']) {
    assert.equal(E.validStart(n), false);
    assert.equal(E.createGame(123, n).floors, 8);
  }
});
test('a million-floor roof streams guards and preserves kills and damage after backtracking', () => {
  const s = E.createGame(86, 1000000); E.start(s);clearedRoute(s);
  s.player.invul=1e6; s.spawnClock=1e6;
  const light = s.lights[0];
  s.bullets = [{x:light.x-30,y:light.y,vx:560,hostile:false,life:2}];
  run(s,{},.8);
  const enemy = s.enemies.find(e=>e.floor === 1);
  s.bullets = [{x:enemy.x-10,y:enemy.y-24,vx:560,hostile:false,life:2}];
  E.update(s);assert.equal(s.kills,1);
  s.player.x=246;run(s,{down:true},45);
  assert.ok(s.player.floor>40);
  assert.equal(s.lights.length,20);
  assert.ok(s.lights.every(l=>Math.abs(l.floor-s.player.floor)<=10));
  assert.equal(s.enemies.length,18);
  run(s,{up:true},48);
  assert.equal(s.player.floor,0);assert.ok(s.lights[0].broken);
  assert.ok(!s.enemies.some(e=>e.floor===1));
});
test('a far lift is callable and a distant death returns to a populated checkpoint floor', () => {
  const s=mission(1000000,false);
  place(s,246,s.floors-1);s.player.invul=10;
  run(s,{up:true},.05);run(s,{},4.2);assert.equal(s.lifts[0].floor,s.floors-1);
  run(s,{up:true},.1);run(s,{},1);
  assert.equal(s.player.floor,s.floors-2);assert.ok(s.lights.some(l=>l.floor===s.player.floor));
  s.health=1;s.player.invul=0;
  s.bullets=[{x:240,y:s.player.y-24,vx:210,hostile:true,life:2}];
  run(s,{},2);assert.equal(s.health,3);assert.equal(s.player.floor,0);assert.equal(s.lights[0].floor,0);
  assert.ok(s.enemies.some(e=>e.floor===1));
});
test('a distant missed file blocks escape, guides the return and scores only once', () => {
  const s=E.createGame(86,50); E.start(s);clearedRoute(s); s.player.invul=1e6;s.spawnClock=1e6;
  function ride(floor) {
    s.player.x=246;
    for(let i=0; i<4000 && s.player.floor!==floor; i++) E.update(s,{up:floor<s.player.floor,down:floor>s.player.floor});
    assert.equal(s.player.floor,floor);
  }
  function steal(i) {
    const d=E.documentAt(s,i); ride(d.floor); s.player.x=d.x;
    run(s,{use:true},.7); assert.ok(s.secured.has(i));
  }
  for(let i=1;i<25;i++) steal(i);
  ride(49);s.player.x=680;E.update(s);
  assert.equal(s.mode,'playing');assert.equal(s.secured.size,24);
  assert.ok(s.docs.every(d=>d.taken));assert.equal(E.nearestDocument(s).floor,0);
  const score=s.score;steal(1);assert.equal(s.score,score);
  steal(0);assert.equal(s.score,score+500);assert.equal(E.nearestDocument(s),null);
  ride(49);s.player.x=680;E.update(s);assert.equal(s.mode,'escaped');
  E.next(s);assert.equal(s.files,25);assert.equal(s.secured.size,0);
  assert.equal(s.totalDocs,25);assert.equal(E.nearestDocument(s).floor,0);
});
test('very tall custom starts require no upfront list of all red doors', () => {
  const s=E.createGame(86,1000000000000);
  assert.equal(s.files,500000000000);assert.ok(s.docs.length<=12);
  assert.equal(E.documentAt(s,s.files-1).floor,s.floors-2);
  assert.equal(E.nearestDocument(s).index,0);
});
test('gold doors are guarded, optional and separate from red files and supplies', () => {
  for (const roof of [1,2,3,4,8,20,21,22,23,50,1000000]) {
    const s=E.createGame(86,roof);
    assert.equal(s.gold.length,Math.min(5,Math.floor((roof+1)/4)));
    for (const g of s.gold) {
      assert.ok(g.floor>0 && g.floor<roof-1 && [98,664].includes(g.x));
      assert.ok(!s.docs.some(d=>d.floor===g.floor && d.x===g.x));
      if ((roof-g.floor)%10) assert.ok(s.enemies.some(e=>e.floor===g.floor && e.warden && e.sentry && Math.abs(e.x-g.x)<100));
    }
  }
  const s=game();
  s.docs.forEach(d=>s.secured.add(d.index));place(s,680,7);E.update(s);
  assert.equal(s.mode,'escaped');assert.equal(s.looted.size,0);
});
test('gold gives points and a card once per door, with a life for each pair up to five', () => {
  const s=E.createGame(86,17);E.start(s);s.enemies=[];s.spawnClock=1e6;
  const first=s.gold[0];place(s,first.x,first.floor);
  run(s,{use:true},.35);run(s,{},.5);
  assert.equal(first.progress,0);assert.equal(s.cards,0);assert.equal(s.score,0);
  for(const [i,g] of s.gold.entries()){
    place(s,g.x,g.floor);
    if(i===3)s.lives=5;
    run(s,i%2?{up:true}:{use:true},2);
    assert.ok(g.taken);assert.equal(s.cards,i+1);assert.equal(s.score,1000*(i+1));
    assert.equal(s.lives,[3,4,4,5][i]);
  }
  assert.equal(s.secured.size,0);assert.equal(s.totalDocs,0);assert.equal(s.checkpoint.floor,0);
  place(s,680,16);E.update(s);assert.equal(s.mode,'playing');
  s.mode='escaped';E.next(s);assert.equal(s.score,4000);assert.equal(s.cards,0);assert.equal(s.looted.size,0);
});
test('express uses one card to reach the nearest missing file without collecting it', () => {
  const s=game();s.cards=2;place(s,246);E.update(s,{usePressed:true});
  assert.equal(s.player.riding,null);assert.equal(s.cards,2);
  s.secured.add(0);s.docs[0].taken=true;
  E.update(s,{usePressed:true});assert.equal(s.lifts[0].target,2);assert.ok(s.lifts[0].express);
  assert.equal(s.cards,1);assert.ok(s.player.y>E.floorY(0)&&s.player.y<E.floorY(2));
  run(s,{jumpPressed:true,use:true},.85);
  assert.equal(s.player.floor,2);assert.equal(s.player.riding,null);assert.equal(s.cards,1);
  assert.equal(s.secured.size,1);assert.ok(!s.docs[1].taken);assert.ok(!s.lifts[0].express);
  assert.equal(s.events.filter(e=>e.type==='express').length,1);
});
test('calling an empty car, jumping and ordinary rides never spend a card', () => {
  const s=game();s.cards=1;s.secured.add(0);place(s,514);
  E.update(s,{usePressed:true});assert.equal(s.cards,1);assert.equal(s.lifts[1].target,0);
  run(s,{},3);E.update(s,{jumpPressed:true});E.update(s,{usePressed:true});assert.equal(s.cards,1);
  run(s,{},1);E.update(s,{down:true,usePressed:true});E.update(s,{usePressed:true});run(s,{},1);
  assert.equal(s.player.floor,1);assert.equal(s.cards,1);
  E.update(s,{usePressed:true});run(s,{},1);assert.equal(s.player.floor,2);assert.equal(s.cards,0);
  s.secured.add(1);E.update(s,{usePressed:true});assert.equal(s.player.riding,null);
});
test('a missed roof file is reachable by express, then a final card takes you to the lobby', () => {
  const s=E.createGame(86,80);E.start(s);clearedRoute(s);s.cards=3;s.player.invul=100;
  for(let i=1;i<s.files;i++)s.secured.add(i);
  s.player.x=246;run(s,{down:true},85);assert.equal(s.player.floor,79);
  E.update(s,{usePressed:true});run(s,{},2);assert.equal(s.player.floor,0);assert.equal(s.firstFloor,0);
  assert.equal(s.cards,2);assert.ok(!s.docs[0].taken);
  s.secured.add(0);E.update(s,{usePressed:true});run(s,{},2);assert.equal(s.player.floor,79);
  assert.equal(s.firstFloor,60);assert.equal(s.cards,1);assert.equal(s.mode,'playing');
  E.update(s,{usePressed:true});assert.equal(s.cards,1);s.player.x=680;E.update(s);assert.equal(s.mode,'escaped');
});
test('gold rewards survive death and scrolling away without duplicate pickups', () => {
  const s=E.createGame(86,60);E.start(s);clearedRoute(s);s.spawnClock=1e6;s.enemies=[];
  const g=s.gold[0];place(s,g.x,g.floor);run(s,{use:true},1);
  s.health=1;s.player.invul=0;s.bullets=[{x:g.x-12,y:s.player.y-24,vx:210,hostile:true,life:2}];run(s,{},2);
  assert.equal(s.lives,2);assert.equal(s.cards,1);assert.equal(s.player.floor,0);
  s.player.x=246;s.player.invul=100;run(s,{down:true},34);assert.ok(s.firstFloor>1);assert.ok(s.gold.length<=5);
  run(s,{up:true},38);assert.ok(s.gold[0].taken);
  place(s,g.x,g.floor);run(s,{use:true},1);assert.equal(s.score,1000);assert.equal(s.cards,1);
});
