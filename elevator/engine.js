/* Elevator '86 — original deterministic arcade rules. No DOM or assets. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Elevator86 = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const W = 768, GAP = 112, TOP = 170, STEP = 1 / 60;
  const DEFAULT_START = 8, ACTIVE_FLOORS = 20;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const floorY = f => TOP + f * GAP;
  function random(seed) { let n = seed >>> 0; return () => { n += 0x6D2B79F5; let t = n; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // The selected number is the roof. F01 is always the getaway.
  function validStart(n) {
    return Number.isSafeInteger(n) && n >= 1 && Number.isSafeInteger(floorY(n + 1));
  }
  function missionPlan(level, startFloor = DEFAULT_START) {
    // Reject malformed mission numbers before pixel arithmetic loses a floor.
    const mission = validStart(level) ? level : 1;
    const floors = (validStart(startFloor) ? startFloor : DEFAULT_START) + (mission - 1);
    const files = floors <= 2 ? 1 : Math.max(2, Math.floor(floors / 2));
    const variant = floors < 20 ? 0 : (floors - 20) % 4;
    return { floors, files, variant,
      alarmAt: 150 + (floors - 8) * 10,
      escapeBudget: 1800 + (floors - 8) * 50 };
  }
  // Derive each door by index, including the original route variations.
  // On odd towers the extra gap goes in the middle, keeping the last file on F02.
  function documentAt({ floors, files, variant }, i) {
    if (i < 0 || i >= files) return null;
    let floor = floors === 3 ? i : 2 * i;
    if (floors >= 5 && floors % 2 && 2 * i >= files - 1) floor++;
    if (variant && i > 0 && i < files - 1 && (i + variant) % 3 === 0) floor++;
    const side = variant === 3 ? Math.floor(i / 2) % 2 : (i + variant) % 2;
    return { index: i, x: i === 0 || side === 0 ? 98 : 664, floor };
  }
  // Work outwards from the current floor. Cache the result until the agent
  // changes floors or takes a file, even when backtracking for a missed door.
  function nearestDocument(s) {
    if (s.secured.size === s.files) return null;
    const floor = s.player.floor;
    const cached = s.guide;
    if (cached && cached.floor === floor && cached.count === s.secured.size) return cached.target;
    let i = Math.min(s.files - 1, Math.floor(floor / 2));
    while (i > 0 && documentAt(s, i).floor > floor) i--;
    let j = i + 1;
    while (s.secured.has(i)) i--;
    while (s.secured.has(j)) j++;
    const above = documentAt(s, i), below = documentAt(s, j);
    const target = above && (!below || floor - above.floor <= below.floor - floor) ? above : below;
    s.guide = { floor, count: s.secured.size, target };
    return target;
  }
  // A red file on this floor takes priority. Cards never bypass a pickup.
  function expressTarget(s) {
    if (!s.cards || s.boss) return null;
    const target = nearestDocument(s)?.floor ?? s.floors - 1;
    return target === s.player.floor ? null : target;
  }
  function createGame(seed = 1986, startFloor = DEFAULT_START) {
    const s = { seed, rng: random(seed), mode: 'ready', level: 1, score: 0, lives: 3, health: 3, elapsed: 0, kills: 0, totalDocs: 0, chain: 0, chainTime: 0, events: [], bullets: [], particles: [], texts: [], shake: 0 };
    s.startFloor = validStart(startFloor) ? startFloor : DEFAULT_START;
    build(s); return s;
  }
  function build(s) {
    const plan = missionPlan(s.level, s.startFloor);
    s.floors = plan.floors; s.variant = plan.variant;
    s.alarmAt = plan.alarmAt; s.escapeBudget = plan.escapeBudget;
    s.worldH = floorY(s.floors - 1) + 60;
    s.files = plan.files; s.secured = new Set(); s.guide = null;
    s.gold = []; s.looted = new Set(); s.cards = 0;
    s.boss = null; s.beaten = new Set(); s.wounds = new Map(); s.releaseLift = false;
    s.time = 0; s.spawnClock = 12; s.bullets = []; s.particles = []; s.texts = []; s.docs = []; s.enemies = []; s.lights = []; s.supplies = [];
    s.player = { x: 115, y: floorY(0), floor: 0, vy: 0, dir: 1, grounded: true, crouch: false, riding: null, invul: 2, fire: 0, hack: 0, walk: 0 };
    s.checkpoint = { x: 115, floor: 0 }; s.respawn = 0;
    s.lifts = [246, 514].map((x, i) => {
      const floor = Math.min(i * 3, s.floors - 1);
      return { x, y: floorY(floor), floor, target: floor, moving: false, dwell: 0, express: false };
    });
    for (const floor of new Set([3, s.floors - 2])) {
      if (floor > 0 && floor < s.floors - 1) s.supplies.push({ x: 370, floor, taken: false });
    }
    s.cleared = new Map(); s.brokenLights = new Set(); s.firstFloor = -1;
    loadFloors(s);
    s.events.push({ type: 'level', level: s.level });
  }
  // Simulate a moving window. Only collected files, defeated guards and
  // broken lamps need a record outside it, independent of starting height.
  function loadFloors(s) {
    const first = clamp(s.player.floor - 9, 0, Math.max(0, s.floors - ACTIVE_FLOORS));
    if (s.firstFloor === first) return;
    const end = Math.min(s.floors, first + ACTIVE_FLOORS);
    // The two placement offsets above can shift a file at most two floors.
    s.docs = [];
    for (let i = Math.max(0, Math.floor(first / 2) - 1); i < s.files; i++) {
      const d = documentAt(s, i);
      if (d.floor >= end) break;
      if (d.floor >= first) s.docs.push({ ...d, taken: s.secured.has(i), progress: 0 });
    }
    // A guarded detour one stop below the roof, then every fourth floor.
    // Keep both outer doors usable even when a route also puts a red file here.
    s.gold = [];
    for (let f = first; f < end && f < s.floors - 1; f++) {
      if (f % 4 !== 1) continue;
      const red = s.docs.find(d => d.floor === f);
      const x = (red ? red.x === 664 : f % 8 === 1) ? 98 : 664;
      s.gold.push({ floor: f, x, taken: s.looted.has(f), progress: 0 });
    }
    const nearby = item => item.floor >= first && item.floor < end;
    s.enemies = s.enemies.filter(nearby);
    const lights = new Map(s.lights.filter(nearby).map(l => [l.floor, l]));
    s.lights = []; s.firstFloor = first;
    for (let f = first; f < end; f++) {
      if (lights.has(f)) { s.lights.push(lights.get(f)); continue; }
      const arena = (s.floors - f) % 10 === 0;
      s.lights.push({ x: arena ? 336 : f % 2 ? 610 : 366, y: floorY(f) - 69, floor: f, falling: false, broken: s.brokenLights.has(f), vy: 0 });
      if (arena) continue;
      const vault = s.gold.find(g => g.floor === f);
      const post = f % 2 ? 650 : 400;
      const cleared = s.cleared.get(f) || 0;
      if (f > 0 && !(cleared & 1)) {
        if (vault) addEnemy(s, f, vault.x === 98 ? 168 : 594, 1, true);
        else addEnemy(s, f, s.variant % 2 ? W - post : post, 1);
      }
      if (f > 2 && s.level > 1 && !(cleared & 2)) addEnemy(s, f, s.variant % 2 ? W - 115 : 115, 2);
    }
  }
  const bosses = [
    { name: 'VESPER', pattern: ['high', 'low'] },
    { name: 'SWITCH', pattern: ['low', 'double', 'high'] },
    { name: 'CIPHER', pattern: ['double', 'low', 'low', 'high'] }
  ];
  function engage(s) {
    const f = s.player.floor, number = s.floors - f;
    if (s.boss || s.respawn > 0 || s.player.riding !== null || number % 10 || s.beaten.has(f)) return;
    const rank = number / 10 - 1, type = rank % bosses.length, maxHp = 5 + Math.min(rank, 2);
    const profile = bosses[type];
    s.boss = { name: profile.name, type, floor: f, x: 336, y: floorY(f), maxHp, hp: s.wounds.get(f) ?? maxHp,
      phase: 'warn', timer: 2.25, duration: 2.25, cycle: 0, attack: profile.pattern[0], flash: 0, cue: false,
      clean: !s.wounds.has(f) };
    s.events.push({ type: 'boss' });
  }
  function bossPhase(b, phase, duration) {
    b.phase = phase; b.timer = b.duration = duration; b.cue = false;
  }
  function bossHint(b) {
    if (b.phase === 'open') return 'FIRE NOW';
    if (b.attack === 'low') return b.phase === 'warn' && b.timer > .40 ? 'GET READY' : 'JUMP!';
    return b.attack === 'double' ? 'HOLD DOWN' : 'DUCK!';
  }
  function beamActive(b) {
    return b.phase === 'beam' && (b.attack !== 'double' || b.timer > .36 || b.timer <= .12);
  }
  function updateBoss(s, dt) {
    const b = s.boss, p = s.player;
    if (!b || s.respawn > 0) return;
    const wasActive = beamActive(b);
    b.timer -= dt; b.flash = Math.max(0, b.flash - dt);
    if (b.phase === 'warn' && !b.cue && b.timer <= .40) {
      b.cue = true; s.events.push({ type: b.attack === 'low' ? 'jumpCue' : 'duckCue' });
    }
    if (b.timer <= 0) {
      if (b.phase === 'warn') {
        bossPhase(b, 'beam', b.attack === 'double' ? .48 : .12);
      } else if (b.phase === 'beam') {
        bossPhase(b, 'open', 1.22); s.events.push({ type: 'open' });
      } else {
        const pattern = bosses[b.type].pattern;
        b.attack = pattern[++b.cycle % pattern.length];
        bossPhase(b, 'warn', b.hp <= 2 ? .95 : 1.32);
      }
    }
    if (beamActive(b)) {
      if (!wasActive) s.events.push({ type: 'beam' });
      const height = b.y - p.y;
      if (b.attack === 'low' ? height < 12 : height < 31 && !p.crouch) damage(s);
    }
  }
  function hitBoss(s, lamp = false) {
    const b = s.boss;
    if (lamp) bossPhase(b, 'open', 1.9);
    else if (b.phase !== 'open' || b.flash > 0) {
      burst(s, b.x, b.y - 23, '#a6caef', 4); return;
    }
    b.hp -= lamp ? 2 : 1; b.flash = .28;
    burst(s, b.x, b.y - 26, '#ffbb7c', 10);
    if (b.hp > 0) {
      s.wounds.set(b.floor, b.hp); s.events.push({ type: 'bossHit' }); return;
    }
    s.wounds.delete(b.floor); s.beaten.add(b.floor); s.boss = null; s.kills++;
    s.releaseLift = s.player.crouch;
    score(s, b.clean ? 2500 : 2000, b.x, b.y - 78);
    say(s, b.x, b.y - 57, b.clean ? 'FLAWLESS!' : 'LIFTS ONLINE', '#7af5cb');
    burst(s, b.x, b.y - 25, '#ffba77', 32); s.events.push({ type: 'bossDown' });
  }
  function start(s) { s.mode = 'playing'; engage(s); }
  function next(s) { if (s.mode !== 'escaped') return; s.level++; s.health = Math.min(3, s.health + 1); s.lives = Math.min(5, s.lives + 1); s.chain = 0; build(s); start(s); }
  function addEnemy(s, floor, x, post = 0, warden = false) {
    // Taller missions alternate patrol routes and stationary sentry posts.
    // Shot speed, reaction time and reinforcement count retain their ceilings.
    const sentry = warden || s.variant >= 2 && floor % (s.variant === 2 ? 2 : 3) === 0;
    const speed = 24 + Math.min(s.level * 4, 24) + s.rng() * 12;
    s.enemies.push({ x, y: floorY(floor), floor, sentry, post, warden,
      dir: (x > 384 ? -1 : 1) * (s.variant === 1 ? -1 : 1), speed: sentry ? 0 : speed, cool: 1.4 + s.rng() * 1.8, aim: 0, alive: true, stun: 0, walk: 0, elite: warden || (s.level > 2 && s.rng() > .65) });
  }
  function say(s, x, y, text, color = '#f5ce72') { s.texts.push({ x, y, text, color, life: 1.2 }); }
  function burst(s, x, y, color, count = 10) { for (let i = 0; i < count; i++) s.particles.push({ x, y, vx: (s.rng() - .5) * 140, vy: -s.rng() * 130, life: .25 + s.rng() * .5, color }); }
  function score(s, n, x, y) { s.score += n; say(s, x, y, '+' + n); }
  function kill(s, e, trick = false) {
    if (!e.alive) return; e.alive = false; s.kills++; s.chain = s.chainTime > 0 ? Math.min(5, s.chain + 1) : 1; s.chainTime = 4;
    if (e.post) s.cleared.set(e.floor, (s.cleared.get(e.floor) || 0) | e.post);
    const n = (trick ? 250 : 100) * s.chain; score(s, n, e.x, e.y - 42); burst(s, e.x, e.y - 20, '#fa8a78'); s.events.push({ type: 'kill', chain: s.chain });
  }
  function stealGold(s, g) {
    g.taken = true; s.looted.add(g.floor); s.cards++;
    const life = s.looted.size % 2 === 0 && s.lives < 5;
    if (life) s.lives++;
    const y = floorY(g.floor);
    score(s, 1000, g.x, y - 84);
    say(s, g.x, y - 66, life ? '+1 CARD  +1 LIFE' : '+1 EXPRESS CARD', '#ffdb70');
    s.player.invul = Math.max(s.player.invul, .7);
    burst(s, g.x, y - 36, '#ffe180', 24); s.events.push({ type: 'gold' });
  }
  function damage(s) {
    const p = s.player; if (p.invul > 0 || s.respawn > 0 || s.mode !== 'playing') return;
    if (s.boss) {
      s.boss.clean = false;
      s.wounds.set(s.boss.floor, s.boss.hp);
    }
    s.health--; p.invul = 1.6; s.shake = .22; s.chain = 0; burst(s, p.x, p.y - 20, '#70efdc'); s.events.push({ type: 'hurt' });
    if (s.health <= 0) {
      s.lives--; s.bullets = []; s.boss = null;
      if (s.lives <= 0) { s.mode = 'gameover'; s.events.push({ type: 'gameover' }); }
      else { s.respawn = 1.5; say(s, p.x, p.y - 45, 'AGENT DOWN', '#fa8a78'); }
    }
  }
  function shot(s, x, y, dir, hostile, elite = false) {
    s.bullets.push({ x, y, vx: dir * (hostile ? 200 + Math.min(65, s.level * 10) : 560), hostile, life: 1.8, elite });
    if (!hostile) burst(s, x + dir * 5, y, '#ffdc8b', 3);
    s.events.push({ type: hostile ? 'enemyShot' : 'shot' });
  }
  function update(s, input = {}, dt = STEP) {
    if (s.mode !== 'playing') return;
    dt = clamp(dt, 0, .05); s.time += dt; s.elapsed += dt; s.shake = Math.max(0, s.shake - dt); s.chainTime -= dt;
    const p = s.player; p.invul = Math.max(0, p.invul - dt); p.fire = Math.max(0, p.fire - dt);
    engage(s);
    if (s.respawn > 0) {
      s.respawn -= dt;
      if (s.respawn <= 0) {
        Object.assign(p, { x: s.checkpoint.x, floor: s.checkpoint.floor, y: floorY(s.checkpoint.floor), vy: 0, riding: null, grounded: true, invul: 3 });
        loadFloors(s); engage(s);
        s.health = 3; s.enemies.forEach(e => { if (e.floor === p.floor && Math.abs(e.x - p.x) < 120) e.x = p.x < 384 ? 650 : 115; });
      }
    } else {
      const atDoor = d => !d.taken && d.floor === p.floor && Math.abs(d.x - p.x) < 27 && p.grounded && p.riding === null;
      const nearDoc = s.docs.find(atDoor), nearGold = s.gold.find(atDoor);
      const liftIndex = s.lifts.findIndex(l => Math.abs(l.x - p.x) < 30);
      const lift = s.lifts[liftIndex];
      const direction = input.down ? 1 : input.up ? -1 : 0;
      // A call always comes to the agent first; holding the direction then rides it.
      if (!direction) s.releaseLift = false;
      if (!s.boss && !s.releaseLift && p.grounded && lift && direction && !nearDoc && !lift.moving && lift.dwell <= 0) {
        if (lift.floor !== p.floor) { lift.target = p.floor; lift.moving = true; s.events.push({ type: 'call' }); }
        else { const target = clamp(p.floor + direction, 0, s.floors - 1); if (target !== p.floor) { p.riding = liftIndex; lift.target = target; lift.moving = true; s.events.push({ type: 'lift' }); } }
      }
      if (!s.boss && input.usePressed && !nearDoc && !nearGold && !direction && p.grounded && p.riding === null) {
        const closest = s.lifts.reduce((a, b) => Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b);
        if (lift && !lift.moving && lift.floor === p.floor) {
          const target = expressTarget(s);
          if (target !== null) {
            s.cards--; p.riding = liftIndex; lift.target = target; lift.moving = true; lift.express = true;
            s.events.push({ type: 'express' });
          }
        } else if (Math.abs(closest.x - p.x) < 95 && !closest.moving && closest.floor !== p.floor) { closest.target = p.floor; closest.moving = true; s.events.push({ type: 'call' }); }
      }
      p.crouch = !!(input.down && p.grounded && p.riding === null && (!lift || s.boss));
      if (p.riding === null) {
        const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (s.boss && !dx && input.fire) p.dir = p.x <= s.boss.x ? 1 : -1;
        if (dx) { p.dir = dx; p.x = clamp(p.x + dx * (p.crouch ? 65 : 158) * dt, 30, W - 30); p.walk += dt * (p.crouch ? 5 : 12); }
        else p.walk = 0;
        if (input.jumpPressed && p.grounded) { p.vy = -330; p.grounded = false; p.crouch = false; s.events.push({ type: 'jump' }); }
        if (!p.grounded) { p.vy += 960 * dt; p.y += p.vy * dt; if (p.y >= floorY(p.floor)) { p.y = floorY(p.floor); p.vy = 0; p.grounded = true; } }
      }
      if (input.fire && p.fire <= 0) { p.fire = .23; shot(s, p.x + p.dir * 19, p.y - (p.crouch ? 11 : 24), p.dir, false); }
      for (const d of s.docs) {
        if (d === nearDoc && (input.up || input.use)) {
          d.progress += dt;
          if (d.progress >= .55) { d.taken = true; s.secured.add(d.index); s.totalDocs++; score(s, 500, d.x, floorY(d.floor) - 80); s.checkpoint = { x: d.x, floor: d.floor }; p.invul = Math.max(p.invul, .7); s.events.push({ type: 'document' }); burst(s, d.x, floorY(d.floor) - 32, '#f5ce72', 18); }
        } else if (!d.taken) d.progress = Math.max(0, d.progress - dt * 2);
      }
      for (const g of s.gold) {
        if (g === nearGold && (input.up || input.use)) {
          g.progress += dt;
          if (g.progress >= .75) stealGold(s, g);
        } else if (!g.taken) g.progress = Math.max(0, g.progress - dt * 2);
      }
      for (const item of s.supplies) if (!item.taken && item.floor === p.floor && Math.abs(item.x - p.x) < 23) { item.taken = true; s.health = Math.min(3, s.health + 1); score(s, 100, item.x, p.y - 50); say(s, item.x, p.y - 70, 'MEDKIT', '#70efdc'); s.events.push({ type: 'heal' }); }
      if (p.floor === s.floors - 1 && p.x > 650 && p.grounded && s.secured.size === s.files) {
        s.bonus = Math.max(0, s.escapeBudget - Math.floor(s.time) * 5) + s.health * 200; s.score += s.bonus; s.mode = 'escaped'; s.events.push({ type: 'escaped' }); return;
      }
    }
    for (let i = 0; i < s.lifts.length; i++) {
      const l = s.lifts[i]; l.dwell -= dt;
      if (!l.moving) continue;
      // Bound the wait for an empty car called from across a tall tower.
      const distance = Math.abs(l.target - l.floor) * GAP;
      const speed = l.express ? Math.max(390, distance / 1.4) : Math.max(130, distance / 4);
      const targetY = floorY(l.target), delta = targetY - l.y, step = speed * dt;
      l.y += Math.sign(delta) * Math.min(Math.abs(delta), step);
      if (p.riding === i) { p.x = l.x; p.y = l.y; p.crouch = false; }
      if (l.express && p.riding === i) {
        // Stream the shaft during long jumps, including a missed file far above.
        p.invul = Math.max(p.invul, .65);
        p.floor = clamp(Math.round((p.y - TOP) / GAP), 0, s.floors - 1);
        loadFloors(s);
      }
      if (Math.abs(l.y - targetY) < .01) {
        l.floor = l.target; l.moving = false; l.express = false; l.dwell = .16;
        if (p.riding === i) { p.floor = l.floor; p.riding = null; p.grounded = true; loadFloors(s); engage(s); }
        s.events.push({ type: 'ding' });
      }
    }
    updateBoss(s, dt);
    for (const e of s.enemies) {
      if (!e.alive) continue; e.stun -= dt; e.cool -= dt;
      if (e.stun > 0) continue;
      const sees = p.floor === e.floor && p.riding === null && Math.abs(p.x - e.x) < 480 && s.respawn <= 0;
      if (e.aim > 0) {
        e.aim -= dt;
        if (e.aim <= 0) { shot(s, e.x + e.dir * 18, e.y - 24, e.dir, true, e.elite); e.cool = Math.max(.9, 2.3 - s.level * .13) + s.rng() * .7; }
      } else if (sees && e.cool <= 0) { e.dir = p.x > e.x ? 1 : -1; e.aim = e.elite ? .4 : .65; }
      else {
        e.x += e.dir * e.speed * (s.time > s.alarmAt ? 1.3 : 1) * dt; if (e.speed > 0) e.walk += dt * 7;
        if (e.x < 48 || e.x > 720) { e.x = clamp(e.x, 48, 720); e.dir *= -1; }
      }
      if (sees && Math.abs(e.x - p.x) < 19 && Math.abs(e.y - p.y) < 25) damage(s);
    }
    for (const b of s.bullets) {
      const oldX = b.x; b.x += b.vx * dt; b.life -= dt;
      const hitX = x => x >= Math.min(oldX, b.x) - 12 && x <= Math.max(oldX, b.x) + 12;
      if (b.hostile) { if (s.respawn <= 0 && hitX(p.x) && b.y > p.y - (p.crouch ? 17 : 37) && b.y < p.y - 2) { damage(s); b.life = 0; } }
      else {
        const boss = s.boss;
        if (boss && b.y > boss.y - 47 && b.y < boss.y && (hitX(boss.x) || Math.abs(oldX - boss.x) < 21)) {
          hitBoss(s); b.life = 0; continue;
        }
        for (const e of s.enemies) if (e.alive && hitX(e.x) && b.y > e.y - 38 && b.y < e.y) { kill(s, e); b.life = 0; break; }
        if (b.life > 0) for (const l of s.lights) if (!l.falling && !l.broken && hitX(l.x) && Math.abs(b.y - l.y) < 10) { l.falling = true; b.life = 0; s.events.push({ type: 'glass' }); break; }
      }
    }
    for (const l of s.lights) if (l.falling && !l.broken) {
      l.vy += 520 * dt; l.y += l.vy * dt;
      for (const e of s.enemies) if (e.alive && e.floor === l.floor && Math.abs(e.x - l.x) < 40 && l.y > e.y - 38) kill(s, e, true);
      if (l.y > floorY(l.floor) - 8 && s.boss?.floor === l.floor) hitBoss(s, true);
      if (l.y > floorY(l.floor) - 8) { l.broken = true; s.brokenLights.add(l.floor); burst(s, l.x, l.y, '#d2e6af', 15); s.enemies.filter(e => e.floor === l.floor && Math.abs(e.x - l.x) < 180).forEach(e => { e.stun = 2.5; e.aim = 0; }); }
    }
    s.spawnClock -= dt;
    if (s.spawnClock <= 0 && s.floors > 1) {
      s.spawnClock = Math.max(8, 19 - s.level);
      const f = clamp(p.floor + (s.rng() < .5 ? -1 : 1), 1, s.floors - 1);
      if ((s.floors - f) % 10 && s.enemies.filter(e => e.alive && e.floor === f).length < 3) addEnemy(s, f, p.x < 384 ? 700 : 60);
    }
    s.bullets = s.bullets.filter(b => b.life > 0 && b.x > 10 && b.x < W - 10);
    s.enemies = s.enemies.filter(e => e.alive);
    for (const a of s.particles) { a.x += a.vx * dt; a.y += a.vy * dt; a.vy += 260 * dt; a.life -= dt; }
    s.particles = s.particles.filter(a => a.life > 0);
    for (const t of s.texts) { t.y -= 22 * dt; t.life -= dt; } s.texts = s.texts.filter(t => t.life > 0);
  }
  return { W, GAP, TOP, STEP, DEFAULT_START, validStart, missionPlan, documentAt, nearestDocument, expressTarget, bossHint, beamActive, floorY, clamp, random, createGame, start, next, update };
});
