/*
 * The gate on publishing the banjo section:
 *     node --test banjo/tests/played.test.cjs
 *
 * Every tab has to have been played on a banjo, and every file the pages load
 * has to be named in the lists the site is published from.
 *
 * It is red until Kyle has played every lick and its record carries the date he
 * said it was right. That is so since January 2, 2027, when he had played the
 * last four, the endings on the blues page. A new lick, or a change
 * to a played one, makes it red until he has played that. So keep it out of
 * banjo.test.cjs, which must always be green.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
// What a visitor's browser may ask for, read from the folder itself, so a new page cannot be left out here. The tests are not among it, and neither is any .md file.
const FILES = fs.readdirSync(path.join(ROOT, 'banjo'), { recursive: true }).map(f => 'banjo/' + f).filter(f => /\.(html|js|css)$/.test(f) && !f.startsWith('banjo/tests/')).sort();
const PAGES = FILES.filter(f => f.endsWith('.html'));
const LICKS = FILES.filter(f => f.endsWith('/licks.js')).flatMap(f => require(path.join(ROOT, f)));

test('every lick has been played on a banjo and marked with the date', () => {
    const waiting = LICKS.filter(l => !/^\d{4}-\d{2}-\d{2}$/.test(l.played)).map(l => l.id);
    assert.ok(LICKS.length, 'no licks were read');
    assert.deepStrictEqual(waiting, [], waiting.length + ' of ' + LICKS.length + ' licks are not yet played');
});

test('the deploy sends every page, script and style, each in the step for its kind, and nothing else of banjo/', () => {
    const deploy = read('.github/workflows/deploy.yml'), step = name => deploy.split('- name: ' + name + '\n')[1].split('- name: ')[0];
    const sent = text => [...text.matchAll(/--include '([^']*)'/g)].map(m => m[1]).filter(f => f.startsWith('banjo')).sort();
    assert.ok(deploy.includes("      - 'banjo/**'\n"), 'a push to banjo/ starts no deploy');
    // A page may be held for five minutes and a script for an hour, so each kind has its own step.
    assert.deepStrictEqual(sent(step('Sync HTML')), PAGES);
    assert.deepStrictEqual(sent(step('Sync assets')), FILES.filter(f => !PAGES.includes(f)));
    assert.strictEqual(sent(deploy).length, FILES.length);
});

test('every page is in the list of pages to stamp and in the sitemap', () => {
    const stamp = read('scripts/stamp-assets.mjs'), map = read('sitemap.xml');
    for (const p of PAGES) {
        assert.ok(stamp.includes("'" + p + "'"), p + ' gets no version stamps');
        assert.ok(map.includes('<loc>https://branyontech.com/' + p.replace('index.html', '') + '</loc>'), p + ' is not in the sitemap');
    }
});

test('npm test and the test workflow both run the banjo tests', () => {
    for (const name of ['package.json', '.github/workflows/test.yml']) for (const f of ['banjo.test.cjs', 'played.test.cjs']) assert.ok(read(name).includes('banjo/tests/' + f), name + ' does not run ' + f);
});
