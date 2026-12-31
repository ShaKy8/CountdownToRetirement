const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');

test('Countdown margin figures require enough horizontal and vertical room', () => {
  const css = fs.readFileSync(path.join(root, 'countdown/styles.css'), 'utf8');
  const rule = css.match(/@media \(max-width: (\d+)px\), \(max-height: (\d+)px\)\s*\{\s*\.sky-arc-container,\s*\.trail-container\s*\{\s*display: none;/);
  assert.ok(rule, 'both decorative figures share the geometry-based visibility rule');
  const minWidth = Number(rule[1]) + 1, minHeight = Number(rule[2]) + 1;
  const value = (selector, property) => {
    const block = css.match(new RegExp('(?:^|\\n)' + selector.replaceAll('.', '\\.') + '\\s*\\{([^}]+)'))[1];
    return Number(block.match(new RegExp(property + ': ([0-9.]+)px'))[1]);
  };
  const mainWidth = value('.container', 'max-width');
  const trailWidth = value('.trail', 'width');
  const trailEdge = value('.trail-container', 'left');
  const arcWidth = value('.sky-arc', 'width');
  const arcEdge = value('.sky-arc-container', 'right');
  const margin = (minWidth - mainWidth) / 2;
  assert.ok(margin >= trailEdge + trailWidth * 1.03 + 16, 'trail plus hover scale has a clear gutter');
  assert.ok(margin >= arcEdge + arcWidth * 1.05 + 16, 'arc plus hover scale has a clear gutter');
  for (const width of [320, 500, 1024, 1180, 1280, 1439]) assert.ok(width < minWidth);
  assert.ok(minHeight >= 600, 'short landscape windows do not clip the vertical trail');
  const html = fs.readFileSync(path.join(root, 'countdown/index.html'), 'utf8');
  assert.match(html, /id="milestones" role="list"/, 'primary milestone content remains available at every width');
});

test('The year review opens on the finished year through January, then on the new one', () => {
  const { reviewYear } = require('../countdown/journal.js');
  const opens = (year, month, day) => reviewYear(new Date(year, month - 1, day));
  assert.equal(opens(2026, 12, 31), 2026);
  assert.equal(opens(2027, 1, 1), 2026);
  assert.equal(opens(2027, 1, 31), 2026);
  assert.equal(opens(2027, 2, 1), 2027);
});

test('The year review counts every day since retirement, as the clock does, up to the end of its year', () => {
  const calc = require('../countdown/calc.js'), { yearStats } = require('../countdown/journal.js');
  const on = (year, ...today) => yearStats({}, year, new Date(...today), calc, new Date(calc.DEFAULT_RETIREMENT_ISO));
  const days = (...at) => on(...at).retiredDays;
  assert.equal(days(2026, 2026, 11, 30), 306);
  assert.equal(days(2026, 2027, 0, 1), 307);
  assert.equal(days(2026, 2027, 1, 1), 307);
  assert.equal(days(2027, 2027, 1, 1), 339);
  assert.equal(days(2027, 2028, 1, 1), 672);
  // The weekday counts too, through each year's last day and from its first: January 1, 2027 is a Friday.
  assert.deepEqual([2026, 2027].map((year) => on(year, 2027, 0, 1).alarms), [219, 1]);
});

test('The last slide lists what is booked on the year the review opens on, and says "See you in 2027." only until 2027', () => {
  const calc = require('../countdown/calc.js'), J = require('../countdown/journal.js');
  const source = fs.readFileSync(path.join(root, 'year/year.js'), 'utf8'), from = source.indexOf('function booked(');
  const booked = new Function('YEAR', 'LAST', 'TODAY', 'J', '$', 'h', 'plural', `return ${source.slice(from, source.indexOf('\n}\n', from) + 2)}`);
  const el = (text) => ({ textContent: text, items: [], append(...more) { this.items.push(...more); } });
  const stats = { trips: [{ place: 'Somewhere', when: 'Feb 16, 2027', date: '2027-02-16' }] };
  // The page's own function, run with only the elements it writes to.
  const slide = (year, ...date) => {
    const today = new Date(...date), page = { 'n-list': el(''), 'next-title': el(''), 'n-end': el('') };
    booked(year, today.getFullYear(), today, J, (id) => page[id], (tag, cls, text) => el(text), (n) => `${n} days`)(
      J.yearStats(stats, year, today, calc, new Date(calc.DEFAULT_RETIREMENT_ISO)));
    return [page['n-list'].items.length, page['next-title'].textContent, page['n-end'].textContent];
  };
  assert.deepEqual(slide(2026, 2026, 11, 31), [1, 'Already booked', 'See you in 2027.']);
  assert.deepEqual(slide(2026, 2027, 0, 1), [1, 'Already booked', '']);
  assert.deepEqual(slide(2026, 2027, 0, 31), [1, 'Already booked', '']);
  assert.deepEqual(slide(2027, 2027, 0, 31), [1, 'Already booked', 'The rest of the year is still being written.']);
  assert.deepEqual(slide(2026, 2027, 1, 1), [0, 'On to 2027', '']);
});

test('A failed ELSEWHERE sentence logs the reason with nothing secret, and visitors get only a short code', async (t) => {
  const before = process.env.ANTHROPIC_API_KEY, key = process.env.ANTHROPIC_API_KEY = 'made-up-key';
  t.after(() => { if (before === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = before; });
  const { handler } = await import('../lambda/index.mjs?refusal');   // its own copy, so its own hourly budget
  const warn = t.mock.method(console, 'warn', () => {});
  let reply;
  t.mock.method(globalThis, 'fetch', async () => reply());
  const q = Buffer.from(JSON.stringify({ here: 'Here', rows: [{ name: 'There', delta: 5 }] })).toString('base64url');
  const ask = async (answer) => {
    reply = answer;
    warn.mock.resetCalls();
    const { body } = await handler({ rawPath: '/weather/api/elsewhere', rawQueryString: `q=${q}` });
    return [JSON.parse(body), ...warn.mock.calls.map((call) => JSON.parse(call.arguments[0]))];
  };
  // 401 is an expired key. Only a 400 was logged at first, so that one left no trace.
  assert.deepEqual(await ask(() => Response.json({
    error: { message: `Key ${key} has expired. Authorization: Bearer abc.def` }, request_id: 'req_abcdef' }, { status: 401 })), [
    { text: null, why: 'upstream 401' },
    { metric: 'elsewhere_upstream_error', status: 401, request_id: 'req_abcdef', detail: 'Key [redacted] has expired. [redacted]' }]);
  // No answer at all: unlogged, it looked the same as nobody opening the page.
  assert.deepEqual(await ask(() => { throw new DOMException('This operation was aborted', 'AbortError'); }), [
    { text: null, why: 'timeout' }, { metric: 'elsewhere_upstream_error', status: 'timeout', detail: 'AbortError' }]);
  assert.deepEqual(await ask(() => { throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } }); }), [
    { text: null, why: 'error' }, { metric: 'elsewhere_upstream_error', status: 'error', detail: 'ENOTFOUND' }]);
});

/** The real weather service with a stand-in network: `answer(url)` returns the JSON sent back, or throws. */
async function weatherService(t, copy, answer) {
  const { handler } = await import(`../lambda/index.mjs?${copy}`);   // its own copy, so its own memory
  const disk = require('node:fs/promises'), asked = [];
  t.mock.method(disk, 'stat', async () => { throw new Error('nothing kept'); });   // made-up answers must not
  t.mock.method(disk, 'writeFile', async () => {});                                // outlive the test in /tmp
  for (const level of ['warn', 'error']) t.mock.method(console, level, () => {});
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(String(url)); return Response.json(answer(String(url))); });
  const get = async (route, query) => {
    const { statusCode, body } = await handler({ rawPath: `/weather/api/${route}`, rawQueryString: query });
    return { status: statusCode, ...JSON.parse(body) };
  };
  return { get, asked };
}

test('An aircraft radius is a whole number, so a fraction cannot ask the volunteer feeds again', async (t) => {
  const { get, asked } = await weatherService(t, 'radius', () => ({ ac: [] }));
  for (const dist of ['40.2', '39.8', '40']) await get('aircraft', `lat=40&lon=-100&dist=${dist}`);
  assert.deepEqual(asked.map((url) => url.split('/').at(-1)), ['40', '40'], 'the two feeds, once each');
});

test('A place search longer than any place name finds nothing, and is never sent on', async (t) => {
  const { get, asked } = await weatherService(t, 'search', () => ({ results: [{ name: 'Somewhere' }] }));
  const found = async (letters) => (await get('geocode', `q=${'x'.repeat(letters)}`)).results.length;
  assert.deepEqual([await found(100), await found(101), asked.length], [1, 0, 1]);
});

test('A weather.gov that stops answering costs one 8-second limit, and reads as a failure, not "no station"', async (t) => {
  let now = 1e12, limit;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(AbortSignal, 'timeout', (ms) => { limit = ms; });
  const { get } = await weatherService(t, 'stations', (url) => {
    if (url.endsWith('/stations')) return { features: ['KAAA', 'KBBB', 'KCCC'].map((id, i) => ({
      properties: { stationIdentifier: id, name: id }, geometry: { coordinates: [-100 + i / 10, 40] } })) };
    if (url.endsWith('KAAA/observations/latest')) { now += 3000; return { properties: { temperature: { value: null } } }; }
    now += limit;   // hangs for whatever it was given
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  });
  const { status } = await get('observations', 'lat=40&lon=-100');
  assert.deepEqual([status, now - 1e12], [502, 8000]);
});

test('A record belongs to its own date, and the normal still averages the week around it', async (t) => {
  const time = Array.from({ length: 1095 }, (_, i) => new Date(Date.UTC(2001, 0, 1 + i)).toISOString().slice(0, 10));
  const every = (v) => time.map(() => v);
  const { get } = await weatherService(t, 'records', () => ({ daily: { time,
    temperature_2m_max: time.map((day) => (day === '2002-07-06' ? 110 : 70)),
    temperature_2m_min: every(50), temperature_2m_mean: every(60), precipitation_sum: every(0) } }));
  const { doy } = await get('climate', 'lat=40&lon=-100');
  const FEB_29 = 59, JUL_5 = 186, JUL_6 = 187;
  assert.deepEqual([doy[JUL_6].recordHigh, doy[JUL_6].recordHighYear], [110, 2002]);
  assert.deepEqual([doy[JUL_5].recordHigh, doy[JUL_5].normalHigh], [70, 71.9]);
  assert.equal(doy[FEB_29].recordHigh, 70, 'no leap year in these three: from the week, never null');
});

test('S3 404 plan is conditional, preserves routing, supports rollback and never broadens access', () => {
  const result = spawnSync('python3', ['-B', 'tests/site-404.test.py'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
