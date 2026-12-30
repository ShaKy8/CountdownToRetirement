/*
 * The sky right now, on the landing page.
 *
 * tests.js proves the palette model: every minute of the day, text on sky,
 * from the numbers in home.js. This gate proves the PAGE: for every hour it
 * asks the script to paint that hour, then reads what the browser actually
 * computed -- the body's gradient with its var()s resolved, the colour of
 * every visible run of text, the hover colour -- and checks the contrast of
 * what is on screen. That is what catches the cascade going wrong: a var
 * the stylesheet stopped reading, a colour set on the wrong element, an
 * inline property beating a media query it should have yielded to.
 *
 * Text on a card is judged against the card: the fill is read off the
 * nearest ancestor with a background and composited over the sky's four
 * corners, after the glow, before the contrast is taken.
 *
 * It also checks the three ways the page must degrade: with a contrast
 * preference (the script stands aside), with scripts off (the cream page
 * as it always was), and on a small phone (still one screen -- cards where
 * they fit, labelled rows where they would not).
 *
 *   PORT=8137 node scripts/dev-server.mjs &
 *   node scripts/home-audit.mjs http://localhost:8137
 */
import { spawn } from 'node:child_process';
import { chromiumPath, throwawayProfile, GATE_FLAGS } from './lib/chromium.mjs';
import { createRequire } from 'node:module';
import http from 'node:http';

const Sky = createRequire(import.meta.url)('../home.js');
const ORIGIN = (process.argv[2] || 'http://localhost:8000').replace(/\/$/, '');
const port = 9200 + (process.pid % 90);

const profile = throwawayProfile();
const chrome = spawn(chromiumPath(), ['--headless=new', profile.arg, ...GATE_FLAGS, `--remote-debugging-port=${port}`,
  '--no-sandbox', '--window-size=1280,800', '--use-gl=angle', '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', 'about:blank'], { stdio: 'ignore' });
profile.owner(chrome);
const get = p => new Promise((r, j) => http.get({ host: '127.0.0.1', port, path: p },
  x => { let d = ''; x.on('data', c => d += c); x.on('end', () => r(JSON.parse(d))); }).on('error', j));
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { await get('/json/version'); break; } catch { await wait(250); } }
const { webSocketDebuggerUrl } = await get('/json/version');
const ws = new WebSocket(webSocketDebuggerUrl);
let id = 0; const P = new Map(); const errors = [];
let fetchHandler = null;
const wsOnFetch = (fn) => { fetchHandler = fn; };
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.method === 'Fetch.requestPaused' && fetchHandler) fetchHandler(m.params);
  if (m.id && P.has(m.id)) { P.get(m.id)(m); P.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value).join(' ')); };
await new Promise(r => ws.onopen = r);
const send = (me, pa = {}, s) => new Promise(r => { const i = ++id; P.set(i, r);
  ws.send(JSON.stringify({ id: i, method: me, params: pa, sessionId: s })); });
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Runtime.enable'); await S('Page.enable'); await S('DOM.enable'); await S('CSS.enable');
const E = async e => (await S('Runtime.evaluate',
  { expression: e, returnByValue: true, awaitPromise: true })).result?.result?.value;

const fails = [];
const gate = (ok, name, detail = '') => {
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${detail ? '  — ' + detail : ''}`);
  if (!ok) fails.push(name);
};

// With no server on the port this gate died on a TypeError after its first
// row (November 20, 2026). Every load now has to show something only the real
// page has within 10 s, or the run fails "the page loaded" and stops there.
let pageSeen = false;
async function pageLoaded(expr, where) {
  for (let i = 0; i < 40; i++) {
    if (await E(`!!(${expr})`)) { if (!pageSeen) gate(true, 'the page loaded', where); pageSeen = true; return; }
    await wait(250);
  }
  gate(false, 'the page loaded', `no ${expr} at ${where}`);
  console.log(`\n${fails.length} FAILED: ${fails.join(', ')}\n`);
  ws.close(); chrome.kill();
  process.exit(1);
}

/*
 * What the browser painted, read back. The gradient string comes from
 * getComputedStyle with every var() resolved to rgb()/rgba(); the two
 * gradient colours, the glow and its position are parsed out of it. Text
 * colours are read from every element that has its own text, and the hover
 * colour by forcing :hover on the first link.
 */
const READ = `(async()=>{
  const bg=getComputedStyle(document.body).backgroundImage;
  // radial-gradient(... at X% -10%, GLOW 0%, transparent 70%), linear-gradient(TOP, BOTTOM):
  // 'transparent' serialises as rgba(0, 0, 0, 0), so the glow is the first
  // colour and the gradient's two are the last two.
  const cols=[...bg.matchAll(/rgba?\\(([^)]+)\\)/g)].map(m=>m[1].split(',').map(Number));
  const at=bg.match(/at\\s+([\\d.]+)%/);
  // Text painted on the SKY: elements with their own opaque background
  // (the skip link, plum on cream inverted) are judged against that, not
  // the page -- and contrast is symmetric, so the pair is already covered.
  // The surface under an element: the nearest ancestor with a fill (a
  // card), composited over the sky by the caller; null means the sky itself.
  const fillUnder=el=>{for(let p=el.parentElement;p&&p!==document.documentElement;p=p.parentElement){const c=getComputedStyle(p).backgroundColor;if(c!=='rgba(0, 0, 0, 0)')return c;}return null;};
  const texts=[...document.querySelectorAll('body *')].filter(el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))
    .filter(el=>{const r=el.getBoundingClientRect();const cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.backgroundColor==='rgba(0, 0, 0, 0)';})
    .map(el=>({tag:el.tagName+(el.className?'.'+String(el.className).split(' ')[0]:''), color:getComputedStyle(el).color, fill:fillUnder(el)}));
  const a=document.querySelector('.links a');
  const gs=[...document.querySelectorAll('.group')];
  return {glow:cols[0], top:cols[cols.length-2], bottom:cols[cols.length-1], glowX:at?Number(at[1]):null, texts,
    underline:getComputedStyle(a).textDecorationColor, linkFill:fillUnder(a),
    inline:document.documentElement.style.getPropertyValue('--bg'),
    theme:document.querySelector('meta[name="theme-color"]').getAttribute('content'),
    links:document.querySelectorAll('.links a').length, sh:document.documentElement.scrollHeight, ih:innerHeight,
    groups:gs.length, titled:gs.filter(x=>x.querySelector('h2.group-title')&&x.querySelector('.links a')).length,
    homed:[...document.querySelectorAll('.links a')].filter(x=>x.closest('.group')).length,
    form:gs.length&&getComputedStyle(gs[0]).backgroundColor!=='rgba(0, 0, 0, 0)'?'cards':'rows',
    hairline:gs.length>1?getComputedStyle(gs[1]).borderTopWidth:null,
    grid:gs.length?getComputedStyle(gs[0].parentElement).display:null};})()`;

const lum = rgb => Sky.luminance(rgb.slice(0, 3));
const parse = s => (s.match(/[\d.]+/g) || []).map(Number);
// Composite the glow over a gradient colour at its full alpha.
const over = (c, g) => c.map((v, i) => v + (g[i] - v) * (g[3] === undefined ? 1 : g[3]));
// With a fill (a card's rgba, parsed) it goes over all four corners AFTER
// the glow -- the page paints gradient, glow, then card -- and per-channel
// compositing is monotone, so the corner extrema still bound the surface.
function boundsOf(r, fill) {
  const corners = [r.top, r.bottom, over(r.top, r.glow), over(r.bottom, r.glow)].map(c => fill ? over(c, fill) : c);
  const lo = [0, 1, 2].map(i => Math.min(...corners.map(c => c[i])));
  const hi = [0, 1, 2].map(i => Math.max(...corners.map(c => c[i])));
  return { min: lum(lo), max: lum(hi) };
}
const worst = (rgb, b) => Math.min(Sky.contrast(lum(rgb), b.min), Sky.contrast(lum(rgb), b.max));

/*
 * The weather request is answered by the gate, not the network, so every
 * run is deterministic: a fixed reading, a 500, or (by default) clear.
 */
let hereAnswer = { status: 200, body: { city: 'Los Angeles', code: 0, cloud: 0, precip: 0, isDay: 1 } };
await S('Fetch.enable', { patterns: [{ urlPattern: '*/weather/api/here*' }] });
wsOnFetch((p) => S('Fetch.fulfillRequest', {
  requestId: p.requestId, responseCode: hereAnswer.status,
  responseHeaders: [{ name: 'content-type', value: 'application/json' }],
  body: Buffer.from(JSON.stringify(hereAnswer.body)).toString('base64'),
}));

async function load(w, h, opts = {}) {
  await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 1000 });
  await S('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-contrast', value: opts.contrast ? 'more' : 'no-preference' },
    { name: 'prefers-reduced-motion', value: opts.still ? 'reduce' : 'no-preference' },
    { name: 'forced-colors', value: 'none' }] });
  await S('Emulation.setScriptExecutionDisabled', { value: !!opts.noScript });
  await S('Page.navigate', { url: ORIGIN + '/' });
  for (let i = 0; i < 40; i++) {
    if (await E("document.readyState === 'complete'")) break;
    await wait(150);
  }
  await pageLoaded("document.getElementById('g-retirement')", ORIGIN + '/');
  await S('Page.captureScreenshot', { format: 'jpeg', quality: 1 });
}

console.log(`\nTHE SKY RIGHT NOW — ${ORIGIN}/\n`);

// The census reads text on the cards, so it runs at sizes that get cards:
// since the Play card took its fifth link (October 22, 2026) a 390x844
// phone gets the rows form, and the phone here is 430x932.
for (const [w, h] of [[1280, 800], [430, 932]]) {
  await load(w, h);
  const tag = `${w}x${h}`;
  let prevX = -1, sunOk = true, worstText = 99, worstHover = 99, worstUnderline = 99, themeOk = true, glowOk = true;
  const bad = [];
  for (let hour = 0; hour < 24; hour++) {
    const p = await E(`BranyonSky.apply(${hour * 60}), 1`);
    const r = await E(READ);
    if (!r || !r.top || !r.bottom || !r.glow) { bad.push(`${hour}:00 gradient not readable`); continue; }
    const b = boundsOf(r);
    let onCard = 0;
    for (const t of r.texts) {
      const c = worst(parse(t.color), t.fill ? boundsOf(r, parse(t.fill)) : b);
      if (t.fill) onCard++;
      worstText = Math.min(worstText, c);
      if (c < 4.5) bad.push(`${hour}:00 ${t.tag} ${c.toFixed(2)}`);
    }
    if (onCard < 20) bad.push(`${hour}:00 only ${onCard} runs of text measured on a card (six titles and fourteen links expected)`);
    const lb = r.linkFill ? boundsOf(r, parse(r.linkFill)) : b;
    const u = worst(parse(r.underline), lb);
    worstUnderline = Math.min(worstUnderline, u);
    if (u < 3) bad.push(`${hour}:00 underline ${u.toFixed(2)}`);
    // Hover is text too, and an underline too. Force the pseudo-class on
    // the first link and read both.
    const { result: { root } } = await S('DOM.getDocument', { depth: 1 });
    const { result: { nodeId } } = await S('DOM.querySelector', { nodeId: root.nodeId, selector: '.links a' });
    await S('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['hover'] });
    const hov = await E("(()=>{const s=getComputedStyle(document.querySelector('.links a'));return {color:s.color, line:s.textDecorationColor};})()");
    await S('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    const hc = worst(parse(hov.color), lb), hu = worst(parse(hov.line), lb);
    worstHover = Math.min(worstHover, hc);
    if (hc < 4.5) bad.push(`${hour}:00 hover ${hc.toFixed(2)}`);
    if (hu < 3) bad.push(`${hour}:00 hover underline ${hu.toFixed(2)}`);
    // The sun crosses left to right through the day.
    const rise = Sky.STOPS.find(s => s.glow[3] === 0 && s.at < 720).at / 60;
    const set = [...Sky.STOPS].reverse().find(s => s.glow[3] === 0 && s.at > 720).at / 60;
    if (hour >= rise && hour <= set) { if (r.glowX < prevX - 0.01) sunOk = false; prevX = r.glowX; }
    if (r.glowX === null) glowOk = false;
    const model = Sky.paletteAt(hour * 60);
    if (r.theme !== model.themeColor) themeOk = false;
  }
  gate(bad.length === 0, `${tag}: every hour reads as painted — text and hover 4.5:1, underline 3:1`,
    bad.length ? bad.slice(0, 5).join(' | ') : `worst text ${worstText.toFixed(2)}, hover ${worstHover.toFixed(2)}, underline ${worstUnderline.toFixed(2)}`);
  gate(glowOk && sunOk, `${tag}: the sun crosses left to right`, glowOk ? '' : 'glow position not readable');
  gate(themeOk, `${tag}: the browser chrome colour follows the sky`);

  /*
   * THE GATE HAS TO BE ABLE TO FAIL. Paint the text the colour of the sky
   * and the same measurement must say so; if it does not, everything above
   * measured nothing.
   */
  await E(`(()=>{const s=document.documentElement.style; s.setProperty('--text', getComputedStyle(document.body).backgroundColor==='rgba(0, 0, 0, 0)'? s.getPropertyValue('--bg') : getComputedStyle(document.body).backgroundColor); return 1;})()`);
  const broken = await E(READ);
  const bb = boundsOf(broken);
  const h1 = broken.texts.find(t => t.tag.startsWith('H1'));
  gate(h1 && worst(parse(h1.color), bb) < 1.5, `${tag}: the measurement fails when the text is painted the sky's colour`,
    h1 ? `${worst(parse(h1.color), bb).toFixed(2)}:1` : 'no h1');
  // And the card: at noon, a fill the ink's own way (black under dark ink)
  // must drag a link's measured contrast under the line -- or the gate is
  // still judging card text against the sky behind the card.
  await E("BranyonSky.apply(720); document.documentElement.style.setProperty('--card', 'rgba(0, 0, 0, 0.6)'), 1");
  const dim = await E(READ);
  const link = dim.texts.find(t => t.tag === 'A' && t.fill);
  const lc = link ? worst(parse(link.color), boundsOf(dim, parse(link.fill))) : 99;
  gate(link && lc < 4.5, `${tag}: the measurement fails when a card is filled the ink's own way`, link ? `${lc.toFixed(2)}:1` : 'no link on a card');
  await E('BranyonSky.apply(720), 1');
}

// A contrast preference: the script stands aside and the stylesheet's
// high-contrast :root wins. Inline vars on <html> would have beaten it.
await load(1280, 800, { contrast: true });
{
  const r = await E(READ);
  const bgc = await E('getComputedStyle(document.body).backgroundColor');
  gate(r.inline === '', 'prefers-contrast: more — the script sets nothing on <html>', `--bg inline: "${r.inline}"`);
  gate(bgc === 'rgb(255, 255, 255)', 'prefers-contrast: more — the high-contrast white page', bgc);
  await E('BranyonSky.apply(0), 1');
  gate((await E(READ)).inline === '', 'prefers-contrast: more — even when asked to paint, it declines');
}

// Scripts off: the cream page, as it always was, fourteen links and all.
await load(1280, 800, { noScript: true });
{
  const r = await E(READ);
  const morning = Sky.paletteAt(510).sky;
  const hex = rgb => '#' + rgb.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  gate(r.inline === '' && hex(r.top) === morning.top && hex(r.bottom) === morning.bottom,
    'scripts off — the mid-morning cream from :root', `${hex(r.top)} / ${hex(r.bottom)}`);
  gate(r.links === 14, 'scripts off — all fourteen links', String(r.links));
  gate(r.groups === 6 && r.titled === 6, 'scripts off — six titled groups', `${r.groups} groups, ${r.titled} titled`);
}
await S('Emulation.setScriptExecutionDisabled', { value: false });

/*
 * The weather, as painted. For each condition and every third hour, paint it
 * through the page's own applyWeather, read the gradient, the motion layer's
 * actual colour off body::before, every run of text, and composite the layer
 * over the sky's corners before measuring. The layer is opposite the ink by
 * design; this is where that is proved from the cascade, not the model.
 */
await load(1280, 800);
{
  const bad = [];
  let layers = 0, worstW = 99;
  for (const cond of Sky.CONDITIONS) {
    for (let hour = 0; hour < 24; hour += 3) {
      await E(`BranyonSky.applyWeather('${cond}', ${hour * 60}), 1`);
      const r = await E(READ);
      const mark = await E(`(()=>{const s=getComputedStyle(document.body,'::before');
        if(s.display==='none') return null; const m=s.backgroundImage.match(/rgba?\\(([^)]+)\\)/); return m?m[1].split(',').map(Number):null;})()`);
      if (mark) layers++;
      const b0 = boundsOf(r);
      const b = mark ? (() => { const bm = boundsOf(r, mark); return { min: Math.min(b0.min, bm.min), max: Math.max(b0.max, bm.max) }; })() : b0;
      for (const t of r.texts) {
        const c = worst(parse(t.color), t.fill ? boundsOf(r, parse(t.fill)) : b);
        worstW = Math.min(worstW, c);
        if (c < 4.5) bad.push(`${cond} ${hour}:00 ${t.tag} ${c.toFixed(2)}`);
      }
    }
  }
  gate(bad.length === 0, 'every weather, every third hour, reads as painted (the motion layer included)',
    bad.length ? bad.slice(0, 4).join(' | ') : `worst ${worstW.toFixed(2)}:1, ${layers} states with a layer`);
  gate(layers > 0, 'the motion layer is actually drawn in some weather', String(layers));

  // THE GATE HAS TO BE ABLE TO FAIL: the same layer at half opacity, the
  // ink's own way, must read as a failure.
  await E(`BranyonSky.applyWeather('rain', 720), document.documentElement.style.setProperty('--wx-ink', 'rgba(58, 47, 69, 0.9)'), 1`);
  const rb = await E(READ);
  const mk = await E(`(()=>{const m=getComputedStyle(document.body,'::before').backgroundImage.match(/rgba?\\(([^)]+)\\)/);return m?m[1].split(',').map(Number):null;})()`);
  const h1 = rb.texts.find(t => t.tag.startsWith('H1'));
  const bb = boundsOf(rb, mk);
  gate(h1 && mk && worst(parse(h1.color), bb) < 4.5, 'the measurement fails when the rain is drawn in the ink\'s own colour',
    h1 && mk ? `${worst(parse(h1.color), bb).toFixed(2)}:1` : 'no layer read');
}

// Reduced motion: the weather colours the sky, nothing falls.
await load(1280, 800, { still: true });
{
  await E("BranyonSky.applyWeather('rain', 720), 1");
  const d = await E("getComputedStyle(document.body,'::before').display");
  gate(d === 'none', 'reduced motion: no rain layer', d);
}

// A reading from the last hour paints before the request returns, and a
// long city is cut, not wrapped: still one screen at 320x700.
hereAnswer = { status: 200, body: { city: 'Rancho Santa Margarita', code: 95, cloud: 100, precip: 3, isDay: 1 } };
for (const [w, h] of [[320, 700], [390, 844]]) {
  await load(w, h);
  await wait(400);
  const r = await E(`(()=>{const el=document.getElementById('wx');return {text:el.textContent, hidden:el.hidden,
    wx:document.documentElement.getAttribute('data-wx'), sh:document.documentElement.scrollHeight, ih:innerHeight, iw:innerWidth,
    lines:Math.round(document.querySelector('.site-footer p').getBoundingClientRect().height/parseFloat(getComputedStyle(document.querySelector('.site-footer p')).lineHeight))};})()`);
  gate(!r.hidden && r.text === 'Thunderstorm in Rancho Santa Margarita', `${w}x${h}: the caption names the weather and the city`, r.text);
  gate(r.wx === 'rain', `${w}x${h}: a thunderstorm draws rain`, String(r.wx));
  // innerWidth too: an over-wide page makes a phone zoom out, and then
  // height fits height because both grew. That passed once, wrongly.
  gate(r.iw === w && r.sh <= r.ih && r.lines === 1, `${w}x${h}: a long city stays on one line, one screen, no zoom-out`,
    `${r.lines} line(s), ${r.sh}px in ${r.ih}px, viewport ${r.iw}px wide`);
}
{
  const stored = await E("JSON.parse(localStorage.getItem('branyon.sky.v1')||'null')");
  gate(stored && stored.code === 95 && typeof stored.at === 'number', 'the reading is remembered', JSON.stringify(stored));
  hereAnswer = { status: 500, body: { error: 'down' } };
  await load(1280, 800);
  await wait(300);
  const r = await E("({wx:document.documentElement.getAttribute('data-wx'), cap:document.getElementById('wx').textContent})");
  gate(r.wx === 'rain' && r.cap.startsWith('Thunderstorm'), 'a recalled reading paints when the request fails', JSON.stringify(r));
  await E("localStorage.removeItem('branyon.sky.v1')");
  await load(1280, 800);
  await wait(300);
  const q = await E("({wx:document.documentElement.getAttribute('data-wx'), hidden:document.getElementById('wx').hidden, bg:document.documentElement.style.getPropertyValue('--bg')})");
  gate(q.wx === null && q.hidden === true && q.bg !== '', 'no reading, no answer: the clock\'s sky, no caption', JSON.stringify(q));
}

// Blocked site data: every storage access throws, and the page still paints.
{
  const { result: { identifier } } = await S('Page.addScriptToEvaluateOnNewDocument', { source:
    "Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}});" });
  hereAnswer = { status: 200, body: { city: 'Irvine', code: 61, cloud: 90, precip: 0.4, isDay: 1 } };
  const before = errors.length;
  await load(1280, 800);
  await wait(400);
  const r = await E("({wx:document.documentElement.getAttribute('data-wx'), cap:document.getElementById('wx').textContent})");
  gate(r.wx === 'rain' && r.cap === 'Light rain in Irvine' && errors.length === before, 'storage blocked: still paints the weather, no errors', JSON.stringify(r));
  await S('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}
hereAnswer = { status: 200, body: { city: 'Los Angeles', code: 0, cloud: 0, precip: 0, isDay: 1 } };

// Still one screen: cards where they fit, labelled rows where stacked
// cards would not. Every link has a group either way.
const FORM = { '430x932': 'cards', '412x915': 'cards', '390x844': 'rows', '390x664': 'rows', '375x667': 'rows', '320x720': 'rows', '320x700': 'rows', '320x640': 'rows', '360x640': 'rows', '1280x720': 'rows', '1280x760': 'rows', '1280x800': 'cards', '1280x640': 'rows' };
for (const [w, h] of [[430, 932], [412, 915], [390, 844], [390, 664], [375, 667], [320, 720], [320, 700], [320, 640], [360, 640], [1280, 720], [1280, 760], [1280, 800], [1280, 640]]) {
  await load(w, h);
  // With three-digit counts, not today's: the deploy rewrites the sentence
  // daily, and on December 24, 2026 a longer one put 1280x800 over for six days.
  const said = await E("(() => { const t = document.querySelector('.tagline'); return t.textContent = t.textContent.replace(/\\b\\d{1,3}\\b/g, '888'); })()");
  const r = await E(READ);
  const tag = `${w}x${h}`;
  gate(said.includes('888') && r.sh <= r.ih, `${tag}: one screen, no scrolling`, `${r.sh}px in ${r.ih}px with three-digit counts`);
  gate(r.form === FORM[tag] && (r.form === 'cards' ? r.grid === 'grid' : r.hairline === '1px'),
    `${tag}: ${FORM[tag]}`, `${r.form}, grid ${r.grid}, hairline ${r.hairline}`);
  gate(r.groups === 6 && r.titled === 6 && r.links === 14 && r.homed === 14,
    `${tag}: six titled groups, fourteen links, each in a group`, `${r.groups}/${r.titled}/${r.links}/${r.homed}`);
}

gate(errors.length === 0, 'no console errors', errors.slice(0, 3).join(' | '));

console.log(`\n${fails.length ? `${fails.length} FAILED: ${fails.join(', ')}` : 'all gates pass'}\n`);
ws.close(); chrome.kill();
process.exit(fails.length ? 1 : 0);
