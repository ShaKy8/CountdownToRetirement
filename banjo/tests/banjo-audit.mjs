// The banjo pages in a headless browser: layout at three sizes, the font, the
// tempo bar, the sound's pitch and timing, Play in real time, the reader's place
// when a phone is turned, the light that goes with the music, the speed changed
// while a tab plays, and Loop over a tab or some of its measures. On the blues
// page the jam too: its chart and menus in every form and key, choices made
// while it plays, trading, the last time round, the capo, and the bass and the chop.
//
//     PORT=8137 node scripts/dev-server.mjs        (in another shell)
//     node banjo/tests/banjo-audit.mjs http://localhost:8137 OUT_DIR [http://localhost:8238]
//
// OUT_DIR gets the screenshots: give it a folder outside the repo. The third
// address is optional: a server that sends the site's content policy, which the
// dev server does not (PORT=8238 node server.js). With it, the pages are loaded
// once more under the policy. To check the live site, give https://branyontech.com
// as the first address and as the third.
//
// Rows marked "bite" break the page on purpose and require the same
// measurement to fail, so a row that cannot fail is not counted as a pass.
// It cannot hear: the tone is for a person to judge.
import { browser, wait } from '../../scripts/lib/arcade-browser.mjs';
import { mkdirSync } from 'node:fs';

const [BASE, OUT, STRICT] = process.argv.slice(2);
if (!BASE || !OUT) { console.error('usage: node banjo/tests/banjo-audit.mjs http://localhost:PORT OUT_DIR [http://localhost:PORT-WITH-POLICY]'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

let passed = 0, failed = 0;
const row = (ok, what, detail) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + what + (detail === undefined ? '' : '   [' + detail + ']')); if (ok) passed++; else failed++; };
const b = await browser();

// WCAG contrast between two computed colours.
const lum = rgb => { const [r, g, bl] = rgb.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
const contrast = (a, c) => { const [hi, lo] = [lum(a), lum(c)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const colours = () => b.E(`(() => {
  const css = (e, p) => getComputedStyle(e)[p], on = (sel, ground) => { const e = document.querySelector(sel); return [sel, css(e, 'color'), css(ground ? e.closest(ground) : e, 'backgroundColor')]; };
  return [on('pre.tab', '.card'), on('.lick > p', '.card'), on('.lick p.small', '.card'), ...(document.querySelector('.pill.unplayed') ? [on('.pill.unplayed', '.card')] : []), on('.card h2', '.card'), on('.card ol a', '.card'),
    on('.lick .btn'), on('.jump .btn'), on('.tempo-read', '.transport'), on('.tempo-read .small', '.transport'), on('.transport .check', '.transport'), on('.lede', 'body'), on('.back-link', 'body'),
    on('.btns .word', '.card'), on('.btns .speed button', '.speed'), on('.btns .speed b', '.speed'), on('.btns .check', '.card'), on('.hint', '.card')];
})()`);
const readable = async scheme => { const c = await colours(); row(c.every(([, a, g]) => contrast(a, g) >= 4.5), `text is at least 4.5:1 on its ground (${scheme})`, c.map(([what, a, g]) => `${what} ${contrast(a, g).toFixed(1)}`).join(', ')); };

// Every page that has licks, and the name its screenshots carry. The sound's pitch and timing are measured on the first.
const PAGES = [['/banjo/scruggs/', 'scruggs'], ['/banjo/single-string/', 'single-string'], ['/banjo/melodic/', 'melodic'], ['/banjo/pentatonics/', 'pentatonics'], ['/banjo/breaks/', 'breaks'], ['/banjo/songs/', 'songs'], ['/banjo/', 'hub'], ['/banjo/blues/', 'blues']];
const PAGE = PAGES[0][0], SINGLE = PAGES[1][0], MELODIC = PAGES[2][0], PENT = PAGES[3][0], BRK = PAGES[4][0], SONGS = PAGES[5][0], HUB = PAGES[6][0], BLUES = PAGES[7][0], PRACTICE = '/banjo/practice/';
// The fewest tabs a page may hold, where it is not 20. The page on building a break takes one tune a long way, in fewer and longer tabs.
// The front page holds only the tabs its three sections open with.
const FEWEST = { [BRK]: 21, [SONGS]: 60, [HUB]: 11 };
const open = async (base, path, w, h) => {
  await b.S('Emulation.setTouchEmulationEnabled', { enabled: w < 600 });
  await b.size(w, h, w < 600);
  await b.nav(base + path);
  if (!PAGES.some(p => p[0] === path.split('#')[0])) return true;
  for (let i = 0; i < 100; i++) { if (await b.E('document.documentElement.dataset.ready === "1"').catch(() => false)) return true; await wait(100); }
  return false;
};
const measure = () => b.E(`(() => {
  const bar = document.querySelector('.transport'), box = e => e.getBoundingClientRect();
  return {
    inner: innerWidth, tall: innerHeight, wide: document.documentElement.scrollWidth,
    coarse: matchMedia('(pointer: coarse)').matches,
    licks: BanjoLicks.length, slots: document.querySelectorAll('[data-lick]').length,
    pills: document.querySelectorAll('.pill.unplayed').length,
    // The tabs whose record has a date, the tabs drawn without the mark, and the tabs with the day written under them.
    ...(() => {
      const ids = has => [...document.querySelectorAll('.lick')].filter(has).map(s => s.id.slice(5)).sort();
      return { played: BanjoLicks.filter(l => l.played).map(l => l.id).sort(), unmarked: ids(s => !s.querySelector('.pill.unplayed')),
        dated: ids(s => [...s.querySelectorAll('p.small')].some(p => p.textContent === 'Checked on a banjo, ' + BanjoLicks.find(l => 'lick-' + l.id === s.id).played + '.')) };
    })(),
    tabs: [...document.querySelectorAll('pre.tab')].map(p => {
      const id = p.closest('.lick').id.slice(5), l = BanjoLicks.find(x => x.id === id), r = BanjoTab.read(l);
      return { id, sw: p.scrollWidth, cw: p.clientWidth, px: getComputedStyle(p).fontSize, systems: p.textContent.split('\\n\\n').length, measures: r.measures, twoDigit: r.notes.some(n => n.f > 9), spoken: (p.getAttribute('aria-label') || '').length,
        // How many measures to a row this box holds, from the width of a character measured on a canvas and not the way the page measures it.
        fits: (() => { const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(p); c.font = cs.fontSize + ' ' + cs.fontFamily; return BanjoTab.rows(l, Math.floor(p.clientWidth / c.measureText('0').width + 0.01)); })(),
        named: (p.textContent.match(/pickup|measure \\d+/g) || []).length };
    }),
    faces: [...document.fonts].map(f => f.family.replace(/["']/g, '') + ' ' + f.status),
    // On a page that holds more than one style, each tab carries the name of its own, and a tab that changes style
    // carries each in the order it is played. On a page in one style, no tab carries any.
    style: (() => {
      const NAME = { scruggs: 'Scruggs', 'single-string': 'Single-string', melodic: 'Melodic' }, mixed = new Set(BanjoLicks.flatMap(l => l.style)).size > 1;
      const want = l => (mixed ? BanjoTab.styles(l).map((s, i) => (i ? '→ ' : '') + NAME[s]) : []);
      const wrong = [...document.querySelectorAll('.lick')].filter(s => [...s.querySelectorAll('.pill.style')].map(p => p.textContent).join('|') !== want(BanjoLicks.find(x => 'lick-' + x.id === s.id)).join('|'));
      return { mixed, labels: document.querySelectorAll('.pill.style').length, wanted: BanjoLicks.reduce((n, l) => n + want(l).length, 0), wrong: wrong.length };
    })(),
    problems: document.querySelectorAll('.problems li').length,
    // Under each tab: Play, −, the speed, + and Loop, in that order from the left, inside the card, and how many of them are on Play's line.
    controls: [...document.querySelectorAll('.lick .btns')].map(e => {
      const all = [...e.querySelectorAll('.btn, .speed > *, .check.loop')].map(box), card = box(e.closest('.card')), middle = r => (r.top + r.bottom) / 2, line = all.filter(r => Math.abs(middle(r) - middle(all[0])) < 2);
      return { all: all.length, line: line.length, ok: all.every(r => r.left >= card.left && r.right <= card.right) && line.every((r, i) => !i || r.left >= line[i - 1].right - 1) };
    }),
    // Those on the screen: Stop is only there while a tab plays, and is measured then.
    targets: [...document.querySelectorAll('button, select, input[type=range], label.check, a.btn, a.back-link')].filter(e => e.checkVisibility({ visibilityProperty: true })).map(e => ({ what: (e.id || e.textContent.trim() || e.tagName).slice(0, 12), w: Math.round(box(e).width), h: Math.round(box(e).height) })),
    bar: { top: Math.round(box(bar).top), h: Math.round(box(bar).height), pad: getComputedStyle(document.body).paddingBottom }
  };
})()`);
// Each tab carries the mark or the day, as its record says.
const marked = m => m.unmarked.join() === m.played.join() && m.dated.join() === m.played.join() && m.pills === m.licks - m.played.length;
// The fonts that drew each tab on the page, from the browser's own count of the glyphs.
const tabFonts = async () => {
  const { root } = await b.S('DOM.getDocument'), { nodeIds } = await b.S('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'pre.tab' }), out = [];
  for (const nodeId of nodeIds) out.push((await b.S('CSS.getPlatformFontsForNode', { nodeId })).fonts);
  return out;
};
const oneFace = fonts => fonts.length === 1 && /JetBrains Mono/.test(fonts[0].familyName) && fonts[0].isCustomFont;
const faces = drawn => `${drawn.length} tabs: ` + [...new Set(drawn.flat().map(f => f.familyName + (f.isCustomFont ? ' (web font)' : '')))].join(', ');
// The pentatonics page's three tables: how many rows each has, where each ends against the room its card gives it,
// and the colour of each kind of text in it with the card's colour behind.
const facts = () => b.E(`[...document.querySelectorAll('table.facts')].map(t => {
  const css = (e, p) => getComputedStyle(e)[p], card = t.closest('.card'), ground = css(card, 'backgroundColor');
  return { id: t.id, rows: t.tBodies[0].rows.length, right: Math.round(t.getBoundingClientRect().right), room: Math.round(card.getBoundingClientRect().right - parseFloat(css(card, 'paddingRight'))),
    ink: [['cell', 'td'], ['heading', 'thead th'], ['caption', 'caption']].map(([what, sel]) => [t.id + ' ' + what, css(t.querySelector(sel), 'color'), ground]) };
})`);
const inked = async (scheme, tables = 2) => {
  const ink = (await facts()).flatMap(t => t.ink);
  ink.push(await b.E(`(() => { const e = document.querySelector('.pill.style'); return ['style label', getComputedStyle(e).color, getComputedStyle(e.closest('.card')).backgroundColor]; })()`));
  row(ink.length === 3 * tables + 1 && ink.every(([, a, g]) => contrast(a, g) >= 4.5), `the tables' text and the style label are at least 4.5:1 on the card (${scheme})`, ink.map(([what, a, g]) => `${what} ${contrast(a, g).toFixed(1)}`).join(', '));
};
// Bring a button half-way down and the last one that shows (Undo does not, until a clean run is marked) into view from the top of the page, by giving each the focus
// or by the smallest scroll that shows it, and say where each ended up against the tempo bar. Chrome centres what
// it focuses, so only the smallest scroll, which stops as soon as the button is on screen, depends on the room
// the page leaves for the bar.
const reached = how => b.E(`(() => {
  const all = [...document.querySelectorAll('.lick .btn')].filter(e => e.checkVisibility()), bar = Math.round(document.querySelector('.transport').getBoundingClientRect().top);
  return [all[Math.floor(all.length / 2)], all[all.length - 1]].map(e => { scrollTo(0, 0); ${how}; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), bar }; });
})()`);
const FOCUS = 'e.focus()', NEAREST = "e.scrollIntoView({ block: 'nearest' })";
// The whole page, in pieces 8000 px tall: past 8192 px Chrome's capture starts again from the top of the page.
const shot = async (name, w, mobile) => {
  const TALL = 8000;
  await b.size(w, TALL, mobile); await wait(250);
  const full = await b.E('document.documentElement.scrollHeight'), bar = await b.E(`(document.querySelector('.transport') || { offsetHeight: 0 }).offsetHeight`);
  for (let y = 0, k = 1; k === 1 || y < full - bar; y += TALL - bar, k++) { await b.E(`scrollTo(0, ${y})`); await wait(150); await b.screenshot(`${OUT}/${name}-${k}.png`); }
};

// What is lit, worked out from the glyphs the browser drew and from the times the notes were put on the audio clock, and not
// from the page's own BanjoTab.spot and BanjoSound.at, which are what is being checked.
const LIGHT = `(() => {
  const W = window.__lit = { starts: [], ctx: null, x: 0 }, begin = AudioBufferSourceNode.prototype.start;
  // A string rings for seconds, and the noise of the pick lasts a fiftieth of one.
  AudioBufferSourceNode.prototype.start = function (at) { if (this.buffer.duration > 0.1) { W.starts.push(at); W.ctx = this.context; } return begin.call(this, at); };
  // What the ear hears by now. The browser may change its guess at the speaker's delay, by 8 ms at a time, between the page's look at the clock and
  // the check's in the same frame, and then a light that is right seems early. So the clock is noted as the page reads it.
  const clock = () => (W.ctx ? W.ctx.currentTime - (W.ctx.outputLatency || 0) : 0), now = BanjoSound.at;
  BanjoSound.at = () => { W.x = clock(); return now(); };
  const tab = id => document.querySelector('#lick-' + id + ' pre'), frame = () => new Promise(requestAnimationFrame);
  const info = id => { const l = BanjoLicks.find(x => x.id === id), r = BanjoTab.read(l); return { of: r.measure / 2, picks: [...new Set(r.notes.filter(n => 'tim'.includes(n.by)).map(n => n.t / 2))] }; };
  // Every count's label by the middle of its glyph, and the foot of its row: from the tab's own corner, because the page moves.
  W.labels = id => {
    const pre = tab(id), z = pre.getBoundingClientRect(), range = document.createRange();
    const box = (text, a, b) => { range.setStart(text, a); range.setEnd(text, b); return range.getBoundingClientRect(); };
    return [...pre.querySelectorAll('span')].flatMap((row, r) => {
      const text = row.firstChild, all = text.data, strings = all.search(/^1 \\w \\|/m), from = all.lastIndexOf('\\n', strings - 2) + 1, foot = box(text, all.length - 1, all.length).bottom - z.top;
      return [...all.slice(from, strings - 1).matchAll(/\\S/g)].map(m => { const g = box(text, from + m.index, from + m.index + 1); return { r, x: (g.left + g.right) / 2 - z.left, top: g.top - z.top, foot }; });
    });
  };
  // The counts under the light and under the tint. A light that is one of two, in another tab, too short or too tall is on no count.
  W.look = (id, labels) => {
    const pre = tab(id), z = pre.getBoundingClientRect(), low = document.querySelector('.transport').getBoundingClientRect().top;
    const box = sel => { const all = [...document.querySelectorAll(sel)].filter(e => e.checkVisibility()); return all.length === 1 && pre.contains(all[0]) ? all[0].getBoundingClientRect() : null; };
    const on = r => (r ? labels.flatMap((l, n) => (l.x > r.left - z.left && l.x < r.right - z.left && Math.abs(l.top - r.top + z.top) < 1 && Math.abs(l.foot - r.bottom + z.top) < 1 ? [n] : [])) : []);
    const band = box('.lit.count'), css = band && getComputedStyle(document.querySelector('.lit.count')), count = on(band), next = count.length ? labels.find(l => l.r === labels[count[0]].r + 1) : null;
    return { count, measure: on(box('.lit:not(.count)')), middle: band ? (band.left + band.right) / 2 - z.left : 0, wide: band ? band.width : 0, wait: !!band && css.backgroundColor === 'rgba(0, 0, 0, 0)' && css.boxShadow !== 'none',
      seen: !!band && band.top > -1 && band.bottom < low + 1, ahead: !next || z.top + next.foot < low + 1, y: Math.round(scrollY) };
  };
  // Tell the page that count n is what is heard, and look at the next frame it draws.
  W.at = async (id, n, labels) => { W.heard = W.heard || BanjoSound.at; BanjoSound.at = () => 2 * n + 1; await frame(); await frame(); return W.look(id, labels); };
  W.live = () => { if (W.heard) BanjoSound.at = W.heard; W.heard = null; };
  const wrong = (id, l, n, labels) => {
    const { of } = info(id), pre = tab(id), row = labels.flatMap((x, k) => (x.r === labels[n].r && Math.floor(k / of) === Math.floor(n / of) ? [k] : [])), pitch = labels[1].x - labels[0].x;
    return l.count.join() !== String(n) || Math.abs(l.middle - labels[n].x) > 1 || Math.abs(l.wide - pitch) > 1 ? 'count ' + (n + 1) + ' has the light on ' + (l.count.map(k => k + 1).join() || 'nothing')
      : l.measure.join() !== row.join() ? 'count ' + (n + 1) + ' has ' + l.measure.length + ' counts tinted, not ' + row.length
      : pre.scrollHeight > pre.clientHeight || pre.scrollWidth > pre.clientWidth ? 'count ' + (n + 1) + ' makes the tab scroll' : '';
  };
  // Every count of one tab in turn.
  W.walk = async id => {
    const labels = W.labels(id), bad = [];
    for (let n = 0; n < labels.length; n++) { const say = wrong(id, await W.at(id, n, labels), n, labels); if (say) bad.push(say); }
    W.live();
    return { id, counts: labels.length, rows: labels[labels.length - 1].r + 1, wrong: bad.length, bad: bad.slice(0, 3) };
  };
  // The last count of every tab on the page, where a light that drifts down the rows is furthest off. Nothing is pressed for it.
  W.ends = async () => {
    const bad = [];
    for (const l of BanjoLicks) {
      BanjoSound.play(l, () => ({ tempo: 60, loop: true, countIn: false }));
      const labels = W.labels(l.id), n = labels.length - 1, say = wrong(l.id, await W.at(l.id, n, labels), n, labels);
      if (say) bad.push(l.id + ' ' + say);
      W.live();
    }
    BanjoSound.stop();
    return { tabs: BanjoLicks.length, bad: bad.slice(0, 3), wrong: bad.length, left: document.querySelectorAll('.lit').length };
  };
  // Every frame for a while: what is lit, and what the audio clock said the ear was hearing.
  W.record = async (id, ms) => {
    const labels = W.labels(id), frames = [], from = performance.now();
    while (performance.now() - from < ms) { W.x = 0; await frame(); frames.push({ ...W.look(id, labels), ms: performance.now() - from, x: W.x || clock() }); }
    return { frames, starts: [...new Set(W.starts)].sort((a, b) => a - b), counts: info(id).picks, total: labels.length };
  };
  return true;
})()`;

try {
  await b.S('DOM.enable');
  await b.S('CSS.enable');
  // A policy violation is a console message, not an exception, so collect them in the page.
  await b.S('Page.addScriptToEvaluateOnNewDocument', { source: "window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+(e.blockedURI||'inline')));" });

  for (const [path, name] of PAGES) for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    const phone = w < 600;
    console.log(`--- ${path} at ${w} x ${h} ---`);
    row(await open(BASE, path, w, h), `the page loaded and drew at ${w} wide`);
    const m = await measure();
    row(m.inner === w, 'the window is the width asked for', m.inner);
    row(m.licks >= (FEWEST[path] || 20) && m.slots === m.licks && m.tabs.length === m.licks && m.problems === 0, 'every lick has a place, every tab is drawn and none failed its rules', `${m.licks} licks, ${m.slots} places, ${m.tabs.length} tabs, ${m.problems} problems`);
    row(m.wide <= m.inner, 'the page does not scroll sideways', `${m.wide} of ${m.inner}`);
    row(m.tabs.every(t => t.sw <= t.cw), 'no tab is wider than its box', `widest ${Math.max(...m.tabs.map(t => t.sw - t.cw))} px over`);
    // On a phone a measure gets a row to itself, and a lick with a two-digit fret, whose counts are wider, gets half a measure.
    // On a desktop a lick is on one row. Four pages have tabs that one row may not hold, and there a tab takes as many measures to a row
    // as its box holds. Some must still be on one row: on the page on building a break each join, two measures read across their barline,
    // on the front page each version of the phrase, so that the measures of one sit under the measures of the next, and on the blues page
    // each tab for two bars. The songs page has no tab that short.
    const long = !phone && [BRK, SONGS, HUB, BLUES].includes(path), narrow = [HUB, BLUES].includes(path), oneRow = { [BRK]: 3, [HUB]: 4, [BLUES]: 35 }[path] || 0;
    const want = t => (phone ? t.measures * (t.twoDigit ? 2 : 1) : long ? Math.ceil(t.measures / t.fits) : 1);
    const whole = m.tabs.filter(t => (path === BLUES ? t.measures === 2 : t.id.startsWith(path === BRK ? 'brk-join-' : 'hub-phrase')));
    // The tabs on the front page and the blues page all stay below fret 10, so those have none to split into half measures.
    row(m.tabs.every(t => t.systems === want(t)) && m.tabs.some(t => t.twoDigit) === !narrow && (!long || (whole.length === oneRow && whole.every(t => t.systems === 1))),
      phone ? 'each measure has its own row' + (narrow ? '' : ', and the two-digit lick is split into half measures') : !long ? 'every lick is on one row' : 'every tab has as many measures to a row as its box holds' + (oneRow ? ', and each ' + { [BRK]: 'join', [HUB]: 'version of the phrase', [BLUES]: 'tab for two bars' }[path] + ' is on one row' : ''),
      m.tabs.filter(t => t.systems !== want(t)).map(t => `${t.id} ${t.systems}, wanted ${want(t)}`).join(' · ') || (long ? m.tabs.filter(t => t.systems > 1) : m.tabs.filter(t => t.twoDigit || narrow)).map(t => `${t.id}: ${t.systems} rows`).join(', ') || 'every tab is on one row');
    row(m.tabs.every(t => t.named === (t.measures > 4 ? t.measures : 0)), 'a tab longer than four measures names each of its measures once, and no other tab names any', m.tabs.filter(t => t.named).map(t => `${t.id} ${t.named} of ${t.measures}`).join(', ') || 'no tab is that long');
    row(m.tabs.every(t => t.px === (w < 360 ? '13px' : '15px')), `the tab is set in ${w < 360 ? 13 : 15} px type`, [...new Set(m.tabs.map(t => t.px))].join(', '));
    row(m.tabs.every(t => t.spoken > 40), 'every tab has a spoken version for a screen reader', `shortest ${Math.min(...m.tabs.map(t => t.spoken))} characters`);
    row(m.faces.includes('JetBrains Mono loaded'), 'the font file loaded', m.faces.join(', '));
    const drawn = await tabFonts();
    row(drawn.length === m.licks && drawn.every(oneFace), 'and it is the only font that drew any tab', faces(drawn));
    row(m.style.mixed === [PENT, BRK, SONGS, HUB, BLUES].includes(path) && m.style.wrong === 0 && m.style.labels === m.style.wanted && (m.style.labels > 0) === m.style.mixed, m.style.mixed ? 'the page holds more than one style, and every tab says which it is in' : 'the page is in one style, and no tab carries a style label', `${m.style.labels} labels on ${m.licks} tabs, ${m.style.wrong} wrong`);
    const floor = m.coarse ? 44 : 24, small = m.targets.filter(t => t.w < floor || t.h < floor);
    row(m.targets.length > m.licks && !small.length, `all ${m.targets.length} controls are at least ${floor} px each way${m.coarse ? ' (touch)' : ''}`, small.map(t => `${t.what} ${t.w}x${t.h}`).join(', ') || `smallest ${Math.min(...m.targets.map(t => t.w))} wide, ${Math.min(...m.targets.map(t => t.h))} tall`);
    // On a 320 px phone Loop has a line of its own.
    const lined = c => c.all === 5 && c.ok && (w < 360 ? c.line >= 4 : c.line === 5);
    row(m.controls.length === m.licks && m.controls.every(lined), `Play, − and + with the speed between them${w < 360 ? '' : ', and Loop'} are on one line under every tab`, `${m.controls.filter(lined).length} of ${m.licks}`);
    row(marked(m), 'every tab is marked "Tab not yet checked" or has the day it was played under it', `${m.pills} marks, ${m.dated.length} with a day`);
    row(m.bar.top + m.bar.h === m.tall && m.bar.h <= m.tall * 0.2 && m.bar.pad === m.bar.h + 'px', 'the tempo bar sits at the bottom, takes at most a fifth of the screen, and the page ends above it', `${m.bar.h} px of ${m.tall}, page padding ${m.bar.pad}`);
    let f = await reached(FOCUS);
    row(f.every(x => x.top >= 0 && x.bottom <= x.bar), 'a button that takes the focus is not under the tempo bar', f.map(x => `${x.top}-${x.bottom} above ${x.bar}`).join(', '));
    f = await reached(NEAREST);
    row(f.every(x => x.top >= 0 && x.bottom <= x.bar), 'and one scrolled just into view stops above the bar', f.map(x => `${x.top}-${x.bottom} above ${x.bar}`).join(', '));
    const end = await b.E(`(() => { scrollTo(0, document.documentElement.scrollHeight); const r = document.querySelector('.site-footer').getBoundingClientRect(); return { bottom: Math.round(r.bottom), bar: Math.round(document.querySelector('.transport').getBoundingClientRect().top) }; })()`);
    row(end.bottom <= end.bar, 'and at the end of the page the footer is above it', `${end.bottom} above ${end.bar}`);
    if (w === 390) {
      // Bite: with the word "Speed" put back beside them, they no longer fit on one line, and the same look must say so.
      await b.E(`(() => { const s = document.createElement('style'); s.id = 'wordy'; s.textContent = '.word { display: inline !important; }'; document.head.append(s); return true; })()`);
      const wordy = (await measure()).controls;
      await b.E(`document.getElementById('wordy').remove(); true`);
      row(!wordy.some(lined), 'bite: with one word more beside them they are caught on two lines', `${wordy.filter(lined).length} of ${m.licks} on one`);
    }
    await b.E(LIGHT);
    const ends = await b.E('__lit.ends()');
    row(ends.tabs === m.licks && !ends.wrong && ends.left === 0, 'on every tab the light can stand on the last count, with its measure tinted, and it leaves nothing behind', `${ends.tabs} tabs, ${ends.wrong} wrong` + ends.bad.map(x => ', ' + x).join(''));
    await readable('light');
    await b.E('scrollTo(0, 0)');
    await b.screenshot(`${OUT}/${name}-${w}-first-screen.png`);
    await shot(`${name}-${w}`, w, phone);
    if (w === 320) {
      await b.size(w, h, true); await wait(150);
      // Bite: with the room for the bar taken away, the same look must find a button under it.
      await b.E(`document.documentElement.style.scrollPaddingBottom = '0px'; true`);
      f = await reached(NEAREST);
      row(f.every(x => x.bottom > x.bar), 'bite: without the room left for the bar, the same scroll leaves the button under it', f.map(x => `${x.top}-${x.bottom} against ${x.bar}`).join(', '));
      // Bite: the type one size too big for a 320 px phone must be caught by the same measurement.
      await b.E(`document.querySelectorAll('pre.tab').forEach(p => { p.style.fontSize = '15px'; }); true`);
      const big = await measure();
      row(big.tabs.some(t => t.sw > t.cw), 'bite: 15 px type at 320 wide is caught as too wide', `widest ${Math.max(...big.tabs.map(t => t.sw - t.cw))} px over`);
      // Bite: a played tab that loses its day, and a tab that loses its mark, must each be caught.
      if (m.played.length) {
        const day = s => b.E(`(() => { const p = document.querySelector('#lick-${m.played[0]}').querySelector('p.small:last-child'), was = p.textContent; p.textContent = ${JSON.stringify(s)}; return was; })()`);
        const was = await day('Written for this page.'), lost = await measure(); await day(was);
        row(was.startsWith('Checked on a banjo, ') && !marked(lost) && marked(await measure()), 'bite: a played tab without its day is caught', `${lost.dated.length} of ${m.played.length} with a day`);
      }
      // On a page with every tab played there is no mark to lose, so there a tab that gains one must be.
      const every = m.played.length === m.licks;
      await b.E(every ? `document.querySelector('.headrow').insertAdjacentHTML('beforeend', '<span class="pill unplayed">Tab not yet checked</span>'); true` : `document.querySelector('.pill.unplayed').remove(); true`);
      const bare = await measure();
      row(bare.pills === m.pills + (every ? 1 : -1) && !marked(bare), every ? 'bite: a played tab that says "Tab not yet checked" is caught' : 'bite: a tab without its "Tab not yet checked" is caught', `${bare.pills} marks`);
    }
  }

  console.log('--- a lick that breaks a rule ---');
  // Bite: hand the page one lick with the thumb picking twice in a row. It must be refused, not drawn.
  const { identifier } = await b.S('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window,'BanjoLicks',{configurable:true,get(){return this.__l;},set(v){v[0]=Object.assign({},v[0],{tab:v[0].tab.replace(' i2.0',' t2.0')});this.__l=v;}});" });
  await open(BASE, PAGE, 1280, 800);
  const broken = await b.E(`(() => { const s = document.getElementById('lick-' + BanjoLicks[0].id); return { said: [...s.querySelectorAll('.problems li')].map(e => e.textContent), tab: !!s.querySelector('pre.tab'), play: !!s.querySelector('button'), others: document.querySelectorAll('pre.tab').length, licks: BanjoLicks.length }; })()`);
  row(broken.said.some(t => t.includes('the thumb picks twice in a row')) && !broken.tab && !broken.play && broken.others === broken.licks - 1, 'bite: a lick that breaks a rule shows the reason and has no tab and no Play, and the rest are drawn', JSON.stringify(broken.said).slice(0, 160));
  await b.S('Page.removeScriptToEvaluateOnNewDocument', { identifier });

  console.log('--- the sound, rendered with no speaker ---');
  await open(BASE, PAGE, 1280, 800);
  const PROBES = `window.__m = {
    lick: tab => ({ id: 'probe', style: 'scruggs', scale: 'G major', chords: tab.split('|').map(() => 'G'), tab }),
    // How much of one frequency is in a stretch of sound, in dB. The Hann window keeps a note nearby from leaking in.
    tone: (d, rate, hz, from, span) => { let re = 0, im = 0; const a = Math.floor(from * rate), n = Math.floor(span * rate); for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), p = 2 * Math.PI * hz * i / rate; re += w * d[a + i] * Math.cos(p); im += w * d[a + i] * Math.sin(p); } return 20 * Math.log10(Math.hypot(re, im) / n + 1e-12); },
    // When a note begins: the biggest jump in 8 ms of energy within 30 ms of where it should be. Seconds late.
    onset: (d, rate, near) => { const win = Math.floor(0.008 * rate), e = i => { let q = 0; for (let j = i; j < i + win; j++) q += d[j] * d[j]; return q; }; let best = 0, at = 0; for (let i = Math.floor((near - 0.03) * rate); i < (near + 0.03) * rate; i += 12) { const jump = e(i) - e(i - win); if (jump > best) { best = jump; at = i; } } return at / rate - near; },
    level: (d, from, upTo) => { let peak = 0, sq = 0; for (let i = from; i < upTo; i++) { peak = Math.max(peak, Math.abs(d[i])); sq += d[i] * d[i]; } return { peak, db: 10 * Math.log10(sq / (upTo - from) + 1e-12) }; }
  }; true`;
  await b.E(PROBES);
  const P = 'BanjoPluck';
  // The pitch of one probe at 60 clicks a minute, in cents off the note it should be, `from` seconds after its first note.
  const cents = (tab, midi, from) => b.E(`BanjoSound.render(__m.lick(${JSON.stringify(tab)}), 60).then(r => { const p = ${P}.pitchOf(r.data, r.rate, ${P}.freq(${midi}), r.t0 + ${from}, 0.08); return { off: ${P}.cents(p.hz, ${P}.freq(${midi})), match: p.match }; })`);
  const good = r => Math.abs(r.off) < 10 && r.match > 0.8, show = r => `${r.off.toFixed(1)} cents, match ${r.match.toFixed(2)}`;
  const drop = tab => b.E(`BanjoSound.render(__m.lick(${JSON.stringify(tab)}), 60).then(r => __m.tone(r.data, r.rate, 440, r.t0 + 0.10, 0.10) - __m.tone(r.data, r.rate, 440, r.t0 + 0.29, 0.10))`);

  let r = await cents('m1.12:16', 74, 0.06);
  row(good(r), 'the highest fret used, 1st string 12th fret (D5), is in tune', show(r));
  r = await cents('m1.12:16', 75, 0.06);
  row(!good(r), 'bite: measured against the fret above, the same note is out', show(r));
  r = await cents('t4.0:16', 50, 0.06);
  row(good(r), 'the lowest string open (D3) is in tune', show(r));
  r = await cents('t5.10:16', 72, 0.06);
  row(good(r), 'the 5th string at fret 10 sounds C5, five frets above its nut', show(r));
  r = await cents('t5.10:16', 77, 0.06);
  row(!good(r), 'bite: against F5, ten frets above its nut, the same note is out', show(r));
  r = await cents('t2.10 h2.12:14', 69, 0.06);
  row(good(r), 'a hammer-on starts on its first note (A4)', show(r));
  r = await cents('t2.10 h2.12:14', 71, 0.30);
  row(good(r), 'and has moved to its second (B4) without a new pluck', show(r));
  r = await cents('t3.2 s3.3:14', 58, 0.30);
  row(good(r), 'a slide arrives on its second note (B flat 3)', show(r));
  r = await cents('t3.2 p3.0:14', 55, 0.30);
  row(good(r), 'a pull-off lands on the open string (G3)', show(r));

  // A4, then D4 an eighth later: on one string the A must stop, on two strings it must ring on.
  const cut = await drop('m1.7 m1.0:14'), rings = await drop('i2.10 m1.0:14');
  row(cut > 50, 'picking a string again ends the note that was ringing on it', `${cut.toFixed(1)} dB down`);
  row(rings < 25, 'and a note on another string rings on (the same measurement, so it can tell the two apart)', `${rings.toFixed(1)} dB down`);

  // The times are worked out here from the tempo, not read back from the page, so a slip of a factor of two cannot hide.
  for (const [tempo, gap] of [[60, 0.25], [100, 0.15], [180, 1 / 12]]) {
    const late = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === 'roll-forward-reverse'), ${tempo}).then(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + k * ${gap})))`);
    const spread = Math.max(...late) - Math.min(...late);
    row(spread < 5 && Math.max(...late.map(Math.abs)) < 20, `at ${tempo} clicks a minute the roll's eight notes are ${+gap.toFixed(3)} s apart: four to a click`, `each ${late.map(x => x.toFixed(1)).join(' ')} ms late, spread ${spread.toFixed(2)} ms`);
  }
  const off = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === 'roll-forward-reverse'), 60).then(r => [1, 3, 5, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + k * 0.125)))`);
  row(Math.max(...off.map(Math.abs)) > 20, 'bite: looked for twice as fast, the same notes are not found on time', `each ${off.map(x => x.toFixed(1)).join(' ')} ms late`);
  const pick = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === 'kick-pickup'), 60).then(r => ({ late: 1000 * __m.onset(r.data, r.rate, r.t0 + 1.25), before: __m.level(r.data, 0, Math.floor((r.t0 + 1.2) * r.rate)).db }))`);
  row(Math.abs(pick.late) < 20 && pick.before < -80, 'the pickup comes in on the "and" of 3, after silence', `${pick.late.toFixed(1)} ms late, ${pick.before.toFixed(0)} dB before it`);
  // At the tempo a page opens with, and at the top of the bar, where more strings ring at once.
  for (const tempo of [60, 180]) {
    const levels = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, ${tempo}).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
    row(levels.length >= 25 && levels.every(l => l.peak < 0.98 && l.db > -50), `at ${tempo} all ${levels.length} licks are audible and nowhere near clipping`, `peak ${Math.min(...levels.map(l => l.peak)).toFixed(2)} to ${Math.max(...levels.map(l => l.peak)).toFixed(2)}, ${Math.min(...levels.map(l => l.db)).toFixed(1)} to ${Math.max(...levels.map(l => l.db)).toFixed(1)} dB`);
  }

  console.log('--- Play, in real time ---');
  const play = id => `#lick-${id} button.btn`, ONE = 'roll-forward-reverse', TWO = 'roll-backward';
  const look = id => b.E(`({ playing: BanjoSound.playing(), text: document.querySelector(${JSON.stringify(play(id))}).textContent, label: document.querySelector(${JSON.stringify(play(id))}).getAttribute('aria-label'), clock: BanjoSound.clock() })`);
  const tempo = v => b.E(`(() => { const t = document.getElementById('tempo'); t.value = ${v}; t.dispatchEvent(new Event('input', { bubbles: true })); return { read: document.querySelector('.transport .speed b').textContent + ' ' + document.querySelector('.tempo-read').textContent, said: t.getAttribute('aria-valuetext') }; })()`);
  // How long one pass of the one-measure roll takes from the press to the button reading Play again.
  const onePass = async () => { await b.click(play(ONE)); const began = Date.now(); await wait(300); while ((await look(ONE)).playing && Date.now() - began < 9000) await wait(60); return (Date.now() - began) / 1000; };
  let s = await look(ONE);
  row(s.playing === null && s.clock === null && s.text === '▶ Play', 'before any press there is no audio clock at all', JSON.stringify(s));
  let t = await tempo(100);
  row(t.read === '100 clicks a minute · four notes to a click · 200 as written' && t.said === '100 clicks a minute', 'the tempo leads with clicks a minute, four notes to a click, and gives the written tempo after', t.read);
  t = await tempo(180);
  row(t.read === '180 clicks a minute · four notes to a click · 360 as written', 'and it goes up to 180', t.read);
  t = await tempo(160);
  await b.click(play(ONE)); await wait(400);
  s = await look(ONE);
  row(s.playing === ONE && s.text === '■ Stop' && s.label === 'Stop Forward-reverse' && s.clock.state === 'running', 'pressing Play starts the clock and the button reads Stop', JSON.stringify(s));
  const t1 = s.clock.time; await wait(500); s = await look(ONE);
  row(s.clock.time - t1 > 0.3, 'and the clock is moving', (s.clock.time - t1).toFixed(2) + ' s in half a second');
  const began = Date.now();
  while ((await look(ONE)).playing && Date.now() - began < 9000) await wait(60);
  s = await look(ONE);
  row(s.playing === null && s.text === '▶ Play', 'one pass ends by itself', ((Date.now() - began) / 1000 + 0.9).toFixed(1) + ' s after the press');
  // At 160 a click is 0.375 s: four of them, the measure and the ring-out are 3.8 s, and 2.3 s without the clicks.
  const withCount = await onePass();
  await b.click('#count-in');
  const without = await onePass();
  row(withCount > 3.3 && withCount < 5.3 && without > 1.8 && without < 3.1, 'a count-in is four clicks long, and switching it off takes them away', `${withCount.toFixed(2)} s with, ${without.toFixed(2)} s without`);
  await b.click('#loop'); await b.click(play(ONE)); await wait(5000);
  s = await look(ONE);
  row(s.playing === ONE, 'with Loop on it is still playing after 5 seconds', JSON.stringify(s.clock));
  await b.click(play(TWO)); await wait(300);
  s = await look(ONE); const two = await look(TWO);
  row(two.playing === TWO && two.text === '■ Stop' && s.text === '▶ Play', 'pressing Play on another lick moves the sound to it', `${two.playing}, first button "${s.text}"`);
  await b.E(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; true`);
  s = await look(TWO);
  row(s.playing === null && s.text === '▶ Play', 'a tab that goes into the background stops playing', JSON.stringify(s.playing));
  await b.click(play(TWO)); await wait(300); await b.click(play(TWO)); await wait(200);
  s = await look(TWO);
  row(s.playing === null && s.text === '▶ Play' && b.errors.length === 0, 'and pressing a playing lick again stops it', JSON.stringify(s.playing));

  console.log(`--- ${SINGLE}: one string picked again and again ---`);
  row(await open(BASE, SINGLE, 1280, 800), 'the page loaded and drew');
  await b.E(PROBES);
  const RUN = 'ss-one-string';
  // Each of these notes cuts off the one before it on the same string, and must still start on time.
  const again = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${RUN}'), 60).then(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + k * 0.25)))`);
  const onTime = late => Math.max(...late) - Math.min(...late) < 5 && Math.max(...late.map(Math.abs)) < 20;
  row(onTime(again), 'eight notes on one string start 0.25 s apart at 60 clicks a minute', `each ${again.map(x => x.toFixed(1)).join(' ')} ms late`);
  const between = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${RUN}'), 60).then(r => [1, 3, 5, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + k * 0.125)))`);
  // Bite: half-way between two notes the string is only dying away, and the same measurement must not call that on time.
  row(!onTime(between), 'bite: looked for half-way between the notes, the same measurement finds nothing on time', `each ${between.map(x => x.toFixed(1)).join(' ')} ms late, ${(Math.max(...between) - Math.min(...between)).toFixed(1)} ms apart`);
  const heard = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, 60).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
  row(heard.length >= 20 && heard.every(l => l.peak < 0.98 && l.db > -50), `all ${heard.length} licks are audible and nowhere near clipping`, `peak ${Math.min(...heard.map(l => l.peak)).toFixed(2)} to ${Math.max(...heard.map(l => l.peak)).toFixed(2)}, ${Math.min(...heard.map(l => l.db)).toFixed(1)} to ${Math.max(...heard.map(l => l.db)).toFixed(1)} dB`);
  await b.click(play(RUN)); await wait(400);
  s = await look(RUN);
  row(s.playing === RUN && s.text === '■ Stop' && s.clock.state === 'running', 'pressing Play starts the sound and the button reads Stop', JSON.stringify(s));
  await b.click(play(RUN)); await wait(200);
  s = await look(RUN);
  row(s.playing === null && s.text === '▶ Play', 'and pressing it again stops it', JSON.stringify(s.playing));

  console.log(`--- ${MELODIC}: each note on another string from the last ---`);
  row(await open(BASE, MELODIC, 1280, 800), 'the page loaded and drew');
  await b.E(PROBES);
  const SCALE = 'mel-scale-g', scale = `BanjoSound.render(BanjoLicks.find(l => l.id === '${SCALE}'), 60)`;
  const climb = await b.E(`${scale}.then(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + k * 0.25)))`);
  row(onTime(climb), 'the eight notes up the scale start 0.25 s apart at 60 clicks a minute', `each ${climb.map(x => x.toFixed(1)).join(' ')} ms late`);
  // How far a note has fallen 0.29 s after it began, by when the next note has been picked.
  const fall = (sound, midi, began) => b.E(`${sound}.then(r => __m.tone(r.data, r.rate, ${P}.freq(${midi}), r.t0 + ${began} + 0.10, 0.10) - __m.tone(r.data, r.rate, ${P}.freq(${midi}), r.t0 + ${began} + 0.29, 0.10))`);
  // The scale's sixth note is E4 on the 2nd string, 1.25 s in, and its seventh is on the 1st string.
  const over = await fall(scale, 64, 1.25);
  row(over < 25, 'in the scale, the E on the 2nd string is still ringing under the next note, which is on the 1st', `${over.toFixed(1)} dB down`);
  // Bite: the same two notes with the second on the same string, the way single-string style would play them.
  const under = await fall(`BanjoSound.render(__m.lick('i2.5 m2.7:14'), 60)`, 64, 0);
  row(under > 40, 'bite: with the next note on the same string, the same measurement finds the E stopped', `${under.toFixed(1)} dB down`);
  const sung = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, 60).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
  row(sung.length >= 20 && sung.every(l => l.peak < 0.98 && l.db > -50), `all ${sung.length} licks are audible and nowhere near clipping`, `peak ${Math.min(...sung.map(l => l.peak)).toFixed(2)} to ${Math.max(...sung.map(l => l.peak)).toFixed(2)}, ${Math.min(...sung.map(l => l.db)).toFixed(1)} to ${Math.max(...sung.map(l => l.db)).toFixed(1)} dB`);
  await b.click(play(SCALE)); await wait(400);
  s = await look(SCALE);
  row(s.playing === SCALE && s.text === '■ Stop' && s.clock.state === 'running', 'pressing Play starts the sound and the button reads Stop', JSON.stringify(s));
  await b.click(play(SCALE)); await wait(200);
  s = await look(SCALE);
  row(s.playing === null && s.text === '▶ Play', 'and pressing it again stops it', JSON.stringify(s.playing));

  console.log(`--- ${PENT}: three tables, and the minor five beside the major five ---`);
  row(await open(BASE, PENT, 320, 700), 'the page loaded and drew at 320 wide');
  let tables = await facts();
  const fit = t => `${t.id} ${t.rows} rows, ends at ${t.right} of ${t.room}`;
  row(tables.map(t => t.rows).join() === '5,3,4' && tables.every(t => t.right <= t.room), 'all three tables are whole and end inside their cards at 320 wide', tables.map(fit).join(', '));
  await inked('light', 3);
  // Bite: a table too wide for a phone must be caught by the same measurement.
  await b.E(`document.getElementById('box-table').style.minWidth = '420px'; true`);
  tables = await facts();
  row(tables[0].right > tables[0].room, 'bite: a table 420 px wide is caught as wider than its card', fit(tables[0]));
  // A font wider than this machine's could do the same on a real phone. The table then scrolls in its own box, not the page.
  // Measured against the 320 asked for: a phone's own innerWidth grows with a page that is too wide, so it cannot be the yardstick here.
  const pageWidth = () => b.E('document.documentElement.scrollWidth');
  let wide = await pageWidth();
  row(wide <= 320, 'and with a table that wide the page still does not scroll sideways', `${wide} of 320`);
  // Bite: without that box's own scrolling, the same wide table pushes the page sideways.
  await b.E(`document.getElementById('box-table').parentElement.style.overflow = 'visible'; true`);
  wide = await pageWidth();
  row(wide > 320, 'bite: without the box that scrolls, the same table pushes the page sideways', `${wide} of 320`);
  // Bite: a tab labelled with another style must be caught by the same count.
  await b.E(`document.querySelector('.pill.style').textContent = 'Melodic'; true`);
  const mislabelled = (await measure()).style;
  row(mislabelled.wrong === 1, 'bite: a single-string tab labelled Melodic is caught', `${mislabelled.labels} labels, ${mislabelled.wrong} wrong`);
  row(await open(BASE, PENT, 1280, 800), 'the page loaded and drew at 1280 wide');
  // Bite: one tab set in another face must be caught by the same read of the fonts. Its chord names, Em and Am, are letters no other page's tab has.
  await b.E(`document.getElementById('lick-pent-em-roll').querySelector('pre.tab').style.fontFamily = 'serif'; true`);
  const swapped = await tabFonts();
  row(swapped.filter(oneFace).length === swapped.length - 1, 'bite: one tab set in a serif face is caught by the same read of the fonts', faces(swapped));
  row(await open(BASE, PENT, 1280, 800), 'and loaded again as it was');
  await b.E(PROBES);
  // The second note of each scale, 0.25 s in at 60 clicks a minute: A in the major five, B flat in the minor five.
  const second = (id, midi) => b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${id}'), 60).then(r => { const p = ${P}.pitchOf(r.data, r.rate, ${P}.freq(${midi}), r.t0 + 0.31, 0.08); return { off: ${P}.cents(p.hz, ${P}.freq(${midi})), match: p.match }; })`);
  r = await second('pent-five', 57);
  row(good(r), 'the second of the five notes sounds A', show(r));
  r = await second('pent-minor-five', 58);
  row(good(r), 'and the second of the minor five sounds B flat, a fret higher', show(r));
  r = await second('pent-minor-five', 57);
  row(!good(r), 'bite: measured against A, the minor five\'s second note is out', show(r));
  const five = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, 60).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
  row(five.length >= 20 && five.every(l => l.peak < 0.98 && l.db > -50), `all ${five.length} licks are audible and nowhere near clipping`, `peak ${Math.min(...five.map(l => l.peak)).toFixed(2)} to ${Math.max(...five.map(l => l.peak)).toFixed(2)}, ${Math.min(...five.map(l => l.db)).toFixed(1)} to ${Math.max(...five.map(l => l.db)).toFixed(1)} dB`);
  const FIVE = 'pent-five';
  await b.click(play(FIVE)); await wait(400);
  s = await look(FIVE);
  row(s.playing === FIVE && s.text === '■ Stop' && s.clock.state === 'running', 'pressing Play starts the sound and the button reads Stop', JSON.stringify(s));
  await b.click(play(FIVE)); await wait(200);
  s = await look(FIVE);
  row(s.playing === null && s.text === '▶ Play', 'and pressing it again stops it', JSON.stringify(s.playing));

  console.log(`--- ${BRK}: a tab that changes style, two tables, and the 5th string hooked at fret 7 ---`);
  row(await open(BASE, BRK, 320, 700), 'the page loaded and drew at 320 wide');
  tables = await facts();
  row(tables.length === 2 && tables[0].rows === 5 && tables[1].rows === 4 && tables.every(t => t.right <= t.room), 'both tables are whole and end inside their cards at 320 wide', tables.map(fit).join(', '));
  await inked('light');
  // The break in three styles carries a label for each stretch. They wrap, so on a phone they must still end inside the card.
  const labels = () => b.E(`(() => { const s = document.getElementById('lick-brk-whole'), card = s.closest('.card').getBoundingClientRect(); return [...s.querySelectorAll('.pill')].map(p => ({ text: p.textContent, left: Math.round(p.getBoundingClientRect().left - card.left), right: Math.round(card.right - p.getBoundingClientRect().right) })); })()`);
  const inCard = list => list.every(p => p.left >= 0 && p.right >= 0), where = list => list.map(p => `${p.text} ${p.left}/${p.right}`).join(', ');
  let pills = await labels();
  row(pills.map(p => p.text).join(' ') === 'Scruggs → Melodic → Single-string → Scruggs' && inCard(pills), 'the break in three styles names its four stretches in order, and the labels end inside the card at 320 wide', where(pills));
  // Bite: held on one line, the same labels must be caught running out of the card.
  await b.E(`(() => { const s = document.getElementById('lick-brk-whole'); s.querySelector('.marks').style.flexWrap = 'nowrap'; s.querySelectorAll('.pill').forEach(p => { p.style.flex = 'none'; p.style.whiteSpace = 'nowrap'; }); return true; })()`);
  pills = await labels();
  row(!inCard(pills), 'bite: kept on one line, the same labels are caught outside the card', where(pills));
  row(await open(BASE, BRK, 320, 700), 'and loaded again as it was');
  // Bite: a stretch named out of order must be caught by the same count of the labels.
  await b.E(`document.querySelectorAll('#lick-brk-whole .pill.style')[1].textContent = '→ Single-string'; true`);
  const reordered = (await measure()).style;
  row(reordered.wrong === 1, 'bite: the break with its second stretch named Single-string is caught', `${reordered.labels} labels, ${reordered.wrong} wrong`);
  // Bite: a measure name taken out must be caught by the same count of the names.
  await b.E(`(() => { const p = document.querySelector('#lick-brk-whole pre.tab'); p.textContent = p.textContent.replace('measure 9', '         '); return true; })()`);
  const unnamed = (await measure()).tabs.find(t => t.id === 'brk-whole');
  row(unnamed.named === unnamed.measures - 1, 'bite: the break with one measure left unnamed is caught', `${unnamed.named} of ${unnamed.measures}`);
  row(await open(BASE, BRK, 1280, 800), 'the page loaded and drew at 1280 wide');
  await b.E(PROBES);
  // One note of one of the page's own tabs, `from` seconds after the tab's first count, at 60 clicks a minute.
  const noteOf = (id, midi, from) => b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${id}'), 60).then(r => { const p = ${P}.pitchOf(r.data, r.rate, ${P}.freq(${midi}), r.t0 + ${from}, 0.08); return { off: ${P}.cents(p.hz, ${P}.freq(${midi})), match: p.match }; })`);
  r = await noteOf('brk-d-chords', 69, 0.56);
  row(good(r), 'in the chords of D the 5th string, written 7, sounds A', show(r));
  r = await noteOf('brk-d-chords', 67, 0.56);
  row(!good(r), 'bite: measured against G, the open 5th string, the same note is out', show(r));
  r = await noteOf('brk-c-chords', 67, 0.56);
  row(good(r), 'and in the chords of C it is left open and sounds G', show(r));
  const audible = async least => {
    const all = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, 60).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
    row(all.length >= least && all.every(l => l.peak < 0.98 && l.db > -50), `all ${all.length} tabs are audible and nowhere near clipping`, `peak ${Math.min(...all.map(l => l.peak)).toFixed(2)} to ${Math.max(...all.map(l => l.peak)).toFixed(2)}, ${Math.min(...all.map(l => l.db)).toFixed(1)} to ${Math.max(...all.map(l => l.db)).toFixed(1)} dB`);
  };
  await audible(FEWEST[BRK]);
  const WHOLE = 'brk-whole';
  await b.click(play(WHOLE)); await wait(400);
  s = await look(WHOLE);
  row(s.playing === WHOLE && s.text === '■ Stop' && s.clock.state === 'running', 'pressing Play on the break in three styles starts the sound and the button reads Stop', JSON.stringify(s));
  await b.click(play(WHOLE)); await wait(200);
  s = await look(WHOLE);
  row(s.playing === null && s.text === '▶ Play', 'and pressing it again stops it', JSON.stringify(s.playing));

  console.log(`--- ${SONGS}: eight tables, and one song with three beats to a measure ---`);
  row(await open(BASE, SONGS, 320, 700), 'the page loaded and drew at 320 wide');
  tables = await facts();
  // The first is the chords of the first song's break: a row for the pickup and one for each of the print's eight measures.
  // The second is the chords of the second: a row for the pickup, sixteen for the verse and eight for the chorus.
  // The third is the chords of the third: a row for the pickup, eight for the first eight measures and eight for the second eight.
  // The fourth is the chords of the fourth: a row for each measure the two tabs share and for each other measure of the second, repeats sharing one.
  // The fifth is the chords of the fifth: in each of its two tabs a row for the pickup and one for each of the hymn's eight measures.
  // The sixth is the chords of the first fiddle tune: a row for the pickups and eight for each of its two parts.
  // The seventh is the chords of the second, which has no pickup: eight rows for each of its two parts.
  // The eighth is the chords of the third: a row for the pickups and eight for each of its two parts.
  row(tables.map(t => t.rows).join() === '9,25,17,13,18,17,16,17' && tables.every(t => t.right <= t.room), 'all eight tables are whole and end inside their cards at 320 wide', tables.map(fit).join(', '));
  await inked('light', 8);
  row(await open(BASE, SONGS, 1280, 800), 'the page loaded and drew at 1280 wide');
  await b.E(PROBES);
  await audible(FEWEST[SONGS]);
  // “Will the Circle Be Unbroken” holds notes over its barlines, and each measure still takes two seconds at 60 clicks a minute. The
  // second high G of its chorus, the 1st string at fret 5, starts the thirteenth measure after the pickup: 26 seconds in.
  r = await noteOf('brk-circle-chorus', 67, 26.06);
  row(good(r), 'with notes held over the barlines, count 1 of the hymn’s thirteenth measure is 26 seconds in and sounds G', show(r));
  r = await noteOf('brk-circle-chorus', 65, 26.06);
  row(!good(r), 'bite: measured against F, the note before it, the same note is out', show(r));
  // The break on that chorus gets there on a slide from the F, and the thumb picks the open 5th string as it lands: two strings on one G.
  r = await noteOf('brk-circle-chorus-break', 67, 26.06);
  row(good(r), 'in the break on it, a slide and the open 5th string land there together, and what sounds is G', show(r));
  r = await noteOf('brk-circle-chorus-break', 65, 26.06);
  row(!good(r), 'bite: measured against F, where the slide starts, the same moment is out', show(r));
  // At 60 clicks a minute a count is a quarter of a second, so a measure of three beats is a second and a half. The first part of
  // “Wayfaring Stranger” ends on E, the 4th string at fret 2, on count 1 of its fifth measure: six seconds in. In measures of
  // four beats that note would come eight seconds in.
  const WAY = 'brk-wayfaring-a', FOUR = 'brk-red-river';
  r = await noteOf(WAY, 52, 6.06);
  row(good(r), 'in the tab with three beats to a measure, count 1 of the fifth measure is six seconds in and sounds E', show(r));
  r = await noteOf(WAY, 57, 6.06);
  row(!good(r), 'bite: measured against A, the same note is out', show(r));
  const lasts = await b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${WAY}'), 60).then(r => r.data.length / r.rate)`);
  row(Math.abs(lasts - 9.05) < 0.01, 'and one pass of it is rendered as five measures of a second and a half, with the ring-out', `${lasts.toFixed(2)} s`);
  // Every click is an oscillator, and nothing else in the sound is one. So a count-in can be counted: the time each click
  // was set for, and how high it is.
  await b.E(`(() => { window.__ticks = []; const start = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (at) { window.__ticks.push([at, this.frequency.value]); return start.call(this, at); }; return true; })()`);
  // They are set only a fifth of a second ahead, so the count-in is let run to its end: at 180 clicks a minute, to be done with it soon.
  const clicks = async id => { await b.E('window.__ticks.length = 0'); await b.click(play(id)); await wait(2200); const t = await b.E('window.__ticks.slice()'); await b.click(play(id)); await wait(200); return t; };
  const apart = (t, gap) => t.length > 1 && t.slice(1).every((x, i) => Math.abs(x[0] - t[i][0] - gap) < 0.001), high = t => t.map(x => (x[1] > 1500 ? 'high' : 'low')).join(' ');
  const counted = t => `${t.length} clicks, ${[...new Set(t.slice(1).map((x, i) => (x[0] - t[i][0]).toFixed(3)))].join(' and ')} s apart: ${high(t)}`;
  await tempo(180);
  let ticks = await clicks(WAY);
  row(ticks.length === 8 && apart(ticks, 1 / 6) && high(ticks) === 'high low low low low low high low', 'with three beats to a measure the count-in is six clicks, one on each beat, and two more lead to the pickup', counted(ticks));
  ticks = await clicks(FOUR);
  row(ticks.length === 6 && apart(ticks, 1 / 3) && high(ticks) === 'high low low low high low', 'and a tab with four still gets four clicks of two beats each, and two more to its pickup (the same count, so it can tell the two apart)', counted(ticks));
  // The same notes with the three beats taken away: the count-in must then be the one a measure of four gets, which the row above would refuse.
  await b.E('window.__ticks.length = 0');
  await b.E(`BanjoSound.play(Object.assign({}, BanjoLicks.find(l => l.id === '${WAY}'), { beats: undefined }), () => ({ tempo: 180, loop: false, countIn: true }))`);
  await wait(2200); ticks = await b.E('window.__ticks.slice()'); await b.E('BanjoSound.stop()'); await wait(200);
  row(ticks.length === 5 && apart(ticks, 1 / 3) && high(ticks) === 'high low low low high', 'bite: read as four beats to a measure, the same tab is counted in with four clicks, twice as far apart', counted(ticks));
  // At 160 a count is 0.094 s. Five measures of six counts are 2.8 s and the ring-out 1.5 s more: 4.4 s. Five measures of eight counts would make it 5.3 s.
  await tempo(160); await b.click('#count-in');
  await b.click(play(WAY)); const pressed = Date.now(); await wait(300);
  while ((await look(WAY)).playing && Date.now() - pressed < 9000) await wait(60);
  const took = (Date.now() - pressed) / 1000;
  row(took > 3.9 && took < 4.9, 'played in real time with no count-in, one pass of it ends after five measures of three beats', `${took.toFixed(2)} s`);

  console.log('--- dark scheme, 390 wide ---');
  await b.S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  for (const [path, name] of PAGES) {
    row(await open(BASE, path, 390, 844) && await b.E(`matchMedia('(prefers-color-scheme: dark)').matches`), `${path} loaded in the dark scheme`);
    await readable('dark');
    if ([PENT, BRK, SONGS, BLUES].includes(path)) await inked('dark', { [PENT]: 3, [BRK]: 2, [SONGS]: 8, [BLUES]: 1 }[path]);
    await b.screenshot(`${OUT}/${name}-390-dark-first-screen.png`);
    await shot(`${name}-390-dark`, 390, true);
  }
  await b.S('Emulation.setEmulatedMedia', { features: [] });

  console.log(`--- ${HUB}: one phrase in three styles, and the links into the other pages ---`);
  for (const [w, h] of [[320, 700], [1280, 800]]) {
    row(await open(BASE, HUB, w, h), `the page loaded and drew at ${w} wide`);
    const hub = await b.E(`Promise.all([...document.querySelectorAll('.hub a')].map(a => fetch(a.href).then(r => a.getAttribute('href') + ' ' + r.status))).then(links => ({ h1: document.querySelector('h1').textContent, inner: innerWidth, wide: document.documentElement.scrollWidth, links, small: [...document.querySelectorAll('.hub a, a.back-link')].filter(a => a.getBoundingClientRect().height < ${w < 600 ? 44 : 24}).map(a => a.textContent.trim().slice(0, 20) + ' ' + Math.round(a.getBoundingClientRect().height)), skip: Math.round(document.querySelector('.skip-link').getBoundingClientRect().height * 10) / 10 }))`);
    row(hub.h1 === 'Bluegrass Banjo' && hub.links.length === PAGES.length - 1 && hub.links.every(l => l.endsWith(' 200')) && hub.small.length === 0, 'each of the other seven pages is there behind its card, and every card is big enough to tap', hub.links.concat(hub.small).join(', ') + `, skip link ${hub.skip} px tall`);
  }
  // Every link into a section of another page: that page must answer, and hold something with that id.
  const lands = () => b.E(`Promise.all([...document.querySelectorAll('main a[href*="/#"]')].map(a => fetch(a.href).then(r => r.text().then(t => ({ href: a.getAttribute('href'), ok: r.status === 200 && t.includes(' id="' + a.hash.slice(1) + '"') })))))`);
  let landed = await lands();
  row(landed.length >= 25 && landed.every(l => l.ok), `all ${landed.length} links into the other pages' sections land on a section that is there`, landed.filter(l => !l.ok).map(l => l.href).join(', ') || [...new Set(landed.map(l => l.href.split('/')[0]))].join(', '));
  // Bite: one link sent to a section that is not there must be caught by the same look.
  await b.E(`document.querySelector('main a[href="melodic/#scale"]').setAttribute('href', 'melodic/#scales'); true`);
  landed = await lands();
  row(landed.filter(l => !l.ok).map(l => l.href).join() === 'melodic/#scales', 'bite: a link to a section that is not there is caught', landed.filter(l => !l.ok).map(l => l.href).join(', '));
  // Bite: with the phrase's four tabs set two to a row, none of them is on one row any more, and the same count must say so.
  await b.E(`document.querySelector('.licks.stack').style.gridTemplateColumns = '1fr 1fr'; dispatchEvent(new Event('resize')); true`);
  await wait(150);
  const split = (await measure()).tabs.filter(t => t.id.startsWith('hub-phrase'));
  row(split.length === 4 && split.every(t => t.systems > 1), 'bite: set two to a row, the four versions of the phrase are caught taking more than one row each', split.map(t => `${t.id}: ${t.systems} rows`).join(', '));
  row(await open(BASE, HUB, 1280, 800), 'and loaded again as it was');
  await b.E(PROBES);
  // The phrase's fifth note, E, starts measure 2: two seconds in at 60 clicks a minute. Each version plays it on its own string or with its own finger.
  const versions = ['hub-phrase', 'hub-phrase-scruggs', 'hub-phrase-single', 'hub-phrase-melodic'], heardE = [];
  for (const id of versions) heardE.push(await noteOf(id, 64, 2.06));
  row(heardE.every(good), 'all four versions of the phrase sound E on count 1 of measure 2', heardE.map(show).join(' · '));
  r = await noteOf('hub-phrase-melodic', 65, 2.06);
  row(!good(r), 'bite: measured against F, a fret higher, the same note is out', show(r));
  const fronts = await b.E(`Promise.all(BanjoLicks.map(l => BanjoSound.render(l, 60).then(r => __m.level(r.data, 0, Math.floor((r.t0 + BanjoTab.read(l).measures * BanjoTab.read(l).measure * r.six) * r.rate)))))`);
  row(fronts.length >= 11 && fronts.every(l => l.peak < 0.98 && l.db > -50), `all ${fronts.length} tabs are audible and nowhere near clipping`, `peak ${Math.min(...fronts.map(l => l.peak)).toFixed(2)} to ${Math.max(...fronts.map(l => l.peak)).toFixed(2)}, ${Math.min(...fronts.map(l => l.db)).toFixed(1)} to ${Math.max(...fronts.map(l => l.db)).toFixed(1)} dB`);
  await b.click(play(versions[0])); await wait(400);
  s = await look(versions[0]);
  row(s.playing === versions[0] && s.text === '■ Stop' && s.clock.state === 'running', 'pressing Play on the phrase starts the sound and the button reads Stop', JSON.stringify(s));
  await b.click(play(versions[0])); await wait(200);
  s = await look(versions[0]);
  row(s.playing === null && s.text === '▶ Play', 'and pressing it again stops it', JSON.stringify(s.playing));

  console.log('--- a turned phone ---');
  // Every tab is redrawn for a new width, so all that stands above the reader changes height. A reader has something near the top of the screen,
  // turns the phone, and looks for it again. A row of tab is known by the name of a measure in it, because a turn changes the rows.
  const LONG = ['lick-brk-red-river-break', 'measure 9'], LAST = 'lick-brk-hornpipe-b-melodic';
  const TURNED = [
    [SONGS, [LONG, [LAST, 'h3'], ['sources', 'li:nth-child(8)']]],
    [PAGE, [['lick-kick-to-g', 'pre'], ['d-to-g', 'h2'], ['sources', 'li:nth-child(5)']]],
    [HUB, [['practice', 'ol > li:nth-child(6)'], ['pages', 'a:nth-child(5) h2'], ['lick-hub-hand-melodic', 'h3']]],
    // An upright screen keeps this page's chart at its top, so what is read there starts under it: a menu, the tab's Play, the first of the notes after the tab.
    [BLUES, [['places', 'label:nth-child(3) select', 0.3], ['lick-blues-jam', '.btns .btn', 0.3], ['jam', 'ul li', 0.3]]],
  ];
  const spot = ([id, what]) => b.E(`(() => {
    const named = /^measure/.test('${what}'), e = document.getElementById('${id}').querySelector(named ? 'pre' : '${what}'), r = e.getBoundingClientRect(), lines = e.textContent.split('\\n');
    const line = named ? lines.findIndex(l => l.includes('${what}')) : 0, top = Math.round(r.top + line * r.height / lines.length) + 0;
    const chart = document.querySelector('.chart-box'), under = chart && getComputedStyle(chart).position === 'sticky' ? Math.max(0, chart.getBoundingClientRect().bottom) : 0;
    return { top, seen: line >= 0 && top > under - 5 && top < document.querySelector('.transport').getBoundingClientRect().top, y: Math.round(scrollY) + 0, wide: innerWidth, high: innerHeight };
  })()`);
  // A scroll and a change of size are each told to the page with the next frame it draws.
  const drawn = () => b.E('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
  const turn = async (w, h) => { await b.size(w, h, true); await drawn(); };
  // Near the top is a twenty-fifth of the way down, if the place does not say how far.
  const put = async place => { const s = await spot(place); await b.E(`scrollTo(0, ${s.y + s.top - Math.round((place[2] || 0.04) * s.high)})`); await drawn(); return spot(place); };
  const turned = async (w, h, places) => {
    const out = [];
    for (const place of places) {
      const was = await put(place); await turn(h, w); const now = await spot(place); await turn(w, h); const back = await spot(place);
      out.push({ ok: was.seen && now.wide === h && now.seen && Math.abs(back.top - was.top) <= 2, say: `${place[0]} ${place[1]}: ${was.top}, turned ${now.top}, back ${back.top}` });
    }
    return out;
  };
  for (const [path, places] of TURNED) for (const [w, h] of [[390, 844], [844, 390]]) {
    await open(BASE, path, 390, 844);
    await turn(w, h);
    // WebKit, which Safari runs on, has no scroll anchoring (seen in WebKitGTK 2.52), so every turn is made with this browser's and again without it.
    for (const own of ['auto', 'none']) {
      await b.E(`document.documentElement.style.overflowAnchor = '${own}'; true`);
      const all = await turned(w, h, places);
      row(all.every(p => p.ok), `${path} turned from ${w}x${h}, ${own === 'auto' ? 'with' : 'without'} the browser's own anchoring: each thing looked for is still on the screen, and back in place when turned back`, all.map(p => p.say).join(' · '));
    }
  }
  // An upright phone keeps this page's chart at the top of the screen, and one held sideways lets it scroll away. Where the chart belongs, and a
  // little past that, it is the chart that is watched, so all twelve boxes have to be on the screen after a turn.
  const watched = async (...pasts) => {
    const out = [], look = () => b.E(`(() => { const low = document.querySelector('.transport').getBoundingClientRect().top, z = [...document.querySelectorAll('#chart li')].map(e => e.getBoundingClientRect()); return { seen: z.filter(r => r.top > -2 && r.bottom < low).length, y: Math.round(scrollY) }; })()`);
    for (const past of pasts) {
      await b.E(`scrollTo(0, document.querySelector('.round').getBoundingClientRect().top + scrollY + ${past})`); await drawn();
      const was = await look(); await turn(844, 390); const now = await look(); await turn(390, 844); const back = await look();
      out.push({ ok: was.seen === 12 && now.seen === 12 && Math.abs(back.y - was.y) <= 2, say: `${past} px past: ${was.seen} boxes, turned ${now.seen}, back ${back.y - was.y} px off` });
    }
    return out;
  };
  // What is read at the top of a phone held sideways has no chart over it, and must not come out behind the chart.
  const beneath = async () => { await turn(844, 390); const all = await turned(844, 390, ['h3', 'measure 5', 'measure 9', '.outside'].map(what => ['lick-blues-jam', what])); await turn(390, 844); return all; };
  const says = all => all.map(p => p.say).join(' · ');
  await open(BASE, BLUES, 390, 844);
  for (const own of ['auto', 'none']) {
    await b.E(`document.documentElement.style.overflowAnchor = '${own}'; true`);
    const how = `${own === 'auto' ? 'with' : 'without'} the browser's own anchoring`, chart = await watched(-15, 0, 30, 60), lines = await beneath();
    row(chart.every(p => p.ok), `${BLUES} turned from 390x844 with the chart at the top, ${how}: all twelve boxes are still on the screen, and the page is back in place when turned back`, says(chart));
    row(lines.every(p => p.ok), `${BLUES} turned from 844x390 with a line of the jam at the top, ${how}: it comes out under the chart and not behind it, and is back in place when turned back`, says(lines));
  }
  // The page knows the chart by its height. Right where the chart belongs it needs no height to keep it.
  await b.E(`Object.defineProperty(document.querySelector('.chart-box'), 'offsetHeight', { value: 0 }); true`);
  const blind = [...await watched(30, 60), ...await beneath()];
  row(blind.every(p => !p.ok), 'bite: with the chart taken to have no height, a turn a little past it loses the chart, and every one of those lines comes out behind it', says(blind));
  // A title half-way down an upright screen, under plain text put there for this row, which keeps its height when the phone is turned.
  // Keeping that text in the title's stead would lose the title.
  await open(BASE, PAGE, 390, 844);
  await b.E(`(() => { const p = document.createElement('p'); p.style.height = '340px'; document.querySelector('#d-to-g h2').before(p); return true; })()`);
  const [title] = await turned(390, 844, [['d-to-g', 'h2', 0.47]]);
  row(title.ok, 'the first title in the upper half of the screen is kept, not the plain text above it', title.say);
  // The browser jumps to a link's target before the tab font is in, and the tabs are drawn again after that.
  await open(BASE, SONGS + '#' + LAST, 390, 844);
  await drawn();
  const jumped = await spot([LAST, 'h3']);
  await turn(844, 390);
  const after = await spot([LAST, 'h3']);
  row(jumped.seen && jumped.top < 60 && after.seen, 'a link to the last tab on the longest page lands on it, and a turn keeps it on the screen', `${jumped.top}, turned ${after.top}`);
  // Bite: with nothing to put the page back, the same turns must lose all three places.
  await open(BASE, SONGS, 390, 844);
  await b.E(`document.documentElement.style.overflowAnchor = 'none'; window.scrollBy = () => {}; true`);
  const lost = await turned(390, 844, TURNED[0][1]);
  row(lost.every(p => !p.ok), 'bite: with nothing to put the page back, the same turns lose every place', lost.map(p => p.say).join(' · '));
  await open(BASE, SONGS, 390, 844);
  await put(LONG);
  await b.E('scrollTo(0, 0)'); await drawn();
  const tops = [];
  for (const [w, h] of [[844, 390], [390, 844]]) { await turn(w, h); tops.push(await b.E('Math.round(scrollY) + 0')); }
  row(tops.every(y => y === 0), 'back at the top of the page, a turn stays at the top', tops.join(', '));
  // An address bar that slides away while the reader scrolls changes only the height.
  const was = await put(LONG);
  await b.E(`document.querySelector('#${LONG[0]} pre').firstChild.same = true`);
  await turn(390, 760);
  const slid = await spot(LONG), same = await b.E(`document.querySelector('#${LONG[0]} pre').firstChild.same === true`);
  row(same && slid.y === was.y && slid.top === was.top, 'a change of height alone redraws no tab and moves nothing', `redrawn: ${!same}, ${was.top} then ${slid.top}`);

  console.log('--- the light that goes with the music ---');
  const RIVER = 'brk-red-river-break', EIGHT = 'brk-susanna-chorus-break', TWO_DIGIT = 'brk-arkansas-b-break', PICKUP = 'brk-hornpipe-a-break';
  // After a click sent by a script this browser sometimes draws one frame a second, until the mouse next moves.
  const lively = async () => {
    for (let i = 0; i < 20; i++) {
      if (await b.E(`new Promise(r => { let n = 0, on = true; const f = () => { n++; if (on) requestAnimationFrame(f); }; f(); setTimeout(() => { on = false; r(n > 5); }, 120); })`)) return;
      await b.S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4 + i, y: 4 });
    }
  };
  const press = async id => { await b.E('__lit.starts.length = 0'); await b.click(play(id)); await lively(); };
  const tick = (id, on) => b.E(`(() => { const e = document.getElementById('${id}'); if (e.checked !== ${on}) e.click(); return e.checked; })()`);
  // The songs page, ready to play a tab over and over.
  const songs = async (w, h, at = 180) => { const ok = await open(BASE, SONGS, w, h); await b.E(LIGHT); await tempo(at); await tick('loop', true); return ok; };
  const record = (id, ms) => b.E(`__lit.record('${id}', ${ms})`);
  const span = f => (f[f.length - 1].ms - f[0].ms) / 1000, paced = f => f.length / span(f) > 45, rate = f => `${f.length} frames in ${span(f).toFixed(1)} s`;
  // How late each note found the light on its count, in thousandths of a second, and whether the light took the counts in turn.
  const kept = ({ frames, starts, counts, total }) => {
    const lit = frames.filter(f => f.count.length === 1 && !f.wait), turn = lit.map(f => f.count[0]).filter((n, i, all) => n !== all[i - 1]), late = [];
    let from = 0;
    starts.forEach((due, k) => {
      if (due < frames[0].x || due > frames[frames.length - 1].x - 0.1) return;
      const i = lit.findIndex((f, j) => j >= from && f.x > due - 0.2 && f.count[0] === counts[k % counts.length]);
      if (i >= 0) from = i;
      late.push(i < 0 ? 9999 : Math.round(1000 * (lit[i].x - due)));
    });
    return { late, turn, inTurn: turn.every((n, i) => !i || n === (turn[i - 1] + 1) % total) };
  };
  let run, time;
  const inTime = late => late.length > 5 && Math.min(...late) >= -5 && Math.max(...late) <= 45, ms = late => `${Math.min(...late)} to ${Math.max(...late)} ms`;

  for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    row(await songs(w, h), `the songs page loaded and drew at ${w} wide`);
    const walked = [];
    for (const id of [RIVER, TWO_DIGIT, PICKUP, WAY]) { await press(id); walked.push(await b.E(`__lit.walk('${id}')`)); await b.E('BanjoSound.stop()'); }
    row(walked.every(x => x.counts >= 30 && !x.wrong), `at ${w} wide the light is on every count in turn, from its number down to the letters, with its measure tinted, and the tab gets no scroll bar`, walked.map(x => `${x.id}: ${x.counts} counts in ${x.rows} rows` + x.bad.map(y => ', ' + y).join('')).join(' · '));
  }
  // Bite: a light moved over by one character must be caught by the same look.
  await b.E(`(() => { const s = document.createElement('style'); s.id = 'askew'; s.textContent = '.lit { margin-left: 9px; }'; document.head.append(s); return true; })()`);
  await press(WAY);
  const askew = await b.E(`__lit.walk('${WAY}')`);
  await b.E(`document.getElementById('askew').remove(); BanjoSound.stop(); true`);
  row(askew.wrong === askew.counts, 'bite: moved over by one character, it is caught on every count', `${askew.wrong} of ${askew.counts}: ${askew.bad[0]}`);

  // The count-in and the first counts at 180 clicks a minute, then the rest and the start of the next time round at 140.
  await press(TWO_DIGIT);
  const slower = wait(3000).then(() => tempo(140));
  run = await record(TWO_DIGIT, 9500); time = kept(run);
  await slower;
  row(paced(run.frames) && time.turn.length > 70 && time.inTurn, 'in real time the light takes every count in turn, and starts again when the tab does', `${time.turn.length} counts, ${rate(run.frames)}`);
  row(inTime(time.late) && time.late.length > 50, 'and it is on each note’s count as the note sounds, also when the speed changes under it', `${time.late.length} notes, the light ${ms(time.late)} after them`);
  const early = run.frames.filter(f => f.x < run.starts[0]), sounding = run.frames.filter(f => f.x > run.starts[0] + 0.05);
  row(early.length > 30 && early.every(f => f.wait && f.count.join() === '0' && !f.measure.length) && sounding.length > 400 && sounding.every(f => !f.wait && f.measure.length === 8), 'through the count-in there is only an outline, on the first count, and with the first note the light comes on', `${early.length} frames before it, ${sounding.length} after`);
  // Bite: a light held back by 60 ms must be caught by the same clock.
  await b.E(`(() => { const heard = BanjoSound.at; BanjoSound.at = () => { const at = heard(); return at === null ? at : at - 0.06 / BanjoTab.sixteenth(140); }; return true; })()`);
  run = await record(TWO_DIGIT, 3000); time = kept(run);
  row(paced(run.frames) && Math.min(...time.late) > 45 && Math.max(...time.late) < 200, 'bite: held back by 60 ms, it is caught coming late', ms(time.late));

  // A tab played once: the light goes out with the last count, while the last note still rings, and leaves nothing behind.
  await songs(1280, 800); await tick('loop', false); await tick('count-in', false);
  await press(WAY);
  run = await record(WAY, 4200);
  const ringing = run.frames.filter(f => f.x > run.starts[0] + 30 * 2 * 60 / 180 / 8 + 0.05);
  const gone = await b.E(`({ playing: BanjoSound.playing(), left: document.querySelectorAll('.lit').length })`);
  row(kept(run).turn.pop() === 29 && ringing.length > 20 && ringing.every(f => !f.count.length && !f.measure.length) && gone.playing === null && gone.left === 0, 'played once, the light goes out after the last count, while the last note rings, and nothing of it is left when the sound stops', `${ringing.length} frames of ringing, ${gone.left} left`);
  await b.E(`window.__asked = 0; (() => { const heard = BanjoSound.at; BanjoSound.at = () => { window.__asked++; return heard(); }; return true; })()`);
  await tick('loop', true);
  for (const id of [WAY, EIGHT, TWO_DIGIT, PICKUP, RIVER]) await press(id);
  await b.E('window.__asked = 0');
  run = await record(RIVER, 600);
  const asked = await b.E('window.__asked');
  row(run.frames.every(f => f.count.length === 1) && asked <= run.frames.length + 2, 'after five tabs in a row there is one light, in the last of them, and the page looks once a frame', `asked ${asked} times in ${run.frames.length} frames`);

  // Following. A row is read to its end before the page moves, so the light never leaves the screen: not even as the loop goes back to the top.
  const follows = async (id, w, h, length, features) => {
    await b.S('Emulation.setEmulatedMedia', { features: features || [] });
    await songs(w, h); await press(id);
    const r = await record(id, length), on = r.frames.filter(f => !f.wait), ys = on.map(f => f.y);
    const [room, tall] = await b.E(`[document.querySelector('.transport').getBoundingClientRect().top, document.querySelector('#lick-${id} pre span').getBoundingClientRect().height].map(Math.round)`);
    return { room, tall, all: r.frames, on: on.length, seen: on.filter(f => f.seen).length, ahead: on.filter(f => f.ahead).length, round: on.some((f, i) => i && f.count[0] === 0 && on[i - 1].count[0] > 8), moved: Math.max(...ys) - Math.min(...ys), ys };
  };
  const say = f => `${f.seen} of ${f.on} frames with it in view, ${f.ahead} with the next row too, the page moved over ${f.moved} px, ${rate(f.all)}`;
  for (const [id, w, h, length] of [[EIGHT, 390, 844, 8200], [TWO_DIGIT, 320, 700, 8200], [RIVER, 1280, 800, 14000]]) {
    const f = await follows(id, w, h, length);
    // The next row is there to read ahead in, once the page has glided to it.
    row(paced(f.all) && f.on > 200 && f.seen === f.on && f.ahead > 0.85 * f.on && f.moved > 100 && f.round, `at ${w} x ${h} and 180 clicks a minute the page keeps the light in view, with the row after it, down the tab and back to its start`, say(f));
  }
  // The room above the bar is less than a row here. The strings and the letters are what must be seen, so the row's name goes off the top.
  let f = await follows(EIGHT, 568, 270, 3500);
  row(paced(f.all) && f.room < f.tall && f.on > 60 && f.seen > 0.85 * f.on && f.moved > 100, 'on a screen too low for a whole row the light still stands clear of the bar', `a row of ${f.tall} px in ${f.room}: ${say(f)}`);
  f = await follows(EIGHT, 390, 844, 4000);
  const steps = ys => { const d = ys.map((y, i) => (i ? Math.abs(y - ys[i - 1]) : 0)).filter(Boolean); return { times: d.length, most: Math.max(0, ...d) }; };
  const glide = steps(f.ys);
  f = await follows(EIGHT, 390, 844, 4000, [{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const jump = steps(f.ys);
  row(f.seen === f.on && jump.times > 0 && jump.times < 5 && jump.most > 100 && glide.times > 4 * jump.times, 'for a reader who asked for less motion the page moves in single steps, where otherwise it glides', `${jump.times} steps of at most ${jump.most} px, against ${glide.times}`);
  await b.S('Emulation.setEmulatedMedia', { features: [] });
  // Bite: a page that cannot be moved loses the light.
  await songs(390, 844); await b.E('window.scrollBy = () => {}; true'); await press(EIGHT);
  f = (await record(EIGHT, 5000)).frames.filter(x => !x.wait);
  row(f.length > 100 && f.filter(x => x.seen).length < f.length * 0.7, 'bite: on a page that cannot be moved, the light is caught leaving the screen', `${f.filter(x => x.seen).length} of ${f.length} frames with it in view`);

  // A reader who has gone to look at another place is left there, even when the light comes through it, until they go back to the light.
  await songs(390, 844); await press(EIGHT);
  const eight = `__lit.labels('${EIGHT}')`, rowTop = r => b.E(`(() => { const z = document.querySelector('#lick-${EIGHT} pre').getBoundingClientRect().top; return Math.round(scrollY + z + ${eight}.find(l => l.r === ${r}).top); })()`);
  const until = async r => { for (let i = 0; i < 200; i++) { const now = await b.E(`(() => { const L = ${eight}, l = __lit.look('${EIGHT}', L); return l.count.length && !l.wait ? L[l.count[0]].r : -1; })()`); if (now === r) return true; await wait(30); } return false; };
  await until(6);
  await b.E(`scrollTo(0, ${await rowTop(0)} - 60)`);
  run = await record(EIGHT, 6500);
  const came = run.frames.filter(x => x.seen).length, still = new Set(run.frames.slice(5).map(x => x.y)).size;
  row(paced(run.frames) && came > 60 && came < run.frames.length - 60 && still === 1, 'a reader who goes back to the first rows while the light is further down is left there, as it comes through and goes on', `the light in view in ${came} of ${run.frames.length} frames, the page at ${still} place`);
  await until(3); await b.E(`scrollTo(0, ${await rowTop(3)} - 60)`);
  run = await record(EIGHT, 2500);
  row(run.frames.slice(3).every(x => x.seen) && new Set(run.frames.map(x => x.y)).size > 1, 'and once they scroll to the light, the page goes with it again', `${run.frames.filter(x => x.seen).length} of ${run.frames.length} frames with it in view`);

  // Stop, in the tempo bar: Play is under its tab, and scrolls away with it. The slider must not change under a finger as Stop comes and goes.
  const bars = () => b.E(`(() => {
    const t = document.querySelector('.transport'), z = t.getBoundingClientRect(), r = e => { const x = e.getBoundingClientRect(); return { left: x.left, right: x.right, top: x.top, bottom: x.bottom, w: Math.round(x.width), h: Math.round(x.height), shown: e.checkVisibility({ visibilityProperty: true }) }; };
    const halt = { ...r(t.querySelector('.halt')), name: t.querySelector('.halt').getAttribute('aria-label') }, range = r(document.getElementById('tempo')), follow = r(document.getElementById('follow').closest('label'));
    const parts = [...t.querySelectorAll('p, button, label, input[type=range]')].filter(e => e.checkVisibility({ visibilityProperty: true })).map(r), apart = parts.every((a, i) => parts.every((c, j) => j <= i || a.right <= c.left + 1 || c.right <= a.left + 1 || a.bottom <= c.top + 1 || c.bottom <= a.top + 1));
    return { h: Math.round(z.height), tall: innerHeight, halt, range, follow, apart, inside: parts.every(p => p.left >= 0 && p.right <= innerWidth && p.top >= z.top && p.bottom <= z.bottom + 1), wide: document.documentElement.scrollWidth <= innerWidth };
  })()`);
  for (const [w, h] of [[320, 700], [390, 844], [844, 390], [1280, 800]]) {
    await songs(w, h); await b.S('Emulation.setTouchEmulationEnabled', { enabled: w < 1000 });
    const idle = await bars(); await press(RIVER); const on = await bars(), floor = w < 1000 ? 44 : 24;
    row(!idle.halt.shown && on.halt.shown && on.halt.name === await b.E(`'Stop ' + BanjoLicks.find(l => l.id === '${RIVER}').title`) && on.halt.w >= floor && on.halt.h >= floor && on.apart && on.inside && idle.apart && idle.inside && on.wide && on.h <= idle.h, `at ${w} x ${h} Stop is in the tempo bar while a tab plays, and only then, big enough to tap, over nothing else and with no more of the page covered`, `${on.halt.w} x ${on.halt.h}, the bar ${idle.h} px tall and then ${on.h}`);
    row(Math.abs(idle.range.left - on.range.left) < 0.5 && idle.range.w === on.range.w && on.range.w >= 100, 'and the slider keeps its place and its length', `${idle.range.w} px, then ${on.range.w}`);
    row(on.follow.shown === (w >= 1000), w >= 1000 ? 'and there is a box to switch the following off' : 'and the box for the following, which has no room here, is not shown', String(on.follow.shown));
  }
  const y = await b.E('Math.round(scrollY)');
  await b.click('.transport .halt'); await wait(100);
  let left = await b.E(`({ playing: BanjoSound.playing(), left: document.querySelectorAll('.lit').length, on: document.activeElement === document.querySelector('${play(RIVER)}'), y: Math.round(scrollY) })`);
  row(left.playing === null && left.left === 0 && left.on && Math.abs(left.y - y) < 2, 'pressing it stops the sound and takes the light away, and the keyboard goes back to that tab’s Play button without moving the page', JSON.stringify(left));
  await tick('follow', false); await press(RIVER); run = await record(RIVER, 800);
  const held = await b.E(`(async () => { const L = __lit.labels('${RIVER}'), ys = []; for (const n of [0, 40, 80, 120]) { await __lit.at('${RIVER}', n, L); ys.push(Math.round(scrollY)); } __lit.live(); return ys; })()`);
  await tick('follow', true);
  const freed = await b.E(`(async () => { const L = __lit.labels('${RIVER}'), ys = []; for (const n of [0, 40, 80, 120]) { await __lit.at('${RIVER}', n, L); await new Promise(r => setTimeout(r, 700)); ys.push(Math.round(scrollY)); } __lit.live(); BanjoSound.stop(); return ys; })()`);
  row(new Set(held).size === 1 && new Set(freed).size > 1, 'with Follow off the page stays where it is, and with it on the same counts move it', `${held.join(', ')} against ${freed.join(', ')}`);

  // A phone turned while a tab plays: the tab is drawn again in other rows, and the light is in it, on the count that is heard.
  await songs(390, 844); await press(RIVER);
  // The clock is held here, so that only the drawing can bring the light back.
  await b.E(`__lit.at('${RIVER}', 20, __lit.labels('${RIVER}')).then(() => true)`);
  await turn(844, 390); await lively();
  const redrawn = await b.E(`__lit.look('${RIVER}', __lit.labels('${RIVER}')).count.join()`);
  row(redrawn === '20', 'a tab drawn again in the middle of a count has the light on that count at once', redrawn ? `count ${+redrawn + 1}` : 'no light');
  await turn(390, 844);
  // A reader in the tab that plays, some rows above the light: their row is found by its place among the tab's rows, and the light must not be counted.
  await b.E(`__lit.at('${RIVER}', 130, __lit.labels('${RIVER}')).then(() => true)`);
  const [above] = await turned(390, 844, [LONG]);
  row(above.ok, 'someone who reads another row of the tab that plays keeps their place through a turn', above.say);
  await b.E('__lit.live(); BanjoSound.stop(); true'); await press(RIVER);
  await wait(3000);
  // The light is between the note that sounds and the next one. It is a frame behind the clock when a note has only just begun. The clock can
  // read the very time a note begins, so a millionth of a second is left for rounding.
  const isHeard = ({ starts, counts, total }, f) => [f.x, f.x - 0.02].some(x => { const k = starts.filter(s => s <= x + 1e-6).length - 1, on = n => (n - counts[k % counts.length] + total) % total; return on(f.count[0]) < on(counts[(k + 1) % counts.length]); });
  const turns = [];
  for (const [w, h] of [[844, 390], [390, 844]]) {
    await turn(w, h); await lively();
    const r = await record(RIVER, 2600), off = r.frames.filter(x => x.count.length !== 1 || !isHeard(r, x));
    const near = off.length && r.starts.reduce((a, s) => (Math.abs(s - off[0].x) < Math.abs(a - off[0].x) ? s : a));
    // A phone held sideways has room for a row and a half, so a new row comes up from under the bar: for a few frames its foot is not in view.
    turns.push({ ok: paced(r.frames) && new Set(r.frames.map(x => x.y)).size > 1 && !off.length && r.frames.filter(x => x.seen).length >= 0.85 * r.frames.length, say: `${w} x ${h}: ${r.frames.filter(x => x.seen).length} of ${r.frames.length} frames with it in view, ${r.frames.length - off.length} on the count heard, from count ${r.frames[0].count[0] + 1} to ${r.frames[r.frames.length - 1].count[0] + 1}${off.length ? `, the first of the others with the light on ${off[0].count.map(n => n + 1).join(' and ') || 'nothing'}, ${(1000 * (off[0].x - near)).toFixed(3)} ms from the note on ${r.counts[r.starts.indexOf(near) % r.counts.length] + 1}` : ''}` });
  }
  row(turns.every(t => t.ok), 'a phone turned while a tab plays has the light on the count that is heard, and the page goes on following it', turns.map(t => t.say).join(' · '));
  // Someone reading something else as it plays keeps their place, as they do when nothing plays.
  const elsewhere = await turned(390, 844, [['sources', 'li:nth-child(8)']]);
  row(elsewhere.every(p => p.ok) && await b.E('BanjoSound.playing()') === RIVER, 'and someone who reads something else meanwhile keeps their place through a turn', elsewhere.map(p => p.say).join(' · '));

  // The grounds, the edge and the outline are read off the screen: a light that slipped behind the card would have the right styles and not be seen.
  const screen = async () => {
    const { data } = await b.S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    return b.E(`(async () => {
      const i = new Image(); i.src = 'data:image/png;base64,${data}'; await i.decode();
      const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
      const pre = document.querySelector('#lick-${EIGHT} pre'), light = document.querySelector('.lit.count').getBoundingClientRect(), tint = document.querySelector('.lit:not(.count)').getBoundingClientRect();
      const at = (x, y) => 'rgb(' + [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(', ') + ')', middle = (light.left + light.right) / 2;
      // The ground is the commonest colour between the letters.
      const ground = r => { const n = {}; for (let x = r.left + 3; x < r.right - 3; x++) for (let y = r.top + 4; y < r.bottom - 6; y += 3) { const c = at(x, y); n[c] = (n[c] || 0) + 1; } return Object.keys(n).sort((a, z) => n[z] - n[a])[0]; };
      // How much of the light's left side is drawn as an outline, from top to foot.
      const rim = getComputedStyle(document.querySelector('.lit.count')).outlineColor, side = []; for (let y = light.top + 6; y < light.bottom - 6; y++) side.push(at(Math.round(light.left) + 1, y) === rim);
      // A box is drawn on whole pixels, so its last row is the one above its rounded foot. Read from the foot itself, a two-pixel line is missed at some places on the page.
      return { side: side.filter(Boolean).length / side.length, text: getComputedStyle(pre).color, card: at(pre.getBoundingClientRect().left + 2, light.top + 6), light: ground(light), tint: tint.width ? ground(tint) : '', head: at(middle, light.top + 1), foot: at(middle, Math.round(light.bottom) - 1) };
    })()`);
  };
  for (const scheme of ['light', 'dark']) {
    await b.S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    await songs(390, 844); await press(EIGHT);
    const w = await screen();
    await b.E(`__lit.at('${EIGHT}', 4, __lit.labels('${EIGHT}')).then(() => true)`);
    const c = await screen(), by = (x, y) => contrast(x, y).toFixed(1);
    row(contrast(c.text, c.light) >= 4.5 && contrast(c.text, c.tint) >= 4.5 && new Set([c.card, c.tint, c.light]).size === 3, `on the screen the light and the measure’s tint each have a ground of their own, and the text on them is at least 4.5:1 (${scheme})`, `${by(c.text, c.light)} in the light, ${by(c.text, c.tint)} on the tint; card ${c.card}, tint ${c.tint}, light ${c.light}`);
    row(contrast(c.foot, c.card) >= 3 && contrast(w.head, w.card) >= 3 && contrast(w.foot, w.card) >= 3 && w.light === w.card && !w.tint, `and the light’s foot, and the outline that waits through the count-in, are at least 3:1 against the card (${scheme})`, `${by(c.foot, c.card)}, ${by(w.head, w.card)} and ${by(w.foot, w.card)}`);
  }
  // Colours a reader has forced on every page take away the light's ground, and an outline is what is left of it. That may lie over
  // the text, as the text there has a plate of its own behind it, but only with no ground: any ground over the text would dim it.
  const outlined = [], dimmed = [], drawnOn = [];
  for (const [name, value] of [['forced-colors', 'active'], ['prefers-contrast', 'more'], ['prefers-contrast', 'no-preference']]) {
    await b.S('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    await songs(1280, 800); await press(EIGHT);
    outlined.push(await b.E(`(() => { const s = getComputedStyle(document.querySelector('.lit.count')); return s.outlineStyle === 'none' ? 'none' : s.outlineStyle + ' ' + s.outlineWidth; })()`));
    dimmed.push(await b.E(`(async () => { const L = __lit.labels('${EIGHT}'), z = document.querySelector('#lick-${EIGHT} pre').getBoundingClientRect(); await __lit.at('${EIGHT}', 2, L); await new Promise(r => setTimeout(r, 600));
      // All that lies over the letters there: the light, and the button that is over each measure while Loop is on.
      const all = document.elementsFromPoint(z.left + L[2].x, document.querySelector('#lick-${EIGHT} pre').getBoundingClientRect().top + L[2].top + 8), over = all.slice(0, all.findIndex(e => e.matches('.tab, .tab span')));
      return over.some(e => e.matches('.pad')) ? over.map(e => getComputedStyle(e).backgroundColor).find(c => !/[,/] 0\\)$/.test(c)) || 'clear' : 'no button there'; })()`));
    drawnOn.push((await screen()).side);
  }
  row(outlined.join() === 'solid 2px,solid 2px,none' && drawnOn[0] === 1 && drawnOn[1] === 1 && drawnOn[2] === 0, 'with forced colours, or more contrast asked for, the count in play has an outline, unbroken on the screen', outlined.map((o, i) => `${o} on ${Math.round(100 * drawnOn[i])}% of its side`).join(', '));
  row(dimmed.join() === 'clear,clear,clear', 'and in none of them does the light, or the button over the measure, lie over the text and dim it', dimmed.join(', '));
  await b.S('Emulation.setEmulatedMedia', { features: [] });

  console.log('--- the speed, changed while a tab plays ---');
  // The recorder below is a script of this check's own, and the site's content policy refuses it. So the policy is put aside for the
  // pages it is used on, and the whole check can be run on the live site.
  const guarded = on => b.S('Page.setBypassCSP', { enabled: !on });
  await guarded(false);
  // The sound as the page sends it to the speaker, in pieces of 128 samples, each with its place on the audio clock. The places are counted
  // here: the browser's own count now and then stands still for one piece and then jumps two, which leaves a hole in the sound.
  const TAPE = `(() => {
    const W = window.__tape = { pieces: [] }, connect = AudioNode.prototype.connect;
    const code = "registerProcessor('tape', class extends AudioWorkletProcessor { process([[x]]) { this.at = this.at + 128 || currentFrame; if (x) this.port.postMessage([this.at, x.slice()]); return true; } });";
    let made = null;
    AudioNode.prototype.connect = function (to, ...rest) {
      const c = this.context;
      if (to === c.destination && c instanceof AudioContext) {
        made = made || c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => { const n = new AudioWorkletNode(c, 'tape'); n.port.onmessage = e => W.pieces.push(e.data); connect.call(n, c.destination); return n; });
        made.then(n => connect.call(this, n));
        W.rate = c.sampleRate;
      }
      return connect.call(this, to, ...rest);
    };
    // Each note of a tab in it, played from the start: when it was due, how far off its own pitch it sounds, and how far off if the tape were run faster.
    W.notes = (id, upTo, fast, up = 0) => {
      const from = W.pieces[0][0], data = new Float32Array(W.pieces[W.pieces.length - 1][0] + 128 - from), all = BanjoTab.voices(BanjoLicks.find(l => l.id === id));
      W.pieces.forEach(([frame, x]) => data.set(x, frame - from));
      // The meter looks 30 ms further than it is told to, and must not look into the next note.
      const pitch = (n, by) => { const hz = BanjoPluck.freq(n.midi), p = BanjoPluck.pitchOf(data, W.rate * by, hz, (n.at + 0.03 - from / W.rate) / by, Math.min(0.05, n.gap - 0.065) / by); return { off: BanjoPluck.cents(p.hz, hz), match: p.match }; };
      // Alone: on the string of the note before, which it ends, so that nothing loud rings over it.
      return __lit.starts.map((at, k) => ({ at, gap: __lit.starts[k + 1] - at, midi: all[k].midi + up, alone: !k || all[k - 1].s === all[k].s })).filter(n => n.at + n.gap < upTo).map(n => ({ ...n, own: pitch(n, 1), fast: pitch(n, fast) }));
    };
    return true;
  })()`;
  // A quick tune with nearly every note on the string of the one before.
  const QUICK = 'brk-devils-dream-a-single', beside = `#lick-${QUICK} .btns`;
  const dial = () => b.E(`(() => { const all = [...document.querySelectorAll('.speed b')].map(e => e.textContent), t = document.getElementById('tempo'); return { places: all.length, all: [...new Set([...all, t.value, t.getAttribute('aria-valuetext').replace(' clicks a minute', '')])].join(' and '), spent: [...new Set([...document.querySelectorAll('.speed')].map(e => [...e.querySelectorAll('[aria-disabled="true"]')].map(x => x.textContent).join('')))].join(' and ') }; })()`);
  row(await open(BASE, SONGS, 1280, 800), 'the songs page loaded and drew at 1280 wide');
  await b.E(LIGHT); await b.E(TAPE); await tick('count-in', false);
  await b.click(`${beside} .speed button:last-child`);
  let shows = await dial();
  const more = shows.all, places = await b.E('document.querySelectorAll("pre.tab").length + 1');
  await b.click(`${beside} .speed button:first-child`);
  shows = await dial();
  row(more === '64' && shows.all === '60' && shows.places === places, '+ beside a tab is four clicks more, − four fewer, and every tab, the bar and the slider show it', `${more}, then ${shows.all}, in ${shows.places} places`);
  // From 60 up to 120, down to 40 and up to 180, all with the tab's own two buttons, while it plays once.
  const SPEEDS = [[60, 0, 9], [120, 15, 17], [40, -20, 8], [180, 35, 16]], asks = [];
  await b.E('__lit.starts.length = 0'); await b.click(play(QUICK));
  for (const [, presses, notes] of SPEEDS) {
    asks.push(await b.E(`(() => { const e = document.querySelector('${beside} .speed button:${presses < 0 ? 'first' : 'last'}-child'); for (let i = 0; i < ${Math.abs(presses)}; i++) e.click(); return BanjoSound.clock().time; })()`));
    const from = await b.E('__lit.starts.length');
    for (let i = 0; i < 300 && await b.E('__lit.starts.length') < from + notes; i++) await wait(30);
  }
  const sang = await b.E(`(() => { const n = __tape.notes('${QUICK}', BanjoSound.clock().time - 0.05, 64 / 60); BanjoSound.stop(); return n; })()`);
  // A note lasts a quarter of a click. The one that is ringing as the speed changes is part old and part new.
  const stretches = SPEEDS.map(([v], i) => { const notes = sang.filter(n => Math.abs(n.gap - 15 / v) < 0.001); return { v, notes, soon: notes.length ? notes[0].at - asks[i] : 9, most: 0.25 + 15 / Math.min(v, i ? SPEEDS[i - 1][0] : v) }; });
  row(stretches.every((x, i) => x.notes.length >= 5 && (!i || x.soon < x.most)) && stretches.reduce((n, x) => n + x.notes.length, 0) >= sang.length - 3, 'pressed while the tab plays, they are heard within a note or two', stretches.map((x, i) => `${x.v}: ${x.notes.length} notes ${(15 / x.v).toFixed(3)} s apart${i ? `, ${x.soon.toFixed(2)} s after the press` : ''}`).join(' · '));
  const alone = sang.filter(n => n.alone), worst = notes => `at most ${Math.max(...notes.map(n => Math.abs(n.own.off))).toFixed(1)} cents off, match ${Math.min(...notes.map(n => n.own.match)).toFixed(2)}`;
  row(alone.length > 35 && new Set(alone.map(n => n.midi)).size > 5 && alone.every(n => good(n.own)), 'and the pitch stays the same: in the sound the page makes, every note that is heard alone is in tune at all four speeds', stretches.map(x => `${x.v}: ${worst(x.notes.filter(n => n.alone))}`).join(' · '));
  row(alone.every(n => !good(n.fast)), 'bite: run faster the way a tape is, by as much as one press on +, no note of it passes', `${alone.filter(n => good(n.fast)).length} of ${alone.length}`);
  const stops = [], spent = [];
  for (const [from, end] of [[178, 'last'], [32, 'first']]) {
    await tempo(from); spent.push((await dial()).spent);
    for (let i = 0; i < 2; i++) { await b.click(`${beside} .speed button:${end}-child`); const d = await dial(); stops.push(d.all); spent.push(d.spent); }
  }
  row(stops.join() === '180,180,30,30', '+ stops at 180 and − at 30', stops.join(', '));
  // A press there writes no new number, so a screen reader has nothing to speak.
  row(spent.join() === ',+,+,,−,−', 'and every + at 180 and every − at 30 says that it goes no further, and neither does one step before', spent.map(x => x || 'neither').join(', '));

  const key = async (name, code, more = {}) => { for (const type of ['keyDown', 'keyUp']) await b.S('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, ...(type === 'keyDown' && name === 'Enter' ? { text: '\r' } : {}), ...more }); };
  // The button that has the keyboard, read off the screen: the four sides of its ring, and the strongest ink in its sign, against the button's own ground.
  const ringed = async () => {
    const { data } = await b.S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const s = await b.E(`(async () => {
      const i = new Image(); i.src = 'data:image/png;base64,${data}'; await i.decode();
      const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
      const at = (x, y) => 'rgb(' + [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(', ') + ')', e = document.activeElement, css = getComputedStyle(e), r = e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, out = parseFloat(css.outlineOffset) + parseFloat(css.outlineWidth) / 2, sign = [];
      for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) sign.push(at(x + i, y + j));
      return { on: e.textContent, ground: at(r.left + 8, r.top + 8), ring: [at(r.left - out, y), at(x, r.top - out), at(r.right + out, y), at(x, r.bottom + out)], sign };
    })()`), by = s.ring.map(c => contrast(c, s.ground));
    return { on: s.on, sides: by.filter(x => x >= 3).length, whole: new Set(s.ring).size === 1 && by[0] >= 3, sign: Math.max(...s.sign.map(c => contrast(c, s.ground))) };
  };
  const modes = [];
  for (const [what, name, value] of [['light', 'prefers-color-scheme', 'light'], ['dark', 'prefers-color-scheme', 'dark'], ['more contrast', 'prefers-contrast', 'more'], ['forced colours', 'forced-colors', 'active']]) {
    await b.S('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    await tempo(178); await b.E(`document.querySelector('${beside} .speed button').focus(); true`);
    await key('Tab', 9); const before = await ringed();
    await key('Enter', 13); const end = await ringed();
    await key('Tab', 9, { modifiers: 8 }); modes.push({ what, before, end, other: await ringed() });
  }
  await b.S('Emulation.setEmulatedMedia', { features: [] });
  const looks = modes.flatMap(m => [m.before, m.end, m.other]);
  row(looks.map(l => l.on).join('') === '++−'.repeat(4) && looks.every(l => l.whole), 'the ring around − or + shows on all four sides when the keyboard is on it, at least 3:1, at its end too', modes.map(m => `${m.what}: ${m.before.sides}, ${m.end.sides} and ${m.other.sides} sides`).join(' · '));
  // The fade is for the eye only, so for a reader who asked for more contrast the sign is still at least 4.5:1.
  row(modes.every((m, i) => m.end.sign < 0.75 * m.before.sign && m.end.sign >= (i < 2 ? 2 : 4.5)), 'and at its end its sign is fainter than one step before', modes.map(m => `${m.what}: ${m.before.sign.toFixed(1)} then ${m.end.sign.toFixed(1)}`).join(' · '));

  await guarded(true);
  console.log('--- Loop, over a tab or the measures pressed in it ---');
  // The buttons over a tab's measures, against the measures as the browser drew them.
  const laid = id => b.E(`(() => {
    const L = __lit.labels('${id}'), slot = document.getElementById('lick-${id}'), z = slot.querySelector('pre').getBoundingClientRect(), half = (L[1].x - L[0].x) / 2, of = L.length / BanjoTab.read(BanjoLicks.find(l => l.id === '${id}')).measures, want = [];
    L.forEach((l, n) => { const m = Math.floor(n / of), w = want[want.length - 1]; if (w && w.m === m && w.r === l.r) w.right = l.x + half; else want.push({ m, r: l.r, left: l.x - half, right: l.x + half, top: l.top, bottom: l.foot }); });
    const pads = [...document.querySelectorAll('.pad')], boxes = pads.map(p => p.getBoundingClientRect());
    const off = want.map((w, i) => (!pads[i] || Number(pads[i].dataset.measure) !== w.m ? 999 : Math.max(...['left', 'right', 'top', 'bottom'].map(k => Math.abs(boxes[i][k] - z[k === 'left' || k === 'right' ? 'left' : 'top'] - w[k])))));
    return { id: '${id}', pads: pads.length, want: want.length, off: Math.max(...off), here: pads.every(p => slot.contains(p)), least: Math.round(Math.min(...boxes.flatMap(r => [r.width, r.height]))) };
  })()`);
  const fits = (x, least) => x.here && x.pads === x.want && x.off <= 1.5 && x.least >= least, tells = x => `${x.id}: ${x.pads} of ${x.want}, ${x.off.toFixed(1)} px off at most, ${x.least} px across at least`;
  for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    await songs(w, h);
    const over = [];
    for (const id of [RIVER, TWO_DIGIT, PICKUP, WAY]) { await press(id); over.push(await laid(id)); await b.E('BanjoSound.stop()'); }
    row(over.every(x => fits(x, w < 600 ? 44 : 24)), `at ${w} wide, with Loop on, each measure of the tab played last is a button that lies over its own drawing${w < 600 ? ', big enough for a finger' : ''}`, over.map(tells).join(' · '));
  }
  await b.E(`(() => { const s = document.createElement('style'); s.id = 'askew'; s.textContent = '.pad { margin-left: 9px; }'; document.head.append(s); return true; })()`);
  const slipped = await laid(WAY);
  await b.E(`document.getElementById('askew').remove(); true`);
  row(!fits(slipped, 24), 'bite: moved over by one character, the buttons are caught beside their measures', tells(slipped));

  // In real time, on a phone, at 180 clicks a minute: a measure of eight counts is two thirds of a second.
  const measureOf = m => `#lick-${RIVER} .pad[data-measure="${m}"]`, ownLoop = `#lick-${RIVER} .btns .check`;
  const chosen = (id = RIVER) => b.E(`({ on: [...new Set([...document.querySelectorAll('.pad[aria-pressed="true"]')].map(e => e.dataset.measure))].join(), said: document.querySelector('#lick-${id} .hint').textContent, pads: document.querySelectorAll('.pad').length, playing: BanjoSound.playing() })`);
  // Where the outline waited, the counts the light then took, whether it only went round between two of them, and how long each time round was.
  const rounds = ({ frames, starts, counts }, first, last) => {
    const lit = frames.filter(f => f.count.length === 1), turn = lit.filter(f => !f.wait).map(f => f.count[0]).filter((n, i, all) => n !== all[i - 1]), many = counts.filter(n => n >= first && n <= last).length;
    const laps = starts.slice(many).map((t, k) => t - starts[k]), lap = (last - first + 1) / 12;
    return { waited: [...new Set(lit.filter(f => f.wait).map(f => f.count[0]))].join(), turn, round: turn.length > 2 * (last - first + 1) && turn.every((n, i) => n >= first && n <= last && (!i || n === (turn[i - 1] === last ? first : turn[i - 1] + 1))), even: laps.length > 4 && laps.every(x => Math.abs(x - lap) < 0.001),
      say: `${turn.length} counts from ${Math.min(...turn) + 1} to ${Math.max(...turn) + 1}, ${laps.length ? `${Math.min(...laps).toFixed(3)} to ${Math.max(...laps).toFixed(3)} s round` : 'not once round'}` };
  };
  const hold = async m => { await b.E('__lit.starts.length = 0'); await b.click(measureOf(m)); await lively(); };
  await open(BASE, SONGS, 390, 844); await b.E(LIGHT); await tempo(180);
  await b.E(`document.querySelector('${ownLoop}').scrollIntoView({ block: 'center' }); true`);
  const stand = () => b.E(`['pre', '.btns .btn', '.btns .speed', '.btns .check'].map(s => Math.round(document.querySelector('#lick-${RIVER} ' + s).getBoundingClientRect().top)).join()`), stood = await stand();
  await b.click(ownLoop);
  const own = await b.E(`({ on: [...document.querySelectorAll('.check.loop input')].filter(e => e.checked).length, all: document.querySelectorAll('pre.tab').length + 1, hints: [...document.querySelectorAll('.hint')].filter(e => e.textContent).length })`);
  let now = await chosen();
  row(own.on === own.all && own.hints === 1 && now.said === 'Press a measure in the tab to loop just that one.' && now.on === '' && now.playing === null && await stand() === stood, 'Loop ticked beside one tab is ticked beside all of them and in the bar, plays nothing, moves nothing, and says under that tab what to press', `${own.on} of ${own.all} ticked, "${now.said}"`);
  await hold(2);
  run = await record(RIVER, 4000); now = await chosen();
  let went = rounds(run, 16, 23);
  row(went.waited === '16' && went.turn[0] === 16 && went.round && went.even && now.on === '2' && now.said === 'Looping measure 2. Press another to stretch the loop to it, or this one again for the whole tab.', 'a measure pressed in the tab is counted in and goes round by itself, with no gap', went.say);
  await hold(3);
  run = await record(RIVER, 4000); now = await chosen();
  went = rounds(run, 16, 31);
  row(went.waited === '' && went.round && now.on === '2,3' && now.said === 'Looping measure 2 to measure 3. Press one to loop it alone.', 'another one pressed as it plays stretches the loop to it, and the music does not stop for that', went.say);
  await b.click(measureOf(3)); const single = (await chosen()).on;
  await b.click('.transport .halt'); await wait(400);
  await press(RIVER);
  run = await record(RIVER, 3600);
  went = rounds(run, 24, 31);
  row(single === '3' && went.waited === '24' && went.round && went.even, 'one of the two pressed is a loop of its own, and after Stop, Play goes over it again', went.say);
  await hold(3);
  run = await record(RIVER, 1700); now = await chosen();
  went = rounds(run, 24, 31);
  row(now.on === '' && now.playing === RIVER && went.waited === '' && !went.round && Math.max(...went.turn) > 33, 'and pressed again it gives the whole tab back, from where the music is', went.say);
  const LAST_ONE = await b.E(`BanjoTab.read(BanjoLicks.find(l => l.id === '${RIVER}')).measures - 1`);
  await hold(LAST_ONE); await wait(2200);
  await b.click(ownLoop);
  const ends = Date.now(); now = await chosen();
  while (await b.E('BanjoSound.playing()') && Date.now() - ends < 6000) await wait(60);
  row(now.playing === RIVER && now.pads === 0 && now.said === '' && Date.now() - ends < 3000, 'with Loop taken off again the buttons go, and the tab plays to its end and stops', `${((Date.now() - ends) / 1000).toFixed(1)} s later`);
  await b.click('.transport .check.loop'); const back = await laid(RIVER);
  // After Stop a press does what the words under the tab say, as it does while the tab plays. The page does not follow the music here, so that it stands still under a press.
  await tick('follow', false);
  await b.click(measureOf(2)); await b.click(measureOf(3));
  const afterStop = async m => { await b.click('.transport .halt'); await b.click(measureOf(m)); return chosen(); };
  const lone = await afterStop(3), whole = await afterStop(3);
  row(lone.on === '3' && lone.playing === RIVER && whole.on === '' && whole.playing === RIVER, 'after Stop too, one of several pressed is looped alone, and the only one pressed again gives the whole tab back', `"${lone.said}" then "${whole.said}"`);
  // Follow goes back on after the press: if the music changes rows in the middle of one, the page jumps back to it and the click is lost.
  await b.click(measureOf(2)); await press(TWO_DIGIT); await tick('follow', true); const moved = await laid(TWO_DIGIT), anew = await chosen(TWO_DIGIT);
  row(fits(back, 44) && fits(moved, 44) && !(await chosen()).said, 'Loop in the bar gives the tab played last its buttons, and Play on another takes them there', [back, moved].map(tells).join(' · '));
  row(anew.playing === TWO_DIGIT && anew.on === '' && anew.said === 'Press a measure in the tab to loop just that one.', 'and the measure chosen in the one before is left behind', `"${anew.said}"`);

  // By keyboard. Each measure here is in two rows, and the button over its second half is for a finger only.
  const focused = () => b.E(`(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || (e.closest('label') || e).textContent).trim(); })()`), order = [];
  await b.E(`BanjoSound.stop(); document.querySelector('${play(TWO_DIGIT)}').focus(); true`);
  await key('Tab', 9, { modifiers: 8 }); order.push(await focused());
  await key('Enter', 13); await wait(200);
  const byKey = await b.E(`({ playing: BanjoSound.playing(), on: document.activeElement.getAttribute('aria-pressed') })`);
  await turn(844, 390); const stayed = await focused(), relaid = await laid(TWO_DIGIT); await turn(390, 844);
  for (let i = 0; i < 4; i++) { await key('Tab', 9); order.push(await focused()); }
  const called = await b.E(`BanjoLicks.find(l => l.id === '${TWO_DIGIT}').title`);
  row(order.join('|') === ['Loop measure 8', 'Stop ' + called, 'Slower', 'Faster', 'Loop'].join('|') && byKey.playing === TWO_DIGIT && byKey.on === 'true', 'from the keyboard: the measures, Play, −, + and Loop come in that order, and Enter on a measure plays it', order.join(', '));
  row(stayed === 'Loop measure 8' && fits(relaid, 44), 'a phone turned then has the buttons over the new rows, and the keyboard is still on that measure', `${stayed} · ${tells(relaid)}`);

  // The words under a tab go when another is taken up, and the tabs below it move up. Chrome keeps what is on the screen in place by itself, and not every browser does, so that is off here.
  const jumps = () => b.E(`(() => {
    const at = id => document.querySelector('#lick-' + id + ' .btns .btn'), next = [...document.querySelectorAll('.lick')].find(e => at('${RIVER}').compareDocumentPosition(e) & 4), e = next.querySelector('.btns .btn');
    document.documentElement.style.overflowAnchor = 'none';
    at('${RIVER}').click(); e.scrollIntoView({ block: 'center' });
    const was = e.getBoundingClientRect().top; e.click(); const by = e.getBoundingClientRect().top - was;
    BanjoSound.stop(); document.documentElement.style.overflowAnchor = '';
    return Math.round(by * 10) / 10;
  })()`);
  const steady = await jumps();
  await b.E('window.__by = window.scrollBy; window.scrollBy = () => {}; true'); const leapt = await jumps(); await b.E('window.scrollBy = window.__by; true');
  row(Math.abs(steady) <= 1, 'the Play that is pressed stays where it is when the words under the tab before it go', `moved ${steady} px`);
  row(Math.abs(leapt) > 10, 'bite: were the page not moved along, it would jump away from the finger', `${leapt} px`);

  // A tab that is not in hand has no buttons over its drawing. So these press the middle of a measure as it is drawn.
  const inMeasure = (id, m) => b.E(`(() => {
    const pre = document.querySelector('#lick-${id} pre'), L = __lit.labels('${id}'), l = L[${m} * L.length / BanjoTab.read(BanjoLicks.find(x => x.id === '${id}')).measures + 1];
    scrollBy(0, pre.getBoundingClientRect().top + l.top - innerHeight / 3);
    const z = pre.getBoundingClientRect();
    return { x: z.left + l.x, y: z.top + (l.top + l.foot) / 2 };
  })()`);
  const mouse = (type, at) => b.S('Input.dispatchMouseEvent', { type, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...at });
  const finger = async at => { await b.S('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await b.S('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300); };
  await open(BASE, SONGS, 1280, 800); await b.E(LIGHT); await tick('follow', false);
  const idleAt = await inMeasure(RIVER, 2); await mouse('mousePressed', idleAt); await mouse('mouseReleased', idleAt);
  await b.click('.transport .check.loop'); const before = await chosen();
  const loopAt = await inMeasure(RIVER, 2); await mouse('mousePressed', loopAt); await mouse('mouseReleased', loopAt); now = await chosen();
  row(before.playing === null && before.pads === 0 && now.playing === RIVER && now.on === '2' && now.said.startsWith('Looping measure 2.'), 'with Loop ticked in the bar, and not before, a measure pressed in a tab that was never played goes round', `${now.playing}, "${now.said}"`);
  await b.E('BanjoSound.stop()');
  // From beside the middle of a character: dragged from the exact middle of one, Chrome selects nothing.
  const from = await inMeasure(WAY, 1); from.x += 3; const to = { x: from.x + 90, y: from.y };
  await mouse('mousePressed', from); await mouse('mouseMoved', to); await mouse('mouseReleased', to);
  const copied = await b.E('getSelection().toString().length'); now = await chosen();
  row(copied > 3 && now.playing === null && now.pads > 0, 'and text dragged over in another one, to be copied, plays nothing', `${copied} characters`);
  // A screen reader presses without moving the keyboard, here from a measure that the next tab does not have.
  const spokenAt = await inMeasure(TWO_DIGIT, 2);
  await b.E(`(() => { getSelection().removeAllRanges(); const last = [...document.querySelectorAll('.pad')].pop(); last?.focus({ preventScroll: true });
    document.querySelector('#lick-${TWO_DIGIT} pre').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: ${spokenAt.x}, clientY: ${spokenAt.y} })); return document.activeElement === last; })()`);
  now = await chosen(TWO_DIGIT);
  row(now.playing === TWO_DIGIT && now.on === '2', 'a press from a screen reader, with the keyboard on a measure the tab does not have, plays it as well', `${now.playing}, "${now.said}"`);
  await open(BASE, SONGS, 390, 844); await b.E(LIGHT); await tick('follow', false); await tick('loop', true); await b.click(play(RIVER));
  await finger(await inMeasure(TWO_DIGIT, 3)); now = await chosen(TWO_DIGIT); const taken = await laid(TWO_DIGIT);
  row(now.playing === TWO_DIGIT && now.on === '3' && fits(taken, 44) && !(await chosen()).said, 'a finger on a measure of another tab than the one that plays takes the loop and the buttons there', `${now.playing}, "${now.said}"`);
  await open(BASE, PAGE, 390, 844); await b.E(LIGHT); await tick('follow', false); await tick('loop', true);
  await finger(await inMeasure(ONE, 0)); const once = await chosen(ONE);
  await b.E('BanjoSound.stop()'); await finger(await inMeasure(ONE, 0)); const twice = await chosen(ONE);
  row(once.playing === ONE && twice.playing === ONE && !once.said && !twice.said, 'a tab of a single measure plays when that is pressed, after Stop too, and has no words about pressing another', `${once.playing}, ${twice.playing}, "${once.said}${twice.said}"`);
  await b.E('BanjoSound.stop()');

  // The edge of a measure that goes round, and of one that does not, against the card, read off the screen.
  const edges = async () => {
    const { data } = await b.S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    return b.E(`(async () => {
      const i = new Image(); i.src = 'data:image/png;base64,${data}'; await i.decode();
      const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d'); g.drawImage(i, 0, 0);
      const at = (x, y) => 'rgb(' + [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(', ') + ')', edge = m => { const e = document.querySelector('.pad[data-measure="' + m + '"]'), r = e.getBoundingClientRect(); return [at(Math.round(r.left), Math.round(r.top + r.height / 2)), getComputedStyle(e).borderLeftWidth]; };
      const pre = document.querySelector('#lick-${WAY} pre').getBoundingClientRect();
      return { on: edge(1), other: edge(2), card: at(pre.left + 2, pre.top + 2) };
    })()`);
  };
  const seen = [];
  for (const [what, features] of [['light', [['prefers-color-scheme', 'light']]], ['dark', [['prefers-color-scheme', 'dark']]], ['more contrast', [['prefers-contrast', 'more']]], ['forced colours', [['forced-colors', 'active']]]]) {
    await b.S('Emulation.setEmulatedMedia', { features: features.map(([name, value]) => ({ name, value })) });
    await songs(1280, 800); await b.click(play(WAY)); await b.click(`#lick-${WAY} .pad[data-measure="1"]`); await lively(); await wait(150);
    seen.push({ what, ...await edges() });
  }
  await b.S('Emulation.setEmulatedMedia', { features: [] });
  row(seen.every((x, i) => contrast(x.on[0], x.card) >= 3 && parseFloat(x.on[1]) > parseFloat(x.other[1]) && (i < 2 || contrast(x.other[0], x.card) >= 3)), 'a measure that goes round has the heavier edge, at least 3:1 against the card, and so have the others for a reader who asked for more contrast', seen.map(x => `${x.what} ${contrast(x.on[0], x.card).toFixed(1)} at ${x.on[1]}, the others ${contrast(x.other[0], x.card).toFixed(1)} at ${x.other[1]}`).join(' · '));

  // A slow phone is busy for half a second as it draws every tab again. The notes of that time have to be on the clock before it starts.
  await open(BASE, SONGS, 390, 844); await b.E(LIGHT); await tick('count-in', false);
  await b.E(`addEventListener('resize', () => { const from = performance.now(); while (performance.now() - from < 500); }); true`);
  await press(RIVER); await wait(2600);
  // How far the notes are from where a count at 60 clicks a minute puts them, in thousandths of a second.
  const astray = async () => { const s = await b.E('__lit.starts.slice()'); return Math.max(...s.map(t => (t - s[0]) / 0.25).map(x => Math.abs(x - Math.round(x)) * 250)); };
  await turn(844, 390); await wait(1400); const smooth = await astray();
  await b.E('BanjoSound.ahead = () => {}; true'); await turn(390, 844); await wait(1400); const rough = await astray();
  row(smooth < 1, 'on a page that is busy for half a second as the phone is turned, no note comes late', `${smooth.toFixed(2)} ms at most`);
  row(rough > 20, 'bite: without the notes put on the clock before it, the same turn leaves a gap', `${rough.toFixed(0)} ms`);
  await b.E('BanjoSound.stop()');

  console.log(`--- ${BLUES}: the jam, its chart and its menus ---`);
  // The page's own script for the jam is tried here and nowhere else.
  const JAM = 'blues-jam', FORM = `document.getElementById('form')`, KEY = `document.getElementById('key')`, menu = k => `document.querySelectorAll('#places select')[${k}]`;
  // What a reader does with a menu, or with a button: the page hears of it the same way.
  const choose = (menu, value) => b.E(`(() => { const e = ${menu}; e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); return BanjoSound.clock()?.time; })()`);
  const push = what => b.E(`document.querySelector('${what}').click()`);
  // Every form in every key with every ready-made chorus: what the chart has room for, and whether the chart, the menus, the buttons and the tab say one thing.
  const jams = () => b.E(`(() => {
    const z = e => e.getBoundingClientRect(), boxes = () => [...document.querySelectorAll('#chart li')].sort((p, q) => Math.round(z(p).top - z(q).top) || z(p).left - z(q).left), text = (e, s) => [...e.querySelectorAll(s)].map(x => x.textContent);
    const menus = [...document.querySelectorAll('#places select')], slot = document.getElementById('lick-${JAM}'), pre = slot.querySelector('pre'), lick = BanjoLicks.find(l => l.id === '${JAM}'), card = document.getElementById('jam'), room = z(card).right - parseFloat(getComputedStyle(card).paddingRight), out = { ways: 0, cut: [], wide: 0, apart: [] };
    const set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, NOTE = { C: 0, 'C♯': 1, 'D♭': 1, D: 2, 'E♭': 3, E: 4, F: 5, 'F♯': 6, G: 7, 'G♯': 8, 'A♭': 8, A: 9, 'B♭': 10, B: 11 }, UP = { G: 0, A: 2, 'B♭': 3, B: 4, C: 5, D: 7, E: 0 };
    // A chord as a number and a kind, moved up by so many half steps. From the key's own note that number says what a jam calls the chord, and its box has a colour for it.
    const moved = (c, up) => c.replace(/^[A-G][♯♭]?/, n => (NOTE[n] + up) % 12 + ' '), CALLED = { 0: '1', 2: '2m', 5: '4', 7: '5', 9: '6m' }, COLOUR = { 4: 'four', 5: 'five', '6m': 'six' };
    for (const form of [...${FORM}.options]) for (const key of [...${KEY}.options]) for (const b of [...document.querySelectorAll('[data-preset]')]) {
      set(${FORM}, form.value); set(${KEY}, key.value);
      if (!b.disabled) b.click();
      const what = [form.value, key.value, b.dataset.preset].join(' '), bars = lick.tab.split(' | '), all = boxes(), chords = lick.chords.map(c => [].concat(c)), calls = chords.map(c => c.map(x => CALLED[parseInt(moved(x, key.value === 'E' ? 8 : 5))])),
        held = k => (b.dataset.preset === 'answer' ? !(k % 2) && 'vamp' : ['vamp', 'boogie', 'roll'].includes(b.dataset.preset) && b.dataset.preset);
      out.ways++;
      if (all.length !== 12 || new Set(all.map(e => Math.round(z(e).left))).size !== 4 || all.some(li => [...li.children].some(e => z(e).right > z(li).right - 1 || z(e).bottom > z(li).bottom || z(e).left < z(li).left))) out.cut.push(what);
      if (document.documentElement.scrollWidth > innerWidth || [...card.querySelectorAll('select, button, input, .chart-box')].some(e => z(e).right > room)) out.wide++;
      const off = {
        chords: all.map(li => text(li, 'span')[0].split(' ').map(c => moved(c, 0)).join()).join('|') !== chords.map(c => c.map(x => moved(x, UP[key.value])).join()).join('|'),
        numbers: all.map(li => text(li, 'b')[0]).join('|') !== calls.map(c => c.join(' ')).join('|') || all.some((li, i) => li.className !== (COLOUR[calls[i][calls[i].length - 1]] || '')),
        leads: all.map(li => text(li, 'em')[0] || '').join() !== (b.disabled || b.dataset.preset !== 'answer' ? ','.repeat(11) : 'singer,singer,banjo,banjo,'.repeat(3).slice(0, -1)),
        menus: bars.length !== 12 || !menus.every((m, k) => { const l = BanjoLicks.find(x => x.id === m.value); return b.disabled || (held(k) ? m.value === held(k) : !!l && l.tab === bars.slice(2 * k, 2 * k + 2).join(' | ')); }),
        buttons: text(document, '[data-preset][aria-pressed="true"]').join() !== (b.disabled ? '' : b.textContent),
        drawing: pre.textContent !== BanjoTab.draw(lick, Number(pre.dataset.rows)) || pre.scrollWidth > pre.clientWidth,
        words: pre.getAttribute('aria-label') !== 'Tab. ' + BanjoTab.say(lick) || slot.querySelectorAll('.outside').length !== lick.outside.length || slot.querySelectorAll('.pill.style').length !== BanjoTab.styles(lick).length
      };
      Object.keys(off).forEach(k => { if (off[k]) out.apart.push(what + ': ' + k); });
    }
    set(${FORM}, 'plain'); set(${KEY}, 'G'); document.querySelector('[data-preset="answer"]').click();
    return out;
  })()`);
  for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    row(await open(BASE, BLUES, w, h), `the page loaded and drew at ${w} wide`);
    const all = await jams();
    row(all.ways === 196 && !all.cut.length && !all.wide, 'in every form and key, with every ready-made chorus, the chart is twelve boxes, four to a line, with nothing cut off, and every menu and button ends inside the card', `${all.ways} choruses, ${all.cut.length} cut off ${all.cut[0] || ''}, ${all.wide} too wide`);
    row(!all.apart.length, 'and the chart, the menus, the buttons, the drawing and the words with it say what is in the tab: its chords in that key, their numbers, who leads, the six licks', all.apart.slice(0, 3).join(', ') || 'all agree');
  }
  // This computer's type is not a phone's. With letters a fifth wider the menus must still end inside the card.
  const broad = async on => { await b.E(`(() => { const s = document.createElement('style'); s.textContent = '#jam select { letter-spacing: 0.1em; ${on} }'; document.head.append(s); return true; })()`); return (await jams()).wide; };
  await open(BASE, BLUES, 320, 700);
  const kept8 = await broad(''), burst8 = await broad('} #jam .ctl { grid-template-columns: auto; min-width: auto;');
  row(!kept8 && burst8 > 100, 'at 320 wide the menus end inside the card with wider letters too, and would not if they could not shrink', `${kept8} too wide, then ${burst8}`);
  await open(BASE, BLUES, 1280, 800);
  // Bite: boxes too narrow for what is in them, and menus that say another lick than the tab has, must be caught.
  await b.E(`(() => { const s = document.createElement('style'); s.id = 'slim'; s.textContent = '.chart { grid-template-columns: repeat(4, 30px) !important; }'; document.head.append(s); return true; })()`);
  let odd = await jams();
  await b.E(`document.getElementById('slim').remove(); BanjoPage.change = () => false; true`);
  const slim = odd; odd = await jams();
  row(slim.cut.length > 100 && odd.apart.length > 100, 'bite: with boxes 30 px wide, and with a tab that is never changed, the same look catches most', `${slim.cut.length} cut off, ${odd.apart.length} that do not agree`);

  row(await open(BASE, BLUES, 320, 700), 'the page loaded and drew at 320 wide');
  tables = await facts();
  row(tables.length === 1 && tables[0].rows === 8 && tables[0].right <= tables[0].room, 'the table of signals is whole and ends inside its card', tables.map(fit).join(', '));
  const type8 = await b.E(`[...document.querySelectorAll('#jam select')].map(e => parseFloat(getComputedStyle(e).fontSize))`);
  row(type8.length === 9 && type8.every(px => px >= 16), 'on a touch screen the type in the jam’s menus is 16 px, which a phone does not zoom in on', type8.join(', '));
  await inked('light', 1);
  // Every kind of box, unlit and lit, with the outline of the one that comes next and the line in the one that is heard; the words over the chart; the menus and the buttons.
  const chartInk = () => b.E(`(() => {
    const css = (e, p, of) => getComputedStyle(e, of)[p], ground = e => { while (css(e, 'backgroundColor') === 'rgba(0, 0, 0, 0)') e = e.parentElement; return css(e, 'backgroundColor'); }, out = [], turn = document.getElementById('turn');
    for (const li of document.querySelectorAll('#chart li')) for (const on of ['', 'next', 'now']) {
      li.classList.toggle('next', on === 'next'); li.classList.toggle('now', on === 'now');
      for (const e of li.children) out.push([4.5, (li.className || 'one') + ' ' + e.tagName, css(e, 'color'), ground(e)]);
      if (on === 'next') out.push([3, li.className + ' edge', css(li, 'outlineColor'), ground(li)]);
      if (on === 'now') { out.push([3, li.className + ' line', css(li, 'backgroundColor', '::after'), ground(li)]); li.classList.remove('now'); }
    }
    turn.textContent = 'Your turn';
    for (const s of ['#chart-name', '#turn', '#set-up', '.ctl > span', '#form', '#places span', '#places select', '[data-preset]:not(.on)', '[data-preset].on', '#go', '#shuffle', '#last', '#last[aria-pressed="true"]']) { if (s.startsWith('#last[')) document.getElementById('last').setAttribute('aria-pressed', 'true'); const e = document.querySelector(s).closest('label.check') || document.querySelector(s); out.push([4.5, s, css(e, 'color'), ground(e)]); }
    turn.textContent = ''; document.getElementById('last').setAttribute('aria-pressed', 'false');
    return out;
  })()`);
  const inks = async () => { const all = (await chartInk()).map(([least, what, a, g]) => ({ what, by: contrast(a, g), least })); return { all, low: all.filter(x => x.by < x.least), worst: all.reduce((a, x) => (x.by / x.least < a.by / a.least ? x : a)) }; };
  for (const scheme of ['light', 'dark']) {
    await b.S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    await open(BASE, BLUES, 390, 844); await choose(FORM, 'turn'); await push('[data-preset="answer"]');
    const ink = await inks();
    row(ink.all.length > 100 && !ink.low.length, `every word in the jam’s card is at least 4.5:1 on its ground, lit or not, and the marks on the boxes 3:1 (${scheme})`, `${ink.all.length} looked at, the least is ${ink.worst.what} at ${ink.worst.by.toFixed(2)}` + ink.low.map(x => `, ${x.what} ${x.by.toFixed(2)}`).join(''));
  }
  await b.E(`document.querySelector('#chart .five').style.background = 'var(--accent-dark)'; true`);
  const faint = await inks();
  row(faint.low.length > 0 && faint.low.every(x => x.what.startsWith('five')), 'bite: a box as dark as its own number is caught', faint.low.map(x => `${x.what} ${x.by.toFixed(2)}`).join(', '));
  await b.S('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  await open(BASE, BLUES, 390, 844);
  const forced = await b.E(`(() => { const li = document.querySelector('#chart li'), was = getComputedStyle(li).outlineStyle; li.classList.add('now'); return was + ' ' + getComputedStyle(li).outlineStyle; })()`);
  row(forced === 'none solid', 'with forced colours the box that is heard has an outline', forced);
  await b.S('Emulation.setEmulatedMedia', { features: [] });

  // The jam as it plays. A note is known by its sound: the bass is made at half the rate, a string of the banjo rings for a second and a half, and a chop is short.
  const JAMMING = `(() => {
    const W = window.__jam = { notes: [] }, begin = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at) { const x = this.buffer; if (x.duration > 0.1) W.notes.push([at, x.sampleRate < this.context.sampleRate ? 'bass' : x.duration > 1 ? 'banjo' : 'chop']); return begin.call(this, at); };
    W.record = async ms => {
      const pre = document.querySelector('#lick-${JAM} pre'), chart = document.querySelector('.chart-box'), z = e => e.getBoundingClientRect(), frames = [], from = performance.now();
      let labels, text;
      while (performance.now() - from < ms) {
        // Looked at once the frame is drawn, when both of the page's scripts have seen to it.
        await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
        // A chorus without a pinch has fewer lines of letters, and so lower rows.
        if (pre.textContent !== text) { text = pre.textContent; labels = __lit.labels('${JAM}'); }
        const l = __lit.look('${JAM}', labels), boxes = [...document.querySelectorAll('#chart li')].sort((p, q) => Math.round(z(p).top - z(q).top) || z(p).left - z(q).left), has = c => boxes.flatMap((e, i) => (e.matches(c) ? [i] : [])), now = has('.now'), line = now.length && getComputedStyle(boxes[now[0]], '::after'), light = document.querySelector('.lit.count')?.getBoundingClientRect(), over = z(chart);
        frames.push({ ...l, x: __lit.x, ms: performance.now() - from, now, next: has('.next'), beat: line ? Math.round(4 * parseFloat(line.width) / (boxes[now[0]].clientWidth - 2 * parseFloat(line.left))) : 0,
          turn: document.getElementById('turn').textContent, clear: !!light && l.seen && (light.top > over.bottom - 1 || light.bottom < over.top) });
      }
      return { frames, notes: W.notes.slice(), picks: [...new Set(BanjoTab.read(BanjoLicks.find(l => l.id === '${JAM}')).notes.filter(n => 'tim'.includes(n.by)).map(n => n.t))] };
    };
    return true;
  })()`;
  const jamming = async (w, h, at = 180) => { const ok = await open(BASE, BLUES, w, h); await b.E(LIGHT); await b.E(JAMMING); await tempo(at); return ok; };
  const jam = ms => b.E(`__jam.record(${ms})`), from0 = () => b.E('__jam.notes.length = 0');
  const who = (notes, name) => [...new Set(notes.filter(n => n[1] === name).map(n => n[0]))].sort((x, y) => x - y);
  // At 180 clicks a minute a beat is a sixth of a second. The bass has a note on every beat, so it says where the music is.
  const LINE = 'blues-ss-up-down', BEAT = 1 / 6, EVEN = [...Array(48)].map((x, i) => 2 * i);
  // The short half of a beat is 55 ms in the shuffle, three pictures or four, so a picture that comes late can leave one out.
  const heardIn = ({ frames, notes }) => {
    const bass = who(notes, 'bass'), on = frames.filter(f => f.count.length === 1 && !f.wait), at = kept({ frames, starts: bass, counts: EVEN, total: 96 });
    const wrong = on.filter(f => { const bar = Math.floor(f.count[0] / 8), beat = Math.floor(f.count[0] % 8 / 2) + 1; return f.now.join() !== String(bar) || f.beat !== beat || f.next.join() !== (beat === 4 ? String((bar + 1) % 12) : ''); });
    return { bass, on, late: at.late, inTurn: at.turn.every((n, i) => !i || (n - at.turn[i - 1] + 96) % 96 < 3), wrong, clear: on.filter(f => f.clear).length, off: Math.max(...bass.slice(1).map((t, i) => Math.abs(t - bass[i] - BEAT) * 1000)) };
  };
  // When the banjo should pick after a time, from the tab as it is then: with the shuffle, the first half of a beat takes two thirds of it.
  const should = ({ frames, notes, picks }, since) => {
    const zero = who(notes, 'bass')[0], end = frames[frames.length - 1].x, due = [0, 1, 2].flatMap(k => picks.map(t => { const x = t % 4; return zero + BEAT * (48 * k + Math.floor(t / 4) + (x < 2 ? x / 3 : 2 / 3 + (x - 2) / 6)); })).filter(t => t > since && t < end), did = who(notes, 'banjo').filter(t => t > since && t < end);
    return { ok: due.length > 6 && did.length === due.length && did.every((t, i) => Math.abs(t - due[i]) < 0.002), say: `${did.length} picks, ${due.length} in the tab` };
  };
  // The count-in is four seconds here, and looked at from before the click, because this browser can sleep through a good part of it.
  await jamming(390, 844, 60);
  const soon = jam(3600); await b.click('#go'); await lively();
  const early8 = (await soon).frames.filter(f => f.wait);
  row(early8.length > 2 && early8.every(f => !f.now.length && f.next.join() === '0'), 'through the count-in the first box is marked as the next one, and none is lit', `${early8.length} frames`);
  for (const [w, h, length] of [[320, 700, 6600], [390, 844, 11400], [1280, 800, 6600]]) {
    row(await jamming(w, h), `the page loaded and drew at ${w} wide`);
    // As a reader finds it, with Loop on, from the Play beside the key.
    await b.click('#go'); await lively();
    let since;
    const changed = (async () => { await wait(2600); await choose(KEY, 'A'); await wait(500); await choose(FORM, 'six'); await wait(500); await choose(menu(3), 'blues-mel-over-six'); await wait(500); await push('[data-preset="melodic"]'); since = await b.E('BanjoSound.clock().time'); })();
    const got = await jam(length); await changed;
    const h1 = heardIn(got), then = should(got, since + 0.3), go = await b.E(`document.getElementById('go').textContent + ' ' + BanjoSound.playing()`), over8 = await laid(JAM);
    // The tab's light and the chart are moved by two scripts, a few thousandths of a second apart. So once in a while a beat falls between them, and the chart is one frame behind.
    row(paced(got.frames) && h1.on.length > 200 && h1.wrong.length <= 0.01 * h1.on.length, `at ${w} x ${h} the box of the bar that is heard is lit, the line in it is a quarter longer on each beat, and the next one is marked a beat ahead`, `${h1.on.length} frames, ${h1.wrong.length} wrong${h1.wrong.slice(0, 2).map(f => ` (count ${f.count}: box ${f.now}, beat ${f.beat}, next ${f.next})`).join('')}, ${rate(got.frames)}`);
    // On a phone the chart gets taller or lower with these changes, and has just room for two rows under it on the smallest. So as a row comes up, its edge can be behind the chart or the bar for a frame or three.
    row(h1.inTurn && inTime(h1.late) && h1.late.length > 20 && h1.clear >= (w < 600 ? 0.9 : 1) * h1.on.length && go === '■ Stop ' + JAM, 'the light is on each beat as the bass plays it, clear of the chart over it and of the bar under it', `${ms(h1.late)} after ${h1.late.length} beats, ${h1.clear} of ${h1.on.length} frames clear, "${go}"`);
    row(h1.off < 1 && h1.bass.length > (w === 390 ? 50 : 25) && then.ok, 'with the key, the form, a lick and then the whole chorus changed as it plays, the bass misses no beat and the banjo goes on with what the tab then says', `${h1.bass.length} beats, ${h1.off.toFixed(2)} ms off at most, ${then.say}`);
    row(fits(over8, w < 600 ? 44 : 24), 'and the buttons over its measures lie over the new drawing', tells(over8));
  }
  // Bites, on the jam that still plays: the boxes in another order, a page held up for longer than the notes are ahead, and a tab changed without word to the player.
  await b.E(`document.querySelector('#chart li').style.order = 1; true`);
  let bad = heardIn(await jam(700));
  row(bad.on.length > 20 && bad.wrong.length > 0.9 * bad.on.length, 'bite: with the first box moved to the end, the wrong box is caught', `${bad.wrong.length} of ${bad.on.length}`);
  await from0(); await wait(400); await b.E('(() => { const t = performance.now(); while (performance.now() - t < 700); return true; })()'); bad = heardIn(await jam(700));
  row(bad.off > 100, 'bite: a page held up for 0.7 s is caught missing beats', `${bad.off.toFixed(0)} ms off`);
  await b.E('BanjoSound.stop(); BanjoSound.reread = () => {}; true'); await from0(); await b.click('#go'); await lively(); await wait(1500); await push('[data-preset="vamp"]');
  const deaf = await b.E('BanjoSound.clock().time'), stale = should(await jam(2000), deaf + 0.3);
  row(!stale.ok, 'bite: a player that is not told of the change is caught playing the old notes', stale.say);
  // Bite: a chart that lies over the tab while the page does not know.
  await jamming(390, 844); await b.E(`Object.assign(document.querySelector('.chart-box').style, { position: 'fixed', top: 0, left: '8px', right: '8px' }); true`);
  await b.click('#go'); await lively(); bad = heardIn(await jam(3000));
  row(bad.on.length > 50 && bad.clear < 0.8 * bad.on.length, 'bite: under a chart the page does not know of, the light is caught', `${bad.clear} of ${bad.on.length} frames clear`);
  // On a phone held sideways there is no room for both, so the chart scrolls away and the light is followed as on any page.
  await jamming(844, 390); await b.click('#go'); await lively(); bad = heardIn(await jam(4000));
  row(bad.on.length > 80 && bad.clear > 0.85 * bad.on.length && bad.wrong.length <= 0.01 * bad.on.length, 'on a phone held sideways the chart scrolls away, and the light is followed', `${bad.clear} of ${bad.on.length} frames clear`);
  await b.click('#go'); await wait(100);
  const stilled = await b.E(`[BanjoSound.playing(), document.querySelectorAll('#chart .now, #chart .next').length, document.getElementById('go').textContent, document.getElementById('go').getAttribute('aria-label')].join()`);
  row(stilled === ',0,▶ Play,Play the jam', 'the Play beside the key, pressed again, stops the jam, and no box is lit', stilled);

  // Trading. One measure goes round here, so that a turn is two thirds of a second.
  await jamming(1280, 800);
  const boxes = () => b.E(`['banjo', 'loop', 'trade'].map(id => Number(document.getElementById(id).checked)).join('')`), seenBoxes = [];
  await b.click('#banjo'); await tick('loop', false); seenBoxes.push(await boxes());
  await b.click('#trade'); seenBoxes.push(await boxes());
  await b.click('#banjo'); seenBoxes.push(await boxes());
  await b.click('#trade'); await push(`#lick-${JAM} .btns .check input`); seenBoxes.push(await boxes());
  row(seenBoxes.join() === '000,111,010,100', 'trading puts the banjo and Loop on, and ends when either is taken off', seenBoxes.join(', '));
  const trades = async ms => {
    await from0(); await b.click(play(JAM)); await b.click(`#lick-${JAM} .pad[data-measure="0"]`); await lively();
    const { frames, notes } = await jam(ms), bass = who(notes, 'bass'), banjo = who(notes, 'banjo'), turns = [];
    for (let i = 0; 4 * i + 4 < bass.length; i++) {
      const [a, z] = [bass[4 * i], bass[4 * i + 4]], f = frames.filter(x => x.x > a + 0.05 && x.x < z - 0.05);
      if (f.length > 10) turns.push({ picks: banjo.filter(t => t > a - 0.01 && t < z - 0.01).length, words: [...new Set(f.map(x => x.turn))].join(), wait: [...new Set(f.map(x => x.wait))].join(), round: f.every(x => x.now.join() === '0' && x.next.join() === (x.beat === 4 ? '0' : '')) });
    }
    return turns;
  };
  const fair = t => t.length > 5 && t.every((x, i) => x.round && (i % 2 ? !x.picks && x.words === 'Your turn' && x.wait === 'true' : x.picks > 1 && x.words === 'The banjo’s turn' && x.wait === 'false')), turnsOf = t => t.map(x => `${x.picks} ${x.words || 'nothing'}`).join(', ');
  await b.click('#trade');
  let turns8 = await trades(6000);
  row(fair(turns8), 'while choruses are traded every second one is the reader’s: the words say so, the banjo is silent, only an outline goes along, the bass plays on, and the box of the one measure that goes round is the next one too', turnsOf(turns8));
  // A screen reader may speak a line again each time it is written, the same words too. None is run here: this counts how often the page writes new words
  // in each line it has made live, and how often the same ones.
  const writes = async act => {
    await b.E(`(() => { window.__writes = [...document.querySelectorAll('[aria-live]')].map(e => { let was = e.textContent; const n = { line: e.id || e.className || 'tempo', fresh: 0, again: 0 }; (n.eye = new MutationObserver(() => { n[e.textContent === was ? 'again' : 'fresh']++; was = e.textContent; })).observe(e, { childList: true, characterData: true, subtree: true }); return n; }); return true; })()`);
    await act();
    return b.E('__writes.map(({ eye, ...n }) => { eye.disconnect(); return n; }).filter(n => n.fresh || n.again)');
  };
  const spoken = await writes(async () => {
    await wait(3000);
    for (const what of ['melodic', 'scruggs', 'answer']) await push(`[data-preset="${what}"]`);
    await choose(KEY, 'A'); await choose(KEY, 'G');
    // Stop, Play again, and + at the top speed change none of the words. − and a second measure do.
    for (const what of [play(JAM), play(JAM), '.transport .speed button:last-child', '.transport .speed button:first-child', `#lick-${JAM} .pad[data-measure="1"]`]) await b.click(what);
  }), fresh = Object.fromEntries(spoken.map(n => [n.line, n.fresh])), tally = l => l.map(n => `${n.line}: ${n.fresh} new, ${n.again} the same`).join(' · ');
  row(spoken.length === 4 && fresh.turn > 2 && fresh['set-up'] === 2 && fresh.tempo === 1 && fresh['small hint'] === 1 && spoken.every(n => !n.again), 'whose turn it is, the sentence about the key, the tempo in the bar and the words under the tab are written only when the words change, so that a screen reader has no cause to repeat them', tally(spoken));
  const echoed = await writes(() => b.E(`(() => { const e = document.getElementById('set-up'); e.textContent = e.textContent; return true; })()`));
  row(echoed.some(n => n.line === 'set-up' && n.again === 1), 'bite: the same words written again are caught', tally(echoed));
  // Bite: the page goes on writing to a line that is no longer there, so only the words stand still. With the right words put in, the same turns are fair.
  await b.E(`(() => { BanjoSound.stop(); const e = document.getElementById('turn'), still = e.cloneNode(); still.textContent = 'The banjo’s turn'; e.replaceWith(still); return true; })()`);
  turns8 = await trades(6000);
  row(!fair(turns8) && fair(turns8.map((x, i) => ({ ...x, words: i % 2 ? 'Your turn' : 'The banjo’s turn' }))), 'bite: words that never change are caught', turnsOf(turns8));
  await b.E('BanjoSound.stop(); true'); await b.click('#trade');

  // The other three switches, by who is heard. A beat's second half is where the light stroke back up is.
  const heardBy = async (id, after = 1200) => { await from0(); await b.click(play(id)); await wait(after); const notes = await b.E('__jam.notes.slice()'); await b.E('BanjoSound.stop()'); const [bass, chop, banjo] = ['bass', 'chop', 'banjo'].map(x => who(notes, x)); return { say: [bass, chop, banjo].map(x => Number(x.length > 0)).join(''), half: (chop[0] - bass[0]) / BEAT }; };
  await jamming(1280, 800); await tick('count-in', false);
  const full = await heardBy(JAM); await b.click('#shuffle'); const straight = await heardBy(JAM); await b.click('#shuffle');
  await b.click('#banjo'); const noBanjo = await heardBy(JAM), alone1 = await heardBy('blues-ss-call'); await b.click('#banjo'); await b.click('#band'); const noBand = await heardBy(JAM);
  row(full.say === '111' && noBanjo.say === '110' && noBand.say === '001' && alone1.say === '001', 'Banjo and Bass and chop each leave out their own, and a tab further down the page sounds with Banjo off too', [full, noBanjo, noBand, alone1].map(x => x.say).join(', '));
  row(Math.abs(full.half - 2 / 3) < 0.01 && Math.abs(straight.half - 1 / 2) < 0.01, 'Shuffle puts the second half of a beat two thirds of the way through it, and without it the halves are even', `${full.half.toFixed(3)}, then ${straight.half.toFixed(3)}`);

  // The key. In E there is one thing to play. In A a capo takes every tab two frets up but the two in E, and that is measured in the sound of a lick that plays while the key is changed.
  const keyed = () => b.E(`({ off: [...document.querySelectorAll('#places select, [data-preset], #surprise')].map(e => Number(e.disabled)).join(''), said: document.getElementById('set-up').textContent, chords: [...document.querySelectorAll('#chart span')].slice(0, 9).map(e => e.textContent).join(' '), open: / [tim][1-5]\\.0/.test(' ' + BanjoLicks.find(l => l.id === '${JAM}').tab), parts: [...document.querySelectorAll('#places select')].map(e => e.value).join(), up: BanjoPage.set.up })`);
  await open(BASE, BLUES, 1280, 800);
  const inG = await keyed(); await choose(KEY, 'E'); const inE = await keyed(); await choose(KEY, 'G'); const again8 = await keyed();
  row(inE.off === '1'.repeat(14) && inE.said.startsWith('Key of E: no capo.') && !inE.open && inE.chords === 'E7 E7 E7 E7 A7 A7 E7 E7 B7' && inE.up === 0 && inG.off === '0'.repeat(14) && again8.off === inG.off && again8.parts === inG.parts, 'in E the menus and the buttons rest and the vamp has no open string, and back in G all is as it was', `${inE.chords}, "${inE.said.slice(0, 22)}"`);
  await guarded(false);
  await open(BASE, BLUES, 1280, 800); await b.E(LIGHT); await b.E(TAPE); await tick('count-in', false); await tick('loop', false); await tempo(60);
  await b.E('__lit.starts.length = 0'); await b.click(play(LINE)); await wait(1900); const moved8 = await choose(KEY, 'A'); await wait(2300);
  const said = await b.E(`document.getElementById('set-up').textContent`);
  // The notes are put on the clock a fifth of a second ahead, so those had gone out.
  const [written, capoed] = await b.E(`[0, 2].map(up => __tape.notes('${LINE}', BanjoSound.clock().time - 0.05, 1, up).filter(n => n.alone).map(n => ({ at: n.at, ...n.own })))`), before8 = written.filter(n => n.at < moved8), later = n => n.at > moved8 + 0.25, after8 = capoed.filter(later);
  const ups = []; for (const id of ['blues-vamp-e', 'blues-end-e']) { await b.click(play(id)); await wait(200); ups.push(await b.E('BanjoPage.set.up')); } await b.click(play(LINE)); await wait(200); ups.push(await b.E('BanjoPage.set.up')); await b.E('BanjoSound.stop()');
  row(said.startsWith('Key of A: capo at fret 2, and the 5th string up as far, to fret 7.') && before8.length > 3 && before8.every(good) && after8.length > 1 && after8.every(good) && ups.join() === '0,0,2', 'with the key changed to A as a lick plays, the page says where the capo goes, the notes from there on sound two frets up, and the vamp and the ending in E do not', `${before8.length} notes as written, then ${after8.length} two frets up, at most ${Math.max(...before8.concat(after8).map(n => Math.abs(n.off))).toFixed(1)} cents off, capo ${ups.join(' then ')}`);
  row(!written.filter(later).some(good), 'bite: measured against the notes as they are written, none after that is in tune', `${written.filter(later).filter(good).length} of ${after8.length}`);

  await guarded(true);
  // The band and the shuffle in the sound itself.
  await open(BASE, BLUES, 1280, 800); await b.E(PROBES);
  const bassAt = (up, midi) => b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${JAM}'), 60, { banjo: false, up: ${up} }).then(r => { const p = ${P}.pitchOf(r.data, r.rate, ${P}.freq(${midi}), r.t0 + 0.06, 0.08); return { off: ${P}.cents(p.hz, ${P}.freq(${midi})), match: p.match }; })`);
  const roots = [await bassAt(0, 43), await bassAt(7, 38)], astrayBass = await bassAt(0, 45);
  row(roots.every(good), 'the bass starts on G in G, and on the D under that in D', roots.map(show).join(' · '));
  row(!good(astrayBass), 'bite: measured against A, the bass in G is out', show(astrayBass));
  const swung = shuffle => b.E(`BanjoSound.render(BanjoLicks.find(l => l.id === '${LINE}'), 60, { swing: 2 }).then(r => [0, 1, 2, 3, 4, 5, 6, 7].map(k => 1000 * __m.onset(r.data, r.rate, r.t0 + 0.5 * (Math.floor(k / 2) + (k % 2) * ${shuffle}))))`);
  const long8 = await swung('2 / 3'), even8 = await swung('1 / 2');
  row(onTime(long8) && !onTime(even8), 'with the shuffle a lick’s eight notes start long and short, two to one, and looked for at even times they are not found', `each ${long8.map(x => x.toFixed(1)).join(' ')} ms late`);
  await audible(38);
  const loud = await b.E(`Promise.all([0, 7].map(up => BanjoSound.render(BanjoLicks.find(l => l.id === '${JAM}'), 180, { swing: 2, up }).then(r => __m.level(r.data, 0, r.data.length))))`);
  row(loud.every(l => l.peak < 0.98 && l.db > -50), 'and at 180 clicks a minute the jam with its band, in G and in D, is nowhere near clipping', loud.map(l => `peak ${l.peak.toFixed(2)}, ${l.db.toFixed(0)} dB`).join(' · '));

  // On a phone the chart is a line taller with some choices than with others. What is pressed under it must not move for that. Not every browser sees to it by itself, so that is off here.
  await open(BASE, BLUES, 390, 844);
  const nudge = () => b.E(`(() => {
    const on = document.documentElement.style, out = [], stay = (e, act) => { e.scrollIntoView({ block: 'center' }); const was = e.getBoundingClientRect().top; act(e); out.push(Math.round(10 * (e.getBoundingClientRect().top - was)) / 10); };
    on.overflowAnchor = 'none';
    for (const p of ['vamp', 'answer', 'melodic']) stay(document.querySelector('[data-preset="' + p + '"]'), e => e.click());
    stay(document.querySelectorAll('#places select')[4], e => { e.value = 'vamp'; e.dispatchEvent(new Event('change', { bubbles: true })); });
    stay(document.getElementById('surprise'), e => e.click());
    stay(${KEY}, e => { e.value = 'B♭'; e.dispatchEvent(new Event('change', { bubbles: true })); });
    stay(${FORM}, e => { e.value = 'turn'; e.dispatchEvent(new Event('change', { bubbles: true })); });
    on.overflowAnchor = '';
    return out;
  })()`);
  const stood8 = await nudge();
  await choose(FORM, 'plain'); await b.E('window.__by = window.scrollBy; window.scrollBy = () => {}; true'); const jumped8 = await nudge(); await b.E('window.scrollBy = window.__by; true');
  row(stood8.every(y => Math.abs(y) <= 1), 'on a phone a button or a menu of the jam stays where it is under the finger', `moved ${stood8.join(', ')} px`);
  row(jumped8.some(y => Math.abs(y) > 10), 'bite: were the page not moved along, one would jump away', `${jumped8.join(', ')} px`);
  // Whose turn it is goes over the chart when trading starts. The switch for it must stay under the finger as well, and the key beside it can be read, in every form.
  const tradedOn = () => b.E(`(async () => {
    const $ = id => document.getElementById(id), frames = n => new Promise(done => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f(); }), set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, e = $('trade'), name = $('chart-name'), card = $('jam'), room = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight), out = { moved: [], cut: 0, wide: 0, said: [] };
    document.documentElement.style.overflowAnchor = 'none';
    set($('key'), 'B♭'); $('go').click();
    for (const f of [...$('form').options]) {
      set($('form'), f.value); await frames(4); const r = document.createRange(); r.setStart(name.firstChild, 0); r.setEnd(name.firstChild, 9); if (r.getBoundingClientRect().right > name.getBoundingClientRect().right + 1) out.cut++;
      for (const on of [1, 0]) { e.scrollIntoView({ block: 'center', behavior: 'instant' }); await frames(2); const was = e.getBoundingClientRect().top; e.click(); await frames(4); out.moved.push(Math.round(10 * (e.getBoundingClientRect().top - was)) / 10); if (on) out.said.push($('turn').textContent); if ($('chart').getBoundingClientRect().right > room || $('turn').getBoundingClientRect().right > room) out.wide++; }
    }
    $('go').click(); document.documentElement.style.overflowAnchor = '';
    return out;
  })()`);
  for (const [w, h] of [[320, 700], [390, 844]]) {
    await open(BASE, BLUES, w, h); const s = await tradedOn();
    await b.E(`(() => { const s = document.createElement('style'); s.textContent = '.chart-box p { display: block !important; } #chart-name { white-space: normal !important; } #turn { display: block !important; min-height: 0 !important; }'; document.head.append(s); return true; })()`); const w8 = await tradedOn();
    row(s.moved.length === 8 && s.moved.every(y => Math.abs(y) <= 1) && !s.cut && !s.wide && s.said.every(t => /turn$/.test(t)) && w8.moved.some(y => Math.abs(y) > 10), `at ${w} wide the switch for trading stays under the finger in every form, with the chart inside the card, and would not were the words over it to wrap`, `moved ${s.moved.join(', ')} px, ${s.wide} too wide, ${s.cut} keys cut, then ${w8.moved.join(', ')} px`);
  }
  console.log(`--- ${BLUES}: the last time round ---`);
  // Bar 9 goes round alone until the button is pressed, so that an ending is two seconds away and not seven.
  const ENDING = `document.getElementById('ending')`, tabOf = id => b.E(`BanjoLicks.find(l => l.id === '${id}').tab`);
  const jamIs = () => b.E(`(() => { const $ = id => document.getElementById(id), now = BanjoSound.at(); return { tail: BanjoLicks.find(l => l.id === '${JAM}').tab.split(' | ').slice(10).join(' | '), pressed: $('last').getAttribute('aria-pressed'), off: $('last').disabled, rest: $('ending').disabled, loop: $('loop').checked, plays: BanjoSound.playing(), at: now, turn: $('turn').textContent, boxes: [...document.querySelectorAll('#chart li b')].slice(10).map(e => e.textContent).join(' ') }; })()`);
  const reaches = async (test, most = 12000) => { for (const from = Date.now(); Date.now() - from < most; await wait(20)) { const s = await jamIs(); if (test(s)) return s; } return null; };
  const roundBar = async (w, h, m, end) => { await jamming(w, h); await tick('count-in', false); await choose(ENDING, end); const was = await jamIs(); await b.click(play(JAM)); await b.click(`#lick-${JAM} .pad[data-measure="${m}"]`); await from0(); await lively(); return was; };
  // The last bass note is the 1 on count 3 of bar 12. Counted back from there, the banjo has the ending's own notes, the bass every beat, and the last chop is there too.
  const atHome = async (notes, end) => {
    const bass = who(notes, 'bass'), chop = who(notes, 'chop'), banjo = who(notes, 'banjo'), home = bass[bass.length - 1], from = home - 6 * BEAT - 0.01, own = banjo.filter(t => t > from);
    const due = await b.E(`[...new Set(BanjoTab.read(BanjoLicks.find(l => l.id === '${end}')).notes.filter(n => 'tim'.includes(n.by)).map(n => n.t))]`).then(all => all.map(t => home + BEAT * (Math.floor(t / 4) - 6 + [0, 1 / 3, 2 / 3, 5 / 6][t % 4])));
    return { from, banjo, ok: own.length === due.length && own.every((t, i) => Math.abs(t - due[i]) < 0.002) && bass.slice(-7).every((t, i) => Math.abs(t - home - BEAT * (i - 6)) < 0.002) && Math.abs(chop[chop.length - 1] - home - 0.01) < 0.002, say: `${own.length} picks, ${due.length} in the ending, the last chop ${((chop[chop.length - 1] - home) * 1000).toFixed(0)} ms after the last bass note` };
  };
  const done9 = (s, was) => Boolean(s) && !s.plays && s.tail === was.tail && s.pressed === 'false' && s.off && s.loop && !s.turn;
  for (const [w, h, end] of [[390, 844, 'blues-end-shave'], [1280, 800, 'blues-end-run']]) {
    const was = await roundBar(w, h, 8, end), rest = jam(5000); await wait(300); await b.click('#last');
    const mid = await reaches(s => s.turn, 1000) || await jamIs(), { frames, notes } = await rest, home = await atHome(notes, end), on = frames.filter(f => f.count.length === 1 && f.count[0] >= 72);
    const wrong = on.filter(f => { const bar = Math.floor(f.count[0] / 8), beat = Math.floor(f.count[0] % 8 / 2) + 1; return f.wait || f.now.join() !== String(bar) || f.next.join() !== (beat === 4 && bar < 11 ? String(bar + 1) : ''); });
    row(mid.tail === await tabOf(end) && mid.pressed === 'true' && mid.boxes === '1 5 1' && mid.turn === 'Ending at bar 11' && was.off, `at ${w} wide “Last time round” puts the chosen ending in bars 11 and 12 of the tab and the chart, and the words say where it comes`, `${mid.boxes}, "${mid.turn}"`);
    row(home.ok && done9(await reaches(s => !s.plays, 3000), was), 'the jam goes on out of the bar that went round, the banjo plays the ending, the band stops with it on count 3 of bar 12 with Loop on, and then the chorus that was chosen is back', home.say);
    row(on.length > 60 && wrong.length <= 0.02 * on.length && on.filter(f => f.clear).length >= 0.9 * on.length, 'the box that is heard is lit through the ending, none comes after the last one, and the light is clear of the chart', `${on.length} frames, ${wrong.length} wrong${wrong.slice(0, 2).map(f => ` (count ${f.count}: box ${f.now}, next ${f.next})`).join('')}, ${on.filter(f => f.clear).length} clear`);
  }
  // In the reader's turn: bars 9 and 10 stay theirs, and the banjo has the ending. Pressed once more in the ending, it is not called off.
  let was8 = await roundBar(1280, 800, 8, 'blues-end-down'); await b.click('#trade');
  await reaches(s => s.turn === 'The banjo’s turn'); await reaches(s => s.turn === 'Your turn');
  const out8 = jam(5000); await b.click('#last'); const pressed8 = await b.E('BanjoSound.clock().time'), words8 = (await reaches(s => s.turn !== 'Your turn', 1000))?.turn; await reaches(s => s.at >= 164); await b.click('#last'); const held8 = await jamIs();
  const { frames: f8, notes: n8 } = await out8, home8 = await atHome(n8, 'blues-end-down'), ten8 = f8.filter(f => f.count.length === 1 && f.count[0] >= 72 && f.count[0] < 80), end8 = f8.filter(f => f.count.length === 1 && f.count[0] >= 80);
  row(words8 === 'Yours, then out' && home8.ok && !home8.banjo.some(t => t > pressed8 + 0.25 && t < home8.from) && ten8.length > 10 && end8.length > 30 && ten8.filter(f => !f.wait).length < 3 && end8.filter(f => f.wait).length < 3 && held8.pressed === 'true' && held8.turn === 'The ending' && done9(await reaches(s => !s.plays, 3000), was8), 'pressed in the reader’s turn, their bars stay silent with an outline, the banjo comes back for the ending with its light, and a press in the ending changes nothing', `"${words8}", then "${held8.turn}", ${home8.say}`);
  // Too late for this time round. No frame is drawn here until bar 3, as on a phone that was put away.
  was8 = await roundBar(1280, 800, 11, 'blues-end-up'); await reaches(s => s.at >= 176); await from0(); await b.click('#last');
  const wait8 = await reaches(s => s.turn, 1000) || await jamIs(); await b.E(`(() => { const held = [], own = window.requestAnimationFrame; window.requestAnimationFrame = f => held.push(f); window.__frames = () => { window.requestAnimationFrame = own; held.forEach(f => own(f)); return held.length; }; return true; })()`);
  const again9 = await reaches(s => s.at >= 32 && s.at < 100), held9 = await b.E('__frames()'), late8 = await reaches(s => s.pressed === 'true' && s.turn !== wait8.turn, 1000), lapse = await reaches(s => !s.plays);
  const round8 = await b.E('__jam.notes.slice()'), home9 = await atHome(round8, 'blues-end-up');
  row(wait8.turn === 'One more first' && wait8.tail === was8.tail && again9?.tail === was8.tail && held9 > 0 && late8?.turn === 'Ending at bar 11' && late8.tail === await tabOf('blues-end-up') && home9.ok && who(round8, 'bass').length >= 47 && done9(lapse, was8), 'pressed in bar 12 the jam goes round once more and then ends, though the page drew nothing as it came round', `"${wait8.turn}", then "${late8?.turn}", ${who(round8, 'bass').length} beats, ${home9.say}`);
  // Called off, kept through another choice, and given up for another tab and for E.
  was8 = await roundBar(1280, 800, 8, 'blues-end-down'); await tick('follow', false); await b.click('#last'); await b.click('#last'); const calledOff = await jamIs(); await wait(3500); const goesOn = await jamIs();
  row(calledOff.tail === was8.tail && calledOff.pressed === 'false' && goesOn.plays === JAM && goesOn.at >= 128 && goesOn.at < 144, 'pressed a second time it is called off, and the bar that was chosen goes on round', `at ${goesOn.at?.toFixed(0)}`);
  await b.click('#last'); await push('[data-preset="melodic"]'); const kept9 = await jamIs(); await choose(ENDING, 'blues-end-run'); const other9 = await jamIs(); await b.click(play('blues-ss-call')); const left9 = await jamIs();
  await b.click(play(JAM)); await wait(100); await b.click('#last'); await choose(KEY, 'E'); const inE9 = await jamIs(), last9 = await b.E('Boolean(BanjoPage.set.last || BanjoPage.set.again)'); await choose(KEY, 'G'); const back9 = await jamIs(); await b.E('BanjoSound.stop(); true');
  row(kept9.tail === await tabOf('blues-end-down') && other9.tail === await tabOf('blues-end-run') && left9.plays === 'blues-ss-call' && left9.pressed === 'false' && left9.off && ![kept9.tail, other9.tail, was8.tail].includes(left9.tail), 'another chorus keeps the ending, another ending takes its place, and Play on another tab gives it up', `${left9.plays}, pressed ${left9.pressed}`);
  row(inE9.off && inE9.rest && inE9.pressed === 'false' && !last9 && inE9.plays === JAM && !back9.off && !back9.rest && back9.pressed === 'false', 'in E the button and its menu rest and the last time round is called off, and back in G they are there again', `${inE9.boxes}, ${inE9.off}, ${back9.off}`);
  // Any of the four, by chance.
  await choose(ENDING, ''); await b.click(play(JAM));
  const drawn9 = await b.E(`[...Array(40)].map(() => { const e = document.getElementById('last'), l = BanjoLicks.find(x => x.id === '${JAM}'); e.click(); const t = l.tab.split(' | ').slice(10).join(' | '); e.click(); return BanjoLicks.findIndex(x => x.job === 'ending' && x.tab === t); })`);
  row(new Set(drawn9).size === 4 && !drawn9.includes(-1) && drawn9.every((x, i) => x !== drawn9[i - 1]) && await b.E(`[...${ENDING}.options].map(o => o.textContent)[0]`) === 'Any of the four', 'with none chosen each of the four endings comes up, and never one twice in a row', drawn9.slice(0, 12).join(' '));
  // Bite: a player that is never told goes on round.
  await roundBar(1280, 800, 8, 'blues-end-down'); await b.E(`Object.defineProperty(BanjoPage.set, 'last', { get: () => false, set() {} }); true`); await b.click('#last'); const deaf9 = await reaches(s => !s.plays, 5000);
  row(deaf9 === null, 'bite: a player that is never told it is the last time goes on', 'still playing after five seconds'); await b.E('BanjoSound.stop(); true');
  // The button takes the focus with the page scrolled on, and the page stays. With the room kept for what is under the chart it would not.
  await open(BASE, BLUES, 390, 844); await b.click('#go');
  const focusMoves = () => b.E(`(() => { const e = document.getElementById('last'); e.blur(); scrollTo({ top: document.getElementById('lick-${JAM}').getBoundingClientRect().top + scrollY, behavior: 'instant' }); const was = scrollY; e.focus(); return [document.activeElement === e, Math.round(scrollY - was)].join(); })()`);
  await tick('follow', false); const still9 = await focusMoves(); await b.E(`document.getElementById('last').style.scrollMarginTop = 'calc(var(--chart) + 8px)'; true`); const moved9 = await focusMoves(); await b.E('BanjoSound.stop(); true');
  row(still9 === 'true,0' && moved9 !== still9, 'the button over the chart takes the focus and the page stays where it is, and would not with the room that is kept under the chart', `${still9}, then ${moved9}`);
  // Every word that can stand over the chart, beside the button: nothing past the edge, nothing on top of another, the line as tall as it was, and the key to be read.
  const lineUp = () => b.E(`(() => { const $ = id => document.getElementById(id), z = e => e.getBoundingClientRect(), p = $('last').parentElement, set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, ink = (e, n) => { const r = document.createRange(); r.setStart(e.firstChild, 0); r.setEnd(e.firstChild, n); return z(r); }, bad = [], high = new Set();
    for (const f of ['plain', 'turn']) for (const words of ['', 'Your turn', 'The banjo’s turn', 'One more first', 'Ending at bar 11', 'Yours, then out', 'The ending']) for (const on of ['false', 'true']) {
      set($('form'), f); set($('key'), 'B♭'); $('turn').textContent = words; $('last').setAttribute('aria-pressed', on); high.add(Math.round(z(p).height));
      const key = ink($('chart-name'), 9), turn = words && ink($('turn'), words.length), edge = z($('last'));
      if (edge.right > z(p).right + 1 || key.right > z($('chart-name')).right + 1 || (turn && (turn.right > edge.left || (turn.top < key.bottom - 2 && turn.left < key.right)))) bad.push(f + ' "' + words + '"');
    }
    return { bad, high: [...high] }; })()`);
  for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    await open(BASE, BLUES, w, h); const s = await lineUp(); await b.E(`(() => { const s = document.createElement('style'); s.textContent = '.chart-box p { display: flex !important; }'; document.head.append(s); return true; })()`); const flat = await lineUp();
    row(!s.bad.length && s.high.length === 1 && (w > 320 || flat.bad.length > 0), `at ${w} wide the key, every word for the turn and the button are side by side over the chart with none cut off, always as tall` + (w > 320 ? '' : ', and on one line they would not be'), `${s.high.join(', ')} px, ${s.bad[0] || 'none cut'}; on one line ${flat.bad.length}`);
  }

  // What takes the focus from below stops under the chart, and not behind it. The chart is at the top of the screen then, and here it is the tallest that there is.
  const behindIt = () => b.E(`(() => {
    const chart = document.querySelector('.chart-box'), set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, ways = [];
    document.querySelector('[data-preset="answer"]').click(); document.getElementById('turn').textContent = 'The banjo’s turn';
    for (const f of [...${FORM}.options]) for (const k of [...${KEY}.options]) { set(${FORM}, f.value); set(${KEY}, k.value); ways.push([chart.offsetHeight, f.value, k.value]); }
    const [px, f, k] = ways.reduce((a, b) => (b[0] > a[0] ? b : a)); set(${FORM}, f); set(${KEY}, k);
    return new Promise(done => requestAnimationFrame(() => setTimeout(() => {
      const all = [...document.querySelectorAll('.round :is(select, button, input)')].filter(e => !chart.contains(e)), behind = () => all.filter(e => { scrollTo(0, document.getElementById('lick-${JAM}').getBoundingClientRect().bottom + scrollY); e.scrollIntoView({ block: 'nearest' }); return e.getBoundingClientRect().top < chart.getBoundingClientRect().bottom; }).length;
      const out = { px, what: f + ' in ' + k, of: all.length, now: behind() }; all.forEach(e => { e.style.scrollMarginTop = '0px'; }); out.without = behind(); done(out);
    })));
  })()`);
  for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    await open(BASE, BLUES, w, h); const s = await behindIt();
    row(s.now === 0 && s.without > 10, `at ${w} wide what is scrolled just into view from below stops under the tallest chart, and without the room left for it would be behind it`, `${s.px} px with ${s.what}: ${s.now} of ${s.of} behind it, then ${s.without}`);
  }
  await open(BASE, BLUES, 390, 844);
  const lucky = await b.E(`(() => { const lick = BanjoLicks.find(l => l.id === '${JAM}'), tabs = new Set(), said = []; for (let i = 0; i < 40; i++) { document.getElementById('surprise').click(); tabs.add(lick.tab); said.push(BanjoTab.check(lick).length || [...document.querySelectorAll('#places select')].some(e => !BanjoLicks.find(l => l.id === e.value))); } return { tabs: tabs.size, bad: said.filter(Boolean).length }; })()`);
  row(lucky.tabs > 30 && !lucky.bad, 'Surprise me gives six licks each time, and hardly ever the same six', `${lucky.tabs} different of 40, ${lucky.bad} bad`);
  const refused = await b.E(`(() => { const lick = BanjoLicks.find(l => l.id === '${JAM}'), all = () => [lick.tab, document.querySelector('#lick-${JAM} pre').textContent].join(), was = all(); return [BanjoPage.change(lick, { tab: lick.tab.replace(/^\\S+/, 't1.0 t1.0') }), all() === was].join(); })()`);
  row(refused === 'false,true', 'a chorus that breaks a rule is refused, and the tab stays as it was', refused);

  console.log("--- the reader's own marks, and the practice page ---");
  {
  const KEY = 'banjo.v1', mine = (id, s) => `#lick-${id} ${s}`, CLEAN = '.mine .btn:not(.star)', said = id => b.E(`(() => { const e = document.querySelector('${mine(id, '.mine-said')}'); return e.hidden ? '' : e.firstChild.textContent; })()`);
  const wrote = () => b.E(`JSON.parse(localStorage.getItem('${KEY}') || '{}')`), day = await b.E('BanjoMine.today()');
  const hit = async s => { await b.E(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({ block: 'center', behavior: 'instant' })`); await wait(60); await b.click(s); await wait(60); };
  await b.E(`localStorage.removeItem('${KEY}')`);
  for (const [path] of PAGES) for (const [w, h] of [[320, 700], [390, 844], [1280, 800]]) {
    await open(BASE, path, w, h);
    const m = await b.E(`(() => {
      const rows = [...document.querySelectorAll('.mine')], box = e => e.getBoundingClientRect();
      const fits = r => { const card = box(r.closest('.card')), all = [...r.children].map(box); return all.length === 3 && all.every(x => x.left >= card.left && x.right <= card.right) && (innerWidth < 360 || all.every(x => Math.abs(x.top + x.bottom - all[0].top - all[0].bottom) < 2)); };
      return { rows: rows.length, want: BanjoLicks.filter(l => !l.joined).length, joined: document.querySelectorAll('#lick-blues-jam .mine').length, fits: rows.filter(fits).length, lines: document.querySelectorAll('.mine-said:not([hidden])').length };
    })()`);
    row(m.rows === m.want && m.fits === m.rows && !m.joined && !m.lines, `${path} at ${w}: Favorite, Clean at and Mastered are under every tab, inside its card${w < 360 ? '' : ' and on one line'}, and nothing is marked yet`, `${m.fits} of ${m.want}`);
    if (w === 390 && path === PAGE) {
      // Bite: with the star's word put back, the three no longer fit on a phone's line.
      const wordy = await b.E(`(() => { const s = document.createElement('style'); s.textContent = '.star-word { display: inline !important; }'; document.head.append(s); const n = [...document.querySelectorAll('.mine')].filter(r => r.lastChild.getBoundingClientRect().top > r.firstChild.getBoundingClientRect().bottom).length; s.remove(); return n; })()`);
      row(wordy === m.rows, 'bite: with the word beside the star they are caught on two lines', `${wordy} of ${m.rows}`);
    }
  }
  const SONG = 'brk-red-river-break', COPY = 'hub-slide', FROM = 'move-slide';
  await open(BASE, SONGS, 1280, 800);
  await hit(mine(SONG, '.btns .speed button:last-child')); await hit(mine(SONG, '.btns .speed button:last-child'));
  const labels = () => b.E(`[...new Set([...document.querySelectorAll('${CLEAN}')].map(e => e.textContent))].join()`);
  const twice = await labels();
  await b.E(`(() => { const r = document.getElementById('tempo'); r.value = '84'; r.dispatchEvent(new Event('input')); return true; })()`); await wait(50);
  row(twice === 'Clean at 68' && await labels() === 'Clean at 84', 'every “Clean at” says the speed the page is at, from + and from the slider', `${twice}, ${await labels()}`);
  const where = () => b.E(`Math.round(document.querySelector('${mine(SONG, CLEAN)}').getBoundingClientRect().top)`);
  await b.E(`document.querySelector('${mine(SONG, CLEAN)}').scrollIntoView({ block: 'center', behavior: 'instant' })`); await wait(60);
  const stoodAt = await where(); await b.click(mine(SONG, CLEAN)); await wait(60);
  row(await where() === stoodAt && await said(SONG) === 'Best 84 · last played today' && JSON.stringify(await wrote()) === JSON.stringify({ [SONG]: { best: 84, last: day } }), 'a clean run is kept with its speed and day, and the button stays under the finger', await said(SONG));
  await hit(mine(SONG, '.btns .speed button:first-child')); await hit(mine(SONG, CLEAN));
  const slower = await said(SONG);
  for (let i = 0; i < 3; i++) await hit(mine(SONG, '.btns .speed button:last-child'));
  await hit(mine(SONG, CLEAN)); const faster = await said(SONG);
  await hit(mine(SONG, '.undo'));
  row(slower.startsWith('Best 84') && faster.startsWith('Best 92') && (await said(SONG)).startsWith('Best 84') && await b.E(`document.activeElement === document.querySelector('${mine(SONG, CLEAN)}') && document.querySelector('${mine(SONG, '.undo')}').hidden`), 'a slower run keeps the best, a faster one raises it, and Undo takes that back and leaves the keyboard on the button', [slower, faster, await said(SONG)].join(' · '));
  await hit(mine(SONG, '.star')); await hit(mine(SONG, '.mine input'));
  await b.click(mine(SONG, '.btns .btn')); await wait(300); await hit(mine(SONG, '.star')); await hit(mine(SONG, '.star'));
  row((await b.E('BanjoSound.playing()')) === SONG, 'a mark made while a tab plays does not stop it'); await b.E('BanjoSound.stop()');
  // Another tab of the browser marks something, and this one is told.
  await b.E(`(() => { const m = JSON.parse(localStorage.getItem('${KEY}')); m['brk-red-river-single'] = { fav: true }; const text = JSON.stringify(m); localStorage.setItem('${KEY}', text); dispatchEvent(new StorageEvent('storage', { key: '${KEY}', newValue: text })); return true; })()`);
  row(await b.E(`document.querySelector('${mine('brk-red-river-single', '.star')}').getAttribute('aria-pressed')`) === 'true', 'a mark made in another tab of the browser shows here');
  await open(BASE, HUB, 390, 844); await hit(mine(COPY, '.star')); await hit(mine(COPY, CLEAN));
  await open(BASE, PAGE, 390, 844);
  row(await said(FROM) === 'Best 60 · last played today' && await b.E(`document.querySelector('${mine(FROM, '.star')}').getAttribute('aria-pressed')`) === 'true' && !(COPY in await wrote()), "a mark on the front page's copy is on the tab it is a copy of", await said(FROM));
  await open(BASE, SONGS, 390, 844);
  row(await b.E(`(() => { const e = document.querySelector('#lick-${SONG}'); return e.querySelector('.star').getAttribute('aria-pressed') + e.querySelector('.star span').textContent + e.querySelector('.mine input').checked; })()`) === 'true★true', 'all three are still there when the page is opened again');
  await b.E(`(() => { const m = JSON.parse(localStorage.getItem('${KEY}')); m['roll-lick'] = { best: 100, last: '2020-01-01' }; localStorage.setItem('${KEY}', JSON.stringify(m)); return true; })()`);
  const sheet = () => b.E(`(() => {
    const text = id => document.getElementById(id).innerText, css = (e, p) => getComputedStyle(e)[p], card = css(document.querySelector('.card'), 'backgroundColor');
    const coarse = matchMedia('(pointer: coarse)').matches ? 44 : 24;
    return { total: text('total'), trouble: text('trouble'), working: [...document.querySelectorAll('#working a')].map(a => a.textContent), favorites: [...document.querySelectorAll('#favorites h3, #favorites a')].map(a => a.textContent), mastered: [...document.querySelectorAll('#mastered a')].map(a => a.textContent),
      cells: [...document.querySelectorAll('#places tbody tr')].map(r => [...r.cells].map(c => c.textContent)), wide: document.documentElement.scrollWidth - innerWidth, table: (e => e.scrollWidth - e.clientWidth)(document.querySelector('.wide')),
      small: [...document.querySelectorAll('main a, .back-link')].filter(a => a.offsetHeight < coarse || a.offsetWidth < 24).length, links: [...document.querySelectorAll('main a')].map(a => a.href),
      ink: [['#working .small', card], ['#working a', card], ['#favorites h3', card], ['#places td a', card], ['#places thead th', card], ['#total', css(document.body, 'backgroundColor')], ['.lede', css(document.body, 'backgroundColor')]].map(([s, g]) => [s, css(document.querySelector(s), 'color'), g]) };
  })()`);
  let p;
  for (const scheme of ['light', 'dark']) {
    await b.S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    for (const [w, h] of scheme === 'light' ? [[320, 700], [390, 844], [1280, 800]] : [[390, 844]]) {
      await open(BASE, PRACTICE, w, h); p = await sheet();
      row(p.wide <= 0 && p.table <= 0 && !p.small && p.links.length > 20, `the practice page at ${w} (${scheme}): nothing is too wide, and every link is big enough to press`, `${p.links.length} links, ${p.small} small, table ${p.table} px over`);
      row(p.ink.every(([, a, g]) => contrast(a, g) >= 4.5), 'and its text is at least 4.5:1', p.ink.map(([s, a, g]) => `${s} ${contrast(a, g).toFixed(1)}`).join(', '));
      await b.screenshot(`${OUT}/practice-${w}-${scheme}.png`);
    }
  }
  await b.S('Emulation.setEmulatedMedia', { features: [] });
  const title = async (path, id) => { await open(BASE, path, 1280, 800); return b.E(`BanjoLicks.find(l => l.id === '${id}').title`); };
  const red = await title(SONGS, SONG), red2 = await title(SONGS, 'brk-red-river-single'), slide = await title(PAGE, FROM), roll = await title(PAGE, 'roll-lick');
  row(p.total === 'You have played 3 of 232 tabs and mastered 1.' && !p.trouble && p.working.join() === [roll, slide].join() && p.mastered.join() === red && p.favorites.join() === ['Rolls, scales and drills', slide, 'Whole breaks', red, red2].join(), 'it lists what was marked: the one left longest first, and the favorites by place', `${p.total} ${p.working.join(', ')} · ${p.favorites.join(', ')}`);
  row(p.cells.length === 9 && p.cells[7].join() === 'Whole breaks,1 of 17,0 of 15,0 of 15', 'and the table counts it once, under its place and style', p.cells[7].join(', '));
  const astray = await b.E(`Promise.all(${JSON.stringify(p.links)}.map(u => fetch(u).then(r => r.text()).then(t => (t.includes('data-lick="' + u.split('#lick-')[1] + '"') ? '' : u)))).then(all => all.filter(Boolean))`);
  row(!astray.length, `all ${p.links.length} links go to a page that has the tab`, astray.join(', '));
  await open(BASE, PRACTICE, 390, 844); await hit('#working a'); await wait(400);
  for (let i = 0; i < 60 && !await b.E('document.documentElement.dataset.ready === "1"').catch(() => false); i++) await wait(100);
  const landing = await b.E(`(() => { const r = document.querySelector('#lick-roll-lick').getBoundingClientRect(); return { hash: location.hash, top: Math.round(r.top) }; })()`);
  row(landing.hash === '#lick-roll-lick' && landing.top > -4 && landing.top < 400, 'a press on one opens its page at that tab', JSON.stringify(landing));
  // One page's tabs that do not load would make every count too low, so the page has to say so. And a browser that refuses storage is told of.
  await b.S('Network.enable'); await b.S('Network.setBlockedURLs', { urls: ['*/banjo/songs/licks.js*'] });
  await open(BASE, PRACTICE, 390, 844); p = await sheet();
  row(p.trouble.startsWith('Some of the tabs did not load'), 'with one page’s tabs missing it says that its counts are not complete', p.trouble);
  await b.S('Network.setBlockedURLs', { urls: [] });
  await b.E(`localStorage.removeItem('${KEY}')`);
  const shut = await b.S('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window,'localStorage',{get(){throw new Error('refused')}})" });
  await open(BASE, PAGE, 390, 844); await hit(mine(FROM, '.star'));
  const told = await said(FROM), pressed2 = await b.E(`document.querySelector('${mine(FROM, '.star')}').getAttribute('aria-pressed')`);
  await open(BASE, PRACTICE, 390, 844); p = await b.E(`document.getElementById('trouble').textContent`);
  row(pressed2 === 'true' && told.startsWith('This browser is not keeping marks.') && p === told, 'where storage is refused the buttons still work, and both pages say that nothing is kept', told);
  await b.S('Page.removeScriptToEvaluateOnNewDocument', { identifier: shut.identifier });
  }

  row(b.errors.length === 0, 'no script error in the whole run', b.errors.map(e => e.exception?.description || e.text).join(' | ').slice(0, 400));

  if (STRICT) {
    console.log(`--- under the site's content policy, from ${STRICT} ---`);
    // What the policy refused is listed inside each page, so it is read before the page is left.
    const refused = [];
    for (const [path] of PAGES) {
      row(await open(STRICT, path, 390, 844), `${path} loaded and drew`);
      const policy = await b.E(`fetch(location.href).then(r => r.headers.get('content-security-policy') || '')`);
      row(/script-src 'self'/.test(policy) && /font-src 'self'/.test(policy) && /connect-src 'self'/.test(policy), 'the server sent the three limits', policy.slice(0, 120));
      const m = await measure(), first = await b.E('BanjoLicks[0].id');
      // The font is judged on the dev server above, not here: server.js serves no font files (its list of allowed types has none), so here the tab is in the fallback face.
      row(m.tabs.length === m.licks && m.problems === 0, 'every tab is drawn', `${m.tabs.length} of ${m.licks}`);
      await b.click(play(first)); await wait(500);
      s = await look(first);
      const lit = await b.E(`[...document.querySelectorAll('.lit')].map(e => e.getBoundingClientRect().width > 0).join()`);
      row(s.playing === first && s.clock && s.clock.state === 'running' && lit === 'false,true', 'Play starts the sound, and the outline waits for the count-in to end', JSON.stringify(s.clock));
      await b.click(play(first));
      refused.push(...await b.E('window.__csp'));
    }
    await open(STRICT, PRACTICE, 390, 844);
    row(await b.E(`document.querySelectorAll('#places tbody tr').length`) === 9, `${PRACTICE} loaded and drew`);
    refused.push(...await b.E('window.__csp'));
    row(refused.length === 0 && b.errors.length === 0, 'nothing on any page was refused by the policy', refused.join(', '));
    // Bite: the policy is live, so an inline script is refused and reported.
    await b.E(`(() => { const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.head.appendChild(s); return true; })()`);
    await wait(100);
    const after = await b.E('({ ran: window.__inline === 1, csp: window.__csp })');
    row(!after.ran && after.csp.length === 1, 'bite: an inline script is refused and reported', after.csp.join(', '));
  } else {
    console.log('--- content policy: SKIPPED, no third address given ---');
  }
} catch (e) {
  row(false, 'the check ran to the end', e.message.slice(0, 600));
} finally {
  await b.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
