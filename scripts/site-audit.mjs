/*
 * The rest of the site on a phone.
 *
 * scripts/mobile-audit.mjs covers /weather/. This covers everything else,
 * plus the one check neither had: TEXT HARD-CLIPPED INSIDE ITS OWN BOX.
 * That is invisible to an overflow check — nothing leaves the viewport — and
 * it is how "Los Angeles / California · US" spent a release rendering as
 * "Los Ang / CALIFORNI" in the console's top bar.
 *
 * Clipping with `text-overflow: ellipsis` is a decision. Clipping without one
 * is a bug, so that is the line this draws.
 *
 * Touch targets are held to WCAG 2.5.8 rather than to a flat 44px: 24x24 CSS
 * px always, and 44x44 whenever another target sits within 12px of it. A flat
 * 44 would have forced the landing page's six text links -- 36px tall with
 * 16px of air around them, and nothing else near -- to grow boxes that pull
 * their underlines away from the words. That is a worse page, not a more
 * accessible one.
 *
 *   node scripts/dev-server.mjs &
 *   node scripts/site-audit.mjs
 *   node scripts/site-audit.mjs http://localhost:8000 320 700
 */
import { spawn } from 'node:child_process';
import { chromiumPath, throwawayProfile, GATE_FLAGS } from './lib/chromium.mjs';
import http from 'node:http';

const ORIGIN = (process.argv[2] || 'http://localhost:8000').replace(/\/$/, '');
const W = Number(process.argv[3] || 390);
const H = Number(process.argv[4] || 844);
const port = 9000 + (process.pid % 90);

const profile = throwawayProfile();
const chrome = spawn(chromiumPath(), ['--headless=new', profile.arg, ...GATE_FLAGS, `--remote-debugging-port=${port}`,
  '--no-sandbox', `--window-size=${W},${H}`, '--use-gl=angle', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--disable-gpu-sandbox',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'],
  { stdio: 'ignore' });
profile.owner(chrome);
const get = p => new Promise((r, j) => http.get({ host: '127.0.0.1', port, path: p },
  x => { let d = ''; x.on('data', c => d += c); x.on('end', () => r(JSON.parse(d))); }).on('error', j));
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { await get('/json/version'); break; } catch { await wait(250); } }
const { webSocketDebuggerUrl } = await get('/json/version');
const ws = new WebSocket(webSocketDebuggerUrl);
let id = 0; const P = new Map(); let ev = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && P.has(m.id)) { P.get(m.id)(m); P.delete(m.id); } else if (m.method) ev.push(m); };
await new Promise(r => ws.onopen = r);
const send = (me, pa = {}, s) => new Promise(r => { const i = ++id; P.set(i, r);
  ws.send(JSON.stringify({ id: i, method: me, params: pa, sessionId: s })); });

/*
 * One fresh tab per page, and every call has a deadline.
 *
 * The console draws a WebGL sky, and in headless Chromium's software GL the
 * renderer that held /weather/ would not leave: the next Page.navigate never
 * committed, and every call after it -- even Page.getFrameTree -- went
 * unanswered for a minute or more. The page after /weather/ was never wrong;
 * the audit was asking a frozen renderer. A new tab per page never navigates
 * away from one, and a call with no answer in CALL_MS throws instead of
 * waiting, so a wedged page fails by name rather than hanging the run.
 */
const CALL_MS = Number(process.env.CALL_MS || 20000);
const lg = (...a) => console.error('  ...', ...a);
const timed = (what, p) => {
  let to;
  return Promise.race([p.finally(() => clearTimeout(to)),
    new Promise((_, no) => { to = setTimeout(
      () => no(new Error(`no answer in ${CALL_MS / 1000}s: ${what}`)), CALL_MS); })]);
};

async function openTab() {
  const { result: { targetId } } = await timed('Target.createTarget',
    send('Target.createTarget', { url: 'about:blank' }));
  const { result: { sessionId } } = await timed('Target.attachToTarget',
    send('Target.attachToTarget', { targetId, flatten: true }));
  const S = (m, p) => timed(m + (p && p.url ? ' ' + p.url : ''), send(m, p, sessionId));
  await S('Runtime.enable'); await S('Page.enable'); await S('Log.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true });
  // The console keys its render tier off a coarse pointer, and every one of
  // these pages is being judged as a phone.
  await S('Emulation.setEmulatedMedia', { features: [
    { name: 'pointer', value: 'coarse' }, { name: 'any-pointer', value: 'coarse' },
    { name: 'hover', value: 'none' }] });
  await S('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const E = async e => {
    const r = await S('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('page script threw: ' + e.slice(0, 40));
    return r.result?.result?.value;
  };
  // A tab holding a WebGL context may not close either, so closing is
  // best-effort: the browser is killed at the end regardless.
  const close = () => timed('Target.closeTarget', send('Target.closeTarget', { targetId })).catch(() => {});
  return { S, E, close, sessionId };
}

const NAME = "(el)=>{const c=(typeof el.className==='string'?el.className:'')||el.id||el.tagName;"
  + "return String(c).trim().split(/\\s+/).slice(0,2).join('.')||el.tagName;}";

const PAGES = [
  ['/', '/', 1800],
  ['/countdown/', '/countdown/index.html', 2200],
  ['/game/', '/game/', 4500],
  ['/slingshot/', '/slingshot/', 4500],
  ['/weather/', '/weather/', 13000],
  ['/fish-hatchery/', '/fish-hatchery/', 2500],
  ['/year/', '/year/', 3500],
  ['/guitar/', '/guitar/', 1500],
  ['/guitar/pentatonic/', '/guitar/pentatonic/', 1500],
  ['/guitar/modes/', '/guitar/modes/', 1500],
  ['/guitar/chord-modes/', '/guitar/chord-modes/', 1500],
  ['/guitar/caged/', '/guitar/caged/', 1500],
  ['/elevator/', '/elevator/', 2500],
  ['/asteroids/', '/asteroids/', 2500],
  ['/ironwing/', '/ironwing/', 2500],
  ['/mustang-micro-plus/', '/mustang-micro-plus/', 1500],
  ['/postcards-in-sound/', '/postcards-in-sound/', 2000],
];

const rows = [];
for (const [label, path, settle] of PAGES) {
  ev = [];
  let tab;
  try {
    tab = await openTab();
    const { S, E } = tab;
    await S('Page.navigate', { url: ORIGIN + path });
    await wait(settle);

  const overflow = await E('document.documentElement.scrollWidth - window.innerWidth');

  /*
   * Anything a finger is meant to hit. Skipped: elements parked off-screen
   * (the skip links live at left:-9999px until focused) and anything a
   * parent has hidden.
   */
  const small = await E(`(()=>{const nm=${NAME};const out=[];
    const t=[];
    document.querySelectorAll('button,a[href],[role=button],input,select,summary').forEach(el=>{
      const r=el.getBoundingClientRect();
      if(r.width<=0||r.height<=0) return;
      if(r.right<0||r.bottom<0||r.left>innerWidth||r.top>innerHeight) return;
      if(el.type==='hidden') return;
      t.push({el,r});});
    // Edge-to-edge distance to the nearest other target.
    const near=(a)=>{let m=Infinity;
      for(const b of t){ if(b.el===a.el||a.el.contains(b.el)||b.el.contains(a.el)) continue;
        const dx=Math.max(0, Math.max(a.r.left-b.r.right, b.r.left-a.r.right));
        const dy=Math.max(0, Math.max(a.r.top-b.r.bottom, b.r.top-a.r.bottom));
        m=Math.min(m, Math.hypot(dx,dy));}
      return m;};
    for(const a of t){
      const w=a.r.width, h=a.r.height;
      const tiny = w<23.5||h<23.5;                       // WCAG 2.5.8 floor
      const crowded = (w<43.5||h<43.5) && near(a)<12;    // ...and its spacing exception
      if(tiny||crowded)
        out.push(nm(a.el)+' '+Math.round(w)+'x'+Math.round(h)
          +(crowded&&!tiny?' (neighbour '+Math.round(near(a))+'px)':''));}
    return out;})()`);

  /*
   * Text cut off inside its own box with no ellipsis to say so. An
   * intermediate wrapper that never shrinks is the usual cause: the ellipsis
   * rule sits on the child, the child measures itself against the wrapper's
   * full width, and the grandparent hard-clips the lot.
   */
  const clipped = await E(`(()=>{const nm=${NAME};const out=[];
    document.querySelectorAll('*').forEach(el=>{
      if(!el.textContent.trim()) return;
      const r=el.getBoundingClientRect();
      if(r.width<4||r.height<4) return;
      const s=getComputedStyle(el);
      if(s.overflowX!=='hidden'&&s.overflowX!=='clip') return;
      if(s.textOverflow==='ellipsis') return;              // truncation by choice
      if(el.scrollWidth-el.clientWidth<=1) return;
      out.push(nm(el)+' '+el.clientWidth+'<'+el.scrollWidth+' "'+el.textContent.trim().replace(/\\s+/g,' ').slice(0,24)+'"');});
    return [...new Set(out)];})()`);

  /*
   * The ring around the button that the keyboard is on. A group of buttons in
   * the guitar tools cuts off what is outside its own box, and until January
   * 2027 that was one to three of the ring's four sides. So did the table that
   * the mode names are in, and highlighting one family faded the ring on the
   * other's names. On a pressed button, which is filled, the ring also needs a
   * colour that shows there.
   *
   * In high contrast (forced colours) a chosen button loses its own colours, so
   * it needs a frame: a whole one, clear of the 5px that the ring of the next
   * button takes, wider than the button's own border, and different with the
   * keyboard on it. No chip and no shape is chosen until somebody picks one.
   */
  let rings = null, frames = null;
  if (/^\/guitar\/./.test(label)) {
    // How many sides of a button's outline does the box around it hide? A phone's scroll bar lies over the last 4px of a table.
    const CUT = `const cut=el=>{const s=getComputedStyle(el), box=el.closest('.seg, .scroller');
      if(!box||getComputedStyle(box).overflowX==='visible') return 0;
      const w=parseFloat(s.outlineOffset)+parseFloat(s.outlineWidth), r=el.getBoundingClientRect(), q=box.getBoundingClientRect();
      return [q.left-r.left, q.top-r.top, r.right-q.right, r.bottom-q.bottom+(box.matches('.scroller')?4:0)].filter(d=>d+w>0).length;};
      const name=el=>el.innerText.trim().split('\\n')[0];`;
    for (const type of ['keyDown', 'keyUp']) await S('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    rings = await E(`(()=>{${CUT} const out={all:0,bad:[]};
    const lum=c=>{const [r,g,b]=c.match(/[\\d.]+/g).map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
    document.querySelector('#shared [data-v=major]')?.click();
    document.querySelectorAll('.seg button, .mname').forEach(el=>{
      el.focus({preventScroll:true});
      const s=getComputedStyle(el), sides=cut(el);
      let on=parseFloat(s.outlineOffset)<0?el:el.parentElement;
      while(/, 0\\)$/.test(getComputedStyle(on).backgroundColor)) on=on.parentElement;
      const [hi,lo]=[lum(s.outlineColor),lum(getComputedStyle(on).backgroundColor)].sort((a,b)=>b-a), ratio=(hi+.05)/(lo+.05);
      out.all++;
      if(s.outlineStyle==='none'||sides||s.opacity<1||ratio<3)
        out.bad.push(name(el)+(s.outlineStyle==='none'?' has none':sides?' loses '+sides+' of 4 sides':s.opacity<1?' is faded':' at '+ratio.toFixed(1)+':1'));});
    return out;})()`);

    await S('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    frames = await E(`(()=>{${CUT} const out={all:0,bad:[]};
    document.querySelector('.chip, .link')?.click(); document.activeElement.blur();
    document.querySelectorAll('[aria-pressed=true]').forEach(el=>{
      const s=getComputedStyle(el), off=parseFloat(s.outlineOffset), w=off+parseFloat(s.outlineWidth), sides=cut(el), r=el.getBoundingClientRect();
      const near=[...document.querySelectorAll('button')].some(o=>{const q=o.getBoundingClientRect();
        return o!==el&&q.width&&Math.max(q.left-r.right, r.left-q.right, q.top-r.bottom, r.top-q.bottom)<w+5;});
      let why=s.outlineStyle==='none'?' has none':sides?' loses '+sides+' of 4 sides':w>0&&near?' lies on the next ring':w<=0&&-off<=parseFloat(s.borderTopWidth)?' lies on its border':s.opacity<1?' is faded':'';
      const look=()=>s.outline+s.outlineOffset, was=look(); el.focus({preventScroll:true});
      if(!why&&look()===was) why=' looks the same with the keyboard on it'; el.blur();
      out.all++;
      if(why) out.bad.push(name(el)+why);});
    return out;})()`);
  }

  const errs = ev.filter(e => e.sessionId === tab.sessionId && e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
    .map(e => e.params.entry.text).filter(t => !/favicon/.test(t));

  rows.push({ label, overflow, small, clipped, rings, frames, errs });
  } catch (err) {
    // A page that cannot answer is a failure with a name, not a hang.
    lg('STALLED', label, err.message);
    rows.push({ label, stalled: err.message });
  }
  if (tab) await tab.close();
}

console.log(`\n  ${ORIGIN}  at ${W}x${H}\n`);
let fails = 0;
for (const r of rows) {
  if (r.stalled) {
    fails++;
    console.log('  FAIL', r.label);
    console.log(`      did not answer       ${r.stalled}`);
    continue;
  }
  const bad = (r.overflow > 0 ? 1 : 0) + (r.small.length ? 1 : 0)
    + (r.clipped.length ? 1 : 0) + (r.rings && (!r.rings.all || r.rings.bad.length) ? 1 : 0)
    + (r.frames && (!r.frames.all || r.frames.bad.length) ? 1 : 0) + (r.errs.length ? 1 : 0);
  fails += bad;
  console.log(' ', bad ? 'FAIL' : 'PASS', r.label);
  console.log(`      horizontal overflow  ${r.overflow}px`);
  console.log(`      touch targets        ${r.small.length ? r.small.join(', ') : 'none'}`);
  console.log(`      hard-clipped text    ${r.clipped.length ? r.clipped.join(' | ') : 'none'}`);
  if (r.rings) console.log(`      keyboard ring        ${r.rings.bad.length ? r.rings.bad.join(', ') : `whole on ${r.rings.all} buttons`}`);
  if (r.frames) console.log(`      high contrast frame  ${r.frames.bad.length ? r.frames.bad.join(', ') : `whole on ${r.frames.all} chosen buttons`}`);
  console.log(`      console errors       ${r.errs.length}${r.errs.length ? ' -> ' + r.errs[0].slice(0, 80) : ''}`);
}
console.log('\n ', fails ? `${fails} check(s) failing` : 'all pages clean');
chrome.kill();
process.exit(fails ? 1 : 0);
