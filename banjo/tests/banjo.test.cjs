/*
 * The banjo section's rules, checked without a browser:
 *     node --test banjo/tests/banjo.test.cjs
 *
 * Every rule in ../lib/tab.js is tried twice here: on a lick that follows it,
 * and on the same lick broken on purpose, which must be refused with the
 * sentence that names the fault. A rule that was never seen to refuse
 * anything proves nothing.
 *
 * It stays beside the pages and not in tests/, because bites.cjs runs it on
 * copies of this folder. For the same reason it may read nothing of the site
 * but banjo/ and guitar/: what publishing needs elsewhere is in played.test.cjs.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const T = require('../lib/tab.js');
const P = require('../lib/pluck.js');
// One file of licks for each page, keyed by the style the page teaches. The front page sits at the top of banjo/, in no folder of its own.
const PAGES = { scruggs: require('../scruggs/licks.js'), 'single-string': require('../single-string/licks.js'), melodic: require('../melodic/licks.js'), pentatonics: require('../pentatonics/licks.js'), breaks: require('../breaks/licks.js'), songs: require('../songs/licks.js'), blues: require('../blues/licks.js'), front: require('../licks.js') };
const LICKS = Object.values(PAGES).flat();

const ROOT = path.join(__dirname, '..');
const file = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
// One of a page's own two files.
const at = (page, name) => (page === 'front' ? '' : page + '/') + name;
const lick = (tab, more) => Object.assign({ style: 'scruggs', scale: 'G major', chords: tab.split('|').map(() => 'G'), tab }, more);
const ROLL = 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0';
const G_LICK = 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t4.0 m1.0';
const BLUE = { outside: [{ pc: 10, why: 'the blue third' }] };
const SINGLE = { style: 'single-string' };

const passes = (l, why) => assert.deepStrictEqual(T.check(l), [], why);
/** The broken lick must be refused, and for the reason given. */
function refuses(l, reason) {
    const bad = T.check(l);
    assert.ok(bad.some(b => b.includes(reason)), 'expected a problem saying "' + reason + '", got: ' + JSON.stringify(bad));
}

test('the instrument: open G, and where each string and fret sounds', () => {
    assert.deepStrictEqual([5, 4, 3, 2, 1].map(s => T.pitch(s, 0)), [67, 50, 55, 59, 62], 'g D G B D, the 5th string highest');
    assert.strictEqual(T.pitch(3, 2), 57, '3rd string fret 2 is A');
    assert.strictEqual(T.pitch(1, 12), 74, 'an octave up the 1st string');
    // Counted along the whole neck: the 5th string's nut is the 5th fret.
    assert.strictEqual(T.pitch(5, 7), 69, '5th string fret 7 is A, two frets above its nut');
    assert.strictEqual(T.pitch(5, 10), 72, '5th string fret 10 is C');
    assert.strictEqual(T.NAMES[T.pitch(5, 10) % 12], 'C');
});

test('the 5th string has no frets below 6, and a fret counted from its own nut would be out of the scale', () => {
    passes(lick('t3.0 i2.0 m1.0 t5.10 m1.0 i2.0 t3.0 m1.0'), 'fret 10 is C, inside G major');
    for (const f of [1, 3, 5]) refuses(lick('t3.0 i2.0 m1.0 t5.' + f + ' m1.0 i2.0 t3.0 m1.0'), 'the 5th string has no frets below 6');
    // Fret 8 is B flat. Read from the nut it would be E flat, and both are outside G major.
    refuses(lick('t3.0 i2.0 m1.0 t5.8 m1.0 i2.0 t3.0 m1.0'), 'B♭ is outside G major');
    refuses(lick('t3.0 i2.0 m1.23 t5.0 m1.0 i2.0 t3.0 m1.0'), 'no such fret');
});

test('tempo: the dial is clicks a minute with four notes to a click', () => {
    // 100 clicks a minute is 400 roll notes a minute: 0.15 s each, so a sixteenth is 0.075 s.
    assert.ok(Math.abs(T.sixteenth(100) - 0.075) < 1e-12);
    assert.ok(Math.abs(2 * T.sixteenth(60) - 0.25) < 1e-12, 'at 60, four notes a second');
    assert.ok(Math.abs(8 * T.sixteenth(120) - 0.5) < 1e-12, 'one click is four notes long');
    // 160 was not fast enough for the jams these pages are for.
    assert.match(file('lib/page.js'), /range\.min = '30'; range\.max = '180'; range\.step = '2'/, 'the tempo bar does not go from 30 to 180');
});

test('reading: lengths, rests, pinches and barlines', () => {
    const r = T.read(lick('t3.0:4 m1.0+t5.0:4 r:8 | r:8 r t4.0 h4.2 t4.4'));
    assert.deepStrictEqual(r.bad, []);
    assert.strictEqual(r.measures, 2);
    assert.deepStrictEqual(r.notes.map(n => [n.t, n.len, n.s, n.f, n.by]), [
        [0, 4, 3, 0, 't'], [4, 4, 1, 0, 'm'], [4, 4, 5, 0, 't'],
        [26, 2, 4, 0, 't'], [28, 2, 4, 2, 'h'], [30, 2, 4, 4, 't']
    ]);
    assert.deepStrictEqual(r.rests, [{ t: 8, len: 8 }, { t: 16, len: 8 }, { t: 24, len: 2 }]);
    // Two notes in one count are two sixteenths.
    assert.deepStrictEqual(T.read(lick(G_LICK)).notes.slice(0, 2).map(n => [n.t, n.len, n.f, n.by]), [[0, 1, 2, 't'], [1, 1, 3, 's']]);
});

test('reading: a line that cannot be read is refused', () => {
    refuses(lick(''), 'has no tab written');
    refuses(lick(ROLL + ' | '), 'measure 2 is empty');
    refuses(lick(ROLL.replace('i2.0', 'x2.0')), 'cannot be read');
    refuses(lick(ROLL.replace('i2.0', 'i6.0')), 'cannot be read');
    refuses(lick(ROLL.replace('i2.0', 'i2')), 'cannot be read');
    refuses(lick(ROLL.replace('i2.0', 'i2.0:0')), 'whole number of sixteenths');
    refuses(lick(ROLL.replace('i2.0', 'i2.0:1.5')), 'whole number of sixteenths');
    refuses(lick(ROLL.replace('i2.0', 'i2.0:2:2')), 'whole number of sixteenths');
    refuses(lick('h3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t4.0 m1.0', BLUE), 'two notes in one count must start with a picked note');
    refuses(lick('t3.2s3:4 t5.0 i3.3p2 m1.0 i3.0 t4.0 m1.0', BLUE), 'two notes in one count must start with a picked note');
    refuses(lick('t3.2s3+m1.0 i2.0 t5.0 i3.3p2 m1.0 i3.0 t4.0 m1.0', BLUE), 'two notes in one count must start with a picked note');
});

test('every measure adds up to 16 sixteenths', () => {
    passes(lick(ROLL));
    refuses(lick(ROLL + ' t5.0'), 'measure 1 adds up to 18 sixteenths, not 16');
    refuses(lick(ROLL.replace(' t5.0', '')), 'measure 1 adds up to 14 sixteenths, not 16');
    // A pickup is written out with its rests, so a short first measure is a slip, not a pickup.
    refuses(lick('t4.0 h4.2 t4.4 | ' + ROLL), 'measure 1 adds up to 6 sixteenths, not 16');
    passes(lick('r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0'));
});

test('reading: ~ holds a note on over the barline, and only a note that lasts up to it', () => {
    const held = lick('t3.0:8 t2.0:8 | ~:12 r:4', SINGLE), cut = lick('t3.0:8 t2.0:8 | r:16', SINGLE);
    passes(held);
    assert.deepStrictEqual(T.read(held).notes.map(n => [n.t, n.len, n.s]), [[0, 8, 3], [8, 20, 2]]);
    assert.deepStrictEqual(T.read(held).rests, [{ t: 28, len: 4 }]);
    // Both notes of a pinch, and past more than one barline.
    assert.deepStrictEqual(T.read(lick('r:8 m1.0+t3.0:8 | ~:16 | ~:4 r:12')).notes.map(n => n.len), [28, 28]);
    // It is one note in the sound and in the spoken version. The drawing is a rest's: no number and no finger.
    assert.strictEqual(T.voices(held).length, 2);
    assert.strictEqual(T.say(held), 'Measure 1. Count 1: thumb on the 3rd string, open, held 4 counts. Count 3: thumb on the 2nd string, open, held 10 counts. Measure 2. Count 4: rest for 2 counts.');
    for (const n of [4, 2, 1, 0.5]) assert.strictEqual(T.draw(held, n), T.draw(cut, n));
    refuses(lick('t3.0:16 | ~:8', SINGLE), 'measure 2 adds up to 8 sixteenths, not 16');
    // Nothing before it, a rest before it, and inside a measure, where a longer note says the same.
    for (const tab of ['~:8 t3.0:8', 't3.0:8 r:8 | ~:8 t3.0:8', 't3.0:8 ~:8']) refuses(lick(tab, SINGLE), 'only a note that lasts up to the barline can be held over it');
});

test('a lick names a known style and scale, and a chord for every measure', () => {
    refuses(lick(ROLL, { style: 'clawhammer' }), 'style "clawhammer" is not known');
    refuses(lick(ROLL, { scale: 'G blues' }), 'scale "G blues" is not known');
    refuses(lick(ROLL, { chords: ['G', 'C'] }), 'needs one chord entry for each measure');
    const ENTRY = 'a chord entry is one name, two for a change on count 3, or in a measure of three beats one for each beat';
    refuses(lick(ROLL, { chords: [['G', 'C', 'D']] }), ENTRY);
    refuses(lick(ROLL, { chords: [7] }), ENTRY);
    passes(lick(ROLL, { chords: [['G', 'D7']] }));
    passes(lick(ROLL, { chords: [''] }), 'a kickoff, played alone, names no chord');
});

test('slurs join the note before them on the same string', () => {
    passes(lick('t3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0'));
    refuses(lick('t3.2 m1.0 s3.4 t5.0 i2.0 m1.0 t5.0 m1.0'), 'has no note sounding on its string to slur from');
    refuses(lick('h3.2 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0'), 'has no note sounding on its string to slur from');
    refuses(lick('t3.2h0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0'), 'a hammer-on must go up the string');
    refuses(lick('t3.0p2 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0'), 'a pull-off must go down the string');
    refuses(lick('t3.0s2 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0'), 'a slide joins two different fretted notes');
    refuses(lick('t3.2s2 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0'), 'a slide joins two different fretted notes');
});

test('only what the tab can draw: nothing between two counts but the second half of a slur', () => {
    refuses(lick('t3.0:1 i2.0:3 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0'), 'starts between two counts');
    // On the string that has just sounded it would be drawn "0i2", as if i were a kind of slur.
    refuses(lick('t3.0:1 i3.2:3 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0'), 'starts between two counts');
    refuses(lick('t3.0:3 r:1 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0'), 'a rest starts between two counts');
    refuses(lick('t3.2h4 p3.2 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0'), 'a third slurred note in a row');
    // Four characters hold "9s10" and no more.
    passes(lick('t2.8 m1.9s10 t5.0 i2.8 m1.10 t5.0 i2.8 m1.10'));
    refuses(lick('t2.10h12 m1.12 t5.0 i2.8 m1.9 t5.0 i2.8 m1.9'), 'do not fit when both frets have two digits');
});

test('two notes at once are on two strings, picked by two fingers', () => {
    passes(lick('t3.0:4 m1.0+i2.0+t5.0:4 r:8'));
    refuses(lick('t3.0:4 m1.0+t1.2:4 r:8'), 'two notes at once on one string');
    refuses(lick('t3.0:4 t4.0+t5.0:4 r:8'), 'one finger cannot pick two strings at once');
});

test('each finger keeps to its usual strings unless the lick says why', () => {
    const reach = 'i2.0 m1.0 i4.0 m1.0 t5.0 i2.0 m1.0 t5.0';
    refuses(lick(reach), 'has the index on string 4, off its usual strings, with no reason given');
    passes(lick(reach, { reach: { i4: 'the thumb is busy on the 5th string' } }));
    refuses(lick(ROLL, { reach: { m2: 'never happens' } }), 'a reason is given for m2, which is never played');
    refuses(lick(ROLL.replace('m1.0 t5.0', 'm2.0 t5.0')), 'has the middle on string 2');
    refuses(lick('t3.0 i2.0 t1.0 i2.0 t5.0 i2.0 t3.0 m1.0'), 'has the thumb on string 1');
});

test('no finger picks twice in a row quicker than a quarter note', () => {
    refuses(lick('t3.0 t4.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0'), 'the thumb picks twice in a row');
    refuses(lick('t3.0 i2.0 m1.0 m1.0 t5.0 i2.0 t3.0 m1.0'), 'the middle picks twice in a row');
    // A quarter note apart is fine: a thumb note, then a pinch with the thumb in it.
    passes(lick('t3.0:4 m1.0+t5.0:4 t3.0:4 m1.0+t5.0:4'));
    // A slurred note is nobody's: the thumb on both sides of one is still a quarter apart.
    passes(lick('r:8 r t4.0 h4.2 t4.4'));
});

test('a string is not picked twice in a row quicker than a quarter note in Scruggs and melodic style, and freely in single-string', () => {
    const twice = 't3.0 i3.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0';
    refuses(lick(twice), 'string 3 is picked twice in a row');
    refuses(lick(twice, { style: 'melodic' }), 'string 3 is picked twice in a row');
    // The same two notes at the head of a line that keeps to the single-string hand.
    passes(lick('t3.0 i3.0 t2.0 i2.0 t1.0 i1.0 t2.0 i2.0', SINGLE));
    const slow = 't3.0:4 i3.0:4 m1.0:4 m1.0:4';
    passes(lick(slow), 'a quarter note apart is allowed in Scruggs style');
    // The sources say "rarely" and "almost never" of a melodic line, and the method's own melodic lick ends with two notes running on the 3rd string.
    passes(lick(slow, { style: 'melodic' }), 'a quarter note apart is allowed in melodic style too');
});

test('a lick that changes style names one style for each measure, and each measure is held to its own', () => {
    const line = 't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5', both = ROLL + ' | ' + line;
    passes(lick(both, { style: ['scruggs', 'single-string'] }));
    assert.deepStrictEqual(T.styles(lick(both, { style: ['scruggs', 'single-string'] })), ['scruggs', 'single-string']);
    assert.deepStrictEqual(T.styles(lick(ROLL)), ['scruggs']);
    // The order it plays them in, a style it comes back to included.
    assert.deepStrictEqual(T.styles(lick([ROLL, ROLL, line, ROLL].join(' | '), { style: ['scruggs', 'scruggs', 'single-string', 'scruggs'] })), ['scruggs', 'single-string', 'scruggs']);
    refuses(lick(both, { style: ['scruggs'] }), 'a lick that changes style needs one style for each measure');
    refuses(lick(both, { style: ['scruggs', 'flatpick'] }), 'style "flatpick" is not known');
    // Each measure by its own rules: the single-string line is no roll, and the roll is no single-string line.
    refuses(lick(both, { style: ['scruggs', 'scruggs'] }), 'string 3 is picked twice in a row');
    refuses(lick(ROLL + ' | ' + ROLL, { style: ['scruggs', 'single-string'] }), 'the middle is on the beat');
});

test('at a change of style the arriving note follows the style it arrives in', () => {
    // This rule is the pages' own. A melodic measure that ends on the 2nd string, then a line that starts on it.
    const melodic = 'm1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0', line = 't2.3 i2.5 t1.0 i1.2 t1.4 i1.5 t1.4 i1.2';
    passes(lick(melodic + ' | ' + line, { style: ['melodic', 'single-string'] }), 'into single-string, the string just picked may be picked again');
    refuses(lick(melodic + ' | ' + line, { style: ['melodic', 'melodic'] }), 'string 2 is picked twice in a row');
    // Out of single-string onto the string it ended on: a roll and a melodic line both refuse it.
    const out = 't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5 | ' + melodic;
    refuses(lick(out, { style: ['single-string', 'scruggs'] }), 'string 1 is picked twice in a row');
    refuses(lick(out, { style: ['single-string', 'melodic'] }), 'string 1 is picked twice in a row');
    // No finger picks twice in a row across a join, whichever way it goes.
    refuses(lick('i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0 t3.0 | ' + line, { style: ['scruggs', 'single-string'] }), 'the thumb picks twice in a row');
});

test('the keys of C and D: C has F where G has F♯, D has C♯ where G has C, and a lick is held to its key', () => {
    const names = scale => T.SCALES[scale].map(p => T.NAMES[p]).sort().join(' ');
    assert.strictEqual(names('G major'), 'A B C D E F♯ G');
    assert.strictEqual(names('C major'), 'A B C D E F G');
    assert.strictEqual(names('D major'), 'A B C♯ D E F♯ G');
    const up = 't3.5 m1.0 i2.5 m1.4 t5.0 m1.4 i2.5 m1.0';
    refuses(lick(up, { scale: 'C major', style: 'melodic' }), 'F♯ is outside C major and is not declared');
    passes(lick(up.replace(/1\.4/g, '1.3'), { scale: 'C major', style: 'melodic' }));
    refuses(lick(up, { scale: 'D major', style: 'melodic' }), 'C is outside D major and is not declared');
    passes(lick(up.replace(/3\.5/g, '3.6'), { scale: 'D major', style: 'melodic' }));
});

test('single-string style: the thumb and index go to any long string, the middle to the top three', () => {
    const run = 't1.0 i1.2 t1.4 i1.5 t4.0 i4.2 t4.4 i4.5';
    passes(lick(run, SINGLE));
    // The same line in Scruggs style is off the hand a roll uses.
    refuses(lick(run), 'has the thumb on string 1');
    refuses(lick(run), 'has the index on string 4');
    passes(lick('t4.0 i4.2 t4.4 m3.0 t3.2 i3.4 t3.5 m2.3', SINGLE));
    refuses(lick('t4.0 i4.2 t4.4 m4.5 t3.2 i3.4 t3.5 m2.3', SINGLE), 'has the middle on string 4');
    refuses(lick('t3.0 i5.0 t3.0 i3.0 t3.0 i3.0 t3.0 i3.0', SINGLE), 'has the index on string 5');
});

test('single-string style: a note picked alone is the thumb’s on a beat, and the index’s or middle’s between beats', () => {
    passes(lick('t3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5', SINGLE));
    const backwards = lick('i3.0 t3.2 i2.0 t2.1 i1.0 t1.2 i1.4 t1.5', SINGLE);
    refuses(backwards, 'count 1, string 3 fret 0: the index is on the beat');
    refuses(backwards, 'count &, string 3 fret 2: the thumb is between beats');
    refuses(lick('t3.0 i3.2 m2.0 i2.1 t1.0 i1.2 t1.4 i1.5', SINGLE), 'the middle is on the beat');
    // A pickup that comes in between beats starts with the index.
    passes(lick('r:8 r i4.0 t4.2 i4.4', SINGLE));
    refuses(lick('r:8 r t4.0 i4.2 t4.4', SINGLE), 'count &, string 4 fret 0: the thumb is between beats');
    // A pinch is no part of the alternation, and a slurred note is nobody's.
    passes(lick('t3.0 i3.2 t3.3 h3.4 t1.0 i1.2 t1.5:4 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', Object.assign({}, SINGLE, BLUE)));
    // The rule is this style's alone: a roll puts the index and the middle on beats.
    passes(lick(ROLL));
    refuses(lick(ROLL, SINGLE), 'the middle is on the beat');
});

test('every pitch is in the named scale or declared with a reason, and nothing is declared for show', () => {
    refuses(lick(G_LICK), 'B♭ is outside G major and is not declared');
    passes(lick(G_LICK, BLUE));
    refuses(lick(G_LICK, { outside: [{ pc: 10, why: '' }] }), 'B♭ is outside G major and is not declared');
    refuses(lick(ROLL, BLUE), 'B♭ is declared as an outside note but never played');
});

test('drawing: a pickup is drawn in its place, and a pinch stacks its fingers top string first', () => {
    assert.strictEqual(T.draw(lick('r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0', { chords: ['', 'G'] }), 2), [
        '                               G',
        '      1  &  2  &  3  &  4  &   1  &  2  &  3  &  4  &',
        '1 D |------------------------|----0--------0--------0-|',
        '2 B |------------------------|----------0--------0----|',
        '3 G |------------------------|-0----------------------|',
        '4 D |----------------0h-2--4-|------------------------|',
        '5 g |------------------------|-------0--------0-------|',
        '                     t     t   i  m  t  i  m  t  i  m'
    ].join('\n'));
    assert.strictEqual(T.draw(lick('m1.5+t3.0:4 m1.0 i2.3 m1.2+t4.2:4 m1.0+t4.0:4 | r:4 m1.4+t4.4:4 m1.5+t3.0:4 r:4', { chords: ['G', ['D7', 'G']] }), 2), [
        '      G                        D7          G',
        '      1  &  2  &  3  &  4  &   1  &  2  &  3  &  4  &',
        '1 D |-5-----0-----2-----0----|-------4-----5----------|',
        '2 B |----------3-------------|------------------------|',
        '3 G |-0----------------------|-------------0----------|',
        '4 D |-------------2-----0----|-------4----------------|',
        '5 g |------------------------|------------------------|',
        '      m     m  i  m     m            m     m',
        '      t           t     t            t     t'
    ].join('\n'));
});

test('drawing: three characters a count, slur letters between frets, fingers under the frets they pick', () => {
    assert.strictEqual(T.draw(lick(G_LICK + ' | t3.0:4 m1.0+i2.0+t5.0:4 r:8', BLUE), 2), [
        '      G                        G',
        '      1  &  2  &  3  &  4  &   1  &  2  &  3  &  4  &',
        '1 D |----0--------0--------0-|-------0----------------|',
        '2 B |------------------------|-------0----------------|',
        '3 G |2s3------3p2----0-------|-0----------------------|',
        '4 D |-------------------0----|------------------------|',
        '5 g |-------0----------------|-------0----------------|',
        '     t   m  t i   m  i  t  m   t     m',
        '                                     i',
        '                                     t'
    ].join('\n'));
    // A slur spread over two counts puts its letter after the first fret.
    assert.ok(T.draw(lick('t3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0'), 1).includes('3 G |-2s-4-------------------|'));
});

test('drawing: a two-digit fret widens every count to four characters, and a chord change sits over count 3', () => {
    const wide = lick('i2.10 h2.12 m1.12 t5.0 i2.8 m1.9 t5.0 m1.9', { chords: [['G', 'D7']] });
    assert.strictEqual(T.draw(wide, 1), [
        '      G               D7',
        '      1   &   2   &   3   &   4   &',
        '1 D |--------12-----------9-------9--|',
        '2 B |10h-12-----------8--------------|',
        '3 G |--------------------------------|',
        '4 D |--------------------------------|',
        '5 g |-------------0-----------0------|',
        '      i       m   t   i   m   t   m'
    ].join('\n'));
    // Two notes in one count still fit when one fret has two digits, with the finger under the fret it picks.
    const packed = T.draw(lick('t2.8 m1.9s10 t5.0 i2.8 m1.10 t5.0 i2.8 m1.10'), 1).split('\n');
    assert.strictEqual(packed[2], '1 D |----9s10--------10----------10--|');
    assert.strictEqual(packed[7], '      t  m    t   i   m   t   i   m');
    // Half a measure to a row, for a phone: the barline closes only the second half.
    assert.strictEqual(T.draw(wide, 0.5), [
        '      G',
        '      1   &   2   &',
        '1 D |--------12------',
        '2 B |10h-12----------',
        '3 G |----------------',
        '4 D |----------------',
        '5 g |-------------0--',
        '      i       m   t',
        '',
        '      D7',
        '      3   &   4   &',
        '1 D |-----9-------9--|',
        '2 B |-8--------------|',
        '3 G |----------------|',
        '4 D |----------------|',
        '5 g |---------0------|',
        '      i   m   t   m'
    ].join('\n'));
});

test('rows: as many measures to a row as the width holds, down to half a measure', () => {
    const four = lick([ROLL, ROLL, ROLL, ROLL].join(' | '));
    assert.strictEqual(T.longest(T.draw(four, 4)), 105);
    assert.strictEqual(T.longest(T.draw(four, 1)), 30);
    assert.deepStrictEqual([200, 105, 104, 55, 54, 30, 29, 22].map(c => T.rows(four, c)), [4, 4, 2, 2, 1, 1, 0.5, 0.5]);
    // A one-measure lick is one row whether that is called four, two or one to a row.
    const wide = lick('i2.10 h2.12 m1.12 t5.0 i2.8 m1.9 t5.0 m1.9');
    assert.deepStrictEqual([38, 37, 22].map(c => T.rows(wide, c)), [4, 0.5, 0.5]);
});

test('the spoken version says every picked note, slur, pinch and rest', () => {
    assert.strictEqual(T.say(lick(G_LICK + ' | t3.0:4 m1.0+i2.0+t5.0:4 r:8', BLUE)),
        'Measure 1. Count 1: thumb on the 3rd string, fret 2, slide to fret 3. Count and: middle on the 1st string, open. ' +
        'Count 2: thumb on the 5th string, open. Count and: index on the 3rd string, fret 3, pull off to fret 2. ' +
        'Count 3: middle on the 1st string, open. Count and: index on the 3rd string, open. Count 4: thumb on the 4th string, open. ' +
        'Count and: middle on the 1st string, open. Measure 2. Count 1: thumb on the 3rd string, open, held 2 counts. ' +
        'Count 2: pinch, middle on the 1st string, open, with index on the 2nd string, open, with thumb on the 5th string, open, held 2 counts. ' +
        'Count 3: rest for 4 counts.');
});

// What the light on the page goes by: the count in play and its measure, in characters across a drawn row.
test('spot: the count in play and its measure, as columns of the row they are drawn in', () => {
    // A pickup, two measures to a row: the first measure's counts start after "1 D |", and the second's after the barline as well.
    const l = lick('r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0', { chords: ['', 'G'] });
    assert.deepStrictEqual(T.spot(l, 2, 0), { row: 0, count: [5, 3], measure: [5, 24] });
    assert.deepStrictEqual(T.spot(l, 2, 14), { row: 0, count: [26, 3], measure: [5, 24] });
    assert.deepStrictEqual(T.spot(l, 2, 16), { row: 0, count: [30, 3], measure: [30, 24] });
    // Between two counts the first of them is still in play.
    assert.deepStrictEqual(T.spot(l, 2, 15.99), T.spot(l, 2, 14));
    assert.deepStrictEqual(T.spot(l, 1, 18), { row: 1, count: [8, 3], measure: [5, 24] });
    // Half a measure to a row: the light stays in the half that is drawn there.
    assert.deepStrictEqual(T.spot(l, 0.5, 6), { row: 0, count: [14, 3], measure: [5, 12] });
    assert.deepStrictEqual(T.spot(l, 0.5, 8), { row: 1, count: [5, 3], measure: [5, 12] });
    assert.strictEqual(T.spot(l, 2, 31.99).row, 0);
    assert.strictEqual(T.spot(l, 2, 32), null, 'nothing is in play once the lick is over');
});

test('spot: on every tab, at every width, it is the count’s own label, with its frets and its letters, and no more of the row than its measure', () => {
    let counts = 0, frets = 0, letters = 0;
    for (const l of LICKS) for (const per of [4, 2, 1, 0.5]) {
        const r = T.read(l), rows = T.draw(l, per).split('\n\n').map(row => row.split('\n')), what = l.id + ' at ' + per + ' to a row, ';
        const first = rows.map(row => row.findIndex(line => line.startsWith('1 D |')));
        // The labels as they are read, row by row: "1 & 2 & 3 & 4 &" once for each measure. The n-th of them is the n-th count.
        const labels = rows.flatMap((row, i) => [...row[first[i] - 1].matchAll(/\S/g)].map(m => ({ row: i, col: m.index, text: m[0] })));
        assert.strictEqual(labels.length, r.measures * r.measure / 2, what + 'has another number of labels');
        labels.forEach((label, n) => {
            const w = T.spot(l, per, 2 * n), [col, wide] = w.count, top = first[label.row], row = rows[label.row], on = what + 'count ' + (n + 1);
            assert.strictEqual(w.row, label.row, on);
            assert.strictEqual(col + wide / 2, label.col + 0.5, on + ' is not in the middle of the light');
            const next = labels[n + 1];
            if (next && next.row === label.row && next.text !== '1') assert.strictEqual(wide, next.col - label.col, on + ' is as wide as something else');
            // Only what stands wholly inside is lit.
            const lit = line => (line || '').slice(Math.ceil(col), Math.floor(col + wide));
            for (const x of r.notes.filter(x => x.t === 2 * n || x.t === 2 * n + 1)) {
                assert.ok(lit(row[top + x.s - 1]).includes(String(x.f)), on + ' leaves out fret ' + x.f + ' on string ' + x.s); frets++;
                if (!'tim'.includes(x.by)) continue;
                assert.ok(row.slice(top + 5).some(line => lit(line).includes(x.by)), on + ' leaves out a letter ' + x.by); letters++;
            }
            // The measure starts after a barline and stops at the next, or where the row ends in the middle of it.
            const [from, many] = w.measure, string = row[top], a = Math.ceil(from), b = Math.ceil(from + many);
            assert.ok(string[a - 1] === '|' && (string[b] === '|' || b === string.length) && !string.slice(a, b).includes('|'), on + ' tints ' + string.slice(a - 1, b + 1));
            assert.strictEqual(labels.filter(x => x.row === label.row && x.col >= from && x.col < from + many).length * wide, many, on + ' tints more or less than its counts');
            counts++;
        });
    }
    assert.ok(counts > 30000 && frets > 25000 && letters > 25000, counts + ' counts, ' + frets + ' frets, ' + letters + ' letters');
});

test('loop: a measure that is pressed goes round alone, a second one makes it from the one to the other, and pressing the only one again is the whole tab', () => {
    assert.deepStrictEqual(T.choose(null, 3), [3, 3]);
    assert.deepStrictEqual(T.choose([3, 3], 5), [3, 5]);
    assert.deepStrictEqual(T.choose([3, 3], 0), [0, 3], 'whichever comes first');
    assert.strictEqual(T.choose([3, 3], 3), null);
    // Once there is a run of them, the next press starts over, wherever it is.
    for (const m of [2, 3, 4, 5, 6]) assert.deepStrictEqual(T.choose([3, 5], m), [m, m]);
});

test('loop: a measure is called what is drawn above it, or by its place where nothing is', () => {
    let drawn = 0;
    for (const l of LICKS) {
        const names = T.names(l), above = T.draw(l, 1).split('\n\n').map(row => /^ +(pickup|measure \d+)$/m.exec(row));
        assert.strictEqual(names.length, T.read(l).measures, l.id);
        names.forEach((name, m) => { assert.strictEqual(name, above[m] ? above[m][1] : 'measure ' + (m + 1), l.id); drawn += above[m] ? 1 : 0; });
    }
    assert.ok(drawn > 700, drawn + ' names are drawn');
});

test('a stopped stroke: x is a rest that stops the strings of the stroke before it, and is drawn, said and sounded as that', () => {
    const chop = lick('t4.0:4 m1.0+i2.0+t3.0 x t4.0:4 m1.0+i2.0+t3.0 x'), r = T.read(chop);
    passes(chop);
    assert.deepStrictEqual(r.rests, [{ t: 6, len: 2, stop: [1, 2, 3] }, { t: 14, len: 2, stop: [1, 2, 3] }], 'the three strings that were pinched, and not the 4th');
    assert.strictEqual(T.draw(chop, 1), [
        '      G',
        '      1  &  2  &  3  &  4  &',
        '1 D |-------0--x--------0--x-|',
        '2 B |-------0--x--------0--x-|',
        '3 G |-------0--x--------0--x-|',
        '4 D |-0-----------0----------|',
        '5 g |------------------------|',
        '      t     m     t     m',
        '            i           i',
        '            t           t'
    ].join('\n'));
    assert.match(T.say(chop), /Count 2: pinch, middle on the 1st string, open, with index on the 2nd string, open, with thumb on the 3rd string, open\. Count and: mute\. Count 3: /);
    assert.deepStrictEqual(T.voices(chop).map(v => Boolean(v.cut)), [false, true, true, true, false, true, true, true]);
    assert.ok(T.voices(chop).every(v => v.cut || !('cut' in v)), 'a note that rings on carries nothing new');
    // It stops a stroke of one count that ends where it stands, and nothing else.
    for (const tab of ['x t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0', 't3.0 r x i2.0 m1.0 t5.0 m1.0 i2.0', 't3.0:4 x i2.0 m1.0 t5.0 m1.0 i2.0', 't3.2s3 x i2.0 m1.0 t5.0 m1.0 i2.0 t3.0', 't3.0 x x i2.0 m1.0 t5.0 m1.0 i2.0']) refuses(lick(tab, BLUE), 'x stops a stroke of one count just before it, and there is none');
    // Over a barline too.
    passes(lick('t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0 | x:4 t3.0 i2.0 m1.0 t5.0 m1.0 i2.0'));
});

test('swing: of the two counts in a beat the first grows and the second waits, every beat still starts in its place, and the way back is exact', () => {
    // Two to one: the "and" of a beat comes two thirds of the way through it.
    const thirds = [0, 4 / 3, 8 / 3, 10 / 3, 4, 16 / 3, 20 / 3, 22 / 3, 8];
    thirds.forEach((want, t) => assert.ok(near(T.swing(t, 2), want), t + ' is moved to ' + T.swing(t, 2)));
    // Through a count-in too, where the places are below zero.
    assert.ok(near(T.swing(-4, 2), -4) && near(T.swing(-2, 2), -4 / 3) && near(T.swing(-8, 2), -8));
    for (let t = -16; t < 40; t += 0.37) {
        assert.strictEqual(T.swing(t, 1), t, 'even counts are left alone, to the last digit');
        assert.strictEqual(T.unswing(t, 1), t);
        assert.ok(near(T.unswing(T.swing(t, 2), 2), t) && near(T.unswing(T.swing(t, 1.5), 1.5), t), 'there and back from ' + t);
        assert.ok(T.swing(t + 0.01, 2) > T.swing(t, 2), 'no place overtakes another');
    }
});

test('scales: a blues has the notes of its three seventh chords, in G and in E', () => {
    const seventh = root => [0, 4, 7, 10].map(n => (root + n) % 12), all = roots => [...new Set(roots.flatMap(seventh))].sort((a, b) => a - b), scale = name => T.SCALES[name].slice().sort((a, b) => a - b);
    assert.deepStrictEqual(scale('G7, C7 and D7'), all([7, 0, 2]));
    assert.deepStrictEqual(scale('E7, A7 and B7'), all([4, 9, 11]));
    // The minor chords that turn up in one, the 6 and the 2, bring no new note.
    const minor = root => [0, 3, 7].map(n => (root + n) % 12);
    for (const [name, roots] of [['G7, C7 and D7', [4, 9]], ['E7, A7 and B7', [1, 6]]]) assert.ok(roots.flatMap(minor).every(n => scale(name).includes(n)), name);
});

test('sound: one voice for each picked note, and a slur moves its pitch', () => {
    const v = T.voices(lick(G_LICK, BLUE));
    assert.strictEqual(v.length, 8, 'eight picks, ten notes');
    assert.deepStrictEqual(v[0], { s: 3, t: 0, midi: 57, bends: [{ t: 1, midi: 58, kind: 's' }] });
    assert.deepStrictEqual(v[3], { s: 3, t: 6, midi: 58, bends: [{ t: 7, midi: 57, kind: 'p' }] });
    assert.deepStrictEqual(v[2], { s: 5, t: 4, midi: 67, bends: [] });
});

// lib/sound.js in a browser made of nothing, on a clock the test moves by hand: every part of the sound takes any call and does
// nothing, and a timer runs when its time comes. What is left is what at() says, and every note and click with the time it was put on
// the clock for and the time it was put there.
function soundOnAClock() {
    const any = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : any), set: () => true, apply: () => any });
    const own = { currentTime: 0, outputLatency: 0, sampleRate: 8000, state: 'running' }, timers = [], notes = [], clicks = [], band = [], hushed = [], slides = [];
    const part = known => new Proxy({}, { get: (_, key) => (key in known ? known[key] : any), set: () => true });
    // A string is tuned as it is picked, once, and only moved after that. The noise of the pick has no tuning.
    // The band's notes have their tuning set outright, and each part of it is known by the thousands its stand-in string adds.
    own.createBufferSource = () => {
        let picked = false, struck = null;
        return part({
            playbackRate: {
                set value(midi) { struck = { midi: midi % 1000, part: ['bass', 'chop', 'up'][Math.floor(midi / 1000)] }; band.push(struck); },
                setValueAtTime: (midi, at) => { if (!picked) notes.push({ midi, at, put: own.currentTime }); picked = true; }, exponentialRampToValueAtTime: rate => slides.push(rate)
            },
            start: at => { if (struck) Object.assign(struck, { at, put: own.currentTime }); }
        });
    };
    own.createGain = () => part({ gain: part({ setTargetAtTime: (to, at) => hushed.push(at) }) });
    own.createOscillator = () => part({ start: at => clicks.push(at) });
    const window = {
        BanjoTab: T, BanjoPluck: { STRING: {}, DAMPED: { chop: { mark: 1000 }, up: { mark: 2000 } }, string: (rate, midi, o) => ({ data: [], tune: midi + (o.mark || 0) }), bass: (rate, midi) => ({ data: [], tune: midi }) },
        AudioContext: function () { return new Proxy(own, { get: (o, key) => (key in o ? o[key] : any) }); }
    };
    const setTimeout = (fn, ms) => { const timer = { fn, at: own.currentTime + ms / 1000 }; timers.push(timer); return timer; };
    vm.runInNewContext(file('lib/sound.js'), { window, setTimeout, clearTimeout: timer => { timers.splice(timers.indexOf(timer) >>> 0, 1); } });
    // The clock is moved to `to`, and stops on the way at every timer that is due.
    const go = to => {
        for (;;) {
            const due = timers.filter(x => x.at <= to).sort((a, b) => a.at - b.at)[0];
            if (!due) break;
            timers.splice(timers.indexOf(due), 1);
            own.currentTime = Math.max(own.currentTime, due.at);
            due.fn();
        }
        own.currentTime = to;
        const at = window.BanjoSound.at();
        // To a thousandth of a sixteenth: the clock counts in fractions a computer cannot write exactly.
        return at === null ? null : Math.round(at * 1000) / 1000 + 0;
    };
    return { sound: window.BanjoSound, own, go, notes, clicks, band, hushed, slides };
}
/** The picked notes of measures `from` to `to` of a lick, in the order they sound, each with its place in sixteenths. */
const tuneOf = (l, from = 0, to = 99) => T.voices(l).filter(n => n.t >= from * T.read(l).measure && n.t < (to + 1) * T.read(l).measure);
const near = (a, b, within = 1e-9) => Math.abs(a - b) < within;

test('sound: it says what is heard now, below zero all through the count-in and nothing once it has stopped', () => {
    const { sound, own, go } = soundOnAClock(), roll = named('roll-forward-reverse');
    assert.strictEqual(go(0), null, 'nothing has been played');
    sound.play(roll, () => ({ tempo: 60, loop: false, countIn: true }));
    // At 60 a sixteenth is an eighth of a second. Two measures are counted in, from 0.08 s after the press.
    assert.strictEqual(go(0.08), -32);
    assert.strictEqual(go(4.08), 0);
    assert.strictEqual(go(5.08), 8);
    // What the speaker still has to sound has not been heard.
    own.outputLatency = 0.25;
    assert.strictEqual(go(5.08), 6);
    own.outputLatency = 0;
    // The measure is over after 16, and the last note rings for a second and a half before the sound stops by itself.
    assert.strictEqual(go(7.08), 24);
    assert.strictEqual(go(7.6), null);
    sound.play(roll, () => ({ tempo: 60, loop: false, countIn: false }));
    assert.strictEqual(go(7.68), 0, 'with no count-in it starts at once');
    sound.stop();
    assert.strictEqual(go(7.7), null);
});

test('sound: a loop starts again from the top, and another tab from its own', () => {
    const { sound, go } = soundOnAClock(), set = { tempo: 60, loop: true, countIn: false };
    sound.play(named('roll-forward-reverse'), () => set);
    assert.strictEqual(go(1.08), 8);
    // The next time round goes on the clock while this one still sounds.
    assert.strictEqual(go(1.98), 15.2);
    assert.strictEqual(go(2.08), 0);
    assert.strictEqual(go(3.08), 8);
    assert.strictEqual(go(4.58), 4, 'and the third time');
    sound.stop();
    sound.play(named('kick-pickup'), () => set);
    assert.strictEqual(go(4.66), 0);
});

test('sound: a change of speed is heard on the next note, at the same pitch, with no note lost, doubled or out of turn', () => {
    const l = named('brk-red-river-break'), tune = tuneOf(l);
    for (const [before, after] of [[60, 120], [120, 60], [180, 30]]) {
        const { sound, go, notes } = soundOnAClock(), set = { tempo: before, loop: false, countIn: false }, turn = 4.08;
        sound.play(l, () => set);
        const place = go(turn);
        set.tempo = after;
        // What is on the clock already goes on as it was: a fifth of a second, and one look at the slider.
        go(turn + 0.24);
        assert.ok(near(go(turn + 1.24) - go(turn + 0.24), 1 / T.sixteenth(after), 0.002), before + ' to ' + after + ': a second is not as many notes as the new speed has');
        go(200);
        assert.deepStrictEqual(notes.map(n => n.midi), tune.map(n => n.midi), before + ' to ' + after);
        notes.forEach((n, i) => {
            if (!i) return;
            const gap = n.at - notes[i - 1].at, length = tune[i].t - tune[i - 1].t;
            if (n.at < turn) assert.ok(near(gap, length * T.sixteenth(before)), 'note ' + (i + 1) + ' comes ' + gap + ' s after the one before');
            if (notes[i - 1].at > turn + 0.24) assert.ok(near(gap, length * T.sixteenth(after)), 'note ' + (i + 1) + ' comes ' + gap + ' s after the one before');
        });
        assert.ok(place > 0 && notes.some(n => n.at < turn) && notes.filter(n => n.at > turn + 0.24).length > 50);
    }
});

test('sound: while the slider is dragged up and down every note still comes once, in its turn, and never in the past', () => {
    // Wireless headphones are a third of a second behind the clock, and what is heard then is a stretch that is over on the clock.
    for (const behind of [0, 0.35]) {
        const l = named('brk-red-river-break'), { sound, own, go, notes } = soundOnAClock(), set = { tempo: 60, loop: false, countIn: false };
        own.outputLatency = behind;
        sound.play(l, () => set);
        let last = -99;
        for (let at = 0.1; at < 60; at += 0.01) {
            set.tempo = 105 + 2 * Math.round(37 * Math.sin(3 * at));
            const place = go(at);
            if (place === null) break;
            // A sixteenth lasts 0.042 to 0.25 s at these speeds, so a hundredth of a second is at most 0.24 of one.
            assert.ok(place >= last - 0.001 && (last === -99 || place < last + 0.25), 'at ' + at.toFixed(2) + ' s the music goes from ' + last + ' to ' + place);
            last = place;
        }
        assert.deepStrictEqual(notes.map(n => n.midi), tuneOf(l).map(n => n.midi));
        assert.ok(notes.every((n, i) => n.at >= n.put && (!i || n.at >= notes[i - 1].at)));
        assert.strictEqual(sound.playing(), null, 'and it ends by itself');
    }
});

test('sound: every tab, put on the clock a little at a time, has each note where its writing has it', () => {
    // No tab has it yet, but the rules allow it: a pinch whose higher string slides on, so that the slide comes before the other string in the list.
    const pinch = { id: 'pinch', title: 'Pinch', style: 'scruggs', scale: 'G major', chords: ['G'], tab: 't3.0+m1.2 s1.4 i2.0 m1.0 t5.0 i2.0 m1.0 t3.0' };
    for (const l of LICKS.concat(pinch)) for (const tempo of [30, 180]) {
        const { sound, go, notes } = soundOnAClock();
        sound.play(l, () => ({ tempo, loop: false, countIn: false }));
        go(80);
        const tune = tuneOf(l);
        assert.deepStrictEqual(notes.map(n => n.midi), tune.map(n => n.midi), l.id);
        assert.ok(notes.every((n, i) => near(n.at, 0.08 + tune[i].t * T.sixteenth(tempo), 1e-6) && n.at >= n.put), l.id + ' at ' + tempo);
    }
});

test('sound: a loop of some measures goes round those alone, counted in first, with no gap where it starts again', () => {
    const l = named('brk-red-river-break'), { sound, go, notes, clicks } = soundOnAClock(), set = { tempo: 60, loop: true, countIn: true, part: [5, 6] };
    sound.play(l, () => set);
    // Four clicks, a second apart, and measure 5 of the drawing is 80 sixteenths in: until then it says how far off that is.
    assert.strictEqual(go(0.08), -32);
    assert.strictEqual(go(3.08), -8);
    assert.strictEqual(go(4.08), 80);
    assert.strictEqual(go(8.07), 111.92);
    assert.strictEqual(go(8.08), 80);
    assert.strictEqual(go(12.58), 84);
    go(16);
    assert.deepStrictEqual(clicks.map(at => Math.round(at * 100) / 100), [0.08, 1.08, 2.08, 3.08], 'it is counted in once');
    const some = tuneOf(l, 5, 6);
    assert.ok(notes.length > 2 * some.length && some.length > 10);
    notes.forEach((n, i) => {
        const want = some[i % some.length], round = Math.floor(i / some.length);
        assert.ok(n.midi === want.midi && near(n.at, 4.08 + 4 * round + (want.t - 80) / 8, 1e-6), 'note ' + (i + 1) + ' of the loop is ' + n.midi + ' at ' + n.at);
    });
});

test('sound: when other measures are chosen the music goes on if it is in them, and otherwise starts again there, counted in', () => {
    const start = () => { const all = soundOnAClock(), set = { tempo: 60, loop: true, countIn: true, part: [5, 5] }; all.sound.play(named('brk-red-river-break'), () => set); return { ...all, set }; };
    // Measure 5 sounds from 4.08 s, and comes round every two seconds.
    let { go, set, clicks, sound } = start();
    assert.strictEqual(go(5.08), 88);
    set.part = [5, 7];
    assert.strictEqual(go(6.08), 96, 'it goes on into the next measure');
    assert.strictEqual(go(9.08), 120);
    assert.strictEqual(go(10.08), 80, 'and back to the first of them');
    set.part = [4, 5];
    assert.strictEqual(go(11.98), 95.2);
    assert.strictEqual(go(12.08), 64, 'a measure before it is taken in the next time round');
    set.part = null;
    assert.strictEqual(go(17.08), 104, 'and with none chosen it goes on through the whole tab');
    assert.strictEqual(clicks.length, 4);
    set.part = [2, 2];
    go(17.12);
    assert.ok(go(17.3) < -28 && clicks.length > 4, 'measure 2 is counted in');
    assert.strictEqual(sound.playing(), 'brk-red-river-break');
    go(21.5);
    assert.ok(go(21.6) > 32 && go(24.9) < 48 && clicks.length === 8);
    // Chosen in its last moment, when the next measure's first note is on the clock already, a measure is counted in too: going back from there would trip over the beat.
    ({ go, set, clicks } = start());
    set.part = null;
    assert.strictEqual(go(5.98), 95.2);
    set.part = [5, 5];
    go(6.02);
    assert.ok(go(6.1) < 0 && clicks.length > 4);
    // While it is still counted in, it is counted in again only for another start.
    ({ go, set, clicks } = start());
    go(1);
    set.part = [5, 6];
    assert.strictEqual(go(4.08), 80);
    assert.strictEqual(clicks.length, 4);
    ({ go, set, clicks } = start());
    go(1.5);
    set.part = [4, 5];
    go(1.6);
    assert.ok(go(4.08) < 0 && go(5.9) > 64 && go(5.9) < 72, 'it starts at the first of them');
});

test('sound: a loop never starts over by itself, at any speed, whole or in part', () => {
    for (const tempo of [30, 50, 60, 66, 90, 100, 120, 150, 180]) for (const part of [null, [0, 0], [3, 3], [2, 5]]) {
        const { sound, go, clicks } = soundOnAClock();
        sound.play(named('brk-red-river-break'), () => ({ tempo, loop: true, countIn: true, part }));
        go(90);
        const counted = clicks.length;
        assert.ok(counted >= 4 && counted <= 6, tempo + ' ' + part + ': ' + counted + ' clicks');
    }
    // With notes on the clock up to the very moment the loop is over, rounding puts the place a hair outside it at seven of these speeds.
    for (let tempo = 30; tempo <= 180; tempo += 2) {
        const { sound, own, go } = soundOnAClock(), over = 0.08 + 48 * T.sixteenth(tempo);
        let starts = 0;
        sound.onChange(id => { starts += id ? 1 : 0; });
        sound.play(named('brk-red-river-break'), () => ({ tempo, loop: true, countIn: false, part: [0, 2] }));
        go(over - 1.01);
        own.currentTime = over - 1;
        sound.ahead();
        go(over);
        assert.strictEqual(starts, 1, tempo + ' clicks a minute');
    }
});

test('sound: with Loop off again the tab is played on to its end, and Loop put on while the last note rings starts it over', () => {
    const l = named('brk-red-river-break'), end = T.read(l).measures * 16, { sound, go } = soundOnAClock(), set = { tempo: 60, loop: true, countIn: false, part: [15, 15] };
    sound.play(l, () => set);
    go(5);
    set.loop = false;
    let last = 0, most = 0;
    for (let at = 5; at < 12 && last !== null; at += 0.1) { last = go(at); most = Math.max(most, last); }
    // The last note rings for a second and a half: twelve sixteenths.
    assert.ok(last === null && most > end + 11 && most < end + 13, 'it was last at ' + most + ' of ' + end);
    // One measure is over at 2.08 s, and the sound at 3.58 s.
    const again = soundOnAClock(), one = { tempo: 60, loop: false, countIn: false };
    again.sound.play(named('roll-forward-reverse'), () => one);
    assert.ok(again.go(3) > 16);
    one.loop = true;
    assert.ok(again.go(3.4) < 4);
    again.go(9);
    assert.strictEqual(again.sound.playing(), 'roll-forward-reverse');
});

test('sound: the last note rings for a second and a half, whatever speed is set while it does', () => {
    for (const [before, after] of [[180, 60], [30, 180]]) {
        const { sound, go } = soundOnAClock(), set = { tempo: before, loop: false, countIn: false }, end = 0.08 + 16 * T.sixteenth(before);
        sound.play(named('roll-forward-reverse'), () => set);
        go(end + 0.3);
        set.tempo = after;
        go(end + 1.45);
        assert.strictEqual(sound.playing(), 'roll-forward-reverse', before + ' to ' + after + ' cuts it short');
        go(end + 1.55);
        assert.strictEqual(sound.playing(), null, before + ' to ' + after + ' makes it go on');
    }
});

test('sound: the count-in keeps to the slider too', () => {
    const { sound, go, clicks, notes } = soundOnAClock(), set = { tempo: 60, loop: false, countIn: true };
    sound.play(named('roll-forward-reverse'), () => set);
    go(1.1);
    set.tempo = 120;
    go(10);
    assert.strictEqual(clicks.length, 4);
    assert.ok(near(clicks[1] - clicks[0], 1) && near(clicks[3] - clicks[2], 0.5) && near(notes[0].at - clicks[3], 0.5), clicks.join(' '));
});

test('sound: a page held up for a second goes on from where it was, with nothing put in the past', () => {
    const l = named('brk-red-river-break'), { sound, own, go, notes } = soundOnAClock();
    sound.play(l, () => ({ tempo: 60, loop: false, countIn: false }));
    go(3);
    // The clock runs on and no timer gets its turn.
    own.currentTime = 4;
    go(60);
    assert.deepStrictEqual(notes.map(n => n.midi), tuneOf(l).map(n => n.midi));
    assert.ok(notes.every(n => n.at >= n.put));
    const gaps = notes.slice(1).map((n, i) => n.at - notes[i].at);
    assert.ok(Math.max(...gaps) > 0.8 && gaps.filter(gap => gap > 0.8).length === 1, 'there is one gap, of ' + Math.max(...gaps));
});

test('sound: a page about to be busy puts a second of notes on the clock first, and Stop still ends them all', () => {
    const l = named('brk-red-river-break'), tune = tuneOf(l), { sound, own, go, notes } = soundOnAClock();
    sound.ahead();
    assert.strictEqual(sound.playing(), null, 'with nothing playing there is nothing to put there');
    sound.play(l, () => ({ tempo: 60, loop: false, countIn: false }));
    go(3);
    sound.ahead();
    // The clock runs on for nine tenths of a second, and no timer gets its turn.
    own.currentTime = 3.9;
    go(20);
    assert.ok(notes.length > 50 && notes.every((n, i) => n.midi === tune[i].midi && n.at >= n.put && near(n.at, 0.08 + tune[i].t / 8, 1e-6)));
    sound.ahead();
    const put = notes.length;
    sound.stop();
    go(30);
    assert.strictEqual(notes.length, put, 'notes were put on the clock after Stop');
    // The speed changed before that second is over: it holds from the end of the second, so that no note overtakes another.
    const next = soundOnAClock(), set = { tempo: 60, loop: false, countIn: false };
    next.sound.play(l, () => set);
    next.go(3);
    next.sound.ahead();
    next.go(3.1);
    set.tempo = 180;
    next.go(20);
    assert.deepStrictEqual(next.notes.map(n => n.midi), tune.map(n => n.midi));
    next.notes.forEach((n, i) => {
        if (n.at < 4) assert.ok(near(n.at, 0.08 + tune[i].t / 8, 1e-6), 'note ' + (i + 1) + ' was on the clock already');
        if (i) assert.ok(n.at - next.notes[i - 1].at > (tune[i].t - tune[i - 1].t) * T.sixteenth(180) - 1e-6, 'note ' + (i + 1) + ' comes too soon');
    });
});

test('sound: a loop that starts on a slur from the measure before picks that note, and one with no note in it goes round in silence', () => {
    // Every measure of every tab, looped by itself, sounds something if it has a note, and the first of them on its place.
    let slurred = 0, silent = 0;
    for (const l of LICKS) {
        const r = T.read(l);
        for (let m = 0; m < r.measures; m++) {
            const { sound, go, notes } = soundOnAClock(), first = r.notes.find(n => n.t >= m * r.measure), here = first && first.t < (m + 1) * r.measure;
            sound.play(l, () => ({ tempo: 180, loop: true, countIn: false, part: [m, m] }));
            go(0.08 + 2.5 * r.measure * T.sixteenth(180));
            if (!here) { assert.strictEqual(notes.length, 0, l.id); silent++; continue; }
            if (!'tim'.includes(first.by)) slurred++;
            assert.ok(notes.length > 1 && notes[0].midi === T.pitch(first.s, first.f) && near(notes[0].at, 0.08 + (first.t - m * r.measure) * T.sixteenth(180), 1e-6), l.id + ' measure ' + (m + 1));
        }
    }
    assert.deepStrictEqual([slurred, silent], [3, 2]);
});

// A tab with a band under it, two measures of it: what the jam on the blues page is made of. The first measure's 3rd string is slid up on its second count.
const BAND = [0, 1, 2, 3, 4, 5, 6, 7].flatMap(beat => [{ t: 4 * beat, midi: 43 + beat, part: 'bass' }, { t: 4 * beat + 2, midi: 72, part: 'up' }]
    .concat(beat % 2 ? [{ t: 4 * beat, midi: 65, part: 'chop' }, { t: 4 * beat, midi: 71, part: 'chop', late: 0.005 }] : []));
const JAM = { id: 'jam', title: 'Jam', style: 'scruggs', scale: 'G major', chords: ['G', 'G'], tab: 't3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t3.0 m1.0 | ' + ROLL, band: BAND };
const jamming = (more, l = JAM) => { const all = soundOnAClock(), set = Object.assign({ tempo: 60, loop: true, countIn: false, trade: false, band: true, banjo: true, swing: 1, up: 0 }, more); all.sound.play(l, () => set); return { ...all, set }; };

test('sound: a swung tab has every note where swing puts it, and what is heard is still told as it is written', () => {
    for (const tempo of [60, 180]) for (const swing of [1, 2]) {
        const { go, notes, band } = jamming({ tempo, swing, loop: false }), six = T.sixteenth(tempo);
        for (const [t, late] of [[2, 8 / 3], [6, 20 / 3], [16, 16]]) assert.ok(near(go(0.08 + (swing === 2 ? late : t) * six), t, 0.002), 'count ' + t + ' at ' + tempo);
        go(60);
        const tune = tuneOf(JAM);
        assert.deepStrictEqual(notes.map(n => n.midi), tune.map(n => n.midi));
        notes.forEach((n, i) => assert.ok(near(n.at, 0.08 + T.swing(tune[i].t, swing) * six, 1e-6) && n.at >= n.put));
        BAND.forEach(b => assert.ok(band.some(x => x.midi === b.midi && x.part === b.part && near(x.at, 0.08 + T.swing(b.t, swing) * six + (b.late || 0), 1e-6)), 'the ' + b.part + ' at ' + b.t));
        assert.strictEqual(band.length, BAND.length);
    }
});

test('sound: shuffle put on or taken off while a tab plays is heard on the next note, with none lost, doubled or out of turn', () => {
    const l = named('brk-red-river-break'), tune = tuneOf(l), { go, notes, set } = jamming({ loop: false }, l);
    let last = -1;
    for (let at = 0.1; at < 60; at += 0.05) {
        // On and off every second and a bit, so that it falls on every part of a beat.
        set.swing = Math.floor(at / 1.13) % 2 ? 2 : 1;
        const place = go(at);
        if (place === null) break;
        assert.ok(place >= last - 0.001 && (last < 0 || place < last + 0.8), 'at ' + at.toFixed(2) + ' s the music goes from ' + last + ' to ' + place);
        last = place;
    }
    assert.deepStrictEqual(notes.map(n => n.midi), tune.map(n => n.midi));
    assert.ok(notes.every((n, i) => n.at >= n.put && (!i || n.at >= notes[i - 1].at)));
    // Put on once, it holds from there to the end.
    const on = jamming({ loop: false }, l);
    on.go(4);
    on.set.swing = 2;
    on.go(60);
    on.notes.forEach((n, i) => { if (i && on.notes[i - 1].at > 4.24) assert.ok(near(n.at - on.notes[i - 1].at, (T.swing(tune[i].t, 2) - T.swing(tune[i - 1].t, 2)) / 8, 1e-6), 'note ' + (i + 1) + ' is not swung'); });
});

test('sound: a stopped stroke is as short at any speed, and stops every string the hand is holding', () => {
    const chop = lick('t4.0:4 m1.0+i2.0+t3.0 x t4.0:4 m1.0+i2.0+t3.0 x', { id: 'chop' });
    for (const tempo of [30, 180]) {
        const { go, hushed } = jamming({ tempo, loop: false }, chop), six = T.sixteenth(tempo);
        go(0.08 + 16 * six);
        // Four strings each time: the three of the pinch, and the 4th that was still ringing under it.
        const want = [4, 12].flatMap(t => Array(4).fill(0.08 + t * six + 0.11));
        assert.strictEqual(hushed.length, want.length, tempo + ' clicks a minute');
        hushed.forEach((at, i) => assert.ok(near(at, want[i], 1e-6), 'string ' + i + ' stops at ' + at));
    }
    // A tab with no x in it stops none.
    const plain = jamming({ loop: false }, named('roll-forward'));
    plain.go(2);
    assert.deepStrictEqual(plain.hushed, []);
});

test('sound: the band plays each of its notes once every time round, and the band and the banjo can each be left out', () => {
    const rounds = 3, end = 0.08 + rounds * 4 - 0.21, count = list => list.filter(n => n.at < 0.08 + rounds * 4 - 0.01).length;
    const both = jamming();
    both.go(end);
    assert.deepStrictEqual([count(both.band), count(both.notes)], [rounds * BAND.length, rounds * tuneOf(JAM).length]);
    both.band.forEach((n, i) => {
        const b = BAND.slice().sort((x, y) => x.t - y.t)[i % BAND.length], round = Math.floor(i / BAND.length);
        assert.ok(n.midi === b.midi && n.part === b.part && near(n.at, 0.08 + 4 * round + b.t / 8 + (b.late || 0), 1e-6), 'the band’s note ' + (i + 1));
    });
    const alone = jamming({ band: false }), backing = jamming({ banjo: false });
    alone.go(end); backing.go(end);
    assert.deepStrictEqual([count(alone.band), count(alone.notes)], [0, rounds * tuneOf(JAM).length]);
    assert.deepStrictEqual([count(backing.band), count(backing.notes)], [rounds * BAND.length, 0]);
    // A tab with no band under it is all there is to hear, so it plays whatever the jam's switches say.
    const lone = jamming({ banjo: false, band: false, trade: true }, named('roll-forward'));
    lone.go(end);
    assert.strictEqual(count(lone.notes), 6 * 8);
    assert.strictEqual(lone.sound.yours(), false);
    // Switched while it plays, it is heard on the next note.
    const turned = jamming({ banjo: false });
    turned.go(4.2);
    turned.set.banjo = true;
    turned.go(8);
    assert.ok(turned.notes.length > 12 && turned.notes[0].at > 4.2 && turned.notes[0].at < 4.8, 'it comes in at ' + turned.notes[0].at);
});

test('sound: in another key the banjo goes up as a capo takes it, and the band goes the shorter way', () => {
    for (const [up, band] of [[0, 0], [2, 2], [5, 5], [7, -5]]) {
        const all = jamming({ up, loop: false });
        all.go(20);
        assert.deepStrictEqual(all.notes.map(n => n.midi), tuneOf(JAM).map(n => n.midi + up));
        assert.deepStrictEqual(all.band.map(n => n.midi), BAND.slice().sort((x, y) => x.t - y.t).map(n => n.midi + band), 'up ' + up);
    }
    // The key changed between a note and its slide: the note rings where it was picked, so it slides by its two frets and no further.
    const { go, slides, set } = jamming();
    go(3.95);
    set.up = 2;
    go(5);
    assert.deepStrictEqual(slides.map(rate => Math.round(12 * Math.log2(rate / 57) * 1000) / 1000), [2, 2]);
});

test('sound: trading, the banjo has the first time round and every second one after it, the band plays on, and it says whose turn is heard', () => {
    for (const part of [null, [1, 1]]) {
        const { sound, go, notes, band } = jamming({ trade: true, part }), long = part ? 2 : 4, turns = [];
        for (let round = 0; round < 5; round++) { go(0.08 + long * round + 0.02); turns.push(sound.yours()); go(0.08 + long * (round + 1) - 0.02); turns.push(sound.yours()); }
        assert.deepStrictEqual(turns, [false, false, true, true, false, false, true, true, false, false], 'part ' + part);
        const inRound = (list, round) => list.filter(n => n.at > 0.07 + long * round && n.at < 0.07 + long * (round + 1)).length, all = part ? tuneOf(JAM, 1, 1).length : tuneOf(JAM).length;
        assert.deepStrictEqual([0, 1, 2, 3, 4].map(round => inRound(notes, round)), [all, 0, all, 0, all]);
        assert.deepStrictEqual([0, 1, 2, 3, 4].map(round => inRound(band, round)), Array(5).fill(part ? BAND.length / 2 : BAND.length));
    }
    // The turn is the ear's: headphones a third of a second behind still hear the banjo's when the clock has gone on.
    const late = jamming({ trade: true });
    late.own.outputLatency = 0.35;
    late.go(4.2);
    assert.strictEqual(late.sound.yours(), false);
    late.go(4.5);
    assert.strictEqual(late.sound.yours(), true);
});

test('sound: trading put on in the middle leaves the turn in hand to the banjo, and taken off in the reader’s turn brings the banjo straight back', () => {
    const { sound, go, notes, set } = jamming();
    go(9);
    set.trade = true;
    go(12);
    assert.ok(notes.filter(n => n.at > 9.3 && n.at < 12.07).length > 8 && !sound.yours(), 'the third time round is still the banjo’s');
    go(13);
    assert.ok(sound.yours() && !notes.some(n => n.at > 12.07));
    set.trade = false;
    assert.strictEqual(sound.yours(), false);
    go(14);
    assert.ok(notes.some(n => n.at > 13 && n.at < 13.6), 'it is not back within half a second');
    go(20.08);
    assert.strictEqual(notes.filter(n => n.at > 16.07 && n.at < 20.07).length, tuneOf(JAM).length, 'and it stays');
});

test('sound: a slur from a note that was not sounded is picked', () => {
    // The 3rd string is picked at the start and slid a count later. The banjo is left out between the two, and comes in between them a time round after.
    const { go, notes, set } = jamming();
    // What is on the clock a fifth of a second ahead stays there, so this is after the pick, at 4.08, and before the slide, at 4.33.
    go(3.95);
    set.banjo = false;
    go(7.95);
    set.banjo = true;
    go(9);
    const after = notes.filter(n => n.at > 4.1), first = after[0];
    assert.ok(first.midi === 59 && near(first.at, 8.33, 1e-6), 'the first note is ' + first.midi + ' at ' + first.at);
    // A tab changed between the two has the same: the note its slide was written from was never sounded.
    const l = { ...JAM, tab: 'm1.0 i2.0 t3.0 m1.0 t5.0 i2.0 m1.0 t4.0 | ' + ROLL }, changed = jamming({}, l);
    changed.go(3.95);
    l.tab = JAM.tab;
    changed.sound.reread();
    changed.go(5);
    const slid = changed.notes.filter(n => n.at > 4.1)[0];
    assert.ok(slid.midi === 59 && near(slid.at, 4.33, 1e-6), 'the first note is ' + slid.midi + ' at ' + slid.at);
});

test('sound: a tab that changes while it plays goes on in the new writing from what is not yet on the clock, with nothing lost or doubled', () => {
    const other = { tab: 't3.0 i2.0 m1.0 t4.4 i2.0 m1.0 t4.2 m1.0 | t4.0 i2.1 m1.0 t5.0 i2.1 m1.0 t4.4 m1.0', band: BAND.map(b => ({ ...b, midi: b.midi + 1 })) };
    // At 74 no note falls on the very moment the clock is full up to, where rounding would settle which writing it comes from.
    const tempo = 74, six = T.sixteenth(tempo), long = 32 * six, end = 3 * long, places = list => [0, 1, 2].flatMap(round => list.map(n => ({ midi: n.midi, part: n.part, late: n.late || 0, at: 0.08 + round * long + n.t * six })));
    const told = list => list.filter(n => n.at < end).map(n => (n.part || 'banjo') + ' ' + n.midi + ' at ' + n.at.toFixed(5)).sort();
    let turns = 0;
    // At every fiftieth of a second of the second time round, up to its end and past it: as the page goes along, and after it has put a second on the clock.
    for (let turn = long; turn < 2 * long + 0.3; turn += 0.02) for (const busy of [false, true]) {
        const l = { ...JAM }, { sound, go, notes, band } = jamming({ tempo }, l);
        go(turn);
        if (busy) sound.ahead();
        // The player looks at the clock every 30 ms and fills it a fifth of a second ahead.
        const full = busy ? turn + 1 : Math.floor(turn / 0.03 + 1e-6) * 0.03 + 0.2;
        Object.assign(l, other);
        sound.reread();
        go(end);
        const want = [[tuneOf(JAM), tuneOf(l)], [BAND, l.band]].flatMap(([was, will]) => places(was).filter(n => n.at < full).concat(places(will).filter(n => n.at >= full)));
        assert.ok(!want.some(n => near(n.at, full, 1e-6)));
        assert.deepStrictEqual(told(notes.concat(band)), told(want.map(n => ({ ...n, at: n.at + n.late }))), 'changed at ' + turn.toFixed(2) + (busy ? ', after a second was put on the clock' : ''));
        turns++;
    }
    assert.ok(turns > 300, turns + ' changes');
});

test('sound: a tab that changes while it is counted in keeps its count, and a change never turns the turn', () => {
    const l = { ...JAM }, { sound, go, notes, clicks } = jamming({ countIn: true }, l);
    go(1.5);
    Object.assign(l, { tab: ROLL + ' | ' + ROLL });
    sound.reread();
    go(5);
    assert.deepStrictEqual([clicks.length, notes[0].midi, Math.round(notes[0].at * 100) / 100], [4, 55, 4.08]);
    assert.strictEqual(notes.filter(n => n.at < 5).length, 4);
    // In each turn, and in the last moment before each.
    const trade = jamming({ trade: true }), turns = [];
    for (let at = 0.5; at < 16; at += 0.25) { trade.go(at); trade.sound.reread(); trade.go(at + 0.01); turns.push(Number(trade.sound.yours())); }
    assert.match(turns.join(''), /^0{14,16}1{15,17}0{15,17}1{14,16}$/);
    // With nothing playing there is nothing to read again.
    const none = soundOnAClock();
    none.sound.reread();
    assert.strictEqual(none.sound.playing(), null);
    // After the last note of a tab that does not go round, a change brings nothing back.
    const over = jamming({ loop: false }), end = over.go(4.3) && over.notes.length;
    over.sound.reread();
    over.go(6);
    assert.strictEqual(over.notes.length, end);
    assert.strictEqual(over.sound.playing(), null);
});

test('the band’s bass is in tune, starts and ends without a click, and dies away', () => {
    for (const midi of [33, 36, 43, 53]) for (const rate of [22050, 24000]) {
        const s = P.bass(rate, midi), peak = Math.max(...s.data.map(Math.abs));
        assert.ok(near(peak, 1, 1e-6) && s.tune === 1);
        const heard = P.pitchOf(s.data, rate, P.freq(midi), 0.25, 0.2).hz;
        assert.ok(Math.abs(P.cents(heard, P.freq(midi))) < 5, 'midi ' + midi + ' at ' + rate + ' is ' + P.cents(heard, P.freq(midi)).toFixed(2) + ' cents out');
        // A tone an octave up fits the same period twice over. This one does not repeat in half of it.
        assert.ok(P.pitchOf(s.data, rate, 2 * P.freq(midi), 0.25, 0.2).match < 0.9, 'midi ' + midi + ' sounds an octave up');
        const level = from => Math.max(...s.data.slice(from * rate, (from + 0.05) * rate).map(Math.abs));
        assert.ok(Math.abs(s.data[0]) < 0.001 && Math.abs(s.data[1]) < 0.05 && level(1.2) < level(0.05) / 10, 'midi ' + midi);
        assert.ok(s.data.length < 1.5 * rate);
    }
    // The chop's strings are the banjo's own model, damped: gone in a sixth of a second and a tenth.
    for (const [part, gone] of [['chop', 0.17], ['up', 0.1]]) {
        const s = P.string(48000, 65, P.DAMPED[part]), level = from => Math.max(...s.data.slice(from * 48000, (from + 0.02) * 48000).map(Math.abs));
        assert.ok(level(gone) < level(0) / 50, part + ' still sounds: ' + level(gone) / level(0));
    }
});

test('the modelled string is in tune and dies away', () => {
    for (const midi of [50, 55, 59, 62, 67, 74]) {
        const s = P.string(48000, midi, P.STRING);
        // The page plays it back at `tune` times its own rate.
        const heard = P.pitchOf(s.data, 48000, P.freq(midi) / s.tune, 0.05, 0.1).hz * s.tune;
        assert.ok(Math.abs(P.cents(heard, P.freq(midi))) < 2, 'midi ' + midi + ' is ' + P.cents(heard, P.freq(midi)).toFixed(2) + ' cents out');
        const level = from => Math.max(...s.data.slice(from * 48000, (from + 0.05) * 48000).map(Math.abs));
        assert.ok(level(1.2) < level(0.05) / 10, 'midi ' + midi + ' is still ringing loudly after 1.2 s');
    }
    assert.ok(Math.abs(P.freq(69) - 440) < 1e-9);
});

// ---- Each page's own licks --------------------------------------------------------

const JOBS = ['roll', 'exercise', 'position', 'melody', 'kickoff', 'fill', 'to-c', 'd-to-g', 'tag', 'ending', 'break', 'backup', 'turnaround'];
// The page on building a break is one tune taken a long way, so it holds fewer, longer tabs than a page of licks.
// The front page holds only the tabs its three sections open with, each one a copy from another page.
const FEWEST = { breaks: 21, songs: 60, front: 11 };
const named = id => LICKS.find(l => l.id === id);
const picks = id => T.read(named(id)).notes.filter(n => 'tim'.includes(n.by));

test('every lick on every page passes every rule', () => {
    for (const [page, licks] of Object.entries(PAGES)) {
        assert.ok(licks.length >= (FEWEST[page] || 20), page + ': only ' + licks.length + ' licks were read');
        for (const l of licks) assert.deepStrictEqual(T.check(l), [], l.id);
    }
});

test('every lick is filed: an id no other lick has, a title, a job, its page’s style, when to use it and where it came from', () => {
    assert.strictEqual(new Set(LICKS.map(l => l.id)).size, LICKS.length, 'two licks share an id');
    // A title is how a lick is named back when one is wrong, so no page may use one twice.
    for (const [page, licks] of Object.entries(PAGES)) assert.strictEqual(new Set(licks.map(l => l.title)).size, licks.length, page + ' uses a title twice');
    for (const [page, licks] of Object.entries(PAGES)) for (const l of licks) {
        assert.match(l.id, /^[a-z0-9-]+$/, l.id);
        assert.ok(l.title && l.use && l.from, l.id + ' needs a title, a use and a from');
        assert.ok(JOBS.includes(l.job), l.id + ' has job ' + l.job);
        // The pentatonics page is about a scale and the blues page about twelve bars, not a style, and the songs page and the front page set the three styles side by side: each lick on those four keeps the style it is played in.
        if (['pentatonics', 'songs', 'blues', 'front'].includes(page)) assert.ok(T.STYLES.includes(l.style), l.id + ' has style ' + l.style);
        // The page on building a break plays one tune in all three styles, and one break changes style as it goes.
        else if (page !== 'breaks') assert.strictEqual(l.style, page, l.id);
        // A date Kyle played it and said it is right, or nothing.
        assert.match(l.played, /^(\d{4}-\d{2}-\d{2})?$/, l.id);
        assert.strictEqual(typeof l.ask, 'string', l.id);
    }
    for (const page of ['pentatonics', 'songs', 'blues', 'front']) assert.deepStrictEqual([...new Set(PAGES[page].map(l => l.style))].sort(), T.STYLES.slice().sort(), page + ' leaves a style out');
    // Only the break in three styles and its joins change style. Every other tab anywhere is in one.
    assert.deepStrictEqual(LICKS.filter(l => Array.isArray(l.style)).map(l => l.id), ['brk-whole', 'brk-join-1', 'brk-join-2', 'brk-join-3']);
});

// The tabs Kyle has played and ticked in his checklist: the day, then the tab and its chords as he played them. His tick covers
// notes, chords, fingers and length, so a tab that changes in any of them loses its date until he has played it again.
const PLAYED = {
    'roll-lick': ['2026-12-29', 't3.0 m1.0 t5.0 i3.0 m1.0 i3.0 t4.0 m1.0', ['G']],
    'phrase-dressed': ['2026-12-29', 't3.0 m1.0 t3.2 s3.4 m1.0 t5.0 m1.0 t5.0 | m1.0h2 t5.0 m1.2 t4.2 i2.0h1 t5.0 m1.2 t5.0 | m1.0 t5.0 i2.1 t4.0 i3.0h2 m1.0 t4.0 m1.0 | t3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0', ['G', 'C', 'D7', 'G']],
    'fill-g-stock': ['2026-12-29', 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0', ['G']],
    'tag-stock': ['2026-12-29', 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G']],
    'ending-double-tag': ['2026-12-29', 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0 | t3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G', 'G']],
    'brk-licks': ['2026-12-29', 'r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0 | t3.0 i2.0 t5.0 m1.0 t3.2 m1.0 t3.4 m1.0 | i2.1 t4.2 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2 | t3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0 | t3.0h2 i2.1 m1.0 t5.0 i2.1 m1.0 t4.4 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0 | t3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['', 'G', 'G', 'C', 'G', 'D7', 'G', 'G', 'G']],
    'ending-shave': ['2026-12-29', 'm1.5+t3.0:4 m1.0 i2.3 m1.2+t4.2:4 m1.0+t4.0:4 | r:4 m1.4+t4.4:4 m1.5+t3.0:4 r:4', ['G', ['D7', 'G']]],
    'ss-g-run': ['2026-12-29', 't3.0 i3.2 t3.3 h3.4 t1.0 i1.2 t1.5:4', ['G']],
    'ss-ending-shave': ['2026-12-29', 't1.5:4 t1.0 i1.0 t1.2:4 t1.0:4 | r:4 t1.4:4 t1.5:4 r:4', ['G', ['D7', 'G']]],
    'brk-devils-dream-a-melodic': ['2026-12-29', 'r:12 m1.0 i2.5 | t5.0 m1.4 t5.0 m1.0 t5.0 m1.4 t5.0 m1.0 | t5.0 m1.4 t5.0 m1.0 i2.5 m1.0 t3.5 i2.0 | t3.5 i2.5 t4.7 i2.5 t3.5 i2.5 t4.7 i2.5 | t3.5 i2.5 t4.7 i2.5 t5.0 m1.4 i2.5 m1.0 | t5.0 m1.4 t5.0 m1.0 t5.0 m1.4 t5.0 m1.0 | t5.0 m1.4 t5.0 m1.0 i2.5 m1.0 t3.5 i2.0 | t3.5 i2.5 m1.0 t3.5 m2.0 i3.0 t4.7 i3.0 | t4.0 h4.4 i3.0 t4.4 i3.0:4 r:4', ['', 'G', 'G', 'D7', 'D7', 'G', 'G', ['Am', 'G'], 'G']],
    'brk-arkansas-b-single': ['2026-12-29', 't1.12 i1.10 t1.9 i1.12 t1.10 i1.9 t2.10 i1.10 | t2.12 i2.10 t3.12 i2.12 t2.10 i3.11 t4.12 i3.11 | t3.12 i3.11 t3.12 i2.12 t2.10 i2.9 t2.10 i1.10 | t2.12 i2.10 t2.12 i1.12 t2.10 i1.12 t4.12 i3.11 | t1.12 i1.10 t1.9 i1.12 t1.10 i1.9 t2.10 i1.10 | t2.12 i2.10 t3.12 i2.12 t2.10 i3.11 t1.0:4 | t1.5 i1.4 t1.5 i1.0 t2.5 i1.5 t2.3 i3.5 | t3.4 i3.0 t3.2 i4.4 t3.0:4 r:4', [['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'C'], ['D', 'G']]],
    'brk-arkansas-b-melodic': ['2026-12-29', 'm1.12 t5.10 i2.12 m1.12 t5.10 m1.9 i2.10 t5.10 | m1.9 i2.10 t5.0 m1.9 i2.10 t3.11 m1.0 i2.10 | t5.0 i3.11 t5.0 m1.9 i2.10 t3.13 i2.10 t5.10 | m1.9 i2.10 t5.9 m1.12 i2.10 t3.11 m1.0 i2.10 | m1.12 t5.10 i2.12 m1.12 t5.10 m1.9 i2.10 t5.10 | m1.9 i2.10 t5.0 m1.9 i2.10 t3.11 m1.0:4 | t5.0 m1.4 t5.0 m1.0 i2.5 t5.0 m1.0 t3.5 | i2.0 t4.5 i3.2 t4.4 i3.0:4 r:4', [['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'C'], ['D', 'G']]],
    'brk-hornpipe-b-single': ['2026-12-29', 'r:12 t3.2 i3.0 | t4.4 i3.2 t2.3 i3.2 t4.4 i3.2 t2.3 i3.2 | t3.4 i3.2 t4.5 i3.4 t4.5 i3.2 t3.4 i3.2 | t4.6 i3.4 t2.5 i3.4 t4.6 i3.4 t2.5 i3.4 | t3.6 i3.4 t4.7 i3.6 t4.7 i3.9 t2.8 i2.7 | t2.8 i1.7 t1.9 i1.7 t1.9 i1.7 t2.8 i2.7 | t2.8 i2.7 t3.9 i3.7 t3.7 i3.6 t4.9 i4.7 | t4.9 i3.7 t3.6 i3.9 t3.7 i2.7 t3.9 i2.8 | t2.7 i1.7 t3.7 i2.7 t1.0:4 r:4', ['', 'D', 'G', 'E7', 'A', 'Em', 'A7', ['A7', 'D'], 'D']],
    'brk-hornpipe-b-melodic': ['2026-12-29', 'r:12 t4.7 i3.0 | t4.4 i3.2 m1.0 i3.2 t4.4 i3.2 m1.0 t3.2 | i2.0 t4.7 i3.0 t4.4 i3.0 m1.0 t3.4 p3.2 | t3.1 i2.0 m1.2 i2.0 t3.1 i2.0 m1.2 i2.0 | t3.6 i2.0 t4.7 i3.0 t4.7 i2.5 m1.5 i2.7 | m1.5 t5.7 m1.9 t5.7 m1.9 t5.7 m1.5 i2.7 | m1.5 p1.4 i2.5 t3.7 m1.0 t3.6 i2.0 t4.7 | i2.0 m1.0 t3.6 i2.5 t3.7 m1.4 i2.5 m1.5 | i2.7 p2.5 m1.0 t3.6 m1.0:4 r:4', ['', 'D', 'G', 'E7', 'A', 'Em', 'A7', ['A7', 'D'], 'D']],
    'brk-b-melodic': ['2026-12-29', 'r:12 m1.12 t5.10 | m1.9 t5.0 m1.9 t5.10 m1.12:4 t5.10 m1.9 | i2.10 t3.11 i2.10 m1.9 t5.10:4 m1.12 t5.10 | m1.9 t5.0 m1.9 t5.10 m1.12:4 t5.10 m1.9 | i2.10 t5.0 i2.7 t3.9 m1.0:4 m1.12 t5.10 | m1.9 t5.0 m1.9 t5.10 m1.12:4 t5.10 m1.9 | i2.10 t3.11 i2.10 m1.9 t5.10:4 i2.12 t5.10 | m1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10 | t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G']],
    'chords-one-roll': ['2026-12-29', 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0 | t3.0 i2.1 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 | t3.2 i2.1 t5.0 m1.0 t4.0 i2.1 t5.0 m1.0 | t3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0', ['G', 'C', 'D7', 'G']],
    'roll-forward-reverse': ['2026-12-29', 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['G']],
    'roll-alternating-thumb': ['2026-12-29', 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0', ['G']],
    'roll-forward': ['2026-12-29', 't3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0', ['G']],
    'roll-forward-2nd': ['2026-12-29', 't2.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0', ['G']],
    'roll-foggy-mountain': ['2026-12-29', 'i2.0 m1.0 t2.0 m1.0 t5.0 i2.0 m1.0 t5.0', ['G']],
    'roll-middle-leading': ['2026-12-29', 'm1.0 i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 t5.0', ['G']],
    'move-slide': ['2026-12-29', 't3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0', ['G']],
    'move-hammer': ['2026-12-29', 't4.0h2 i2.0 t5.0 m1.0 t4.0h2 i2.0 t5.0 m1.0', ['G']],
    'move-pull': ['2026-12-29', 'm1.2p0 t5.0 i2.0 m1.2p0 t5.0 i2.0 m1.0 t5.0', ['G']],
    'ss-one-string': ['2026-12-29', 't3.0 i3.0 t3.0 i3.0 t3.0 i3.0 t3.0 i3.0', ['G']],
    'ss-two-a-string': ['2026-12-29', 't4.0 i4.2 t3.0 i3.2 t2.0 i2.1 t1.0 i1.2 | t1.2 i1.0 t2.1 i2.0 t3.2 i3.0 t4.2 i4.0', ['G', 'G']],
    'ss-three-a-string': ['2026-12-29', 't3.0 i3.0 t3.0 i2.0 t2.0 i2.0 t1.0 i1.0 | t1.0 i1.0 t1.0 i2.0 t2.0 i2.0 t3.0 i3.0', ['G', 'G']],
    'ss-middle-crossing': ['2026-12-29', 't4.0 i4.2 t4.4 m3.0 t3.2 i3.4 t3.5 m2.3', ['G']],
    'mel-hand-open': ['2026-12-29', 'i3.0 t4.0 i2.0 t3.0 m1.0 i2.0 m1.0 t5.0', ['G']],
    'mel-pairs': ['2026-12-29', 'i3.0 t4.7 i3.0 t4.7 i2.0 t3.5 i2.0 t3.5 | m1.0 i2.5 m1.0 i2.5 m1.4 t5.0 m1.4 t5.0', ['G', 'G']],
    'roll-backward': ['2026-12-29', 'm1.0 i2.0 t5.0 m1.0 i2.0 t5.0 m1.0 i2.0', ['G']],
    'ss-box-g': ['2026-12-29', 't4.5 i3.2 t3.4 i2.3 t2.5 i2.3 t3.4 i3.2 | t4.5:16', ['G', 'G']],
    'mel-above': ['2026-12-29', 't5.0 i2.10 m1.9 i2.10 m1.9 t5.10 m1.9 t5.10 | m1.12 t5.10 m1.9 i2.10 t5.0:8', ['G', 'G']],
    'brk-b-bare': ['2026-12-29', 'r:12 m1.12:4 | m1.9:4 m1.9:4 m1.12:4 m1.10:4 | m1.7:4 m1.7:4 m1.10:4 m1.12:4 | m1.9:4 m1.9:4 m1.12:4 m1.10:4 | m1.7:4 m1.4:4 m1.0:4 m1.12:4 | m1.9:4 m1.9:4 m1.12:4 m1.10:4 | m1.7:4 m1.7:4 m1.10:4 m1.9:4 | m1.12:4 t5.0:4 m1.10:4 m1.4:4 | t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G']],
    'brk-capo-check': ['2026-12-29', 't5.0:4 m1.5:4 t5.0:4 m1.5:4', ['G']],
    'pent-five': ['2026-12-29', 't3.0 i3.2 t2.0 i1.0 t1.2 i1.5:6 | t1.5 i1.2 t1.0 i2.0 t3.2 i3.0:6', ['G', 'G']],
    'pent-open-roll': ['2026-12-29', 't4.0h2 i2.0 m1.0 t3.0h2 i2.0 m1.0 t5.0 m1.0 | t3.2s4 i2.0 m1.0 t5.0 m1.2p0 i2.0 t3.0:4', ['G', 'G']],
    'pent-box-0': ['2026-12-29', 't4.0 i4.2 t3.0 i3.2 t2.0 i2.3 t1.2 i1.0 | t2.0 i3.2 t3.0:12', ['G', 'G']],
    'pent-open-mel': ['2026-12-29', 'i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 i2.5 m1.0 | i2.0 t4.7 i3.0:12', ['G', 'G']],
    'pent-box-2': ['2026-12-29', 't4.2 i4.5 t3.2 i3.4 t2.3 i2.5 t1.5 i1.2 | t2.3 i3.4 t3.2 i4.5:10', ['G', 'G']],
    'pent-box-4': ['2026-12-29', 't4.5 i4.7 t3.4 i3.7 t2.5 i2.8 t1.7 i1.5 | t2.5 i3.7 t3.4 i4.7 t4.5:8', ['G', 'G']],
    'pent-box-7': ['2026-12-29', 't4.7 i4.9 t3.7 i3.9 t2.8 i2.10 t1.9 i1.7 | t2.8:16', ['G', 'G']],
    'pent-box-9': ['2026-12-29', 't4.9 i4.12 t3.9 i3.12 t2.10 i2.12 t1.12 i1.9 | t2.10 i3.12:14', ['G', 'G']],
    'pent-high-roll': ['2026-12-29', 't3.7 i2.8 m1.9 t5.0 i2.8 m1.7 t5.0 m1.9 | t3.7 i2.8 m1.9 t3.9 i2.8 m1.7 i2.8:4', ['G', 'G']],
    'pent-mel-climb': ['2026-12-29', 'i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 i2.10 m1.9 | t5.0 m1.12 i2.10 m1.9 t5.0:8', ['G', 'G']],
    'pent-to-c-stay': ['2026-12-29', 't3.0 i3.2 t2.0 i1.0 t2.0 i3.2 t2.0 i1.0 | t1.2 i1.0 t2.0 i3.2 t3.0:8', ['G', 'C']],
    'pent-to-c-follow': ['2026-12-29', 't3.0 i3.2 t2.0 i1.0 t2.0 i3.2 t2.0 i1.0 | t1.2 i1.0 t2.1 i3.2 t3.0:8', ['G', 'C']],
    'pent-d-to-g-stay': ['2026-12-29', 't1.0 i1.2 t1.0 i2.0 t3.2 i3.0 t4.2 i4.0 | t3.0 i2.0 t1.0 i2.0 t3.0:8', ['D', 'G']],
    'pent-d-to-g-follow': ['2026-12-29', 't1.0 i1.2 t1.0 i2.0 t3.2 i4.4 t4.2 i4.0 | t3.0 i2.0 t1.0 i2.0 t3.0:8', ['D', 'G']],
    'pent-c-box': ['2026-12-29', 't4.7 i4.10 t3.7 i3.9 t2.8 i2.10 t1.10 i1.7 | t2.8 i3.9 t3.7 i4.10:10', ['C', 'C']],
    'pent-d-box': ['2026-12-29', 't4.7 i4.9 t3.7 i3.9 t2.7 i2.10 t1.9 i1.7 | t2.7 i3.9 t3.7:12', ['D', 'D']],
    'pent-c-roll': ['2026-12-29', 't3.9 i2.8 m1.10 t5.0 i2.8 m1.7 t5.0 m1.10 | t3.9 i2.8 m1.7 t3.7 i2.8 t3.9 m1.10:4', ['C', 'C']],
    'pent-d-roll': ['2026-12-29', 't3.7 i2.7 m1.7 t4.0 i2.7 m1.9 t4.0 m1.7 | t3.7 i2.7 m1.7 t3.9 i2.7 m1.7 t3.7:4', ['D', 'D']],
    'pent-c-mel': ['2026-12-29', 't4.10 m1.0 i3.9 t5.0 i2.10 m1.10 i2.10 t5.0 | i3.9 m1.0 t4.10:12', ['C', 'C']],
    'pent-d-mel': ['2026-12-29', 'm1.0 t3.9 i2.7 m1.7 i2.7 t3.9 m1.0 i2.0 | t4.7 i2.0 m1.0:12', ['D', 'D']],
    'pent-minor-five': ['2026-12-29', 't3.0 i3.3 t2.1 i1.0 t1.3 i1.5:6 | t1.5 i1.3 t1.0 i2.1 t3.3 i3.0:6', ['G', 'G']],
    'pent-minor-box': ['2026-12-29', 't4.3 i4.5 t3.3 i3.5 t2.3 i2.6 t1.5 i1.3 | t2.3 i3.5 t3.3 i4.5:10', ['G', 'G']],
    'pent-fill-g-blue': ['2026-12-29', 't1.5 i1.3 t2.3 i3.3 h3.4 i2.3 t4.5:4', ['G']],
    'pent-em-roll': ['2026-12-29', 't4.2 i2.0 m1.2 t5.0 m1.2p0 i2.0 t4.2:4', ['Em']],
    'pent-am-box': ['2026-12-29', 't4.5 i4.7 t3.5 i3.7 t2.5 i2.8 t1.7 i1.5 | t2.5 i3.7 t3.5 i4.7:10', ['Am', 'Am']],
    'pent-fill-g-mid': ['2026-12-29', 't1.5 i1.7 t1.5 i2.5 t3.7 i3.4 t4.7 i4.5', ['G']],
    'pent-fill-g-fall': ['2026-12-29', 't5.0 i2.5 m1.0 i2.5 m1.0 i2.0 t4.7 i3.0', ['G']],
    'pent-tag': ['2026-12-29', 'm1.2p0 i2.0 t3.2s4 m1.0 t5.0 i2.0 t4.0h2 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G']],
    'phrase-bare': ['2026-12-29', 't3.0:4 i2.0:4 m1.0:4 m1.0:4 | m1.2:4 m1.2:4 i2.1:8 | m1.0:4 i2.1:4 t3.2:8 | t3.0:16', ['G', 'C', 'D7', 'G']],
    'phrase-rolled': ['2026-12-29', 't3.0 m1.0 i2.0 t5.0 m1.0 t5.0 m1.0 t5.0 | m1.2 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 t5.0 | m1.0 t5.0 i2.1 t4.0 i3.2 m1.0 t4.0 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['G', 'C', 'D7', 'G']],
    'kick-to-g': ['2026-12-29', 'm1.0+t5.0:4 t4.0 i2.0 t4.2 m1.0 t4.4 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['', 'G']],
    'kick-to-b': ['2026-12-29', 'm1.0+t5.0:4 t3.0 m1.0 t5.0 m1.0 t3.2 m1.0 | i2.0 m1.0 t2.0 m1.0 t5.0 i2.0 m1.0 t5.0', ['', 'G']],
    'kick-to-d': ['2026-12-29', 'm1.0+t5.0:4 t4.0 m1.0 t5.0 m1.0 t3.0 i2.0 | m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 t3.0 m1.0', ['', 'G']],
    'kick-pickup': ['2026-12-29', 'r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0', ['', 'G']],
    'fill-g-slides': ['2026-12-29', 't3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0', ['G']],
    'fill-g-pull': ['2026-12-29', 'm1.2p0 t5.0 i2.0 m1.0 t5.0 i2.0 t3.0 m1.0', ['G']],
    'fill-g-high': ['2026-12-29', 't2.8 m1.9 t5.0 i2.8 m1.9 t5.0 i2.8 m1.9 | i2.10 h2.12 m1.12 t5.0 i2.8 m1.9 t5.0 m1.9', ['G', 'G']],
    'to-c-seventh': ['2026-12-29', 't3.0 i2.0 m1.0 t5.0 i2.0 m1.3 t5.0 m1.3 | t4.2 i2.1 m1.2 t5.0 m1.2 i2.1 t4.2 m1.2', ['G', 'C']],
    'to-c-walk': ['2026-12-29', 't3.0 i2.0 t5.0 m1.0 t3.2 m1.0 t3.4 m1.0 | i2.1 t4.2 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2', ['G', 'C']],
    'd-to-g-run': ['2026-12-29', 'm1.0 t5.0 i2.1 t4.0 i2.0 m1.0 t3.2 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['D7', 'G']],
    'd-to-g-leading': ['2026-12-29', 't3.0h2 i2.1 m1.0 t5.0 i2.1 m1.0 t4.4 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['D7', 'G']],
    'ss-scale-open': ['2026-12-29', 't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5 | t1.5 i1.4 t1.2 i1.0 t2.1 i2.0 t3.2 i3.0', ['G', 'G']],
    'ss-scale-closed': ['2026-12-29', 't4.5 i3.2 t3.4 i3.5 t2.3 i2.5 t1.4 i1.5 | t1.5 i1.4 t2.5 i2.3 t3.5 i3.4 t3.2 i4.5', ['G', 'G']],
    'ss-box-c': ['2026-12-29', 't4.10 i3.7 t3.9 i2.8 t2.10 i2.8 t3.9 i3.7 | t4.10:16', ['C', 'C']],
    'ss-box-d': ['2026-12-29', 't4.12 i3.9 t3.11 i2.10 t2.12 i2.10 t3.11 i3.9 | t4.12:16', ['D', 'D']],
    'ss-phrase-bare': ['2026-12-29', 't3.0:4 t2.0:4 t1.0:4 t1.0:4 | t1.2:4 t1.2:4 t2.1:8 | t1.0:4 t2.1:4 t3.2:8 | t3.0:16', ['G', 'C', 'D7', 'G']],
    'ss-phrase-run': ['2026-12-29', 't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 | t1.2 i1.4 t1.2 i1.0 t2.1 i2.0 t2.1 i1.2 | t1.0 i1.2 t2.1 i2.0 t3.2 i3.0 t3.2 i3.4 | t3.0 i3.2 t3.4 i3.2 t3.0:8', ['G', 'C', 'D7', 'G']],
    'ss-phrase-dressed': ['2026-12-29', 't3.0 i3.2 t3.3s4 i2.1 t1.0 i1.2 t1.0 i1.4 | t1.0h2 i1.4 t1.2 i1.0 t2.0h1 i2.0 t2.1 i1.2 | t1.0 i1.2 t2.1 i2.0 t3.0h2 i3.0 t3.2 i3.4 | t3.0 i3.2 t3.3 h3.4 t1.0 i1.2 t1.5:4', ['G', 'C', 'D7', 'G']],
    'ss-kick-to-g': ['2026-12-29', 'r:8 r i4.0 t4.2 i4.4 | t3.0 i3.2 t3.4 i3.2 t3.0:8', ['', 'G']],
    'ss-kick-to-b': ['2026-12-29', 'r:8 r i4.4 t3.0 i3.2 | t2.0 i2.1 t2.3 i2.1 t2.0:8', ['', 'G']],
    'ss-kick-to-d': ['2026-12-29', 'r:8 r i3.2 t2.0 i2.1 | t1.0 i1.2 t1.4 i1.2 t1.0:8', ['', 'G']],
    'ss-fill-g-fall': ['2026-12-29', 't1.5 i1.2 t2.3 i2.0 t3.2 i3.0 t4.2 i4.4', ['G']],
    'ss-fill-g-blue': ['2026-12-29', 't1.0 i1.3 t1.2 i1.0 t3.3 i3.2 t3.0:4', ['G']],
    'ss-fill-g-high': ['2026-12-29', 't3.7 i3.9 t2.8 i2.10 t1.9 i1.7 t2.8:4', ['G']],
    'ss-to-c-walk': ['2026-12-29', 't3.0 i3.2 t3.4 i3.0 t3.2 i3.4 t2.3 i2.0 | t2.1 i1.2 t1.5 i1.2 t2.1:8', ['G', 'C']],
    'ss-to-c-seventh': ['2026-12-29', 't3.0 i2.0 t1.0 i1.3 t1.2 i1.0 t2.0 i2.3 | t2.1 i1.2 t1.5 i1.2 t2.1:8', ['G', 'C']],
    'ss-d-to-g-fall': ['2026-12-29', 't1.4 i1.0 t2.1 i2.0 t3.2 i3.0 t4.2 i4.4 | t3.0 i3.2 t3.4 i3.2 t3.0:8', ['D7', 'G']],
    'ss-d-to-g-chord': ['2026-12-29', 't4.0 i4.4 t3.2 i3.5 t3.4 i3.2 t4.4 i3.2 | t3.0 i3.2 t3.4 i3.2 t3.0:8', ['D7', 'G']],
    'ss-tag': ['2026-12-29', 't3.0 i3.2 t3.3 h3.4 t1.0 i1.2 t1.5:4 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G']],
    'mel-scale-g': ['2026-12-29', 'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.4 t5.0 | m1.4 i2.5 m1.0 t3.5 i2.0 t4.7 i3.0:4', ['G', 'G']],
    'mel-below': ['2026-12-29', 'i3.0 t4.4 i3.0 t4.7 i2.0 t4.7 i3.0 t4.4 | i3.0:16', ['G', 'G']],
    'mel-top-turn': ['2026-12-29', 'm1.0 i2.5 m1.4 t5.0 m1.7 t5.0 m1.4 i2.5 | m1.0:16', ['D', 'D']],
    'mel-seq-up': ['2026-12-29', 'i3.0 t4.7 i2.0 t4.7 i2.0 t3.5 i2.0 t3.5 | m1.0 t3.5 m1.0 i2.5 m1.0 i2.5 m1.4 t5.0', ['G', 'G']],
    'mel-seq-down': ['2026-12-29', 't5.0 m1.4 i2.5 m1.4 i2.5 m1.0 i2.5 m1.0 | t3.5 m1.0 t3.5 i2.0 t3.5 i2.0 t4.7 i3.0', ['G', 'G']],
    'mel-phrase-bare': ['2026-12-29', 'i3.0:4 i2.0:4 m1.0:4 m1.0:4 | i2.5:4 i2.5:4 t3.5:8 | m1.0:4 t3.5:4 t4.7:8 | t3.0:16', ['G', 'C', 'D7', 'G']],
    'mel-phrase-run': ['2026-12-29', 'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 | i2.5 m1.4 i2.5 m1.0 t3.5:8 | m1.0 i2.5 t3.5 i2.0 t4.7:8 | t3.0:16', ['G', 'C', 'D7', 'G']],
    'mel-phrase-dressed': ['2026-12-29', 'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 | i2.5 m1.4 i2.5 m1.0 t3.5 m1.0 i2.5 t3.5 | m1.0 i2.5 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 | t3.0 i2.0 m1.0 t3.5 i2.0 t4.7 i3.0:4', ['G', 'C', 'D7', 'G']],
    'mel-kick-to-g': ['2026-12-29', 'r:8 r t3.5 i2.0 t4.7 | i3.0 t4.7 i2.0 t4.7 i3.0:8', ['', 'G']],
    'mel-kick-to-g-high': ['2026-12-29', 'r:8 r m1.0 i2.5 m1.4 | t5.0 m1.4 i2.5 m1.4 t5.0:8', ['', 'G']],
    'mel-kick-to-b': ['2026-12-29', 'r:8 r t4.4 i3.0 t4.7 | i2.0 t4.7 i3.0 t4.7 i2.0:8', ['', 'G']],
    'mel-kick-to-d': ['2026-12-29', 'r:8 r t4.7 i2.0 t3.5 | m1.0 i2.5 m1.0 i2.0 m1.0:8', ['', 'G']],
    'mel-fill-g-dip': ['2026-12-29', 'm1.0 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0', ['G']],
    'mel-fill-g-arch': ['2026-12-29', 'i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 i2.0 t3.0', ['G']],
    'mel-fill-g-turn': ['2026-12-29', 't5.0 m1.4 i2.5 m1.4 t5.0 m1.4 i2.5 m1.0', ['G']],
    'mel-fill-g-threes': ['2026-12-29', 'm1.0 t3.5 i2.0 t3.5 i2.0 t4.7 i2.0 t4.7 | i3.0 t4.7 i3.0 t4.4 i3.0:8', ['G', 'G']],
    'mel-to-c-walk': ['2026-12-29', 'i2.0 t4.7 i3.0 t4.7 i2.0 t3.5 m1.0 i2.0 | t3.5 m1.0 i2.5 m1.0 t3.5:8', ['G', 'C']],
    'mel-to-c-seventh': ['2026-12-29', 't5.0 m1.3 i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 | t3.5 m1.0 i2.5 m1.0 t3.5:8', ['G', 'C']],
    'mel-d-to-g-walk': ['2026-12-29', 't4.4 i3.0 t4.7 i2.0 t4.7 m1.0 i3.5 t4.7 | i3.0 t4.7 i2.0 t4.7 i3.0:8', ['D7', 'G']],
    'mel-d-to-g-climb': ['2026-12-29', 't4.7 i2.0 t3.5 m1.0 t3.5 m1.0 i2.5 m1.4 | t5.0 m1.4 i2.5 m1.4 t5.0:8', ['D7', 'G']],
    'mel-tag': ['2026-12-29', 'm1.0 i2.5 t5.0 m1.0 i2.0 t4.7 i3.0 t4.4 | i3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G']],
    'mel-ending': ['2026-12-29', 'm1.12 t5.10 m1.9 t5.10 m1.9 i2.10 m1.9 i2.10 | t5.0 m1.4 i2.5 m1.0 i2.0 t3.5 i2.0 t4.7 | i3.0:4 m1.0+i2.0+t5.0:4 r:8', ['G', 'G', 'G']],
    'brk-a-bare': ['2026-12-29', 'r:12 t5.0:4 | m1.0:4 t3.0:4 m1.0:4 t3.0:4 | m1.0:4 t5.0:4 t5.0:4 m1.4:4 | m1.0:4 t3.0:4 m1.0:4 t3.0:4 | i2.1:4 t3.2:4 t3.2:4 i2.0:4 | m1.0:4 t3.0:4 m1.0:4 t3.0:4 | m1.0:4 t5.0:4 t5.0:4 m1.9:4 | m1.12:4 t5.0:4 m1.10:4 m1.4:4 | t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G']],
    'brk-a-scruggs': ['2026-12-29', 'r:12 t5.0 i2.5 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | m1.0 i2.0 t5.0 m1.0 t5.0 i2.0 m1.4 p1.2 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t5.0 m1.0 | i2.1 m1.0 t3.2 m1.0 t3.2 m1.0 i2.0 h2.1 | m1.0 i2.0 t3.0 i2.0 m1.0 i3.2s4 t5.0 i2.0 | m1.0 i2.0 t5.0 m1.0 t5.0 m1.0 i2.0 h2.1 | m1.0 i2.0 t3.0 m1.0 i2.1 m1.0 t4.4 i2.1 | m1.0+t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G']],
    'brk-a-melodic': ['2026-12-29', 'r:12 t5.0 i2.5 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | m1.0:4 t5.0:4 t5.0:4 m1.4 i2.5 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | t3.5:4 t4.7:4 t4.7:4 i2.0 t3.5 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | m1.0:4 t5.0:4 t5.0:4 i2.12 t5.10 | m1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10 | t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G']],
    'brk-a-single': ['2026-12-29', 'r:12 t1.5 i2.5 | t2.3 i3.4 t4.5 i3.4 t2.3 i3.4 t4.5 i3.4 | t2.3:4 t1.5:4 t1.5:4 t1.4 i2.5 | t2.3 i3.4 t4.5 i3.4 t2.3 i3.4 t4.5 i3.4 | t3.5:4 t3.2:4 t3.2:4 t3.4 i3.5 | t2.3 i3.4 t4.5 i3.4 t2.3 i3.4 t4.5 i3.4 | t2.3:4 t1.5:4 t1.5:4 t1.9 i1.10 | t1.12 i1.9 t2.8 i1.9 t1.10 i1.7 t2.7 i1.7 | t2.8:4 t4.5:4 t4.5:4 r:4', ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G']],
    'brk-b-scruggs': ['2026-12-29', 'r:12 m1.12 p1.10 | m1.9 i2.8 m1.9 t5.0 m1.12 i2.8 m1.10 p1.9 | m1.7 i2.7 m1.7 t5.0 m1.10 i2.10 m1.12 p1.10 | m1.9 i2.8 m1.9 t5.0 m1.12 i2.8 m1.10 t5.0 | i2.10 m1.10 t3.11 m1.10 t4.12 i2.10 m1.12 t5.0 | m1.9 i2.8 m1.9 t5.0 m1.12 i2.8 m1.10 p1.9 | m1.7 i2.7 m1.7 t5.0 m1.10 i2.7 m1.9 t5.0 | m1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10 | m1.0+t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G']],
    'brk-b-single': ['2026-12-29', 'r:12 t1.12 i1.10 | t1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9 | t1.7 i2.7 t1.7 i1.9 t1.10:4 t1.12 i1.10 | t1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9 | t1.7 i2.8 t2.7 i3.9 t3.7:4 t1.12 i1.10 | t1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9 | t1.7 i2.7 t1.7 i1.9 t1.10:4 t1.9 i1.10 | t1.12 i1.9 t2.8 i1.9 t1.10 i1.7 t2.7 i1.7 | t2.8:4 t4.5:4 t4.5:4 r:4', ['', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G']],
    'brk-whole': ['2026-12-29', 'r:12 t5.0 i2.5 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | m1.0 i2.0 t5.0 m1.0 t5.0 i2.0 m1.4 p1.2 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t5.0 m1.0 | i2.1 m1.0 t3.2 m1.0 t3.2 m1.0 i2.0 h2.1 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0 | m1.0:4 t5.0:4 t5.0:4 i2.12 t5.10 | m1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10 | t2.8:4 t3.0:4 t3.0:4 t1.12 i1.10 | t1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9 | t1.7 i2.7 t1.7 i1.9 t1.10:4 t1.12 i1.10 | t1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9 | t1.7 i2.8 t2.7 i3.9 t3.7:4 t1.12 i1.10 | t3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0 | i2.1 m1.0 t3.2 m1.0 t3.2 m1.0 i2.0 h2.1 | m1.0 i2.0 t3.0 m1.0 i2.1 m1.0 t4.4 i2.1 | m1.0+t5.0:4 t3.0:4 t3.0:4 r:4', ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G']],
    'brk-join-1': ['2026-12-29', 'i2.1 m1.0 t3.2 m1.0 t3.2 m1.0 i2.0 h2.1 | m1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0', ['D7', 'G']],
    'brk-join-2': ['2026-12-29', 'm1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10 | t2.8:4 t3.0:4 t3.0:4 t1.12 i1.10', [['G', 'D7'], 'G']],
    'brk-join-3': ['2026-12-29', 't1.7 i2.8 t2.7 i3.9 t3.7:4 t1.12 i1.10 | t3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0', ['D7', 'G']],
    'brk-c-chords': ['2026-12-29', 't3.0 i2.1 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 | t3.2 i2.1 t5.0 m1.3 t4.3 i2.1 t5.0 m1.3 | t3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0 | t3.0 i2.1 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2', ['C', 'F', 'G', 'C']],
    'brk-d-chords': ['2026-12-29', 't3.2 i2.3 t5.7 m1.4 t4.0 i2.3 t5.7 m1.4 | t3.0 i2.0 t5.7 m1.0 t4.0 i2.0 t5.7 m1.0 | t3.2 i2.2 t5.7 m1.2 t4.2 i2.2 t5.7 m1.2 | t3.2 i2.3 t5.7 m1.4 t4.0 i2.3 t5.7 m1.4', ['D', 'G', 'A', 'D']],
    'brk-c-single': ['2026-12-29', 'r:12 t1.10 i2.10 | t2.8 i3.9 t4.10 i3.9 t2.8 i3.9 t4.10 i3.9 | t2.8:4 t1.10:4 t1.10:4 t1.9 i2.10 | t2.8 i3.9 t4.10 i3.9 t2.8 i3.9 t4.10 i3.9 | t3.10:4 t3.7:4 t3.7:4 t3.9 i3.10', ['', 'C', 'C', 'C', 'G7']],
    'brk-d-single': ['2026-12-29', 'r:12 t1.12 i2.12 | t2.10 i3.11 t4.12 i3.11 t2.10 i3.11 t4.12 i3.11 | t2.10:4 t1.12:4 t1.12:4 t1.11 i2.12 | t2.10 i3.11 t4.12 i3.11 t2.10 i3.11 t4.12 i3.11 | t3.12:4 t3.9:4 t3.9:4 t3.11 i3.12', ['', 'D', 'D', 'D', 'A7']],
    'brk-c-scale': ['2026-12-29', 't3.5 m1.0 i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 | t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 t3.5:4', ['C', 'C']],
    'brk-d-scale': ['2026-12-29', 'm1.0 i2.5 m1.4 h1.5 t5.7 m1.5 p1.4 i2.5 | m1.0 t3.6 i2.0 t4.7 i2.0 t3.6 m1.0:4', ['D', 'D']],
    'brk-am-scale': ['2026-12-29', 't4.7 i2.0 t3.5 m1.0 i2.5 m1.3 t5.0 m1.7 | t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 t4.7:4', ['Am', 'Am']],
    'brk-susanna-verse': ['2026-12-29', 'r:12 t3.0 i3.2 | t2.0:4 t1.0:4 t1.0:4 t1.2:4 | t1.0:4 t2.0:4 t3.0:6 i3.2 | t2.0:4 t2.0:4 t3.2:4 t3.0:4 | t3.2:12 t3.0 i3.2 | t2.0:4 t1.0:4 t1.0:6 i1.2 | t1.0:4 t2.0:4 t3.0:6 i3.2 | t2.0:4 t2.0:4 t3.2:4 t3.2:4 | t3.0:12 t3.0 i3.2 | t2.0:4 t1.0:4 t1.0:4 t1.2:4 | t1.0:4 t2.0:4 t3.0:6 i3.2 | t2.0:4 t2.0:4 t3.2:4 t3.0:4 | t3.2:12 t3.0 i3.2 | t2.0:4 t1.0:4 t1.0:4 t1.2:4 | t1.0:4 t2.0:4 t3.0:6 i3.2 | t2.0:4 t2.0:4 t3.2:4 t3.2:4 | t3.0:8 r:8', ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
    'brk-susanna-chorus': ['2026-12-29', 't2.1:8 t2.1:8 | t1.2:4 t1.2:8 t1.2:4 | t1.0:4 t1.0:4 t2.0:4 t3.0:4 | t3.2:12 t3.0 i3.2 | t2.0:4 t1.0:4 t1.0:4 t1.2:4 | t1.0:4 t2.0:4 t3.0:6 i3.2 | t2.0:4 t2.0:4 t3.2:4 t3.2:4 | t3.0:8 r:8', ['', '', '', '', '', '', '', '']],
    'brk-red-river': ['2026-12-29', 'r:12 t4.0 i3.0 | t2.0:4 t2.0 i3.2 t3.0:4 t3.2 i3.0 | t4.2 i3.0:8 r t4.0 i3.0 | t2.0:4 t2.0 i2.0 t1.0:4 t2.1 i2.0 | t3.2:12 t4.0 i3.0 | t2.0:4 t2.0 i3.2 t3.0:4 t3.2 i2.0 | t1.0 i2.1:6 r:4 t4.2:4 | t4.0:4 t3.0 i3.2 t2.0:4 t3.2 i3.2 | t3.0:10 r:6', ['', '', '', '', '', '', '', '', '']],
    'brk-wayfaring-a': ['2026-12-29', 'r:6 i4.2 t4.2 i2.0 | t2.0:6 i3.2 t2.0 i2.0 | t3.2p0 i4.2:4 i3.0 t3.2 i2.0 | t3.2:6 i3.0 t4.2 i4.1 | t4.2:6 r:6', ['', '', '', '', '']],
    'brk-wayfaring-b': ['2026-12-29', 'r:6 i2.0 t2.0 i1.0 | t1.2:6 i1.0 t1.2 i2.0 | t2.0 i3.2:4 i2.0 t2.0 i1.0 | t1.2:6 i1.0 t1.2 i2.0 | t3.2:6 i2.0 t1.2 i2.2 | t2.0:6 i3.2 t2.0 i2.0 | t3.2p0 i4.2:4 i3.0 t3.2 i2.0 | t3.2:6 i3.0 t4.2 i4.1 | t4.2:6 r:6', ['', '', '', '', '', '', '', '', '']],
    'brk-ringlets-a': ['2026-12-29', 'r:12 t3.2:4 | t3.2:8 t2.0:4 t1.0:4 | t3.2:4 t4.4:4 t4.0:4 t4.4:4 | t4.2:8 t4.4:4 t4.2:4 | t4.0:12 t3.2:4 | t3.2:8 t2.0:4 t1.0:4 | t1.0:8 t4.4:4 t4.4:4 | t4.4:4 t3.0:4 t3.2:6 i4.4 | t4.2:12 t3.2:4', ['', '', '', '', '', '', '', '', '']],
    'brk-ringlets-b': ['2026-12-29', 't1.4:8 t1.2:4 t1.0:4 | t2.0:4 r:4 t3.3:4 t2.0:4 | t1.0:8 t2.2:4 t2.0:4 | t3.2:8 t4.4:4 t4.2:4 | t4.0:8 t4.4:4 t3.2:4 | t2.0:4 t3.2:4 t4.4:4 t4.0:4 | t4.2:4 t4.2:4 t4.4:4 t4.2:4 | t4.0:12 t3.2:4 | t1.4:8 t1.2:4 t1.0:4 | t2.0:4 r:4 t2.0:4 t2.0:4 | t1.0:8 t2.2:4 t2.0:4 | t3.2:8 t4.4:4 t4.2:4 | t4.0:8 t4.4:4 t3.2:4 | t2.0:4 t3.2:4 t4.4:4 t4.0:4 | t4.2:4 t4.2:4 t4.4:4 t4.2:4 | t4.0:12 r:4', ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
    'brk-circle-verse': ['2026-12-29', 'r:8 t4.2:6 i4.3 | t3.0:8 t3.0:8 | ~:8 t2.1:6 i1.0 | t1.2:8 t1.2:8 | ~:8 t1.2:6 i1.0 | t2.1:12 t1.0:4 | t2.1:8 t3.2:8 | t3.0:16 | ~:8 t4.2:6 i4.3 | t3.0:8 t3.0:8 | ~:8 t2.1:6 i1.0 | t1.2:8 t1.2:8 | ~:8 t2.1:6 i2.1 | t1.0:12 t1.0:4 | t1.0:8 t1.2:8 | t1.0:16 | ~:8 r:8', ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
    'brk-circle-chorus': ['2026-12-29', 'r:8 t2.1:6 i1.0 | t1.2:8 t1.5:8 | ~:8 t1.2:6 i1.0 | t2.1:8 t1.2:8 | ~:8 t2.1:6 i2.0 | t3.2:12 t1.0:4 | t2.1:8 t3.2:8 | t3.0:16 | ~:8 t3.0:6 i3.0 | t3.2:8 t2.1:8 | ~:8 t2.1:6 i1.0 | t1.2:8 t1.2:8 | ~:8 t1.2:6 i1.3 | t1.5:16 | ~:8 t1.2:6 i1.0 | t2.1:16 | ~:8 r:8', ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
    'brk-devils-dream-a': ['2026-12-29', 'r:12 t1.0:4 | t1.5 i1.4 t1.5 i1.0 t1.5 i1.4 t1.5 i1.0 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i1.2 t3.2 i1.2 t2.1 i1.2 t3.2 i1.2 | t2.1 i1.2 t3.2 i1.2 t1.5 i1.4 t1.2 i1.0 | t1.5 i1.4 t1.5 i1.0 t1.5 i1.4 t1.5 i1.0 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i1.2 t1.0 i2.1 t2.0 i3.0 t3.2 i3.0 | t4.0:4 t3.0:4 t3.0:4 r:4', ['', '', '', '', '', '', '', '', '']],
    'brk-devils-dream-b': ['2026-12-29', 'r:12 t1.0:4 | t2.0 i1.0 t3.0 i1.0 t2.0 i1.0 t3.0 i1.0 | t2.0 i1.0 t3.0 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i1.2 t3.2 i1.2 t2.1 i1.2 t3.2 i1.2 | t2.1 i1.2 t3.2 i1.2 t1.5 i1.4 t1.2 i1.0 | t2.0 i1.0 t3.0 i1.0 t2.0 i1.0 t3.0 i1.0 | t2.0 i1.0 t3.0 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i1.2 t1.0 i2.1 t2.0 i3.0 t3.2 i3.0 | t4.0:4 t3.0:4 t3.0:4 r:4', ['', '', '', '', '', '', '', '', '']],
    'brk-arkansas-a': ['2026-12-29', 't3.0 i3.2 t2.0 i3.0 t4.2:4 t3.0:4 | t4.0:4 t4.0 i4.0 t4.2:4 t3.0:4 | t3.0:4 t3.0 i3.0 t3.2:4 t3.2:4 | t2.0:4 t2.0:4 t3.2:4 r:4 | t3.0 i3.2 t2.0 i3.0 t4.2:4 t3.0:4 | t4.0:4 t4.0 i4.0 t4.2:4 t3.0:4 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.5 t1.0 i2.1 | t2.0 i3.0 t3.2 i4.4 t3.0:4 r:4', ['', '', '', '', '', '', '', '']],
    'brk-arkansas-b': ['2026-12-29', 't1.12 i1.10 t1.9 i1.12 t1.10 i1.9 t2.10 i1.10 | t1.9 i2.10 t2.8 i1.9 t2.10 i2.7 t1.0:4 | t2.8 i2.7 t2.8 i1.9 t2.10 i2.9 t2.10 i1.10 | t1.9 i2.10 t1.9 i1.12 t2.10:4 t1.0:4 | t1.12 i1.10 t1.9 i1.12 t1.10 i1.9 t2.10 i1.10 | t1.9 i2.10 t2.8 i1.9 t2.10 i2.7 t1.0:4 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.5 t1.0 i2.1 | t2.0 i3.0 t3.2 i4.4 t3.0:4 r:4', ['', '', '', '', '', '', '', '']],
    'brk-hornpipe-a': ['2026-12-29', 'r:12 t1.0 i2.2 | t1.0:4 t4.0:4 t4.0:4 t3.2 i3.0 | t4.4 i3.2 t1.0:4 t1.0 i1.4 t1.2 i1.0 | t1.2:4 t4.2:4 t4.2:4 t1.2 i1.0 | t4.11 i3.9 t2.10:4 t2.10:4 t2.12 i1.11 | t1.12 i1.11 t2.12 i2.10 t2.12 i2.10 t3.12 i3.11 | t3.12 i3.11 t3.9 i1.0 t1.0 i2.2 t2.0 i3.2 | t2.0 i1.0 t2.2 i1.2 t1.0 i1.4 t1.2 i1.5 | t1.4:4 t1.0:4 t1.0:4 r:4', ['', '', '', '', '', '', '', '', '']],
    'brk-hornpipe-b': ['2026-12-29', 'r:12 t3.2 i3.0 | t4.4 i3.2 t2.3 i3.2 t4.4 i3.2 t2.3 i3.2 | t2.0:4 t3.0:4 t3.0:4 t2.0 i3.2 | t3.1 i2.0 t1.2 i2.0 t3.1 i2.0 t1.2 i2.0 | t2.2:4 t3.2:4 t3.2:4 t3.12 i3.11 | t3.12:4 t2.12:4 t2.12 i2.10 t3.12 i3.11 | t3.12 i3.11 t3.9 i1.0 t1.0 i2.2 t2.0 i3.2 | t2.0 i1.0 t2.2 i1.2 t1.0 i1.4 t1.2 i1.5 | t1.4:4 t1.0:4 t1.0:4 r:4', ['', '', '', '', '', '', '', '', '']],
    'brk-red-river-break': ['2026-12-29', 'r:8 t4.0:4 t3.0:4 | i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 t3.2 m1.0 | t3.0 i2.0 t5.0 m1.0 t3.2 i2.0 t3.0 m1.0 | t4.2 i2.1 t3.0 m1.2 t5.0 i2.1 t3.0 m1.2 | t3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t3.0 m1.0 | i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 i2.0 t5.0 | m1.0 i2.0 t5.0 m1.0 i2.1 t5.0 i2.0 m1.0 | t3.2 i2.3 t4.0 m1.4 t3.2 i2.2 t5.0 m1.2 | t3.2 i2.1 t5.0 m1.0 t4.0 i2.1 t3.0 m1.0 | i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 t3.2 m1.0 | t3.0 i2.0 t5.0 m1.0 t3.2 m1.0 i2.0 t5.0 | m1.0 t5.0 i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 | i2.1 m1.2 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 | t4.0 i2.0 t5.0 m1.0 t3.0 i2.0 t3.2 m1.0 | i2.0 m1.0 t5.0 m1.0 t3.2 m1.0 t3.2 i2.1 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['', 'G', 'G', 'C', 'G', 'G', 'G', ['D', 'A7'], 'D7', 'G', 'G', 'C', 'C', 'G', ['G', 'D7'], 'G', 'G']],
    'brk-red-river-single': ['2026-12-29', 'r:8 t4.0 i4.2 t3.0 i3.2 | t2.0 i2.1 t2.3 i2.1 t2.0 i2.0 t3.2 i2.0 | t3.0 i2.0 t2.3 i2.0 t3.2 i2.0 t3.0 i4.3 | t4.2 i4.4 t3.0 i3.2 t2.1 i2.3 t1.2 i1.0 | t3.3s4 i3.2 t4.5 i4.2 t4.0 i4.2 t3.0 i3.2 | t2.0 i2.1 t2.3 i2.1 t2.0 i2.0 t2.0 i2.1 | t1.0 h1.2 t1.5 i1.2 t2.1 i2.3 t2.0 i2.1 | t3.2 i3.0 t4.4 i3.0 t3.2 i2.0 t2.2 i1.2 | t2.3 i2.1 t3.2 i4.4 t4.0 i4.2 t3.0 i3.2 | t2.0 i2.1 t2.3 i2.1 t2.0 i2.0 t3.2 i2.0 | t3.0 i2.0 t2.3 i2.0 t3.2 i3.3 t2.0 i2.1 | t1.0 h1.2 t2.1 i2.3 t1.2 i1.4 t1.5 i1.2 | t3.5 i3.2 t4.5 i4.4 t4.2 i4.2 t4.5 i4.2 | t4.0 i4.2 t4.0 i4.4 t3.0 i2.0 t3.2 i2.1 | t2.0 i2.1 t2.3 i2.0 t3.2 i2.1 t3.2 i4.4 | t3.0 i2.0 t1.0 h1.2 t1.5 i1.2 t2.3 i2.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['', 'G', 'G', 'C', 'G', 'G', 'G', ['D', 'A7'], 'D7', 'G', 'G', 'C', 'C', 'G', ['G', 'D7'], 'G', 'G']],
    'brk-red-river-melodic': ['2026-12-29', 'r:8 t4.0 h4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 t3.5 i2.0 m1.0 t4.7 m1.0 | i3.0 t4.7 i2.0 m1.0 t4.7 m1.0 i3.0 m1.0 | t4.2 i2.1 t3.0 i2.0 t3.5 m1.0 i2.5 m1.4 | t5.0 i2.5 m1.0 i2.0 t4.0 h4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 t3.5 i2.0 t4.7 i2.0 t3.5 | m1.0 i2.5 t5.0 i2.5 t3.5 m1.0 i2.0 m1.0 | t4.7 i3.0 t4.4 m1.0 t3.6 m1.0 i2.5 t5.0 | m1.4 i2.5 m1.0 i3.5 t4.0 h4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 t3.5 i2.0 m1.0 t4.7 m1.0 | i3.0 t4.7 i2.0 m1.0 t4.7 m1.0 i2.0 t3.5 | m1.0 i2.5 t3.5 m1.0 i2.5 m1.4 t5.0 i2.5 | t3.5 m1.0 i3.0 m1.0 t4.2 i2.1 t3.0 m1.2 | t4.0 i2.0 m1.0 i2.0 t3.0 m1.0 t4.7 m1.0 | i2.0 t3.5 m1.0 i2.0 t4.7 i3.5 t4.7 p4.4 | i3.0 m1.0 t5.0 i2.5 m1.0 t3.5 i2.0 t4.7 | i3.0:4 m1.0+i2.0+t5.0:4 r:8', ['', 'G', 'G', 'C', 'G', 'G', 'G', ['D', 'A7'], 'D7', 'G', 'G', 'C', 'C', 'G', ['G', 'D7'], 'G', 'G']],
    'brk-susanna-verse-break': ['2026-12-29', 'r:12 t3.0 h3.2 | i2.0 t3.0 m1.0 t5.0 m1.0 i2.0 m1.2 t5.0 | m1.0 t5.0 i2.0 m1.0 t3.0 i2.0 m1.0 t3.2 | i2.0 m1.0 t2.0 m1.0 t3.2 i2.2 t3.0 m1.2 | t3.2 i2.3 m1.4 t4.0 i2.3 m1.4 t3.0 h3.2 | i2.0 t3.0 m1.0 t5.0 m1.0 i2.1 m1.0 h1.2 | m1.0 t5.0 i2.0 m1.0 t3.0 i2.1 m1.2 t3.2 | i2.0 m1.0 t2.0 m1.0 t3.2 i2.3 t3.2 m1.4 | t3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t3.0 h3.2 | i2.0 t3.0 m1.0 t5.0 m1.0 i2.0 m1.2 t5.0 | m1.0 t5.0 i2.0 m1.0 t3.0 i2.0 m1.0 t3.2 | i2.0 m1.0 t2.0 m1.0 t3.2 i2.2 t3.0 m1.2 | t3.2 i2.3 m1.4 t4.0 i2.1 m1.0 t3.0 h3.2 | i2.0 t3.0 m1.0 t5.0 m1.0 i2.0 m1.2 t5.0 | m1.0 t5.0 i2.0 m1.0 t3.0 i2.2 m1.2 t3.2 | i2.0 m1.0 t2.0 m1.0 t3.2 i2.1 t3.2 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0', ['', 'G', 'G', ['G', 'A7'], 'D', ['G', 'C'], ['G', 'C'], ['G', 'D'], 'G', 'G', 'G', ['G', 'A7'], ['D', 'D7'], 'G', ['G', 'C♯dim7'], ['G', 'D7'], 'G']],
    'brk-susanna-chorus-break': ['2026-12-29', 'i2.1 t3.0 m1.2 t5.0 i2.1 t4.2 m1.2 t5.0 | m1.2 i2.1 m1.2 t5.0 i2.1 t4.2 m1.2 t5.0 | m1.0 i2.0 m1.0 t5.0 i2.0 m1.0 t3.0 m1.0 | t3.2 i2.3 m1.4 t4.0 i2.3 m1.4 t3.0 h3.2 | i2.0 t3.0 m1.0 t5.0 m1.0 i2.0 m1.2 t5.0 | m1.0 t5.0 i2.0 m1.0 t3.0 i2.0 m1.0 t3.2 | i2.0 m1.0 t2.0 m1.0 t3.2 i2.1 t3.2 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['C', 'C', 'G', 'D', ['G', 'G7'], 'G', ['G', 'D7'], 'G']],
    'brk-susanna-verse-single': ['2026-12-29', 'r:12 t3.0 i3.2 | t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 t1.2 i1.5 | t1.0 i1.2 t2.0 i2.1 t3.0 i2.0 t3.0 i3.2 | t2.0 i2.1 t2.0 i2.3 t3.2 i2.2 t3.0 i2.0 | t3.2 i2.0 t1.0 h1.2 t1.4 i1.0 t3.0 i3.2 | t2.0 i2.1 t1.0 i1.2 t1.0 i1.5 t1.0 i1.2 | t1.0 i1.2 t2.0 i2.1 t3.0 i2.1 t3.0 i3.2 | t2.0 i2.1 t2.0 i2.3 t3.2 i2.3 t3.2 i4.4 | t3.0 i2.0 t1.0 h1.2 t2.3 i2.0 t3.0 i3.2 | t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 t1.2 i1.5 | t1.0 i1.2 t2.0 i2.1 t3.0 i2.0 t3.0 i3.2 | t2.0 i2.1 t2.0 i2.3 t3.2 i2.2 t3.0 i2.0 | t3.2 i2.0 t1.0 h1.2 t2.1 i1.0 t3.0 i3.2 | t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 t1.2 i1.5 | t1.0 i1.2 t2.0 i2.1 t3.0 i3.3 t3.0 i3.2 | t2.0 i2.1 t2.0 i2.3 t3.2 i2.1 t3.2 i4.4 | t3.0 i3.2 t3.4 i3.0 t3.2 i3.4 t2.3 i2.0', ['', 'G', 'G', ['G', 'A7'], 'D', ['G', 'C'], ['G', 'C'], ['G', 'D'], 'G', 'G', 'G', ['G', 'A7'], ['D', 'D7'], 'G', ['G', 'C♯dim7'], ['G', 'D7'], 'G']],
    'brk-susanna-chorus-single': ['2026-12-29', 't2.1 i2.3 t1.2 i1.0 t2.1 i2.0 t2.1 i2.3 | t1.2 i1.0 t1.2 i1.4 t1.5 i1.4 t1.2 i1.5 | t1.0 i1.2 t1.0 i1.2 t2.0 i2.1 t3.0 i2.0 | t3.2 i2.0 t1.0 h1.2 t1.4 i1.0 t3.0 i3.2 | t2.0 i2.1 t1.0 i1.2 t1.0 i1.3 t1.2 i1.5 | t1.0 i1.2 t2.0 i2.1 t3.0 i2.0 t3.0 i3.2 | t2.0 i2.1 t2.0 i2.3 t3.2 i2.1 t3.2 i4.4 | t3.0:4 m1.0+i2.0+t5.0:4 r:8', ['C', 'C', 'G', 'D', ['G', 'G7'], 'G', ['G', 'D7'], 'G']],
    'brk-susanna-verse-melodic': ['2026-12-29', 'r:12 i3.0 t4.7 | i2.0 t3.5 m1.0 i2.5 m1.0 t5.0 i2.5 t5.0 | m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 i2.0 t4.7 | i2.0 t3.5 i2.0 m1.0 t4.7 i3.6 t4.5 i2.0 | t4.7 i2.0 m1.0 i2.5 m1.0 t4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 i2.5 m1.0 i2.0 t3.5 i2.5 | m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 i3.5 t4.7 | i2.0 t3.5 i2.0 m1.0 t4.7 m1.0 t4.7 p4.4 | i3.0 t4.7 i2.0 t3.5 m1.0 t4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 i2.5 m1.0 t5.0 i2.5 t5.0 | m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 i2.0 t4.7 | i2.0 t3.5 i2.0 m1.0 t4.7 i3.6 t4.5 i2.0 | t4.7 i2.0 m1.0 i2.5 t3.5 m1.0 i3.0 t4.7 | i2.0 t3.5 m1.0 i2.5 m1.0 t5.0 i2.5 t5.0 | m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 i3.6 t4.7 | i2.0 t3.5 i2.0 m1.0 t4.7 i3.5 t4.7 p4.4 | i3.0 t4.7 i2.0 m1.0 t5.0 m1.3 i2.5 m1.0', ['', 'G', 'G', ['G', 'A7'], 'D', ['G', 'C'], ['G', 'C'], ['G', 'D'], 'G', 'G', 'G', ['G', 'A7'], ['D', 'D7'], 'G', ['G', 'C♯dim7'], ['G', 'D7'], 'G']],
    'brk-susanna-chorus-melodic': ['2026-12-29', 't3.5 m1.0 i2.5 m1.0 t3.5 i2.0 t3.5 m1.0 | i2.5 m1.0 i2.5 m1.4 t5.0 m1.4 i2.5 t5.0 | m1.0 i2.5 m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 | t4.7 i2.0 m1.0 i2.5 m1.0 t4.4 i3.0 t4.7 | i2.0 t3.5 m1.0 i2.5 m1.0 t5.0 i2.5 t5.0 | m1.0 t3.5 i2.0 t4.7 i3.0 m1.0 i2.0 t4.7 | i2.0 t3.5 i2.0 m1.0 t4.7 i3.5 t4.7 p4.4 | i3.0:4 m1.0+i2.0+t5.0:4 r:8', ['C', 'C', 'G', 'D', ['G', 'G7'], 'G', ['G', 'D7'], 'G']],
    'brk-ringlets-a-break': ['2026-12-29', 'r:12 t3.2:4 | t3.2 i2.3 t5.7 m1.0 i2.0 t5.7 m1.0 i2.3 | t3.2 i2.3 t4.4 m1.0 t4.0 i2.3 t4.4 m1.0 | t4.2 i2.2 t5.7 m1.2 t4.4 i2.2 t4.2 m1.2 | t4.0 i2.3 m1.0 t5.7 i2.3 m1.0 t3.2 i2.3 | t3.2 i2.3 t5.7 m1.0 i2.0 t5.7 m1.0 i2.3 | m1.0 i2.3 t5.7 i2.3 t4.4 m1.0 t4.4 i2.3 | t4.4 i2.3 t3.0 m1.0 t3.2 i2.3 m1.0 t4.4 | p4.2 i2.2 m1.2 t5.7 i2.2 m1.2 t3.2 i2.2', ['', 'D', 'D', 'A7', 'D', 'D', 'D', 'D', 'A7']],
    'brk-ringlets-b-break': ['2026-12-29', 'm1.4 t5.7 i2.3 t4.0 m1.2 i2.3 m1.0 t5.7 | i2.0 m1.0 t3.0 m1.0 t3.3 m1.0 i2.0 t4.0 | m1.0 t3.0 i2.0 t4.0 i2.2 m1.0 i2.0 m1.0 | t3.2 i2.3 t5.7 m1.0 t4.4 i2.3 t4.2 m1.0 | t4.0 i2.3 t5.7 m1.0 t4.4 i2.3 t3.2 m1.0 | i2.0 m1.0 t3.2 i2.3 t4.4 m1.0 t4.0 i2.3 | t4.2 i2.2 t4.2 m1.2 t4.4 i2.2 t4.2 m1.2 | t4.0 i2.3 m1.0 t5.7 i2.3 m1.0 t3.2 i2.3 | m1.4 t5.7 i2.3 t4.0 m1.2 i2.3 m1.0 t5.7 | i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 i2.0 t4.0 | m1.0 t3.0 i2.0 t4.0 i2.2 m1.0 i2.0 m1.0 | t3.2 i2.3 t5.7 m1.0 t4.4 i2.3 t4.2 m1.0 | t4.0 i2.3 t5.7 m1.0 t4.4 i2.3 t3.2 m1.0 | i2.0 m1.0 t3.2 i2.3 t4.4 m1.0 t4.0 i2.3 | t4.2 i2.2 t4.2 m1.2 t4.4 i2.2 t4.2 m1.2 | t4.0:8 m1.4+i2.3+t5.7:4 r:4', ['D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D', 'D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D']],
    'brk-ringlets-a-single': ['2026-12-29', 'r:12 t3.2 i3.0 | t3.2 i2.3 t3.2 i2.2 t2.0 i2.2 t2.3 i2.0 | t3.2 i3.0 t4.4 i4.2 t4.0 i4.2 t4.4 i3.0 | t4.2 i4.4 t3.0 i3.2 t4.4 i3.0 t4.2 i4.4 | t4.0 h4.2 t4.4 i3.2 t2.3 i2.0 t3.2 i3.0 | t3.2 i2.0 t2.3 i2.2 t2.0 i2.2 t2.3 i1.4 | t2.3 i2.0 t3.2 i3.0 t4.4 i3.2 t4.4 i3.2 | t4.4 i3.2 t3.0 i2.0 t3.2 i2.3 t3.2 i4.4 | t4.2 i4.4 t3.0 i3.2 t2.2 i2.0 t3.2 i2.5', ['', 'D', 'D', 'A7', 'D', 'D', 'D', 'D', 'A7']],
    'brk-ringlets-b-single': ['2026-12-29', 't1.4 i1.0 t1.4 i1.5 t1.2 i1.4 t2.3 i2.2 | t2.0 i1.0 t3.0 i3.2 t3.3 i1.0 t2.0 i2.2 | t2.3 i1.2 t1.5 i1.0 t2.2 i2.3 t2.0 i2.2 | t3.2 i2.3 t3.2 i3.0 t4.4 i3.0 t4.2 i4.4 | t4.0 i4.4 t3.2 i3.0 t4.4 i3.0 t3.2 i2.2 | t2.0 i2.2 t3.2 i3.0 t4.4 i4.2 t4.0 i4.4 | t4.2 i3.0 t4.2 i3.0 t4.4 i3.0 t4.2 i4.4 | t4.0 h4.2 t4.4 i3.2 t2.3 i2.0 t3.2 i2.5 | t1.4 i1.0 t1.4 i1.5 t1.2 i1.4 t2.3 i2.2 | t2.0 i1.0 t3.0 i3.2 t2.0 i1.0 t2.0 i2.2 | t2.3 i1.2 t1.5 i1.0 t2.2 i2.3 t2.0 i2.2 | t3.2 i2.3 t3.2 i3.0 t4.4 i3.0 t4.2 i4.4 | t4.0 i4.4 t3.2 i3.0 t4.4 i3.0 t3.2 i2.2 | t2.0 i2.2 t3.2 i3.0 t4.4 i4.2 t4.0 i4.4 | t4.2 i3.0 t4.2 i3.0 t4.4 i3.0 t4.2 i4.4 | t4.0:8 m1.4+i2.3+t5.7:4 r:4', ['D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D', 'D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D']],
    'brk-ringlets-a-melodic': ['2026-12-29', 'r:12 t4.7 i3.0 | t4.7 i2.5 m1.4 t5.7 i2.0 t3.6 m1.0 i2.0 | t4.7 i3.0 t4.4 i3.0 t4.0 h4.2 t4.4 i3.2 | t4.2 i2.0 h2.2 i3.2 t4.4 i3.2 t4.2 i3.0 | t4.0 i2.5 m1.4 i2.5 m1.0 i2.0 t4.7 i3.0 | t4.7 i2.5 m1.4 t5.7 i2.0 t3.6 m1.0 i2.5 | m1.0 i2.0 t4.7 i3.0 t4.4 m1.0 t4.4 i3.6 | t4.4 i2.0 t3.0 i2.0 t3.2 i2.0 t4.5 p4.4 | t4.2 m1.0 i2.5 m1.0 t3.6 i2.0 t4.7 i2.5', ['', 'D', 'D', 'A7', 'D', 'D', 'D', 'D', 'A7']],
    'brk-ringlets-b-melodic': ['2026-12-29', 'm1.4 t5.7 m1.4 t5.7 i2.5 t3.6 m1.0 t3.6 | i2.0 t4.7 i3.0 m1.0 t3.3 m1.0 i2.0 t3.6 | m1.0 i2.0 t3.0 i2.0 t3.6 i2.5 t3.4 m1.0 | t4.7 i2.0 m1.0 i3.0 t4.4 i3.2 t4.2 i3.0 | t4.0 i2.5 m1.0 i2.0 t4.4 i3.0 t4.7 m1.0 | i2.0 m1.0 t3.2 i2.2 t4.4 i3.2 t4.0 h4.4 | t4.2 i3.0 t4.2 i2.2 t4.4 i3.2 t4.2 i3.0 | t4.0 i2.5 m1.4 i2.5 m1.0 i2.0 t4.7 i2.5 | m1.4 t5.7 m1.4 t5.7 i2.5 t3.6 m1.0 t3.6 | i2.0 t4.7 i3.0 m1.0 i2.0 m1.0 i2.0 t3.6 | m1.0 i2.0 t3.0 i2.0 t3.6 i2.5 t3.4 m1.0 | t4.7 i2.0 m1.0 i3.0 t4.4 i3.2 t4.2 i3.0 | t4.0 i2.5 m1.0 i2.0 t4.4 i3.0 t4.7 m1.0 | i2.0 m1.0 t3.2 i2.2 t4.4 i3.2 t4.0 h4.4 | t4.2 i3.0 t4.2 i2.2 t4.4 i3.2 t4.2 i3.0 | t4.0:8 m1.4+i2.3+t5.7:4 r:4', ['D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D', 'D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D']],
    'brk-wayfaring-a-break': ['2026-12-29', 't4.2:4 t4.2:4 i2.0:4 | i2.0 m1.2 t5.0 m1.2 i2.0 m1.2 | t3.2 m1.2 i2.0 m1.2 t2.0 m1.2 | t3.2 p3.0 t4.2 i2.1 t5.0 m1.2 | t3.0 i2.0 t3.2 m1.2 i2.0 m1.2 | t3.2 i2.1 m1.2 t3.2 i2.1 m1.2 | t3.0 i2.0 t4.2 m1.2 t4.1 i2.0 | t4.2 i2.0 m1.2 t5.0 i2.0 m1.2', ['Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-wayfaring-b-break': ['2026-12-29', 'i2.0 m1.0 i2.0 t3.0 m1.0 t5.0 | m1.2 i2.1 t3.0 m1.2 i2.1 t3.0 | m1.0 i2.0 m1.2 t5.0 i2.0 m1.0 | i2.0 m1.0 t3.2 i2.3 m1.4 t4.0 | i2.0 m1.0 i2.0 t3.0 m1.0 t5.0 | m1.2 i2.1 t3.0 m1.2 i2.1 t3.0 | m1.0 i2.0 m1.2 t5.0 i2.0 m1.0 | i2.0 m1.0 t3.0 i2.0 m1.0 t5.0 | i2.0 t3.0 m1.2 t5.0 i2.2 m1.2 | i2.0 m1.2 t5.0 m1.2 i2.0 m1.2 | t3.2 m1.2 i2.0 m1.2 t2.0 m1.2 | t3.2 p3.0 t4.2 i2.1 t5.0 m1.2 | t3.0 i2.0 t3.2 m1.2 i2.0 m1.2 | t3.2 i2.1 m1.2 t3.2 i2.1 m1.2 | t3.0 i2.0 t4.2 m1.2 t4.1 i2.0 | t4.2:4 m1.2+i2.0+t5.0:8', [['D', 'G', 'G'], 'C', 'G', ['G', 'D', 'D'], ['D', 'G', 'G'], 'C', 'G', 'G', 'Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-wayfaring-a-single': ['2026-12-29', 't4.2 i4.0 t4.2 i3.0 t2.0 i2.3 | t2.0 i2.3 t1.2 i1.5 t1.2 i1.0 | t3.2 i3.0 t2.0 i2.3 t2.0 i2.3 | t3.2 i3.0 t4.2 i3.2 t2.1 i2.0 | t3.0 i3.4 t3.2 i3.0 t2.0 i2.3 | t3.2 i2.1 t1.2 i1.0 t2.1 i2.0 | t3.0 i3.2 t4.2 i3.0 t4.1 i4.4 | t4.2 i3.0 t4.2 i4.0 t3.0 h3.2', ['Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-wayfaring-b-single': ['2026-12-29', 't2.0 i2.3 t2.0 i1.2 t1.0 i1.5 | t1.2 i1.0 t2.1 i2.0 t2.1 i1.2 | t1.0 i1.5 t1.2 i1.0 t2.0 i2.3 | t2.0 i2.3 t3.2 i3.0 t4.4 i3.2 | t2.0 i2.3 t2.0 i1.2 t1.0 i1.5 | t1.2 i1.5 t1.2 i1.0 t2.1 i1.2 | t1.0 i1.5 t1.2 i1.0 t2.0 i2.3 | t2.0 i2.3 t1.5 i1.2 t1.0 h1.2 | t2.0 i2.3 t1.2 i1.0 t2.2 i1.2 | t2.0 i2.3 t1.2 i1.5 t1.2 i1.0 | t3.2 i3.0 t2.0 i2.3 t2.0 i2.3 | t3.2 i3.0 t4.2 i3.2 t2.1 i2.0 | t3.0 i3.4 t3.2 i3.0 t2.0 i2.3 | t3.2 i2.1 t1.2 i1.0 t2.1 i2.0 | t3.0 i3.2 t4.2 i3.0 t4.1 i4.4 | t4.2:4 m1.2+i2.0+t5.0:8', [['D', 'G', 'G'], 'C', 'G', ['G', 'D', 'D'], ['D', 'G', 'G'], 'C', 'G', 'G', 'Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-wayfaring-a-melodic': ['2026-12-29', 't4.2 i3.0 t4.2 h4.4 i2.0 t3.5 | i2.0 m1.0 t5.0 m1.4 i2.5 m1.0 | i3.2 t4.4 i2.0 t3.5 i2.0 m1.0 | t3.2 p3.0 t4.2 i2.0 t3.5 m1.0 | i3.0 t4.2 i3.2 t4.4 i2.0 m1.0 | t3.2 i2.0 t3.5 m1.0 t3.5 i2.0 | t4.5 p4.4 t4.2 i3.0 t4.1 i2.0 | t4.2 h4.4 i3.0 h3.2 i2.0 m1.0', ['Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-wayfaring-b-melodic': ['2026-12-29', 'i2.0 t3.5 i2.0 t3.5 m1.0 t3.4 | i2.5 m1.4 t5.0 m1.4 i2.5 t3.5 | m1.0 t3.4 i2.5 m1.0 i2.0 t3.5 | i2.0 m1.0 t4.7 i3.0 t4.4 m1.0 | i2.0 t3.5 i2.0 t3.5 m1.0 t3.4 | i2.5 m1.0 t3.5 m1.0 i2.5 t5.0 | m1.0 t3.4 i2.5 m1.0 i2.0 t3.5 | i2.0 t4.7 i3.0 t4.7 i2.0 t3.5 | i2.0 m1.0 i2.5 m1.0 t3.6 i2.5 | t3.4 m1.0 t5.0 m1.4 i2.5 m1.0 | i3.2 t4.4 i2.0 t3.5 i2.0 m1.0 | t3.2 p3.0 t4.2 i2.0 t3.5 m1.0 | i3.0 t4.2 i3.2 t4.4 i2.0 m1.0 | t3.2 i2.0 t3.5 m1.0 t3.5 i2.0 | t4.5 p4.4 t4.2 i3.0 t4.1 i2.0 | t4.2:4 m1.2+i2.0+t5.0:8', [['D', 'G', 'G'], 'C', 'G', ['G', 'D', 'D'], ['D', 'G', 'G'], 'C', 'G', 'G', 'Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']],
    'brk-circle-verse-break': ['2026-12-29', 'r:8 t4.2 i2.1 m1.2 t4.3 | i3.0 m1.2 t5.0 m1.2 t3.0 i2.1 m1.2 t5.0 | i3.0 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0 i2.3 | m1.2 i2.1 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0 | m1.2 i2.1 t3.0 i2.1 m1.2 i2.1 t5.0 m1.0 | i2.1 m1.3 t3.2 i2.1 m1.3 t4.3 m1.0 t3.2 | i2.1 m1.3 t4.3 m1.3 t3.2 i2.1 t4.3 m1.3 | t3.0 i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2 | t3.0 i2.1 t5.0 m1.2 t4.2 i2.1 m1.2 t4.3 | i3.0 m1.2 t5.0 m1.2 t3.0 i2.1 m1.2 t5.0 | i3.0 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0 i2.3 | m1.2 i2.1 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0 | m1.2 i2.1 t3.0 m1.2 i2.1 m1.2 t5.0 i2.1 | m1.0 i2.0 t3.0 m1.0 i2.0 t5.0 m1.0 i2.0 | m1.0 i2.1 t4.4 i2.1 m1.2 i2.1 t4.0 i2.1 | m1.0 i2.0 t3.0 m1.0 i2.0 t5.0 m1.0 i2.0 | m1.0 i2.0 t3.0 m1.0 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'D7', 'G', 'G']],
    'brk-circle-chorus-break': ['2026-12-29', 'r:8 i2.1 m1.2 t5.0 i2.3 | m1.2 i2.1 t5.0 i3.0 m1.5 i2.5 t5.0 i2.5 | m1.5 t5.0 i3.0 t5.0 m1.2 i2.1 t5.0 m1.0 | i2.1 m1.2 t5.0 i2.1 m1.2 t3.0 i2.1 t5.0 | m1.2 i2.1 t3.0 m1.2 i2.1 m1.2 t5.0 i2.0 | t3.2 i2.1 m1.3 t3.2 i2.1 t4.3 m1.0 t3.2 | i2.1 m1.3 t4.3 m1.3 t3.2 i2.1 t4.3 m1.3 | t3.0 i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2 | t3.0 i2.1 t5.0 m1.2 t3.0 i2.1 m1.2 t3.0 | h3.2 i2.1 m1.3 t4.3 i2.1 m1.3 t3.2 m1.3 | i2.1 m1.3 t4.3 m1.3 i2.1 m1.2 t5.0 i2.3 | m1.2 i2.1 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0 | m1.2 i2.1 t3.0 i2.1 m1.2 i2.1 t5.0 m1.3 | s1.5+t5.0 i2.5 m1.5 t5.0 i2.5 m1.5 t5.0 i2.5 | m1.5 t5.0 i3.0 t5.0 m1.2 i2.1 t5.0 m1.0 | i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 i2.1 m1.2 | t2.1:4 m1.2+i2.1+t5.0:4 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'F', ['F', 'C'], 'C', 'C', 'C', 'C', 'C', 'C']],
    'brk-circle-verse-single': ['2026-12-29', 'r:8 t4.2 i4.0 t4.2 i4.3 | t3.0 i3.2 t3.5 i3.2 t3.0 i3.2 t2.1 i2.3 | t1.1h2 i1.5 t1.2 i1.0 t2.1 i2.0 t2.1 i2.3 | t1.2 i1.3 t1.5 i1.3 t1.2 i1.0 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.3 t1.2 i1.3 t1.2 i1.0 | t2.1 i2.3 t4.3 i4.5 t3.2 i3.5 t1.0 i1.2 | t2.1 i2.3 t2.1 i2.0 t3.2 i3.0 t4.3 i4.4 | t3.0 i3.2 t2.1 i2.3 t1.1h2 i1.5 t1.2 i1.0 | t3.5 i3.2 t4.5 i4.3 t4.2 i4.0 t4.2 i4.3 | t3.0 i3.2 t3.5 i3.2 t3.0 i3.2 t2.1 i2.3 | t1.1h2 i1.5 t1.2 i1.0 t2.1 i2.0 t2.1 i2.3 | t1.2 i1.3 t1.5 i1.3 t1.2 i1.0 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.3 t2.1 i2.0 t2.1 i2.1 | t1.0 i1.2 t3.0 i3.2 t2.0 i2.1 t1.0 i1.2 | t1.0 i1.2 t1.4 i1.3 t1.2 i1.0 t2.1 i2.2 | t1.0 i1.2 t2.0 i2.1 t3.0 i3.2 t4.0 i4.2 | t3.0 i3.2 t2.0:4 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'D7', 'G', 'G']],
    'brk-circle-chorus-single': ['2026-12-29', 'r:8 t2.1 i2.0 t2.1 i2.3 | t1.2 i1.0 t1.2 i1.3 t1.5 i1.2 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.3 t1.2 i1.3 t1.2 i1.0 | t2.1 i2.0 t2.1 i2.3 t1.2 i1.0 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.0 t2.1 i2.3 t2.1 i2.0 | t3.2 i3.0 t4.3 i4.5 t3.2 i3.5 t1.0 i1.2 | t2.1 i2.3 t2.1 i2.0 t3.2 i3.0 t4.3 i4.4 | t3.0 i3.2 t2.1 i2.3 t1.1h2 i1.5 t1.2 i1.0 | t3.5 i3.2 t3.0 i3.2 t4.5 i4.3 t4.5 i4.5 | t3.2 i3.0 t3.2 i3.4 t2.1 i2.3 t3.2 i3.0 | t4.3 i4.5 t3.2 i3.4 t2.1 i2.0 t2.1 i2.3 | t1.2 i1.3 t1.5 i1.3 t1.2 i1.0 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.3 t1.2 i1.0 t1.2 i1.3 | t1.5 i1.7 t1.5 i1.3 t1.2 i1.0 t3.5 i3.2 | t3.0 i3.2 t2.1 i2.3 t1.2 i1.3 t1.2 i1.0 | t2.1 i2.3 t1.1h2 i1.5 t1.2 i1.0 t2.1 i2.0 | t2.1:4 m1.2+i2.1+t5.0:4 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'F', ['F', 'C'], 'C', 'C', 'C', 'C', 'C', 'C']],
    'brk-circle-verse-melodic': ['2026-12-29', 'r:8 t4.2 i3.2 p3.0 t4.3 | i3.0 m1.0 t3.5 i2.0 t3.0 i2.0 t3.5 m1.0 | i2.5 m1.3 i2.5 m1.0 t3.5 i2.0 t3.5 m1.0 | i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 | t3.0 i2.0 t3.5 m1.0 i2.5 m1.3 i2.5 m1.0 | t3.5 i2.0 t3.5 i2.5 m1.3 i2.5 m1.0 i2.5 | t3.5 m1.0 t3.5 i2.0 t4.7 m1.0 t3.5 i2.0 | t3.0 i2.0 t3.5 m1.0 i2.5 m1.3 i2.5 m1.0 | t3.5 i2.0 t4.5 p4.3 t4.2 i3.2 p3.0 t4.3 | i3.0 m1.0 t3.5 i2.0 t3.0 i2.0 t3.5 m1.0 | i2.5 m1.3 i2.5 m1.0 t3.5 i2.0 t3.5 m1.0 | i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 | t3.5 m1.0 i2.5 m1.0 t3.5 i2.5 t5.0 i3.5 | m1.0 t3.5 i2.0 m1.0 t5.0 i2.5 m1.0 i2.5 | m1.0 i2.0 t3.5 m1.0 i2.5 t5.0 m1.4 i2.5 | m1.0 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0 | t5.0 m1.3 i2.5 m1.0 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'D7', 'G', 'G']],
    'brk-circle-chorus-melodic': ['2026-12-29', 'r:8 t3.5 i2.0 t3.5 m1.0 | i2.5 m1.0 i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 | t3.5 i2.5 t5.0 m1.3 i2.5 m1.3 i2.5 m1.0 | t3.5 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 i2.0 | t3.5 m1.0 i2.5 m1.0 t3.5 m1.0 t3.5 i2.0 | t4.7 i2.0 t3.5 i2.5 m1.3 i2.5 m1.0 i2.5 | t3.5 m1.0 t3.5 i2.0 t4.7 m1.0 t3.5 i2.0 | t3.0 i2.0 t3.5 m1.0 i2.5 m1.3 t5.0 m1.3 | i2.5 m1.0 t3.5 i2.0 t3.0 i2.5 t5.0 i3.0 | t4.7 i3.0 t4.7 i2.0 t3.5 i2.5 m1.3 i2.5 | t3.5 i2.0 t4.7 i2.0 t3.5 i2.0 t3.5 m1.0 | i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 | t3.0 i2.0 t3.5 m1.0 i2.5 m1.0 i2.5 m1.3 | t5.0 m1.7 t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 | t3.0 i2.0 t3.5 m1.0 i2.5 m1.3 i2.5 m1.0 | t3.5 m1.0 i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 | t2.1:4 m1.2+i2.1+t5.0:4 r:8', [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'F', ['F', 'C'], 'C', 'C', 'C', 'C', 'C', 'C']],
    'brk-devils-dream-a-break': ['2026-12-29', 'r:12 m1.0 i2.0 | t5.0 m1.4 t5.0 i2.3 t5.0 m1.4 t5.0 i2.3 | t5.0 m1.4 t5.0 i2.3 m1.2 p1.0 i2.1 p2.0 | i2.1 m1.0 t3.2 m1.0 i2.1 m1.0 t3.2 m1.0 | i2.1 m1.0 t3.2 m1.0 t5.0 m1.4 p1.2 i2.3 | t5.0 m1.4 t5.0 i2.3 t5.0 m1.4 t5.0 i2.3 | t5.0 m1.4 t5.0 i2.3 m1.2 p1.0 i2.1 p2.0 | i2.1 m1.2 p1.0 t3.2 i2.0 t3.0 h3.2 m1.0 | t4.0 i2.0 t3.0 i2.0 m1.0+t3.0:4 r:4', ['', 'G', 'G', 'D7', 'D7', 'G', 'G', ['Am', 'G'], 'G']],
    'brk-devils-dream-b-break': ['2026-12-29', 'r:12 m1.0 t5.0 | i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 t3.0 m1.0 | i2.0 m1.0 t3.0 i2.0 m1.2 p1.0 i2.1 p2.0 | i2.1 m1.2 t3.2 m1.2 i2.1 m1.2 t3.2 m1.2 | i2.1 m1.2 t3.2 m1.2 t5.0 m1.4 p1.2 p1.0 | i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 t3.0 m1.0 | i2.0 m1.0 t3.0 i2.0 m1.2 p1.0 i2.1 p2.0 | i2.1 m1.2 p1.0 t3.2 i2.0 t3.0 h3.2 m1.0 | t4.0 i2.0 t3.0 i2.0 m1.0+t3.0:4 r:4', ['', 'G', 'G', 'Am', ['Am', 'D7'], 'G', 'G', ['Am', 'G'], 'G']],
    'brk-devils-dream-a-single': ['2026-12-29', 'r:12 t1.0 i1.4 | t1.5 i1.4 t1.5 i1.0 t1.5 i1.4 t1.5 i1.0 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.0 t2.1 i2.0 | t3.5 i3.4 t3.2 i3.4 t3.5 i3.4 t3.2 i3.4 | t3.5 i3.4 t3.2 i1.2 t1.5 i1.4 t1.2 i1.0 | t1.5 i1.4 t1.5 i1.7 t1.5 i1.4 t1.5 i1.0 | t1.5 i1.4 t1.5 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i2.2 t2.3 i2.1 t3.4 i3.3 t3.2 i3.0 | t4.0 i4.4 t4.5 i4.4 t4.5:4 r:4', ['', 'G', 'G', 'D7', 'D7', 'G', 'G', ['Am', 'G'], 'G']],
    'brk-devils-dream-b-single': ['2026-12-29', 'r:12 t2.3 i2.1 | t2.0 i2.3 t3.0 i3.2 t2.0 i2.3 t3.0 i3.2 | t2.0 i2.3 t3.0 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i2.3 t3.2 i3.4 t2.1 i2.3 t3.2 i3.4 | t2.1 i2.3 t3.2 i1.2 t1.5 i1.4 t1.2 i1.0 | t2.0 i2.3 t3.0 i3.2 t2.0 i2.3 t3.0 i3.2 | t2.0 i2.3 t3.0 i1.0 t1.2 i1.0 t2.1 i2.0 | t2.1 i2.2 t2.3 i2.1 t3.4 i3.3 t3.2 i3.0 | t4.0 i4.4 t4.5 i4.4 t4.5:4 r:4', ['', 'G', 'G', 'Am', ['Am', 'D7'], 'G', 'G', ['Am', 'G'], 'G']],
    'brk-devils-dream-b-melodic': ['2026-12-29', 'r:12 m1.0 t3.5 | i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 t3.0 m1.0 | i2.0 m1.0 t3.0 m1.0 i2.5 m1.0 t3.5 i2.0 | t3.5 i2.5 t4.7 i2.5 t3.5 i2.5 t4.7 i2.5 | t3.5 i2.5 t4.7 i2.5 t5.0 m1.4 i2.5 m1.0 | i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 t3.0 m1.0 | i2.0 m1.0 t3.0 m1.0 i2.5 m1.0 t3.5 i2.0 | t3.5 i2.5 m1.0 t3.5 m2.0 i3.0 t4.7 i3.0 | t4.0 h4.4 i3.0 t4.4 i3.0:4 r:4', ['', 'G', 'G', 'Am', ['Am', 'D7'], 'G', 'G', ['Am', 'G'], 'G']],
    'brk-arkansas-a-break': ['2026-12-29', 't3.0 h3.2 i2.0 m1.0 t4.2 i2.0 t3.0 m1.0 | t4.0 i2.0 t4.0 m1.0 t4.2 i2.0 t3.0 m1.0 | i3.0 m1.0 i3.0 t5.0 i3.2 m1.4 i3.2 t4.0 | i2.0 m1.0 i2.0 t5.0 i3.2 m1.4 t4.0 h4.4 | t3.0 h3.2 i2.0 m1.0 t4.2 i2.0 t3.0 m1.0 | t4.0 i2.0 t4.0 m1.0 t4.2 i2.0 t3.0 m1.0 | t5.0 m1.4 t5.0 i2.3 m1.2 t5.0 i2.3 p2.1 | i2.0 t3.0 h3.2 t4.4 i3.0 m1.0 t5.0 i2.0', ['G', 'G', ['G', 'D'], ['G', 'D'], 'G', 'G', ['G', 'C'], ['D', 'G']]],
    'brk-arkansas-b-break': ['2026-12-29', 'm1.12 p1.10 i2.12 t5.0 m1.10 p1.9 i2.10 m1.10 | i2.12 p2.10 t5.0 m1.9 i2.10 p2.7 m1.0 i2.7 | t5.0 i2.7 t5.0 m1.9 i2.10 p2.9 t2.10 m1.10 | i2.12 p2.10 t2.12 m1.12 i2.10 m1.12 t4.12 i3.11 | m1.12 p1.10 i2.12 t5.0 m1.10 p1.9 i2.10 m1.10 | i2.12 p2.10 t5.0 m1.9 i2.10 p2.7 m1.0:4 | t5.0 m1.4 t5.0 i2.3 m1.2 t5.0 i2.3 p2.1 | i2.0 t3.0 h3.2 t4.4 m1.0+i3.0:4 r:4', [['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'C'], ['D', 'G']]],
    'brk-arkansas-a-single': ['2026-12-29', 't3.0 i3.2 t3.4 i3.0 t4.2 i4.4 t4.5 i4.2 | t4.0 i4.5 t4.0 i4.0 t4.2 i4.4 t4.5 i4.4 | t4.5 i3.4 t4.5 i4.5 t3.2 i2.3 t3.2 i3.5 | t3.4 i2.3 t3.4 i3.0 t3.2 i2.3 t4.0 i4.4 | t3.0 i3.2 t3.4 i3.0 t4.2 i4.4 t4.5 i4.2 | t4.0 i4.5 t4.0 i4.0 t4.2 i4.4 t4.5 i2.3 | t1.5 i1.4 t1.5 i1.0 t2.5 i1.5 t2.3 i3.5 | t3.4 i3.0 t3.2 i4.4 t3.0 i2.0 t1.0:4', ['G', 'G', ['G', 'D'], ['G', 'D'], 'G', 'G', ['G', 'C'], ['D', 'G']]],
    'brk-arkansas-a-melodic': ['2026-12-29', 't4.5 i3.2 m2.0 i3.0 t4.2 h4.4 i3.0 m1.0 | t4.0 h4.2 t4.0 m1.0 t4.2 h4.4 i3.0 m1.0 | i3.0 t4.4 i3.0 t4.5 i3.2 t4.4 i3.2 m1.0 | i2.0 t3.5 i2.0 t4.5 i3.2 m1.0 t4.4 i3.2 | t4.5 i3.2 m2.0 i3.0 t4.2 h4.4 i3.0 m1.0 | t4.0 h4.2 t4.0 m1.0 t4.2 h4.4 i3.0 m1.0 | t5.0 m1.4 t5.0 m1.0 i2.5 t5.0 m1.0 t3.5 | i2.0 t4.5 i3.2 t4.4 i3.0 t5.0 m1.0 i2.0', ['G', 'G', ['G', 'D'], ['G', 'D'], 'G', 'G', ['G', 'C'], ['D', 'G']]],
    'brk-hornpipe-a-break': ['2026-12-29', 'r:12 i2.3 p2.2 | m1.0 i3.2 t4.0 m1.0 t4.0 i2.3 t3.2 p3.0 | t4.4 i3.2 m1.0 t5.7 i2.3 m1.4 t2.5 p2.3 | m1.2 i3.2 t4.2 m1.2 t4.2 i2.2 m1.2 p1.0 | i2.2 m1.2 t5.7 m1.2 t5.7 i3.0 m1.9 h1.11 | m1.12 p1.11 i2.12 t5.7 m1.9 p1.7 t2.8 p2.7 | i2.8 p2.7 t3.9 m1.0 i2.3 p2.2 t3.4 p3.2 | i2.0 m1.0 t2.2 m1.2 i2.3 m1.4 t2.5 m1.5 | i2.7 t5.7 m1.0 i3.2 m1.0+t4.0:4 r:4', ['', 'D', 'D', 'A', ['A', 'A7'], 'D', 'A7', ['A7', 'D'], 'D']],
    'brk-hornpipe-b-break': ['2026-12-29', 'r:12 t3.2 p3.0 | t4.4 i3.2 m1.0 i3.2 t4.4 i3.2 m1.0 t3.2 | i2.0 m1.0 t3.0 i2.0 t3.0 m1.0 t3.4 p3.2 | t3.1 i2.0 m1.2 i2.0 t3.1 i2.0 m1.2 t3.4 | i2.2 m1.2 t3.2 m1.2 i3.2 t5.7 i2.8 p2.7 | i2.8 t3.9 m1.9 i2.8 m1.9 p1.7 t2.8 p2.7 | i2.8 p2.7 t3.9 m1.0 i2.3 p2.2 t3.4 p3.2 | i2.0 m1.0 t2.2 m1.2 i2.3 m1.4 t2.5 m1.5 | i2.7 t5.7 m1.0 i3.2 m1.0+t4.0:4 r:4', ['', 'D', 'G', 'E7', 'A', 'Em', 'A7', ['A7', 'D'], 'D']],
    'brk-hornpipe-a-single': ['2026-12-29', 'r:12 t2.3 i2.2 | t2.3 i3.2 t4.0 i4.2 t4.0 i4.4 t3.2 i3.0 | t4.4 i3.2 t2.3 i2.5 t2.3 i1.4 t2.5 i2.3 | t2.5 i2.2 t4.2 i3.2 t4.2 i1.0 t3.9 i1.0 | t4.11 i3.9 t2.10 i2.12 t2.10 i1.11 t2.12 i1.11 | t1.12 i1.11 t1.9 i1.7 t1.9 i1.7 t2.8 i2.7 | t2.8 i2.7 t3.9 i3.7 t3.7 i3.6 t4.9 i4.7 | t4.9 i3.7 t3.6 i3.9 t3.7 i2.7 t3.9 i2.8 | t2.7 i1.7 t3.7 i2.7 t1.0:4 r:4', ['', 'D', 'D', 'A', ['A', 'A7'], 'D', 'A7', ['A7', 'D'], 'D']],
    'brk-hornpipe-a-melodic': ['2026-12-29', 'r:12 m1.0 i2.2 | m1.0 i3.2 t4.0 m1.0 t4.0 h4.4 t4.7 i3.0 | t4.4 i3.2 m1.0 i2.5 t3.7 m1.4 i2.5 m1.0 | i2.5 m1.0 t4.2 i2.2 t4.2 m1.0 i2.5 m1.0 | t3.6 i2.5 t5.7 m1.5 t5.7 i3.0 m1.9 t5.11 | m1.12 t5.11 m1.9 t5.7 m1.9 t5.7 m1.5 i2.7 | m1.5 p1.4 i2.5 t3.7 m1.0 t3.6 i2.0 t4.7 | i2.0 m1.0 t3.6 i2.5 t3.7 m1.4 i2.5 m1.5 | i2.7 p2.5 m1.0 t3.6 m1.0:4 r:4', ['', 'D', 'D', 'A', ['A', 'A7'], 'D', 'A7', ['A7', 'D'], 'D']],
    'blues-vamp': ['2027-01-01', 't4.4:4 m1.4+i2.3+t3.5 x t4.4:4 m1.4+i2.3+t3.5 x | t4.2:4 m1.2+i2.1+t3.3 x t4.2:4 m1.2+i2.1+t3.3 x | t4.5:4 m1.3+i2.3+t3.4 x t4.5:4 m1.3+i2.3+t3.4 x | t4.5:4 m1.3+i2.3+t3.4 x t4.3:4 m1.3+i2.3+t3.4 x', ['D7', 'C7', 'G7', 'G7']],
    'blues-vamp-six': ['2027-01-01', 't4.5:4 m1.5+i2.5+t3.4 x t4.5:4 m1.5+i2.5+t3.4 x | t4.5:4 m1.3+i2.3+t3.4 x t4.5:4 m1.5+i2.5+t3.4 x | t4.2:4 m1.2+i2.1+t3.2 x t4.4:4 m1.4+i2.3+t3.5 x', ['Em', ['G7', 'Em'], ['Am', 'D7']]],
    'blues-boogie': ['2027-01-01', 't4.0+i3.2 m1.0 t4.0+i3.4 m1.0 t4.0+i3.5 m1.0 t4.0+i3.4:4 | m1.5+t3.5 i2.5 m1.7+t3.5 i2.5 m1.8+t3.5 i2.5 m1.7+t3.5 i2.5 | m1.0+t3.0 i2.0 m1.2+t3.0 i2.0 m1.3+t3.0 i2.0 m1.2+t3.0 i2.0 | m1.0+t3.0 i2.0 m1.2+t3.0 i2.0 m1.3+t3.0 i2.0 t3.3h4 r', ['D7', 'C7', 'G7', 'G7']],
    'blues-boogie-turn': ['2027-01-01', 'm1.3+t3.0 i2.0 m1.2+t3.0 i2.0 m1.1+t3.0 i2.0 m1.0+t3.0:4 | t4.0+i3.2 m1.0 t4.0+i3.4 m1.0 t4.0+i3.5 m1.0 t4.4:4', ['G7', 'D7']],
    'blues-roll': ['2027-01-01', 't3.0 i2.0 m1.3 t5.0 i2.0 m1.3 t5.0 i2.0 | t4.2 i2.1 m1.2 t5.0 i2.1 m1.2 t3.3 i2.1 | t3.0 i2.0 m1.3 t5.0 i2.0 m1.3 t5.0 m1.0 | t4.0 i2.1 m1.0 t3.2 i2.1 m1.0 t4.4 i2.1', ['G7', 'C7', 'G7', 'D7']],
    'blues-roll-six': ['2027-01-01', 't4.2 i2.0 m1.2 t5.0 i2.0 m1.2 t3.0 m1.0 | t3.0 i2.0 m1.3 i2.0 t4.2 i2.0 m1.2 i2.0 | t3.2 i2.1 m1.2 i2.1 t4.4 i2.1 m1.0 i2.1', ['Em', ['G7', 'Em'], ['Am', 'D7']]],
    'blues-vamp-e': ['2027-01-01', 't4.9:4 m1.7+i2.7+t3.8 x t4.9:4 m1.7+i2.7+t3.8 x | t4.7:4 m1.5+i2.5+t3.6 x t4.7:4 m1.5+i2.5+t3.6 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.7 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.7 x', ['B7', 'A7', 'E7', 'E7']],
    'blues-vamp-e-six': ['2027-01-01', 't4.6:4 m1.6+i2.5+t3.6 x t4.6:4 m1.6+i2.5+t3.6 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.6 x | t4.7:4 m1.7+i2.7+t3.6 x t4.9:4 m1.7+i2.7+t3.8 x', ['C♯m', ['E7', 'C♯m'], ['F♯m', 'B7']]],
    'blues-s-slide': ['2027-01-01', 't3.3s4 m1.0 t5.0 i2.0 m1.3 t5.0 i2.0 m1.0 | t3.3p0 m1.0 t4.3 i3.0 m1.0 t5.0 m1.0 i2.0', ['G7', 'G7']],
    'blues-ss-call': ['2027-01-01', 't2.3 i1.3 t1.5:4 t1.3 i2.3 t3.5 i3.3 | t3.3h4 i4.5:6 r:8', ['G7', 'G7']],
    'blues-mel-down': ['2027-01-01', 't5.0 i2.6 m1.0 i3.5 t4.8 i3.0:6 | t4.0h3 i3.0 m1.0 t5.0 m1.0:8', ['G7', 'G7']],
    'blues-s-answer': ['2027-01-01', 'r:4 t3.3s4 i2.0 m1.0 t5.0 i2.0 m1.3 | t5.0 i2.0 m1.3 t3.0 i2.0 m1.2 t4.3 i2.0', ['G7', 'G7']],
    'blues-s-climb': ['2027-01-01', 'r:4 t4.0h3 i3.0 m1.0 t3.3h4 i2.0 m1.0 | t3.0 m1.0 t3.2 m1.0 t3.3 m1.0 t3.4 i2.0', ['G7', 'G7']],
    'blues-ss-pairs': ['2027-01-01', 'r:4 t3.3h4 i2.3 t1.3 i2.3 t3.3 i3.0 | t3.0 i3.0 t3.2 i3.2 t3.3 i3.3 t3.4 i2.0', ['G7', 'G7']],
    'blues-mel-over': ['2027-01-01', 'r i3.0 t4.8 i3.5 m1.0 i2.6 t5.0 m1.8 | t5.0 i2.6 t5.0 i2.6 m1.0 i3.5 m1.0 i2.0', ['G7', 'G7']],
    'blues-s-rock': ['2027-01-01', 't4.2 m1.2 t3.0 i2.1 t3.3 m1.2 t3.2 m1.2 | t3.0 m1.2 t4.2 i2.1 m1.2 t5.0 m1.2 i2.1', ['C7', 'C7']],
    'blues-ss-up-down': ['2027-01-01', 't3.5 i2.5 t1.5 i1.7 t1.8 i1.7 t1.5 i2.5 | t1.5 i1.8 t1.5 i2.5 t3.5 i3.3 t3.0:4', ['C7', 'C7']],
    'blues-mel-fall': ['2027-01-01', 't5.0 i2.5 m1.0 i3.5 t4.8 i3.0 t4.8 m1.0 | i2.5 m1.3 t5.0 m1.7 t5.0 i2.5 t3.5:4', ['C7', 'C7']],
    'blues-s-pull': ['2027-01-01', 'r:4 i3.3p0 m1.0 t4.3 i3.0 m1.0 t5.0 | i3.3h4 m1.0 t5.0 i3.3p0 m1.0:4 m1.0+i2.0+t5.0:4', ['G7', 'G7']],
    'blues-ss-scale': ['2027-01-01', 'r:4 t1.3 i1.5 t1.3 i2.3 t2.2 i2.1 | t3.3 i3.0 t4.3 i4.5:6 r:4', ['G7', 'G7']],
    'blues-mel-major-blue': ['2027-01-01', 'r:4 i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 | i2.6 m1.0 i3.5 t4.8 i3.0:8', ['G7', 'G7']],
    'blues-s-two-frets': ['2027-01-01', 't4.4 i2.3 m1.4 t3.5 i2.3 m1.4 t3.5 m1.4 | t4.2 i2.1 m1.2 t3.3 i2.1 m1.2 t3.3:4', ['D7', 'C7']],
    'blues-ss-two-frets': ['2027-01-01', 't1.7:4 t1.7 i2.7 t3.7 i3.5:6 | t1.5:4 t1.5 i2.5 t3.5 i3.3:6', ['D7', 'C7']],
    'blues-mel-up-down': ['2027-01-01', 't4.7 i3.5 m1.0 i2.5 m1.4 t5.0 m1.7 t5.0 | i2.5 m1.0 i3.5 t4.8 i3.0 t4.8 i3.5:4', ['D7', 'C7']],
    'blues-s-walk-down': ['2027-01-01', 't3.0:4 m1.3 i2.0 m1.2 t5.0 m1.1 i2.0 | m1.0+t4.0 i2.1 t3.2 m1.0 t4.0 m1.0 t4.4 i2.1', ['G7', 'D7']],
    'blues-s-fall': ['2027-01-01', 'r:4 m1.3p0 t5.0 i3.3p0 m1.0 t4.3 i3.0 | t4.0 i3.2 m1.0 t4.4 i3.2 m1.0 t3.2 i2.1', ['G7', 'D7']],
    'blues-ss-down-up': ['2027-01-01', 'r:4 t1.5 i1.3 t2.3 i3.5 t3.3h4 i3.0 | t4.0 i4.2 t4.4 i3.2 t2.1 i3.2 t4.4:4', ['G7', 'D7']],
    'blues-mel-walk-down': ['2027-01-01', 't5.0:4 i2.6 t5.0 i2.5 t5.0 i2.4 t5.0 | m1.0 t4.7 i3.5 m1.0 i2.7:8', ['G7', 'D7']],
    'blues-s-slide-c': ['2027-01-01', 't3.3s4 m1.0 t5.0 i2.0 m1.3 t5.0 i2.0 m1.0 | t4.2 m1.2 t3.0 i2.1 t3.3 m1.2 t5.0 i2.1', ['G7', 'C7']],
    'blues-ss-call-c': ['2027-01-01', 't2.3 i1.3 t1.5:4 t1.3 i2.3 t3.5 i3.3 | t3.5 i2.5 t1.5 i1.8 t1.5:4 r:4', ['G7', 'C7']],
    'blues-mel-down-c': ['2027-01-01', 't5.0 i2.6 m1.0 i3.5 t4.8 i3.0:6 | t3.5 m1.0 i2.5 m1.3 t5.0 i2.5 t3.5:4', ['G7', 'C7']],
    'blues-s-walk-six': ['2027-01-01', 'r:4 t3.0 i2.0 t5.0 m1.0 t4.4 m1.0 | t4.2 i2.0 m1.2 t5.0 i2.0 m1.2 t4.2 m1.0', ['G7', 'Em']],
    'blues-ss-fall-six': ['2027-01-01', 'r:4 t1.5 i1.2 t2.3 i2.0 t3.2 i3.0 | t2.0 i3.0 t4.2:8 r:4', ['G7', 'Em']],
    'blues-mel-over-six': ['2027-01-01', 'r:4 i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 | i2.5 m1.0 i2.0 t4.7 i3.0:8', ['G7', 'Em']],
    'blues-s-four': ['2027-01-01', 't3.0 i2.0 t4.4 m1.0 t4.2 i2.0 t3.0 m1.0 | t3.2 i2.1 m1.2 t5.0 m1.0 t4.4 m1.0 i2.1', [['G7', 'Em'], ['Am', 'D7']]],
    'blues-ss-four': ['2027-01-01', 't3.0 i3.4 t3.0 i4.4 t4.2 i3.0 t2.0 i3.0 | t3.2 i2.1 t3.2 i3.0 t4.4 i3.2 t4.0:4', [['G7', 'Em'], ['Am', 'D7']]],
    'blues-mel-four': ['2027-01-01', 't5.0 m1.0 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0 | t3.5 i2.5 m1.7 t5.0 i2.7 m1.0 t3.5 i2.0', [['G7', 'Em'], ['Am', 'D7']]],
    'blues-end-down': ['2027-01-02', 't3.0:4 m1.3 i2.0 m1.2 t5.0 m1.1 i2.0 | m1.0+t4.0 i2.1 t4.4 i2.1 t4.5:4 m1.3+i2.3+t3.4:4', ['G7', ['D7', 'G7']]],
    'blues-end-up': ['2027-01-02', 't3.0:4 t3.4 i3.4 t3.5 i3.5 t3.6 i3.6 | t3.7 i3.7 t2.7 i1.7 t1.5:8', ['G7', ['D7', 'G7']]],
    'blues-end-shave': ['2027-01-02', 't5.0:4 m1.0 i2.3 m1.2:4 i2.3:4 | r:4 m1.4:4 m1.0+i2.0+t5.0:8', ['G7', ['D7', 'G7']]],
    'blues-end-run': ['2027-01-02', 't5.0:4 m1.3 i2.5 m1.0 t3.5 i2.0 t4.7 | m1.0 i2.7 m1.7 i2.7 t5.0:8', ['G7', ['D7', 'G7']]],
    'blues-end-e': ['2027-01-02', 't4.6:4 t3.7 i2.5 t3.6 i2.5 t3.5 i2.5 | t3.4 i2.4 m1.7:4 m1.6+i2.5+t3.7:8', ['E7', ['B7', 'E7']]]
};

test('played: the tabs with a date are the ones Kyle ticked, and each is still the tab he played', () => {
    // The front page's tabs are copies. Another test holds their dates to the originals.
    const dated = LICKS.filter(l => l.played && !PAGES.front.includes(l));
    assert.deepStrictEqual(Object.fromEntries(dated.map(l => [l.id, [l.played, l.tab, l.chords]])), PLAYED);
});

/** The lines of a page’s list of what is not confirmed. */
const unsure = page => file(at(page, 'index.html')).split('<b>Not confirmed</b>')[1].split('</ul>')[0].split('<li>').slice(1).map(l => l.replace(/<[^>]*>/g, '').trim());

test('played: a tab that has been played is off its page’s list of what is not confirmed, and the rest of the three lists stands', () => {
    const words = s => ' ' + s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
    for (const [page, licks] of Object.entries(PAGES)) for (const l of licks.filter(x => x.played)) {
        assert.deepStrictEqual(unsure(page).filter(line => words(line).includes(words(l.title).replace(/^ the /, ' '))), [], l.id);
    }
    const starts = page => unsure(page).map(l => l.split(' ').slice(0, 4).join(' '));
    assert.deepStrictEqual(starts('scruggs'), ['The sound is a']);
    assert.deepStrictEqual(starts('single-string'), ['The two G scales', 'One fretting finger on', "Reno's account is taken", 'The thumb on every', 'On playback a fretted', 'The sound is a']);
    // The blues page's list says the same of its shapes and its joined chorus as their own tabs do.
    assert.deepStrictEqual(starts('blues').slice(0, 3), ['A chorus made with', 'The seventh and minor', 'Three stock phrases were']);
    assert.ok(unsure('blues')[0].startsWith("A chorus made with the menus has not been checked on a banjo as a whole. Each part of it has. Where one part meets the next is checked only by the page's own code: "));
    assert.ok(file('blues/app.js').includes("Where two of them meet is checked by this page\\'s rules, and not on a banjo."));
    assert.deepStrictEqual(starts('pentatonics'), ['Where the five notes', 'One fretting finger on', 'Four pieces of advice', 'The three melodic tabs', 'Above the bottom of', 'How minor-key songs are', 'The lowered fifth, one', 'Bent strings are not', 'The sound is a']);
});

test('played: the pages say in their own text which right-hand patterns are the method’s, because a played tab no longer shows where it came from', () => {
    const hand = page => /<section class="card" id="right-hand"[\s\S]*?<\/section>/.exec(file(page + '/index.html'))[0];
    // The records still say it, so the page has to name every tab that does.
    const drilled = PAGES['single-string'].filter(l => l.from.startsWith('The right hand is the pattern the method drills on open strings [6].')).map(l => '“' + l.title + '”');
    assert.strictEqual(drilled.length, 2);
    assert.ok(hand('single-string').includes('<p class="small prose">' + drilled.join(' and ') + " use right-hand patterns the method drills on open strings. [6] The fretted notes are this page's.</p>"));
    assert.ok(unsure('single-string').includes("The two G scales are fingerings the method also prints. [6] A scale leaves little to choose, but they are the method's as much as this page's."));
    assert.ok(named('mel-hand-open').from.startsWith('The picking is the one the method marks under its scale [4].'));
    assert.ok(hand('melodic').includes('<p class="small prose">The picking the method marks under its scale [4], alone first, then with the fretting hand.</p>'));
});

test('single-string: the words over the closed scale give each fret its finger, because a played tab no longer shows its question', () => {
    const l = named('ss-scale-closed'), ns = T.read(l).notes;
    // Four fingers for the four frets it uses, and the little finger has the note it starts on.
    assert.deepStrictEqual([[...new Set(ns.map(n => n.f))].sort(), ns[0].s, ns[0].f], [[2, 3, 4, 5], 4, 5]);
    assert.ok(l.use.includes(' It starts with the little finger on the 4th string at fret 5, and every note falls inside frets 2 to 5. [8] Each fret has its own finger: the index at 2, the middle at 3, the ring at 4 and the little finger at 5. '));
    assert.ok(unsure('single-string').includes('One fretting finger on this page comes from a source: the little finger on G, the 4th string at fret 5, which starts the closed scale. [8] The other three in that scale were settled by playing it on a banjo, and no source was read for them. No other tab here names its fretting fingers.'));
    for (const x of PAGES['single-string']) if (x !== l) assert.doesNotMatch(x.use, /(little|ring|index|middle) finger (at|on|frets)|the (index|middle|ring) at \d|fretting finger/, x.id);
});

test('blues: five tabs say which fingers fret them or where the hand stays, as Kyle plays them, and the frets are the ones in the tab', () => {
    // What each says, and the strings and frets of the notes it is about, in the measure they are in.
    const SAYS = {
        'mel-down': ['The index takes fret 5, the middle finger fret 6 and the little finger fret 8.', 0, [[2, 6], [3, 5], [4, 8]]],
        'ss-up-down': ['Keep the hand at fret 5 when the line goes up to fret 8.', 0, [[3, 5], [2, 5], [1, 5], [1, 7], [1, 8], [1, 7], [1, 5], [2, 5]]],
        'mel-fall': ['The little finger takes B♭, the 4th string at fret 8, both times.', 0, [[2, 5], [3, 5], [4, 8], [4, 8]]],
        'ss-call-c': ['Keep the hand at fret 5 there, and stretch for that B♭, the 1st string at fret 8.', 1, [[3, 5], [2, 5], [1, 5], [1, 8], [1, 5]]],
        'mel-four': ['In the second bar the index takes the notes at fret 5, and the ring finger both notes at fret 7.', 1, [[3, 5], [2, 5], [1, 7], [2, 7], [3, 5]]]
    };
    for (const [id, [words, bar, held]] of Object.entries(SAYS)) {
        const l = named('blues-' + id), fretted = l.tab.split(' | ')[bar].match(/\d\.\d+/g).map(n => n.split('.').map(Number)).filter(n => n[1]);
        assert.ok(l.use.endsWith(' ' + words), id);
        assert.deepStrictEqual(fretted, held, id);
    }
    // No other tab here was asked about, so no other names a fretting finger. Some do name a picking one.
    for (const l of BLU) if (!(l.id.slice(6) in SAYS)) assert.doesNotMatch(l.use, /(little|ring) finger|(index|middle|middle finger) takes/, l.id);
});

test('blues: what Kyle knows from jams is said beside what no source confirms, and not in place of it', () => {
    for (const line of [
        'A minor chord on the 6 in bar 8 is heard at jams, but no written source for it was found. The one that was read has a seventh chord there. [4]',
        "Nothing read says that the signals are the same at every jam. Two sources agree on three of them here, and each of the others is in one. They do match the jams this page's writer plays at.",
        "Two of the tips have no written source: checking the 5th string against the 1st, and waiting for the 5 when you are lost. Both hold at the jams this page's writer plays at."
    ]) assert.ok(unsure('blues').includes(line), line);
    // The line higher up the page has to agree with the first of them.
    assert.ok(file('blues/index.html').includes(" [4] The 6 minor here is the one heard at jams. Its licks are this page's own, and they are for Em, not for E7.</li>"));
});

test('played: a page with no played tab says so, a page with some says how to tell which, and a page with every tab played says neither', () => {
    // The words a played tab carries under it, which the sentence on the page quotes.
    assert.ok(file('lib/page.js').includes("'Checked on a banjo, ' + lick.played"));
    for (const [page, licks] of Object.entries(PAGES)) {
        const html = file(at(page, 'index.html')), done = licks.filter(l => l.played).length, some = done > 0 && done < licks.length, count = s => html.split(s).length - 1;
        assert.strictEqual(count('<li>No tab on this page has been played on a banjo. '), done ? 0 : 1, page);
        // The front page's tabs are copies, so it sends the reader to the page each one came from.
        const rest = page === 'front' ? 'Every tab here is a copy of a tab, or of one measure of a tab, from one of the six pages, and that page says where its notes came from.'
            : (['scruggs', 'single-string', 'melodic'].includes(page) ? 'What is marked “written for this page” was' : 'The rest were') + " worked out on paper and checked only against the rules in the page's own code.";
        assert.strictEqual(count('<li>Only the tabs marked “Checked on a banjo” have been checked on a banjo. ' + rest + '</li>'), some ? 1 : 0, page);
        // Nothing on a page with every tab played still waits for a banjo, and nothing sends the reader to the line under a tab, which now holds only the day.
        if (done === licks.length) assert.doesNotMatch(html, /for a banjo to say|checked by ear|marked so|as each tab says|tab here says|that page says where/, page);
    }
});

test('every lick fits a 320 px phone: half a measure is at most 22 characters, a narrow measure 30', () => {
    for (const l of LICKS) {
        assert.ok(T.longest(T.draw(l, 0.5)) <= 22, l.id);
        const wide = T.read(l).notes.some(n => n.f > 9);
        assert.strictEqual(T.longest(T.draw(l, 1)) <= 30, !wide, l.id);
    }
    // The tabs on the songs page, the blues page and the front page all stay below fret 10. Their wide layout is the same code, and is looked at on the other five pages.
    for (const [page, licks] of Object.entries(PAGES)) if (!['songs', 'blues', 'front'].includes(page)) assert.ok(licks.some(l => T.read(l).notes.some(n => n.f > 9)), page + ' needs one two-digit lick, or the wide layout is never looked at');
});

test('each page places every one of its licks once, and asks for none that does not exist', () => {
    for (const [page, licks] of Object.entries(PAGES)) {
        const asked = [...file(at(page, 'index.html')).matchAll(/data-lick="([^"]*)"/g)].map(m => m[1]);
        assert.deepStrictEqual(asked.slice().sort(), licks.map(l => l.id).sort(), page);
    }
});

test('every tab is drawn in plain ASCII, so the one tab font draws all of it', () => {
    // The font the tabs are set in is a Latin subset with no ♯ or ♭. A browser borrows a missing sign from another font, which
    // can stand wider than a column of the tab, so a chord named C♯dim7 or B♭ is drawn C#dim7 or Bb.
    const drawn = T.draw(lick(ROLL + ' | ' + ROLL, { chords: ['C♯dim7', ['B♭', 'F♯m']] }), 4);
    assert.ok(['C#dim7', 'Bb', 'F#m'].every(name => drawn.includes(name)) && !/[♯♭]/.test(drawn), drawn);
    let looked = 0;
    for (const [page, licks] of Object.entries(PAGES)) for (const l of licks) for (const perRow of [4, 2, 1, 0.5]) {
        const odd = [...T.draw(l, perRow)].filter(ch => !/[\x20-\x7E\n]/.test(ch));
        assert.deepStrictEqual(odd, [], page + ' · ' + l.id + ' is drawn with a character outside plain ASCII');
        looked++;
    }
    assert.strictEqual(looked, 4 * LICKS.length);
    // The one tab that needs it: the name stays C♯dim7 in the tab's data, and is drawn with #.
    const verse = PAGES.songs.find(l => l.id === 'brk-susanna-verse-break');
    assert.ok(verse.chords.flat().includes('C♯dim7') && T.draw(verse, 4).includes('C#dim7'));
});

test('every page explains the tab in the same words, and the front page links each one', () => {
    const legend = page => (/<section class="card" aria-labelledby="read-title">[\s\S]*?<\/section>/.exec(file(at(page, 'index.html'))) || [''])[0];
    assert.ok(legend('scruggs').length > 800, 'the legend was not found');
    for (const page of Object.keys(PAGES)) {
        assert.strictEqual(legend(page), legend('scruggs'), page + ' explains the tab differently');
        if (page === 'front') continue;
        assert.ok(file('index.html').includes('<a href="' + page + '/">'), 'the front page has no link to ' + page);
        assert.ok(file(page + '/index.html').includes('<a class="back-link" href="/banjo/">'), page + ' has no way back');
    }
    assert.ok(file('index.html').includes('<a class="back-link" href="/">'), 'the front page has no way back to the rest of the site');
    // A link in a sentence is not enough: each page has its own card, in one order.
    const cards = /<div class="hub" id="pages">([\s\S]*?)\n {6}<\/div>/.exec(file('index.html'))[1];
    assert.deepStrictEqual([...cards.matchAll(/^ {8}<a href="([a-z-]+)\/">/gm)].map(m => m[1]), Object.keys(PAGES).filter(p => p !== 'front'));
});

test('two quick presses on − or +, or on a measure, do not zoom the page on a phone', () => {
    assert.match(fs.readFileSync(path.join(__dirname, '..', 'lib', 'banjo.css'), 'utf8'), /\.pad, \.speed button \{ touch-action: manipulation; \}/);
});

test('every page says where the speed and Loop are and how to loop one measure, and the practice steps use it', () => {
    // The same words are on every page: the test above holds them together.
    const said = /<li>The speed and Loop are [^<]*<\/li>/.exec(file('scruggs/index.html'));
    assert.ok(said, 'the reading section says nothing of the speed and Loop');
    for (const words of ['under each tab and in the bar at the bottom of the screen', 'while a tab plays, and the pitch stays the same', 'With Loop on, press a measure to go over just that one']) assert.ok(said[0].includes(words), words);
    assert.match(file('index.html'), /turn Loop on\. To go over one measure alone, press it in the tab\.<\/li>/);
});

test('the practice phrase is one phrase on all three pages, and the later steps keep every note of step 1 on its beat', () => {
    const notes = id => picks(id).map(n => n.t + ' ' + T.pitch(n.s, n.f));
    assert.deepStrictEqual(notes('ss-phrase-bare'), notes('phrase-bare'));
    assert.deepStrictEqual(notes('mel-phrase-bare'), notes('phrase-bare'));
    assert.strictEqual(notes('phrase-bare').length, 11);
    for (const [bare, filled] of [['phrase-bare', 'phrase-rolled'], ['ss-phrase-bare', 'ss-phrase-run'], ['mel-phrase-bare', 'mel-phrase-run'], ['mel-phrase-bare', 'mel-phrase-dressed']]) {
        for (const n of notes(bare)) assert.ok(notes(filled).includes(n), filled + ' has lost the note at ' + n);
    }
    // The single-string step 3 slides or hammers into four of them, which brings each in a sixteenth late.
    const dressed = T.voices(named('ss-phrase-dressed'));
    for (const n of picks('ss-phrase-bare')) {
        const p = T.pitch(n.s, n.f);
        assert.ok(dressed.some(v => v.t === n.t && (v.midi === p || v.bends.some(b => b.t === n.t + 1 && b.midi === p))), 'step 3 does not arrive at ' + n.t + ' ' + p);
    }
});

// ---- The single-string page -------------------------------------------------------

test('single-string: every lick picks some string twice running', () => {
    for (const l of PAGES['single-string']) {
        const p = picks(l.id);
        assert.ok(p.some((n, i) => i && p[i - 1].s === n.s && p[i - 1].t < n.t), l.id + ' never stays on a string');
    }
});

test('single-string: the closed scale plays the open scale’s notes with no open string, inside frets 2 to 5', () => {
    const pitches = id => picks(id).map(n => T.pitch(n.s, n.f));
    assert.deepStrictEqual(pitches('ss-scale-open').slice(0, 8), [55, 57, 59, 60, 62, 64, 66, 67]);
    assert.deepStrictEqual(pitches('ss-scale-closed'), pitches('ss-scale-open'));
    assert.ok(picks('ss-scale-closed').every(n => n.f >= 2 && n.f <= 5));
    assert.ok(picks('ss-scale-open').some(n => n.f === 0));
});

test('single-string: the closed lick over C and over D is the G lick five and seven frets up, and all three stay in the key', () => {
    const shape = (id, up) => picks(id).map(n => [n.by, n.s, n.f + up, n.t, n.len]);
    assert.ok(picks('ss-box-g').every(n => n.f > 0), 'a lick with an open string cannot be moved');
    for (const [id, up] of [['ss-box-c', 5], ['ss-box-d', 7]]) {
        assert.deepStrictEqual(shape(id, 0), shape('ss-box-g', up), id);
        assert.strictEqual(named(id).outside, undefined, id + ' leaves the key');
    }
    // Its five notes are the chord's major pentatonic scale.
    assert.deepStrictEqual([...new Set(picks('ss-box-g').map(n => T.pitch(n.s, n.f) % 12))].sort((a, b) => a - b), [2, 4, 7, 9, 11]);
});

test('single-string: every chord shape the page spells out is the major chord it is named for', () => {
    const html = file('single-string/index.html'), PC = { C: 0, D: 2, F: 5, G: 7, A: 9 };
    // Frets are written 4th string to 1st. Returns the strings that hold the note the chord is named for.
    const chord = (name, frets) => {
        const pcs = frets.map((f, i) => (T.pitch(4 - i, f) - PC[name] + 120) % 12);
        assert.deepStrictEqual([...new Set(pcs)].sort((a, b) => a - b), [0, 4, 7], name + ' as ' + frets.join(' '));
        return pcs.map((pc, i) => pc ? 0 : 4 - i).filter(Boolean).join(' ');
    };
    const shapes = [...html.matchAll(/\b([A-G]) is <b class="mark">(\d+ \d+ \d+ \d+)<\/b>/g)].map(m => [m[1], m[2].split(' ').map(Number)]);
    const barres = [...html.matchAll(/\b([A-G]) is fret <b class="mark">(\d+)<\/b>/g)].map(m => [m[1], Array(4).fill(Number(m[2]))]);
    assert.deepStrictEqual(shapes.map(s => s[0]).join(''), 'FGCDDGC');
    assert.deepStrictEqual(barres.map(s => s[0]).join(''), 'ACD');
    // The F shape is named on its 4th and 1st strings, the D shape on its 2nd, the barre on its 3rd [9].
    assert.deepStrictEqual(shapes.map(([name, frets]) => chord(name, frets)), ['4 1', '4 1', '4 1', '4 1', '2', '2', '2']);
    assert.deepStrictEqual(barres.map(([name, frets]) => chord(name, frets)), ['3', '3', '3']);
    assert.strictEqual(chord('G', [0, 0, 0, 0]), '3', 'the open strings are a G chord');
    // The three chords the source places in words [9].
    assert.deepStrictEqual([shapes[0], shapes[4], barres[0]], [['F', [3, 2, 1, 3]], ['D', [4, 2, 3, 4]], ['A', [2, 2, 2, 2]]]);
    // Each shape is the same hand moved along the neck.
    const moved = (a, b) => a.map((f, i) => b[i] - f).every((d, i, all) => d === all[0]);
    for (const i of [1, 2, 3]) assert.ok(moved(shapes[0][1], shapes[i][1]), 'F shape ' + i);
    for (const i of [5, 6]) assert.ok(moved(shapes[4][1], shapes[i][1]), 'D shape ' + i);
    // The two shapes the licks spell out in words.
    const spelled = PAGES['single-string'].flatMap(l => [...l.use.matchAll(/4th string fret (\d+), 3rd string fret (\d+), 2nd string fret (\d+), 1st string fret (\d+)/g)]).map(m => m.slice(1).map(Number));
    assert.deepStrictEqual(spelled, [shapes[1][1], shapes[5][1]]);
});

// ---- The melodic page -------------------------------------------------------------

const MEL = PAGES.melodic;
const NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The pitch class a note name stands for: "F♯" is 6. */
const pc = name => (NAME[name[0]] + (name[1] === '♯' ? 1 : name[1] === '♭' ? 11 : 0)) % 12;

test('melodic: every lick that frets a note plays a higher note on a lower-pitched string, or a lower note on a higher one', () => {
    // An open-position line never does this, so a Scruggs lick filed here by mistake is caught.
    const crossed = (a, b) => a.t < b.t && (T.pitch(b.s, b.f) - T.pitch(a.s, a.f)) * (T.OPEN[b.s] - T.OPEN[a.s]) < 0;
    const fretted = MEL.filter(l => picks(l.id).some(n => n.f));
    assert.ok(fretted.length >= 20, 'only ' + fretted.length + ' licks fret a note');
    for (const l of fretted) {
        const p = picks(l.id);
        assert.ok(p.some((n, i) => i && crossed(p[i - 1], n)), l.id + ' never crosses: it could be played in open position');
    }
});

test('melodic: the scale climbs G to G with no string picked twice running, and the open-string drill is its right hand', () => {
    const scale = picks('mel-scale-g'), drill = picks('mel-hand-open');
    assert.deepStrictEqual(scale.slice(0, 8).map(n => T.pitch(n.s, n.f)), [55, 57, 59, 60, 62, 64, 66, 67]);
    assert.ok(scale.every((n, i) => !i || scale[i - 1].s !== n.s), 'the scale picks a string twice running');
    assert.deepStrictEqual(drill.map(n => [n.by, n.s, n.t]), scale.slice(0, 8).map(n => [n.by, n.s, n.t]));
    assert.ok(drill.every(n => n.f === 0), 'the drill frets a note');
    // The fingers the scale's author gives in words [3].
    assert.strictEqual(drill.map(n => n.by).join(''), 'ititmimt');
});

test('melodic: what the page says of the other two pages’ licks is true', () => {
    const shape = (id, from, to) => picks(id).slice(from, to).map(n => [n.by, n.s, n.f, n.len]);
    // The last four notes of the drill are the first four of the middle-leading roll.
    assert.deepStrictEqual(shape('mel-hand-open', 4, 8), shape('roll-middle-leading', 0, 4));
    // The high kickoff is the Scruggs kickoff's three notes and its landing, an octave up.
    const heard = id => T.read(named(id)).notes.slice(0, 4).map(n => [n.t, T.pitch(n.s, n.f)]);
    assert.deepStrictEqual(heard('mel-kick-to-g-high'), heard('kick-pickup').map(([t, p]) => [t, p + 12]));
    // The tag and the ending close as the other pages' tags do: the open 3rd string, then the three-finger pinch.
    const close = id => {
        const r = T.read(named(id));
        return r.notes.filter(n => n.t >= (r.measures - 1) * T.MEASURE).map(n => [n.t % T.MEASURE, n.s, n.f, n.len].join(' ')).sort().join(', ');
    };
    assert.strictEqual(close('tag-stock').split(', ').length, 4, 'the Scruggs tag no longer closes on one note and a three-finger pinch');
    for (const id of ['mel-tag', 'mel-ending', 'ss-tag']) assert.strictEqual(close(id), close('tag-stock'), id);
});

test('melodic: steps 2 and 3 of the phrase keep each note of step 1 on its string and under its finger', () => {
    const place = id => picks(id).map(n => [n.t, n.by, n.s, n.f].join(' '));
    for (const step of ['mel-phrase-run', 'mel-phrase-dressed']) {
        for (const n of place('mel-phrase-bare')) assert.ok(place(step).includes(n), step + ' has moved the note at ' + n);
    }
    // Step 1 says three notes sit on another string than in the Scruggs phrase: C, E and A.
    const moved = picks('mel-phrase-bare').filter((n, i) => n.s !== picks('phrase-bare')[i].s).map(n => T.pitch(n.s, n.f) % 12);
    assert.deepStrictEqual([...new Set(moved)].sort((a, b) => a - b), [0, 4, 9]);
});

test('melodic: in a lick that goes in a break, a note that starts on count 1 or 3 is a note of the chord it is over', () => {
    const CHORD = { G: [7, 11, 2], C: [0, 4, 7], D: [2, 6, 9], D7: [2, 6, 9, 0] };
    let seen = 0;
    for (const l of MEL.filter(l => !['roll', 'exercise', 'position'].includes(l.job))) {
        for (const n of picks(l.id)) {
            // A measure may name two chords, and the second starts on count 3.
            const names = [].concat(l.chords[Math.floor(n.t / T.MEASURE)]), late = n.t % T.MEASURE >= T.MEASURE / 2;
            const chord = names[late && names.length > 1 ? 1 : 0];
            if (!chord || n.t % (T.MEASURE / 2)) continue;
            assert.ok(CHORD[chord].includes(T.pitch(n.s, n.f) % 12), l.id + ': count ' + (late ? 3 : 1) + ' of measure ' + (Math.floor(n.t / T.MEASURE) + 1) + ' is not a note of ' + chord);
            seen++;
        }
    }
    assert.ok(seen >= 60, 'only ' + seen + ' notes were looked at');
});

/** Where a page and its licks say a note sits, and which note they say falls on which count, has to be what the tab plays. */
function saysWhatIsPlayed(page, licks, places, lists) {
    const text = [file(at(page, 'index.html')).replace(/<[^>]+>/g, ''), ...licks.map(l => [l.use, l.from, l.ask].join('\n'))].join('\n');
    // "A is the 4th string at fret 7": the nearest note name before a string and its fret, inside one sentence.
    let placed = 0;
    for (const sentence of text.split(/[.:;]\s/)) {
        let name = null;
        for (const m of sentence.matchAll(/(?<![\p{L}\p{N}])([A-G][♯♭]?)(?![\p{L}\p{N}’'])|([1-5])(?:st|nd|rd|th) string at fret (\d+)/gu)) {
            if (m[1]) { name = m[1]; continue; }
            if (!name) continue;
            assert.strictEqual(T.pitch(Number(m[2]), Number(m[3])) % 12, pc(name), 'string ' + m[2] + ' at fret ' + m[3] + ' is not ' + name + ': “' + sentence.trim() + '”');
            placed++;
            name = null;
        }
    }
    assert.ok(placed >= places, 'only ' + placed + ' places were read');
    // "Counts 1, 2, 3 and 4 are D, B, G and B": the notes that start on those counts of the lick's first measure.
    let counted = 0;
    for (const l of licks) for (const m of l.use.matchAll(/[Cc]ounts ((?:\d, )*\d and \d) are ((?:[A-G][♯♭]?, )*[A-G][♯♭]? and [A-G][♯♭]?)/g)) {
        const counts = m[1].match(/\d/g).map(Number), names = m[2].match(/[A-G][♯♭]?/g);
        assert.strictEqual(counts.length, names.length, l.id);
        counts.forEach((c, i) => {
            const n = picks(l.id).find(x => x.t === (c - 1) * 4);
            assert.ok(n && T.pitch(n.s, n.f) % 12 === pc(names[i]), l.id + ': count ' + c + ' is not ' + names[i]);
        });
        counted++;
    }
    assert.ok(counted >= lists, 'only ' + counted + ' lists of counts were read');
}

test('melodic: the words over the two tabs that go above the top G say which finger frets the A and the C, because a played tab no longer shows its question', () => {
    assert.deepStrictEqual([...new Set(picks('mel-top-turn').filter(n => n.f === 7).map(n => T.NAMES[T.pitch(n.s, n.f) % 12] + ' ' + n.s))], ['A 1']);
    assert.ok(named('mel-top-turn').use.includes(' A is the 1st string at fret 7. Fret it with the little finger, as the method does. [4] Over a D chord'));
    // It is the only note the tab frets on the 5th string.
    assert.deepStrictEqual([...new Set(picks('mel-above').filter(n => n.s === 5 && n.f).map(n => T.NAMES[T.pitch(n.s, n.f) % 12] + ' ' + n.f))], ['C 10']);
    assert.ok(named('mel-above').use.includes('C the 5th string at fret 10 and D the 1st string at fret 12. Fret that C with the left thumb. The method does too, and shows the middle finger as another way. [4] '));
    // The list keeps the two fingers that were only read.
    assert.ok(unsure('melodic').includes("Fretting fingers are given for the scale at the top of the page, in its author's words. [3] Above the top G, two are passed on from the letters over the method's tab, read by eye: the little finger for A on the 1st string, and the middle finger for C on the 5th. [4]"));
});

test('melodic: where the page and its licks say a note sits, and which note they say falls on which count, is what the tab plays', () => saysWhatIsPlayed('melodic', MEL, 16, 6));

// ---- The pentatonics page ---------------------------------------------------------

const PENT = PAGES.pentatonics, PENT_HTML = file('pentatonics/index.html');
// Read only: the guitar section's own rules, to hold the table that maps the banjo's boxes onto the guitar's.
const GT = require('../../guitar/lib/theory.js');
const MAJOR5 = [0, 2, 4, 7, 9], MINOR5 = [0, 3, 5, 7, 10];
const asc = list => list.slice().sort((a, b) => a - b);
/** The five notes built on a root: five('C', MAJOR5) is C, D, E, G and A. */
const five = (root, steps) => asc(steps.map(s => (pc(root) + s) % 12));
const pcOf = n => T.pitch(n.s, n.f) % 12;
/** Every place on the four long strings, inside a run of frets, that holds a note of the scale: "4 2" is the 4th string at fret 2. */
function inBox(scale, lo, hi) {
    const out = [];
    for (const s of [4, 3, 2, 1]) for (let f = lo; f <= hi; f++) if (scale.includes(T.pitch(s, f) % 12)) out.push(s + ' ' + f);
    return out;
}
/** The frets a lick's title names: "Frets 2 to 5, around the F shape" is [2, 5]. */
const frets = id => /[Ff]rets (\d+) to (\d+)/.exec(named(id).title).slice(1).map(Number);
const firstMeasure = id => picks(id).filter(n => n.t < T.MEASURE);
/** The cells of one of the page's tables, row by row. */
const rows = id => [...new RegExp('<table class="facts" id="' + id + '">[\\s\\S]*?</table>').exec(PENT_HTML)[0].matchAll(/<tr>(<td>[\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => c[1]));

test('pentatonic scales: five notes each, built 1 2 3 5 6 or 1 ♭3 4 5 ♭7, and a lick is held to its five', () => {
    const names = Object.keys(T.SCALES).filter(n => n.endsWith(' pentatonic'));
    assert.deepStrictEqual(names, ['G major pentatonic', 'C major pentatonic', 'D major pentatonic', 'E minor pentatonic', 'A minor pentatonic', 'G minor pentatonic']);
    for (const name of names) {
        const [root, kind] = name.split(' ');
        assert.deepStrictEqual(asc(T.SCALES[name]), five(root, kind === 'major' ? MAJOR5 : MINOR5), name);
    }
    // The major pentatonic is the major scale without its 4th and 7th notes: in G, C and F♯.
    assert.deepStrictEqual(asc(T.SCALES['G major'].filter(p => !T.SCALES['G major pentatonic'].includes(p))), [pc('C'), pc('F♯')]);
    // A relative minor holds its major's five notes.
    assert.deepStrictEqual(asc(T.SCALES['E minor pentatonic']), asc(T.SCALES['G major pentatonic']));
    assert.deepStrictEqual(asc(T.SCALES['A minor pentatonic']), five('C', MAJOR5));
    // Every open string is one of G's five. The open 2nd string is not one of G minor's.
    for (const s of [5, 4, 3, 2, 1]) assert.ok(T.SCALES['G major pentatonic'].includes(T.OPEN[s] % 12), 'string ' + s);
    // They give three of the five, G, B and D. The other two, A and E, are at fret 2.
    assert.deepStrictEqual(asc([...new Set([5, 4, 3, 2, 1].map(s => T.OPEN[s] % 12))]), asc(['G', 'B', 'D'].map(pc)));
    assert.deepStrictEqual([T.pitch(3, 2), T.pitch(4, 2), T.pitch(1, 2)].map(p => p % 12), ['A', 'E', 'E'].map(pc));
    assert.ok(!T.SCALES['G minor pentatonic'].includes(T.OPEN[2] % 12));
    // The G scale's C and F♯ are refused in a lick that names the five.
    const scale = 't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5';
    passes(lick(scale, SINGLE));
    refuses(lick(scale, { style: 'single-string', scale: 'G major pentatonic' }), 'C is outside G major pentatonic and is not declared');
    refuses(lick(scale, { style: 'single-string', scale: 'G major pentatonic' }), 'F♯ is outside G major pentatonic and is not declared');
    refuses(lick(ROLL, { scale: 'G minor pentatonic' }), 'B is outside G minor pentatonic and is not declared');
    passes(lick(ROLL, { scale: 'E minor pentatonic' }));
});

test('pentatonics: the table of minor keys gives each key its five notes, its relative major and the open strings outside it', () => {
    const table = rows('minor-table'), ORD = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th' };
    assert.deepStrictEqual(table.map(r => r[0]), ['E minor', 'A minor', 'B minor', 'G minor']);
    for (const [key, notes, same, outside] of table) {
        const root = key.split(' ')[0], scale = five(root, MINOR5);
        // Written from the key's own note upward: 1, ♭3, 4, 5, ♭7.
        assert.deepStrictEqual(notes.split(' ').map(pc), MINOR5.map(s => (pc(root) + s) % 12), key);
        assert.match(same, /^[A-G][♯♭]? major$/, key);
        assert.deepStrictEqual(five(same.split(' ')[0], MAJOR5), scale, key + ' and ' + same);
        const out = [1, 2, 3, 4, 5].filter(s => !scale.includes(T.OPEN[s] % 12)).map(s => ORD[s]);
        assert.strictEqual(outside, out.length ? out.join(' and ') : 'none', key);
    }
});

test('pentatonics: each box plays every note of its scale inside its frets, two to a string, and comes home', () => {
    const BOXES = [['pent-box-0', 'G'], ['pent-box-2', 'G'], ['pent-box-4', 'G'], ['pent-box-7', 'G'], ['pent-box-9', 'G'], ['pent-c-box', 'C'], ['pent-d-box', 'D'], ['pent-minor-box', 'G'], ['pent-am-box', 'A']];
    assert.deepStrictEqual(PENT.filter(l => l.job === 'position' && l.style === 'single-string').map(l => l.id), BOXES.map(b => b[0]));
    for (const [id, home] of BOXES) {
        const [lo, hi] = frets(id), all = picks(id), want = inBox(T.SCALES[named(id).scale], lo, hi);
        assert.strictEqual(want.length, 8, id + ': a box holds two notes on each of the four long strings');
        // "A region three to five frets wide" [3].
        assert.ok(hi - lo + 1 >= 3 && hi - lo + 1 <= 5, id + ' is ' + (hi - lo + 1) + ' frets wide');
        // The first measure is the whole box, a string at a time from the 4th.
        assert.deepStrictEqual(firstMeasure(id).map(n => n.s), [4, 4, 3, 3, 2, 2, 1, 1], id);
        assert.deepStrictEqual(firstMeasure(id).map(n => n.s + ' ' + n.f).sort(), want.slice().sort(), id);
        assert.ok(all.every(n => n.f >= lo && n.f <= hi), id + ' leaves its frets');
        // One note is in every box twice: the 2nd string's higher note is the 1st string's lower one.
        const on = s => asc(want.filter(w => w[0] === String(s)).map(w => T.pitch(s, Number(w.slice(2)))));
        assert.strictEqual(on(2)[1], on(1)[0], id);
        const last = all[all.length - 1];
        assert.strictEqual(pcOf(last), pc(home), id + ' does not come home');
        assert.ok(last.len >= 8, id + ' does not rest on its last note');
    }
});

test('pentatonics: the words over each box say which fingers fret it, because a played tab no longer shows its question', () => {
    const fingered = [];
    for (const l of PENT) {
        // The questions that asked for a finger are answered, and their words are over the tab.
        assert.doesNotMatch(l.ask, /fretting finger|[Ww]hich finger|One finger to a fret|by hand/, l.id);
        const m = /One finger to a fret, with the index at fret (\d+)\./.exec(l.use);
        if (!m) continue;
        // Four fingers reach four frets. A note further off has to be named as the one the index reaches back for.
        const lo = Number(m[1]), far = [...new Set(T.read(l).notes.filter(n => n.f && (n.f < lo || n.f > lo + 3)).map(n => n.s + ' ' + n.f))];
        const but = /The hand stays there, and the index reaches back for one note: [A-G][♯♭]?, the ([1-5])(?:st|nd|rd|th) string at fret (\d+)\./.exec(l.use);
        assert.deepStrictEqual(far, but ? [but[1] + ' ' + but[2]] : [], l.id);
        fingered.push(l.id);
    }
    // Every box says it. The first has fretted notes at two frets only, so it names those two fingers.
    assert.deepStrictEqual(['pent-box-0', ...fingered], PENT.filter(l => l.job === 'position' && l.style === 'single-string').map(l => l.id));
    assert.deepStrictEqual(asc([...new Set(picks('pent-box-0').map(n => n.f))]), [0, 2, 3]);
    assert.ok(named('pent-box-0').use.endsWith(' The middle finger takes fret 2 and the ring finger fret 3.'));
    // The list says which one of these fingers was read, and where the others come from.
    assert.ok(unsure('pentatonics').includes('One fretting finger on this page comes from a source: the little finger on G, the 4th string at fret 5, which sets the box at frets 2 to 5. [3] Every other one was settled by playing the tab on a banjo, and no source was read for it.'));
});

test('pentatonics: the words over the roll around the D shape give a finger to every note it frets', () => {
    // Three notes are the chord, and two are the ones that move.
    assert.deepStrictEqual([...new Set(picks('pent-high-roll').filter(n => n.f).map(n => n.s + ' ' + n.f))].sort(), ['1 7', '1 9', '2 8', '3 7', '3 9']);
    assert.ok(named('pent-high-roll').use.startsWith('Hold the top three strings of the D-shape G chord: the index laid flat across fret 7, the middle finger at fret 8 and the little finger at fret 9. Two notes move as you roll. Lift the little finger, and B drops to A, the 1st string at fret 7. Add the ring finger, and D rises to E, the 3rd string at fret 9. '));
});

test('pentatonics: the table of boxes is the guitar section’s own boxes, fret for fret on the three strings the instruments share', () => {
    const table = rows('box-table'), E = pc('E');
    // The guitar page draws a 15-fret neck, and its Key menu has the three keys this page sends a reader to.
    const MAXF = Number(/const MAXF = (\d+);/.exec(file('../guitar/pentatonic/app.js'))[1]);
    assert.strictEqual(MAXF, 15);
    for (const key of ['E', 'G', 'A']) assert.ok(GT.MINOR_ROOTS.some(r => r.n === key && r.p === pc(key)), 'the guitar page has no Key ' + key);
    assert.match(PENT_HTML, /<th scope="col">Guitar page, Key E<\/th>/);
    assert.deepStrictEqual(table.map(r => r[2]), ['box 1', 'box 2', 'box 3', 'box 4', 'box 5']);
    // The banjo's 4th, 3rd and 2nd strings are the guitar's 4th, 3rd and 2nd. Its 1st is a D: its own 4th an octave up, two frets under the guitar's 1st.
    const guitar = num => GT.STRINGS.findIndex(s => s.num === num);
    for (const s of [4, 3, 2]) assert.strictEqual(GT.STRINGS[guitar(s)].midi, T.OPEN[s], 'string ' + s);
    assert.strictEqual(GT.STRINGS[guitar(1)].midi - T.OPEN[1], 2);
    assert.strictEqual(T.OPEN[1] - T.OPEN[4], 12);
    const shapes = [];
    table.forEach(([span, chord], i) => {
        const [lo, hi] = span.split(' to ').map(Number), box = inBox(T.SCALES['G major pentatonic'], lo, hi);
        assert.deepStrictEqual(GT.pentaBox(E, i + 1, MAXF), [lo, hi], 'box ' + (i + 1));
        assert.deepStrictEqual(frets('pent-box-' + lo), [lo, hi]);
        // Where the guitar page puts a dot, the banjo box has a note, and nowhere else.
        for (const s of [4, 3, 2]) {
            const dots = [];
            for (let f = lo; f <= hi; f++) if (GT.PENTA_MINOR.includes(GT.ivAt(E, guitar(s), f))) dots.push(s + ' ' + f);
            assert.deepStrictEqual(box.filter(b => b[0] === String(s)), dots, 'box ' + (i + 1) + ', string ' + s);
        }
        assert.deepStrictEqual(box.filter(b => b[0] === '1').map(b => b.slice(2)), box.filter(b => b[0] === '4').map(b => b.slice(2)), 'the 1st string does not repeat the 4th');
        // The G chord a row names is a G chord, and every note of it is in the box.
        const m = /<b class="mark">(\d+ \d+ \d+ \d+)<\/b>/.exec(chord);
        if (m) {
            const shape = m[1].split(' ').map(Number);
            assert.deepStrictEqual(asc([...new Set(shape.map((f, k) => T.pitch(4 - k, f) % 12))]), asc(['G', 'B', 'D'].map(pc)), chord);
            shape.forEach((f, k) => assert.ok(box.includes((4 - k) + ' ' + f), chord + ' is not inside frets ' + span));
            shapes.push(m[1]);
        } else assert.strictEqual(chord, 'none whole');
        // Three frets higher the box is G minor pentatonic's, and the guitar page's Key G. Five and seven higher it is C's and D's.
        const up = n => box.map(b => b[0] + ' ' + (Number(b.slice(2)) + n));
        assert.deepStrictEqual(GT.pentaBox(pc('G'), i + 1, MAXF), [lo + 3, hi + 3]);
        assert.deepStrictEqual(inBox(T.SCALES['G minor pentatonic'], lo + 3, hi + 3), up(3));
        assert.deepStrictEqual(inBox(five('C', MAJOR5), lo + 5, hi + 5), up(5));
        assert.deepStrictEqual(inBox(five('D', MAJOR5), lo + 7, hi + 7), up(7));
    });
    // The shapes are the ones the single-string page spells out, and none of them fits the row that names none.
    assert.deepStrictEqual(shapes, ['0 0 0 0', '5 4 3 5', '9 7 8 9', '12 12 12 12']);
    for (const shape of ['5 4 3 5', '9 7 8 9']) assert.ok(file('single-string/index.html').includes('G is <b class="mark">' + shape + '</b>'), shape);
    for (const shape of shapes) assert.ok(shape.split(' ').some(f => f < 4 || f > 8), shape + ' fits frets 4 to 8');
    assert.match(PENT_HTML, /they are Key G, boxes 1 to 5\./);
    // "The guitar section's page opens on this box: Key A, box 1."
    assert.match(PENT_HTML, /opens on this box: Key A, box 1\./);
    assert.match(file('../guitar/pentatonic/app.js'), /key: ROOTS\.findIndex\(r => r\.n === 'A'\), box: 1,/);
    assert.deepStrictEqual(GT.pentaBox(pc('A'), 1, MAXF), frets('pent-am-box'));
});

test('pentatonics: the same notes three ways, and what the page says of the other pages’ licks is true', () => {
    const place = n => [n.by, n.s, n.f].join(' ');
    assert.deepStrictEqual(picks('pent-five').map(n => T.pitch(n.s, n.f)), [55, 57, 59, 62, 64, 67, 67, 64, 62, 59, 57, 55]);
    // Melodic: the melodic page's scale without C and F♯, on its strings and under its fingers.
    const scale = picks('mel-scale-g').slice(0, 8).filter(n => ![pc('C'), pc('F♯')].includes(pcOf(n)));
    assert.strictEqual(scale.length, 6);
    for (const id of ['pent-open-mel', 'pent-mel-climb']) assert.deepStrictEqual(picks(id).slice(0, 6).map(place), scale.map(place), id);
    // Above the open 5th string the climb puts A, B and D where the melodic page does.
    const above = picks('pent-mel-climb').filter(n => T.pitch(n.s, n.f) > T.OPEN[5]), known = picks('mel-above').map(place);
    assert.deepStrictEqual(asc([...new Set(above.map(pcOf))]), asc(['A', 'B', 'D'].map(pc)));
    for (const n of above) assert.ok(known.includes(place(n)), 'the melodic page has no ' + place(n));
    for (const l of PENT.filter(l => l.style === 'melodic')) assert.ok(picks(l.id).every((n, i, all) => !i || all[i - 1].s !== n.s), l.id + ' picks a string twice running');
    // Scruggs: a forward roll, then a forward-reverse roll that stops a note early.
    const hand = (id, from, to) => picks(id).slice(from, to).map(n => n.by).join('');
    assert.strictEqual(hand('pent-open-roll', 0, 8), hand('roll-forward', 0, 8));
    assert.strictEqual(hand('pent-open-roll', 8), hand('roll-forward-reverse', 0, 7));
    // Each of its four moves is in a lick on the Scruggs page, and the tag uses three of them. "h 4 0 2": a hammer-on, 4th string, open to fret 2.
    const moves = id => { const ns = T.read(named(id)).notes; return ns.filter(n => 'hps'.includes(n.by)).map(n => [n.by, n.s, ns.filter(p => p.s === n.s && p.t < n.t).pop().f, n.f].join(' ')); };
    const scruggs = new Set(PAGES.scruggs.flatMap(l => moves(l.id)));
    assert.deepStrictEqual(moves('pent-open-roll'), ['h 4 0 2', 'h 3 0 2', 's 3 2 4', 'p 1 2 0']);
    for (const m of moves('pent-open-roll')) assert.ok(scruggs.has(m), 'no lick on the Scruggs page has the move ' + m);
    assert.strictEqual(moves('pent-tag').length, 3);
    for (const m of moves('pent-tag')) assert.ok(moves('pent-open-roll').includes(m), 'the tag’s move ' + m + ' is not in the roll');
    // The tag closes as the other pages' tags do: the open 3rd string, then the three-finger pinch.
    const close = id => { const r = T.read(named(id)); return r.notes.filter(n => n.t >= (r.measures - 1) * T.MEASURE).map(n => [n.t % T.MEASURE, n.s, n.f, n.len].join(' ')).sort().join(', '); };
    assert.strictEqual(close('pent-tag'), close('tag-stock'));
    // "16 of the 30 tabs on the Scruggs page never leave these five notes", and "more than half" on that page.
    const inside = PAGES.scruggs.filter(l => T.read(l).notes.every(n => T.SCALES['G major pentatonic'].includes(pcOf(n))));
    const said = /<span id="scruggs-count">(\d+) of the (\d+) tabs<\/span> on <a href="\.\.\/scruggs\/">/.exec(PENT_HTML);
    assert.deepStrictEqual(said.slice(1).map(Number), [inside.length, PAGES.scruggs.length]);
    assert.ok(inside.length * 2 > PAGES.scruggs.length);
    assert.match(file('scruggs/index.html'), /More than half the tabs on this page never leave five notes: G, A, B, D and E\. Those five are on <a href="\.\.\/pentatonics\/">/);
    // What the other two pages say where they link here. The melodic page's sentence is held by the scale test above: G major without C and F♯.
    assert.match(file('melodic/index.html'), /Take C and F♯ out of this page's scale and the five notes left are the pentatonic scale, which has <a href="\.\.\/pentatonics\/">/);
    assert.match(file('single-string/index.html'), /Each of those three licks is made of five notes, the major pentatonic scale of its chord\. That scale's five boxes along the neck are on <a href="\.\.\/pentatonics\/">/);
    for (const [id, chord] of [['ss-box-g', 'G'], ['ss-box-c', 'C'], ['ss-box-d', 'D']]) assert.deepStrictEqual(asc([...new Set(picks(id).map(pcOf))]), five(chord, MAJOR5), id);
    // "The stock G lick on the Scruggs page is built on that slide": the 3rd string, fret 2 to fret 3, in the section the link opens.
    assert.ok(moves('fill-g-stock').includes('s 3 2 3'));
    assert.match(PENT_HTML, /<a href="\.\.\/scruggs\/#fills">The stock G lick on the Scruggs page<\/a> is built on that slide\./);
    assert.match(file('scruggs/index.html'), /<section class="card" id="fills"(?:(?!<\/section>)[\s\S])*data-lick="fill-g-stock"/);
    // "On that page the blue third never lasts longer than half a count."
    const blue = PAGES.scruggs.flatMap(l => T.read(l).notes.filter(n => pcOf(n) === pc('B♭')));
    assert.ok(blue.length >= 8 && blue.every(n => n.len === 1), 'a blue third on the Scruggs page lasts longer than half a count');
});

test('pentatonics: staying and following differ by one note, and a followed measure is made of its chord’s own five notes', () => {
    const G5 = asc(T.SCALES['G major pentatonic']);
    const swap = (from, to) => asc(G5.map(p => (p === pc(from) ? pc(to) : p)));
    // C's five are G's with B raised to C. D's five are G's with G lowered to F♯.
    assert.deepStrictEqual(five('C', MAJOR5), swap('B', 'C'));
    assert.deepStrictEqual(five('D', MAJOR5), swap('G', 'F♯'));
    // G's five hold E and G of the C chord and D and A of the D chord, and neither C nor F♯.
    const held = chord => chord.filter(n => G5.includes(pc(n))).join(' ');
    assert.strictEqual(held(['C', 'E', 'G']), 'E G');
    assert.strictEqual(held(['D', 'F♯', 'A']), 'D A');
    for (const [stay, follow, chord, from, step] of [['pent-to-c-stay', 'pent-to-c-follow', 'C', 'B', 1], ['pent-d-to-g-stay', 'pent-d-to-g-follow', 'D', 'G', -1]]) {
        const a = picks(stay), b = picks(follow), over = n => named(stay).chords[Math.floor(n.t / T.MEASURE)];
        assert.strictEqual(named(stay).scale, 'G major pentatonic');
        assert.deepStrictEqual(named(follow).chords, named(stay).chords);
        assert.deepStrictEqual(b.map(n => [n.t, n.len, n.by]), a.map(n => [n.t, n.len, n.by]), follow);
        // Only the named note, where it is over the named chord, has moved, and by one fret.
        a.forEach((n, i) => assert.strictEqual(T.pitch(b[i].s, b[i].f), T.pitch(n.s, n.f) + (over(n) === chord && pcOf(n) === pc(from) ? step : 0), follow + ' at ' + n.t));
        assert.strictEqual(a.filter((n, i) => T.pitch(b[i].s, b[i].f) !== T.pitch(n.s, n.f)).length, 1, follow + ' does not change one note');
        for (const n of b) assert.ok(five(over(n), MAJOR5).includes(pcOf(n)), follow + ': ' + T.NAMES[pcOf(n)] + ' is not one of ' + over(n) + '’s five');
        assert.ok(a.some(n => !five(over(n), MAJOR5).includes(pcOf(n))), stay + ' follows the chord already');
    }
});

test('pentatonics: in a lick that goes in a break, counts 1 and 3 come to a note of the chord', () => {
    const CHORD = { G: ['G', 'B', 'D'], C: ['C', 'E', 'G'], D: ['D', 'F♯', 'A'], Em: ['E', 'G', 'B'] };
    let seen = 0;
    for (const l of PENT.filter(l => !['roll', 'exercise', 'position'].includes(l.job))) {
        const notes = T.read(l).notes;
        for (let at = 0; at < l.chords.length * T.MEASURE; at += T.MEASURE / 2) {
            // The note picked on the count, and any note it is joined to before the count is over.
            const here = notes.filter(n => n.t >= at && n.t < at + 2);
            if (!here.length) continue;
            const chord = l.chords[Math.floor(at / T.MEASURE)];
            assert.ok(here.some(n => CHORD[chord].map(pc).includes(pcOf(n))), l.id + ': count ' + (at % T.MEASURE ? 3 : 1) + ' of measure ' + (Math.floor(at / T.MEASURE) + 1) + ' has no note of ' + chord);
            seen++;
        }
    }
    assert.ok(seen >= 39, 'only ' + seen + ' counts were looked at');
});

test('pentatonics: the minor five are the major five with three notes a fret higher, and the minor boxes are major boxes moved', () => {
    const shape = id => picks(id).map(n => [n.t, n.len, n.by, n.s].join(' '));
    assert.deepStrictEqual(shape('pent-minor-five'), shape('pent-five'));
    // A to B♭, B to C and E to F. G and D stay.
    const raised = ['A', 'B', 'E'].map(pc);
    picks('pent-five').forEach((n, i) => assert.strictEqual(picks('pent-minor-five')[i].f, n.f + (raised.includes(pcOf(n)) ? 1 : 0), 'note ' + i));
    assert.deepStrictEqual(asc([...new Set(picks('pent-minor-five').map(pcOf))]), asc(T.SCALES['G minor pentatonic']));
    // The minor box is the first box three frets up. The A minor box is the box at frets 4 to 8 with B moved up to C.
    const box = (id, up) => firstMeasure(id).map(n => [n.t, n.by, n.s, n.f + up].join(' '));
    assert.deepStrictEqual(box('pent-minor-box', 0), box('pent-box-0', 3));
    assert.deepStrictEqual(box('pent-am-box', 0).filter((n, i) => n !== box('pent-box-4', 0)[i]), ['4 t 3 5']);
    assert.deepStrictEqual([T.pitch(3, 4) % 12, T.pitch(3, 5) % 12], [pc('B'), pc('C')]);
    // The fill leaves the minor five once, for the B its blue third hammers into on count 3.
    const fill = T.read(named('pent-fill-g-blue')).notes, b = fill.find(n => n.by === 'h');
    assert.deepStrictEqual([b.t, pcOf(b), pcOf(fill[fill.indexOf(b) - 1])], [8, pc('B'), pc('B♭')]);
    assert.deepStrictEqual(named('pent-fill-g-blue').outside.map(o => o.pc), [pc('B')]);
});

test('pentatonics: over C and D the page says to follow the chord, and says that comes from playing', () => {
    const changes = /<section class="card" id="changes"[\s\S]*?<\/section>/.exec(PENT_HTML)[0];
    assert.ok(changes.includes('<li><b>Which to choose.</b> Follow the chord: C over the C chord, F♯ over the D chord. That comes from playing both ways on a banjo.</li>'));
    // The note it names is in the line that follows that chord, and not in the line that stays.
    for (const [stay, follow, chord, note] of [['pent-to-c-stay', 'pent-to-c-follow', 'C', 'C'], ['pent-d-to-g-stay', 'pent-d-to-g-follow', 'D', 'F♯']]) {
        const has = id => picks(id).some(n => named(id).chords[Math.floor(n.t / T.MEASURE)] === chord && pcOf(n) === pc(note));
        assert.deepStrictEqual([has(stay), has(follow)], [false, true], follow);
    }
    // What was read still takes no side, and the list says so. The reader is no longer asked to choose.
    assert.ok(changes.includes(' Nothing read for this page says which way a banjo player should choose.</li>'));
    assert.ok(changes.includes('Try each pair against a real C or D chord to hear the difference.</li>'));
    assert.ok(unsure('pentatonics').includes("Four pieces of advice here are this page's own, and no banjo source was read for any of them: trying these five notes first when hunting for a melody, following the chord over C and D, keeping the hand at frets 7 to 10 when the chord changes, and coming to a note of the chord on counts 1 and 3."));
});

/** One of the page's sections, or nothing if it has no such section. */
const section = id => (new RegExp('<section class="card" id="' + id + '"[\\s\\S]*?</section>').exec(PENT_HTML) || [''])[0];
/** The tabs over C and D at frets 7 to 10: single-string, Scruggs and melodic. */
const PLACE = { C: ['pent-c-box', 'pent-c-roll', 'pent-c-mel'], D: ['pent-d-box', 'pent-d-roll', 'pent-d-mel'] };

test('pentatonics: C and D are tabbed at frets 7 to 10 once in each style, on all five of the chord’s own notes, and home at the end', () => {
    for (const [chord, ids] of Object.entries(PLACE)) {
        assert.deepStrictEqual(PENT.filter(l => l.scale === chord + ' major pentatonic').map(l => l.id), ids);
        assert.deepStrictEqual(ids.map(id => named(id).style), ['single-string', 'scruggs', 'melodic'], chord);
        for (const id of ids) {
            const l = named(id), ns = T.read(l).notes, last = ns[ns.length - 1];
            assert.deepStrictEqual([...new Set(l.chords)], [chord], id);
            // check() keeps other notes out of a lick. This is the other half: all five are in it, and none is let in by name.
            assert.deepStrictEqual(asc([...new Set(ns.map(pcOf))]), five(chord, MAJOR5), id);
            assert.strictEqual(l.outside, undefined, id);
            assert.ok(ns.every(n => !n.f || (n.f >= 7 && n.f <= 10)), id + ' leaves frets 7 to 10');
            assert.strictEqual(pcOf(last), pc(chord), id + ' does not come home');
            assert.ok(last.len >= 4, id + ' does not rest on its last note');
        }
    }
    // C's tab stands over D's, one style at a time, in a section of their own that the buttons at the top open.
    assert.deepStrictEqual([...section('place').matchAll(/data-lick="([^"]+)"/g)].map(m => m[1]), ['pent-c-box', 'pent-d-box', 'pent-c-roll', 'pent-d-roll', 'pent-c-mel', 'pent-d-mel']);
    assert.ok(PENT_HTML.includes('<a class="btn" href="#place">Frets 7 to 10</a>'));
    assert.ok(section('boxes').includes('C\'s and D\'s have <a href="#place">a section of their own</a>.'));
    // The list says how much is tabbed now.
    assert.ok(unsure('pentatonics').includes("Above the bottom of the neck, only single-string style is tabbed in every one of G's boxes. Scruggs style has one roll over G, around the D shape, and melodic style has one climb. The boxes around the F shape and the barre are not tabbed in those two styles. Over C and D, only the box at frets 7 to 10 is tabbed, once in each style."));
});

test('pentatonics: C’s box and D’s are two of G’s boxes moved, and each is G’s box at the same frets with one note changed', () => {
    const moved = (id, up) => T.read(named(id)).notes.map(n => [n.t, n.len, n.by, n.s, n.f + up].join(' '));
    assert.ok(named('pent-c-box') && named('pent-d-box'));
    assert.deepStrictEqual(moved('pent-c-box', 0), moved('pent-box-2', 5));
    assert.deepStrictEqual(moved('pent-d-box', 0), moved('pent-box-0', 7));
    assert.ok(named('pent-c-box').use.startsWith('The box at frets 2 to 5 moved up five frets, note for note. Against G’s box at these same frets, both Bs have gone up a fret to C, on the 4th string and on the 1st. '));
    assert.ok(named('pent-d-box').use.startsWith('The first box, frets 0 to 3, moved up seven frets, note for note. Against G’s box at these same frets, G has gone down a fret to F♯, the 2nd string at fret 7. '));
    const spots = chord => inBox(five(chord, MAJOR5), 7, 10), is = (spot, note) => T.pitch(Number(spot[0]), Number(spot.slice(2))) % 12 === pc(note);
    const swap = (note, by) => spots('G').map(w => (is(w, note) ? w[0] + ' ' + (Number(w.slice(2)) + by) : w));
    assert.deepStrictEqual(spots('G').filter(w => is(w, 'B')), ['4 9', '1 9']);
    assert.deepStrictEqual(spots('G').filter(w => is(w, 'G')), ['2 8']);
    assert.deepStrictEqual(spots('C'), swap('B', 1));
    assert.deepStrictEqual(spots('D'), swap('G', -1));
});

test('pentatonics: the table of three chords at frets 7 to 10 has shapes the page already names, and they spell G, C and D', () => {
    assert.ok(section('place').includes('<table class="facts" id="place-table">'));
    const read = cell => { const m = /^(D shape|F shape|barre), <b class="mark">([\d ]+)<\/b>$/.exec(cell); return m && [m[1], m[2].split(' ').map(Number)]; };
    const known = Object.fromEntries(rows('box-table').map(r => read(r[1])).filter(Boolean)), table = rows('place-table');
    assert.deepStrictEqual(table.map(r => [r[0], read(r[1])[0], r[2]]), [['G', 'D shape', 'the same'], ['C', 'F shape', 'both Bs go up a fret, to C'], ['D', 'barre', 'the G goes down a fret, to F♯']]);
    for (const [chord, cell] of table) {
        const [shape, frets] = read(cell);
        assert.ok(frets.every(f => f >= 7 && f <= 10), chord + ' leaves frets 7 to 10');
        // Written 4th string to 1st: the chord's three notes and no other.
        assert.deepStrictEqual(asc([...new Set(frets.map((f, i) => T.pitch(4 - i, f) % 12))]), asc([0, 4, 7].map(s => (pc(chord) + s) % 12)), chord);
        // The same shape as in the table of boxes, slid along the neck.
        assert.strictEqual(new Set(frets.map((f, i) => f - known[shape][i])).size, 1, chord + ' is not the ' + shape);
    }
});

test('pentatonics: in the rolls over G, C and D the index stays across fret 7 and each other finger keeps to one string', () => {
    const rolls = ['pent-high-roll', 'pent-c-roll', 'pent-d-roll'], start = id => picks(id).slice(0, 3).map(n => n.s + ' ' + n.f);
    assert.ok(rolls.every(named));
    // Each opens on its chord, across the 3rd, 2nd and 1st strings.
    assert.deepStrictEqual(rolls.map(start), [['3 7', '2 8', '1 9'], ['3 9', '2 8', '1 10'], ['3 7', '2 7', '1 7']]);
    // Above fret 7: the middle finger has the 2nd string, the ring finger the 3rd and the little finger the 1st, each at its own frets.
    const above = { 2: [8], 3: [9], 1: [9, 10] };
    for (const id of rolls) for (const n of T.read(named(id)).notes) assert.ok(!n.f || n.f === 7 || (above[n.s] || []).includes(n.f), id + ' frets string ' + n.s + ' at ' + n.f);
    assert.ok(section('place').includes('In the three rolls the index lies flat across fret 7 and stays there, and each other finger keeps to one string: the middle finger to the 2nd, the ring finger to the 3rd and the little finger to the 1st. Play them one after the other: G, C, D and back to G.'));
    // The first measure is one pattern three times. The open 5th string is G, one of C's five and not one of D's, so over D the open 4th stands in for it.
    const hand = id => firstMeasure(id).map(n => [n.by, n.s, n.len].join(' '));
    assert.deepStrictEqual(hand('pent-c-roll'), hand('pent-high-roll'));
    assert.deepStrictEqual(hand('pent-d-roll'), hand('pent-high-roll').map(h => h.replace('t 5', 't 4')));
    assert.deepStrictEqual(['C', 'D'].map(c => five(c, MAJOR5).includes(T.OPEN[5] % 12)), [true, false]);
    assert.strictEqual(T.OPEN[4] % 12, pc('D'));
    assert.ok(named('pent-c-roll').use.startsWith('From the roll over G, two fingers move and the chord is C: the ring finger goes down on E, the 3rd string at fret 9, and the little finger goes up to C, the 1st string at fret 10. The first measure is picked as it was over G. Lift the little finger for A and the ring finger for D. '));
    assert.ok(named('pent-d-roll').use.startsWith('Lift every finger but the index, and the chord is D: fret 7 on the top three strings. The little finger adds B, the 1st string at fret 9, and the ring finger adds E, the 3rd string at fret 9. The open 5th string is G, which D’s five leave out, so the thumb picks the open 4th string, D, in its place.'));
});

test('pentatonics: the melodic lines over C and D start at home, and their words give a finger to every note they fret', () => {
    const fretted = id => [...new Set(picks(id).filter(n => n.f).map(n => n.s + ' ' + n.f))].sort(), open = id => [...new Set(picks(id).filter(n => !n.f).map(n => n.s))].sort();
    for (const chord of ['C', 'D']) {
        const id = PLACE[chord][2];
        assert.ok(named(id), id);
        assert.strictEqual(pcOf(picks(id)[0]), pc(chord), id + ' does not start at home');
    }
    assert.deepStrictEqual([fretted('pent-c-mel'), open('pent-c-mel')], [['1 10', '2 10', '3 9', '4 10'], [1, 5]]);
    assert.ok(named('pent-c-mel').use.endsWith(' The open 1st string gives D and the open 5th string gives G. The index takes E, the 3rd string at fret 9. The other three notes are at fret 10, a finger to each: the middle finger on the 4th string, the ring finger on the 2nd and the little finger on the 1st.'));
    assert.deepStrictEqual([fretted('pent-d-mel'), open('pent-d-mel')], [['1 7', '2 7', '3 9', '4 7'], [1, 2]]);
    assert.ok(named('pent-d-mel').use.endsWith(' The open 1st string gives D and the open 2nd string gives B. The ring finger takes E, the 3rd string at fret 9. The index takes every note at fret 7, laid flat across the top two strings for F♯ and A.'));
    // Over G the melodic tabs stay on the melodic page's places. These two do not, and the list says so.
    const place = n => n.s + ' ' + n.f, method = new Set(['mel-scale-g', 'mel-above'].flatMap(id => picks(id).map(place)));
    const over = PENT.filter(l => l.style === 'melodic').map(l => [l.id, picks(l.id).every(n => method.has(place(n)))]);
    assert.deepStrictEqual(over, [['pent-open-mel', true], ['pent-mel-climb', true], ['pent-c-mel', false], ['pent-d-mel', false], ['pent-fill-g-fall', true]]);
    assert.ok(unsure('pentatonics').includes("The three melodic tabs over G keep the fingering of the scale on the melodic page, which is the method's. [7] The two over C and D use other places, worked out from the tuning. The longest run any tab here shares with the method's melodic tabs, as read by eye from its pages, is three notes."));
});

test('breaks: the words on minor keys say it depends on the tune, and the table under them has four tunes set up in four ways', () => {
    const minor = /<section class="card" id="minor"[\s\S]*?<\/section>/.exec(BRK_HTML)[0], tunes = table('minor-tunes', minor);
    assert.match(minor, /with chords that are mostly minor\. \[11\] There is no one way to set up for a minor key on the banjo: it depends on the tune\. Here is how one course sets up four\. \[4\]<\/p>/);
    assert.deepStrictEqual([tunes.length, new Set(tunes.map(r => r[2])).size], [4, 4]);
});

test('pentatonics: the words on minor keys send the reader to the two of their songs that the page on building a break has', () => {
    assert.ok(PENT_HTML.includes('“Little Sadie,” “Wayfaring Stranger” and “Jerusalem Ridge” are three. [4] How one course plays the last two, and in which key, is on <a href="../breaks/#minor">the page on building a break</a>. One tuning'));
    // That section's table has the last two, each with a key and how the course plays it. It does not have the first.
    const tunes = table('minor-tunes', /<section class="card" id="minor"[\s\S]*?<\/section>/.exec(BRK_HTML)[0]);
    assert.deepStrictEqual(['“Little Sadie”', '“Wayfaring Stranger”', '“Jerusalem Ridge”'].map(name => tunes.filter(r => r[0] === name && r[1] && r[2]).length), [0, 1, 1]);
    assert.doesNotMatch(PENT_HTML, /not written yet/);
});

test('pentatonics: where the page and its licks say a note sits, and which note they say falls on which count, is what the tab plays', () => saysWhatIsPlayed('pentatonics', PENT, 39, 2));

// ---- The page on building a break -------------------------------------------------

const BRK = PAGES.breaks, BRK_HTML = file('breaks/index.html');
// The four songs were written there first, so their tabs have the same start to their ids.
const SNG = PAGES.songs, SNG_HTML = file('songs/index.html');
// The tune as the page's source gives it [1]: a transcription of the 1884 print, in D. Nothing here is from memory or from a recording.
const PRINT = `dB|AFDF AFDF|A2d2d2cB|AFDF AFDF|G2E2E2FG|AFDF AFDF|
A2d2d2fg|afdf gece|d2D2D2||
ag|fdfg a2gf|ecef g2ag|fdfg a2 gf|edcB A2ag|fdfg a2gf|ecef g2fg|
afdf gece|d2D2D2||`;
/** The print's two parts, each laid out as the page's records are: two pickup notes at the end of a first measure, then eight measures. Moved from D down to G. */
function printed() {
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SHARP = 'FC';   // the key of D
    const midi = c => 60 + STEP[c.toUpperCase()] + (SHARP.includes(c.toUpperCase()) ? 1 : 0) + (c === c.toLowerCase() ? 12 : 0);
    const bars = PRINT.replace(/\s+/g, '').split(/\|+/).filter(Boolean).map(bar => {
        let at = 0;
        return [...bar.matchAll(/([A-Ga-g])(\d?)/g)].map(([, c, n]) => { const x = { at, len: Number(n || 1), midi: midi(c) - 7 }; at += x.len; return x; });
    });
    assert.deepStrictEqual(bars.map(b => b.reduce((sum, n) => sum + n.len, 0)), [2, 8, 8, 8, 8, 8, 8, 8, 6, 2, 8, 8, 8, 8, 8, 8, 8, 6], 'the print was not read whole');
    // An eighth note of the print is one count of the tab.
    const part = from => bars.slice(from, from + 9).flatMap((bar, m) => bar.map(n => ({ t: m * T.MEASURE + 2 * (m ? n.at : 6 + n.at), len: 2 * n.len, midi: n.midi })));
    return [part(0), part(9)];
}
const sounded = id => T.read(named(id)).notes.map(n => ({ t: n.t, len: n.len, midi: T.pitch(n.s, n.f) }));
/** The notes that start on a beat, each held for the whole beat. */
const beats = notes => notes.filter(n => n.t % 4 === 0).map(n => ({ t: n.t, len: 4, midi: n.midi }));
const inside = (notes, from, to) => notes.filter(n => n.t >= from * T.MEASURE && n.t < (to + 1) * T.MEASURE);
/** One measure of a lick, as its tab writes it. */
const measure = (id, m) => named(id).tab.split(' | ')[m];
/** A page's list of sources, and one entry of the songs page's by its number. */
const sourcesOf = html => /id="sources"[\s\S]*?<ol class="plain prose">([\s\S]*?)<\/ol>/.exec(html)[1].match(/<li>[\s\S]*?<\/li>/g), source = n => sourcesOf(SNG_HTML)[n - 1];
const table = (id, html) => [...new RegExp('<table class="facts" id="' + id + '">[\\s\\S]*?</table>').exec(html || SNG_HTML)[0].matchAll(/<tr>(<td>[\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => c[1]));

test('breaks: the melodic and single-string versions are the 1884 print note for note, moved from D to G', () => {
    const [first, second] = printed();
    assert.deepStrictEqual([first.length, second.length], [52, 55]);
    assert.deepStrictEqual(sounded('brk-a-melodic'), first);
    assert.deepStrictEqual(sounded('brk-a-single'), first);
    for (const id of ['brk-b-melodic', 'brk-b-single']) assert.deepStrictEqual(sounded(id), second, id);
});

test('breaks: the bare versions hold the print’s note on each beat for the whole beat, and the rolled version keeps every one as the same note name', () => {
    const [first, second] = printed(), rolled = sounded('brk-a-scruggs');
    assert.deepStrictEqual(sounded('brk-a-bare'), beats(first));
    assert.deepStrictEqual(sounded('brk-b-bare'), beats(second));
    for (const b of beats(first)) assert.ok(rolled.some(n => n.t === b.t && n.midi % 12 === b.midi % 12), 'brk-a-scruggs has no ' + T.NAMES[b.midi % 12] + ' on the beat at ' + b.t);
    // "Measure 1 is the tune note for note."
    assert.deepStrictEqual(inside(rolled, 1, 1), inside(first, 1, 1));
    // "Measure 7 stays at the nut, an octave under the tune."
    assert.ok(T.read(named('brk-a-scruggs')).notes.filter(n => Math.floor(n.t / T.MEASURE) === 7).every(n => n.f <= 4));
    for (const b of inside(beats(first), 7, 7)) assert.ok(rolled.some(n => n.t === b.t && n.midi === b.midi - 12), 'measure 7 at ' + b.t);
});

/** Notes straight after each other at one fret on neighbouring strings, which one finger has to fret. The 5th string is the thumb's. */
const atOneFret = notes => notes.flatMap((n, i) => { const was = notes[i - 1]; return was && n.f && was.f === n.f && Math.max(n.s, was.s) < 5 && Math.abs(n.s - was.s) === 1 ? [[was, n].map(x => noteName(x) + ' ' + place(x)).join(', ')] : []; });

test('breaks: up the neck the single-string tune has the fingers its two texts give, and none of them has to jump to another fret', () => {
    const FINGER = { 7: 'index', 8: 'index', 9: 'middle', 10: 'ring', 12: 'little' }, high = (id, ms) => ms.map(m => T.read(named(id)).notes.filter(n => measureOf(n) === m && n.f >= 7));
    assert.match(named('brk-a-single').use, /Measures 6 and 7 climb the 1st string to fret 12\. Up there the index has fret 8, the middle finger 9, the ring finger 10 and the little finger 12, and then the index drops back to 7\.$/);
    assert.match(named('brk-b-single').use, / most of it on the 1st string\. In measures 1, 3, 5 and 7 the index has fret 8, the middle finger 9, the ring finger 10 and the little finger 12, and the index drops back for fret 7\. Measure 4 comes down /);
    const runs = [high('brk-a-single', [6, 7]).flat(), ...high('brk-b-single', [1, 3, 5, 7])];
    assert.deepStrictEqual(runs.map(ns => [...new Set(ns.map(n => n.f))].sort((x, y) => x - y).join(' ')), ['7 8 9 10 12', '8 9 10 12', '8 9 10 12', '8 9 10 12', '7 8 9 10 12']);
    // One finger never goes straight from one fret to another. In measure 4 of the second part it would, from 7 to 8 and back, so the texts leave that one out.
    const jumps = ns => ns.filter((n, i) => i && n.f !== ns[i - 1].f && FINGER[n.f] === FINGER[ns[i - 1].f]).length;
    assert.deepStrictEqual([runs.map(jumps), jumps(high('brk-b-single', [4])[0])], [[0, 0, 0, 0, 0], 2]);
    // “And then the index drops back to 7”: no fret 8 comes after the first 7.
    for (const ns of [runs[0], runs[4]]) assert.ok(ns.slice(ns.findIndex(n => n.f === 7)).every(n => n.f === 7));
});

test('breaks: what the rolled version says of its slurs, and what each version says of where it sits, is what it plays', () => {
    const notes = T.read(named('brk-a-scruggs')).notes, last = m => notes.filter(n => Math.floor(n.t / T.MEASURE) === m).slice(-2).map(n => n.by + ' ' + T.NAMES[T.pitch(n.s, n.f) % 12]).join(', ');
    assert.match(named('brk-a-scruggs').use, /Measure 2 ends with a pull-off from F♯ to E, and measures 4 and 6 with a hammer-on from B to C\. Measure 5 slides up to B on the 3rd string\./);
    assert.strictEqual(last(2), 'm F♯, p E');
    for (const m of [4, 6]) assert.strictEqual(last(m), 'i B, h C', 'measure ' + m);
    assert.ok(notes.some(n => Math.floor(n.t / T.MEASURE) === 5 && n.by === 's' && n.s === 3 && T.pitch(n.s, n.f) % 12 === pc('B')));
    // "In measures 1, 3 and 5 the picking hand goes middle, index, thumb, index."
    for (const m of [1, 3, 5]) assert.strictEqual(picks('brk-a-scruggs').filter(n => Math.floor(n.t / T.MEASURE) === m).slice(0, 4).map(n => n.by).join(''), 'miti', 'measure ' + m);
    // The single-string versions: nothing open, frets 2 to 5 up to measure 5, and 7 to 12 in the second part until its last two notes.
    assert.ok(picks('brk-a-single').every(n => n.f > 0) && picks('brk-b-single').every(n => n.f > 0));
    assert.ok(picks('brk-a-single').filter(n => n.t < 6 * T.MEASURE).every(n => n.f >= 2 && n.f <= 5));
    assert.deepStrictEqual(picks('brk-a-single').filter(n => Math.floor(n.t / T.MEASURE) === 4).map(n => n.s), [3, 3, 3, 3, 3]);
    assert.ok(picks('brk-b-single').slice(0, -2).every(n => n.f >= 7 && n.f <= 12) && picks('brk-b-single').slice(-2).every(n => n.f < 7));
    // The melodic version keeps the melodic page's places up to measure 5.
    const places = new Set(['mel-scale-g', 'mel-below', 'mel-top-turn', 'mel-above'].flatMap(id => picks(id).map(n => n.s + '.' + n.f)));
    assert.ok(picks('brk-a-melodic').filter(n => n.t < 6 * T.MEASURE).every(n => places.has(n.s + '.' + n.f)));
    assert.ok(picks('brk-a-melodic').filter(n => n.t >= 6 * T.MEASURE).some(n => !places.has(n.s + '.' + n.f)), 'the melodic version never leaves the scale’s places, so its text is wrong');
});

test('breaks: the chords are one jam chart’s in the first part, and differ from it only where the page says', () => {
    // 1 1 1 5 / 1 1 1/5 1 and 1 4 1 5 / 1 4 1/5 1 [13], with G for 1.
    const chart = [['G', 'G', 'G', 'D', 'G', 'G', ['G', 'D'], 'G'], ['G', 'C', 'G', 'D', 'G', 'C', ['G', 'D'], 'G']];
    const plain = chords => JSON.parse(JSON.stringify(chords.slice(1)).replace(/D7/g, 'D'));
    assert.deepStrictEqual(plain(named('brk-a-bare').chords), chart[0]);
    assert.deepStrictEqual(plain(named('brk-b-bare').chords).map((c, i) => JSON.stringify(c) === JSON.stringify(chart[1][i]) ? 0 : i + 1).filter(Boolean), [2, 6]);
    assert.match(BRK_HTML, /his chart has C in measures 2 and 6, where this page has D7: the notes the print has in those two measures are A, F♯, B, C and D, and all but B are notes of D7\./);
    const [, second] = printed(), D7 = ['D', 'F♯', 'A', 'C'].map(pc), there = m => asc([...new Set(inside(second, m, m).map(n => n.midi % 12))]);
    assert.deepStrictEqual(asc([...new Set(there(2).concat(there(6)))]), asc(['A', 'F♯', 'B', 'C', 'D'].map(pc)));
    for (const m of [2, 6]) assert.deepStrictEqual(there(m).filter(p => !D7.includes(p)), [pc('B')], 'measure ' + m);
    // Every version of a part names the same chords.
    for (const id of ['brk-a-scruggs', 'brk-a-melodic', 'brk-a-single']) assert.deepStrictEqual(named(id).chords, named('brk-a-bare').chords, id);
    for (const id of ['brk-b-scruggs', 'brk-b-melodic', 'brk-b-single']) assert.deepStrictEqual(named(id).chords, named('brk-b-bare').chords, id);
});

test('breaks: the break made of licks is nine measures lifted whole from the Scruggs page, each over the chord it was written for', () => {
    const from = [['kick-pickup', 0], ['kick-pickup', 1], ['to-c-walk', 0], ['to-c-walk', 1], ['fill-g-slides', 0], ['d-to-g-leading', 0], ['d-to-g-leading', 1], ['tag-stock', 0], ['tag-stock', 1]];
    assert.deepStrictEqual(named('brk-licks').tab.split(' | '), from.map(([id, m]) => measure(id, m)));
    assert.deepStrictEqual(named('brk-licks').chords, from.map(([id, m]) => named(id).chords[m]));
    // "A kickoff to start, a fill where the chord stays on G, a lick that leads to C, one that leads from D back to G, and a tag to finish."
    assert.deepStrictEqual([...new Set(from.map(([id]) => named(id).job))].sort(), ['d-to-g', 'fill', 'kickoff', 'tag', 'to-c']);
    assert.ok(from.every(([id]) => PAGES.scruggs.includes(named(id))));
});

test('scruggs: the stock G lick has its seventh note on the 5th string in all five tabs that hold it, and the lick roll says where the two differ', () => {
    const lick = named('fill-g-stock').tab, hand = id => picks(id).map(n => n.by + n.s);
    // Kyle plays the 5th string on count 4. The lick roll is the method's own pattern, which has the 4th string there.
    assert.deepStrictEqual([hand('fill-g-stock')[6], hand('roll-lick')[6]], ['t5', 't4']);
    // “The right hand under the stock G fill-in lick further down, but for the seventh note: that lick has it on the 5th string.”
    const rest = id => hand(id).filter((_, i) => i !== 6);
    assert.deepStrictEqual(rest('fill-g-stock'), rest('roll-lick'));
    assert.match(named('roll-lick').use, /^The right hand under the stock G fill-in lick further down, but for the seventh note: that lick has it on the 5th string\. /);
    // “The long last note is filled with the stock G lick”; the tag, and the double tag, start with it; and the break made of licks has it before its last measure.
    assert.deepStrictEqual([['phrase-dressed', 3], ['tag-stock', 0], ['ending-double-tag', 0], ['brk-licks', 7]].map(([id, m]) => measure(id, m)), [lick, lick, lick, lick]);
    // What is left to ask on the three he has played with the old note.
    for (const [id, where] of [['fill-g-stock', ''], ['tag-stock', ' of the first measure'], ['ending-double-tag', ' of the first measure']]) {
        assert.strictEqual(named(id).ask, 'The seventh note' + where + ' has moved from the 4th string to the 5th. Play it again as it stands.', id);
    }
});

test('breaks: the break in three styles is built from the versions above it, changes style where it says, and is the print wherever it says it is', () => {
    const whole = named('brk-whole'), bars = whole.tab.split(' | ');
    assert.deepStrictEqual(bars, [...[0, 1, 2, 3, 4].map(m => measure('brk-a-scruggs', m)), ...[5, 6, 7].map(m => measure('brk-a-melodic', m)), bars[8],
        ...[1, 2, 3, 4].map(m => measure('brk-b-single', m)), measure('roll-forward', 0), measure('brk-a-scruggs', 4), measure('brk-a-scruggs', 7), measure('brk-a-scruggs', 8)]);
    assert.deepStrictEqual(whole.style, [...Array(5).fill('scruggs'), ...Array(3).fill('melodic'), ...Array(5).fill('single-string'), ...Array(4).fill('scruggs')]);
    assert.deepStrictEqual(T.styles(whole), ['scruggs', 'melodic', 'single-string', 'scruggs']);
    assert.deepStrictEqual(whole.chords, named('brk-a-bare').chords.concat(named('brk-b-bare').chords.slice(1)));
    // The second part's pickup shares measure 8 with the first part's last three notes.
    const [first, second] = printed(), tune = first.concat(second.map(n => ({ t: n.t + 8 * T.MEASURE, len: n.len, midi: n.midi }))), got = sounded('brk-whole');
    // Measures 5 to 12, the new measure 8 among them, are the print note for note.
    assert.deepStrictEqual(inside(got, 5, 12), inside(tune, 5, 12));
    const names = (notes, m) => inside(beats(notes), m, m).map(n => n.t + ' ' + T.NAMES[n.midi % 12]);
    const kept = m => names(tune, m).every(b => inside(got, m, m).some(n => n.t + ' ' + T.NAMES[n.midi % 12] === b));
    // The rolled measures keep the print's note name on every beat, all but the two the page owns up to.
    assert.match(BRK_HTML, /Measures 13 and 14 are not the tune\./);
    assert.deepStrictEqual([0, 1, 2, 3, 4, 13, 14, 15, 16].filter(m => !kept(m)), [13, 14]);
});

test('breaks: each join is two measures of the break in the styles it has there, and ends and begins as its text says', () => {
    const whole = named('brk-whole'), bars = whole.tab.split(' | '), joins = [['brk-join-1', 4], ['brk-join-2', 7], ['brk-join-3', 12]];
    // Every change of style in the break has its join, and nothing else is called one.
    assert.deepStrictEqual(whole.style.map((s, m) => (m && s !== whole.style[m - 1] ? m - 1 : -1)).filter(m => m >= 0), joins.map(j => j[1]));
    for (const [id, m] of joins) {
        const l = named(id);
        assert.strictEqual(l.tab, bars[m] + ' | ' + bars[m + 1], id);
        assert.deepStrictEqual(l.style, [whole.style[m], whole.style[m + 1]], id);
        assert.deepStrictEqual(l.chords, [whole.chords[m], whole.chords[m + 1]], id);
        assert.ok(l.use.startsWith('Measures ' + m + ' and ' + (m + 1)), id + ' names other measures');
    }
    // The last note picked before the barline and the first after it: finger, string and fret.
    const edge = id => [picks(id).filter(n => n.t < T.MEASURE).pop(), picks(id).find(n => n.t >= T.MEASURE)].map(n => n.by + n.s + '.' + n.f).join(' ');
    assert.strictEqual(edge('brk-join-1'), 'i2.0 m1.0');
    assert.match(named('brk-join-1').use, /The roll ends with the index on the open 2nd string and a hammer-on to C\. The melodic line starts with the middle on the open 1st string\./);
    const hammer = T.read(named('brk-join-1')).notes.filter(n => n.t < T.MEASURE).pop();
    assert.ok(hammer.by === 'h' && T.pitch(hammer.s, hammer.f) % 12 === pc('C'));
    assert.strictEqual(edge('brk-join-2'), 'i2.10 t2.8');
    assert.match(named('brk-join-2').use, /ends with the index on the 2nd string at fret 10\. The single-string line starts with the thumb on the 2nd string at fret 8, the same string straight away/);
    assert.strictEqual(edge('brk-join-3'), 'i1.10 t3.0');
    assert.match(named('brk-join-3').use, /ends with the index on the 1st string at fret 10\. The roll starts with the thumb on the open 3rd string, and its eight open notes/);
    assert.deepStrictEqual(picks('brk-join-3').filter(n => n.t >= T.MEASURE).map(n => n.f), Array(8).fill(0));
});

// The second part, rolled, up the neck where the bare version is.
const JOY = 'brk-b-scruggs', joyBars = () => named(JOY).tab.split(' | '), SECOND_HTML = () => /<section class="card" id="second"[\s\S]*?<\/section>/.exec(BRK_HTML)[0].replace(/&nbsp;/g, ' ');

test('breaks: the rolled second part has every note of the bare version on its beat at its own pitch, and forty-five of the tune’s fifty-five notes', () => {
    const l = named(JOY), all = T.read(l).notes, bare = T.read(named('brk-b-bare')).notes, [, second] = printed(), at = t => all.filter(n => n.t === t), own = SECOND_HTML();
    assert.deepStrictEqual([l.title, l.style, l.job, l.scale, l.chords, T.check(l)], ['Second part · rolled', 'scruggs', 'melody', 'G major', named('brk-b-single').chords, []]);
    assert.deepStrictEqual(bare.filter(b => !at(b.t).some(n => high(n) === high(b))).map(place), []);
    // “In measures 1, 2, 3, 5 and 6 the middle finger picks it on the 1st string”, where the bare version has it. Only four notes are in another place, in measures 4 and 7.
    assert.deepStrictEqual(bare.filter(b => !at(b.t).some(n => place(n) === place(b))).map(b => measureOf(b) + ': ' + place(b) + ', here ' + at(b.t).map(place)), ['4: 1.7, here 2.10', '4: 1.4, here 3.11', '4: 1.0, here 4.12', '7: 1.4, here 3.11']);
    for (const b of bare.filter(n => [1, 2, 3, 5, 6].includes(measureOf(n)))) assert.deepStrictEqual([b.s, at(b.t).map(written)], [1, ['m' + place(b)]], 'measure ' + measureOf(b));
    // The notes of the print that are not here, and what is in their place.
    const gone = second.filter(x => !at(x.t).some(n => high(n) === x.midi)).map(x => Math.floor(x.t / T.MEASURE) + ' count ' + (x.t % T.MEASURE / 4 + 1) + ' ' + T.NAMES[x.midi % 12] + ', here ' + at(x.t).map(n => called(n) + ' ' + place(n)));
    assert.deepStrictEqual(gone, ['1 count 2.5 C, here G 5.0', '2 count 2.5 B, here G 5.0', '3 count 2.5 C, here G 5.0', '3 count 4.5 B, here G 5.0', '4 count 1.5 G, here C 1.10', '4 count 2.5 E, here C 1.10', '4 count 4.5 C, here G 5.0',
        '5 count 2.5 C, here G 5.0', '6 count 2.5 B, here G 5.0', '6 count 4.5 C, here G 5.0']);
    assert.deepStrictEqual([second.length, second.length - gone.length, gone.filter(x => x.endsWith('G 5.0')).length], [55, 45, 8]);
    assert.ok(own.includes('<li><b>The tune:</b> of the 55 notes the print has in this part, 45 are here at their own count and pitch. Eight of the other ten give way to the open 5th string.</li>'));
    // “Measure 7 is the tune note for note, as the melodic version of the first part has it. The last measure is the rolled first part’s.”
    const [third, sixth, seventh, last] = [3, 6, 7, 8].map(m => joyBars()[m]);
    assert.deepStrictEqual([seventh, last], [measure('brk-a-melodic', 7), measure('brk-a-scruggs', 8)]);
    assert.deepStrictEqual(inside(sounded(JOY), 7, 7), inside(second, 7, 7));
    assert.ok(third !== joyBars()[1] && third.startsWith(joyBars()[1].slice(0, -5)) && sixth !== joyBars()[2]);
    assert.strictEqual(l.use, 'Every note of the bare version is still on its beat, at its own pitch. In measures 1, 2, 3, 5 and 6 the middle finger picks it on the 1st string, and the index and thumb fill in. Measure 4 is the D7 chord at frets 10 to 12. Measure 7 is the tune note for note, as the melodic version of the first part has it. The last measure is the rolled first part’s.');
    assert.strictEqual(l.from, named('brk-a-scruggs').from);
});

test('breaks: five measures of the rolled second part are the Scruggs page’s middle-leading roll, and its pull-offs step down into the next measure', () => {
    const all = T.read(named(JOY)).notes, hand = (id, m) => T.read(named(id)).notes.filter(n => measureOf(n) === m).map(n => n.by).join(''), own = SECOND_HTML(), FIVE = [1, 2, 3, 5, 6];
    const roll = title => { const l = PAGES.scruggs.find(x => x.job === 'roll' && x.title === title); return T.read(l).notes.map(n => n.by).join(''); }, lead = roll('Middle leading');
    // “In measures 1, 2 and 5 a pull-off takes the place of its last note and steps down into the next measure.” Measures 3 and 6 have all of the roll.
    assert.deepStrictEqual(FIVE.map(m => hand(JOY, m)), FIVE.map(m => (m === 3 || m === 6 ? lead : lead.slice(0, 7) + 'p')));
    const slurs = all.filter(n => !'tim'.includes(n.by)), steps = slurs.map(n => { const i = all.indexOf(n); return measureOf(n) + ' ' + all.slice(i - 1, i + 2).map(called).join(' ') + ' ' + all.slice(i - 1, i + 2).map(x => x.s).join(''); });
    assert.deepStrictEqual([slurs.map(n => n.by).join(''), steps], ['pppp', ['0 D C B 111', '1 C B A 111', '2 D C B 111', '5 C B A 111']]);
    assert.ok(own.includes('<li><b>The roll</b> there is the middle-leading one from <a href="../scruggs/#rolls">the Scruggs page</a>. In measures 1, 2 and 5 a pull-off takes the place of its last note and steps down into the next measure.</li>'));
    assert.ok(/<section class="card" id="rolls"[\s\S]*?<\/section>/.exec(file('scruggs/index.html'))[0].includes('data-lick="roll-middle-leading"'));
    assert.match(named('roll-middle-leading').use, /for a melody that stays on the 1st string\.$/);
    // “Build it in three passes”: the middle finger has the melody tab, the thumb the open 5th string, the index one note of the chord on the 2nd.
    const five = FIVE.flatMap(m => all.filter(n => measureOf(n) === m)), TONES = { G: ['G', 'B', 'D'], D7: ['D', 'F♯', 'A', 'C'] }, over = n => named(JOY).chords[measureOf(n)];
    assert.deepStrictEqual([[...new Set(five.filter(n => n.by === 't').map(place))], five.filter(n => n.by === 'm').every(n => n.t % 4 === 0 && n.s === 1)], [['5.0'], true]);
    const index = five.filter(n => n.by === 'i');
    assert.deepStrictEqual(FIVE.map(m => m + ' ' + index.filter(n => measureOf(n) === m).map(n => over(n) + ' ' + place(n)).join(', ')), ['1 G 2.8, G 2.8', '2 D7 2.7, D7 2.10', '3 G 2.8, G 2.8', '5 G 2.8, G 2.8', '6 D7 2.7, D7 2.7']);
    assert.ok(index.every(n => TONES[over(n)].includes(called(n))));
    assert.strictEqual(five.filter(n => n.by === 'p').length, 3);
    assert.ok(own.includes('<li><b>Build it in three passes.</b> Play the melody tab with the middle finger alone. Add the thumb on the open 5th string, then the index on the 2nd string: fret 8 over G, fret 7 or 10 over D7. That is measures 1, 2, 3, 5 and 6 but for three pull-offs, and it is a way into any tune that lies along the 1st string.</li>'));
    // Measure 7 is picked in the order of the rolled first part's measure 1, which is none of the eight.
    assert.strictEqual(hand(JOY, 7), hand('brk-a-scruggs', 1));
    assert.ok(PAGES.scruggs.filter(l => l.job === 'roll').length === 8 && !PAGES.scruggs.some(l => l.job === 'roll' && T.read(l).notes.map(n => n.by).join('') === hand(JOY, 7)));
    assert.ok(BRK_HTML.includes('In measures 1, 3 and 5 of the rolled first part and measure 7 of the rolled second the picking hand goes middle, index, thumb, index, which is not one of the eight rolls on the Scruggs page.</li>'));
});

test('breaks: the rolled second part has three places for the fretting hand, and it moves under the open 5th string but for one fret back into measures 2 and 6', () => {
    const all = T.read(named(JOY)).notes, own = SECOND_HTML(), REACH = { 7: 10, 8: 12, 10: 12 };
    // Where the page has the index: fret 8 for G, fret 7 for the D7 of measures 2 and 6, fret 10 for measures 4 and 7. After the open string in measure 2 the hand is back at 8 for the way up to D.
    const index = n => ({ 2: n.t % T.MEASURE < 6 ? 7 : 8, 4: 10, 6: 7, 7: 10 }[measureOf(n)] || 8), moves = [];
    let was = null;
    for (const n of all.filter(x => measureOf(x) < 8)) {
        if (!n.f) { assert.strictEqual(place(n), '5.0'); if (was) was.open = true; continue; }
        assert.ok(n.f >= index(n) && n.f <= REACH[index(n)], 'measure ' + measureOf(n) + ' ' + place(n));
        if (was && was.at !== index(n)) moves.push(measureOf(n) + ' count ' + (n.t % T.MEASURE / 4 + 1) + ': ' + was.at + ' to ' + index(n) + (was.open ? ' under the open 5th' : ''));
        was = { at: index(n), open: false };
    }
    assert.deepStrictEqual(moves, ['2 count 1: 8 to 7', '2 count 3: 7 to 8 under the open 5th', '4 count 1: 8 to 10 under the open 5th', '5 count 1: 10 to 8 under the open 5th', '6 count 1: 8 to 7', '7 count 1: 7 to 10 under the open 5th']);
    // The rest of the part is open strings.
    assert.ok(all.filter(n => measureOf(n) === 8).every(n => !n.f));
    assert.ok(own.includes('<li><b>The fretting hand</b> has the index at fret 8 for G, at fret 7 for the D7 of measures 2 and 6, and at fret 10 for measures 4 and 7. It moves while the open 5th string sounds, but for one fret back into measures 2 and 6.</li>'));
    // Measure 4: the F shape this page gives for G, seven frets up, with C on the 1st string where the index lies.
    const four = all.filter(n => measureOf(n) === 4 && n.f), shape = ['4.12', '3.11', '2.10', '1.12'];
    assert.match(named('brk-a-single').use, /the G chord in the F shape: 4th string fret 5, 3rd string fret 4, 2nd string fret 3, 1st string fret 5\./);
    assert.deepStrictEqual(shape, ['4.5', '3.4', '2.3', '1.5'].map(p => p[0] + '.' + (+p.slice(2) + 7)));
    assert.deepStrictEqual([sorted(new Set(four.map(place))), four.filter(n => n.t % 4 === 0).map(n => called(n) + ' ' + place(n))], [sorted(['1.10', ...shape]), ['A 2.10', 'F♯ 3.11', 'D 4.12', 'D 1.12']]);
    assert.deepStrictEqual([called({ s: 1, f: 10 }), named(JOY).chords[4]], ['C', 'D7']);
    assert.ok(own.includes('<li><b>Measure 4 is one chord shape,</b> D in the F shape: 4th string fret 12, 3rd string fret 11, 2nd string fret 10, 1st string fret 12. Lay the index across fret 10: with the little finger off, the 1st string is C, which makes the chord D7.</li>'));
    // What the tab asks: the reach over a note that is held, the two joins with nothing open, and the other place for the part.
    for (const m of [1, 3, 5]) assert.deepStrictEqual(all.filter(n => measureOf(n) === m && n.t % T.MEASURE >= 8).slice(0, 2).map(n => called(n) + ' ' + place(n)), ['D 1.12', 'G 2.8'], 'measure ' + m);
    assert.strictEqual(named(JOY).ask, 'Listen for whether the tune can still be heard. In measures 1, 3 and 5 check the reach from the 2nd string at fret 8 to D, the 1st string at fret 12. Into measures 2 and 6 the hand goes back one fret with no open string to cover it: check that the join is clean. Say whether you would rather have the whole part an octave lower, at the nut.');
});

test('breaks: the second part has its own section with all three versions, the rolled and the melodic parts make a whole break, and the page says why neither is in the break in three styles', () => {
    const own = SECOND_HTML(), whole = named('brk-whole'), bars = whole.tab.split(' | ');
    assert.match(BRK_HTML, /<a class="btn" href="#styles">Three ways<\/a>\s*<a class="btn" href="#second">Second part<\/a>\s*<a class="btn" href="#licks">/);
    assert.match(own, /<h2 id="second-title">The second part, three ways<\/h2>\s*<p class="small prose">The other eight measures, over the chords of <a href="#find">their melody tab<\/a>\. The tune lies an octave higher here, and all three versions go up there with it\.<\/p>\s*<div data-lick="brk-b-scruggs"><\/div>\s*<ul class="plain prose">/);
    assert.match(own, /<\/ul>\s*<div data-lick="brk-b-melodic"><\/div>\s*<ul class="plain prose">[\s\S]*<\/ul>\s*<div data-lick="brk-b-single"><\/div>\s*<\/section>$/);
    // The same order as the first part's section has.
    const order = html => [...html.matchAll(/data-lick="brk-[ab]-([^"]+)"/g)].map(m => m[1]), styles = /<section class="card" id="styles"[\s\S]*?<\/section>/.exec(BRK_HTML)[0];
    assert.deepStrictEqual([order(own), order(own)], [['scruggs', 'melodic', 'single'], order(styles)]);
    assert.ok(/<section class="card" id="find"[\s\S]*?<\/section>/.exec(BRK_HTML)[0].includes('data-lick="brk-b-bare"'));
    // “All four end on open strings and leave count 4 for the next pickup”: played on into each other, with the pickup in the beat the other leaves, any of the four follows any other.
    const four = ['brk-a-scruggs', 'brk-a-melodic', 'brk-b-scruggs', 'brk-b-melodic'].map(named);
    for (const l of four) assert.ok(T.read(l).rests.pop().t === 8 * T.MEASURE + 12 && T.read(l).notes.filter(n => measureOf(n) === 8).every(n => !n.f) && T.read(l).notes[0].t === 12, l.id);
    for (const x of four) for (const y of four) passes(Object.assign({}, x, { style: Array(9).fill(x.style).concat(Array(8).fill(y.style)), chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') }), x.id + ' into ' + y.id);
    assert.strictEqual(own.match(/A whole break/g).length, 1);
    assert.match(own, /<li><b>A whole break:<\/b> the rolled or the melodic first part, then the rolled or the melodic second, each played twice\. All four end on open strings and leave count 4 for the next pickup\.<\/li>\s*<\/ul>\s*<div data-lick="brk-b-single">/);
    // The break in three styles keeps its two stand-ins. Both of these versions have the tune there, and the rule for a join is what keeps them out.
    for (const id of ['brk-b-scruggs', 'brk-b-melodic']) {
        const style = whole.style.map((s, m) => (m === 13 || m === 14 ? named(id).style : s)), swap = Object.assign({}, whole, { style, tab: bars.slice(0, 13).concat(named(id).tab.split(' | ').slice(5, 7), bars.slice(15)).join(' | ') });
        assert.deepStrictEqual(T.check(swap), ['measure 14, count 1, string 1 fret 9: string 1 is picked twice in a row'], id);
    }
    assert.match(BRK_HTML, /<li>Measures 13 and 14 are not the tune\. They are a forward roll and the first part's D7 measure: the fallback from the section above, used inside a break\. The rolled and the melodic second part have the tune there, but each starts measure 5 on the 1st string, which the single-string line has just played, and the rule below is against that\.<\/li>\s*<li>The rule this page holds a join to is its own\./);
    assert.match(whole.use, /Measures 13 to 16 are rolled again: a forward roll and the first part’s D7 measure, which are not the tune, then the first part’s last two measures to close\.$/);
    // What is not confirmed, and no line left that says a version is missing.
    assert.ok(BRK_HTML.includes('<li>Measures 13 and 14 of the break in three styles are not the tune.</li>'));
    assert.ok(BRK_HTML.includes('<li>The rolled second part follows the tune up the neck. One source says players match rolls to the melody at the bottom of the neck, and up it lean more on licks that can be swapped for one another. [8]</li>'));
    assert.match(BRK_HTML, /Licks that can be swapped for one another are used much more in solos up the neck than at the bottom of it, where players match rolls and licks to the melody\. \[8\]/);
    assert.match(BRK_HTML, /<li>Six things here are this page's own, and no banjo source was read for any of them: keeping the note on each beat as the way to strip a tune down, building a roll in three passes on a tune along the 1st string, the one place for the hand from F♯ to the high D in melodic style, changing style only at a barline, the rule for the note that arrives at a join, and the practice routine\.<\/li>/);
    assert.doesNotMatch(BRK_HTML + BRK.map(l => l.use + l.from + l.ask).join(' '), /no (rolled|melodic) version|(rolled|melodic) version of the second part was|single-string style only|no melody was worked out|two ways/);
});

// The second part in melodic style: the print's notes, nearly all of them from one place for the hand.
const JOYM = 'brk-b-melodic';

test('breaks: the melodic second part has three measures to learn, and from count 4 of measure 6 it is the melodic first part', () => {
    const l = named(JOYM), all = T.read(l).notes, bars = l.tab.split(' | '), own = SECOND_HTML(), from = 6 * T.MEASURE + 12, of = m => all.filter(n => measureOf(n) === m);
    assert.deepStrictEqual([l.title, l.style, l.job, l.scale, T.check(l)], ['Second part · note for note', 'melodic', 'melody', 'G major', []]);
    // “Measures 3 and 5 are measure 1 again. Measure 6 is measure 2 with one note changed, B for D on count 4.”
    assert.deepStrictEqual([bars[3], bars[5]], [bars[1], bars[1]]);
    assert.strictEqual(of(6).length, of(2).length);
    assert.deepStrictEqual(of(6).flatMap((n, i) => (written(n) === written(of(2)[i]) ? [] : ['count ' + (n.t % T.MEASURE / 4 + 1) + ', ' + [of(2)[i], n].map(x => called(x) + ' ' + written(x)).join(' to ')])), ['count 4, D m1.12 to B i2.12']);
    // “From that B to the end it is the melodic first part again”, on the same strings under the same fingers, and not a note sooner.
    const first = T.read(named('brk-a-melodic')).notes, tail = ns => ns.filter(n => n.t >= from), before = ns => written(ns.filter(n => n.t < from).pop());
    assert.deepStrictEqual([tail(all), tail(all).length], [tail(first), 13]);
    assert.notStrictEqual(before(all), before(first));
    assert.ok(own.includes('<li><b>Three measures to learn:</b> 1, 2 and 4. Measures 3 and 5 are measure 1 again. Measure 6 is measure 2 with one note changed, B for D on count 4. From that B to the end it is the melodic first part again.</li>'));
    assert.strictEqual(l.use, 'Every note the print has, and nothing added. In measures 1, 2, 3, 5 and 6 the hand stays at frets 9 to 12, a finger to a fret: B is the 1st string at fret 9, A the 2nd string at fret 10, F♯ the 3rd string at fret 11 and D the 1st string at fret 12. The fretting thumb has C, the 5th string at fret 10. In measure 4 the hand goes back two frets, for F♯ and E, and comes up again. From count 4 of measure 6 to the end it is the melodic first part again.');
    assert.strictEqual(l.from, named('brk-a-melodic').from);
    // What it asks: two fingers taking turns, C under the fretting thumb, the scale's own places for F♯ and E, and a version on a record.
    assert.strictEqual(l.ask, 'In measures 1, 3 and 5 only the middle finger and the thumb pick: check that they come out even. The fretting thumb takes C on the 5th string twelve times: check that it reaches, or say which finger you would use. In measure 4, F♯ could also be the 1st string at fret 4 and E the 2nd string at fret 5, where the melodic page has them. That is a longer move: say which you would rather have. If you know a melodic version of the tune from a record, say whether either part is too close to it to publish.');
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].filter(m => sorted(new Set(of(m).map(n => n.by))).join('') === 'mt'), [1, 3, 5]);
    assert.deepStrictEqual([all.filter(n => place(n) === '5.10').length, all.filter(n => called(n) === 'C' && place(n) !== '5.10').map(n => measureOf(n) + ' ' + place(n))], [12, ['7 1.10']]);
    const scale = Object.assign({}, l, { tab: bars.map((b, m) => (m === 4 ? b.replace('i2.7 t3.9', 'm1.4 i2.5') : b)).join(' | ') });
    assert.ok(scale.tab !== l.tab && !T.check(scale).length);
});

test('breaks: the melodic second part is under one place for the hand but for measure 4, with A, B, C and D where the melodic page has them, and there it goes back two frets and not five', () => {
    const all = T.read(named(JOYM)).notes, own = SECOND_HTML(), home = scalePlaces(), says = n => called(n) + ' ' + place(n), of = m => all.filter(n => measureOf(n) === m), FIVE = [1, 2, 3, 5, 6];
    // A finger to a fret: in each of the five measures every fret from 9 to 12 has one place. The only other one is the thumb's, on the 5th string.
    for (const m of FIVE) {
        const long = [...new Set(of(m).filter(n => n.f && n.s < 5).map(place))], frets = long.map(p => +p.slice(2));
        assert.ok(frets.every(f => f >= 9 && f <= 12) && new Set(frets).size === frets.length, 'measure ' + m + ': ' + long);
        assert.ok(of(m).every(n => n.s < 5 || ['5.0', '5.10'].includes(place(n))), 'measure ' + m);
    }
    // “Six notes of the scale in a row, and no two neighbours share a string.” B has its other place once, on count 4 of measure 6.
    const row = [...new Map(FIVE.flatMap(of).filter(n => place(n) !== '2.12').map(n => [high(n), n])).entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]), run = [];
    for (let p = T.pitch(3, 11); p <= T.pitch(1, 12); p++) if (T.SCALES['G major'].includes(p % 12)) run.push(p);
    assert.deepStrictEqual(row.map(says), ['F♯ 3.11', 'G 5.0', 'A 2.10', 'B 1.9', 'C 5.10', 'D 1.12']);
    assert.deepStrictEqual([row.map(high), new Set(FIVE.flatMap(of).map(place)).size], [run, 7]);
    assert.ok(row.every((n, i) => !i || n.s !== row[i - 1].s));
    // “A, B, C and D are where the melodic page has the four notes above the top G.”
    assert.strictEqual(named('mel-above').title, 'The four notes above the top G');
    const above = new Map(T.read(named('mel-above')).notes.filter(n => high(n) > T.pitch(5, 0)).map(n => [high(n), says(n)]));
    assert.deepStrictEqual([...above].sort((a, b) => a[0] - b[0]).map(x => x[1]), row.slice(2).map(says));
    assert.ok(/<section class="card" id="scale"[\s\S]*?<\/section>/.exec(file('melodic/index.html'))[0].includes('data-lick="mel-above"'));
    // “Where B and D come one straight after the other, B goes to the 2nd string at fret 12, as in measure 7.”
    const pairs = all.slice(1).flatMap((n, i) => (n.t - all[i].t === 2 && sorted([all[i], n].map(called)).join('') === 'BD' ? [measureOf(n) + ' ' + [all[i], n].map(says).join(', ')] : []));
    assert.deepStrictEqual(pairs, ['7 D 1.12, B 2.12']);
    assert.ok(own.includes('<li><b>One place for the hand.</b> A, B, C and D are where <a href="../melodic/#scale">the melodic page</a> has the four notes above the top G. With F♯ on the 3rd string and the open 5th string for G, that is six notes of the scale in a row, and no two neighbours share a string. So a run between F♯ and the high D needs no move, in any tune in G. Where B and D come one straight after the other, B goes to the 2nd string at fret 12, as in measure 7.</li>'));
    // Measure 4: the index is at fret 9 for the B before it, and F♯ and E are the single-string version's. An open string covers the hand both ways.
    const four = of(4), single = T.read(named('brk-b-single')).notes.filter(n => measureOf(n) === 4), low = ns => Math.min(...ns.map(n => n.f));
    assert.deepStrictEqual(four.map(n => says(n) + (n.len > 2 ? ' held' : '')), ['A 2.10', 'G 5.0', 'F♯ 2.7', 'E 3.9', 'D 1.0 held', 'D 1.12', 'C 5.10']);
    assert.deepStrictEqual(four.slice(2, 4).map(says), single.slice(2, 4).map(says));
    const scale = four.slice(2, 4).map(n => home.get(high(n))), index = 9 - low(four.slice(2, 4)), further = 9 - Math.min(...scale.map(p => +p.slice(2)));
    assert.deepStrictEqual([scale, index, further], [['1.4', '2.5'], 2, 5]);
    assert.ok(own.includes('<li><b>Measure 4 comes down</b> to the open 1st string. F♯ and E are at frets 7 and 9, as in the single-string version. The melodic page has them at frets 4 and 5, which is five frets back from here and not two. The hand goes while the open 5th string sounds, and comes up again while the open 1st string holds D.</li>'));
});

test('breaks: the capo table is arithmetic, a fret of capo for a half step and the 5th string up by as many', () => {
    const rows = table('capo-table', BRK_HTML);
    assert.deepStrictEqual(rows.map(r => r[0]), ['A', 'B♭', 'B', 'C', 'D']);
    for (const [key, capo, fifth, sounds] of rows) {
        assert.strictEqual(T.NAMES[(pc('G') + Number(capo)) % 12], key, 'capo ' + capo);
        assert.strictEqual(Number(fifth), 5 + Number(capo), key);
        assert.strictEqual(T.pitch(5, Number(fifth)) % 12, pc(key), 'the 5th string at fret ' + fifth);
        assert.strictEqual(sounds, ['G', 'C', 'D'].map(c => T.NAMES[(pc(c) + Number(capo)) % 12]).join(' '), key);
    }
    // The tab the section opens with: the 5th string and the 1st string five frets up are one note.
    const check = picks('brk-capo-check');
    assert.deepStrictEqual(check.slice(0, 2).map(n => n.s + '.' + n.f), ['5.0', '1.5']);
    assert.strictEqual(T.pitch(5, 0), T.pitch(1, 5));
});

test('breaks: B♭ has a way to hold the 5th string where a banjo has no spike at fret 8: the spike at fret 7, then tuned up', () => {
    const own = /<section class="card" id="keys"[\s\S]*?<\/section>/.exec(BRK_HTML)[0], fret = Number(table('capo-table', BRK_HTML).find(r => r[0] === 'B♭')[2]);
    // Hooked at fret 7 the string is A, one fret short of where the table has it.
    assert.deepStrictEqual([T.NAMES[T.pitch(5, 7) % 12], fret - 7], ['A', 1]);
    assert.ok(own.includes("<li>Spikes are most often fitted at frets 7, 9 and 10 [10], so a banjo may have none at fret 8 for B♭. The spike at fret 7 will do: hook the string there, which makes it A, then tune it up to B♭. One clawhammer player's way into B♭ was the capo at fret 3 and the 5th string tuned up to match. [14]</li>"));
    // So the list no longer says that no way was found.
    assert.deepStrictEqual(unsure('breaks').filter(l => l.includes('B♭')), ['No chart was found that gives A, B♭ and B together.']);
});

test('breaks: C and D without a capo: the chord rolls are the Scruggs page’s roll on notes of each chord, with the 5th string where the page says', () => {
    const CHORD = { C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], D: ['D', 'F♯', 'A'], A: ['A', 'C♯', 'E'] };
    const hand = tab => tab.split(' ').map(x => x.slice(0, 2)).join(' ');
    for (const id of ['brk-c-chords', 'brk-d-chords']) named(id).tab.split(' | ').forEach((m, i) => {
        assert.strictEqual(hand(m), hand(measure('chords-one-roll', 0)), id + ' measure ' + (i + 1) + ' is another roll');
        for (const n of T.read(lick(m)).notes.filter(x => x.s !== 5)) assert.ok(CHORD[named(id).chords[i]].map(pc).includes(pcOf(n)), id + ' measure ' + (i + 1) + ': ' + T.NAMES[pcOf(n)] + ' is not in ' + named(id).chords[i]);
    });
    assert.deepStrictEqual(named('brk-c-chords').chords, ['C', 'F', 'G', 'C']);
    assert.deepStrictEqual(named('brk-d-chords').chords, ['D', 'G', 'A', 'D']);
    assert.strictEqual(measure('brk-c-chords', 0), measure('chords-one-roll', 1));
    assert.strictEqual(measure('brk-c-chords', 2), measure('chords-one-roll', 0));
    // In C the 5th string stays open. In D it is hooked at fret 7 and sounds A.
    assert.ok(picks('brk-c-chords').filter(n => n.s === 5).every(n => n.f === 0));
    assert.ok(picks('brk-d-chords').filter(n => n.s === 5).every(n => n.f === 7 && pcOf(n) === pc('A')));
    assert.deepStrictEqual([named('brk-c-chords').scale, named('brk-d-chords').scale], ['C major', 'D major']);
});

test('breaks: the first line in C and in D is the single-string version five and seven frets up, and in D it is back at the print’s pitch', () => {
    const src = T.read(named('brk-a-single')).notes.filter(n => n.t < 5 * T.MEASURE), [first] = printed();
    for (const [id, up, scale, chords] of [['brk-c-single', 5, 'C major', ['', 'C', 'C', 'C', 'G7']], ['brk-d-single', 7, 'D major', ['', 'D', 'D', 'D', 'A7']]]) {
        assert.deepStrictEqual(T.read(named(id)).notes.map(n => [n.t, n.len, n.by, n.s, n.f]), src.map(n => [n.t, n.len, n.by, n.s, n.f + up]), id);
        assert.strictEqual(named(id).scale, scale, id);
        assert.deepStrictEqual(named(id).chords, chords, id);
    }
    assert.deepStrictEqual(sounded('brk-d-single'), inside(first, 0, 4).map(n => ({ t: n.t, len: n.len, midi: n.midi + 7 })));
});

// The two scales of the chapter on melodic playing (source 19 on the breaks page, 10 on the songs page) that the scales here are set beside, read off its page images on 2026-12-27. Each note is
// its string and fret, the picking finger and the letter printed over it for the fretting hand. The D scale goes from the low D to the open 1st
// string, then on up to the 5th string, which the chapter has at A for D. The C scale has its low part last.
const EVANS_MELODIC = {
    D: '4.0 t -, 4.2 i i, 4.4 t r, 3.0 i -, 4.7 t r, 2.0 i -, 3.6 t m, 1.0 m -', aboveD: '3.9 t p, 2.7 i m, 1.5 m i, 5.0 t -',
    C: '3.5 t m, 1.0 m -, 2.5 t r, 1.3 m i, 5.0 t -, 2.10 i r, 1.9 m i, 5.10 t m, 2.0 i -, 4.7 t r'
};
/** One of those scales as a list of places, or what is given for one place of it: the picking finger, then the fretting one. */
const evans = (scale, at) => { const all = EVANS_MELODIC[scale].split(', ').map(x => x.split(' ')); return at ? all.find(x => x[0] === at).slice(1).join(' ') : all.map(x => x[0]); };

test('breaks: the C scale keeps the melodic page’s places for every note but the one that changes, and A minor is the C scale’s notes', () => {
    const places = new Set(['mel-scale-g', 'mel-below', 'mel-top-turn', 'mel-above'].flatMap(id => picks(id).map(n => n.s + '.' + n.f)));
    const off = id => [...new Set(picks(id).map(n => n.s + '.' + n.f))].filter(p => !places.has(p));
    // F♯ at the 1st string, fret 4, becomes F at fret 3.
    assert.deepStrictEqual(off('brk-c-scale'), ['1.3']);
    assert.ok(places.has('1.4'));
    for (const [id, home] of [['brk-c-scale', 'C'], ['brk-d-scale', 'D'], ['brk-am-scale', 'A']]) {
        const ns = picks(id);
        assert.deepStrictEqual([pcOf(ns[0]), pcOf(ns[ns.length - 1])], [pc(home), pc(home)], id + ' does not start and end on ' + home);
        assert.deepStrictEqual(asc([...new Set(ns.map(pcOf))]), asc(T.SCALES[named(id).scale]), id + ' leaves a note of its scale out');
    }
    // A minor: the C scale's own notes and places, and one more for the top A.
    assert.strictEqual(named('brk-am-scale').scale, 'C major');
    const c = new Set(picks('brk-c-scale').map(n => n.s + '.' + n.f));
    assert.deepStrictEqual([...new Set(picks('brk-am-scale').map(n => n.s + '.' + n.f))].filter(p => !c.has(p)), ['1.7']);
    // Beside the scales of the chapter on melodic playing [19]. In C every place is the same but the low G's, which the chapter has no note for.
    assert.match(named('brk-c-scale').from, / The C scale in Bill Evans’s book \[19\] has each of these notes in the same place, but for the low G, which it leaves out\.$/);
    assert.deepStrictEqual([...c].filter(p => !evans('C').includes(p)), ['3.0']);
    assert.strictEqual(T.NAMES[T.pitch(3, 0) % 12], 'G');
    assert.match(BRK_HTML, /<div data-lick="brk-c-scale"><\/div>\s*<div data-lick="brk-d-scale"><\/div>\s*<\/div>\s*<p class="small prose">[^<]* Bill Evans's book has both scales too\. \[19\] Its C scale has every note of the one here in the same place, but for the low G, which it leaves out\. Its D scale has the whole second measure in the same places, and the G and A of the first, with the 5th string at A there too\. Its E and F♯ above the open 1st string are in other places\.<\/p>/);
});

test('breaks: the D scale is played with the 5th string hooked at fret 7, as its section says for D, and no tab in D on any page has that string open', () => {
    const l = named('brk-d-scale'), all = T.read(l).notes, [up, down] = [0, 1].map(m => all.filter(n => measureOf(n) === m)), midi = ns => ns.map(high);
    // The open string is G. Hooked at fret 7 it is A, and every tab in D that plays it has it there. One tab frets it above the hook as well.
    const fifth = x => [...new Set(T.read(x).notes.filter(n => n.s === 5).map(place))], inD = LICKS.filter(x => String(x.scale).startsWith('D major') && fifth(x).length);
    assert.deepStrictEqual([called({ s: 5, f: 0 }), called({ s: 5, f: 7 })], ['G', 'A']);
    assert.deepStrictEqual(inD.map(x => [x.id, ...fifth(x)].join(' ')), ['brk-d-chords 5.7', 'brk-d-scale 5.7', 'brk-ringlets-a-break 5.7', 'brk-ringlets-b-break 5.7', 'brk-ringlets-b-single 5.7', 'brk-ringlets-a-melodic 5.7', 'brk-ringlets-b-melodic 5.7', 'brk-hornpipe-a-break 5.7', 'brk-hornpipe-b-break 5.7', 'brk-hornpipe-a-melodic 5.7 5.11', 'brk-hornpipe-b-melodic 5.7']);
    assert.match(BRK_HTML, /<li><b>D:<\/b> the chords are D, G and A, and the 5th string is raised to A, hooked at fret 7\./);
    assert.deepStrictEqual([l.title, named('brk-d-chords').title], ['The D scale · the 5th string at fret 7', 'The three chords of D · the 5th string at fret 7']);
    // “D up to A and back, then down to the low A and home to D.”
    assert.deepStrictEqual([up.map(called).join(' '), down.map(called).join(' ')], ['D E F♯ G A G F♯ E', 'D C♯ B A B C♯ D']);
    assert.deepStrictEqual([midi(up), midi(down)], [[62, 64, 66, 67, 69, 67, 66, 64], [62, 61, 59, 57, 59, 61, 62]]);
    // Beside the melodic page's places: C♯ is the one new note, and the hooked string moves the G and the A.
    const theirs = new Set(['mel-scale-g', 'mel-below', 'mel-top-turn', 'mel-above'].flatMap(id => picks(id).map(place)));
    assert.deepStrictEqual([[...new Set(all.map(place))].filter(x => !theirs.has(x)).map(x => called({ s: +x[0], f: +x[2] }) + ' ' + x), theirs.has('3.5')], [['G 1.5', 'A 5.7', 'C♯ 3.6'], true]);
    assert.match(BRK_HTML, /<p class="small prose">A single-string line with no open string moves whole: five frets up for C, seven for D\. A melodic scale changes one note for each key, and in D the hooked 5th string moves the G and the A as well\. One course compares /);
    // “It plays the top note. G goes to the 1st string at fret 5, hammered on from F♯ on the way up and pulled off to F♯ on the way down.”
    assert.deepStrictEqual([all.filter(n => n.s === 5).map(high), Math.max(...midi(all))], [[69], 69]);
    assert.deepStrictEqual([up.slice(2, 4), up.slice(5, 7)].map(two => two.map(n => n.by + place(n) + ' ' + called(n)).join(', ')), ['m1.4 F♯, h1.5 G', 'm1.5 G, p1.4 F♯']);
    assert.strictEqual(all.filter(n => !'tim'.includes(n.by)).length, 2);
    assert.match(l.use, /^D up to A and back, then down to the low A and home to D\. Again one note changes: C, the 3rd string at fret 5, becomes C♯ at fret 6\. Hook the 5th string at fret 7 first, as for the three chords above\. It sounds A there, so it plays the top note\. G goes to the 1st string at fret 5, hammered on from F♯ on the way up and pulled off to F♯ on the way down\. Give that G the ring finger: the E is at fret 5 too, on the 2nd string\.$/);
    // The hand stays at frets 4 to 7: the slant the third song's melodic break has, and the G beside it.
    assert.deepStrictEqual(sorted(new Set(all.filter(n => n.f && n.s !== 5).map(place))), ['1.4', '1.5', '2.5', '3.6', '4.7']);
    // “The melodic page’s “Up to A on the 1st string” has the notes of the first measure with the 5th string open, for the G, and the A on the 1st string at fret 7.”
    const turn = T.read(named('mel-top-turn')).notes.filter(n => measureOf(n) === 0);
    assert.deepStrictEqual([midi(turn), sorted(new Set(turn.filter(n => 'GA'.includes(called(n))).map(n => called(n) + ' ' + place(n)))), named('mel-top-turn').title], [midi(up), ['A 1.7', 'G 5.0'], 'Up to A on the 1st string']);
    // Beside the chapter's scale [19], which has its 5th string at A: the second measure's places are all there, and so are this G and A. Its E and F♯ are not these.
    const book = Object.fromEntries(evans('aboveD').map(p => p.split('.').map(Number)).map(([s, f]) => (s === 5 ? [69 + f, '5.' + (7 + f)] : [T.pitch(s, f), s + '.' + f])));
    assert.deepStrictEqual(down.map(place).filter(p => !evans('D').includes(p)), []);
    assert.deepStrictEqual([64, 66, 67, 69].map(m => [place(up.find(n => high(n) === m)), book[m]]), [['2.5', '3.9'], ['1.4', '2.7'], ['1.5', '1.5'], ['5.7', '5.7']]);
    assert.match(l.from, /^Written for this page\. The melodic page’s “Up to A on the 1st string” has the notes of the first measure with the 5th string open, for the G, and the A on the 1st string at fret 7\. The D scale in Bill Evans’s book \[19\] has the second measure’s places, and the first measure’s G and A, with the 5th string at A there too\. Its E and F♯ above the open 1st string are in other places\.$/);
    assert.deepStrictEqual(up.filter(n => n.f === 5).map(n => called(n) + ' ' + place(n)), ['E 2.5', 'G 1.5', 'G 1.5', 'E 2.5']);
    assert.match(l.ask, /^Check the hammer-on and the pull-off between frets 4 and 5, and which finger you give the G: the E is at fret 5 too, on the 2nd string\. Check the C♯ on the 3rd string at fret 6 against the D scale you know\.$/);
});

test('a tab longer than four measures names its measures, drawn and spoken, and does not count a pickup', () => {
    const five = lick(['r:12 t5.0 i2.0', ROLL, ROLL, ROLL, ROLL].join(' | '), { chords: ['', 'G', 'G', 'G', 'G'] }), plain = lick(Array(5).fill(ROLL).join(' | '));
    const top = text => text.split('\n\n').map(row => row.split('\n')[0]);
    assert.deepStrictEqual(top(T.draw(five, 4)), ['      pickup                   measure 1                measure 2                measure 3', '      measure 4']);
    // Half a measure to a row: the name is over the first half only.
    assert.deepStrictEqual(top(T.draw(five, 0.5)).slice(0, 4), ['      pickup', '      3  &  4  &', '      measure 1', '      3  &  4  &']);
    // With no pickup the count starts at the first measure.
    assert.strictEqual(top(T.draw(plain, 4))[0], '      measure 1                measure 2                measure 3                measure 4');
    assert.match(T.say(five), /^Pickup\. Count 1: rest for 6 counts\. Count 4: thumb on the 5th string, open\. Count and: index on the 2nd string, open\. Measure 1\. Count 1: thumb on the 3rd string, open\./);
    assert.ok(T.say(five).includes(' Measure 4. ') && !T.say(five).includes('Measure 5.'));
    assert.match(T.say(plain), /^Measure 1\. /);
    // Four measures or fewer are drawn and spoken as they always were, and that is every tab on the four pages written before this one.
    for (const l of LICKS.filter(x => T.read(x).measures <= 4)) assert.doesNotMatch(T.draw(l, 1) + T.say(l), /measure \d|pickup|Pickup/, l.id);
    assert.match(T.say(lick('r:8 r t4.0 h4.2 t4.4 | ' + ROLL, { chords: ['', 'G'] })), /^Measure 1\. Count 1: rest/);
    for (const [page, licks] of Object.entries(PAGES)) if (page !== 'breaks' && page !== 'songs') assert.ok(licks.every(l => T.read(l).measures <= 4), page + ' has a tab that would now be drawn differently');
    // The break in three styles: a pickup and sixteen measures, which are the numbers its text uses.
    assert.deepStrictEqual([...T.draw(named('brk-whole'), 1).matchAll(/^ {6}(pickup|measure \d+)$/gm)].map(m => m[1]), ['pickup', ...Array.from({ length: 16 }, (_, i) => 'measure ' + (i + 1))]);
});

test('breaks, songs and blues: every section that teaches opens with tab, and every link lands on a section that exists', () => {
    const SECTIONS = {
        breaks: ['find', 'styles', 'second', 'licks', 'switch', 'joins', 'keys', 'c-and-d', 'minor', 'listen', 'sources'],
        songs: ['songs', ...['song-break', 'susanna-break', 'ringlets-break', 'wayfaring-break', 'circle-break', 'dream-break', 'arkansas-break', 'hornpipe-break'].flatMap(id => [id, id + '-single', id + '-melodic']), 'sources'],
        blues: ['jam', 'behind', 'line-one', 'line-two', 'line-three', 'endings', 'changes', 'keys', 'tips', 'sources']
    };
    for (const [page, ids] of Object.entries(SECTIONS)) {
        const all = file(page + '/index.html'), sections = [...all.matchAll(/<section class="card" id="([a-z-]+)"[\s\S]*?<\/section>/g)].map(m => [m[1], m[0]]);
        assert.deepStrictEqual(sections.map(s => s[0]), ids, page);
        for (const [id, html] of sections) {
            const tab = html.indexOf('data-lick='), text = html.search(/<ul|<table|<p class="prose"/);
            // The listening list, the tips for a jam and the sources are lists, with nothing to play. The jam's own tab is put in by its script.
            if (!['listen', 'tips', 'sources', 'jam'].includes(id)) assert.ok(tab > 0 && tab < text, page + ': ' + id + ' explains before it plays');
        }
        for (const m of all.matchAll(/href="#([a-z-]+)"/g)) assert.ok(all.includes(' id="' + m[1] + '"'), page + ': ' + m[0]);
        for (const m of all.matchAll(/href="\.\.\/([a-z-]+)\/(?:#([a-z-]+))?"/g)) assert.ok((m[1] in PAGES || m[0] === 'href="../practice/"') && (!m[2] || file(m[1] + '/index.html').includes(' id="' + m[2] + '"')), page + ': ' + m[0]);
    }
});

test('breaks and songs: the two sources that are on both lists are given in the same words', () => {
    const [b, s] = [BRK_HTML, SNG_HTML].map(sourcesOf);
    assert.deepStrictEqual(b.filter(x => s.includes(x)).map(x => [b.indexOf(x) + 1, s.indexOf(x) + 1]), [[4, 11], [19, 10]]);
});

test('breaks: the other pages point to it where they said it was not written, and no page says a break is still to come', () => {
    for (const page of ['single-string', 'melodic']) assert.match(file(page + '/index.html'), /Joining the three inside one break is on <a href="\.\.\/breaks\/#switch">the page on building a break<\/a>\./, page);
    for (const page of ['scruggs', 'single-string', 'melodic']) {
        assert.match(file(page + '/index.html'), /is taken through all three styles on <a href="\.\.\/breaks\/#styles">the page on building a break<\/a>\./, page);
        assert.doesNotMatch(file(page + '/index.html'), /not written yet|once the list of old tunes is approved/, page);
        for (const m of file(page + '/index.html').matchAll(/href="\.\.\/breaks\/#([a-z-]+)"/g)) assert.ok(BRK_HTML.includes(' id="' + m[1] + '"'), page + ' links to ' + m[0]);
    }
    assert.match(file('melodic/index.html'), /It is on <a href="\.\.\/breaks\/#keys">the page on building a break<\/a>\./);
    // The songs have a page of their own, and this page sends the reader to it.
    assert.match(BRK_HTML, /<p class="small prose">The tune worked through here is a fiddle tune\. Five songs and three more fiddle tunes, each with its melody and a break on it, are on <a href="\.\.\/songs\/">the songs page<\/a>\.<\/p>/);
    assert.doesNotMatch(BRK_HTML + SNG_HTML, /no break (is )?built on|No chords are written/);
    for (const page of ['index.html', 'breaks/index.html', 'songs/index.html']) assert.doesNotMatch(file(page), /is still to come|[Ss]till to be written|Not written:|once printed music older than 1929/, page);
    assert.doesNotMatch(file('index.html'), /front page itself|pages are written so far/);
});

test('breaks: where the page and its licks say a note sits is what the tab plays', () => saysWhatIsPlayed('breaks', BRK, 20, 0));

test('songs: where the page and its licks say a note sits is what the tab plays', () => saysWhatIsPlayed('songs', SNG, 108, 0));

// ---- Five songs and three fiddle tunes, melody only -------------------------------

// Each print as it was read off its scan, before anything was moved. A note is its name and octave (C4 is middle C) and, after
// the colon, its length in the unit the song names. "~" ties a note to the next one, "(f)" is a pause mark over it, "(g X)" a
// small grace note before the next one, "r" a rest. Nothing here is from memory or from a recording. `per` is how many measures
// of the tab a measure of the print takes, where that is not one. `pairs` is how many times the print has a long note and a short
// one, three to one, that the tab makes even.
const SONGS = {
    // “Oh! Susanna”, New York: C. Holt Jr., entered 1848 [1]. One sharp, 2/4. Lengths in eighth notes.
    'brk-susanna-verse': { unit: 4, move: -12, notes: 60, pauses: 1, print: `
        G4:.5 A4:.5 | B4:1 D5:1 D5:1 E5:1 | D5:1 B4:1 G4:1.5 A4:.5 | B4:1 B4:1 A4:1 G4:1 | A4:3 G4:.5 A4:.5 | B4:1 D5:1 D5:1.5 E5:.5 | D5:1 B4:1 G4:1.5 A4:.5 | B4:1 B4:1 A4:1 A4:1 | G4:3 G4:.5 A4:.5 |
        B4:1 D5:1 D5:1 E5:1 | D5:1 B4:1 G4:1.5 A4:.5 | B4:1 B4:1 A4:1 G4:1 | A4:3 G4:.5 A4:.5 | B4:1 D5:1 D5:1 E5:1 | D5:1 B4:1 G4:1.5(f) A4:.5 | B4:1 B4:1 A4:1 A4:1 | G4:2 r:2 |` },
    'brk-susanna-chorus': { unit: 4, move: -12, notes: 25, print: `
        C5:2 C5:2 | E5:1 E5:2 E5:1 | D5:1 D5:1 B4:1 G4:1 | A4:3 G4:.5 A4:.5 | B4:1 D5:1 D5:1 E5:1 | D5:1 B4:1 G4:1.5 A4:.5 | B4:1 B4:1 A4:1 A4:1 | G4:2 r:2 :||` },
    // “Red River Valley”, in Carl Sandburg, The American Songbag, page 130 [2]. One flat, 4/4. Lengths in quarter notes.
    // F to G is two semitones up, and the tab is an octave under that.
    'brk-red-river': { unit: 4, move: 2 - 12, notes: 37, ties: 3, pauses: 1, print: `
        C4:.5 F4:.5 | A4:1 A4:.5 G4:.5 F4:1 G4:.5 F4:.5 | D4:.5 F4:1.5~ F4:.5 r:.5 C4:.5 F4:.5 | A4:1 A4:.5 A4:.5 C5:1 Bb4:.5 A4:.5 | G4:3 C4:.5 F4:.5 |
        A4:1 A4:.5 G4:.5 F4:1 G4:.5 A4:.5 | C5:.5 Bb4:1~ Bb4:.5 r:1 D4:1 | C4:1 F4:.5 G4:.5 A4:1 G4:.5 G4:.5 | F4:2~ F4:.5(f) r:.5 ||` },
    // “A Poor Wayfaring Stranger”, W. T. Dale, Times of Refreshing, 1896, No. 53 [3]. One sharp, 3/4. Lengths in eighth notes.
    // The first part is printed between repeat signs. Each D♯ and the one D♭ has its own printed sign.
    'brk-wayfaring-a': { unit: 2, move: -12, notes: 18, print: `
        E4:1 E4:1 B4:1 | B4:3 A4:1 B4:1 B4:1 | A4:.5 G4:.5 E4:2 G4:1 A4:1 B4:1 | A4:3 G4:1 E4:1 D#4:1 | E4:3 :||` },
    'brk-wayfaring-b': { unit: 2, move: -12, notes: 35, print: `
        B4:1 B4:1 D5:1 | E5:3 D5:1 E5:1 B4:1 | B4:1 A4:2 B4:1 B4:1 D5:1 | E5:3 D5:1 E5:1 B4:1 | A4:3 B4:1 E5:1 Db5:1 |
        B4:3 A4:1 B4:1 B4:1 | A4:.5 G4:.5 E4:2 G4:1 A4:1 B4:1 | A4:3 G4:1 E4:1 D#4:1 | E4:3 ||` },
    // “I’ll Twine ’Mid the Ringlets”, Boston: Oliver Ditson & Co., the 1888 printing [4]. No sharps or flats, 2/4. Lengths in eighth notes.
    // C to D is two semitones up, and the tab is an octave under that.
    'brk-ringlets-a': { unit: 4, move: 2 - 12, notes: 25, graces: 1, print: `
        r:2 r:1 G4:1 | G4:2 A4:1 C5:1 | (g A4) G4:1 E4:1 C4:1 E4:1 | D4:2 E4:1 D4:1 | C4:3 G4:1 | G4:2 A4:1 C5:1 | C5:2 E4:1 E4:1 | E4:1 F4:1 G4:1.5 E4:.5 | D4:3 G4:1 |` },
    'brk-ringlets-b': { unit: 4, move: 2 - 12, notes: 49, graces: 1, pauses: 1, print: `
        (g C5) E5:2 D5:1 C5:1 | A4:1 r:1 G#4:1 A4:1 | C5:2 B4:1 A4:1 | G4:2(f) E4:1 D4:1 | C4:2 E4:1 G4:1 | A4:1 G4:1 E4:1 C4:1 | D4:1 D4:1 E4:1 D4:1 | C4:3 G4:1 |
        E5:2 D5:1 C5:1 | A4:1 r:1 A4:1 A4:1 | C5:2 B4:1 A4:1 | G4:2 E4:1 D4:1 | C4:2 E4:1 G4:1 | A4:1 G4:1 E4:1 C4:1 | D4:1 D4:1 E4:1 D4:1 | C4:3 r:1 ||` },
    // “Will the Circle Be Unbroken?”, in Charles M. Alexander, Alexander’s Gospel Songs, 1908, No. 55 [12]. Four flats, 4/4. Lengths in
    // sixteenth notes. A♭ to C is four semitones up, and the tab is an octave under that. The tune has one slur, F4 to B♭4 in the chorus.
    'brk-circle-verse': { unit: 2, per: 2, move: 4 - 12, notes: 30, print: `
        C4:3 Db4:1 | Eb4:4 Eb4:8 Ab4:3 Bb4:1 | C5:4 C5:8 C5:3 Bb4:1 | Ab4:6 Bb4:2 Ab4:4 F4:4 | Eb4:12 C4:3 Db4:1 |
        Eb4:4 Eb4:8 Ab4:3 Bb4:1 | C5:4 C5:8 Ab4:3 Ab4:1 | Bb4:6 Bb4:2 Bb4:4 C5:4 | Bb4:12 |` },
    'brk-circle-chorus': { unit: 2, per: 2, move: 4 - 12, notes: 29, print: `
        Ab4:3 Bb4:1 | C5:4 Eb5:8 C5:3 Bb4:1 | Ab4:4 C5:8 Ab4:3 G4:1 | F4:6 Bb4:2 Ab4:4 F4:4 | Eb4:12 Eb4:3 Eb4:1 |
        F4:4 Ab4:8 Ab4:3 Bb4:1 | C5:4 C5:8 C5:3 Db5:1 | Eb5:12 C5:3 Bb4:1 | Ab4:12 ||` },
    // “The Devil’s Dream”, in Elizabeth Burchenal, American Country-Dances, 1918, page 14 [14]. Three sharps, 2/4. Lengths in sixteenth notes.
    // A to G is two semitones down, and the tab is an octave under that. The second part’s pickup is printed as the last eighth note of measure 8.
    'brk-devils-dream-a': { unit: 2, move: -2 - 12, notes: 60, print: `
        E5:2 | A5:1 G#5:1 A5:1 E5:1 A5:1 G#5:1 A5:1 E5:1 | A5:1 G#5:1 A5:1 E5:1 F#5:1 E5:1 D5:1 C#5:1 | D5:1 F#5:1 B4:1 F#5:1 D5:1 F#5:1 B4:1 F#5:1 | D5:1 F#5:1 B4:1 F#5:1 A5:1 G#5:1 F#5:1 E5:1 |
        A5:1 G#5:1 A5:1 E5:1 A5:1 G#5:1 A5:1 E5:1 | A5:1 G#5:1 A5:1 E5:1 F#5:1 E5:1 D5:1 C#5:1 | D5:1 F#5:1 E5:1 D5:1 C#5:1 A4:1 B4:1 A4:1 | E4:2 A4:2 A4:2 |` },
    'brk-devils-dream-b': { unit: 2, move: -2 - 12, notes: 60, print: `
        E5:2 | C#5:1 E5:1 A4:1 E5:1 C#5:1 E5:1 A4:1 E5:1 | C#5:1 E5:1 A4:1 E5:1 F#5:1 E5:1 D5:1 C#5:1 | D5:1 F#5:1 B4:1 F#5:1 D5:1 F#5:1 B4:1 F#5:1 | D5:1 F#5:1 B4:1 F#5:1 A5:1 G#5:1 F#5:1 E5:1 |
        C#5:1 E5:1 A4:1 E5:1 C#5:1 E5:1 A4:1 E5:1 | C#5:1 E5:1 A4:1 E5:1 F#5:1 E5:1 D5:1 C#5:1 | D5:1 F#5:1 E5:1 D5:1 C#5:1 A4:1 B4:1 A4:1 | E4:2 A4:2 A4:2 ||` },
    // “The Arkansas Traveller”, arranged by William Cumming, Cincinnati: W. C. Peters & Sons, entered 1859 [17]. Two sharps, 2/4. Lengths in
    // sixteenth notes. D down to G is seven semitones. The D♯ of the second part has its own printed sign.
    'brk-arkansas-a': { unit: 2, move: -7, notes: 43, pairs: 13, print: `
        D4:1.5 E4:.5 F#4:1.5 D4:.5 B3:2 D4:2 | A3:2 A3:1.5 A3:.5 B3:2 D4:2 | D4:2 D4:1.5 D4:.5 E4:2 E4:2 | F#4:2 F#4:2 E4:2 r:2 |
        D4:1.5 E4:.5 F#4:1.5 D4:.5 B3:2 D4:2 | A3:2 A3:1.5 A3:.5 B3:2 D4:2 | D5:1.5 C#5:.5 D5:1.5 A4:.5 B4:1.5 D5:.5 A4:1.5 G4:.5 | F#4:1.5 D4:.5 E4:1.5 C#4:.5 D4:2 r:2 ||` },
    'brk-arkansas-b': { unit: 2, move: -7, notes: 57, pairs: 26, print: `
        A5:1.5 G5:.5 F#5:1.5 A5:.5 G5:1.5 F#5:.5 E5:1.5 G5:.5 | F#5:1.5 E5:.5 D5:1.5 F#5:.5 E5:1.5 C#5:.5 A4:2 | D5:1.5 C#5:.5 D5:1.5 F#5:.5 E5:1.5 D#5:.5 E5:1.5 G5:.5 | F#5:1.5 E5:.5 F#5:1.5 A5:.5 E5:2 A4:2 |
        A5:1.5 G5:.5 F#5:1.5 A5:.5 G5:1.5 F#5:.5 E5:1.5 G5:.5 | F#5:1.5 E5:.5 D5:1.5 F#5:.5 E5:1.5 C#5:.5 A4:2 | D5:1.5 C#5:.5 D5:1.5 A4:.5 B4:1.5 D5:.5 A4:1.5 G4:.5 | F#4:1.5 D4:.5 E4:1.5 C#4:.5 D4:2 r:2 ||` },
    // “College Hornpipe”, in the same book as “The Devil's Dream”, page 45 [14]. Two flats, 2/4. Lengths in sixteenth notes.
    // B♭ to D is four semitones up, and the tab is an octave under that. The E natural of the second part has its own printed sign.
    'brk-hornpipe-a': { unit: 2, move: 4 - 12, notes: 52, graces: 1, print: `
        (g C5) Bb4:1 A4:1 | Bb4:2 Bb3:2 Bb3:2 F4:1 Eb4:1 | D4:1 F4:1 Bb4:2 Bb4:1 D5:1 C5:1 Bb4:1 | C5:2 C4:2 C4:2 C5:1 Bb4:1 | A4:1 C5:1 F5:2 F5:2 G5:1 A5:1 |
        Bb5:1 A5:1 G5:1 F5:1 G5:1 F5:1 Eb5:1 D5:1 | Eb5:1 D5:1 C5:1 Bb4:1 Bb4:1 A4:1 G4:1 F4:1 | G4:1 Bb4:1 A4:1 C5:1 Bb4:1 D5:1 C5:1 Eb5:1 | D5:2 Bb4:2 Bb4:2 |` },
    'brk-hornpipe-b': { unit: 2, move: 4 - 12, notes: 53, print: `
        F4:1 Eb4:1 | D4:1 F4:1 Bb4:1 F4:1 D4:1 F4:1 Bb4:1 F4:1 | G4:2 Eb4:2 Eb4:2 G4:1 F4:1 | E4:1 G4:1 C5:1 G4:1 E4:1 G4:1 C5:1 G4:1 | A4:2 F4:2 F4:2 Eb5:1 D5:1 |
        Eb5:2 G5:2 G5:1 F5:1 Eb5:1 D5:1 | Eb5:1 D5:1 C5:1 Bb4:1 Bb4:1 A4:1 G4:1 F4:1 | G4:1 Bb4:1 A4:1 C5:1 Bb4:1 D5:1 C5:1 Eb5:1 | D5:2 Bb4:2 Bb4:2 ||` }
};
const SONG_IDS = Object.keys(SONGS);

/**
 * A print's notes as its tab has to sound them: one measure of the print to one measure of the tab, or to `per`, `unit` sixteenths
 * of tab to one of the print's lengths, every pitch moved by `move` semitones. Two tied notes are one note. A first measure that is
 * short is a pickup, and sits at the end of the tab's first measure. Also what the print has that tab cannot write.
 */
function fromPrint({ print, unit, move, per = 1, pairs = 0 }, measure) {
    const whole = per * measure;
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, SIGN = { '#': 1, b: -1, '': 0 };
    const notes = [], left = { graces: 0, pauses: 0, ties: 0, pairs: 0 }, marks = [], sums = [];
    let tied = false;
    // A grace note is joined to the note after it, so the two are read as one cell.
    const bars = print.replace(/\(g [A-G][#b]?\d\) /g, 'g').split(/:?\|+/).map(b => b.trim()).filter(Boolean);
    bars.forEach((bar, m) => {
        const cells = bar.split(/\s+/).map(c => /^(g)?(?:r|([A-G])([#b]?)(\d)):([\d.]+)(\(f\))?(~)?$/.exec(c));
        assert.ok(cells.every(Boolean), 'measure ' + (m + 1) + ' of the print cannot be read: ' + bar);
        // An uneven pair is two notes of one length in the tab. Nothing uneven may be left over.
        if (pairs) {
            cells.forEach((c, i) => { if (c[5] === '1.5' && cells[i + 1][5] === '.5') { c[5] = cells[i + 1][5] = '1'; left.pairs++; } });
            assert.ok(cells.every(c => Number.isInteger(Number(c[5]))), 'measure ' + (m + 1) + ' of the print has a long note or a short one by itself');
        }
        const total = cells.reduce((sum, c) => sum + Number(c[5]) * unit, 0);
        sums.push(total);
        // Only the first measure may be short at its start, and only the last at its end.
        let at = m === 0 ? measure - total : measure + (m - 1) * whole;
        for (const [, grace, name, sign, octave, length, pause, tie] of cells) {
            const len = Number(length) * unit;
            if (name) {
                const midi = 12 * (Number(octave) + 1) + STEP[name] + SIGN[sign] + move;
                if (tied) { const was = notes[notes.length - 1]; assert.strictEqual(was.midi, midi, 'a tie joins two different notes'); was.len += len; left.ties++; }
                else notes.push({ t: at, len, midi });
                // What tab cannot write, with the note of the tab it belongs to.
                if (grace) { left.graces++; marks.push({ what: 'grace note', note: notes.length - 1 }); }
                if (pause) { left.pauses++; marks.push({ what: 'pause mark', note: notes.length - 1 }); }
            } else assert.ok(!tied && !grace && !pause, 'a tie, a grace note or a pause mark on a rest');
            tied = Boolean(tie);
            at += len;
        }
    });
    assert.ok(sums.slice(1, -1).every(sum => sum === whole) && sums[0] <= measure && sums[sums.length - 1] <= whole, 'the print’s measures do not add up: ' + sums.join(' '));
    return { notes, left, marks, measures: 1 + (bars.length - 1) * per };
}

test('songs: each tab is its print note for note, one measure of the print to one of the tab or to two, in the octave its text names', () => {
    for (const id of SONG_IDS) {
        const want = fromPrint(SONGS[id], T.read(named(id)).measure);
        assert.strictEqual(want.notes.length, SONGS[id].notes, id + ': the print was not read whole');
        assert.deepStrictEqual(sounded(id), want.notes, id);
        assert.strictEqual(T.read(named(id)).measures, want.measures, id);
        assert.deepStrictEqual(want.left, { graces: SONGS[id].graces || 0, pauses: SONGS[id].pauses || 0, ties: SONGS[id].ties || 0, pairs: SONGS[id].pairs || 0 }, id);
    }
    // Where each was moved is said beside it, the way “moved from D down to G” is said of the fiddle tune.
    for (const id of ['brk-susanna-verse', 'brk-susanna-chorus']) assert.match(named(id).from, /The notes are the 1848 print’s \[1\], an octave lower\./, id);
    assert.match(named('brk-red-river').from, /The notes are the 1927 book’s \[2\], moved from F up to G and then an octave lower\./);
    for (const id of ['brk-wayfaring-a', 'brk-wayfaring-b']) assert.match(named(id).from, /The notes are the 1896 print’s \[3\], an octave lower\./, id);
    for (const id of ['brk-ringlets-a', 'brk-ringlets-b']) assert.match(named(id).from, /The notes are the 1888 printing’s \[4\], moved from C up to D and then an octave lower\./, id);
    for (const id of ['brk-circle-verse', 'brk-circle-chorus']) assert.match(named(id).from, /The notes are the 1907 hymn’s \[12\], moved from A♭ up to C and then an octave lower\./, id);
    for (const id of ['brk-devils-dream-a', 'brk-devils-dream-b']) assert.match(named(id).from, /The notes are the 1918 book’s \[14\], moved from A down to G and then an octave lower\./, id);
    for (const id of ['brk-arkansas-a', 'brk-arkansas-b']) assert.match(named(id).from, /The notes are the 1859 sheet’s \[17\], moved from D down to G\./, id);
    for (const id of ['brk-hornpipe-a', 'brk-hornpipe-b']) assert.match(named(id).from, /The notes are the 1918 book’s \[14\], moved from B♭ up to D and then an octave lower\./, id);
    // The lowest note of each is on the banjo, and an octave lower still would not be.
    const low = id => Math.min(...sounded(id).map(n => n.midi));
    for (const id of SONG_IDS) assert.ok(low(id) >= T.OPEN[4] && low(id) - 12 < T.OPEN[4], id);
    // “An octave lower its lowest note would be a C under the banjo's 4th string. The tab is in D, where that note is the open 4th string.”
    for (const id of ['brk-ringlets-a', 'brk-ringlets-b']) {
        const inC = Math.min(...fromPrint(Object.assign({}, SONGS[id], { move: -12 }), T.MEASURE).notes.map(n => n.midi));
        assert.deepStrictEqual([low(id), T.NAMES[inC % 12], inC < T.OPEN[4]], [T.OPEN[4], 'C', true], id);
        assert.strictEqual(named(id).scale, 'D major', id);
    }
    assert.match(SNG_HTML, /It is in C there, and an octave lower its lowest note would be a C under the banjo's 4th string\. The tab is in D, where that note is the open 4th string\./);
    // “All eight were moved to fit the banjo.”
    assert.ok(SONG_IDS.every(id => SONGS[id].move !== 0));
    assert.match(SNG_HTML, /All eight were moved to fit the banjo, as the first section says\. A check holds every tab to the reading of its print, so the moving is exact\.<\/li>/);
    assert.strictEqual(/<section class="card" id="([^"]+)"/.exec(SNG_HTML)[1], 'songs');
});

test('songs: nothing is added, and each tab says what the print has that tab cannot write', () => {
    for (const id of SONG_IDS) {
        const l = named(id), r = T.read(l);
        // No chord is named and no two notes sound together.
        assert.ok(l.chords.every(c => c === ''), id + ' names a chord');
        assert.strictEqual(new Set(r.notes.map(n => n.t)).size, r.notes.length, id + ' has a pinch');
        // Every note is picked, but for a note of the print that starts between two counts. Tab can only write that as a slur, and it is a pull-off.
        const want = fromPrint(SONGS[id], r.measure), slurred = r.notes.filter(n => !'tim'.includes(n.by));
        assert.deepStrictEqual(slurred.map(n => n.by + n.t), want.notes.filter(n => n.t % 2).map(n => 'p' + n.t), id + ' has a slur where the print has no quick pair of notes');
        assert.strictEqual(slurred.length, id.includes('wayfaring') ? 1 : 0, id);
        assert.strictEqual(l.job, 'melody', id);
        // The thumb on each beat and the index between: the single-string page’s right hand, and no other finger.
        assert.strictEqual(l.style, 'single-string', id);
        assert.ok(r.notes.filter(n => !slurred.includes(n)).every(n => n.by === (n.t % 4 ? 'i' : 't')), id);
        const text = l.use + ' ' + l.from;
        assert.strictEqual(/grace note/.test(text), want.left.graces > 0, id + ' and its grace notes');
        assert.strictEqual(/pause mark/.test(text), want.left.pauses > 0, id + ' and its pause marks');
        assert.strictEqual(/pull-off/.test(text), slurred.length > 0, id + ' and its pull-off');
    }
    // “But its small grace notes”: the tabs sound none of them, and the three that have one say so.
    assert.deepStrictEqual(SONG_IDS.filter(id => SONGS[id].graces), ['brk-ringlets-a', 'brk-ringlets-b', 'brk-hornpipe-a']);
    assert.match(SNG_HTML, /Every note of the print but its small grace notes, and nothing added: no roll, no pinch and no chord\. One measure of the print is one measure of the tab, and two in “Will the Circle Be Unbroken\.” Each note is as long as the print has it, except in “Arkansas Traveler\.” Tab has no sign for the print's pause marks, its accents or the dots that make a note short, so they are left out, and notes the print slurs together are picked one at a time\.<\/li>/);
    for (const id of SONG_IDS) if (/slurs/.test(named(id).from)) assert.match(named(id).from, /[Tt]he tab picks (both|every one)/, id);
    assert.deepStrictEqual([...new Set(SONG_IDS.filter(id => SONGS[id].pairs).map(id => named(id).title.split(' · ')[0]))], ['Arkansas Traveler']);
    assert.deepStrictEqual([...new Set(SONG_IDS.filter(id => SONGS[id].per).map(id => named(id).title.split(' · ')[0] + ', ' + SONGS[id].per))], ['Will the Circle Be Unbroken, 2']);
    // Each says the same thing of its fingering, and how long it is, counted the way the drawn tab numbers its measures.
    const LONG = { 'brk-susanna-verse': 'A pickup and sixteen measures.', 'brk-susanna-chorus': 'Eight measures, starting on count 1 with no pickup.', 'brk-red-river': 'A pickup and eight measures,',
        'brk-wayfaring-a': 'A pickup of three notes, then three measures and half of a fourth.', 'brk-wayfaring-b': 'A pickup of three notes, then seven measures and half of an eighth.',
        'brk-ringlets-a': 'A pickup and eight measures.', 'brk-ringlets-b': 'Sixteen measures:',
        'brk-circle-verse': 'A pickup and sixteen measures, two for each measure of the print.', 'brk-circle-chorus': 'A pickup and sixteen measures, two for each measure of the print.',
        'brk-devils-dream-a': 'A pickup and eight measures.', 'brk-devils-dream-b': 'A pickup and eight measures.',
        'brk-arkansas-a': 'Eight measures, starting on count 1 with no pickup.', 'brk-arkansas-b': 'Eight measures.',
        'brk-hornpipe-a': 'A pickup and eight measures.', 'brk-hornpipe-b': 'A pickup and eight measures.' };
    const NUMBER = { three: 3, seven: 7, eight: 8, sixteen: 16 };
    const lead = id => (T.read(named(id)).rests.some(x => x.t === 0) ? 1 : 0);
    for (const id of SONG_IDS) {
        assert.ok(named(id).from.endsWith(' Which string and finger plays each one is this page’s.'), id);
        const said = LONG[id], half = /and half of/.test(said) ? 1 : 0;
        assert.ok(named(id).use.includes(said), id + ' does not say how long it is');
        assert.strictEqual(/pickup/.test(said) && !/no pickup/.test(said) ? 1 : 0, lead(id), id + ' and its pickup');
        assert.strictEqual(NUMBER[/(three|seven|eight|sixteen) measures/i.exec(said)[1].toLowerCase()], T.read(named(id)).measures - lead(id) - half, id);
    }
    // Where the print has a grace note or a pause mark: the measure as the drawn tab numbers it, and the note it is on.
    const marks = id => {
        const r = T.read(named(id)), want = fromPrint(SONGS[id], r.measure);
        return want.marks.map(k => { const n = want.notes[k.note]; return k.what + ' in measure ' + (Math.floor(n.t / r.measure) + 1 - lead(id)) + ' on ' + T.NAMES[n.midi % 12] + (n.t % r.measure ? '' : ', its first note') + (k.note === want.notes.length - 1 ? ', the last note of all' : ''); });
    };
    assert.deepStrictEqual(SONG_IDS.map(marks), [['pause mark in measure 14 on G'], [], ['pause mark in measure 8 on G, its first note, the last note of all'], [], [],
        ['grace note in measure 2 on A, its first note'], ['grace note in measure 1 on F♯, its first note', 'pause mark in measure 4 on A, its first note'], [], [], [], [], [], [], ['grace note in measure 0 on D'], []]);
    assert.match(named('brk-susanna-verse').from, /The print has a pause mark over the long G in measure 14, which tab cannot show\./);
    // “The long G”: no note of that measure is longer.
    assert.ok(T.read(named('brk-susanna-verse')).notes.filter(n => Math.floor(n.t / 16) === 14).every(n => n.len <= 6 && (n.len < 6 || T.pitch(n.s, n.f) === 55)));
    assert.match(named('brk-red-river').from, /Three notes the print ties to a second note are one note here\. It has a pause mark over the last note\./);
    assert.strictEqual(SONGS['brk-red-river'].ties, 3);
    assert.match(named('brk-ringlets-a').from, /A small grace note before the first note of measure 2 is left out\./);
    assert.match(named('brk-ringlets-b').from, /Two things are left out: a small grace note before measure 1, and a pause mark over the first note of measure 4\./);
    // “Red River Valley”: its lowest note, its sixth measure, which keeps the verse’s one note on the last beat, and the long note of its second.
    assert.match(named('brk-red-river').use, /The lowest is the open 4th string\./);
    assert.strictEqual(Math.min(...sounded('brk-red-river').map(n => n.midi)), T.OPEN[4]);
    assert.match(named('brk-red-river').from, /In measure 6 the verse has one note on the last beat and the refrain has two shorter ones at the same pitch: the tab has the verse’s\./);
    assert.deepStrictEqual(T.read(named('brk-red-river')).notes.filter(n => n.t >= 6 * 16 + 12 && n.t < 7 * 16).map(n => n.len), [4]);
    assert.match(named('brk-red-river').ask, /Check measure 2, where the long note starts between two beats, on the index\./);
    const second = T.read(named('brk-red-river')).notes.filter(n => Math.floor(n.t / 16) === 2), long = second.find(n => n.len === Math.max(...second.map(x => x.len)));
    assert.deepStrictEqual([long.t % 4, long.by, second.filter(n => n.len === long.len).length], [2, 'i', 1]);
    // “C is the 2nd string at fret 1, and only the first measure has it.”
    assert.match(named('brk-susanna-chorus').use, /C is the 2nd string at fret 1, and only the first measure has it\./);
    assert.deepStrictEqual(T.read(named('brk-susanna-chorus')).notes.filter(n => T.pitch(n.s, n.f) % 12 === pc('C')).map(n => [Math.floor(n.t / 16), n.s, n.f]), [[0, 2, 1], [0, 2, 1]]);
    assert.match(SNG_HTML, /the thumb picks every note that starts on a beat, and the index every note between two beats\. The one note not picked is a pull-off, once in each part of “Wayfaring Stranger”\./);
    // What the texts say of where the tunes sit.
    const frets = id => [...new Set(T.read(named(id)).notes.map(n => n.f))].sort((a, b) => a - b);
    assert.match(named('brk-susanna-verse').use, /Every note is an open string or at fret 2\./);
    assert.deepStrictEqual(frets('brk-susanna-verse'), [0, 2]);
    assert.match(named('brk-red-river').use, /No note is above fret 2\./);
    assert.ok(frets('brk-red-river').every(f => f <= 2) && frets('brk-susanna-chorus').every(f => f <= 2));
    // “No note is above fret 4: each is on the string where it sits nearest the nut, and the 5th string is not played.”
    assert.match(SNG_HTML, /No note is above fret 4: each is on the string where it sits nearest the nut, and the 5th string is not played\./);
    // Of the four long strings, the highest one that is not above the note has it at the lowest fret.
    const nearest = midi => { const s = [1, 2, 3, 4].find(x => T.OPEN[x] <= midi); return s + '.' + (midi - T.OPEN[s]); };
    for (const id of ['brk-ringlets-a', 'brk-ringlets-b']) {
        for (const n of T.read(named(id)).notes) assert.strictEqual(n.s + '.' + n.f, nearest(T.pitch(n.s, n.f)), id);
        assert.strictEqual(Math.max(...frets(id)), 4, id);
    }
    assert.match(named('brk-ringlets-a').use, /No note is above fret 4\. The lowest is the open 4th string\./);
    assert.match(named('brk-ringlets-b').use, /It starts on F♯, the 1st string at fret 4, the highest note of the song\./);
    const rb = T.read(named('brk-ringlets-b')).notes, top = Math.max(...SONG_IDS.filter(id => id.includes('ringlets')).flatMap(id => sounded(id).map(n => n.midi)));
    assert.deepStrictEqual([T.pitch(rb[0].s, rb[0].f), rb[0].s + '.' + rb[0].f, T.NAMES[top % 12]], [top, '1.4', 'F♯']);
    // The second eight measures come twice in the print, and differ in two measures: the print’s G♯, which is an A♯ in this key, and the ending.
    const bars = named('brk-ringlets-b').tab.split(' | ');
    assert.deepStrictEqual(bars.slice(0, 8).map((b, m) => (b === bars[m + 8] ? 0 : m + 1)).filter(Boolean), [2, 8]);
    assert.match(named('brk-ringlets-b').use, /Measures 9 to 16 are measures 1 to 8 again with two changes: in measure 10 the A♯ is a B, and measure 16 ends on a rest\./);
    // The tab code spells the note B♭, so the words beside it say what it is in this key and what the print has.
    assert.deepStrictEqual(named('brk-ringlets-b').outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['B♭, written A♯ in this key (the print’s G♯), in measure 2 only, a half step under the B on each side of it']);
    assert.deepStrictEqual([named('brk-ringlets-b').outside[0].pc, SONGS['brk-ringlets-b'].print.match(/G#/g).length, (pc('G♯') + SONGS['brk-ringlets-b'].move + 120) % 12], [pc('A♯'), 1, pc('A♯')]);
    const sharp = rb.findIndex(n => T.pitch(n.s, n.f) % 12 === pc('A♯')), around = [rb[sharp - 1], rb[sharp], rb[sharp + 1]];
    assert.deepStrictEqual([rb.filter(n => T.pitch(n.s, n.f) % 12 === pc('A♯')).length, Math.floor(rb[sharp].t / 16), ...around.map(n => n.s + '.' + n.f)], [1, 1, '2.0', '3.3', '2.0']);
    // “A half step under the B on each side of it.”
    assert.deepStrictEqual(around.map(n => T.pitch(n.s, n.f) - T.pitch(rb[sharp].s, rb[sharp].f)), [1, 0, 1]);
    // “Check measure 2: the A♯ is the 3rd string at fret 3, with the open 2nd string before and after it.”
    assert.match(named('brk-ringlets-b').ask, /Check measure 2: the A♯ is the 3rd string at fret 3, with the open 2nd string before and after it\./);
    // “Check the reach to fret 4 on the 4th string, which measures 2, 3, 6 and 7 need.” The pickup is not counted, so a measure's number is its place in the line.
    assert.match(named('brk-ringlets-a').ask, /Check the reach to fret 4 on the 4th string, which measures 2, 3, 6 and 7 need\./);
    assert.deepStrictEqual([...new Set(T.read(named('brk-ringlets-a')).notes.filter(n => n.s === 4 && n.f === 4).map(n => Math.floor(n.t / 16)))], [2, 3, 6, 7]);
    // The three low notes that lie between C and B on the scan: each C of the print is an open 4th string, and a B would be off the banjo.
    assert.match(SNG_HTML, /Each is an open 4th string in the tab\. Read as B they could not be played in this key: moved with the rest, a B would be a half step under that string\./);
    for (const id of ['brk-ringlets-a', 'brk-ringlets-b']) {
        const cs = fromPrint(SONGS[id], T.MEASURE).notes.filter(n => n.midi === 60 + SONGS[id].move).length;
        assert.deepStrictEqual([cs, cs > 0, 59 + SONGS[id].move], [T.read(named(id)).notes.filter(n => n.s === 4 && n.f === 0).length, true, T.OPEN[4] - 1], id);
    }
});

test('songs: “Wayfaring Stranger” keeps the print’s three beats, and its texts say what its tabs do', () => {
    const IDS = ['brk-wayfaring-a', 'brk-wayfaring-b'], [a, b] = IDS.map(named), ra = T.read(a), rb = T.read(b);
    // Three beats, six counts: this song's two melody tabs and its breaks are the only tabs on any page that are not in four.
    assert.deepStrictEqual(LICKS.filter(l => l.beats !== undefined || T.read(l).measure !== T.MEASURE).map(l => l.id), IDS.concat(['-break', '-single', '-melodic'].flatMap(end => IDS.map(id => id + end))));
    assert.match(SNG_HTML, /The tab keeps the key, an octave lower, and the three beats: six counts to a measure, here and in its breaks below, where every other tab on these pages has eight\./);
    // The clicks themselves are counted in the browser check (banjo-audit.mjs). This holds the page to the same words.
    assert.match(SNG_HTML, /Its count-in is six clicks, one on each beat of two measures, which is twice as fast as the click the tempo counts\./);
    for (const l of [a, b]) {
        assert.deepStrictEqual([l.beats, T.read(l).measure], [3, 12], l.id);
        assert.match(l.use, /^Three beats to a measure/, l.id);
        assert.strictEqual(T.draw(l, 1).split('\n')[1], '      1  &  2  &  3  &', l.id);
        // “A pickup of three notes”, on the last three counts of its measure.
        assert.deepStrictEqual(T.read(l).notes.filter(n => n.t < 12).map(n => n.t), [6, 8, 10], l.id);
        // Both end on half a measure: one note three counts long, then a rest.
        assert.strictEqual(measure(l.id, T.read(l).measures - 1), 't4.2:6 r:6', l.id);
    }
    assert.match(a.use, /as printed: count 1 & 2 & 3 &\. A pickup of three notes, then three measures and half of a fourth\. The print repeats this part, and the three pickup notes fill the measure it ends on\./);
    assert.strictEqual(ra.measures, 1 + 3 + 1);
    assert.match(SONGS[IDS[0]].print, /:\|\|\s*$/);
    assert.doesNotMatch(SONGS[IDS[1]].print, /:\|\|/);
    assert.match(b.use, /A pickup of three notes, then seven measures and half of an eighth\. Its last four measures are the first part’s\./);
    assert.strictEqual(rb.measures, 1 + 7 + 1);
    assert.deepStrictEqual(b.tab.split(' | ').slice(-4), a.tab.split(' | ').slice(-4));
    // The pull-off is “In measure 2” of the first part and “In measure 6” of the second. The pickup is not counted, so a measure's number is its place in the line.
    const pulled = r => r.notes.filter(n => n.by === 'p').map(n => Math.floor(n.t / r.measure));
    assert.deepStrictEqual([pulled(ra), pulled(rb)], [[2], [6]]);
    assert.match(a.from, /In measure 2, the print has two quick notes on one syllable, joined by a beam, and the tab plays them as a pull-off\./);
    assert.match(b.from, /In measure 6, the print has two quick notes on one syllable, joined by a beam, and the tab plays them as a pull-off\./);
    // The two notes outside the key, each named the way the print spells it.
    const outside = l => l.outside.map(o => T.NAMES[o.pc] + ', ' + o.why);
    assert.deepStrictEqual(outside(a), ['E♭, which the print writes as D♯, a fret under the last note']);
    assert.deepStrictEqual(outside(b), ['C♯, which the print writes as D♭, in measure 4 only', 'E♭, which the print writes as D♯, a fret under the last note']);
    assert.ok(/D#4/.test(SONGS[IDS[0]].print) && /D#4/.test(SONGS[IDS[1]].print) && /Db5/.test(SONGS[IDS[1]].print) && !/Db/.test(SONGS[IDS[0]].print));
    for (const r of [ra, rb]) assert.deepStrictEqual(r.notes.slice(-2).map(n => n.s + '.' + n.f), ['4.1', '4.2']);
    const flat = rb.notes.filter(n => T.pitch(n.s, n.f) % 12 === pc('C♯'));
    assert.deepStrictEqual(flat.map(n => [Math.floor(n.t / rb.measure), n.s, n.f]), [[4, 2, 2]]);
    // “Play measure 4 with the 2nd string at fret 2, as written, then with the open 1st string”: the plain D is a fret above the flatted one.
    assert.match(b.ask, /Play measure 4 with the 2nd string at fret 2, as written, then with the open 1st string, and say which is the tune\./);
    assert.strictEqual(T.pitch(1, 0) - T.pitch(2, 2), 1);
    assert.match(SNG_HTML, /one D in the second part has a flat sign in the print\. \[3\]/);
});

// ---- A break on a song ------------------------------------------------------------

const RR = 'brk-red-river', RRB = 'brk-red-river-break';
// The piano part printed under the melody on page 130 [2], as it was read off both scans: for each measure of the print, the
// chord on each beat. The print names no chord, so each name here is read from the notes. Two names on a beat are two chords
// an eighth note each. '' is a beat with no chord, and '?' a passing chord given no name. In F, as printed. Nothing here is
// from memory or from a recording.
const PIANO = [
    [''],                               // the pickup, one beat: the two notes of the voice and nothing under them
    ['F', 'F', 'F', 'F F7'],
    ['B♭', 'B♭', 'F', 'F'],
    ['F', 'F', 'F', 'F'],
    ['C', 'G7', 'C7', ''],              // beat 4 is the two pickup notes again, alone
    ['F', 'F', 'F', 'F F7'],
    ['B♭', 'B♭', 'B♭', 'B♭'],
    ['F', 'F C7', 'F', 'G C7'],
    ['F', '? ?', 'F']                   // three beats: the pickup is the fourth
];
/** A chord of the print moved from F up to G: a whole step. */
const toG = c => (c === '?' || c === '' ? c : c.replace(/^[A-G][♯♭]?/, root => T.NAMES[(pc(root) + 2) % 12]));
/** The chord the break names over each half of each measure, the pickup measure first. */
const halves = () => named(RRB).chords.flatMap(c => (Array.isArray(c) ? c : [c, c]));
/** Where each note of the melody tab has to be in the break: twice as far in, the pickup being one measure in both. */
const doubled = () => T.read(named(RR)).notes.map(n => ({ t: 2 * n.t - T.MEASURE, len: n.len, s: n.s, f: n.f }));

test('song break: every note of the melody tab is in it, on a beat, on the same string and fret, with two measures to the melody tab’s one', () => {
    const tune = T.read(named(RR)), brk = T.read(named(RRB)), at = n => brk.notes.find(b => b.t === n.t && b.s === n.s && b.f === n.f);
    assert.deepStrictEqual([named(RRB).style, named(RRB).job, T.check(named(RRB))], ['scruggs', 'break', []]);
    assert.deepStrictEqual([tune.notes.length, tune.measures, brk.measures], [37, 9, 2 * (tune.measures - 1) + 1]);
    for (const n of doubled()) {
        assert.strictEqual(n.t % 4, 0, 'a note of the tune falls between two beats');
        assert.ok(at(n), 'the break has no ' + n.s + '.' + n.f + ' at ' + n.t);
    }
    // The melody tab is the print’s [2], so the break is too. Held to the print itself as well, by pitch.
    for (const p of fromPrint(SONGS[RR], T.MEASURE).notes) assert.ok(sounded(RRB).some(b => b.t === 2 * p.t - T.MEASURE && b.midi === p.midi), 'the print’s note at ' + p.t);
    assert.match(named(RRB).use, /^A pickup and sixteen measures: two for each measure of the melody tab, so one count there is two counts here\. Every note of the melody is on a beat, on the string and fret the melody tab has it\./);
    // "In the melody tab some notes are one count apart, which leaves no room for a roll between them."
    assert.match(SNG_HTML, /<li><b>Twice as long\.<\/b> In the melody tab some notes are one count apart, which leaves no room for a roll between them\. Here two measures are one measure of the melody tab, so every note of the tune falls on a beat\. At one tempo setting the tune goes half as fast here as it does there\.<\/li>/);
    const gaps = notes => notes.slice(1).map((n, i) => n.t - notes[i].t);
    assert.deepStrictEqual([Math.min(...gaps(tune.notes)), Math.min(...gaps(doubled()))], [2, 4]);
    // "The thumb plays every melody note on the 3rd and 4th strings, the index every one on the 2nd and the middle the two on the 1st."
    const by = s => [...new Set(doubled().filter(n => n.s === s).map(n => at(n).by))].join('');
    assert.match(SNG_HTML, /<li><b>The string decides the finger\.<\/b> The thumb plays every melody note on the 3rd and 4th strings, the index every one on the 2nd and the middle the two on the 1st\. It follows <a href="\.\.\/scruggs\/#melody">the Scruggs page<\/a>, where the string a melody note is on decides the finger\.<\/li>/);
    assert.deepStrictEqual([4, 3, 2, 1].map(by), ['t', 't', 'i', 'm']);
    assert.strictEqual(doubled().filter(n => n.s === 1).length, 2);
    assert.match(file('scruggs/index.html'), /The string a melody note is on decides the finger: the thumb or the index on the 3rd, the index on the 2nd, the middle on the 1st\./);
});

test('song break: every note that is not the melody’s is a note of the chord named over it, or the open 5th string', () => {
    const CHORD = { G: 'G B D', C: 'C E G', D: 'D F♯ A', A7: 'A C♯ E G', D7: 'D F♯ A C' };
    const tune = new Set(doubled().map(n => n.t + ' ' + n.s + ' ' + n.f)), over = halves(), notes = T.read(named(RRB)).notes;
    let filled = 0;
    for (const n of notes) {
        if (tune.has(n.t + ' ' + n.s + ' ' + n.f)) continue;
        const chord = over[Math.floor(n.t / (T.MEASURE / 2))], name = T.NAMES[T.pitch(n.s, n.f) % 12];
        assert.ok(CHORD[chord], 'a note at ' + n.t + ' has no chord named over it');
        assert.ok((n.s === 5 && n.f === 0) || CHORD[chord].split(' ').includes(name), name + ' at ' + n.t + ' is not a note of ' + chord);
        filled++;
    }
    assert.deepStrictEqual([notes.length, tune.size, filled], [126, 37, 89]);
    assert.match(SNG_HTML, /<li><b>The chord fills the gaps\.<\/b> Every other note is a note of the chord named over it, or the open 5th string\.<\/li>/);
    // One note is outside the scale, and the lick says which and where: "the third of A7, in measure 7 only".
    const out = notes.filter(n => !T.SCALES['G major'].includes(T.pitch(n.s, n.f) % 12));
    assert.deepStrictEqual([...new Set(out.map(n => T.NAMES[T.pitch(n.s, n.f) % 12] + ' under ' + over[Math.floor(n.t / 8)] + ' in measure ' + Math.floor(n.t / T.MEASURE)))], ['C♯ under A7 in measure 7']);
    assert.deepStrictEqual(named(RRB).outside, [{ pc: pc('C♯'), why: 'the third of A7, in measure 7 only' }]);
    assert.strictEqual(pc('C♯'), (pc('A') + 4) % 12);
});

test('song break: its chords are the piano part’s, moved from F up to G, and the page’s table and what it says is left out are that reading', () => {
    const over = halves(), left = [];
    assert.deepStrictEqual(PIANO.map(m => m.length), [1, 4, 4, 4, 4, 4, 4, 4, 3], 'the piano part was not read whole');
    assert.strictEqual(over.length, 2 * (2 * (PIANO.length - 1) + 1));
    // One beat of the print is half a measure of the break. The pickup is the last beat of its measure in both.
    const heard = over.map(() => []);
    PIANO.forEach((beats, k) => beats.forEach((beat, b) => { heard[k ? 4 * k - 2 + b : 1] = beat.split(' ').map(toG); }));
    over.forEach((name, h) => {
        const real = heard[h].filter(c => c && c !== '?'), measure = Math.floor(h / 2);
        // With no chord to name, the tab names none at the start and afterwards keeps the name it had.
        if (!real.length) assert.strictEqual(name, h < 2 ? '' : over[h - 1], 'measure ' + measure);
        else assert.ok(real.includes(name), 'measure ' + measure + ' names ' + name + ' where the piano has ' + real.join(' then '));
        heard[h].forEach((c, eighth) => { if (c && c !== name) left.push((c === '?' ? 'a passing chord' : c) + ', measure ' + measure + ' count ' + (2 * (h % 2) + 1 + eighth)); });
    });
    assert.deepStrictEqual(named(RRB).chords, ['', 'G', 'G', 'C', 'G', 'G', 'G', ['D', 'A7'], 'D7', 'G', 'G', 'C', 'C', 'G', ['G', 'D7'], 'G', 'G']);
    // "six chords that last two counts each are left out": each is an eighth note of the print, which the tab would write :4 and speak as held 2 counts.
    assert.match(SNG_HTML, /<li>The tab names one chord for half a measure, so six chords that last two counts each are left out: G7 on count 4 of measures 2 and 10, D7 on count 4 of measure 13, an A chord on count 3 of measure 14, and two passing chords on counts 3 and 4 of measure 15\.<\/li>/);
    assert.deepStrictEqual(left, ['G7, measure 2 count 4', 'G7, measure 10 count 4', 'D7, measure 13 count 4', 'A, measure 14 count 3', 'a passing chord, measure 15 count 3', 'a passing chord, measure 15 count 4']);
    assert.match(SNG_HTML, /<li>Under the two pickup notes, at the start and again in measure 8, the piano has no chord\. The tab names none at the start, and keeps the name D7 to the end of measure 8\. The print's last measure has three beats, because the pickup is its fourth\.<\/li>/);
    assert.deepStrictEqual([over[1], over[16], over[17], heard[1], heard[17], heard[33]], ['', 'D7', 'D7', [''], [''], []]);
    // The table: each measure of the print in F, beat by beat, then the two measures of the break and what is named over them.
    // A dot is tied to the chord before it, so that on a narrow phone no line of a cell starts with one.
    const beat = b => (b === '' ? 'no chord' : b === '? ?' ? 'two passing chords' : b.replace(' ', ', then ')), half = c => (Array.isArray(c) ? c.join(', then ') : c);
    assert.deepStrictEqual(table('song-chords'), PIANO.map((beats, k) => (k
        ? [String(k), beats.map(beat).join('&nbsp;· '), (2 * k - 1) + ' and ' + 2 * k, half(named(RRB).chords[2 * k - 1]) + ' | ' + half(named(RRB).chords[2 * k])]
        : ['Pickup', 'no chord', 'Pickup', 'none'])));
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the notes of its piano part, which is marked “Arr\. H\. F\. P\.” \[2\]<\/li>/);
    assert.match(named(RRB).from, /The chords are read from the piano part printed under that melody \[2\], moved from F up to G\./);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “Red River Valley” were read by eye from the piano part on both scans of the 1927 book, which read the same\. \[2\] The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
    assert.match(SNG_HTML, /<li>Chords are written over the breaks\. Three of the songs and the three fiddle tunes have a piano part in their print and the hymn has four voices, and all seven were read\. The print of “Wayfaring Stranger” has no harmony \[3\], so its chords are from another book's page of the tune\. \[8\]<\/li>/);
    // A name is the chord's notes, not its lowest note, and one beat has the chord without its root: beat 3 of the print's measure 7,
    // read as C2 and C3 in the left hand under C4, A4 and C5. That beat is the first half of measure 14, which the tab names G.
    const third = 'C2 C3 C4 A4 C5'.split(' '), inG = n => T.NAMES[(pc(n[0]) + 2) % 12], names = list => [...new Set(list)].sort(), h = 4 * 7 - 2 + 2;
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. On beat 3 of the print's measure 7 the piano has only A and C, with C lowest, and it is named F here\. In G that is B and D over D, in the first half of measure 14\.<\/li>/);
    assert.deepStrictEqual([names(third.map(n => n[0])), third[0][0], PIANO[7][2], names(third.map(inG)), inG(third[0]), over[h], h / 2], [['A', 'C'], 'C', 'F', ['B', 'D'], 'D', 'G', 14]);
    // The melody tabs still name no chord: the reading is over the break only.
    for (const id of SONG_IDS) assert.ok(named(id).chords.every(c => c === ''), id);
});

test('song break: what it says of its rolls, its chord shapes and what it takes from the Scruggs page is what it plays', () => {
    const l = named(RRB), tune = doubled(), inM = (n, m) => Math.floor(n.t / T.MEASURE) === m;
    const fingers = m => picks(RRB).filter(n => inM(n, m)).map(n => n.by).join(''), roll = id => picks(id).map(n => n.by).join('');
    const places = (m, from, to) => asc([...new Set(T.read(l).notes.filter(n => inM(n, m) && n.t % T.MEASURE >= from && n.t % T.MEASURE < to).map(n => n.s + '.' + n.f))]);
    // "In measures 2, 3, 4, 7, 8 and 13 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody."
    assert.match(l.use, /In measures 2, 3, 4, 7, 8 and 13 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody\./);
    assert.strictEqual(roll('roll-alternating-thumb'), 'titmtitm');
    const alternating = Array.from({ length: 16 }, (_, i) => i + 1).filter(m => fingers(m) === roll('roll-alternating-thumb'));
    assert.deepStrictEqual(alternating, [2, 3, 4, 7, 8, 13]);
    for (const m of alternating) assert.ok(tune.filter(n => inM(n, m)).every(n => picks(RRB).find(b => b.t === n.t && b.s === n.s).by === 't'), 'measure ' + m);
    assert.match(l.use, /and the thumb has the melody\.$/);
    // "In measure 11 the hand goes thumb, index, middle from the second note on, that roll's order, under the long C."
    assert.match(SNG_HTML, /<li><b>A held note leaves room for a forward roll\.<\/b> \[11\] In measure 11 the hand goes thumb, index, middle from the second note on, that roll's order, under the long C\. Under the last G, measure 15 is the forward-reverse roll\.<\/li>/);
    assert.strictEqual(fingers(11).slice(1), roll('roll-forward').slice(0, 7));
    // The long C: the tune's second note of measure 11, held from count 2 to the end of the measure.
    assert.deepStrictEqual(tune.filter(n => inM(n, 11)).map(n => [n.t % T.MEASURE, 2 * n.len, T.NAMES[T.pitch(n.s, n.f) % 12]]), [[0, 4, 'D'], [4, 12, 'C']]);
    // "Under the last G, measure 15 is the forward-reverse roll." It and the closing measure are the Scruggs page's, unchanged, and the tag is a stock phrase.
    assert.match(l.from, /Measure 15 is the Scruggs page’s forward-reverse roll, unchanged\. Measure 16 is the last measure of the tag there, which is a stock phrase written from memory\.$/);
    assert.match(named('tag-stock').from, /^A stock phrase, written from memory\./);
    assert.deepStrictEqual([measure(RRB, 15), measure(RRB, 16)], [named('roll-forward-reverse').tab, measure('tag-stock', 1)]);
    const last = tune[tune.length - 1];
    assert.deepStrictEqual([Math.floor(last.t / T.MEASURE), last.t % T.MEASURE, T.NAMES[T.pitch(last.s, last.f) % 12]], [15, 0, 'G']);
    // "No fill lick is used." Nothing is slurred, and no measure but those two is a measure of a Scruggs page tab.
    assert.match(SNG_HTML, /<li><b>No fill lick is used\.<\/b> Measure 15 is a measure of G with nothing new to sing, which is where <a href="\.\.\/scruggs\/#fills">the Scruggs page<\/a> puts a fill\. The ending, measure 16, is the last measure of that page's tag\.<\/li>/);
    assert.ok(!PAGES.scruggs.filter(x => x.job === 'fill').some(x => l.tab.includes(x.tab)));
    assert.match(file('scruggs/index.html'), /<h2 id="fills-title">Fills over G<\/h2>\s*<p class="small prose">A measure or two of G with nothing to sing: the end of a line, or the last measure of a break\.<\/p>/);
    assert.ok(T.read(l).notes.every(n => 'tim'.includes(n.by)));
    const theirs = new Set(PAGES.scruggs.flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual(l.tab.split(' | ').map((m, i) => (theirs.has(m) ? i : 0)).filter(Boolean), [15, 16]);
    // "Check measures 7 and 8, where the chord shapes go D, A7 as a bar at fret 2, then D7: the 3rd string stays at fret 2 until count 4 of measure 8."
    assert.match(l.ask, /Check measures 7 and 8, where the chord shapes go D, A7 as a bar at fret 2, then D7: the 3rd string stays at fret 2 until count 4 of measure 8\. The A7 is the piano part’s, so check whether you want it\.$/);
    assert.deepStrictEqual([places(7, 0, 8), places(7, 8, 16), places(8, 0, 12), places(8, 12, 16)], [['1.4', '2.3', '3.2', '4.0'], ['1.2', '2.2', '3.2', '5.0'], ['1.0', '2.1', '3.2', '4.0', '5.0'], ['1.0', '3.0']]);
    // D and D7 are the shapes these pages already give.
    assert.match(named('brk-d-chords').use, /D is 3rd string fret 2, 2nd string fret 3, 1st string fret 4, over the open 4th string\./);
    assert.match(named('chords-one-roll').use, /D7 is 3rd string fret 2, 2nd string fret 1\./);
});

// ---- The same song in single-string style -----------------------------------------

const RRS = 'brk-red-river-single';
/** Each note of the tune, the beats until the next one, and what the break plays in them, the note itself first. */
const followed = (id = RRS) => {
    const tune = doubled(), r = T.read(named(id)), next = i => (i + 1 < tune.length ? tune[i + 1].t : r.measures * T.MEASURE);
    return tune.map((n, i) => ({ n, gap: (next(i) - n.t) / 4, line: r.notes.filter(b => b.t >= n.t && b.t < next(i)) }));
};
const place = n => n.s + '.' + n.f, measureOf = n => Math.floor(n.t / T.MEASURE), called = n => T.NAMES[pcOf(n)], high = n => T.pitch(n.s, n.f);

test('song break, single string: every note of the melody tab is in it, on a beat, under the thumb, over the rolled break’s chords', () => {
    const l = named(RRS), r = T.read(l), rolled = named(RRB), tune = doubled();
    assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['single-string', 'break', 'G major', []]);
    for (const n of tune) assert.ok(n.t % 4 === 0 && r.notes.some(b => b.t === n.t && place(b) === place(n) && b.by === 't'), 'the thumb has no ' + place(n) + ' at ' + n.t);
    // The melody tab is the print’s [2], so the break is too. Held to the print itself as well, by pitch.
    for (const p of fromPrint(SONGS[RR], T.MEASURE).notes) assert.ok(sounded(RRS).some(b => b.t === 2 * p.t - T.MEASURE && b.midi === p.midi), 'the print’s note at ' + p.t);
    // "It is as long as the break above and over the same chords, so the table above holds for both."
    assert.deepStrictEqual([l.chords, r.measures], [rolled.chords, T.read(rolled).measures]);
    assert.match(SNG_HTML, /<h2 id="song-break-single-title">The same song in single-string style<\/h2>\s*<p class="small prose">“Red River Valley” again, built on the same melody tab\. It is as long as the break above and over the same chords, so the table above holds for both\.<\/p>\s*<div data-lick="brk-red-river-single"><\/div>/);
    // "The thumb plays the whole tune, whatever string it is on, and the index plays between the beats. The middle finger is used once, in the pinch at the end."
    assert.match(SNG_HTML, /<li><b>The beat decides the finger\.<\/b> Every note of the tune is on a beat, and in this style <a href="\.\.\/single-string\/#right-hand">the beat is the thumb's<\/a>\. So the thumb plays the whole tune, whatever string it is on, and the index plays between the beats\. The middle finger is used once, in the pinch at the end\.<\/li>/);
    assert.deepStrictEqual([...new Set(tune.map(n => n.s))].sort(), [1, 2, 3, 4]);
    const pinch = r.notes.filter(n => n.t === 16 * T.MEASURE + 4), alone = r.notes.filter(n => !pinch.includes(n)), slurs = alone.filter(n => 'hps'.includes(n.by));
    assert.deepStrictEqual([pinch.map(n => n.by).sort().join(''), pinch.includes(r.notes[r.notes.length - 1])], ['imt', true]);
    for (const n of alone) if (!slurs.includes(n)) assert.strictEqual(n.by, n.t % 4 ? 'i' : 't', 'measure ' + measureOf(n));
    assert.match(l.use, /^A pickup and sixteen measures, as long as the rolled break and over the same chords\. The thumb picks every note of the melody, each on a beat and on the string and fret the melody tab has it\. The index picks between the beats, where three notes are hammered on instead\. Measure 9 is measure 1 again, and the four pickup notes come back at the end of measures 4 and 8\.$/);
    assert.deepStrictEqual([slurs.filter(n => n.by === 'h').length, slurs.filter(n => n.by === 'h').every(n => n.t % 4 === 2)], [3, true]);
    const bars = l.tab.split(' | '), pickup = bars[0].replace('r:8 ', '');
    assert.deepStrictEqual([bars[9] === bars[1], pickup.split(' ').length, bars.map((b, m) => (b.endsWith(pickup) ? m : -1)).filter(m => m > 0)], [true, 4, [4, 8]]);
    assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1927 book’s \[2\]\. The chords are the rolled break’s, read from the piano part printed under that melody \[2\] and moved from F up to G\. Measure 16 is the rolled break’s too: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory\.$/);
    assert.deepStrictEqual([bars[16], bars[16]], [measure(RRB, 16), measure('tag-stock', 1)]);
});

test('song break, single string: how a gap in the tune is filled depends on its length, as the page says', () => {
    const tune = followed(), of = beats => tune.filter(x => x.gap === beats), CHORD = { G: 'G B D', C: 'C E G' };
    assert.match(SNG_HTML, /<li><b>How long a note lasts decides what follows it\.<\/b>\s*<ul class="plain">/);
    // Every note is followed by one more, by three more, or is one of the four long ones.
    assert.deepStrictEqual([of(1).length, of(2).length, tune.filter(x => x.gap > 2).map(x => called(x.n) + ' in measure ' + measureOf(x.n))], [24, 9, ['G in measure 3', 'A in measure 7', 'C in measure 11', 'G in measure 15']]);
    assert.ok(of(1).every(x => x.line.length === 2) && of(2).every(x => x.line.length === 4));
    // The length printed for a note says the same as the gap after it: one beat, two, or three and more.
    const longs = tune.filter(x => x.gap > 2);
    assert.ok(of(1).concat(of(2)).every(x => 2 * x.n.len === 4 * x.gap) && longs.every(x => 2 * x.n.len >= 12));
    // The 24 notes one beat long, by what the one note after each does. The four kinds the page names are all there are.
    assert.match(SNG_HTML, /<li>One beat leaves room for one more note\. Most often that is a step on the way to the next one, as in the pickup, or the note above before the tune goes down, as on count 4 of measure 1\. It can be the same note again, as on count 3 of measures 1 and 5\. In measures 13 and 14 it is a jump of a third\.<\/li>/);
    for (const m of [1, 5]) { const x = tune.find(y => y.n.t === m * T.MEASURE + 8); assert.deepStrictEqual([x.gap, ...x.line.map(place)], [1, '2.0', '2.0']); }
    const kinds = { onTheWay: [], above: [], same: [], third: [] };
    for (const x of of(1)) {
        const from = high(x.n), to = high(tune[tune.indexOf(x) + 1].n), by = high(x.line[1]) - from, small = Math.abs(by) < 3;
        const kind = !by ? 'same' : !small ? 'third' : by * (to - from) > 0 && Math.abs(by) < Math.abs(to - from) ? 'onTheWay' : by > 0 && to < from ? 'above' : 'none';
        assert.ok(kinds[kind] && Math.abs(by) <= 4, 'the note after ' + called(x.n) + ' in measure ' + measureOf(x.n) + ' is none of the four kinds');
        kinds[kind].push(measureOf(x.n) + '.' + (x.n.t % T.MEASURE / 4 + 1));
    }
    assert.deepStrictEqual(kinds, { onTheWay: ['0.3', '0.4', '2.4', '3.1', '4.3', '4.4', '5.4', '8.3', '8.4', '10.3', '10.4'], above: ['1.4', '2.3', '6.3', '6.4', '9.4', '11.1'], same: ['1.3', '5.3', '9.3'], third: ['13.3', '13.4', '14.3', '14.4'] });
    // "Most often the line goes up to another note of the chord and turns back": eight of the nine.
    assert.match(SNG_HTML, /<li>Two beats leave room for three\. Most often the line goes up to another note of the chord and turns back: B&nbsp;C&nbsp;D&nbsp;C in measure 1, G&nbsp;B&nbsp;D&nbsp;B in measure 2\.<\/li>/);
    const over = named(RRS).chords.flatMap(c => (Array.isArray(c) ? c : [c, c])), turns = of(2).filter(x => high(x.line[2]) > high(x.n) && high(x.line[3]) < high(x.line[2]) && CHORD[over[Math.floor(x.line[2].t / 8)]].split(' ').includes(called(x.line[2])));
    assert.strictEqual(turns.length, 8);
    for (const [m, names] of [[1, 'B C D C'], [2, 'G B D B']]) assert.strictEqual(turns.find(x => x.n.t === m * T.MEASURE).line.map(called).join(' '), names);
    // "The four long notes get a run that leaves the note and comes back to it": another note first, then the same pitch again.
    assert.match(SNG_HTML, /<li>The four long notes get a run that leaves the note and comes back to it: the G in measure 3, the A in measure 7, the C in measure 11 and the last G, in measure 15\.<\/li>/);
    for (const x of longs) assert.ok(high(x.line[1]) !== high(x.n) && x.line.slice(2).some(n => high(n) === high(x.n)), called(x.n) + ' in measure ' + measureOf(x.n));
    assert.strictEqual(longs[3].n, tune[tune.length - 1].n);
});

test('song break, single string: on a beat with no new note of the tune the thumb plays a note of the chord, and the notes outside the key are where the page says', () => {
    const CHORD = { G: 'G B D', C: 'C E G', D: 'D F♯ A', A7: 'A C♯ E G', D7: 'D F♯ A C', G7: 'G B D F' };
    const l = named(RRS), notes = T.read(l).notes, sung = new Set(doubled().map(n => n.t)), over = l.chords.flatMap(c => (Array.isArray(c) ? c : [c, c])), chordAt = n => over[Math.floor(n.t / 8)];
    let filled = 0;
    for (const n of picks(RRS).filter(x => x.by === 't' && !sung.has(x.t))) {
        // A slide counts as the note it lands on.
        const heard = notes.find(x => x.by === 's' && x.t === n.t + 1) || n;
        assert.ok(CHORD[chordAt(n)].split(' ').includes(called(heard)), called(heard) + ' in measure ' + measureOf(n) + ' is not a note of ' + chordAt(n));
        filled++;
    }
    assert.deepStrictEqual([notes.length, sung.size, filled], [129, 37, 27]);
    assert.match(SNG_HTML, /<li><b>The chords are in the line\.<\/b> On a beat where the tune has no new note, the thumb plays a note of the chord\. In measure 7 the line goes up through C♯, the third of A7, and in measure 8 it comes down through C, the seventh of D7\. The F that ends measure 2 is from the G7 the piano part has there, which the tab does not name\. It falls a half step to the tune's E, the third of C\.<\/li>/);
    // Up through C♯ over A7, then down through C over D7, to the tune's next note.
    const turn = notes.filter(n => n.t >= 7 * T.MEASURE + 8 && n.t <= 8 * T.MEASURE + 8);
    assert.deepStrictEqual([turn.map(called).join(' '), chordAt(turn[2]), chordAt(turn[5]), pc('C♯'), pc('C')], ['A B C♯ E D C A F♯ D', 'A7', 'D7', (pc('A') + 4) % 12, (pc('D') + 10) % 12]);
    assert.ok(high(turn[0]) < high(turn[2]) && high(turn[2]) < high(turn[3]) && high(turn[4]) > high(turn[5]) && high(turn[5]) > high(turn[6]) && sung.has(turn[8].t));
    // The F: on count 4 of measure 2, where the piano part has F7 in the print's key on the second half of its beat, and no name in the tab.
    const f = notes.filter(n => measureOf(n) === 2).pop(), e = notes.find(n => n.t === 3 * T.MEASURE);
    assert.deepStrictEqual([called(f), f.t % T.MEASURE, toG(PIANO[1][3].split(' ')[1]), chordAt(f), CHORD.G7.includes('F'), pc('F')], ['F', 14, 'G7', 'G', true, (pc('G') + 10) % 12]);
    assert.deepStrictEqual([high(f) - high(e), called(e), sung.has(e.t), chordAt(e), pc('E')], [1, 'E', true, 'C', (pc('C') + 4) % 12]);
    // Every note outside the key, and where. The lick names each one.
    const out = notes.filter(n => !T.SCALES['G major'].includes(pcOf(n)));
    assert.deepStrictEqual(out.map(n => called(n) + ' ' + measureOf(n)), ['F 2', 'B♭ 4', 'C♯ 7', 'B♭ 10']);
    assert.deepStrictEqual(l.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['C♯, the third of A7, in measure 7 only', 'F, the seventh of a G7 the piano part has there, in measure 2 only', 'B♭, the blue third, a fret below the B it leans on']);
    for (const n of out.filter(x => called(x) === 'B♭')) assert.strictEqual(high(notes[notes.indexOf(n) + 1]) - high(n), 1, 'the B♭ in measure ' + measureOf(n) + ' does not lean on a B');
});

test('song break, single string: what it says of its two hands and its ending is what it plays', () => {
    const l = named(RRS), notes = T.read(l).notes, picked = picks(RRS), bars = l.tab.split(' | '), from = (a, b) => notes.filter(n => n.t >= a && n.t < b), M = T.MEASURE;
    // The index straight after the thumb, onto a lower string: three times, each from the 3rd to the 4th.
    const back = picked.filter((n, i) => i && n.by === 'i' && picked[i - 1].by === 't' && n.t - picked[i - 1].t === 2 && n.s > picked[i - 1].s).map(n => 'measure ' + measureOf(n) + ' count ' + (Math.floor(n.t % M / 4) + 1) + ', ' + picked[picked.indexOf(n) - 1].s + ' to ' + n.s);
    assert.deepStrictEqual(back, ['measure 2 count 4, 3 to 4', 'measure 8 count 2, 3 to 4', 'measure 14 count 4, 3 to 4']);
    assert.match(SNG_HTML, /<li><b>The picking hand<\/b> stays on one string where it can: measure 5 never leaves the 2nd\. After a thumb note the index picks the same string or a higher one, all but three times\. At the end of measures 2 and 14 and on count 2 of measure 8 it goes back from the 3rd string to the 4th, a crossing <a href="\.\.\/single-string\/#right-hand">the single-string page<\/a> has a drill for\.<\/li>/);
    assert.deepStrictEqual([...new Set(from(5 * M, 6 * M).map(n => n.s))], [2]);
    // The drill: the tab whose own words are about that crossing, in the section the link goes to.
    const drill = picks('ss-three-a-string'), cross = drill.findIndex((n, i) => i && n.by === 'i' && drill[i - 1].by === 't' && n.s > drill[i - 1].s);
    assert.ok(cross > 0 && /it picks that lower string straight after the thumb picked a higher one\. That crossing does not come naturally to the hand, and is worth practising on its own\./.test(named('ss-three-a-string').use));
    assert.match(/<section class="card" id="right-hand"[\s\S]*?<\/section>/.exec(file('single-string/index.html'))[0], /data-lick="ss-three-a-string"/);
    // "Mostly in open position": the single-string page's words for it are open and fretted strings mixed, in the first five frets.
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> is mostly in open position\. From count 3 of measure 11 to the end of measure 12 it is in <a href="\.\.\/single-string\/#positions">the closed one<\/a>, frets 2 to 5, where C is the 3rd string at fret 5 and the low G is the 4th string at fret 5\. Measure 4 starts there too\. Four notes are not picked: the E after the open 1st string, in measures 6, 11 and 15, is hammered on, and the B that starts measure 4 is slid into from a fret below\.<\/li>/);
    assert.match(file('single-string/index.html'), /is in open position: open and fretted strings mixed, in the first five frets\. In closed position every note is fretted,/);
    assert.deepStrictEqual([Math.max(...notes.map(n => n.f)), bars.map((b, m) => (/\.0/.test(b) ? 0 : m)).filter(Boolean)], [5, [12]]);
    const closed = from(11 * M + 8, 13 * M), box = n => n.f >= 2 && n.f <= 5, after = notes.find(n => n.t === 13 * M);
    assert.deepStrictEqual([closed.length, closed.every(box), after.f], [12, true, 0]);
    assert.deepStrictEqual([...new Set(closed.filter(n => 'CG'.includes(called(n))).map(place))], ['1.5', '3.5', '4.5']);
    assert.ok(high({ s: 4, f: 5 }) < high({ s: 1, f: 5 }) && called({ s: 3, f: 5 }) === 'C');
    assert.deepStrictEqual(from(4 * M, 5 * M).slice(0, 6).map(n => box(n)), [true, true, true, true, true, false]);
    // Four notes the picking hand leaves alone, each after the note the text says.
    assert.deepStrictEqual(notes.filter(n => 'hps'.includes(n.by)).map(n => [measureOf(n), n.by, place(notes[notes.indexOf(n) - 1]), place(n), called(n)]), [[4, 's', '3.3', '3.4', 'B'], [6, 'h', '1.0', '1.2', 'E'], [11, 'h', '1.0', '1.2', 'E'], [15, 'h', '1.0', '1.2', 'E']]);
    assert.strictEqual(from(4 * M, 5 * M)[0].by + from(4 * M, 5 * M)[1].by, 'ts');
    assert.match(l.ask, /^Listen for whether the song can still be heard through the line\. Say whether you like four sounds: the F that ends measure 2, the slide into B that starts measure 4, the C♯ in measure 7 and the B♭ in measure 10\. Check the index where it goes back to the 4th string straight after the thumb has picked the 3rd: at the end of measures 2 and 14, and on count 2 of measure 8\. From count 3 of measure 11 to the end of measure 12 every note is at frets 2 to 5: check that a finger to a fret works there\.$/);
    // The ending: up an octave and back, then the rolled break's last measure, whose rest is as long as either pickup.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 15 goes from the last G up to the G an octave higher and back\. <a href="\.\.\/single-string\/#fills">The G run<\/a> starts on the same note and can go there instead\. Measure 16 is the one the break above ends on\. Its last two beats are a rest, which is where the pickup goes when you play the song again, in any of the three styles\.<\/li>/);
    const end = from(15 * M, 17 * M), top = Math.max(...end.filter(n => measureOf(n) === 15).map(high));
    assert.deepStrictEqual([place(end[0]), top - high(end[0]), place(end.find(n => n.t === 16 * M)), bars[16]], ['3.0', 12, '3.0', measure(RRB, 16)]);
    // The G run in its place: it keeps the tune's last note, passes every rule, and with the last measure it is the single-string page's own tag.
    const run = named('ss-g-run'), swapped = Object.assign({}, l, { tab: bars.map((b, m) => (m === 15 ? run.tab : b)).join(' | ') });
    assert.deepStrictEqual([T.check(swapped), T.read(run).measures, place(T.read(run).notes[0]), named('ss-tag').tab], [[], 1, '3.0', run.tab + ' | ' + bars[16]]);
    assert.match(/<section class="card" id="fills"[\s\S]*?<\/section>/.exec(file('single-string/index.html'))[0], /data-lick="ss-g-run"/);
    assert.deepStrictEqual(T.read(l).rests.filter(x => x.t >= 16 * M), [{ t: 16 * M + 8, len: 8 }]);
    for (const id of [RRS, RRB]) assert.strictEqual(T.read(named(id)).notes[0].t, 8, id);
});

// ---- The same song in melodic style -----------------------------------------------

const RRM = 'brk-red-river-melodic';

test('song break, melodic: every note of the melody tab is in it, picked on a beat at its pitch, over the rolled break’s chords, and only A and C change string', () => {
    const l = named(RRM), r = T.read(l), tune = doubled(), at = n => picks(RRM).find(b => b.t === n.t && high(b) === high(n));
    assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['melodic', 'break', 'G major', []]);
    for (const n of tune) assert.ok(n.t % 4 === 0 && at(n), 'no ' + called(n) + ' is picked at ' + n.t);
    // The melody tab is the print’s [2], so the break is too. Held to the print itself as well, by pitch.
    for (const p of fromPrint(SONGS[RR], T.MEASURE).notes) assert.ok(sounded(RRM).some(b => b.t === 2 * p.t - T.MEASURE && b.midi === p.midi), 'the print’s note at ' + p.t);
    // "It is as long as the two breaks above and over the same chords, so the table of chords holds for all three."
    for (const id of [RRB, RRS]) assert.deepStrictEqual([l.chords, r.measures], [named(id).chords, T.read(named(id)).measures], id);
    assert.match(SNG_HTML, /<h2 id="song-break-melodic-title">The same song in melodic style<\/h2>\s*<p class="small prose">“Red River Valley” a third time, built on the same melody tab\. It is as long as the two breaks above and over the same chords, so the table of chords holds for all three\.<\/p>\s*<div data-lick="brk-red-river-melodic"><\/div>/);
    // "Two notes of the tune move": every A and every C, each to the next lower string. The rest stays where the melody tab has it.
    assert.match(SNG_HTML, /<li><b>Two notes of the tune move\.<\/b> A is the 4th string at fret 7 here and C is the 3rd string at fret 5, the places <a href="\.\.\/melodic\/">the scale at the top of the melodic page<\/a> has for them\. Each is one string lower than in the melody tab and sounds the same\. The rest of the tune stays where it was\.<\/li>/);
    const moved = tune.filter(n => place(at(n)) !== place(n));
    assert.deepStrictEqual([...new Set(moved.map(n => called(n) + ' ' + place(n) + ' to ' + place(at(n))))].sort(), ['A 3.2 to 4.7', 'C 2.1 to 3.5']);
    assert.deepStrictEqual([moved.length, tune.filter(n => ['A', 'C'].includes(called(n))).length, tune.length], [10, 10, 37]);
    const top = /data-lick="([a-z-]+)"/.exec(file('melodic/index.html'))[1], places = id => new Set(picks(id).map(place));
    assert.strictEqual(top, 'mel-scale-g');
    for (const n of moved) assert.ok(places(top).has(place(at(n))), 'the melodic page’s scale has no ' + place(at(n)));
    assert.match(l.use, /^A pickup and sixteen measures, as long as the two breaks above and over the same chords\. Every note of the melody is on a beat, at the pitch the melody tab has\. Every A and C of it is on the next lower string, further up the neck\. No string is picked twice in a row\. Measure 9 is measure 1 again, and the four pickup notes come back at the end of measures 4 and 8\.$/);
    const bars = l.tab.split(' | '), pickup = bars[0].replace('r:8 ', '');
    assert.deepStrictEqual([bars[9] === bars[1], T.read({ ...l, tab: pickup + ' r:8', chords: [''] }).notes.length, bars.map((b, m) => (b.endsWith(pickup) ? m : -1)).filter(m => m > 0)], [true, 4, [4, 8]]);
    // Where its notes come from: the melodic page’s scale from fret 4 up, the breaks page’s D scale for the C♯, and the rolled break’s last measure.
    assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1927 book’s \[2\]\. The chords are the rolled break’s, read from the piano part printed under that melody \[2\] and moved from F up to G\. From fret 4 up, each note is where the melodic page’s G scale has it, and the C♯ is where the D scale on the page on building a break has it\. Measure 16 has the notes of the rolled break’s: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory\.$/);
    const known = new Set([...places('mel-scale-g'), ...places('mel-below')]), up = r.notes.filter(n => n.f >= 4);
    assert.deepStrictEqual([up.length > 40, [...new Set(up.filter(n => !known.has(place(n))).map(n => called(n) + ' ' + place(n)))], places('brk-d-scale').has('3.6')], [true, ['C♯ 3.6'], true]);
    const last = id => T.read(named(id)).notes.filter(n => n.t >= 16 * T.MEASURE).map(n => [n.t, place(n), n.len].join(' ')).sort();
    for (const id of [RRB, RRS]) assert.deepStrictEqual(last(RRM), last(id), id);
});

test('song break, melodic: how a gap in the tune is filled depends on its length, as the page says', () => {
    const tune = followed(RRM), of = beats => tune.filter(x => x.gap === beats), then = x => tune[tune.indexOf(x) + 1].n, open = n => place(n) === '1.0', G = T.SCALES['G major'];
    assert.match(SNG_HTML, /<li><b>How long a note lasts decides what follows it,<\/b> as in the break above\.\s*<ul class="plain">/);
    // As in the break above: the same notes have the same gaps after them, and as many notes go into each.
    assert.deepStrictEqual(tune.map(x => [x.n.t, x.gap]), followed(RRS).map(x => [x.n.t, x.gap]));
    assert.deepStrictEqual([of(1).length, of(2).length, of(1).every(x => x.line.length === 2), of(2).every(x => x.line.length === 4)], [24, 9, true, true]);
    // Where the tune goes up, most often a scale note between the two. Where it goes down, most often the open 1st string.
    assert.match(SNG_HTML, /<li>One beat leaves room for one more note\. Where the tune goes up, that is most often a scale note in between: G&nbsp;A&nbsp;B from the pickup into measure 1\. Where it goes down, it is most often the open 1st string: B&nbsp;D&nbsp;A&nbsp;D&nbsp;G from measure 1 into measure 2\.<\/li>/);
    const up = of(1).filter(x => high(then(x)) > high(x.n)), down = of(1).filter(x => high(then(x)) < high(x.n));
    const between = up.filter(x => high(x.line[1]) > high(x.n) && high(x.line[1]) < high(then(x)) && G.includes(pcOf(x.line[1])));
    assert.deepStrictEqual([up.length, between.length, down.length, down.filter(x => open(x.line[1])).length], [12, 8, 10, 8]);
    const from = (t, k) => { const all = T.read(named(RRM)).notes, i = all.findIndex(n => n.t === t); return all.slice(i, i + k); };
    assert.deepStrictEqual([from(12, 3).map(called).join(' '), from(T.MEASURE + 8, 5).map(called).join(' '), from(T.MEASURE + 8, 5).filter(open).length], ['G A B', 'B D A D G', 2]);
    // "Most often the line starts up the scale": seven of the nine go to the very next note of the scale.
    assert.match(SNG_HTML, /<li>Two beats leave room for three\. Most often the line starts up the scale: B&nbsp;C&nbsp;D&nbsp;C in measure 1, G&nbsp;A&nbsp;B&nbsp;D in measure 2\.<\/li>/);
    const next = p => nearest(p, 1, m => G.includes(m % 12)), climbs = of(2).filter(x => high(x.line[1]) === next(high(x.n)));
    assert.deepStrictEqual([climbs.length, of(2).filter(x => !climbs.includes(x)).map(x => called(x.n) + ' ' + measureOf(x.n))], [7, ['E 12', 'D 13']]);
    for (const [m, names] of [[1, 'B C D C'], [2, 'G A B D']]) assert.strictEqual(climbs.find(x => x.n.t === m * T.MEASURE).line.map(called).join(' '), names);
    // The four long notes: each run's highest note is the open 5th string, and it comes down from there.
    assert.match(SNG_HTML, /<li>The four long notes get a run that goes as high as the open 5th string and comes back down: the G in measure 3, the A in measure 7, the C in measure 11 and the last G, in measure 15\.<\/li>/);
    const longs = tune.filter(x => x.gap > 2);
    assert.deepStrictEqual(longs.map(x => called(x.n) + ' ' + measureOf(x.n)), ['G 3', 'A 7', 'C 11', 'G 15']);
    for (const x of longs) {
        const run = x.line.filter(n => n.t < 16 * T.MEASURE), peak = run.findIndex(n => place(n) === '5.0');
        assert.ok(peak > 0 && run.every(n => high(n) <= high(run[peak])) && high(run[run.length - 1]) < high(run[peak]), called(x.n) + ' in measure ' + measureOf(x.n));
    }
});

test('song break, melodic: on a beat with no new note of the tune the line has a note of the chord, and its one note outside the key is the A7’s C♯', () => {
    const CHORD = { G: 'G B D', C: 'C E G', D: 'D F♯ A', A7: 'A C♯ E G', D7: 'D F♯ A C' };
    const l = named(RRM), notes = T.read(l).notes, sung = new Set(doubled().map(n => n.t)), over = l.chords.flatMap(c => (Array.isArray(c) ? c : [c, c])), chordAt = n => over[Math.floor(n.t / 8)];
    const filled = notes.filter(n => n.t % 4 === 0 && !sung.has(n.t));
    for (const n of filled) assert.ok(CHORD[chordAt(n)].split(' ').includes(called(n)), called(n) + ' in measure ' + measureOf(n) + ' is not a note of ' + chordAt(n));
    assert.deepStrictEqual([notes.length, sung.size, filled.length], [128, 37, 29]);
    assert.match(SNG_HTML, /<li><b>The chords are in the line\.<\/b> On a beat where the tune has no new note, the line has a note of the chord\. In measure 7 it goes down to F♯, the third of D, and then up from C♯, the third of A7\. In measure 8 it comes down through C, the seventh of D7\. Measure 14 ends A&nbsp;C&nbsp;A&nbsp;F♯, all of them notes of D7\.<\/li>/);
    const turn = notes.filter(n => n.t >= 7 * T.MEASURE && n.t <= 8 * T.MEASURE + 8), h = turn.map(high);
    assert.deepStrictEqual([turn.map(called).join(' '), chordAt(turn[2]), chordAt(turn[4]), chordAt(turn[11])], ['A G F♯ D C♯ D E G F♯ E D C D', 'D', 'A7', 'D7']);
    assert.deepStrictEqual([pc('F♯'), pc('C♯'), pc('C')], [(pc('D') + 4) % 12, (pc('A') + 4) % 12, (pc('D') + 10) % 12]);
    assert.ok(h[0] > h[1] && h[1] > h[2] && [4, 5, 6].every(i => h[i] < h[i + 1]) && [7, 8, 9, 10, 11].every(i => h[i] > h[i + 1]) && sung.has(turn[12].t));
    const close = notes.filter(n => measureOf(n) === 14).slice(-4);
    assert.deepStrictEqual([close.map(called).join(' '), [...new Set(close.map(chordAt))], close.every(n => CHORD.D7.split(' ').includes(called(n)))], ['A C A F♯', ['D7'], true]);
    const out = notes.filter(n => !T.SCALES['G major'].includes(pcOf(n)));
    assert.deepStrictEqual([out.map(n => called(n) + ' ' + measureOf(n)), l.outside.map(o => T.NAMES[o.pc] + ', ' + o.why)], [['C♯ 7'], ['C♯, the third of A7, in measure 7 only']]);
    // What Kyle is asked to listen for: every F♯ over a C chord, the C♯, and the four notes that end measure 14.
    assert.deepStrictEqual(notes.filter(n => called(n) === 'F♯' && chordAt(n) === 'C').map(measureOf), [3, 11]);
    assert.match(l.ask, /^Listen for whether the song can still be heard through the line\. Say whether you like three sounds: the F♯ over the C chord in measures 3 and 11, the C♯ in measure 7, and the A, C, A, F♯ that ends measure 14\. Check by hand the hammer-on from the open 4th string to fret 4 in the pickup, the pull-off from fret 7 to fret 4 that ends measure 14, with the little finger on the A, and the move to the first two frets and back in measures 3 and 12\.$/);
    assert.deepStrictEqual(notes.filter(n => 'hps'.includes(n.by)).map(n => [measureOf(n), n.by, place(notes[notes.indexOf(n) - 1]), place(n)].join(' ')), ['0 h 4.0 4.4', '4 h 4.0 4.4', '8 h 4.0 4.4', '14 p 4.7 4.4']);
});

test('song break, melodic: what it says of the low notes, its two hands and its ending is what it plays', () => {
    const l = named(RRM), notes = T.read(l).notes, picked = picks(RRM), M = T.MEASURE, mel = file('melodic/index.html'), from = (a, b) => notes.filter(n => n.t >= a && n.t < b);
    // Under the open 3rd string: no other string has a D, an E or an F♯ there.
    assert.match(SNG_HTML, /<li><b>The low D and E\.<\/b> The next note of the scale is on the same string, the 4th: there is <a href="\.\.\/melodic\/#scale">no lower string<\/a> to take it\. This style rarely picks a string twice in a row, so in the pickup F♯ is hammered on after the D\. After the low E in measures 3 and 12, and the low D in measure 13, the line goes to notes of the chord\.<\/li>/);
    assert.ok([1, 2, 3, 5].every(s => T.pitch(s, 0) > T.pitch(4, 4)));
    assert.match(/<section class="card" id="scale"[\s\S]*?<\/section>/.exec(mel)[0], /Lower than that F♯, the E and the D are on the 4th string as well, and no lower string is left to take one of them\./);
    assert.match(mel, /A string is rarely picked twice in a row\. \[1\] \[6\] One lesson puts it as almost never, unless a hammer-on is used\. \[5\]/);
    const low = followed(RRM).filter(x => high(x.n) < T.pitch(3, 0)), CHORD = { G: 'G B D', C: 'C E G' };
    assert.deepStrictEqual(low.map(x => called(x.n) + ' ' + measureOf(x.n) + ': ' + x.line.slice(1).map(n => (n.by === 'h' ? 'h' : '') + called(n)).join(' ')), ['D 0: hF♯', 'E 3: C', 'D 4: hF♯', 'D 8: hF♯', 'E 12: C G E', 'D 13: B D B']);
    for (const x of low.filter(y => [3, 12, 13].includes(measureOf(y.n)))) assert.ok(x.line.every(n => CHORD[l.chords[measureOf(n)]].split(' ').includes(called(n))));
    // The picking hand: no string twice running anywhere, no finger twice running before the last measure, and which strings are whose.
    assert.match(SNG_HTML, /<li><b>The picking hand<\/b> never picks one string twice in a row, and uses no finger twice in a row before the last measure\. The middle finger has the 1st string, the index the 2nd, and the thumb the 4th and 5th\. The thumb and index share the 3rd\.<\/li>/);
    const twice = key => picked.filter((n, i) => i && picked[i - 1].t < n.t && picked[i - 1][key] === n[key]);
    assert.deepStrictEqual([twice('s').length, twice('by').filter(n => n.t < 16 * M).length], [0, 0]);
    assert.deepStrictEqual([1, 2, 3, 4, 5].map(s => [...new Set(picked.filter(n => n.s === s).map(n => n.by))].sort().join('')), ['m', 'i', 'it', 't', 't']);
    // The fretting hand: frets 4 to 7 but for the two low E's and the chord around them, and what gives it time to move.
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> is at frets 4 to 7, with <a href="\.\.\/melodic\/#right-hand">the melodic page's fingers<\/a>\. They include none for the low F♯ or the C♯\. This page's suggestion is one finger to a fret there: the index for F♯, the middle finger for a C beside it, the ring finger for C♯ and the little finger for A, the same reach as in <a href="\.\.\/melodic\/#scale">“Up to A on the 1st string\.”<\/a> The hand leaves those frets twice, for the low E in measures 3 and 12, and at least two open notes cover each move\.<\/li>/);
    const fretted = notes.filter(n => n.f), nut = fretted.filter(n => n.f < 4);
    assert.ok(fretted.every(n => n.f <= 7));
    assert.deepStrictEqual(nut.map(n => measureOf(n) + ' ' + called(n) + ' ' + place(n)), ['3 E 4.2', '3 C 2.1', '12 E 4.2', '12 C 2.1', '12 E 1.2']);
    const moves = fretted.filter((n, i) => i && (n.f < 4) !== (fretted[i - 1].f < 4)).map(n => notes.indexOf(n) - notes.indexOf(fretted[fretted.indexOf(n) - 1]) - 1);
    assert.deepStrictEqual([moves.length, Math.min(...moves)], [4, 2]);
    // The melodic page names a finger for each fretted note of its scale, and for no other: not the low F♯, and it has no C♯.
    const fingers = /The fretting fingers the method's author gives for the scale: ([^[]*)\. \[3\]/.exec(/<section class="card" id="right-hand"[\s\S]*?<\/section>/.exec(mel)[0])[1];
    const given = [...fingers.matchAll(/the ([1-5])(?:st|nd|rd|th) string at fret (\d+)/g)].map(m => m[1] + '.' + m[2]);
    assert.deepStrictEqual([given.sort(), [...new Set(fretted.filter(n => n.f >= 4 && !given.includes(place(n))).map(n => called(n) + ' ' + place(n)))].sort()], [['1.4', '2.5', '3.5', '4.7'], ['C♯ 3.6', 'F♯ 4.4']]);
    // One finger to a fret from fret 4: F♯ under the index, C under the middle finger, C♯ under the ring finger, A under the little finger.
    const FINGER = ['index', 'middle', 'ring', 'little'], reach = named('mel-top-turn');
    assert.deepStrictEqual(['4.4', '3.5', '3.6', '4.7'].map(p => FINGER[Number(p.split('.')[1]) - 4]), ['index', 'middle', 'ring', 'little']);
    // "A C beside it": the C in measure 14 has an A on either side, and the second of them is pulled off to the low F♯.
    assert.match(l.tab.split(' | ')[14], / t4\.7 i3\.5 t4\.7 p4\.4$/);
    // The reach from fret 4 to fret 7 is the one that lick has.
    assert.deepStrictEqual([reach.title, picks(reach.id).filter(n => n.s === 1 && n.f).map(n => n.f)], ['Up to A on the 1st string', [4, 7, 4]]);
    assert.match(reach.ask, /^The method frets the A with the little finger \[4\]\. Check the reach from fret 4\.$/);
    assert.match(/<section class="card" id="scale"[\s\S]*?<\/section>/.exec(mel)[0], /data-lick="mel-top-turn"/);
    // The ending.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 15 goes up to the high G and comes down to the G it started from, the first note of measure 16\. That measure is the one the two breaks above end on, with the index on the open 3rd string and not the thumb, which has just picked the A\.<\/li>/);
    const end = from(15 * M, 16 * M), g = notes.find(n => n.t === 16 * M), peak = end.findIndex(n => place(n) === '5.0');
    assert.deepStrictEqual([place(end[0]), place(g), g.by, end.slice(peak).concat(g).map(called).join(' ')], ['3.0', '3.0', 'i', 'G E D C B A G']);
    assert.ok(end.slice(peak).concat(g).every((n, i, all) => !i || high(n) < high(all[i - 1])));
    const before = end[end.length - 1];
    assert.deepStrictEqual([before.by, called(before)], ['t', 'A']);
    for (const id of [RRB, RRS]) assert.strictEqual(picks(id).find(n => n.t === 16 * M).by, 't', id);
    // "Its last two beats are a rest, which is where the pickup goes when you play the song again, in any of the three styles."
    assert.strictEqual(notes[0].t, 8);
});

test('song break: the pages say which songs have a break and which do not', () => {
    // A song has a break when a tab filed as a break carries its name.
    const songs = [...new Set(SONG_IDS.map(id => named(id).title.split(' · ')[0]))], broken = songs.filter(s => SNG.some(l => l.job === 'break' && l.title.startsWith(s + ' · ')));
    assert.deepStrictEqual([songs.filter(s => !broken.includes(s)), broken], [[], ['Oh! Susanna', 'Red River Valley', 'Wayfaring Stranger', 'I’ll Twine ’Mid the Ringlets', 'Will the Circle Be Unbroken', 'Devil’s Dream', 'Arkansas Traveler', 'Sailor’s Hornpipe']]);
    const breaks = SNG.filter(l => songs.some(s => l.title.startsWith(s + ' · ')) && l.job === 'break');
    assert.deepStrictEqual(breaks.map(l => l.title), ['Red River Valley · a break, rolled', 'Red River Valley · a break, single string', 'Red River Valley · a break, melodic', 'Oh! Susanna · the verse, rolled', 'Oh! Susanna · the chorus, rolled',
        'Oh! Susanna · the verse, single string', 'Oh! Susanna · the chorus, single string', 'Oh! Susanna · the verse, melodic', 'Oh! Susanna · the chorus, melodic',
        'I’ll Twine ’Mid the Ringlets · the first eight measures, rolled', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, rolled',
        'I’ll Twine ’Mid the Ringlets · the first eight measures, single string', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, single string',
        'I’ll Twine ’Mid the Ringlets · the first eight measures, melodic', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, melodic',
        'Wayfaring Stranger · the first part, rolled', 'Wayfaring Stranger · the second part, rolled', 'Wayfaring Stranger · the first part, single string', 'Wayfaring Stranger · the second part, single string',
        'Wayfaring Stranger · the first part, melodic', 'Wayfaring Stranger · the second part, melodic', 'Will the Circle Be Unbroken · the verse, rolled', 'Will the Circle Be Unbroken · the chorus, rolled',
        'Will the Circle Be Unbroken · the verse, single string', 'Will the Circle Be Unbroken · the chorus, single string',
        'Will the Circle Be Unbroken · the verse, melodic', 'Will the Circle Be Unbroken · the chorus, melodic', 'Devil’s Dream · the first part, rolled', 'Devil’s Dream · the second part, rolled',
        'Devil’s Dream · the first part, single string', 'Devil’s Dream · the second part, single string', 'Devil’s Dream · the first part, melodic', 'Devil’s Dream · the second part, melodic', 'Arkansas Traveler · the first part, rolled', 'Arkansas Traveler · the second part, rolled', 'Arkansas Traveler · the first part, single string', 'Arkansas Traveler · the second part, single string', 'Arkansas Traveler · the first part, melodic', 'Arkansas Traveler · the second part, melodic', 'Sailor’s Hornpipe · the first part, rolled', 'Sailor’s Hornpipe · the second part, rolled', 'Sailor’s Hornpipe · the first part, single string', 'Sailor’s Hornpipe · the second part, single string', 'Sailor’s Hornpipe · the first part, melodic', 'Sailor’s Hornpipe · the second part, melodic']);
    // All five songs and all three fiddle tunes in all three styles: what the front page says the page has, on its card and in its practice order.
    assert.strictEqual(broken.length, 8);
    assert.match(file('index.html'), /<p class="small">One old fiddle tune from its bare melody to a break in each style, then one break that uses all three\. What to play when you do not know the melody, and other keys: with a capo, C and D without one, and minor\.<\/p>/);
    assert.match(file('index.html'), /<a href="songs\/">\s*<p class="eyebrow">eight old tunes · three styles<\/p>\s*<h2>Breaks on Five Songs and Three Fiddle Tunes<\/h2>\s*<p class="small">“Red River Valley,” “Oh! Susanna,” “I'll Twine 'Mid the Ringlets,” “Wayfaring Stranger,” “Will the Circle Be Unbroken” and three fiddle tunes, “Devil's Dream,” “Arkansas Traveler” and “Sailor's Hornpipe\.” Each is from an old print, starts from its bare melody and has a break in all three styles\.<\/p>/);
    assert.match(file('index.html'), /<li><b>Five songs, the same way<\/b>, on <a href="songs\/">the songs page<\/a>: each as its bare melody, then a break on it in each style\. After them come three fiddle tunes, “Devil's Dream,” “Arkansas Traveler” and “Sailor's Hornpipe,” the same way\.<\/li>/);
    for (const s of broken) assert.deepStrictEqual([...new Set(breaks.filter(l => l.title.startsWith(s + ' · ')).map(l => l.style))], ['scruggs', 'single-string', 'melodic'], s);
    assert.deepStrictEqual(breaks.filter(l => l.style !== 'scruggs').map(l => [l.id, l.style]), [[RRS, 'single-string'], [RRM, 'melodic'], [SUS_SINGLE.verse[1], 'single-string'], [SUS_SINGLE.chorus[1], 'single-string'], [SUS_MELODIC.verse[1], 'melodic'], [SUS_MELODIC.chorus[1], 'melodic'], [RING_SINGLE.first[1], 'single-string'], [RING_SINGLE.second[1], 'single-string'], [RING_MELODIC.first[1], 'melodic'], [RING_MELODIC.second[1], 'melodic'], [WAY_SINGLE.first[1], 'single-string'], [WAY_SINGLE.second[1], 'single-string'], [WAY_MELODIC.first[1], 'melodic'], [WAY_MELODIC.second[1], 'melodic'], [CIRCLE_SINGLE.verse[1], 'single-string'], [CIRCLE_SINGLE.chorus[1], 'single-string'], [CIRCLE_MELODIC.verse[1], 'melodic'], [CIRCLE_MELODIC.chorus[1], 'melodic'], [DREAM_SINGLE.first[1], 'single-string'], [DREAM_SINGLE.second[1], 'single-string'], [DREAM_MELODIC.first[1], 'melodic'], [DREAM_MELODIC.second[1], 'melodic'], [ARKANSAS_SINGLE.first[1], 'single-string'], [ARKANSAS_SINGLE.second[1], 'single-string'], [ARKANSAS_MELODIC.first[1], 'melodic'], [ARKANSAS_MELODIC.second[1], 'melodic'], [HORNPIPE_SINGLE.first[1], 'single-string'], [HORNPIPE_SINGLE.second[1], 'single-string'], [HORNPIPE_MELODIC.first[1], 'melodic'], [HORNPIPE_MELODIC.second[1], 'melodic']]);
    assert.match(SNG_HTML, /<p class="small prose">“Red River Valley” in Scruggs style, built on the melody tab in the section above\. Its chords are read from the piano part of the 1927 print\. \[2\]<\/p>\s*<div data-lick="brk-red-river-break"><\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“Oh! Susanna” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the piano part of the 1848 print\. \[1\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-susanna-verse-break"><\/div>\s*<div data-lick="brk-susanna-chorus-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“I'll Twine 'Mid the Ringlets” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the piano part of the 1888 printing\. \[4\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-ringlets-a-break"><\/div>\s*<div data-lick="brk-ringlets-b-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">Eight melodies as old prints give them, with no chord written over them\. A break on each is in <a href="#song-break">the sections after this one<\/a>\.<\/p>/);
    assert.match(SNG_HTML, /<p class="small prose">“Sailor's Hornpipe” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the piano part of the 1918 book\. \[14\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-hornpipe-a-break"><\/div>\s*<div data-lick="brk-hornpipe-b-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“Arkansas Traveler” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the piano part of the 1859 sheet\. \[17\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-arkansas-a-break"><\/div>\s*<div data-lick="brk-arkansas-b-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“Devil's Dream” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the piano part of the 1918 print\. \[14\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-devils-dream-a-break"><\/div>\s*<div data-lick="brk-devils-dream-b-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“Will the Circle Be Unbroken” in Scruggs style, built on its two melody tabs, with a measure for each of theirs\. Its chords are read from the hymn's own four voices\. \[12\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-circle-verse-break"><\/div>\s*<div data-lick="brk-circle-chorus-break"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<p class="small prose">“Wayfaring Stranger” in Scruggs style, built on its two melody tabs\. The 1896 print has no chords \[3\], so these are read from “Going Home,” another version of the tune, in a hymn book copyrighted in 1902\. \[8\]<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-wayfaring-a-break"><\/div>\s*<div data-lick="brk-wayfaring-b-break"><\/div>\s*<\/div>/);
    // Each section ends by pointing to the next style, but the last of each song, which has nothing left to say.
    assert.match(SNG_HTML, /<p class="small prose">This song in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="song-break-single" aria-labelledby="song-break-single-title">\s*<h2 id="song-break-single-title">The same song in single-string style<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This song in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="song-break-melodic" aria-labelledby="song-break-melodic-title">\s*<h2 id="song-break-melodic-title">The same song in melodic style<\/h2>/);
    // The first song has all three, so nothing is left to say after its last section.
    assert.match(SNG_HTML, /which has just picked the A\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="susanna-break" aria-labelledby="susanna-break-title">\s*<h2 id="susanna-break-title">A break on a second song<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This song in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="susanna-break-single" aria-labelledby="susanna-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This song in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="susanna-break-melodic" aria-labelledby="susanna-break-melodic-title">/);
    // So has the second.
    assert.match(SNG_HTML, /one open note to get from fret 5 to fret 1\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="ringlets-break" aria-labelledby="ringlets-break-title">\s*<h2 id="ringlets-break-title">A break on a third song<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This song in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="ringlets-break-single" aria-labelledby="ringlets-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This song in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="ringlets-break-melodic" aria-labelledby="ringlets-break-melodic-title">/);
    // And the third.
    assert.match(SNG_HTML, /so you can change style half-way\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="wayfaring-break" aria-labelledby="wayfaring-break-title">\s*<h2 id="wayfaring-break-title">A break on a fourth song<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This song in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="wayfaring-break-single" aria-labelledby="wayfaring-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This song in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="wayfaring-break-melodic" aria-labelledby="wayfaring-break-melodic-title">/);
    // And the fourth.
    assert.match(SNG_HTML, /and any of the three second tabs can follow\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="circle-break" aria-labelledby="circle-break-title">\s*<h2 id="circle-break-title">A break on a fifth song<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This song in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="circle-break-single" aria-labelledby="circle-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This song in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="circle-break-melodic" aria-labelledby="circle-break-melodic-title">/);
    // And the fifth. So have the three fiddle tunes, and the last section of the third is the last before the sources.
    assert.match(SNG_HTML, /walk into a note of the chord instead\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="dream-break" aria-labelledby="dream-break-title">\s*<h2 id="dream-break-title">A break on a fiddle tune<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="dream-break-single" aria-labelledby="dream-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="dream-break-melodic" aria-labelledby="dream-break-melodic-title">/);
    assert.match(SNG_HTML, /<li>A held note\. Fill it with the next note of the scale\.<\/li>\s*<\/ul>\s*<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="arkansas-break" aria-labelledby="arkansas-break-title">\s*<h2 id="arkansas-break-title">A break on a second fiddle tune<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="arkansas-break-single" aria-labelledby="arkansas-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="arkansas-break-melodic" aria-labelledby="arkansas-break-melodic-title">/);
    assert.match(SNG_HTML, /Then look for a roll you know in the picking\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="hornpipe-break" aria-labelledby="hornpipe-break-title">\s*<h2 id="hornpipe-break-title">A break on a third fiddle tune<\/h2>/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in single-string style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="hornpipe-break-single" aria-labelledby="hornpipe-break-single-title">/);
    assert.match(SNG_HTML, /<p class="small prose">This tune in melodic style is in the next section\.<\/p>\s*<\/section>\s*<section class="card" id="hornpipe-break-melodic" aria-labelledby="hornpipe-break-melodic-title">/);
    assert.match(SNG_HTML, /fill with an open string\.<\/li>\s*<\/ul>\s*<\/section>\s*<section class="card" id="sources"/);
    // Nothing is missing, so neither page says that anything is.
    assert.deepStrictEqual([SNG_HTML, file('index.html')].map(html => html.match(/break yet|so far|none yet/g)), [null, null]);
    // “The sections after this one”: the melodies come before any break.
    assert.deepStrictEqual([...SNG_HTML.matchAll(/data-lick="([^"]+)"/g)].map(m => m[1]).slice(0, SONG_IDS.length), SONG_IDS);
    assert.match(SNG_HTML, /<h2 id="songs-title">Five songs and three fiddle tunes, melody only<\/h2>/);
    assert.match(SNG_HTML, /<li>The three breaks on “Red River Valley” are this page's own, and so are two choices in them: each is twice as long as the melody tab, which puts every note of the tune on a beat, and the single-string and melodic ones fill a gap by how long the note before it lasts\. So are the hammer-on from D to F♯ in the melodic one, and its pull-off from A to F♯\. No banjo arrangement of the song was read or heard for any of the three\.<\/li>/);
    // The melody tabs are still what their section says: nothing added.
    assert.match(SNG_HTML, /Every note of the print but its small grace notes, and nothing added: no roll, no pinch and no chord\./);
    for (const id of [RRB, RRS, SUS.verse[1], SUS.chorus[1], SUS_SINGLE.verse[1], SUS_SINGLE.chorus[1], SUS_MELODIC.verse[1], SUS_MELODIC.chorus[1], RING.first[1], RING.second[1], RING_SINGLE.first[1], RING_SINGLE.second[1], RING_MELODIC.first[1], RING_MELODIC.second[1], WAY.first[1], WAY.second[1], WAY_SINGLE.first[1], WAY_SINGLE.second[1], WAY_MELODIC.first[1], WAY_MELODIC.second[1], 'brk-circle-verse-break', 'brk-circle-chorus-break', CIRCLE_SINGLE.verse[1], CIRCLE_SINGLE.chorus[1], CIRCLE_MELODIC.verse[1], CIRCLE_MELODIC.chorus[1], DREAM.first[1], DREAM.second[1], DREAM_SINGLE.first[1], DREAM_SINGLE.second[1], DREAM_MELODIC.first[1], DREAM_MELODIC.second[1], ARKANSAS.first[1], ARKANSAS.second[1], ARKANSAS_SINGLE.first[1], ARKANSAS_SINGLE.second[1], ARKANSAS_MELODIC.first[1], ARKANSAS_MELODIC.second[1], HORNPIPE.first[1], HORNPIPE.second[1], HORNPIPE_SINGLE.first[1], HORNPIPE_SINGLE.second[1], HORNPIPE_MELODIC.first[1], HORNPIPE_MELODIC.second[1]]) assert.ok(!SONG_IDS.includes(id), id);
});

test('songs: the list at the top has the twenty-four breaks, and each link lands on that song in that style', () => {
    const list = /<h2 id="breaks-title">The twenty-four breaks<\/h2>\s*<ul class="plain prose">([\s\S]*?)<\/ul>/.exec(SNG_HTML)[1], plain = s => s.replace(/’/g, "'");
    const rows = [...list.matchAll(/<li><b>“([^”]+)”:<\/b> <a href="#([a-z-]+)">Scruggs<\/a>, <a href="#([a-z-]+)">single-string<\/a>, <a href="#([a-z-]+)">melodic<\/a>\.<\/li>/g)].map(m => m.slice(1));
    // Twenty-four: three for each of the five songs and the three fiddle tunes.
    assert.deepStrictEqual([rows.map(r => r.length - 1), list.match(/<li>/g).length], [Array(8).fill(3), 8]);
    // The songs and their styles are in the order the page has them.
    assert.deepStrictEqual(rows.flatMap(r => r.slice(1)), [...SNG_HTML.matchAll(/<section class="card" id="([a-z]+-break[a-z-]*)"/g)].map(m => m[1]));
    for (const [song, ...ids] of rows) ids.forEach((id, i) => {
        const tabs = [...new RegExp('<section class="card" id="' + id + '"[\\s\\S]*?</section>').exec(SNG_HTML)[0].matchAll(/data-lick="([^"]+)"/g)].map(m => named(m[1]));
        assert.ok(tabs.length && tabs.every(l => l.job === 'break' && l.style === ['scruggs', 'single-string', 'melodic'][i] && plain(l.title).startsWith(plain(song) + ' · ')), song + ' is sent to ' + id);
    });
    // The page's name is the same in its title, at its head and on the front page's card.
    assert.deepStrictEqual([/<title>([^<]+) — BranyonTech<\/title>/.exec(SNG_HTML)[1], /<h1>([^<]+)<\/h1>/.exec(SNG_HTML)[1]], Array(2).fill(/<a href="songs\/">\s*<p class="eyebrow">[^<]*<\/p>\s*<h2>([^<]+)<\/h2>/.exec(file('index.html'))[1]));
    // The list comes first, then how to read the tab, then the melodies.
    assert.match(SNG_HTML, /<\/nav>\s*<section class="card" aria-labelledby="breaks-title">[\s\S]*?<\/section>\s*<section class="card" aria-labelledby="read-title">[\s\S]*?<\/section>\s*<section class="card" id="songs"/);
    assert.deepStrictEqual([...SNG_HTML.matchAll(/<a class="btn" href="#([a-z-]+)">/g)].map(m => m[1]), ['songs', 'read-title', 'sources']);
    // “Five old songs and three fiddle tunes. Each has its melody by itself, then three breaks built on that melody.”
    const names = l => plain(l.title.split(' · ')[0]), of = job => [...new Set(SNG.filter(l => l.job === job).map(names))].sort();
    assert.deepStrictEqual([of('melody'), of('break')], [rows.map(r => r[0]).sort(), rows.map(r => r[0]).sort()]);
    assert.match(SNG_HTML, /<p class="lede">Five old songs and three fiddle tunes, “Devil's Dream,” “Arkansas Traveler” and “Sailor's Hornpipe\.” Each has its melody by itself, as an old print gives it, then three breaks built on that melody: one in Scruggs style, one in single-string style and one in melodic style\.<\/p>/);
    // The line a search engine would show names the same eight, in the same order, and then the three styles.
    const said = /<meta name="description" content="([^"]+)"/.exec(SNG_HTML)[1], at = [...rows.map(r => said.indexOf(r[0])), said.indexOf('Each has its melody from an old print, then a break on it in Scruggs style, one in single-string style and one in melodic style, in tab you can play back.')];
    assert.ok(/^Breaks for bluegrass banjo on five old songs and three fiddle tunes: /.test(said) && at.every((x, i) => x > (i ? at[i - 1] : 0)), said);
});

// ---- A fifth song, melody only ----------------------------------------------------

test('songs: “Will the Circle Be Unbroken” takes two measures for each of the print’s, and its texts say what its tabs do', () => {
    const IDS = ['brk-circle-verse', 'brk-circle-chorus'], [v, c] = IDS.map(named), [verse, chorus] = IDS.map(id => T.read(named(id)).notes);
    const spot = n => n.s + '.' + n.f, name = n => T.NAMES[T.pitch(n.s, n.f) % 12], inM = m => n => Math.floor(n.t / T.MEASURE) === m;
    // “A quarter of a beat, and each is one count here”: a sixteenth note. With one measure to one it would start between two counts, where the tab picks nothing.
    assert.match(SNG_HTML, /The quickest notes of the print are a quarter of a beat, and each is one count here\. So a measure of the print is two measures of the tab, and the click falls on each of the print's four beats\./);
    for (const id of IDS) {
        const quickest = Math.min(...SONGS[id].print.match(/:\d+/g).map(x => Number(x.slice(1))));
        assert.deepStrictEqual([quickest, quickest * SONGS[id].unit], [1, 2], id);
        assert.ok(fromPrint(Object.assign({}, SONGS[id], { unit: 1, per: 1 }), T.MEASURE).notes.some(n => n.t % 2), id);
        // A click is four notes of the tab, and a beat of the print is four of its sixteenths.
        assert.ok(Math.abs(4 * SONGS[id].unit * T.sixteenth(60) - 1) < 1e-12, id);
        // “It is in A♭ in the hymn book. The tab is in C, an octave lower.”
        assert.deepStrictEqual([named(id).scale, (pc('A♭') + SONGS[id].move + 12) % 12], ['C major', pc('C')], id);
    }
    assert.match(SNG_HTML, /It is in A♭ in the hymn book\. The tab is in C, an octave lower\./);
    // Each tab ends half-way through measure 16, and the other's pickup is the half that is left. There is no rest between.
    assert.match(v.use, /Each note rings until the next one, over the barline too, and the last rings through half of measure 16: the chorus’s pickup fills the other half\./);
    assert.match(c.use, /Like the verse, it ends half-way through measure 16, where the next pickup goes\./);
    for (const [notes, after] of [[verse, chorus], [chorus, verse]]) {
        assert.ok(notes.every((n, i) => !i || n.t === notes[i - 1].t + notes[i - 1].len) && notes.some(n => n.t % T.MEASURE + n.len > T.MEASURE));
        const last = notes[notes.length - 1];
        assert.deepStrictEqual([last.t + last.len, after[0].t], [16 * T.MEASURE + 8, 8]);
    }
    // The verse: the notes under one C chord, and the measures that come back.
    const CHORD = ['4.2', '3.0', '2.1', '1.2'];
    assert.match(v.use, /One C chord holds 19 of the 30 notes: E is the 4th string at fret 2, C the 2nd string at fret 1 and the high E the 1st string at fret 2, with the 3rd string open\. Measures 9 to 11 are measures 1 to 3 again\.$/);
    assert.deepStrictEqual([verse.filter(n => CHORD.includes(spot(n))).length, verse.length, [...new Set(CHORD.map(p => name({ s: +p[0], f: +p[2] })))].sort()], [19, 30, ['C', 'E', 'G']]);
    const bars = v.tab.split(' | ');
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].map(m => bars[m] === bars[m + 8]), [true, true, true, false, false, false, false]);
    assert.match(v.ask, /Check the pickup: E lasts three counts and F one\.$/);
    assert.deepStrictEqual(verse.filter(inM(0)).map(n => [name(n), n.len / 2]), [['E', 3], ['F', 1]]);
    // The chorus: its two high notes, and the two notes on one word.
    assert.match(c.use, /Its highest note is G, the 1st string at fret 5, in measures 1 and 13\. No other note is above fret 3\.$/);
    const top = chorus.filter(n => T.pitch(n.s, n.f) === Math.max(...chorus.map(x => T.pitch(x.s, x.f))));
    assert.deepStrictEqual(top.map(n => [name(n), spot(n), Math.floor(n.t / T.MEASURE)]), [['G', '1.5', 1], ['G', '1.5', 13]]);
    assert.strictEqual(Math.max(...chorus.filter(n => !top.includes(n)).map(n => n.f)), 3);
    assert.match(c.ask, /Then play the two high Gs on the open 5th string, which is the same note, and say which you would rather have\.$/);
    assert.strictEqual(T.pitch(5, 0), T.pitch(1, 5));
    assert.match(c.from, /In measure 5 the print slurs its two notes, A and D, which are sung on one word\. The tab picks both\./);
    assert.deepStrictEqual(chorus.filter(inM(5)).map(n => [name(n), n.len / 2, 'tim'.includes(n.by)]), [['A', 6, true], ['D', 2, true]]);
    // Whose hymn it is, and the later song that shares its name.
    assert.match(SNG_HTML, /<li><b>“Will the Circle Be Unbroken”<\/b> is a hymn registered for copyright in 1907 \[13\], with words by Ada R\. Habershon and music by Charles H\. Gabriel\. \[12\]/);
    assert.match(SNG_HTML, /“Can the Circle Be Unbroken,” with words and melody by A\. P\. Carter, was registered in 1935 and renewed in 1962\. \[13\] Nothing here is taken from it, and the two tunes were not compared\.<\/li>/);
    assert.match(source(12), /https:\/\/archive\.org\/details\/alexgospel00alex\/page\/n61"[\s\S]*copyright 1908, No\. 55, “Will the Circle Be Unbroken\?” The copyright line under the hymn is of 1907\. A scan\. [\s\S]*hymnsn00alex\/page\/n64"[\s\S]*copyright 1915, has the same music as No\. 57\.<\/li>$/);
    assert.deepStrictEqual([...source(13).matchAll(/details\/([a-z0-9]+)\/page\/(n\d+)">(\d{4}, page \d+)</g)].map(m => m.slice(1)), [['catalogofcopyri23libr', 'n723', '1907, page 704'], ['catalogofcopyrig303libr', 'n860', '1935, page 809'], ['catalogofcopyrig3165lib', 'n621', '1962, page 602']]);
    // What was not checked.
    assert.match(SNG_HTML, /In the hymn, the pitch of each note of two beats or more was read by eye too\.<\/li>/);
    assert.match(SNG_HTML, /So are writing each measure of the hymn as two, and making the pairs of “Arkansas Traveler” even\.<\/li>/);
    assert.match(SNG_HTML, /<li>“Will the Circle Be Unbroken”: the two books read are of 1908 and 1915\. \[12\] No printing of 1907 was read\.<\/li>/);
});

// ---- A fiddle tune, melody only ---------------------------------------------------

test('songs: “Devil’s Dream” is played where its texts say, and has the print’s tempo, accents and key', () => {
    const IDS = ['brk-devils-dream-a', 'brk-devils-dream-b'], [a, b] = IDS.map(named), [first, second] = IDS.map(id => T.read(named(id)).notes), bars = [a, b].map(l => l.tab.split(' | '));
    const spot = n => n.s + '.' + n.f, name = n => T.NAMES[T.pitch(n.s, n.f) % 12], bar = n => Math.floor(n.t / T.MEASURE), high = n => T.pitch(n.s, n.f);
    // “It is in A there. The tab is in G, an octave lower, and a capo at fret 2 puts it back in A.” “112 to a quarter note, which is 112 on the tempo bar.”
    const [min, max, step] = /range\.min = '(\d+)'; range\.max = '(\d+)'; range\.step = '(\d+)'/.exec(file('lib/page.js')).slice(1).map(Number);
    assert.ok(112 >= min && 112 <= max && (112 - min) % step === 0, 'the tempo bar cannot be set to 112');
    for (const id of IDS) {
        assert.deepStrictEqual([named(id).scale, (pc('A') + SONGS[id].move + 24) % 12, SONGS[id].move + 2], ['G major', pc('G'), -12], id);
        assert.ok(Math.abs(4 * SONGS[id].unit * T.sixteenth(112) - 60 / 112) < 1e-12, id);
        // “The print has no repeat signs.”
        assert.doesNotMatch(SONGS[id].print, /:\|/, id);
        assert.match(named(id).from, /The print slurs its quick notes in fours, and the tab picks every one\./, id);
    }
    assert.match(SNG_HTML, /<li><b>“Devil's Dream”<\/b> is from <i>American Country-Dances<\/i>, a book of contra-dances copyrighted in 1918\. \[14\] It is in A there\. The tab is in G, an octave lower, and a capo at fret 2 puts it back in A\. The book's tempo is 112 to a quarter note, which is 112 on the tempo bar\. The print has no repeat signs\. An older collection, catalogued as of 1870, has the same notes in the same key and repeats each part \[15\], so play each part twice\.<\/li>/);
    // Of the four long strings, each note is on the highest one that is not above it: that is where it sits nearest the nut.
    for (const n of first.concat(second)) assert.strictEqual(n.s, [1, 2, 3, 4].find(s => T.OPEN[s] <= high(n)), spot(n));
    // Both parts: what comes back, and the rest the next pickup goes in.
    assert.deepStrictEqual(bars[0].map((x, m) => (x === bars[1][m] ? 0 : m)).filter(Boolean), [1, 2, 5, 6]);
    assert.ok(bars.every(x => x[5] === x[1] && x[6] === x[2]));
    for (const id of IDS) assert.deepStrictEqual([T.read(named(id)).rests.slice(-1)[0], T.read(named(id)).notes[0]].map(x => [x.t % T.MEASURE, x.len]), [[12, 4], [12, 4]], id);
    // The first part.
    assert.match(a.use, /^A pickup and eight measures\. The print is in 2\/4 and is counted in four here, so each of its sixteenth notes lasts one count\. The highest note is G, the 1st string at fret 5\. One hand shape, an A minor chord, holds measure 3 and the first half of measure 4: C is the 2nd string at fret 1, E the 1st string at fret 2 and A the 3rd string at fret 2\. Measures 5 and 6 are measures 1 and 2 again\. Measure 8 ends on a rest, where the next pickup goes\.$/);
    assert.deepStrictEqual([Math.min(...SONGS[IDS[0]].print.match(/:\d+/g).map(x => Number(x.slice(1)))) * SONGS[IDS[0]].unit, first.filter(bar).filter(n => bar(n) < 8).every(n => n.len === 2)], [2, true]);
    const top = first.filter(n => high(n) === Math.max(...first.map(high))), shape = first.filter(n => n.t >= 3 * T.MEASURE && n.t < 4.5 * T.MEASURE), after = first.find(n => n.t === 4.5 * T.MEASURE);
    assert.deepStrictEqual([[...new Set(top.map(n => name(n) + ' ' + spot(n)))], top.length, T.pitch(5, 0)], [['G 1.5'], 13, T.pitch(1, 5)]);
    assert.deepStrictEqual([[...new Set(shape.map(n => name(n) + ' ' + spot(n)))].sort(), shape.length, spot(after)], [['A 3.2', 'C 2.1', 'E 1.2'], 12, '1.5']);
    assert.match(a.ask, /^Play it beside the tune you know\. Where the two differ, the tab is the print’s\. Then play the 13 high Gs on the open 5th string, which is the same note, and say which you would rather have\. Check measure 7, where the index twice goes to a lower string straight after the thumb\.$/);
    assert.deepStrictEqual(first.filter((n, i) => i && n.by === 'i' && first[i - 1].by === 't' && n.s > first[i - 1].s).map(bar), [7, 7]);
    // The second part.
    assert.match(b.use, /^A pickup and eight measures\. Only measures 1, 2, 5 and 6 differ from the first part\. Measures 1 and 5 are open strings only, B, D, G and D twice over, and measures 5 and 6 are measures 1 and 2 again\. Only two notes are above fret 2, both in measure 4\.$/);
    assert.deepStrictEqual(second.filter(n => bar(n) === 1).map(n => name(n) + n.f).join(' '), 'B0 D0 G0 D0 B0 D0 G0 D0');
    assert.deepStrictEqual(second.filter(n => n.f > 2).map(bar), [4, 4]);
    // The accents as they were read: the measure of the print, and how many sixteenth notes into it. The second part starts at measure 9.
    const ACCENTS = [[10, 4], [12, 4], [14, 4], [16, 0]].map(([m, at]) => second.find(n => n.t === (m - 8) * T.MEASURE + at * SONGS[IDS[1]].unit));
    assert.deepStrictEqual(ACCENTS.map(n => [bar(n), n.t % T.MEASURE / 4 + 1, name(n)]), [[2, 3, 'E'], [4, 3, 'G'], [6, 3, 'E'], [8, 1, 'D']]);
    assert.match(b.from, /The print also has an accent on count 3 of measures 2, 4 and 6 and on the first note of measure 8, which tab cannot show\./);
    assert.match(b.ask, /^Play the whole tune, each part twice, and say whether it is the tune you know\. Then lean on the four accented notes and listen for whether they help\.$/);
    // Where it was read, and what was not checked.
    assert.match(source(14), /<a href="https:\/\/archive\.org\/details\/americancountryd11burc\/page\/n33">Elizabeth Burchenal, <i>American Country-Dances<\/i>, Volume I<\/a>, New York: G\. Schirmer, copyright 1918, page 14, “The Devil's Dream,” <a href="https:\/\/archive\.org\/details\/americancountryd11burc\/page\/n64">page 45, “College Hornpipe,”<\/a> and <a href="https:\/\/archive\.org\/details\/americancountryd11burc\/page\/n77">page 58, “Arkansas Traveler”<\/a>\. The piano arrangements are by Emma Howells Burchenal\. A scan\.<\/li>$/);
    assert.match(source(15), /<a href="https:\/\/archive\.org\/details\/musiciansomnibus00howe\/page\/n44">Elias Howe, <i>Musician's Omnibus<\/i>, No\. 1<\/a>, Boston: E\. Howe, page 41, “The Devil's Dream\.” The catalogue of the library that holds it dates the bound volume 1870\. A scan\.<\/li>$/);
    assert.match(SNG_HTML, /<li>The melodies of the five songs and the three fiddle tunes were read off scans of the prints for this page, note by note: pitches measured on the page image, lengths by eye\. \[1\] \[2\] \[3\] \[4\] \[12\] \[14\] \[17\] In the hymn,/);
    assert.match(SNG_HTML, /<li>“Devil's Dream”: one scan of the 1918 book was read\. \[14\] The older collection was compared with it by eye, note by note\. \[15\]<\/li>/);
});

// ---- A second fiddle tune, melody only --------------------------------------------

test('songs: “Arkansas Traveler” is played where its texts say, a fifth under its print, with the print’s uneven pairs made even', () => {
    const IDS = ['brk-arkansas-a', 'brk-arkansas-b'], [a, b] = IDS.map(named), [first, second] = IDS.map(id => T.read(named(id)).notes), bars = [a, b].map(l => l.tab.split(' | '));
    const spot = n => n.s + '.' + n.f, name = n => T.NAMES[T.pitch(n.s, n.f) % 12], high = n => T.pitch(n.s, n.f), bar = n => Math.floor(n.t / T.MEASURE) + 1;
    const inBar = (notes, ...ms) => notes.filter(n => ms.includes(bar(n))), uniq = list => [...new Set(list)];
    for (const id of IDS) {
        // “It is in D there. The tab is in G, a fifth lower.” “The sheet has no repeat signs.”
        assert.deepStrictEqual([named(id).scale, (pc('D') + SONGS[id].move + 12) % 12, pc('D') - pc('G') + SONGS[id].move], ['G major', pc('G'), -12], id);
        assert.doesNotMatch(SONGS[id].print, /:\|/, id);
        // “It writes its quick notes in pairs, the first three times as long as the second. The tab makes the two even, one count each.”
        const lengths = SONGS[id].print.match(/:[\d.]+/g).map(x => Number(x.slice(1)));
        assert.deepStrictEqual([uniq(lengths).sort(), lengths.filter(x => x < 2).length, SONGS[id].pairs * 2], [[0.5, 1.5, 2], SONGS[id].pairs * 2, T.read(named(id)).notes.filter(n => n.len === 2).length], id);
    }
    assert.match(SNG_HTML, /<li><b>“Arkansas Traveler”<\/b> is from a piano sheet entered for copyright in 1859, arranged by William Cumming\. \[17\] It is in D there, as in two other old prints\. \[14\] \[18\] The tab is in G, a fifth lower\. The sheet writes its quick notes in pairs, long then short\. The tab makes each pair even, the way the book of 1918 writes the tune\. \[14\] That book's tempo for it is 112 again\. The sheet has no repeat signs\. A printing of 1851 repeats both parts \[18\], so play each part twice\.<\/li>/);
    // The first part.
    assert.match(a.use, /^Eight measures, starting on count 1 with no pickup\. The print is in 2\/4 and is counted in four here\. It writes its quick notes in pairs, the first three times as long as the second\. The tab makes the two even, one count each\. Measures 1 to 6 are open strings and fret 2 only, and measures 5 and 6 are measures 1 and 2 again\. Measure 7 goes up to G, the 1st string at fret 5\.$/);
    assert.deepStrictEqual([first[0].t, second[0].t, uniq(inBar(first, 1, 2, 3, 4, 5, 6).map(n => n.f)).sort()], [0, 0, [0, 2]]);
    assert.ok(bars.every(x => x[4] === x[0] && x[5] === x[1]) && bars[0][2] !== bars[0][0]);
    const top = first.filter(n => high(n) === Math.max(...first.map(high)));
    assert.deepStrictEqual([uniq(top.map(n => name(n) + ' ' + spot(n))), uniq(top.map(bar))], [['G 1.5'], [7]]);
    // Of the four long strings, each note of this part is on the highest one that is not above it, where it sits nearest the nut.
    for (const n of first) assert.strictEqual(n.s, [1, 2, 3, 4].find(s => T.OPEN[s] <= high(n)), spot(n));
    // The slurs as they were read, over the last two notes of these measures of the print: two notes of a beat each, and both are picked here.
    assert.match(a.from, /The print slurs the last two notes of measures 1, 2, 5 and 6, and the tab picks both\. /);
    for (const m of [1, 2, 5, 6]) assert.deepStrictEqual(inBar(first, m).slice(-2).map(n => [n.len, 'tim'.includes(n.by), n.t % T.MEASURE]), [[4, true, 8], [4, true, 12]], 'measure ' + m);
    assert.match(a.ask, /^Play it beside the tune you know\. Where the two differ, the tab is the print’s\. Then play each pair of quick notes long and short, as the print has them, and say which way the page should have it\.$/);
    // The second part: where each note is, and the two places for the hand, with one finger to a fret.
    assert.match(b.use, /^Eight measures\. The first six are up the neck\. D, C and B are on the 1st string at frets 12, 10 and 9\. A, G and F♯ are on the 2nd string at frets 10, 8 and 7\. The low D is the open 1st string\. With one finger to a fret, the hand stays at frets 9 to 12 for measures 1, 4 and 5 and at frets 7 to 10 for measures 2, 3 and 6\. Three times C follows A at the same fret, 10: the same finger frets both, moving over in time\. Measures 5 and 6 are measures 1 and 2 again\. The open string that ends measure 6 is the time to come back down: measures 7 and 8 are the first part’s\.$/);
    const up = inBar(second, 1, 2, 3, 4, 5, 6), sharp = up.filter(n => name(n) === 'G♯'), rest = up.filter(n => !sharp.includes(n));
    assert.deepStrictEqual(uniq(rest.map(n => name(n) + ' ' + spot(n))).sort(), ['A 2.10', 'B 1.9', 'C 1.10', 'D 1.0', 'D 1.12', 'F♯ 2.7', 'G 2.8']);
    assert.ok(rest.filter(n => !n.f).every(n => high(n) === Math.min(...up.map(high))));
    for (const [lo, ...ms] of [[9, 1, 4, 5], [7, 2, 3, 6]]) for (const m of ms) assert.ok(inBar(second, m).every(n => !n.f || (n.f >= lo && n.f <= lo + 3)), 'measure ' + m + ' leaves its four frets');
    assert.deepStrictEqual([inBar(second, 6).slice(-1).map(n => [spot(n), n.len]), bars[1].slice(6)], [[['1.0', 4]], bars[0].slice(6)]);
    // The note from outside the scale.
    assert.deepStrictEqual(b.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['G♯, the print’s D♯, in measure 3 only, a half step under the A on each side of it']);
    const at = second.indexOf(sharp[0]);
    assert.deepStrictEqual([sharp.map(bar), (pc('D♯') + SONGS[IDS[1]].move + 12) % 12, SONGS[IDS[1]].print.match(/D#/g).length, [second[at - 1], second[at + 1]].map(n => high(n) - high(sharp[0]))], [[3], pc('G♯'), 1, [1, 1]]);
    // The dots as they were read, over the last two notes of the print’s measure 12.
    assert.match(b.from, /The print has dots over the last two notes of measure 4, which make them short, and tab cannot show that\. /);
    assert.deepStrictEqual(inBar(second, 4).slice(-2).map(n => [name(n), n.len]), [['A', 4], ['D', 4]]);
    assert.match(b.ask, /^Play the whole tune, each part twice, and say whether it is the tune you know\. In measures 1 and 3, A and C are next to each other at fret 10: say whether you lay one finger across the two strings or use two\. Measures 2 and 4 start with the thumb on the 1st string and then the index on the 2nd: say whether you would rather have that A on the 1st string at fret 7\. An octave lower, measures 1 to 6 fit in the first four frets: say which height you would build a break on\.$/);
    for (const m of [1, 3]) assert.deepStrictEqual(inBar(second, m).slice(-2).map(n => name(n) + ' ' + spot(n)), ['A 2.10', 'C 1.10'], 'measure ' + m);
    assert.deepStrictEqual(atOneFret(second), Array(3).fill('A 2.10, C 1.10'));
    for (const m of [2, 4]) assert.deepStrictEqual(inBar(second, m).slice(0, 2).map(n => n.by + ' ' + spot(n)), ['t 1.9', 'i 2.10'], 'measure ' + m);
    assert.strictEqual(T.pitch(1, 7), T.pitch(2, 10));
    assert.ok(up.every(n => [1, 2, 3, 4].some(s => high(n) - 12 - T.OPEN[s] >= 0 && high(n) - 12 - T.OPEN[s] <= 4)));
    // Where it was read, and what was not checked.
    assert.match(source(17), /<a href="https:\/\/archive\.org\/details\/gml-us1850s-14-peter-arkan\/page\/n1">“The Arkansas Traveller and Rackinsac Waltz\. Arranged by William Cumming”<\/a>, Cincinnati: W\. C\. Peters &amp; Sons, entered for copyright in 1859\. A scan of the copy in the Gaylord Music Library, Washington University in St\. Louis\.<\/li>$/);
    assert.match(source(18), /<a href="https:\/\/archive\.org\/details\/loc-american-sheet-mus-2023803842-arkansas-traveller">William Iucho, “The Arkansas Traveller, a Western Refrain, with Introduction and Easy Variations”<\/a>, New York: Firth, Pond &amp; Co\., entered for copyright in 1851\. A scan of the copy the Library of Congress holds, read where the Internet Archive mirrors it\.<\/li>$/);
    assert.match(SNG_HTML, /<li>“Arkansas Traveler”: one scan of the 1859 sheet was read\. \[17\] Two other prints have their own versions of the tune\. The one of 1851 has the first part an octave higher, and a few other notes\. \[18\] The one in the 1918 book has other notes in both parts\. \[14\]<\/li>/);
});

// ---- A third fiddle tune, melody only ---------------------------------------------

test('songs: “Sailor’s Hornpipe” is played where its texts say, a sixth under its print, with its high notes on the closed scale seven frets up', () => {
    const IDS = ['brk-hornpipe-a', 'brk-hornpipe-b'], [a, b] = IDS.map(named), [first, second] = IDS.map(id => T.read(named(id)).notes);
    // The pickup is measure 0, so the numbers are the drawn tab's.
    const spot = n => n.s + '.' + n.f, name = n => T.NAMES[T.pitch(n.s, n.f) % 12], high = n => T.pitch(n.s, n.f), bar = n => Math.floor(n.t / T.MEASURE);
    const inBar = (notes, ...ms) => notes.filter(n => ms.includes(bar(n))), uniq = list => [...new Set(list)], places = ns => uniq(ns.map(n => name(n) + ' ' + spot(n))).sort();
    for (const id of IDS) {
        // “It is in B♭ in both. The tab is in D, a sixth lower.” “It has no repeat signs.” Each sixteenth note of the print is one count.
        assert.deepStrictEqual([named(id).scale, SONGS[id].move, (pc('B♭') + SONGS[id].move + 12) % 12], ['D major', pc('D') - pc('B♭'), pc('D')], id);
        assert.doesNotMatch(SONGS[id].print, /:\|/, id);
        assert.strictEqual(Math.min(...SONGS[id].print.match(/:\d+/g).map(x => Number(x.slice(1)))) * SONGS[id].unit, 2, id);
        // Every note is picked, the slurred ones too, and the 5th string is not played.
        assert.ok(T.read(named(id)).notes.every(n => 'ti'.includes(n.by) && n.s !== 5), id);
        assert.deepStrictEqual([T.read(named(id)).rests.slice(-1)[0], T.read(named(id)).notes[0]].map(x => [x.t % T.MEASURE, x.len]), [[12, 4], [12, 2]], id);
    }
    assert.match(SNG_HTML, /<li><b>“Sailor's Hornpipe”<\/b> is from the book of 1918 again, where it is called “College Hornpipe\.” \[14\] A piano sheet of 1882 gives both names: “College or Sailors Hornpipe\.” \[19\] It is in B♭ in both\. The tab is in D, a sixth lower, where the tune's lowest note is the open 4th string and its highest the 1st string at fret 12\. The 5th string is not played\. The book's tempo for it is 112 once more, and it has no repeat signs\. The sheet of 1882 has each part twice \[19\], so play each part twice\.<\/li>/);
    // The first part: two octaves, and the place for the hand up the neck.
    assert.match(a.use, /^A pickup and eight measures\. The print is in 2\/4 and is counted in four here, so each of its sixteenth notes lasts one count\. The tune covers two octaves, from the open 4th string in measure 1 to the 1st string at fret 12 in measure 5\. From measure 4 to the third note of measure 6 the hand is at frets 9 to 12, one finger to a fret: the single-string page’s closed scale, seven frets up, with the C♯ under it on the 4th string at fret 11\. The hand moves while an open D sounds, up at the end of measure 3 and down in the middle of measure 6\. No other note is above fret 5\. Measure 8 ends on a rest, where the next pickup goes\.$/);
    const all = first.concat(second), ends = [Math.min, Math.max].map(f => f(...all.map(high))), at = m => first.filter(n => high(n) === m);
    assert.deepStrictEqual([ends[1] - ends[0], ...ends.map(m => [places(at(m)), uniq(at(m).map(bar))])], [24, [['D 4.0'], [1]], [['D 1.12'], [5]]]);
    const third = inBar(first, 6)[2], up = first.filter(n => n.t >= 4 * T.MEASURE && n.t <= third.t), low = first.filter(n => !up.includes(n));
    assert.deepStrictEqual([Math.min(...up.map(n => n.f)), Math.max(...up.map(n => n.f)), Math.max(...low.map(n => n.f))], [9, 12, 5]);
    const closed = uniq(T.read(named('ss-scale-closed')).notes.map(n => n.s + '.' + (n.f + 7))), under = up.filter(n => !closed.includes(spot(n)));
    assert.deepStrictEqual([places(under), high(under[0]) + 1, named('ss-scale-closed').style], [['C♯ 4.11'], Math.min(...closed.map(x => T.pitch(...x.split('.').map(Number)))), 'single-string']);
    // Measures 5 and 6 come down that scale in its own order, from its top note to the E.
    const down = T.read(named('ss-scale-closed')).notes.map(n => n.s + '.' + (n.f + 7)).slice(-8);
    assert.deepStrictEqual(uniq(up.filter(n => n.t >= 5 * T.MEASURE).map(spot)), down.slice(0, 7));
    assert.deepStrictEqual([inBar(first, 3).slice(-2), inBar(first, 4).slice(0, 1), inBar(first, 6).slice(2, 6)].map(ns => ns.map(n => name(n) + ' ' + spot(n) + ', ' + n.len / 2)), [['E 1.2, 1', 'D 1.0, 1'], ['C♯ 4.11, 1'], ['E 3.9, 1', 'D 1.0, 1', 'D 1.0, 1', 'C♯ 2.2, 1']]);
    assert.match(a.ask, /^Play it beside the tune you know\. Where the two differ, the tab is the print’s\. Measure 3 ends on one open D, and that count is all the time there is to go from fret 2 up to fret 11: say whether it is enough\. If it is not, play the E before it on the 3rd string at fret 9, so that the hand goes up a note sooner\. Measure 6 has two open D’s to come down on\. After them the index twice goes to a lower string straight after the thumb: check that it comes out even\.$/);
    assert.strictEqual(T.pitch(3, 9), T.pitch(1, 2));
    const back = notes => notes.filter((n, i) => i && n.by === 'i' && notes[i - 1].by === 't' && n.s > notes[i - 1].s);
    assert.deepStrictEqual(back(inBar(first, 6)).map(n => n.t > third.t + 4), [true, true]);
    // The marks as they were read off the print, whose measure 9 is measure 1 of the second part. The dots and the accents are on measures of three longer notes.
    assert.match(a.from, /A small grace note before the first note is left out\. The print slurs its quick notes in groups, and the tab picks every one\. The print also has an accent on the first note of measures 1, 3 and 8, and dots that make the two notes after it short, which tab cannot show\. /);
    assert.match(b.from, /The print slurs its quick notes in groups, and also the first two notes of measure 5, and the tab picks every one\. In measures 2, 4 and 8 the print has dots that make the second and third notes short, and the first note of measure 8 has an accent\. Tab cannot show either\. /);
    for (const [notes, ms] of [[first, [1, 3, 8]], [second, [2, 4, 8]]]) for (const m of ms) assert.deepStrictEqual(inBar(notes, m).slice(0, 3).map(n => n.len), [4, 4, 4], 'measure ' + m);
    // The second part: two chords a note at a time, and the end of the first part.
    assert.match(b.use, /^A pickup and eight measures\. Measure 1 is a D chord, a note at a time: F♯ is the 4th string at fret 4, A the 3rd string at fret 2 and D the 2nd string at fret 3\. Measure 3 is an E chord, with the same picking one string higher: G♯ is the 3rd string at fret 1, B the open 2nd string and E the 1st string at fret 2\. In measure 4 the second A lasts two counts, and after it the hand goes up to frets 9 to 12\. It stays there until the open D’s in measure 6\. From count 3 of measure 5 to the end it is the first part again\.$/);
    assert.deepStrictEqual([1, 3].map(m => places(inBar(second, m))), [['A 3.2', 'D 2.3', 'F♯ 4.4'], ['B 2.0', 'E 1.2', 'G♯ 3.1']]);
    assert.deepStrictEqual(inBar(second, 3).map(n => n.by + (n.s + 1)), inBar(second, 1).map(n => n.by + n.s));
    const over = second.filter(n => n.f > 5), step = over.map(n => high(n) - T.OPEN[1]);
    assert.deepStrictEqual([inBar(second, 4).map(n => name(n) + ' ' + spot(n) + ', ' + n.len / 2), over[0].t, over[over.length - 1].t], [['C♯ 2.2, 2', 'A 3.2, 2', 'A 3.2, 2', 'G 3.12, 1', 'F♯ 3.11, 1'], 4 * T.MEASURE + 12, third.t]);
    assert.deepStrictEqual(second.filter(n => n.t >= over[0].t && n.t <= third.t), over);
    assert.ok(over.every(n => n.f >= 9 && n.f <= 12));
    const same = 5 * T.MEASURE + 8;
    assert.deepStrictEqual(second.filter(n => n.t >= same), first.filter(n => n.t >= same));
    assert.notDeepStrictEqual(inBar(second, 5).slice(0, 2).map(high), inBar(first, 5).slice(0, 2).map(high));
    // The note from outside the scale. The key makes every other E of the print an E♭.
    assert.deepStrictEqual(b.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['G♯, the print’s E natural, in measure 3 only, where the notes are an E chord’s']);
    assert.deepStrictEqual([second.filter(n => name(n) === 'G♯').map(bar), (pc('E') + SONGS[IDS[1]].move + 12) % 12, SONGS[IDS[1]].print.match(/E\d/g).length, a.outside], [[3, 3], pc('G♯'), 2, undefined]);
    assert.match(b.ask, /^Play the whole tune, each part twice, and say whether it is the tune you know\. Hold the chord in measures 1 and 3, and check that the thumb and the index come out even as they go over the strings and back\. In measure 4 the hand has the two counts of the second A to go up in: say whether that is enough\. From the G after it to the open D’s in measure 6, every note is also on the 1st string, at frets 9, 7, 5, 4 and 2, with smaller moves: say which you would rather have\.$/);
    // “With smaller moves”: from one note to the next no more than four frets, where the tab has ten.
    assert.deepStrictEqual([uniq(step).sort((x, y) => y - x), Math.max(...step.slice(1).map((f, i) => Math.abs(f - step[i]))), over[0].f - inBar(second, 4)[2].f], [[9, 7, 5, 4, 2], 4, 10]);
    // Where it was read, and what was not checked.
    assert.match(source(19), /<a href="https:\/\/archive\.org\/details\/loc-american-sheet-mus-2023844115-fishers-hornpipes-and-college-or-sailors"><i>National Airs and Dances, Arranged in an Easy Manner by A\. H\. Rosewig<\/i><\/a>, Hornpipes, No\. 1, copyright 1882 by T\. A\. Bacher, page 3, “College or Sailors Hornpipe\.” A scan of the copy the Library of Congress holds, read where the Internet Archive mirrors it\.<\/li>$/);
    assert.match(SNG_HTML, /<li>“Sailor's Hornpipe”: one scan of the 1918 book was read\. \[14\] The sheet of 1882 has other notes in measure 6 of both parts and at the end of measure 4 of the second\. \[19\]<\/li>/);
});

// ---- A break on a second song -----------------------------------------------------

const SUS = { verse: ['brk-susanna-verse', 'brk-susanna-verse-break'], chorus: ['brk-susanna-chorus', 'brk-susanna-chorus-break'] };
// The piano part of the 1848 song sheet [1], as it was read off two scans of it: for each measure of the print, on each of its
// two beats, the lowest note the left hand has ('' where it rests) and the chord. The print names no chord, so each name here is
// read from the notes. Two names on a beat are two chords an eighth note each, and '-' is an eighth note with no chord.
// In G, as printed. Nothing here is from memory or from a recording.
const PIANO_1848 = {
    verse: [
        ['G', 'G', '', 'G'], ['G', 'G', '', 'G'], ['G', 'G', 'E', 'A7'], ['D', 'D', '', 'D -'],
        ['G', 'G', '', 'C'], ['G', 'G', 'C', 'C'], ['D', 'G', 'D', 'D'], ['G', 'G', '', 'G -'],
        ['G', 'G', '', 'G C'], ['G', 'G', '', 'G'], ['G', 'G', 'G', 'A7'], ['D', 'D', '', 'D7'],
        ['G', 'G', '', 'G C'], ['G', 'G', 'C♯', 'C♯dim7'], ['D', 'G', 'D', 'D7'], ['G', 'G', '', 'G']
    ],
    chorus: [
        ['C', 'C', '', 'C'], ['C', 'C', '', 'C'], ['G', 'G', '', 'G'], ['D', 'D', '', 'D -'],
        ['G', 'G', '', 'G7 C'], ['G', 'G', '', 'G'], ['D', 'G', 'D', 'D7'], ['G', 'G', '', 'G -']
    ]
};
// The notes of each chord the piano part has, the note it is named for first.
const TONES = { G: 'G B D', C: 'C E G', D: 'D F♯ A', A7: 'A C♯ E G', D7: 'D F♯ A C', G7: 'G B D F', 'C♯dim7': 'C♯ E G B♭' };
/** The two parts of the song: the melody tab and the break as read, and how many measures of tab come before the print's first. */
const parts = (of = SUS) => Object.entries(of).map(([part, [tuneId, id]]) => ({ part, tuneId, id, tune: T.read(named(tuneId)), brk: T.read(named(id)), lead: part === 'verse' ? 1 : 0 }));
/** Where a note is, as the page says it: "verse 5", "chorus 4", or "pickup". */
const where = (p, n) => { const m = Math.floor(n.t / T.MEASURE) + 1 - p.lead; return m ? p.part + ' ' + m : 'pickup'; };
/** The note of a break that a note of its melody tab has to be: same count, same string, same fret. */
const inBreak = (p, n) => p.brk.notes.find(b => b.t === n.t && b.s === n.s && b.f === n.f);
const noteName = n => T.NAMES[T.pitch(n.s, n.f) % 12];
/** The chord a break names over each half of each measure. */
const halvesOf = p => named(p.id).chords.flatMap(c => (Array.isArray(c) ? c : [c, c]));

test('second song break: every note of the two melody tabs is in it at the same count, on the same string and fret, a measure for each of theirs', () => {
    const sizes = [];
    for (const p of parts()) {
        assert.deepStrictEqual([named(p.id).style, named(p.id).job, T.check(named(p.id))], ['scruggs', 'break', []], p.id);
        for (const n of p.tune.notes) assert.ok(inBreak(p, n), p.id + ' has no ' + n.s + '.' + n.f + ' at ' + n.t);
        // The melody tabs are the print’s [1], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], T.MEASURE).notes) assert.ok(sounded(p.id).some(b => b.t === q.t && b.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[60, 17, 17], [25, 8, 8]]);
    const [v, c] = parts(), verse = named(v.id), chorus = named(c.id);
    assert.match(verse.use, /^A pickup and sixteen measures, one for each measure of the melody tab, with a note on every count\. Every note of the melody is on the string and fret the melody tab has it, at the same count\./);
    assert.match(chorus.use, /^Eight measures, one for each measure of the melody tab, /);
    // "Most notes of these two melody tabs are two counts apart": 74 of the 85 start on a beat, and the other 11 a count before one.
    const tune = parts().flatMap(p => p.tune.notes.map(n => ({ p, n, prev: p.tune.notes[p.tune.notes.indexOf(n) - 1] })));
    assert.deepStrictEqual([tune.length, tune.filter(x => x.n.t % 4 === 0).length, tune.filter(x => x.n.t % T.MEASURE === 14).length], [85, 74, 11]);
    assert.match(SNG_HTML, /<li><b>Measure for measure\.<\/b> Most notes of these two melody tabs are two counts apart, which leaves room for one note of a roll between them\. So nothing is stretched as it is in the break above: each measure is the same measure of the melody tab, and at one tempo setting the tune goes as fast here as it does there\.<\/li>/);
    // "...room for one note of a roll between them", "with a note on every count": one note starts on each of the eight counts of
    // every measure but the pickup and the ending.
    const full = p => Array.from({ length: p.brk.measures }, (_, m) => m).filter(m => [0, 2, 4, 6, 8, 10, 12, 14].every(at => p.brk.notes.filter(b => b.t === m * T.MEASURE + at).length === 1));
    assert.deepStrictEqual([full(v), full(c)], [Array.from({ length: 16 }, (_, i) => i + 1), [0, 1, 2, 3, 4, 5, 6]]);
    // "Five times the tune goes G, A a count apart: in the pickup, in measures 4, 8 and 12 of the verse and in measure 4 of the chorus.
    // The thumb picks the open 3rd string and the A is hammered on."
    const quick = tune.filter(x => x.n.t % T.MEASURE === 14).map(x => Object.assign({ gap: x.n.t - x.prev.t, what: where(x.p, x.n) + ' ' + noteName(x.prev) + noteName(x.n) }, x));
    assert.deepStrictEqual(quick.filter(q => q.gap === 2).map(q => q.what), ['pickup GA', 'verse 4 GA', 'verse 8 GA', 'verse 12 GA', 'chorus 4 GA']);
    for (const q of quick.filter(x => x.gap === 2)) assert.deepStrictEqual([inBreak(q.p, q.prev).by, q.prev.s, q.prev.f, inBreak(q.p, q.n).by], ['t', 3, 0, 'h'], q.what);
    // "Where the A comes three counts after the G, the thumb picks both." The sixth such pair is the D and E of measure 5.
    assert.deepStrictEqual(quick.filter(q => q.gap === 6).map(q => q.what), ['verse 2 GA', 'verse 5 DE', 'verse 6 GA', 'verse 10 GA', 'verse 14 GA', 'chorus 6 GA']);
    assert.strictEqual(quick.filter(q => q.gap === 2 || q.gap === 6).length, quick.length);
    for (const q of quick.filter(x => x.gap === 6 && noteName(x.n) === 'A')) assert.deepStrictEqual([inBreak(q.p, q.prev).by, inBreak(q.p, q.n).by], ['t', 't'], q.what);
    assert.match(SNG_HTML, /<li><b>A quick pair is a pick and a hammer-on\.<\/b> Five times the tune goes G, A a count apart: in the pickup, in measures 4, 8 and 12 of the verse and in measure 4 of the chorus\. The thumb picks the open 3rd string and the A is hammered on\. Hammer-ons are on <a href="\.\.\/scruggs\/#left-hand">the Scruggs page<\/a>\. Where the A comes three counts after the G, the thumb picks both\.<\/li>/);
    assert.match(verse.use, /The pickup and measures 4, 8 and 12 end on G then A a count apart: the thumb picks the open 3rd string and the A is hammered on\.$/);
    assert.match(file('scruggs/index.html'), /<section class="card" id="left-hand"[\s\S]*?data-lick="move-hammer"[\s\S]*?<\/section>/);
    assert.ok(T.read(named('move-hammer')).notes.some(n => n.by === 'h'));
    // "In measure 5 of the verse the tune holds D for three counts, then has a quick E. The middle picks the open 1st string again on
    // count 4, and the E is hammered on."
    const de = quick.find(q => noteName(q.n) === 'E'), first = v.brk.notes.filter(b => Math.floor(b.t / T.MEASURE) === 5 && b.s === 1);
    assert.deepStrictEqual([de.prev.len / 2, de.prev.t % T.MEASURE, noteName(de.prev), de.prev.s, de.prev.f], [3, 8, 'D', 1, 0]);
    assert.deepStrictEqual(first.map(b => [b.t % T.MEASURE, b.f, b.by]), [[4, 0, 'm'], [8, 0, 'm'], [12, 0, 'm'], [14, 2, 'h']]);
    assert.match(SNG_HTML, /<li><b>One note is picked twice\.<\/b> In measure 5 of the verse the tune holds D for three counts, then has a quick E\. The middle picks the open 1st string again on count 4, and the E is hammered on\.<\/li>/);
    assert.match(verse.ask, /In measure 5 the open 1st string is picked on count 3 for the tune’s long D and again on count 4, to hammer on the E: check that the D still sounds like one long note\./);
    // Six notes of the tune are hammered on and not picked, and nothing else in either tab is slurred. The tabs and the page say which.
    assert.deepStrictEqual(tune.filter(x => inBreak(x.p, x.n).by === 'h').map(x => where(x.p, x.n) + ' ' + noteName(x.n)), ['pickup A', 'verse 4 A', 'verse 5 E', 'verse 8 A', 'verse 12 A', 'chorus 4 A']);
    assert.deepStrictEqual([v, c].map(p => p.brk.notes.filter(b => !'tim'.includes(b.by)).map(b => b.by).join('')), ['hhhhh', 'h']);
    assert.match(verse.ask, /Five notes of the tune are hammered on and not picked: the A that ends the pickup and measures 4, 8 and 12, and the E that ends measure 5\./);
    assert.match(chorus.ask, /In measure 4 the A before the barline is hammered on and not picked\./);
    assert.match(SNG_HTML, /So is keeping them to the length of the melody tabs, which in the rolled one leaves six notes of the tune to be hammered on and not picked\./);
});

test('second song break: every note that is not the melody’s is a note of the chord named over it or the open 5th string, but one D picked again', () => {
    const odd = [], struck = [], counts = [];
    for (const p of parts()) {
        const key = n => n.t + ' ' + n.s + ' ' + n.f, tune = new Set(p.tune.notes.map(key)), over = halvesOf(p), fills = p.brk.notes.filter(n => !tune.has(key(n)));
        for (const n of fills) {
            const chord = over[Math.floor(n.t / (T.MEASURE / 2))];
            assert.ok(TONES[chord], p.id + ': a note at ' + n.t + ' has no chord named over it');
            if (!(n.s === 5 && n.f === 0) && !TONES[chord].split(' ').includes(noteName(n))) odd.push(where(p, n) + ' count ' + (n.t % T.MEASURE / 4 + 1) + ', ' + noteName(n) + ' under ' + chord);
            // A fill on the string where the tune is still holding a note strikes that note again, or cuts it short.
            const held = p.tune.notes.find(m => m.s === n.s && m.t < n.t && n.t < m.t + m.len);
            if (held) struck.push(where(p, n) + ', ' + n.s + '.' + n.f + ' while the tune holds ' + held.s + '.' + held.f);
        }
        counts.push([p.brk.notes.length, tune.size, fills.length]);
    }
    assert.deepStrictEqual(counts, [[130, 60, 70], [60, 25, 35]]);
    // The one exception is the tune's own D, struck again while the melody tab still holds it, so that the E can be hammered on.
    assert.deepStrictEqual([odd, struck], [['verse 5 count 4, D under C'], ['verse 5, 1.0 while the tune holds 1.0']]);
    assert.match(SNG_HTML, /<li><b>The chord fills the gaps\.<\/b> Every other note is a note of the chord named over it or the open 5th string, but for the D picked again in measure 5 of the verse, which is the tune's own note over a C chord\.<\/li>/);
    // One note is outside the scale: C♯, where the piano has A7 and the diminished chord. The lick says which and where.
    const [v, c] = parts(), verse = named(v.id), chorus = named(c.id);
    const out = p => [...new Set(p.brk.notes.filter(n => !T.SCALES['G major'].includes(T.pitch(n.s, n.f) % 12)).map(n => noteName(n) + ' under ' + halvesOf(p)[Math.floor(n.t / 8)] + ' in measure ' + Math.floor(n.t / T.MEASURE)))];
    assert.deepStrictEqual([out(v), out(c)], [['C♯ under A7 in measure 3', 'C♯ under A7 in measure 11', 'C♯ under C♯dim7 in measure 14'], []]);
    assert.deepStrictEqual([verse.outside, chorus.outside || []], [[{ pc: pc('C♯'), why: 'the third of A7 in measures 3 and 11, and the lowest note of the diminished chord in measure 14' }], []]);
    assert.deepStrictEqual([TONES.A7.split(' ')[1], TONES['C♯dim7'].split(' ')[0], PIANO_1848.verse[13][2]], ['C♯', 'C♯', 'C♯']);
    // "A7, in measures 3 and 11 of the verse, is C♯, the 2nd string at fret 2, and E, the 1st string at fret 2, around the tune's own
    // notes on the 3rd string. In measure 14 the piano has a diminished chord, C♯, E, G and B♭: the tab frets the same two notes and
    // leaves the B♭ out. In measure 5 of the chorus the second half is named G7, and the roll has no F."
    const places = (p, m, from, to) => asc([...new Set(p.brk.notes.filter(n => Math.floor(n.t / T.MEASURE) === m && n.t % T.MEASURE >= from && n.t % T.MEASURE < to).map(n => n.s + '.' + n.f))]);
    for (const m of [3, 11, 14]) {
        assert.deepStrictEqual(places(v, m, 8, 16), ['1.2', '2.2', '3.0', '3.2'], 'measure ' + m);
        assert.deepStrictEqual(v.tune.notes.filter(n => Math.floor(n.t / T.MEASURE) === m && n.t % T.MEASURE >= 8).map(n => n.s), [3, 3], 'measure ' + m);
    }
    assert.deepStrictEqual([halvesOf(v)[7], halvesOf(v)[23], halvesOf(v)[29], halvesOf(c)[9]], ['A7', 'A7', 'C♯dim7', 'G7']);
    const played = p => new Set(p.brk.notes.map(noteName));
    assert.ok(!played(v).has('B♭') && !played(v).has('F') && !played(c).has('F') && !played(c).has('B♭'));
    assert.deepStrictEqual(TONES['C♯dim7'], 'C♯ E G B♭');
    assert.match(SNG_HTML, /<li><b>The chords the piano adds\.<\/b> A7, in measures 3 and 11 of the verse, is C♯, the 2nd string at fret 2, and E, the 1st string at fret 2, around the tune's own notes on the 3rd string\. In measure 14 the piano has a diminished chord, C♯, E, G and B♭: the tab frets the same two notes and leaves the B♭ out\. In measure 5 of the chorus the second half is named G7, and the roll has no F\.<\/li>/);
    assert.match(verse.ask, /The A7 in measures 3 and 11 and the diminished chord in measure 14 are the piano part’s, so check whether you want them\.$/);
    assert.match(chorus.ask, /In measure 5 the second half is named G7 because the piano has it there, and the roll has no F: check whether you want one\./);
});

test('second song break: its chords are the piano part’s, and the page’s table and what it says of the reading are that reading', () => {
    const left = [], rests = [], under = [], rows = [['Pickup', 'no chord', 'none']];
    assert.deepStrictEqual([PIANO_1848.verse.length, PIANO_1848.chorus.length], [16, 8], 'the piano part was not read whole');
    for (const p of parts()) {
        const read = PIANO_1848[p.part], chords = named(p.id).chords, title = p.part[0].toUpperCase() + p.part.slice(1);
        assert.strictEqual(chords.length, read.length + p.lead, p.id);
        // Nothing sounds under the verse's pickup, so the tab names no chord there.
        if (p.lead) assert.strictEqual(chords[0], '');
        read.forEach(([low1, beat1, low2, beat2], k) => {
            // One beat of the print is half a measure of the tab, and the tab names the chord that beat starts on.
            const names = [beat1, beat2].map(b => b.split(' ')[0]), entry = chords[k + p.lead], at = p.part + ' ' + (k + 1);
            assert.deepStrictEqual(entry, names[0] === names[1] ? names[0] : names, at);
            [beat1, beat2].forEach((b, half) => b.split(' ').forEach((chord, eighth) => {
                if (chord === '-') rests.push(at + ' count ' + (2 * half + 1 + eighth));
                else if (chord !== names[half]) left.push(chord + ', ' + at + ' count ' + (2 * half + 1 + eighth));
            }));
            // A name gives a chord's notes: the left hand's note is one of them, and where it is not the one the chord is named for, the page says so.
            [[low1, names[0]], [low2, names[1]]].forEach(([low, chord], half) => {
                if (!low) return;
                assert.ok(TONES[chord].split(' ').includes(low), at + ': ' + low + ' is not a note of ' + chord);
                if (low !== TONES[chord].split(' ')[0]) under.push(low + ' under ' + chord + ', ' + at + ' half ' + (half + 1));
            });
            const beat = b => b.split(' ').map(chord => (chord === '-' ? 'no chord' : chord)).join(', then ');
            rows.push([title + ' ' + (k + 1), beat(beat1) + '&nbsp;· ' + beat(beat2), [].concat(entry).join(', then ')]);
        });
    }
    const [v, c] = parts();
    assert.deepStrictEqual(named(v.id).chords, ['', 'G', 'G', ['G', 'A7'], 'D', ['G', 'C'], ['G', 'C'], ['G', 'D'], 'G', 'G', 'G', ['G', 'A7'], ['D', 'D7'], 'G', ['G', 'C♯dim7'], ['G', 'D7'], 'G']);
    assert.deepStrictEqual(named(c.id).chords, ['C', 'C', 'G', 'D', ['G', 'G7'], 'G', ['G', 'D7'], 'G']);
    // The print is in 2/4 and its eighth note is two counts of the tab, so one of its beats is half a measure.
    for (const p of [v, c]) assert.deepStrictEqual([SONGS[p.tuneId].unit, 2 * SONGS[p.tuneId].unit, SONGS[p.tuneId].move], [4, T.MEASURE / 2, -12], p.tuneId);
    assert.match(SNG_HTML, /<li>One beat of the print is half a measure of the tab\. The tab names one chord for half a measure, so three chords that last two counts each are left out: a C on count 4 of measures 9 and 13 of the verse and of measure 5 of the chorus\.<\/li>/);
    assert.deepStrictEqual(left, ['C, verse 9 count 4', 'C, verse 13 count 4', 'C, chorus 5 count 4']);
    // "Where the tune has its two pickup notes the piano has no chord: at the start, and on count 4 of measures 4 and 8 of the verse
    // and of measure 4 of the chorus. On count 4 of the last measure the tune rests and the piano plays those two notes itself."
    // That the piano plays them there is the reading: its right hand ends the chorus on G and A, two sixteenth notes, alone.
    assert.match(SNG_HTML, /<li>Where the tune has its two pickup notes the piano has no chord: at the start, and on count 4 of measures 4 and 8 of the verse and of measure 4 of the chorus\. On count 4 of the last measure the tune rests and the piano plays those two notes itself\. The tab names no chord at the start, and after that keeps the name it had\.<\/li>/);
    assert.deepStrictEqual(rests, ['verse 4 count 4', 'verse 8 count 4', 'chorus 4 count 4', 'chorus 8 count 4']);
    const last = (p, k) => p.tune.notes.filter(n => Math.floor(n.t / T.MEASURE) === k - 1 + p.lead && n.t % T.MEASURE >= 12).map(n => n.t % T.MEASURE + noteName(n));
    assert.deepStrictEqual([last(v, 0), last(v, 4), last(v, 8), last(c, 4), last(c, 8)], [['12G', '14A'], ['12G', '14A'], ['12G', '14A'], ['12G', '14A'], []]);
    // "In the second half of measure 12 of the verse the right hand runs down in thirds through C, under the tune's pickup notes as
    // well. That half is named D7." The run is the reading. That the tune has its pickup there, and the name, are checked.
    assert.match(SNG_HTML, /<li>In the second half of measure 12 of the verse the right hand runs down in thirds through C, under the tune's pickup notes as well\. That half is named D7\.<\/li>/);
    assert.deepStrictEqual([last(v, 12), PIANO_1848.verse[11][3], halvesOf(v)[25]], [['12G', '14A'], 'D7', 'D7']);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. Under the A7 the left hand has E in measure 3 of the verse and G in measure 11\. Under the G in the first half of measures 7 and 15 of the verse and of measure 7 of the chorus it has D\.<\/li>/);
    assert.deepStrictEqual(under, ['E under A7, verse 3 half 2', 'D under G, verse 7 half 1', 'G under A7, verse 11 half 2', 'D under G, verse 15 half 1', 'D under G, chorus 7 half 1']);
    // "The diminished chord in measure 14 of the verse is under a pause mark, with C♯ in the left hand."
    const print = fromPrint(SONGS[v.tuneId], T.MEASURE), paused = print.marks.filter(m => m.what === 'pause mark').map(m => print.notes[m.note]);
    assert.match(SNG_HTML, /<li>The diminished chord in measure 14 of the verse is under a pause mark, with C♯ in the left hand\.<\/li>/);
    assert.deepStrictEqual([paused.map(n => [Math.floor(n.t / T.MEASURE), n.t % T.MEASURE]), PIANO_1848.verse[13].slice(2)], [[[14, 8]], ['C♯', 'C♯dim7']]);
    // The table: each measure of the print, beat by beat, and what is named over that measure of the tab.
    // A dot is tied to the chord before it, so that on a narrow phone no line of a cell starts with one.
    assert.deepStrictEqual(table('susanna-chords'), rows);
    assert.strictEqual(rows.length, 1 + 16 + 8);
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the notes of its piano part \[1\], which is in G, the key of the tab\.<\/li>/);
    for (const p of [v, c]) assert.match(named(p.id).from, /^Written for this page on the melody tab above, whose notes are the 1848 print’s \[1\]\. The chords are read from the piano part of that print \[1\]/, p.id);
    // What was and was not checked, said where the page lists what is not confirmed, and which scans were read.
    assert.match(SNG_HTML, /<li>The chords of “Oh! Susanna” were read from the piano part on two scans of the 1848 song sheet, which read the same\. \[1\] Pitches were measured on the page images, and the doubtful ones settled by eye\. The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
    assert.match(SNG_HTML, /A scan of the song sheet\. A scan of a second copy of this edition, <a href="https:\/\/archive\.org\/details\/sm_ohsusanna">contributed to the Internet Archive by Connecticut College<\/a>, was read for the piano part as well\. It is a blackface minstrel song and one of its verses is offensive: only its melody and the chords of its piano part are used here\.<\/li>/);
});

test('second song break: what it says of its fingers, its chord shapes and what it takes from the Scruggs page is what it plays', () => {
    const [v, c] = parts(), verse = named(v.id), chorus = named(c.id), second = [];
    // "the thumb on the 3rd string, the index on the 2nd and the middle on the 1st. Where the tune has B twice running, the thumb
    // takes the second one, the way the Foggy Mountain roll on the Scruggs page starts."
    for (const p of [v, c]) p.tune.notes.forEach((n, i) => {
        const b = inBreak(p, n), prev = p.tune.notes[i - 1];
        if (b.by === 'h') return;
        const again = Boolean(n.s === 2 && prev && prev.s === n.s && prev.f === n.f && n.t - prev.t === 4);
        assert.strictEqual(b.by, n.s === 3 ? 't' : n.s === 1 ? 'm' : again ? 't' : 'i', where(p, n) + ' at ' + n.t % T.MEASURE);
        if (again) second.push(where(p, n) + ' ' + noteName(n));
    });
    assert.deepStrictEqual(asc([...new Set([v, c].flatMap(p => p.tune.notes.map(n => n.s)))]), [1, 2, 3]);
    assert.deepStrictEqual(second, ['verse 3 B', 'verse 7 B', 'verse 11 B', 'verse 15 B', 'chorus 7 B']);
    const foggy = named('roll-foggy-mountain');
    assert.deepStrictEqual([foggy.title, foggy.tab.split(' ').slice(0, 4).join(' ')], ['Foggy Mountain', 'i2.0 m1.0 t2.0 m1.0']);
    for (const [id, m] of [[v.id, 3], [v.id, 7], [v.id, 11], [v.id, 15], [c.id, 6]]) assert.strictEqual(measure(id, m).split(' ').slice(0, 4).join(' '), foggy.tab.split(' ').slice(0, 4).join(' '), id + ' measure ' + m);
    assert.match(file('scruggs/index.html'), /<section class="card" id="rolls"[\s\S]*?data-lick="roll-foggy-mountain"[\s\S]*?<\/section>/);
    assert.match(SNG_HTML, /<li><b>The string decides the finger,<\/b> as in the rolled break above: the thumb on the 3rd string, the index on the 2nd and the middle on the 1st\. Where the tune has B twice running, the thumb takes the second one, the way the Foggy Mountain roll on <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a> starts\.<\/li>/);
    // "The verse ends on the forward-reverse roll, to run on into the chorus. The chorus ends on the last measure of the tag on the
    // Scruggs page." Both measures are that page's, unchanged, the tag is a stock phrase, and no other measure of either tab is that page's.
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The verse ends on the forward-reverse roll, to run on into the chorus\. The chorus ends on the last measure of the tag on <a href="\.\.\/scruggs\/#endings">the Scruggs page<\/a>\.<\/li>/);
    assert.deepStrictEqual([measure(v.id, 16), measure(c.id, 7)], [named('roll-forward-reverse').tab, measure('tag-stock', 1)]);
    assert.match(verse.from, /Measure 16 is the Scruggs page’s forward-reverse roll, unchanged\.$/);
    assert.match(chorus.from, /Measure 8 is the last measure of the tag on the Scruggs page, which is a stock phrase written from memory\.$/);
    assert.match(named('tag-stock').from, /^A stock phrase, written from memory\./);
    assert.match(chorus.ask, /Measure 8 is a stock ending, so check that it is one you use\.$/);
    assert.match(file('scruggs/index.html'), /<section class="card" id="endings"[\s\S]*?data-lick="tag-stock"[\s\S]*?<\/section>/);
    const theirs = new Set(PAGES.scruggs.flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([verse, chorus].map(l => l.tab.split(' | ').map((m, i) => (theirs.has(m) ? i : -1)).filter(i => i >= 0)), [[16], [7]]);
    // "to run on into the chorus", "to play straight after the verse": joined into one tab the two still pass every rule, so the
    // last note of the verse and the first of the chorus fall under the hand.
    const runOn = ch => Object.assign({}, verse, { chords: verse.chords.concat(ch.chords), tab: verse.tab + ' | ' + ch.tab });
    passes(runOn(chorus), 'the verse run on into the chorus');
    // The same check on a chorus that passes alone but opens on the finger and string the verse ends on: the join is what is refused.
    const clash = Object.assign({}, chorus, { tab: chorus.tab.replace('i2.1 t3.0 m1.2 t5.0 i2.1', 'm1.2 i2.1 t3.0 m1.2 i2.1') });
    assert.notStrictEqual(clash.tab, chorus.tab);
    passes(clash, 'the changed chorus alone');
    refuses(runOn(clash), 'measure 18, count 1, string 1 fret 2: the middle picks twice in a row');
    assert.match(chorus.use, /^Eight measures, one for each measure of the melody tab, to play straight after the verse\. Measures 1 and 2 hold the C chord\. Measures 4 to 7 are measures 4, 1, 2 and 15 of the verse’s break, unchanged\.$/);
    assert.match(chorus.ask, /^Play it after the verse and listen for the join\./);
    assert.deepStrictEqual([3, 4, 5, 6].map(m => measure(c.id, m)), [4, 1, 2, 15].map(m => measure(v.id, m)));
    // "Measures 1 and 2 hold the C chord": the three fretted notes this page gives for C, and no other.
    const fretted = (p, m) => asc([...new Set(p.brk.notes.filter(n => Math.floor(n.t / T.MEASURE) === m && n.f).map(n => n.s + '.' + n.f))]);
    assert.deepStrictEqual([fretted(c, 0), fretted(c, 1)], [['1.2', '2.1', '4.2'], ['1.2', '2.1', '4.2']]);
    assert.match(named('brk-c-chords').use, /C is 4th string fret 2, 2nd string fret 1, 1st string fret 2\./);
});

// ---- The second song in single-string style ---------------------------------------

const SUS_SINGLE = { verse: ['brk-susanna-verse', 'brk-susanna-verse-single'], chorus: ['brk-susanna-chorus', 'brk-susanna-chorus-single'] };
/** The song straight through, verse then chorus: each note of the tune, the counts until the next one, and what the break plays in them. */
const gaps = (of = SUS_SINGLE) => {
    const [v, c] = parts(of), shift = v.brk.measures * T.MEASURE, through = pick => pick(v).map(n => ({ p: v, n, t: n.t })).concat(pick(c).map(n => ({ p: c, n, t: n.t + shift })));
    const tune = through(p => p.tune.notes), line = through(p => p.brk.notes), end = shift + c.brk.measures * T.MEASURE;
    return tune.map((x, i) => { const next = i + 1 < tune.length ? tune[i + 1].t : end; return { p: x.p, n: x.n, counts: (next - x.t) / 2, line: line.filter(b => b.t >= x.t && b.t < next).map(b => b.n) }; });
};
/** Each measure that comes back, beside the first one built on the same measure of the melody tab. The endings of the two parts are left out. */
const comesBack = of => {
    const groups = {};
    for (const p of parts(of)) named(p.tuneId).tab.split(' | ').forEach((bar, m, bars) => {
        if (m < p.lead || m === bars.length - 1) return;
        (groups[bar] = groups[bar] || []).push({ name: p.part + ' ' + (m + 1 - p.lead), tab: named(p.id).tab.split(' | ')[m].split(' '), chords: [].concat(named(p.id).chords[m]).join(), notes: p.brk.notes.filter(n => Math.floor(n.t / T.MEASURE) === m), late: halvesOf(p)[2 * m + 1] });
    });
    return Object.values(groups).flatMap(([first, ...rest]) => rest.map(b => [first, b]));
};
/** One part straight after another, each measure by the rules of its own style. */
const joined = (a, b) => {
    const l = { scale: 'G major', beats: a.beats, style: [a, b].flatMap(x => x.chords.map(() => x.style)), chords: a.chords.concat(b.chords), tab: a.tab + ' | ' + b.tab };
    l.outside = [...new Set(T.read(l).notes.map(pcOf))].filter(x => !T.SCALES['G major'].includes(x)).map(x => ({ pc: x, why: 'one of the two parts has it' }));
    return l;
};

test('second song, single string: every note of the two melody tabs is in it at the same count, on the same string and fret and under the same finger, over the rolled break’s chords', () => {
    const [v, c] = parts(SUS_SINGLE), verse = named(v.id), chorus = named(c.id), sizes = [];
    for (const p of [v, c]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['single-string', 'break', 'G major', []], p.id);
        for (const n of p.tune.notes) assert.strictEqual((inBreak(p, n) || {}).by, n.by, p.id + ': ' + n.by + n.s + '.' + n.f + ' at ' + n.t);
        // The melody tabs are the print’s [1], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], T.MEASURE).notes) assert.ok(sounded(p.id).some(b => b.t === q.t && b.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        assert.deepStrictEqual(l.chords, named(SUS[p.part][1]).chords, p.id);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[60, 17, 17], [25, 8, 8]]);
    assert.match(SNG_HTML, /<h2 id="susanna-break-single-title">The second song in single-string style<\/h2>\s*<p class="small prose">“Oh! Susanna” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-susanna-verse-single"><\/div>\s*<div data-lick="brk-susanna-chorus-single"><\/div>\s*<\/div>/);
    // "Already picked the way this style is, with the thumb on the beat and the index between beats." "The rolled break hammers on six notes of the tune. Here every one is picked."
    assert.match(SNG_HTML, /<li><b>No note of the tune moves\.<\/b> The melody tabs are already picked the way this style is, with <a href="\.\.\/single-string\/#right-hand">the thumb on the beat<\/a> and the index between beats\. What the break adds is the notes in the gaps\. The rolled break hammers on six notes of the tune\. Here every one is picked\.<\/li>/);
    for (const p of [v, c]) for (const n of p.tune.notes) assert.strictEqual(n.by, n.t % 4 ? 'i' : 't', p.tuneId + ' at ' + n.t);
    assert.strictEqual(parts().flatMap(p => p.tune.notes.filter(n => inBreak(p, n).by === 'h')).length, 6);
    // What the tabs say of themselves. The two hands keep to the beat and the notes between, but for the hammer-ons and the pinch.
    const slurs = p => p.brk.notes.filter(n => !'tim'.includes(n.by)), bars = p => named(p.id).tab.split(' | ');
    for (const p of [v, c]) for (const n of p.brk.notes.filter(x => 'tim'.includes(x.by) && !(p === c && x.t === 7 * T.MEASURE + 4))) assert.strictEqual(n.by, n.t % 4 ? 'i' : 't', p.id + ' at ' + n.t);
    assert.deepStrictEqual([slurs(v).map(n => n.by + ' ' + n.t % 4).join(), slurs(c).map(n => n.by + ' ' + n.t % 4).join()], ['h 2,h 2,h 2', 'h 2']);
    assert.match(verse.use, /^A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords\. Every note of the melody is where the melody tab has it: same count, string, fret and finger\. The thumb picks on the beats and the index between them, where three notes are hammered on instead\. Measures 9, 10, 11 and 13 are measures 1, 2, 3 and 1 again\.$/);
    assert.deepStrictEqual([9, 10, 11, 13].map(m => bars(v)[m]), [1, 2, 3, 1].map(m => bars(v)[m]));
    assert.match(chorus.use, /^Eight measures, one for each measure of the melody tab, to play straight after the verse\. Every note of the melody is again where the melody tab has it\. Measure 2 never leaves the 1st string\. Measures 4, 6 and 7 are measures 4, 2 and 15 of the verse, and measure 5 is its measure 1 with one note changed, F♯ to F\.$/);
    assert.deepStrictEqual([4, 6, 7].map(m => bars(c)[m - 1]), [4, 2, 15].map(m => bars(v)[m]));
    const second = c.brk.notes.filter(n => Math.floor(n.t / T.MEASURE) === 1);
    assert.deepStrictEqual([second.length, [...new Set(second.map(n => n.s))]], [8, [1]]);
    for (const l of [verse, chorus]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1848 print’s \[1\]\. The chords are the rolled break’s, read from the piano part of that print \[1\]\./, l.id);
    assert.match(SNG_HTML, /<li>The three breaks on “Oh! Susanna” are this page's own\. So is keeping them to the length of the melody tabs, which in the rolled one leaves six notes of the tune to be hammered on and not picked\. So are two choices in the single-string one: filling the gaps from above, and picking a note of three counts again on count 4\. /);
});

test('second song, single string: what goes in a gap depends on how long the tune’s note lasts, as the page says', () => {
    const all = gaps(), of = (...counts) => all.filter(x => counts.includes(x.counts)), at = x => where(x.p, x.n), names = x => x.line.map(noteName).join(' ');
    // Every note of the tune is one of these: a quick one with no room after it, a beat, three counts, two or three beats, or the last of its part.
    assert.deepStrictEqual([1, 2, 3, 4, 6, 8].map(k => of(k).length), [16, 54, 6, 3, 4, 2]);
    assert.strictEqual(all.length, 85);
    assert.ok(of(1).every(x => x.line.length === 1) && of(2).every(x => x.line.length === 2) && of(3).every(x => x.line.length === 3));
    // One beat: the index goes up a step or a third 49 times out of 54, to the thumb's string or a higher one, and the other five are these.
    assert.match(SNG_HTML, /<li><b>Fill from above\.<\/b> One beat leaves room for one more note\. The index nearly always goes up to it, by a step or a third: B&nbsp;C, D&nbsp;E, D&nbsp;F♯ and E&nbsp;G in measure 1\. That keeps it on the thumb's string or a higher one\.<\/li>/);
    const rise = x => high(x.line[1]) - high(x.n), up = of(2).filter(x => rise(x) >= 1 && rise(x) <= 4), rest = of(2).filter(x => !up.includes(x));
    assert.deepStrictEqual([up.length, up.filter(x => rise(x) <= 2).length, rest.map(x => at(x) + ' ' + names(x))], [49, 28, ['verse 7 A D', 'verse 7 A F♯', 'verse 15 A F♯', 'chorus 2 E D', 'chorus 7 A F♯']]);
    assert.ok(of(2).every(x => x.line[1].by === 'i') && up.every(x => x.line[1].s <= x.n.s));
    assert.deepStrictEqual(of(2).filter(x => at(x) === 'verse 1').map(names), ['B C', 'D E', 'D F♯', 'E G']);
    // Three counts: the note, a note of the chord from the index, the note again.
    assert.match(SNG_HTML, /<li><b>When the tune holds a note<\/b> for three counts, the thumb picks it again on count 4 and the index has a note of the chord in between: G&nbsp;B&nbsp;G in measure 2, D&nbsp;G&nbsp;D in measure 5\. A note of two or three beats gets a run with notes of the chord on the beats, most often up from the note: C&nbsp;D&nbsp;E&nbsp;D in measure 1 of the chorus, A&nbsp;B&nbsp;D&nbsp;E&nbsp;F♯&nbsp;D in measure 4 of the verse\. In the runs of three beats the E is hammered on after the open 1st string\.<\/li>/);
    const inChord = (p, n) => TONES[halvesOf(p)[Math.floor(n.t / (T.MEASURE / 2))]].split(' ').includes(noteName(n));
    assert.deepStrictEqual(of(3).map(x => at(x) + ' ' + names(x)), ['verse 2 G B G', 'verse 5 D G D', 'verse 6 G C G', 'verse 10 G B G', 'verse 14 G B♭ G', 'chorus 6 G B G']);
    for (const x of of(3)) assert.deepStrictEqual([x.n.len / 2, x.line.map(n => n.by).join(''), x.line[2].t % T.MEASURE, place(x.line[2]), inChord(x.p, x.line[1])], [3, 'tit', 12, place(x.n), true], at(x));
    // Two or three beats: a run, with a note of the chord on each beat after the first, and up from the note all but once.
    const runs = of(4, 6);
    assert.deepStrictEqual(runs.map(x => at(x) + ' ' + names(x)), ['verse 4 A B D E F♯ D', 'verse 8 G B D E D B', 'verse 12 A B D E C D', 'chorus 1 C D E D', 'chorus 1 C B C D', 'chorus 2 E F♯ G F♯', 'chorus 4 A B D E F♯ D']);
    for (const x of runs) for (const n of x.line.slice(1).filter(b => b.t % 4 === 0)) assert.ok(inChord(x.p, n), at(x) + ': ' + noteName(n) + ' is not in the chord');
    assert.deepStrictEqual(runs.filter(x => high(x.line[1]) < high(x.n)).map(names), ['C B C D']);
    const hammered = x => x.line.filter(n => n.by === 'h').map(n => place(x.line[x.line.indexOf(n) - 1]) + ' ' + place(n) + ' ' + noteName(n));
    assert.deepStrictEqual([of(6).map(hammered), all.flatMap(hammered).length], [Array(4).fill(['1.0 1.2 E']), 4]);
});

test('second song, single string: where the tune comes back over another chord the measure comes back with one note changed, and the notes outside the key are the chords’', () => {
    const [v, c] = parts(SUS_SINGLE), verse = named(v.id), chorus = named(c.id), M = T.MEASURE;
    const changed = [];
    for (const [first, b] of comesBack(SUS_SINGLE)) {
        const off = b.tab.map((cell, i) => (cell === first.tab[i] ? -1 : i)).filter(i => i >= 0);
        assert.strictEqual(off.length, b.chords === first.chords ? 0 : 1, b.name + ' against ' + first.name);
        if (!off.length) continue;
        const [was, is] = [first, b].map(x => x.notes[off[0]]);
        assert.ok(is.t % M >= M / 2 && TONES[b.late].split(' ').includes(noteName(is)), b.name + ': ' + noteName(is) + ' is not a note of ' + b.late);
        changed.push([was.t % M === is.t % M ? is.t % M : -1, first.name, noteName(was), first.late, b.name, noteName(is), b.late].join(' '));
    }
    // Count 3 starts 8 sixteenths into a measure, and the “and” of 3 starts 10.
    assert.deepStrictEqual(changed, ['10 verse 1 F♯ G chorus 5 F G7', '10 verse 2 B G verse 6 C C', '10 verse 2 B G verse 14 B♭ C♯dim7', '8 verse 4 F♯ D verse 12 C D7', '10 verse 7 D D verse 15 C D7', '10 verse 7 D D chorus 7 C D7']);
    assert.match(SNG_HTML, /<li><b>The chord changes one note\.<\/b> Where the tune comes back over another chord, so does the measure, with one note changed to fit:\s*<ul class="plain">\s*<li>The “and” of 3 in measure 2 is B, over G\. In measure 6 it is C, over C, and in measure 14 B♭, over the diminished chord\.<\/li>\s*<li>The “and” of 3 in measure 7 is D, over D\. In measure 15 it is C, over D7\.<\/li>\s*<li>Count 3 in measure 4 is F♯, over D\. In measure 12 it is C, over D7\.<\/li>\s*<li>The “and” of 3 in measure 1 is F♯, over G\. In measure 5 of the chorus it is F, over G7\.<\/li>\s*<\/ul>\s*<\/li>/);
    // On a beat with no new note of the tune the thumb has a note of the chord, but for the tune's own D picked again and one note of the lick to C.
    const odd = [];
    let beats = 0;
    for (const p of [v, c]) for (const n of p.brk.notes.filter(x => x.by === 't' && !p.tune.notes.some(q => q.t === x.t))) {
        const chord = halvesOf(p)[Math.floor(n.t / (M / 2))];
        beats++;
        if (!TONES[chord].split(' ').includes(noteName(n))) odd.push(where(p, n) + ' count ' + (n.t % M / 4 + 1) + ', ' + noteName(n) + ' under ' + chord);
    }
    assert.deepStrictEqual([beats, odd], [21, ['verse 5 count 4, D under C', 'verse 16 count 3, A under G']]);
    // Every note outside the key, and where. Each tab names its own.
    const out = p => p.brk.notes.filter(n => !T.SCALES['G major'].includes(pcOf(n))).map(n => noteName(n) + ' under ' + halvesOf(p)[Math.floor(n.t / 8)] + ', ' + where(p, n));
    assert.deepStrictEqual([out(v), out(c)], [['C♯ under A7, verse 3', 'C♯ under A7, verse 11', 'B♭ under C♯dim7, verse 14'], ['F under G7, chorus 5']]);
    assert.deepStrictEqual([verse.outside, chorus.outside], [[{ pc: pc('C♯'), why: 'the third of A7, in measures 3 and 11' }, { pc: pc('B♭'), why: 'a note of the diminished chord, in measure 14 only' }], [{ pc: pc('F'), why: 'the seventh of G7, in measure 5 only' }]]);
    assert.deepStrictEqual([TONES.A7.split(' ')[1], TONES.G7.split(' ')[3], TONES['C♯dim7'].split(' ').includes('B♭')], ['C♯', 'F', true]);
    // What the tabs ask him to listen for is there to be heard.
    assert.match(verse.ask, /^Listen for whether the song can still be heard through the line: the thumb has the tune on the beats, and the index is nearly always above it\. Say whether you like three sounds: the C♯ in measures 3 and 11, the D picked again over the C chord in measure 5, and the B♭ in measure 14\./);
    assert.match(chorus.ask, /Say whether you like two sounds: the F♯ over the C chord in measure 2 and the F over the G7 in measure 5\./);
    assert.deepStrictEqual([c.brk.notes.filter(n => Math.floor(n.t / M) === 1 && noteName(n) === 'F♯').length, chorus.chords[1]], [2, 'C']);
});

test('second song, single string: what it says of its two hands, its endings and running on is what it plays', () => {
    const [v, c] = parts(SUS_SINGLE), verse = named(v.id), chorus = named(c.id), M = T.MEASURE, back = [], runs = [];
    // The index straight after the thumb, onto a lower string: three times, each for the F♯ that ends the measure.
    for (const p of [v, c]) {
        const picked = picks(p.id);
        picked.forEach((n, i) => { const b = picked[i - 1]; if (b && n.by === 'i' && b.by === 't' && n.t - b.t === 2 && n.s > b.s) back.push(where(p, n) + ' at ' + n.t % M + ', ' + b.s + ' to ' + place(n) + ' ' + noteName(n)); });
        // Fretted notes with no open string between them, and how many frets each such run covers.
        let run = [];
        for (const n of p.brk.notes.concat({ f: 0 })) { if (n.f) { run.push(n.f); continue; } if (run.length) runs.push(Math.max(...run) - Math.min(...run) + 1); run = []; }
    }
    assert.deepStrictEqual(back, ['verse 7 at 14, 3 to 4.4 F♯', 'verse 15 at 14, 3 to 4.4 F♯', 'chorus 7 at 14, 3 to 4.4 F♯']);
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> Three times the index goes back to a lower string straight after the thumb, for the F♯ on the 4th string that ends measures 7 and 15 of the verse and measure 7 of the chorus\. <a href="\.\.\/single-string\/#right-hand">The single-string page<\/a> has a drill for that crossing\.<\/li>/);
    assert.match(verse.ask, /and the end of measures 7 and 15, where the index goes back to the 4th string straight after the thumb has picked the 3rd\.$/);
    assert.match(chorus.ask, /The index goes back to the 4th string at the end of measure 7, as it does in the verse\./);
    assert.match(named('ss-three-a-string').use, /it picks that lower string straight after the thumb picked a higher one\. That crossing does not come naturally to the hand, and is worth practising on its own\./);
    assert.match(/<section class="card" id="right-hand"[\s\S]*?<\/section>/.exec(file('single-string/index.html'))[0], /data-lick="ss-three-a-string"/);
    // "In open position all the way, frets 1 to 5": the single-string page's words for it are open and fretted strings mixed, in the first five frets.
    const frets = [v, c].flatMap(p => p.brk.notes).map(n => n.f).filter(Boolean);
    assert.deepStrictEqual([Math.min(...frets), Math.max(...frets), Math.max(...runs)], [1, 5, 4]);
    for (const l of [verse, chorus]) l.tab.split(' | ').forEach((bar, m) => assert.match(bar, /\.0/, l.id + ' measure ' + m));
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> is in open position all the way, frets 1 to 5\. Between one open string and the next it never covers more than four frets, so a finger to a fret works throughout, and the hand can move while an open string sounds\.<\/li>/);
    assert.match(verse.ask, /Check by hand the second half of measure 1, where the 1st string goes open, fret 4, fret 2, fret 5, /);
    assert.match(measure(v.id, 1), / t1\.0 i1\.4 t1\.2 i1\.5$/);
    // The endings: a lick from the single-string page that lands on the chorus's first note, and the other one in that section fits too.
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The chorus starts on C, so measure 16 of the verse is a lick that gets there, from <a href="\.\.\/single-string\/#to-c">the single-string page<\/a>\. The other lick there fits as well\. The chorus ends on the same measure as the rolled one\. The rolled verse can run on into this chorus, but this verse cannot run on into the rolled one: the index would have to pick the 2nd string twice in a row\.<\/li>/);
    const there = [.../<section class="card" id="to-c"[\s\S]*?<\/section>/.exec(file('single-string/index.html'))[0].matchAll(/data-lick="([^"]+)"/g)].map(m => m[1]), walk = named('ss-to-c-walk');
    assert.deepStrictEqual([there, walk.title, measure(v.id, 16)], [['ss-to-c-walk', 'ss-to-c-seventh'], 'Along the 3rd string to C', measure(walk.id, 0)]);
    assert.match(verse.from, /Measure 16 is the first measure of “Along the 3rd string to C” on the single-string page, unchanged\.$/);
    // Each starts on the tune's last note, as the melody tab has it, and lands on the chorus's first.
    const last = v.tune.notes[v.tune.notes.length - 1];
    for (const id of there) assert.deepStrictEqual([T.read(named(id)).notes[0], measure(id, 1).split(' ')[0], chorus.tab.split(' ')[0], chorus.chords[0]].map(x => (x.by ? x.by + place(x) : x)), [last.by + place(last), 't2.1', 't2.1', 'C'], id);
    const other = Object.assign({}, verse, { tab: verse.tab.replace(measure(v.id, 16), measure('ss-to-c-seventh', 0)) });
    assert.notStrictEqual(other.tab, verse.tab);
    passes(joined(verse, chorus), 'this verse into this chorus');
    passes(joined(other, chorus), 'the other lick to C, then this chorus');
    passes(joined(named(SUS.verse[1]), chorus), 'the rolled verse into this chorus');
    refuses(joined(verse, named(SUS.chorus[1])), 'measure 18, count 1, string 2 fret 1: the index picks twice in a row');
    refuses(joined(verse, named(SUS.chorus[1])), 'string 2 is picked twice in a row');
    assert.deepStrictEqual([measure(c.id, 7), measure(c.id, 7)], [measure(SUS.chorus[1], 7), measure('tag-stock', 1)]);
    assert.match(chorus.from, /Measure 8 is the rolled break’s too: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory\.$/);
    assert.match(chorus.ask, /^Play it after the verse and listen for the join\. Measure 2 is eight notes in a row on the 1st string: check that they come out even\./);
    assert.match(chorus.ask, /Measure 8 is a stock ending, so check that it is one you use\.$/);
});

// ---- The second song in melodic style ---------------------------------------------

const SUS_MELODIC = { verse: ['brk-susanna-verse', 'brk-susanna-verse-melodic'], chorus: ['brk-susanna-chorus', 'brk-susanna-chorus-melodic'] };
/** A note as the tab writes it, and the names of the next few notes a part plays from a measure and a point in it. */
const written = n => n.by + place(n), namesFrom = (p, m, start, k) => p.brk.notes.filter(n => n.t >= (m - 1 + p.lead) * T.MEASURE + start).slice(0, k).map(noteName).join(' ');

test('second song, melodic: every note of the two melody tabs is picked in it at its count and pitch, over the rolled break’s chords, and the ones that move are the ones the page says', () => {
    const [v, c] = parts(SUS_MELODIC), verse = named(v.id), chorus = named(c.id), bars = p => named(p.id).tab.split(' | '), moved = {};
    for (const p of [v, c]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['melodic', 'break', 'G major', []], p.id);
        for (const n of p.tune.notes) {
            const b = picks(p.id).find(x => x.t === n.t && high(x) === high(n));
            assert.ok(b, p.id + ': no ' + noteName(n) + ' is picked at ' + n.t);
            const key = noteName(n) + ' ' + place(n) + ' to ' + place(b);
            (moved[key] = moved[key] || []).push(where(p, n));
        }
        // The melody tabs are the print’s [1], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], T.MEASURE).notes) assert.ok(sounded(p.id).some(b => b.t === q.t && b.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        for (const id of [SUS, SUS_SINGLE].map(of => of[p.part][1])) assert.deepStrictEqual([l.chords, p.brk.measures], [named(id).chords, T.read(named(id)).measures], id);
    }
    assert.match(SNG_HTML, /<h2 id="susanna-break-melodic-title">The second song in melodic style<\/h2>\s*<p class="small prose">“Oh! Susanna” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-susanna-verse-melodic"><\/div>\s*<div data-lick="brk-susanna-chorus-melodic"><\/div>\s*<\/div>/);
    // "Three notes of the tune move": every A, C and E, to the places the melodic page's scale has. The open strings stay, but for two G's.
    assert.match(SNG_HTML, /<li><b>Three notes of the tune move\.<\/b> A is the 4th string at fret 7, C is the 3rd string at fret 5 and E is the 2nd string at fret 5, the places <a href="\.\.\/melodic\/">the scale at the top of the melodic page<\/a> has for them\. G and the A a count after it are on two strings now, so both can be picked\. The rolled break hammers on that A\. The open strings stay, but for the G in measures 3 and 11 of the verse\. C♯ has just used the 3rd string there, so that G is the 4th string at fret 5\.<\/li>/);
    assert.deepStrictEqual(Object.entries(moved).map(([k, at]) => k + ', ' + at.length).sort(), ['A 3.2 to 4.7, 21', 'B 2.0 to 2.0, 21', 'C 2.1 to 3.5, 2', 'D 1.0 to 1.0, 17', 'E 1.2 to 2.5, 8', 'G 3.0 to 3.0, 14', 'G 3.0 to 4.5, 2']);
    assert.deepStrictEqual(moved['G 3.0 to 4.5'], ['verse 3', 'verse 11']);
    for (const m of [3, 11]) assert.match(measure(v.id, m), / i3\.6 t4\.5 /);
    const places = id => new Set(picks(id).map(place)), top = /data-lick="([a-z-]+)"/.exec(file('melodic/index.html'))[1];
    assert.strictEqual(top, 'mel-scale-g');
    for (const at of ['4.7', '3.5', '2.5']) assert.ok(places(top).has(at), 'the melodic page’s scale has no ' + at);
    // Each quick A after a G: where it is and how it is struck here, and in the rolled break.
    const quick = of => gaps(of).filter((x, i, all) => i && noteName(x.n) === 'A' && noteName(all[i - 1].n) === 'G' && all[i - 1].counts === 1).map(x => where(x.p, x.n) + ' ' + written(x.line[0]));
    assert.deepStrictEqual(quick(SUS_MELODIC), ['pickup t4.7', 'verse 4 t4.7', 'verse 8 t4.7', 'verse 12 t4.7', 'chorus 4 t4.7']);
    assert.deepStrictEqual(quick(SUS), quick(SUS_MELODIC).map(at => at.replace('t4.7', 'h3.2')));
    // What the tabs say of themselves, and where their notes come from.
    assert.match(verse.use, /^A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords\. Every note of the melody is picked, at the count and pitch the melody tab has\. Every A and E of it is on the next lower string, further up the neck, and so is the G in measures 3 and 11\. No string is picked twice in a row\. Measures 9, 10, 11 and 13 are measures 1, 2, 3 and 1 again\.$/);
    assert.deepStrictEqual([9, 10, 11, 13].map(m => bars(v)[m]), [1, 2, 3, 1].map(m => bars(v)[m]));
    assert.match(chorus.use, /^Eight measures, one for each measure of the melody tab, to play straight after the verse\. Every note of the melody is picked, at the count and pitch the melody tab has\. Every A, C and E of it is on the next lower string\. Measures 4 to 7 are measures 4, 1, 2 and 15 of the verse, unchanged\. “Two notes at a time” on the melodic page is a drill for the start: ten notes in a row, from count 3 of measure 1, are the same\. There the lower note of each pair is on the beat, and here the higher one is\.$/);
    assert.deepStrictEqual([4, 5, 6, 7].map(m => bars(c)[m - 1]), [4, 1, 2, 15].map(m => bars(v)[m]));
    const drill = named('mel-pairs'), all = T.read(drill).notes, ten = c.brk.notes.filter(n => n.t >= 8).slice(0, 10), from = all.findIndex((n, i) => ten.every((x, k) => all[i + k] && written(all[i + k]) === written(x)));
    assert.deepStrictEqual([drill.title, from >= 0], ['Two notes at a time', true]);
    // The pairs are B C, D E and F♯ G: which note of each is on the beat, there and here.
    const onBeat = list => [...new Set(list.filter(n => n.t % 4 === 0).map(noteName))].join(' ');
    assert.deepStrictEqual([onBeat(all.slice(from, from + 10)), onBeat(ten)], ['B D F♯', 'C E G']);
    for (const l of [verse, chorus]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1848 print’s \[1\]\. The chords are the rolled break’s, read from the piano part of that print \[1\]\. From fret 4 up, each note is where the melodic page’s G scale has it/, l.id);
    assert.match(verse.from, / has it, but for two: the C♯ is where the D scale on the page on building a break has it, and the G on the 4th string at fret 5 is this break’s own choice\. /);
    const known = new Set([...places('mel-scale-g'), ...places('mel-below')]), strange = p => [...new Set(p.brk.notes.filter(n => n.f >= 4 && !known.has(place(n))).map(n => noteName(n) + ' ' + place(n)))];
    assert.deepStrictEqual([strange(v), strange(c), places('brk-d-scale').has('3.6')], [['C♯ 3.6', 'G 4.5'], [], true]);
    // Only the melodic breaks of the third, fourth and fifth songs and of the second fiddle tune, further down the page, have that G too.
    assert.deepStrictEqual(LICKS.filter(l => l.style === 'melodic' && T.read(l).notes.some(n => place(n) === '4.5')).map(l => l.id), [v.id, RING_MELODIC.first[1], ...Object.values(WAY_MELODIC).map(([, id]) => id), CIRCLE_MELODIC.verse[1], ...Object.values(ARKANSAS_MELODIC).map(([, id]) => id)]);
    assert.match(SNG_HTML, /So are three in the melodic one: filling a gap by where the tune goes next, the G on the 4th string at fret 5, and the pull-off from A to F♯\. No banjo arrangement of the song was read or heard for any of the three\.<\/li>/);
});

test('second song, melodic: what fills a gap depends on where the tune goes next, as the page says', () => {
    const all = gaps(SUS_MELODIC), beat = all.filter(x => x.counts === 2), next = x => all[all.indexOf(x) + 1].n, G = T.SCALES['G major'], [v] = parts(SUS_MELODIC);
    const at = x => where(x.p, x.n) + ' ' + x.line.map(noteName).join(' '), chord = (p, n) => halvesOf(p)[Math.floor(n.t / 8)];
    // A note's place in the scale of G, counted in scale steps.
    const rung = n => { let k = 0; for (let p = 40; p < high(n); p++) if (G.includes(p % 12)) k++; return k; }, goes = x => Math.abs(rung(next(x)) - rung(x.n)), fill = x => x.line[1];
    assert.ok(beat.every(x => x.line.length === 2));
    const skips = beat.filter(x => goes(x) === 2), same = beat.filter(x => goes(x) === 0), steps = beat.filter(x => goes(x) === 1);
    assert.deepStrictEqual([beat.length, skips.length, same.length, steps.length], [54, 17, 15, 22]);
    // Every skipped note is played.
    assert.match(SNG_HTML, /<li><b>Where the tune goes next decides the fill\.<\/b> One beat leaves room for one more note:\s*<ul class="plain">\s*<li>The tune skips a note of the scale: play that note\. B&nbsp;C&nbsp;D in measure 1, D&nbsp;C&nbsp;B&nbsp;A&nbsp;G in measure 2\.<\/li>/);
    for (const x of skips) assert.ok(G.includes(pcOf(fill(x))) && 2 * rung(fill(x)) === rung(x.n) + rung(next(x)), at(x));
    // The same note again: the next note up the scale 11 times out of 15, and the other four are these.
    assert.match(SNG_HTML, /<li>The tune has the same note again: most often, play the next note up the scale\. D&nbsp;E&nbsp;D in measure 1, B&nbsp;C&nbsp;B in measure 3\.<\/li>/);
    assert.deepStrictEqual(same.filter(x => !(G.includes(pcOf(fill(x))) && rung(fill(x)) === rung(x.n) + 1)).map(at), ['verse 7 A D', 'verse 15 A C', 'chorus 2 E D', 'chorus 7 A C']);
    // A step: an open string 17 times, and the third of the chord the other five.
    assert.match(SNG_HTML, /<li>The tune moves by one step, with no scale note in between: play an open string, or the third of the chord\. D&nbsp;G&nbsp;E&nbsp;G&nbsp;D from measure 1 into measure 2, A&nbsp;C♯&nbsp;G in measure 3, A&nbsp;F♯&nbsp;G from measure 7 into measure 8\.<\/li>\s*<\/ul>\s*<\/li>/);
    const thirds = steps.filter(x => fill(x).f);
    assert.deepStrictEqual(thirds.map(x => at(x) + ' over ' + chord(x.p, fill(x))), ['verse 3 A C♯ over A7', 'verse 7 A F♯ over D', 'verse 11 A C♯ over A7', 'verse 15 A F♯ over D7', 'chorus 7 A F♯ over D7']);
    for (const x of thirds) assert.strictEqual(noteName(fill(x)), TONES[chord(x.p, fill(x))].split(' ')[1], at(x));
    // The notes it spells out, from where it says they are.
    assert.deepStrictEqual([[1, 0, 3], [2, 0, 5], [1, 4, 3], [3, 0, 3], [1, 8, 5], [3, 8, 3], [7, 12, 3]].map(([m, start, k]) => namesFrom(v, m, start, k)), ['B C D', 'D C B A G', 'D E D', 'B C B', 'D G E G D', 'A C♯ G', 'A F♯ G']);
    // The long notes: what each run ends on, and the melodic page's kickoff that three of them make with the tune's own G and A.
    assert.match(SNG_HTML, /<li><b>The long notes\.<\/b> Where the tune holds a note for three beats, the run that fills it ends on F♯\. With the tune's quick G and A after it, that is <a href="\.\.\/melodic\/#kickoffs">the melodic page's kickoff<\/a> into a tune that starts on B, and the next measure starts on B\. Measure 12 ends its run on D instead, after the C of D7\.<\/li>/);
    const long = all.filter(x => x.counts === 6), kick = named('mel-kick-to-b');
    assert.deepStrictEqual(long.map(at), ['verse 4 A B D E D F♯', 'verse 8 G A B C D F♯', 'verse 12 A B D E C D', 'chorus 4 A B D E D F♯']);
    assert.strictEqual(chord(v, long[2].line[4]), 'D7');
    for (const x of long.filter(y => y !== long[2])) assert.deepStrictEqual(x.p.brk.notes.slice(x.p.brk.notes.indexOf(x.line[5])).slice(0, 4).map(written), T.read(kick).notes.slice(0, 4).map(written), at(x));
    assert.deepStrictEqual([kick.title, T.read(kick).notes.slice(0, 4).map(noteName).join(' ')], ['Into a tune that starts on B', 'F♯ G A B']);
    assert.match(/<section class="card" id="kickoffs"[\s\S]*?<\/section>/.exec(file('melodic/index.html'))[0], /data-lick="mel-kick-to-b"/);
});

test('second song, melodic: how the line changes with the chord, which measures it shares with the other two breaks, and the notes outside the key are as the page says', () => {
    const [v, c] = parts(SUS_MELODIC), verse = named(v.id), chorus = named(c.id), M = T.MEASURE, inChord = (chord, n) => TONES[chord].split(' ').includes(noteName(n));
    // Every note that differs where a measure comes back, by its place in the measure, with the chord over it.
    const changed = comesBack(SUS_MELODIC).flatMap(([first, b]) => b.tab.map((cell, i) => i).filter(i => b.tab[i] !== first.tab[i]).map(i => {
        assert.ok(inChord(b.late, b.notes[i]) && inChord(first.late, first.notes[i]) && b.notes[i].t % M >= 8, b.name + ' at ' + b.notes[i].t % M);
        return [first, b].map(x => [x.name, x.notes[i].t % M, noteName(x.notes[i]), x.late].join(' ')).join(', ');
    }));
    // Count 3 starts 8 sixteenths into a measure, its “and” 10, and count 4 starts 12.
    assert.deepStrictEqual(changed, ['verse 2 12 B G, verse 6 12 C C', 'verse 2 12 B G, verse 14 12 C♯ C♯dim7', 'verse 4 8 D D, verse 12 8 C D7', 'verse 4 10 F♯ D, verse 12 10 D D7', 'verse 7 10 D D, verse 15 10 C D7', 'verse 7 10 D D, chorus 7 10 C D7']);
    assert.match(SNG_HTML, /<li><b>The chord changes the line\.<\/b> Where the tune comes back over another chord, the fill changes to fit:\s*<ul class="plain">\s*<li>Count 4 of measure 2 is B, over G\. In measure 6 it is C, over C, and in measure 14 C♯, over the diminished chord\.<\/li>\s*<li>The “and” of 3 in measure 7 is D, over D\. In measure 15 it is C, over D7\.<\/li>\s*<li>The second half of measure 4 starts D&nbsp;F♯, over D\. In measure 12 it starts C&nbsp;D, over D7\.<\/li>\s*<li>Measure 5 of the chorus is measure 1 of the verse with nothing changed\. Its second half is named G7, and the line has no F\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.deepStrictEqual([measure(c.id, 4) === measure(v.id, 1), halvesOf(c)[9], c.brk.notes.some(n => noteName(n) === 'F')], [true, 'G7', false]);
    // On a beat with no new note of the tune the line has a note of the chord, but for one step of the way down to the chorus.
    const beats = [v, c].flatMap(p => [...new Set(p.brk.notes.filter(n => n.t % 4 === 0 && !p.tune.notes.some(q => q.t === n.t)).map(n => n.t))].map(t => ({ p, on: p.brk.notes.filter(n => n.t === t) })));
    assert.deepStrictEqual([beats.length, beats.filter(({ p, on }) => !on.every(n => inChord(halvesOf(p)[Math.floor(n.t / 8)], n))).map(({ p, on }) => where(p, on[0]) + ' count ' + (on[0].t % M / 4 + 1) + ', ' + noteName(on[0]))], [21, ['verse 16 count 4, E']]);
    // The measures that sound the same as in the other two, note for note and count for count, and how many of their notes change string.
    assert.match(SNG_HTML, /<li><b>Same notes, other style\.<\/b> Measures 3, 7, 11, 12 and 15 of the verse and 1, 2 and 7 of the chorus have the notes of the single-string break, count for count, and most of them are on another string\. Play one after the other to hear what the style changes\. The pickup and the last measure of the chorus have the same notes in all three breaks\.<\/li>/);
    const inBar = (id, m) => T.read(named(id)).notes.filter(n => Math.floor(n.t / M) === m), heard = (id, m) => inBar(id, m).map(n => n.t % M + ' ' + high(n)).sort().join();
    const alike = of => [v, c].flatMap(p => [...Array(p.brk.measures).keys()].filter(m => heard(p.id, m) === heard(of[p.part][1], m)).map(m => ({ p, m, name: m + 1 - p.lead ? p.part + ' ' + (m + 1 - p.lead) : 'pickup' })));
    assert.deepStrictEqual(alike(SUS_SINGLE).map(x => x.name), ['pickup', 'verse 3', 'verse 7', 'verse 11', 'verse 12', 'verse 15', 'chorus 1', 'chorus 2', 'chorus 7', 'chorus 8']);
    assert.deepStrictEqual(alike(SUS).map(x => x.name), ['pickup', 'chorus 8']);
    const both = alike(SUS_SINGLE).slice(1, -1).flatMap(({ p, m }) => inBar(p.id, m).map((n, i) => n.s !== inBar(SUS_SINGLE[p.part][1], m)[i].s));
    assert.deepStrictEqual([both.length, both.filter(Boolean).length], [64, 40]);
    // Every note outside the key, and what the tabs ask him to listen for.
    const out = p => p.brk.notes.filter(n => !T.SCALES['G major'].includes(pcOf(n))).map(n => noteName(n) + ', ' + where(p, n));
    assert.deepStrictEqual([out(v), out(c), chorus.outside || []], [['C♯, verse 3', 'C♯, verse 11', 'C♯, verse 14', 'F, verse 16'], [], []]);
    assert.deepStrictEqual(verse.outside, [{ pc: pc('C♯'), why: 'the third of A7 in measures 3 and 11, and the lowest note of the diminished chord in measure 14' }, { pc: pc('F'), why: 'the flat seventh, which turns G into G7 and leans toward the C the chorus starts on, in measure 16 only' }]);
    assert.strictEqual(namesFrom(v, 16, 8, 4), 'G F E D');
    // The tune's notes that stop early because the line plays their string again. The long A's lose the last of six counts, the chorus's C is picked again, and the pull-offs are asked about with the hands.
    const short = [v, c].flatMap(p => p.tune.notes.map(n => {
        const b = picks(p.id).find(x => x.t === n.t && high(x) === high(n)), cut = p.brk.notes.find(x => x.s === b.s && x.t > n.t && x.t < n.t + n.len);
        return cut && where(p, n) + ' ' + noteName(n) + ', ' + (cut.t - n.t) / 2 + ' of ' + n.len / 2 + ', ' + noteName(cut);
    }).filter(Boolean));
    assert.deepStrictEqual(short, ['verse 4 A, 5 of 6, F♯', 'verse 6 G, 2 of 3, C', 'verse 7 A, 1 of 2, F♯', 'verse 8 G, 3 of 6, C', 'verse 14 G, 2 of 3, C♯', 'verse 15 A, 1 of 2, F♯', 'chorus 1 C, 2 of 4, C', 'chorus 4 A, 5 of 6, F♯', 'chorus 7 A, 1 of 2, F♯']);
    assert.match(verse.ask, /^Listen for whether the song can still be heard through the line\. The tune’s long G is cut short in measures 6, 8 and 14 by a C or C♯ on the same string: check that it still sounds long enough\. Say whether you like three sounds: the C♯ in measures 3 and 11, the C♯ in measure 14, and the way down through F and E at the end of measure 16\./);
    assert.match(chorus.ask, /^Play it after the verse and listen for the join\. Say whether you like the F♯ over the C chord, twice in measure 2\. In measure 5 the second half is named G7 because the piano has it there, and the line has no F: check whether you miss one\./);
    assert.deepStrictEqual([v, c].flatMap(p => p.brk.notes.filter(n => noteName(n) === 'F♯' && halvesOf(p)[Math.floor(n.t / 8)] === 'C').map(n => where(p, n))), ['chorus 2', 'chorus 2']);
});

test('second song, melodic: what it says of its two hands, its endings and running on is what it plays', () => {
    const [v, c] = parts(SUS_MELODIC), verse = named(v.id), chorus = named(c.id), M = T.MEASURE, mel = file('melodic/index.html'), through = T.read(joined(verse, chorus)).notes, picked = through.filter(n => 'tim'.includes(n.by));
    // The picking hand, over the whole song and the join in the middle of it.
    assert.match(SNG_HTML, /<li><b>The picking hand<\/b> never picks one string twice in a row, and uses no finger twice in a row before the last measure of the chorus\. Each finger has the strings it has in <a href="#song-break-melodic">the first song's melodic break<\/a>\. A and the low F♯ are both on the 4th string, so where F♯ follows A, at the end of measures 7 and 15 of the verse and measure 7 of the chorus, it is pulled off\.<\/li>/);
    const twice = key => picked.filter((n, i) => i && picked[i - 1].t < n.t && picked[i - 1][key] === n[key]), hands = list => [1, 2, 3, 4, 5].map(s => [...new Set(list.filter(n => n.s === s).map(n => n.by))].sort().join(''));
    assert.deepStrictEqual([twice('s').length, twice('by').filter(n => n.t < 24 * M).length, hands(picked)], [0, 0, hands(picks(RRM))]);
    const pulled = [v, c].flatMap(p => p.brk.notes.map((n, i, all) => (n.by === 'p' ? where(p, n) + ' at ' + n.t % M + ' ' + place(all[i - 1]) + ' ' + place(n) + ' ' + noteName(n) : '')).filter(Boolean));
    assert.deepStrictEqual(pulled, ['verse 7 at 14 4.7 4.4 F♯', 'verse 15 at 14 4.7 4.4 F♯', 'chorus 7 at 14 4.7 4.4 F♯']);
    assert.strictEqual(through.filter(n => !'timp'.includes(n.by)).length, 0);
    assert.deepStrictEqual(through.flatMap((n, i) => (noteName(n) === 'F♯' && place(n) === '4.4' && i && noteName(through[i - 1]) === 'A' ? [n.by] : [])), ['p', 'p', 'p']);
    // The fretting hand: frets 4 to 7 but for one F, and the fingers the first song's break has.
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> is at frets 4 to 7 with the fingers of that break: the melodic page's, and one finger to a fret where there is a low F♯ or a C♯\. New here is the G on the 4th string at fret 5, which falls to the middle finger\. The hand leaves those frets once, for the F at fret 3 in measure 16\.<\/li>/);
    const fretted = [v, c].flatMap(p => p.brk.notes.filter(n => n.f).map(n => ({ p, n, m: Math.floor(n.t / M) })));
    assert.deepStrictEqual(fretted.filter(x => x.n.f < 4 || x.n.f > 7).map(x => where(x.p, x.n) + ' ' + noteName(x.n) + ' ' + place(x.n)), ['verse 16 F 1.3']);
    const fingers = /The fretting fingers the method's author gives for the scale: ([^[]*)\. \[3\]/.exec(/<section class="card" id="right-hand"[\s\S]*?<\/section>/.exec(mel)[0])[1];
    const given = [...fingers.matchAll(/the ([1-5])(?:st|nd|rd|th) string at fret (\d+)/g)].map(m => m[1] + '.' + m[2]), own = fretted.filter(x => x.n.f >= 4 && !given.includes(place(x.n)));
    assert.deepStrictEqual([given.slice().sort(), [...new Set(own.map(x => noteName(x.n) + ' ' + place(x.n)))].sort()], [['1.4', '2.5', '3.5', '4.7'], ['C♯ 3.6', 'F♯ 4.4', 'G 4.5']]);
    // The measures with a low F♯ or a C♯: every fret in them is under one of the four fingers, and no finger is on two strings for two notes in a row.
    const spread = [v, c].flatMap(p => [...Array(p.brk.measures).keys()].map(m => p.brk.notes.filter(n => Math.floor(n.t / M) === m))).filter(bar => bar.some(n => ['4.4', '3.6'].includes(place(n))));
    assert.deepStrictEqual([spread.length, own.every(x => spread.some(bar => bar.includes(x.n)))], [9, true]);
    for (const bar of spread) assert.ok(bar.every((n, i) => !n.f || (n.f >= 4 && n.f <= 7 && !(i && bar[i - 1].f === n.f && bar[i - 1].s !== n.s))), bar.map(place).join(' '));
    // One finger to a fret from fret 4 puts fret 5 under the middle finger. The first song's melodic break has no G there.
    assert.deepStrictEqual([['index', 'middle', 'ring', 'little'][5 - 4], picks(RRM).some(n => place(n) === '4.5')], ['middle', false]);
    assert.match(verse.ask, / Check by hand the G on the 4th string at fret 5 in measures 3 and 11, straight after the C♯, and the pull-off from fret 7 to fret 4 that ends measures 7 and 15, with the little finger on the A\.$/);
    assert.match(chorus.ask, / Measure 7 ends on the pull-off the verse has\. Measure 8 is a stock ending, so check that it is one you use\.$/);
    // The endings: up to the high G, down through F to the chorus's C, on the end of a lick the melodic page has.
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The chorus starts on C, so measure 16 of the verse goes up to the high G and comes down through F to get there\. From that G on into the chorus, the line is the last nine notes of “The seventh that leans on C,” a lick on <a href="\.\.\/melodic\/#to-c">the melodic page<\/a>\. The chorus ends on the notes the other two end on\. Any of the three verses can run on into this chorus, and this verse into any of the three choruses, so you can change style there\. Into the other two choruses the fretting hand has one open note to get from fret 5 to fret 1\.<\/li>/);
    const last = through.filter(n => n.t >= 16 * M && n.t <= 17 * M), peak = last.findIndex(n => place(n) === '5.0'), lick = named('mel-to-c-seventh'), nine = through.slice(through.indexOf(last[peak])).slice(0, 9);
    assert.strictEqual(last.map(noteName).join(' '), 'G A B D G F E D C');
    assert.ok(last.every((n, i) => !i || (i <= peak ? high(n) > high(last[i - 1]) : high(n) < high(last[i - 1]))));
    assert.deepStrictEqual([lick.title, nine.map(written)], ['The seventh that leans on C', T.read(lick).notes.slice(-9).map(written)]);
    assert.match(/<section class="card" id="to-c"[\s\S]*?<\/section>/.exec(mel)[0], /data-lick="mel-to-c-seventh"/);
    assert.match(verse.from, / The last four notes are from “The seventh that leans on C” on the melodic page\.$/);
    assert.match(chorus.from, / The first five notes are the landing of “The seventh that leans on C” on the melodic page, which the verse ends with\. Measure 8 has the notes of the rolled break’s: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory\.$/);
    assert.deepStrictEqual([nine.filter(n => n.t < 17 * M).length, T.read(lick).notes.filter(n => n.t >= M).length], [4, 5]);
    // Changing style between the two parts: every join passes the rules of the style on each side of it.
    for (const of of [SUS, SUS_SINGLE, SUS_MELODIC]) {
        passes(joined(named(of.verse[1]), chorus), of.verse[1] + ' into this chorus');
        passes(joined(verse, named(of.chorus[1])), 'this verse into ' + of.chorus[1]);
    }
    assert.deepStrictEqual([v.brk.notes.slice(-2).map(place), ...[SUS, SUS_SINGLE].map(of => place(T.read(named(of.chorus[1])).notes[0]))], [['2.5', '1.0'], '2.1', '2.1']);
});

// ---- A break on a third song ------------------------------------------------------

const RING = { first: ['brk-ringlets-a', 'brk-ringlets-a-break'], second: ['brk-ringlets-b', 'brk-ringlets-b-break'] };
// The piano part of the 1888 printing [4], as it was read off its scan, measure by measure. The print names no chord, so each
// name here is read from the notes. Under the voice the piano has three figures, each a whole measure long: the left hand holds
// one note an octave apart, and the right hand rests, then plays a low note, some notes together, and the low note again.
// For each figure: the left hand's note, the right hand's low note, and the notes it plays together. In C, as printed.
const FIGURES_1888 = { C: ['C', 'G', 'C E'], G7: ['G', 'G', 'B D F'], F: ['F', 'A', 'C F'] };
// What the right hand has on each of the print's four eighth notes, in a measure with a figure and in the last measure of all.
// The print is in 2/4 and the tab counts it in four, so the print's eighth notes are the tab's counts 1 to 4.
const RIGHT_1888 = ['rest', 'low', 'together', 'low'], RIGHT_LAST_1888 = ['rest', 'rest', 'together', 'held'];
/** The counts of the tab on which a right hand of the print plays. */
const playsOn = hand => hand.map((what, k) => (what === 'low' || what === 'together' ? k + 1 : 0)).filter(Boolean);
// The figure in each sung measure of the print: the first eight, the second eight, and the second eight written out again.
// Under the one pickup note at the start both hands rest. In the last measure of all the right hand rests for a beat, then
// has the figure's notes once, together. Nothing here is from memory or from a recording.
const PIANO_1888 = ['C C G7 C C C C G7', 'C F F C C C G7 C', 'C F F C C C G7 C'].map(line => line.split(' '));
// The notes of each chord the piano part has, the note it is named for first.
const IN_C = { C: 'C E G', F: 'F A C', G7: 'G B D F' };
/** A chord or a note of the print moved from C up to D: a whole step. */
const toD = c => c.replace(/^[A-G][♯♭]?/, root => T.NAMES[(pc(root) + 2) % 12]);
/** The notes of each chord the tab names: the print's, a whole step up. */
const IN_D = Object.fromEntries(Object.entries(IN_C).map(([chord, notes]) => [toD(chord), notes.split(' ').map(toD)]));
/** The two tabs of the song: the melody tab and the break as read, and how many measures of tab come before the print's first. */
const ringParts = (of = RING) => Object.entries(of).map(([part, [tuneId, id]]) => ({ part, tuneId, id, tune: T.read(named(tuneId)), brk: T.read(named(id)), lead: part === 'first' ? 1 : 0 }));
/** The notes of one measure of a tab, the measure numbered as the page numbers it. */
const inMeasure = (p, notes, m) => notes.filter(n => Math.floor(n.t / T.MEASURE) === m - 1 + p.lead);
/** Each note the tune holds for three beats, with the note after it. */
const ringHeld = () => ringParts().flatMap(p => p.tune.notes.map((n, i) => ({ p, n, next: p.tune.notes[i + 1] })).filter(x => x.n.len === 12));
const sorted = list => [...list].sort();
/** The first pitch above one (way 1) or below it (way -1) that passes. It looks an octave far and no farther, so a broken tab fails a test and does not hang it. */
const nearest = (midi, way, ok) => Array.from({ length: 12 }, (_, k) => midi + way * (k + 1)).find(ok);

test('third song break: every note of the two melody tabs is in it at the same count, on the same string and fret, a measure for each of theirs', () => {
    const sizes = [];
    for (const p of ringParts()) {
        assert.deepStrictEqual([named(p.id).style, named(p.id).job, named(p.id).scale, T.check(named(p.id))], ['scruggs', 'break', 'D major', []], p.id);
        for (const n of p.tune.notes) assert.ok(inBreak(p, n), p.id + ' has no ' + n.s + '.' + n.f + ' at ' + n.t);
        // The melody tabs are the print’s [4], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], T.MEASURE).notes) assert.ok(sounded(p.id).some(b => b.t === q.t && b.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[25, 9, 9], [49, 16, 16]]);
    const [a, b] = ringParts(), first = named(a.id), second = named(b.id);
    assert.match(first.use, /^A pickup and eight measures, one for each measure of the melody tab, with a note on every count\. /);
    assert.match(first.use, / Every note of the melody is on the string and fret the melody tab has it, at the same count\. /);
    assert.match(second.use, /^Sixteen measures, one for each measure of the melody tab, to play straight after the first eight\. /);
    // "with a note on every count": one note starts on each of the eight counts of every measure but the pickup and the ending.
    const full = p => Array.from({ length: p.brk.measures }, (_, m) => m).filter(m => [0, 2, 4, 6, 8, 10, 12, 14].every(at => p.brk.notes.filter(x => x.t === m * T.MEASURE + at).length === 1));
    assert.deepStrictEqual([full(a), full(b)], [[1, 2, 3, 4, 5, 6, 7, 8], Array.from({ length: 15 }, (_, i) => i)]);
    // "Every note of the tune but one starts on a beat": 73 of the 74, and the other a count before one.
    const tune = ringParts().flatMap(p => p.tune.notes.map((n, i) => ({ p, n, next: p.tune.notes[i + 1] }))), off = tune.filter(x => x.n.t % 4);
    assert.deepStrictEqual([tune.length, tune.length - off.length, off.map(x => where(x.p, x.n) + ' ' + noteName(x.n) + ' at ' + x.n.t % T.MEASURE)], [74, 73, ['first 7 F♯ at 14']]);
    assert.match(SNG_HTML, /<li><b>Measure for measure,<\/b> as in the break above\. Every note of the tune but one starts on a beat, which leaves room for one note of a roll after it\.<\/li>/);
    // "The note that does not start on a beat is the quick F♯ that ends measure 7 of the first tab, a count before the E that
    // starts measure 8. Both are on the 4th string, so the thumb picks the F♯ and the E is pulled off."
    const [quick] = off, pulled = quick.next;
    assert.deepStrictEqual([quick.n.len, pulled.t - quick.n.t, where(a, pulled), pulled.t % T.MEASURE, noteName(pulled)], [2, 2, 'first 8', 0, 'E']);
    assert.deepStrictEqual([quick.n.s, quick.n.f, pulled.s, pulled.f, inBreak(a, quick.n).by, inBreak(a, pulled).by], [4, 4, 4, 2, 't', 'p']);
    assert.match(SNG_HTML, /<li><b>One note is pulled off\.<\/b> The note that does not start on a beat is the quick F♯ that ends measure 7 of the first tab, a count before the E that starts measure 8\. Both are on the 4th string, so the thumb picks the F♯ and the E is pulled off\. The tab writes the p after the 4 that ends measure 7, and the 2 that starts measure 8 has no finger under it\. Pull-offs are on <a href="\.\.\/scruggs\/#left-hand">the Scruggs page<\/a>\.<\/li>/);
    // "The tab writes the p after the 4 that ends measure 7, and the 2 that starts measure 8 has no finger under it": as drawn
    // four measures to a row, the 4th string's line of the second row ends 4p, and the last row has seven fingers for eight counts.
    const drawn = T.draw(first, 4).trimEnd().split('\n'), fourth = drawn.filter(line => line.startsWith('4 D |'));
    assert.deepStrictEqual([fourth.length, fourth[1].endsWith('-4p|'), fourth[2].startsWith('4 D |-2-'), drawn[drawn.length - 1].trim()], [3, true, true, 'i  m  t  i  m  t  i']);
    assert.match(file('scruggs/index.html'), /<section class="card" id="left-hand"[\s\S]*?data-lick="move-pull"[\s\S]*?<\/section>/);
    assert.ok(T.read(named('move-pull')).notes.some(n => n.by === 'p'));
    // One note of the tune is pulled off and not picked, and nothing else in either tab is slurred. The tab and the page say which.
    assert.deepStrictEqual(tune.filter(x => !'tim'.includes(inBreak(x.p, x.n).by)).map(x => where(x.p, x.n) + ' ' + noteName(x.n)), ['first 8 E']);
    assert.deepStrictEqual([a, b].map(p => p.brk.notes.filter(x => !'tim'.includes(x.by)).map(x => x.by).join('')), ['p', '']);
    assert.match(first.ask, / One note of the tune is pulled off and not picked: the E that starts measure 8, after the F♯ that ends measure 7\. /);
    // "Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and
    // measure 16 is the ending."
    const changed = id => { const bars = named(id).tab.split(' | '); return [bars.length, bars.slice(8).map((m, i) => (m === bars[i] ? 0 : i + 9)).filter(Boolean)]; };
    assert.deepStrictEqual([changed(b.id), changed(b.tuneId)], [[16, [10, 16]], [16, [10, 16]]]);
    const count3 = m => inMeasure(b, b.tune.notes, m).filter(n => n.t % T.MEASURE === 8).map(n => T.pitch(n.s, n.f) % 12);
    assert.deepStrictEqual([count3(2), count3(10)], [[pc('A♯')], [pc('B')]]);
    assert.match(second.use, / Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending\. /);
});

test('third song break: every note that is not the melody’s is a note of the chord named over it, and the 5th string is not played over G', () => {
    const odd = [], struck = [], counts = [], fifth = new Set(), fills = {}, lowD = [];
    for (const p of ringParts()) {
        const key = n => n.t + ' ' + n.s + ' ' + n.f, tune = new Set(p.tune.notes.map(key)), over = halvesOf(p), added = p.brk.notes.filter(n => !tune.has(key(n)));
        for (const n of added) {
            const chord = over[Math.floor(n.t / (T.MEASURE / 2))];
            assert.ok(IN_D[chord], p.id + ': a note at ' + n.t + ' has no chord named over it');
            if (!IN_D[chord].includes(noteName(n))) odd.push(where(p, n) + ' count ' + (n.t % T.MEASURE / 4 + 1) + ', ' + noteName(n) + ' under ' + chord);
            // A fill on the string where the tune is still holding a note strikes that note again, or cuts it short.
            const held = p.tune.notes.find(m => m.s === n.s && m.t < n.t && n.t < m.t + m.len);
            if (held) struck.push(where(p, n) + ', ' + n.s + '.' + n.f + ' while the tune holds ' + held.s + '.' + held.f);
            // The ending is listed apart: it is the one place a fill is fretted on the 1st string in D.
            const group = p.part === 'second' && Math.floor(n.t / T.MEASURE) === p.brk.measures - 1 ? 'ending' : chord;
            (fills[group] = fills[group] || new Set()).add(n.s + '.' + n.f);
            if (group === 'D' && n.s === 4) lowD.push(where(p, n));
        }
        for (const n of p.brk.notes.filter(x => x.s === 5)) fifth.add(n.f + ', ' + noteName(n) + ' under ' + over[Math.floor(n.t / (T.MEASURE / 2))] + (tune.has(key(n)) ? ', the tune’s' : ''));
        counts.push([p.brk.notes.length, tune.size, added.length]);
    }
    assert.deepStrictEqual(counts, [[65, 25, 40], [124, 49, 75]]);
    assert.deepStrictEqual([odd, struck], [[], []]);
    // "In D that is D, the 2nd string at fret 3 and the open 1st string, and the 5th string. Under the tune's highest notes, in
    // measures 1 and 9 of the second tab, the thumb also picks the open 4th string. In G it is the four long strings open, and the
    // 5th string is not played. In A7 it is C♯, the 2nd string at fret 2, and E, the 1st string at fret 2, and the 5th string: the
    // roll has no G."
    assert.deepStrictEqual(Object.fromEntries(Object.entries(fills).map(([group, places]) => [group, sorted(places)])),
        { D: ['1.0', '2.3', '4.0', '5.7'], A7: ['1.2', '2.2', '5.7'], G: ['1.0', '2.0', '3.0', '4.0'], ending: ['1.4', '2.3', '5.7'] });
    const [a, b] = ringParts(), first = named(a.id), second = named(b.id);
    const top = Math.max(...[a, b].flatMap(p => p.tune.notes.map(n => T.pitch(n.s, n.f))));
    assert.deepStrictEqual([lowD, [1, 9].map(m => T.pitch(inMeasure(b, b.tune.notes, m)[0].s, inMeasure(b, b.tune.notes, m)[0].f) === top)], [['second 1', 'second 9'], [true, true]]);
    // The 5th string is always written 7, where it sounds A, a note of D and of A7. The tune is never on it, and it is not played over G.
    assert.deepStrictEqual(sorted(fifth), ['7, A under A7', '7, A under D']);
    assert.deepStrictEqual([first.chords.includes('G'), second.chords.map((c, i) => (c === 'G' ? i + 1 : 0)).filter(Boolean)], [false, [2, 3, 10, 11]]);
    assert.match(second.ask, / In measures 2, 3, 10 and 11 the chord is G and the 5th string, which is hooked at A, is not played\. /);
    // "the roll has no G": where A7 is named, neither tab has one. The chord has.
    const a7 = p => named(p.id).chords.map((c, i) => (c === 'A7' ? i + 1 - p.lead : 0)).filter(Boolean);
    assert.deepStrictEqual([a7(a), a7(b)], [[3, 8], [7, 15]]);
    assert.deepStrictEqual(sorted(new Set([a, b].flatMap(p => a7(p).flatMap(m => inMeasure(p, p.brk.notes, m).map(noteName))))), ['A', 'C♯', 'E', 'F♯']);
    assert.ok(IN_D.A7.includes('G'));
    assert.match(SNG_HTML, /<li><b>The chord fills the gaps\.<\/b> Every other note is a note of the chord named over it\. In D that is D, the 2nd string at fret 3 and the open 1st string, and the 5th string\. Under the tune's highest notes, in measures 1 and 9 of the second tab, the thumb also picks the open 4th string\. In G it is the four long strings open, and the 5th string is not played\. In A7 it is C♯, the 2nd string at fret 2, and E, the 1st string at fret 2, and the 5th string: the roll has no G\.<\/li>/);
    assert.match(first.ask, / Measures 3 and 8 are named A7 because the piano has a seventh chord there, and the roll has no G: check whether you want one\.$/);
    assert.match(second.ask, / Measures 7 and 15 are named A7 and the roll has no G, as in the first eight\. /);
    // One note is outside the scale: the tune's own A♯, once. The break says so in the melody tab's words.
    const out = p => [...new Set(p.brk.notes.filter(n => !T.SCALES['D major'].includes(T.pitch(n.s, n.f) % 12)).map(n => T.pitch(n.s, n.f) % 12 + ' in measure ' + (Math.floor(n.t / T.MEASURE) + 1 - p.lead)))];
    assert.deepStrictEqual([out(a), out(b)], [[], [pc('A♯') + ' in measure 2']]);
    assert.deepStrictEqual([first.outside || [], second.outside], [[], named(b.tuneId).outside]);
    // "Check that pull-off, and the bar at fret 2 that measure 8 needs straight after it": all four long strings at fret 2, the
    // shape this page gives for A.
    assert.deepStrictEqual(sorted(new Set(inMeasure(a, a.brk.notes, 8).map(n => n.s + '.' + n.f))), ['1.2', '2.2', '3.2', '4.2', '5.7']);
    assert.match(named('brk-d-chords').use, /A is all four long strings at fret 2\.$/);
    assert.match(first.ask, / Check that pull-off, and the bar at fret 2 that measure 8 needs straight after it\. /);
    // "In measure 1 the tune comes down the 1st string from fret 4 to the open string while the 2nd string stays at fret 3"
    const m1 = inMeasure(b, b.brk.notes, 1);
    assert.deepStrictEqual([inMeasure(b, b.tune.notes, 1).map(n => n.s + '.' + n.f), m1.filter(n => n.s === 1).map(n => n.f), [...new Set(m1.filter(n => n.s === 2).map(n => n.f))]], [['1.4', '1.2', '1.0'], [4, 2, 0], [3]]);
    assert.match(second.ask, / In measure 1 the tune comes down the 1st string from fret 4 to the open string while the 2nd string stays at fret 3: check that reach\. /);
});

test('third song break: its chords are the piano part’s, moved from C up to D, and the page’s table and what it says of the reading are that reading', () => {
    const [a, b] = ringParts(), first = named(a.id), second = named(b.id), [one, two, again] = PIANO_1888;
    assert.deepStrictEqual(PIANO_1888.map(part => part.length), [8, 8, 8], 'the piano part was not read whole');
    // Each name is read from the notes: the two hands together have the chord's notes and no other, and the left hand has the
    // note the chord is named for. "Its left hand holds the note the chord is named for. In every measure but the last its right
    // hand rests on count 1 and plays notes of the chord on counts 2, 3 and 4, in the tab's counts."
    assert.deepStrictEqual([RIGHT_1888.length, RIGHT_1888[0], playsOn(RIGHT_1888), 4 * SONGS[RING.first[0]].unit], [4, 'rest', [2, 3, 4], T.MEASURE]);
    for (const [chord, [low, under, together]] of Object.entries(FIGURES_1888)) {
        assert.deepStrictEqual(sorted(new Set([low, under, ...together.split(' ')])), sorted(IN_C[chord].split(' ')), chord);
        assert.strictEqual(low, IN_C[chord].split(' ')[0], chord);
    }
    assert.deepStrictEqual(sorted(Object.keys(FIGURES_1888)), sorted(new Set(PIANO_1888.flat())));
    assert.match(SNG_HTML, /<li>The piano has one chord to a measure and never two\. Its left hand holds the note the chord is named for\. In every measure but the last its right hand rests on count 1 and plays notes of the chord on counts 2, 3 and 4, in the tab's counts\.<\/li>/);
    // A whole step up: "D for C, G for F and A7 for G7". The tab's key is the melody tabs', which were moved the same way.
    assert.deepStrictEqual(Object.keys(IN_C).map(c => toD(c) + ' for ' + c), ['D for C', 'G for F', 'A7 for G7']);
    assert.deepStrictEqual([IN_D.D, IN_D.G, IN_D.A7], [TONES.D, TONES.G, TONES.A7].map(notes => notes.split(' ')));
    for (const p of [a, b]) assert.deepStrictEqual([SONGS[p.tuneId].move, SONGS[p.tuneId].unit, 2 * SONGS[p.tuneId].unit], [2 - 12, 4, T.MEASURE / 2], p.tuneId);
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the notes of its piano part \[4\], which is in C\. The tab is in D, so each name is a whole step higher: D for C, G for F and A7 for G7\.<\/li>/);
    // One name to a measure, none over the pickup, and the second eight the same both times.
    assert.deepStrictEqual([first.chords, second.chords], [[''].concat(one.map(toD)), two.concat(again).map(toD)]);
    assert.deepStrictEqual([first.chords, second.chords], [['', 'D', 'D', 'A7', 'D', 'D', 'D', 'D', 'A7'], ['D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D', 'D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D']]);
    assert.deepStrictEqual(two, again);
    assert.ok(first.chords.concat(second.chords).every(c => typeof c === 'string'));
    assert.match(SNG_HTML, /<li>“First” is the first eight measures and “Second” the second eight, which the print writes out twice\. The piano part reads the same both times but for its last measure\.<\/li>/);
    // "Under the one pickup note at the start the piano rests, and the tab names no chord there. The three later pickup notes, on
    // count 4 of measures 4 and 8 of the first tab and of measure 8 of the second, are over the chord of their measure."
    // That the piano rests under the first and plays on under the others is the reading. Where the tune has them is checked.
    assert.deepStrictEqual([a.tune.notes[0].t, noteName(a.tune.notes[0]), a.tune.notes.filter(n => n.t < T.MEASURE).length, first.chords[0]], [12, 'A', 1, '']);
    assert.deepStrictEqual(ringHeld().filter(x => x.next && x.next.t === x.n.t + 12).map(x => where(x.p, x.next) + ' ' + noteName(x.next) + ' at ' + x.next.t % T.MEASURE), ['first 4 A at 12', 'first 8 A at 12', 'second 8 A at 12']);
    assert.match(SNG_HTML, /<li>Under the one pickup note at the start the piano rests, and the tab names no chord there\. The three later pickup notes, on count 4 of measures 4 and 8 of the first tab and of measure 8 of the second, are over the chord of their measure\.<\/li>/);
    // "The first time through, measure 4 of the second eight has a pause mark over the voice and over both hands of the piano. The
    // tab plays on, as its melody tab does." The mark over the voice is in the reading of the melody. Those over the piano are the reading.
    const print = fromPrint(SONGS[b.tuneId], T.MEASURE), paused = print.marks.filter(m => m.what === 'pause mark').map(m => print.notes[m.note]);
    assert.deepStrictEqual(paused.map(n => [Math.floor(n.t / T.MEASURE) + 1, n.t % T.MEASURE]), [[4, 0]]);
    assert.match(named(b.tuneId).from, /a pause mark over the first note of measure 4\./);
    assert.match(SNG_HTML, /<li>The first time through, measure 4 of the second eight has a pause mark over the voice and over both hands of the piano\. The tab plays on, as its melody tab does\.<\/li>/);
    // The table: each measure, what the piano has in C and what is named over that measure of the tab. The second eight's two
    // times through share a row.
    const rows = [['Pickup', 'no chord', 'none']].concat(one.map((c, k) => ['First ' + (k + 1), c, toD(c)]), two.map((c, k) => ['Second ' + (k + 1) + ' and ' + (k + 9), c, toD(c)]));
    assert.deepStrictEqual(table('ringlets-chords'), rows);
    assert.strictEqual(rows.length, 1 + 8 + 8);
    rows.slice(1).forEach(([, , name], k) => assert.strictEqual(name, k < 8 ? first.chords[k + 1] : second.chords[k - 8], 'row ' + (k + 1)));
    for (const p of [a, b]) assert.match(named(p.id).from, /^Written for this page on the melody tab above, whose notes are the 1888 printing’s \[4\]\. The chords are read from the piano part of that printing \[4\], moved from C up to D\./, p.id);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “I'll Twine 'Mid the Ringlets” were read by eye from the piano part on one scan of the 1888 printing, each measure on an enlarged image\. \[4\] The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
    assert.match(SNG_HTML, /J\. P\. Webster, “I'll Twine 'Mid the Ringlets,” words by Maud Irving<\/a>, Boston: Oliver Ditson &amp; Co\., copyright 1888\. A scan of the copy the Library of Congress holds/);
});

test('third song break: what it says of its fingers, its rolls, the 5th string and its ending is what it plays', () => {
    const [a, b] = ringParts(), first = named(a.id), second = named(b.id);
    // "the thumb picks every note of the tune on the 3rd and 4th strings but the one that is pulled off, the index every one on
    // the 2nd and the middle every one on the 1st"
    const notPicked = [];
    for (const p of [a, b]) for (const n of p.tune.notes) {
        const by = inBreak(p, n).by;
        if (by === 'p') notPicked.push(where(p, n) + ', string ' + n.s);
        else assert.strictEqual(by, n.s >= 3 ? 't' : n.s === 2 ? 'i' : 'm', where(p, n) + ' at ' + n.t % T.MEASURE);
    }
    assert.deepStrictEqual(notPicked, ['first 8, string 4']);
    assert.deepStrictEqual(asc([...new Set([a, b].flatMap(p => p.tune.notes.map(n => n.s)))]), [1, 2, 3, 4]);
    assert.match(SNG_HTML, /<li><b>The string decides the finger,<\/b> as in both rolled breaks above: the thumb picks every note of the tune on the 3rd and 4th strings but the one that is pulled off, the index every one on the 2nd and the middle every one on the 1st\.<\/li>/);
    // "In measures 2 and 3 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody."
    const hand = (p, m) => inMeasure(p, p.brk.notes, m).map(n => n.by).join(''), roll = id => picks(id).map(n => n.by).join('');
    const alternating = p => Array.from({ length: p.brk.measures - p.lead }, (_, i) => i + 1).filter(m => hand(p, m) === roll('roll-alternating-thumb'));
    assert.strictEqual(roll('roll-alternating-thumb'), 'titmtitm');
    assert.deepStrictEqual([alternating(a), alternating(b)], [[2, 3], [4, 5, 7, 12, 13, 15]]);
    for (const p of [a, b]) for (const m of alternating(p)) assert.ok(inMeasure(p, p.tune.notes, m).every(n => inBreak(p, n).by === 't'), p.part + ' ' + m);
    assert.match(first.use, / In measures 2 and 3 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody\.$/);
    assert.match(second.use, / In measures 4, 5 and 7, and again in 12, 13 and 15, the hand is the alternating thumb roll’s and the thumb has the melody\.$/);
    // "Three times the tune holds a note for three beats and then has one more on count 4: in measures 4 and 8 of the first tab and
    // in measure 8 of the second. Under the held note the hand goes thumb, index, middle twice over, that roll's order, and then the
    // thumb takes the note on count 4. In measure 8 of the first tab the pull-off is in the first thumb's place."
    const then = ringHeld().filter(x => x.next && x.next.t === x.n.t + 12), under = then.map(x => hand(x.p, Math.floor(x.n.t / T.MEASURE) + 1 - x.p.lead));
    assert.deepStrictEqual([ringHeld().length, then.map(x => where(x.p, x.n))], [4, ['first 4', 'first 8', 'second 8']]);
    assert.deepStrictEqual([roll('roll-forward').slice(0, 7), under.map(h => h.slice(0, 7))], ['timtimt', ['timtimt', 'pimtimt', 'timtimt']]);
    for (const x of then) assert.deepStrictEqual([inBreak(x.p, x.next).by, x.next.t % T.MEASURE / 4 + 1, x.p.brk.notes.filter(n => n.t < x.next.t && n.t >= x.n.t).length], ['t', 4, 6], where(x.p, x.n));
    assert.match(SNG_HTML, /<li><b>A held note leaves room for a forward roll\.<\/b> \[11\] Three times the tune holds a note for three beats and then has one more on count 4: in measures 4 and 8 of the first tab and in measure 8 of the second\. Under the held note the hand goes thumb, index, middle twice over, that roll's order, and then the thumb takes the note on count 4\. In measure 8 of the first tab the pull-off is in the first thumb's place\.<\/li>/);
    // "played as in C and D without a capo: the 5th string is hooked at fret 7 and the tab writes it 7. It sounds A, which is a
    // note of the D chord and of A7." Both tabs play it, at no other fret.
    assert.match(SNG_HTML, /<li><b>In D, with the 5th string at A\.<\/b> The melody tabs are in D, so the break is too, played as in “C and D without a capo” on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a>: the 5th string is hooked at fret 7 and the tab writes it 7\. It sounds A, which is a note of the D chord and of A7\.<\/li>/);
    assert.match(BRK_HTML, /<li><b>D:<\/b> the chords are D, G and A, and the 5th string is raised to A, hooked at fret 7\. \[12\] \[13\]/);
    assert.match(named('brk-d-chords').use, /^The same roll with the 5th string hooked at fret 7, so the tab writes it 7 and it sounds A\./);
    assert.match(first.use, / The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A\. /);
    assert.match(first.ask, /^Hook the 5th string at fret 7 first\. /);
    assert.deepStrictEqual([a, b].map(p => [...new Set(p.brk.notes.filter(n => n.s === 5).map(n => n.f))]), [[7], [7]]);
    assert.deepStrictEqual([T.NAMES[T.pitch(5, 7) % 12], IN_D.D.includes('A'), IN_D.A7.includes('A'), IN_D.G.includes('A')], ['A', true, true, false]);
    for (const id of [a.tuneId, b.tuneId]) assert.strictEqual(named(id).scale, 'D major', id);
    // "In its last measure under the voice the piano has its low note, then one chord half-way through the measure. The tab has the
    // tune's last note, the open 4th string, then on count 3, half-way through, a pinch of the D chord: F♯, the 1st string at fret 4,
    // D, the 2nd string at fret 3, and the 5th string." What the piano has there is the reading: one chord, on the third of the
    // print's four eighth notes, which is count 3 of the tab and half-way through its measure.
    assert.deepStrictEqual([playsOn(RIGHT_LAST_1888), (3 - 1) * SONGS[RING.second[0]].unit, T.MEASURE / 2], [[3], 8, 8]);
    const end = inMeasure(b, b.brk.notes, 16), last = b.tune.notes[b.tune.notes.length - 1];
    assert.strictEqual(measure(b.id, 15), 't4.0:8 m1.4+i2.3+t5.7:4 r:4');
    assert.deepStrictEqual(end.map(n => [n.t % T.MEASURE / 4 + 1, n.s + '.' + n.f, n.by, noteName(n)]), [[1, '4.0', 't', 'D'], [3, '1.4', 'm', 'F♯'], [3, '2.3', 'i', 'D'], [3, '5.7', 't', 'A']]);
    assert.deepStrictEqual([last.t, last.s, last.f, sorted(new Set(end.slice(1).map(noteName))), PIANO_1888[2][7], second.chords[15]], [15 * T.MEASURE, 4, 0, sorted(IN_D.D), 'C', 'D']);
    assert.match(SNG_HTML, /<li><b>The ending follows the piano\.<\/b> In its last measure under the voice the piano has its low note, then one chord half-way through the measure\. The tab has the tune's last note, the open 4th string, then on count 3, half-way through, a pinch of the D chord: F♯, the 1st string at fret 4, D, the 2nd string at fret 3, and the 5th string\.<\/li>/);
    assert.match(second.from, / Measure 16 follows the piano’s last measure under the voice: its low note, then one chord\.$/);
    assert.match(second.ask, / Measure 16 ends on a pinch of three strings: check that it is an ending you would use\.$/);
    // No measure of either tab is a measure of the Scruggs page, and neither tab is said to use a stock phrase.
    const theirs = new Set(PAGES.scruggs.flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([first, second].map(l => l.tab.split(' | ').filter(m => theirs.has(m))), [[], []]);
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
    // "to play straight after the first eight": joined into one tab the two still pass every rule, so the last note of the first
    // eight and the first of the second fall under the hand.
    const runOn = l => Object.assign({}, first, { chords: first.chords.concat(l.chords), tab: first.tab + ' | ' + l.tab, outside: l.outside });
    passes(runOn(second), 'the first eight run on into the second');
    // The same check on a second tab that passes alone but opens on the finger and string the first ends on: the join is what is refused.
    const clash = Object.assign({}, second, { tab: second.tab.replace('m1.4 t5.7 i2.3 t4.0', 'i2.3 t5.7 m1.4 t4.0') });
    assert.notStrictEqual(clash.tab, second.tab);
    passes(clash, 'the changed second tab alone');
    refuses(runOn(clash), 'measure 10, count 1, string 2 fret 3: the index picks twice in a row');
    assert.match(second.ask, /^Play it after the first eight and listen for the join\. /);
});

// ---- The third song in single-string style ------------------------------------------

const RING_SINGLE = { first: ['brk-ringlets-a', 'brk-ringlets-a-single'], second: ['brk-ringlets-b', 'brk-ringlets-b-single'] };

test('third song, single string: every note of the two melody tabs is picked in it at the same count and pitch by the same finger, over the rolled break’s chords, and only the higher D changes string', () => {
    const [a, b] = ringParts(RING_SINGLE), first = named(a.id), second = named(b.id), sizes = [], moved = {};
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['single-string', 'break', 'D major', []], p.id);
        for (const n of p.tune.notes) {
            const x = picks(p.id).find(q => q.t === n.t && high(q) === high(n));
            assert.strictEqual((x || {}).by, n.by, p.id + ': ' + noteName(n) + ' at ' + n.t);
            if (place(x) !== place(n)) (moved[place(n) + ' to ' + place(x)] = moved[place(n) + ' to ' + place(x)] || []).push(where(p, n));
        }
        // The melody tabs are the print’s [4], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], T.MEASURE).notes) assert.ok(sounded(p.id).some(s => s.t === q.t && s.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        assert.deepStrictEqual(l.chords, named(RING[p.part][1]).chords, p.id);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[25, 9, 9], [49, 16, 16]]);
    assert.match(SNG_HTML, /<h2 id="ringlets-break-single-title">The third song in single-string style<\/h2>\s*<p class="small prose">“I'll Twine 'Mid the Ringlets” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-ringlets-a-single"><\/div>\s*<div data-lick="brk-ringlets-b-single"><\/div>\s*<\/div>/);
    // "The higher D goes from the open 1st string to the 2nd string at fret 3, its place in the D shape", every time and nothing else does.
    assert.match(SNG_HTML, /<li><b>One note of the tune moves\.<\/b> The higher D goes from the open 1st string to the 2nd string at fret 3, its place in the D shape\. C♯ and B are on that string too, so a line down from D stays on it\. Every other note of the tune is where the melody tab has it\. All of them are picked, where the rolled break pulls one off\.<\/li>/);
    assert.deepStrictEqual(moved, { '1.0 to 2.3': ['first 1', 'first 5', 'first 6', 'second 1', 'second 3', 'second 9', 'second 11'] });
    const down = [a, b].flatMap(p => p.brk.notes.filter((n, i, all) => i && place(all[i - 1]) === '2.3' && ['C♯', 'B'].includes(noteName(n))).map(place));
    assert.deepStrictEqual([down.length, sorted(new Set(down))], [9, ['2.0', '2.2']]);
    assert.strictEqual(ringParts().flatMap(p => p.tune.notes.filter(n => inBreak(p, n).by === 'p')).length, 1);
    // What the tabs say of themselves. The two hands keep to the beat and the notes between, but for the hammer-ons and the last pinch.
    const slurs = p => p.brk.notes.filter(n => !'tim'.includes(n.by)).map(n => where(p, n) + ' ' + n.by + place(n)), bars = id => named(id).tab.split(' | ');
    for (const p of [a, b]) for (const n of p.brk.notes.filter(x => 'tim'.includes(x.by) && x.t !== 15 * T.MEASURE + 8)) assert.strictEqual(n.by, n.t % 4 ? 'i' : 't', p.id + ' at ' + n.t);
    assert.deepStrictEqual([slurs(a), slurs(b)], [['first 4 h4.2'], ['second 8 h4.2']]);
    assert.match(first.use, /^A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords\. Every note of the melody is picked, at the count and pitch the melody tab has\. The higher D of it is on the 2nd string at fret 3, and every other note is where the melody tab has it\. The thumb picks on the beats and the index between them, where one note is hammered on instead\. Measures 1 and 5 have the same three notes of the melody: measure 1 picks the long A again on count 2, and measure 5 goes up to D there\.$/);
    // Those two measures: the same notes of the tune, and what the thumb has on count 2, where the tune is still holding its A.
    const [one, five] = [1, 5].map(m => ({ tune: inMeasure(a, a.tune.notes, m).map(n => n.t % T.MEASURE + ' ' + noteName(n)), two: inMeasure(a, a.brk.notes, m).filter(n => n.t % T.MEASURE === 4).map(n => n.by + place(n) + ' ' + noteName(n)) }));
    assert.deepStrictEqual([one.tune, five.tune, one.two, five.two], [['0 A', '8 B', '12 D'], ['0 A', '8 B', '12 D'], ['t3.2 A'], ['t2.3 D']]);
    assert.match(second.use, /^Sixteen measures, one for each measure of the melody tab, to play straight after the first eight\. The higher D of the melody is again on the 2nd string at fret 3, and every other note is where the melody tab has it\. Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending\.$/);
    assert.deepStrictEqual([b.id, b.tuneId].map(id => bars(id).slice(8).map((m, i) => (m === bars(id)[i] ? 0 : i + 9)).filter(Boolean)), [[10, 16], [10, 16]]);
    for (const l of [first, second]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1888 printing’s \[4\]\. The chords are the rolled break’s, read from the piano part of that printing \[4\] and moved from C up to D\./, l.id);
});

test('third song, single string: every beat has a note, and how far apart two beats are decides the note between them, but for the gaps the page names', () => {
    const [a, b] = ringParts(RING_SINGLE), M = T.MEASURE, KEY = T.SCALES['D major'], shift = a.brk.measures * M, when = (p, n) => n.t + (p === b ? shift : 0);
    // The two tabs as one line, up to the last note of the tune. What comes after that one is the ending.
    const line = [a, b].flatMap(p => p.brk.notes.map(n => ({ p, n, t: when(p, n) }))).filter(x => x.t <= shift + 15 * M), sung = new Set([a, b].flatMap(p => p.tune.notes.map(n => when(p, n))));
    const beats = line.filter(x => x.t % 4 === 0), held = beats.filter(x => !sung.has(x.t)), tones = x => IN_D[named(x.p.id).chords[measureOf(x.n)] || 'D'].map(pc);
    assert.match(SNG_HTML, /<li><b>First, a note on every beat\.<\/b> The beats are the thumb's\. Where the tune holds a note, the thumb plays a note of the chord\. The tune's own note again keeps the song plainest, as on count 2 of measure 1 in the first tab\. Another one moves the line more: measure 5 of that tab has the same notes of the tune and goes up to D there\.<\/li>/);
    assert.ok(beats.every((x, i) => x.t === 12 + 4 * i && x.n.by === 't'), 'a beat has no thumb note');
    assert.deepStrictEqual([beats.length, held.length, held.filter(x => !tones(x).includes(pcOf(x.n))).map(x => where(x.p, x.n) + ' ' + noteName(x.n))], [94, 21, []]);
    // Two beats and the one note between them. How far apart they are is counted in steps of the D scale, and the A♯ counts as the B it leans on.
    const rung = m => { let k = 0; for (let p = 40; p < m; p++) if (KEY.includes(p % 12)) k++; return k; }, climb = (m, set) => nearest(m, 1, x => set.includes(x % 12));
    const pairs = beats.slice(0, -1).map((x, i) => {
        const next = beats[i + 1], mid = line.filter(y => y.t > x.t && y.t < next.t), [from, to, put] = [x, next, mid[0]].map(y => high(y.n)), far = Math.abs(rung(to) - rung(from)), top = Math.max(from, to);
        assert.strictEqual(mid.length, 1, where(x.p, x.n));
        const kind = from === to ? 'same' : far < 2 ? 'step' : far === 2 ? 'third' : 'further';
        const rule = kind === 'same' ? put === climb(from, tones(x)) : kind === 'step' ? put === climb(top, KEY) : KEY.includes(put % 12) && put > Math.min(from, to) && put < top;
        return { kind, rule, own: sung.has(mid[0].t), mid: mid[0].n, at: where(x.p, x.n) + ' count ' + (x.n.t % M / 4 + 1), names: [x, mid[0], next].map(y => noteName(y.n)).join(' ') };
    });
    const [own, gap] = [true, false].map(is => pairs.filter(g => g.own === is)), other = gap.filter(g => !g.rule);
    assert.deepStrictEqual([pairs.length, ...['third', 'further', 'step', 'same'].map(k => [k, gap.filter(g => g.kind === k && g.rule).length, gap.filter(g => g.kind === k).length].join(' '))], [93, 'third 28 30', 'further 16 16', 'step 31 32', 'same 10 14']);
    assert.match(SNG_HTML, /<li><b>Then one note in each gap\.<\/b> How far apart the two beats are decides it\. These examples are in the first tab:\s*<ul class="plain">\s*<li>A third apart: the scale note between them\. A&nbsp;G&nbsp;F♯&nbsp;E&nbsp;D in measure 2\.<\/li>\s*<li>Further apart: a note somewhere between them\. A&nbsp;B&nbsp;D in measure 5, F♯&nbsp;A&nbsp;D in measure 4\.<\/li>\s*<li>A step apart: the scale note above both\. F♯&nbsp;G&nbsp;E&nbsp;F♯&nbsp;D, from count 3 of measure 3 into measure 4\.<\/li>\s*<li>The same note twice: the next note of the chord above it\. F♯&nbsp;A&nbsp;F♯&nbsp;A&nbsp;F♯, from count 3 of measure 6 into measure 7\.<\/li>\s*<\/ul>\s*<\/li>/);
    // Each example is where the page says it is, and of the kind it is given for.
    const shown = [['first 2 count 1', 2], ['first 5 count 1', 1], ['first 4 count 2', 1], ['first 3 count 3', 2], ['first 6 count 3', 2]].map(([at, k]) => { const i = pairs.findIndex(g => g.at === at); return pairs.slice(i, i + k).map(g => g.kind + ' ' + g.names).join(', '); });
    assert.deepStrictEqual(shown, ['third A G F♯, third F♯ E D', 'further A B D', 'further F♯ A D', 'step F♯ G E, step E F♯ D', 'same F♯ A F♯, same F♯ A F♯']);
    assert.match(SNG_HTML, /<li><b>Seven gaps go another way\.<\/b> Twice a pickup's A leads to another A, at the start of the first tab and at the end of its measure 4, and G goes between them\. The other five are in the second tab: the open 1st string, on the “and” of 1 in measures 1, 2, 9 and 10 and on the “and” of 3 in measure 2\. It is D, a note of both chords there\. One more gap the tune fills itself, with the quick F♯ that ends measure 7 of the first tab\.<\/li>/);
    assert.deepStrictEqual(other.map(g => g.at + ', ' + g.names + ', ' + place(g.mid)), ['pickup count 4, A G A, 3.0', 'first 4 count 4, A G A, 3.0', 'second 1 count 1, F♯ D F♯, 1.0', 'second 2 count 1, B D G, 1.0', 'second 2 count 3, B♭ D B, 1.0', 'second 9 count 1, F♯ D F♯, 1.0', 'second 10 count 1, B D G, 1.0']);
    assert.deepStrictEqual([own.map(g => g.at + ', ' + g.names), sorted(new Set([1, 2, 9, 10].map(m => named(b.id).chords[m - 1]))), IN_D.D.includes('D') && IN_D.G.includes('D')], [['first 7 count 4, A F♯ E'], ['D', 'G'], true]);
    assert.match(SNG_HTML, /<li><b>Take it to another tune\.<\/b> Nothing in that rule belongs to this song\. Start from a melody you can already play\. Put a note of the chord on each beat where it holds a note, then fill the gaps\.<\/li>/);
});

test('third song, single string: the G of A7, the notes outside the key and what its tabs ask him to listen for are in the line', () => {
    const [a, b] = ringParts(RING_SINGLE), first = named(a.id), second = named(b.id), M = T.MEASURE, KEY = T.SCALES['D major'];
    // Where in each A7 measure the G is, in sixteenths: count 2 starts at 4, and 2, 6 and 10 are between beats.
    const sevenths = of => ringParts(of).flatMap(p => named(p.id).chords.map((c, i) => (c === 'A7' ? i + 1 - p.lead : 0)).filter(Boolean).map(m => [p.part, m, ...inMeasure(p, p.brk.notes, m).filter(n => noteName(n) === 'G').map(n => n.t % M)].join(' ')));
    assert.deepStrictEqual([sevenths(RING_SINGLE), sevenths(RING)], [['first 3 4 10', 'first 8 4', 'second 7 2 6 10', 'second 15 2 6 10'], ['first 3', 'first 8', 'second 7', 'second 15']]);
    assert.strictEqual(IN_D.A7[3], 'G');
    assert.match(SNG_HTML, /<li><b>A7 has its G\.<\/b> The rolled break leaves it out\. Here it is in every A7 measure: on count 2 of measures 3 and 8 of the first tab, and between the beats in measures 7 and 15 of the second\.<\/li>/);
    assert.match(first.ask, /^Listen for whether the song can still be heard through the line\. Say which you would rather have on the long A, measure 1 or measure 5, and whether you like the G in measures 3 and 8, the seventh of A7, which the rolled break leaves out\. /);
    // One note is outside the key: the tune's own A♯, once. The break says so in the melody tab's words.
    const out = p => p.brk.notes.filter(n => !KEY.includes(pcOf(n))).map(n => where(p, n) + ' at ' + n.t % M + ' ' + place(n));
    assert.deepStrictEqual([out(a), out(b), first.outside || [], second.outside], [[], ['second 2 at 8 3.3'], [], named(b.tuneId).outside]);
    assert.match(second.ask, /^Play it after the first eight and listen for the join\. Say whether you like two sounds: the D straight after the A♯ in measure 2, and the C♯ over the G chord at the end of measures 2, 3, 10 and 11\. /);
    const sharp = b.brk.notes.findIndex(n => pcOf(n) === pc('A♯')), over = second.chords.map((c, i) => (c === 'G' ? i + 1 : 0)).filter(Boolean);
    assert.deepStrictEqual([noteName(b.brk.notes[sharp + 1]), over, over.map(m => noteName(inMeasure(b, b.brk.notes, m).pop()))], ['D', [2, 3, 10, 11], ['C♯', 'C♯', 'C♯', 'C♯']]);
});

test('third song, single string: what it says of its two hands, its ending and running on is what it plays', () => {
    const [a, b] = ringParts(RING_SINGLE), first = named(a.id), second = named(b.id), M = T.MEASURE, own = file('single-string/index.html');
    // "Apart from the 5th string in the last pinch, every fretted note is at frets 2 to 5, so each finger has its own fret."
    assert.match(SNG_HTML, /<li><b>The hand stays in one place\.<\/b> Apart from the 5th string in the last pinch, every fretted note is at frets 2 to 5, so each finger has its own fret: the index 2, the middle 3, the ring 4 and the little finger 5\. Both D scales in Bill Evans's book are fingered that way\. \[9\] <a href="\.\.\/single-string\/#positions">The D shape<\/a> is in the same frets: 4 2 3 4, from the 4th string to the 1st\.<\/li>/);
    const fretted = [a, b].flatMap(p => p.brk.notes.filter(n => n.f).map(n => ({ p, n }))), [fifth, long] = [true, false].map(is => fretted.filter(x => (x.n.s === 5) === is));
    assert.deepStrictEqual([asc([...new Set(long.map(x => x.n.f))]), fifth.map(x => where(x.p, x.n) + ' at ' + x.n.t % M + ' ' + place(x.n))], [[2, 3, 4, 5], ['second 16 at 8 5.7']]);
    // The letter printed over each fretted note of the chapter's two D scales [9], read off its page image on 2026-12-27: the same letter at a fret on every string.
    const EVANS_D = { open: { 2: 'i', 4: 'r', 5: 'p' }, closed: { 2: 'i', 3: 'm', 4: 'r', 5: 'p' } }, FINGER = { 2: 'i', 3: 'm', 4: 'r', 5: 'p' };
    for (const scale of Object.values(EVANS_D)) for (const [fret, letter] of Object.entries(scale)) assert.strictEqual(letter, FINGER[fret], fret);
    assert.match(source(9), /^<li>Bill Evans, <i>Bluegrass Banjo For Dummies<\/i>: <a href="https:\/\/www\.dummies\.com\/assets\/9781394152902-ch12_Tab\.pdf">the tab its publisher posts for the chapter on single-string playing<\/a>\. Read for the fretting fingers of its two D scales\. No exercise, lick or tune was copied from it\.<\/li>$/);
    const shape = /D shape: D is <b class="mark">([\d ]+)<\/b>/.exec(own)[1].split(' ').map((f, i) => ({ s: 4 - i, f: Number(f) }));
    assert.deepStrictEqual([shape.map(place), shape.map(noteName)], [['4.4', '3.2', '2.3', '1.4'], ['F♯', 'A', 'D', 'F♯']]);
    // One finger on two strings: every time the same fret comes twice running on two strings, it is A and C♯ at fret 2.
    const across = [a, b].flatMap(p => p.brk.notes.map((n, i, all) => [all[i - 1], n]).filter(([x, n]) => x && n.f && x.f === n.f && x.s !== n.s && x.t < n.t).map(([x, n]) => where(p, x) + ' ' + place(x) + ' to ' + where(p, n) + ' ' + place(n)));
    assert.deepStrictEqual(across, ['first 1 3.2 to first 1 2.2', 'first 8 3.2 to first 8 2.2', 'second 3 2.2 to second 4 3.2', 'second 5 3.2 to second 5 2.2', 'second 6 2.2 to second 6 3.2', 'second 11 2.2 to second 12 3.2', 'second 13 3.2 to second 13 2.2', 'second 14 2.2 to second 14 3.2']);
    assert.deepStrictEqual([{ s: 3, f: 2 }, { s: 2, f: 2 }].map(noteName), ['A', 'C♯']);
    assert.match(SNG_HTML, /<li><b>One finger, two strings\.<\/b> A is the 3rd string at fret 2 and C♯ is the 2nd string at fret 2\. Eight times one comes straight after the other\. Lay the index across both\.<\/li>/);
    // The index straight after the thumb, onto a lower string: once, and it is the tune's own note.
    const back = [a, b].flatMap(p => picks(p.id).map((n, i, all) => [all[i - 1], n]).filter(([x, n]) => x && x.by === 't' && n.by === 'i' && n.t - x.t === 2 && n.s > x.s).map(([x, n]) => where(p, n) + ' at ' + n.t % M + ', ' + x.s + ' to ' + place(n) + ' ' + noteName(n)));
    assert.deepStrictEqual([back, a.tune.notes.some(n => n.t === 7 * M + 14 && place(n) === '4.4')], [['first 7 at 14, 3 to 4.4 F♯'], true]);
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> Only once does the index go back to a lower string straight after the thumb: for that quick F♯\. <a href="\.\.\/single-string\/#right-hand">The single-string page<\/a> has a drill for the crossing\.<\/li>/);
    // What the tabs ask him to check by hand.
    assert.match(first.ask, / Check three things by hand\. In measures 1 and 8 one finger covers A and C♯, across the 3rd and 2nd strings at fret 2\. Measure 7 ends with the index on the 4th string straight after the thumb has picked the 3rd\. Measure 8 ends on E, the 2nd string at fret 5, for the little finger\.$/);
    assert.deepStrictEqual([a.brk.notes.slice(-1)[0]].map(n => where(a, n) + ' ' + noteName(n) + ' ' + place(n)), ['first 8 E 2.5']);
    assert.match(second.ask, / Check one finger across A and C♯ again, from measure 3 into measure 4 and from measure 5 into measure 6\. Hook the 5th string at fret 7 before you start: only the last pinch plays it\.$/);
    // The ending is the rolled break's, and the pickup's two notes fill the beat it leaves empty.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 16 of the second tab is the one the rolled break ends on, with the 5th string hooked at fret 7 for its pinch\. Its last beat is a rest, which is where the pickup goes when you play the song again\. Either first tab can run on into either second one, so you can change style half-way\.<\/li>/);
    assert.deepStrictEqual([measure(b.id, 15), / r:4$/.test(measure(b.id, 15)), a.brk.notes.filter(n => n.t < M).map(n => n.t)], [measure(RING.second[1], 15), true, [12, 14]]);
    assert.match(second.from, / Measure 16 is the rolled break’s too: it follows the piano’s last measure under the voice\.$/);
    for (const x of [RING, RING_SINGLE]) for (const y of [RING, RING_SINGLE]) passes(joined(named(x.first[1]), named(y.second[1])), x.first[1] + ' into ' + y.second[1]);
    // The same check on a rolled second tab that passes alone but opens on the string and finger this first tab ends on: the join is what is refused.
    const rolled = named(RING.second[1]), clash = Object.assign({}, rolled, { tab: rolled.tab.replace('m1.4 t5.7 i2.3 t4.0', 'i2.3 t5.7 m1.4 t4.0') });
    assert.notStrictEqual(clash.tab, rolled.tab);
    passes(clash, 'the changed second tab alone');
    refuses(joined(first, clash), 'measure 10, count 1, string 2 fret 3: the index picks twice in a row');
    // No measure of either tab is a measure of the pages of licks, and neither tab is said to use a stock phrase.
    const theirs = new Set(['scruggs', 'single-string', 'melodic'].flatMap(page => PAGES[page]).flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([first, second].map(l => l.tab.split(' | ').filter(m => theirs.has(m))), [[], []]);
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
});

// ---- The third song in melodic style ------------------------------------------------

const RING_MELODIC = { first: ['brk-ringlets-a', 'brk-ringlets-a-melodic'], second: ['brk-ringlets-b', 'brk-ringlets-b-melodic'] };
/** The song straight through, the first eight and then the second: the tune and the line, each note with its tab, itself and its time. */
const ringThrough = of => {
    const [a, b] = ringParts(of), shift = a.brk.measures * T.MEASURE, all = pick => [a, b].flatMap(p => pick(p).map(n => ({ p, n, t: n.t + (p === b ? shift : 0) })));
    return { a, b, tune: all(p => p.tune.notes), line: all(p => p.brk.notes) };
};

test('third song, melodic: every note of the two melody tabs is in it at its count and pitch, all but one of them picked, over the rolled break’s chords, and the ones that move are the ones the page says', () => {
    const [a, b] = ringParts(RING_MELODIC), first = named(a.id), second = named(b.id), sizes = [], moved = {}, stayed = [], slurred = [], bars = id => named(id).tab.split(' | '), M = T.MEASURE;
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['melodic', 'break', 'D major', []], p.id);
        for (const n of p.tune.notes) {
            const x = p.brk.notes.find(q => q.t === n.t && high(q) === high(n)), key = noteName(n) + ' ' + place(n) + ' to ' + place(x || n);
            assert.ok(x, p.id + ': no ' + noteName(n) + ' at ' + n.t);
            if (!'tim'.includes(x.by)) slurred.push(where(p, n) + ' at ' + n.t % M + ' ' + written(x));
            if (place(x) !== place(n)) (moved[key] = moved[key] || []).push(where(p, n) + (n.t % M === 12 ? ' count 4' : ''));
            else if (noteName(n) === 'A') stayed.push(where(p, n));
        }
        // The melody tabs are the print’s [4], so the break is too. Held to the print itself as well, by pitch.
        for (const q of fromPrint(SONGS[p.tuneId], M).notes) assert.ok(sounded(p.id).some(s => s.t === q.t && s.midi === q.midi), p.id + ': the print’s note at ' + q.t);
        for (const id of [RING, RING_SINGLE].map(of => of[p.part][1])) assert.deepStrictEqual([l.chords, p.brk.measures], [named(id).chords, T.read(named(id)).measures], id);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual([sizes, slurred], [[[25, 9, 9], [49, 16, 16]], ['first 7 at 14 p4.4']]);
    assert.match(SNG_HTML, /<h2 id="ringlets-break-melodic-title">The third song in melodic style<\/h2>\s*<p class="small prose">“I'll Twine 'Mid the Ringlets” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-ringlets-a-melodic"><\/div>\s*<div data-lick="brk-ringlets-b-melodic"><\/div>\s*<\/div>/);
    // Which notes of the tune move: each goes one string lower, and three of its fourteen A's stay.
    assert.deepStrictEqual(moved, { 'A 3.2 to 4.7': ['pickup count 4', 'first 1', 'first 2', 'first 4 count 4', 'first 5', 'first 8 count 4', 'second 4', 'second 5 count 4', 'second 8 count 4', 'second 12', 'second 13 count 4'],
        'E 1.2 to 2.5': ['second 1', 'second 9'], 'C♯ 2.2 to 3.6': ['second 3', 'second 11'], 'B 2.0 to 3.4': ['second 3 count 4', 'second 11 count 4'] });
    assert.deepStrictEqual(stayed, ['first 7', 'second 6', 'second 14']);
    for (const key of Object.keys(moved)) assert.strictEqual(Number(key[key.length - 3]), Number(/ (\d)\./.exec(key)[1]) + 1, key);
    // What the tabs say of themselves.
    assert.match(first.use, /^A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords\. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A\. Every note of the melody is at the count and pitch the melody tab has, and all but one are picked: the quick F♯ that ends measure 7 is pulled off\. The A of it is on the next lower string, at fret 7, except in measure 7\. Every other note is where the melody tab has it\. Measures 1 and 5 are the same but for the last note, which depends on where the tune goes next\.$/);
    const [one, five] = [1, 5].map(m => bars(a.id)[m].split(' '));
    assert.deepStrictEqual([one.slice(0, -1), one.pop() === five.pop()], [five.slice(0, 7), false]);
    assert.match(second.use, /^Sixteen measures, one for each measure of the melody tab, to play straight after the first eight\. Every note of the melody is picked, at the count and pitch the melody tab has\. The A is again on the next lower string, except in measures 6 and 14\. So are the high E, the C♯, and the B on count 4 of measures 3 and 11\. Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending\.$/);
    assert.deepStrictEqual([b.id, b.tuneId].map(id => bars(id).slice(8).map((m, i) => (m === bars(id)[i] ? 0 : i + 9)).filter(Boolean)), [[10, 16], [10, 16]]);
    // Where their notes come from: the places beside the D scale of the chapter on melodic playing [10], and the breaks page's own above it.
    for (const l of [first, second]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1888 printing’s \[4\]\. The chords are the rolled break’s, read from the piano part of that printing \[4\] and moved from C up to D\. /, l.id);
    assert.match(first.from, / From the low D to the open 1st string, each note is where the D scale in Bill Evans’s book has it \[10\], but for three: the A on the 3rd string and the C♯ on the 2nd, both at fret 2, and the G on the 4th string at fret 5\. The E and F♯ above that are where the D scale on the page on building a break has them\.$/);
    assert.match(second.from, / In measures 1 to 15, from the low D to the open 1st string, each note is where the D scale in Bill Evans’s book has it \[10\], but for four: the A on the 3rd string and the C♯ on the 2nd, both at fret 2, and the A♯ and B on the 3rd string at frets 3 and 4\. Measure 16 is the rolled break’s: it follows the piano’s last measure under the voice\.$/);
    const strange = (p, to) => sorted(new Set(p.brk.notes.filter(n => n.t < to * M && high(n) <= 62 && !evans('D').includes(place(n))).map(n => noteName(n) + ' ' + place(n)))), over = [a, b].flatMap(p => p.brk.notes.filter(n => high(n) > 62 && n.s !== 5));
    assert.deepStrictEqual([strange(a, 9), strange(b, 15)], [['A 3.2', 'C♯ 2.2', 'G 4.5'], ['A 3.2', 'B 3.4', 'B♭ 3.3', 'C♯ 2.2']]);
    assert.deepStrictEqual(sorted(new Set(over.map(n => noteName(n) + ' ' + place(n)))), ['E 2.5', 'F♯ 1.4']);
    assert.ok(['2.5', '1.4'].every(at => picks('brk-d-scale').some(n => place(n) === at)));
    assert.match(source(10), /^<li>Bill Evans, <i>Bluegrass Banjo For Dummies<\/i>: <a href="https:\/\/www\.dummies\.com\/assets\/9781394152902-ch11_Tab\.pdf">the tab its publisher posts for the chapter on melodic playing<\/a>\. Read for its D scale, its C scale, and how its two tunes in D have the 5th string\. No exercise, lick or tune was copied from it\.<\/li>$/);
    assert.match(SNG_HTML, /<li>The three breaks on “I'll Twine 'Mid the Ringlets” are this page's own\. So is keeping them to the length of the melody tabs, which in the rolled one and the melodic one leaves one note of the tune to be pulled off and not picked\. So is leaving the G out of the A7 measures of the rolled one\. So are three choices in the single-string one: the higher D on the 2nd string at fret 3, the rule for what goes in a gap, and one finger laid across two strings\. So are four in the melodic one: its own rule for what goes in a gap, the two places for the hand with one finger to a fret, the hammer-on to C♯ in measure 3 of the first tab, and the G in measure 7 that the F♯ is pulled off from\. No banjo arrangement of the song was read or heard for any of the three\.<\/li>/);
});

test('third song, melodic: what follows the low notes, the hand’s two places with the moves between them, and the fingers are what the page says', () => {
    const { a, b, tune, line } = ringThrough(RING_MELODIC), M = T.MEASURE, after = x => line.find(y => y.t > x.t).n, low = tune.filter(x => high(x.n) <= T.pitch(4, 4)), of = name => low.filter(x => noteName(x.n) === name);
    assert.match(SNG_HTML, /<li><b>The tune sits low for this style\.<\/b> Nearly half its notes are the low D, E and F♯\. They are on the 4th string, and there is <a href="\.\.\/melodic\/#scale">no lower string<\/a> to move them to, so they stay\. After an E or an F♯ of the tune the line goes most often to the 3rd string: the open G, or A at fret 2\. After a D the next note is sometimes on the 4th string too\. Then it is hammered on: E in measure 2 of the first tab, F♯ in measures 6 and 14 of the second\. The D scale in Bill Evans's book picks D, E and F♯ one after the other instead, thumb, index, thumb\. \[10\]<\/li>/);
    assert.deepStrictEqual([tune.length, low.length, ['D', 'E', 'F♯'].map(n => of(n).length)], [74, 34, [8, 11, 15]]);
    // Every other string is higher than all three when it is open.
    assert.ok([1, 2, 3, 5].every(s => T.pitch(s, 0) > T.pitch(4, 4)) && line.filter(x => high(x.n) <= T.pitch(4, 4)).every(x => x.n.s === 4));
    const third = name => of(name).map(after).filter(n => n.s === 3).map(place);
    assert.deepStrictEqual(['E', 'F♯'].map(name => [third(name).length, third(name).filter(p => p === '3.0' || p === '3.2').length]), [[7, 7], [12, 11]]);
    assert.deepStrictEqual(of('D').map(x => [x, after(x)]).filter(([, n]) => n.s === 4).map(([x, n]) => where(x.p, x.n) + ' ' + written(n) + ' ' + noteName(n)), ['first 2 h4.2 E', 'second 6 h4.4 F♯', 'second 14 h4.4 F♯']);
    assert.deepStrictEqual(evans('D').slice(0, 3).map(at => at + ' ' + evans('D', at)[0]), ['4.0 t', '4.2 i', '4.4 t']);
    // The slant, which has half of what the hand frets. The 5th string is hooked, so the hand never frets it.
    assert.match(SNG_HTML, /<li><b>The hand has two places\.<\/b> At frets 4 to 7 four notes lie on a slant: F♯ on the 1st string at fret 4, E on the 2nd at fret 5, C♯ on the 3rd at fret 6 and A on the 4th at fret 7\. Learn that shape first: half of the notes your hand frets are in it\. For the low E, and once for the A♯, the hand goes down to frets 2 to 5, where the single-string break stays\. A and C♯ are in both places\. At least two open notes cover each move but one: at the start of measure 8 in the first tab there is one\.<\/li>/);
    const slant = [[1, 4], [2, 5], [3, 6], [4, 7]].map(([s, f]) => ({ s, f })), fretted = line.filter(x => x.n.f && x.n.s !== 5), on = fretted.filter(x => slant.some(n => place(n) === place(x.n)));
    assert.deepStrictEqual([slant.map(noteName), fretted.length, on.length], [['F♯', 'E', 'C♯', 'A'], 102, 51]);
    // The two places. The low F♯ and the high one, both at fret 4, are within reach in either. The G at fret 5 stands between the A at fret 2 and the E.
    const seat = n => ([1, 4].includes(n.s) && n.f === 4 ? '' : n.f < 4 || place(n) === '4.5' ? 'down' : 'up'), sat = fretted.filter(x => seat(x.n)), moves = sat.map((x, i) => [sat[i - 1], x]).filter(([x, y]) => x && seat(x.n) !== seat(y.n));
    for (const x of sat) assert.ok(seat(x.n) === 'up' ? x.n.f >= 4 && x.n.f <= 7 : x.n.f >= 2 && x.n.f <= 5, where(x.p, x.n) + ' ' + place(x.n));
    const cover = ([x, y]) => line.filter(z => z.t > x.t && z.t < y.t && !z.n.f).length;
    assert.deepStrictEqual([moves.length, moves.filter(m => cover(m) < 2).map(m => where(m[1].p, m[1].n) + ' at ' + m[1].n.t % M + ', ' + cover(m)), moves.filter(m => cover(m) >= 2).length], [13, ['first 8 at 4, 1'], 12]);
    // What it goes down for: each stay down there has a low E in it, but for one, which has the A♯.
    const stays = []; sat.forEach((x, i) => { if (seat(x.n) !== 'down') return; if (!i || seat(sat[i - 1].n) !== 'down') stays.push([]); stays[stays.length - 1].push(x); });
    assert.deepStrictEqual([stays.length, stays.filter(s => !s.some(x => place(x.n) === '4.2')).map(s => s.map(x => where(x.p, x.n) + ' ' + noteName(x.n) + ' ' + place(x.n)))], [7, [['second 2 B♭ 3.3']]]);
    assert.deepStrictEqual(['A', 'C♯'].map(name => sorted(new Set(fretted.filter(x => noteName(x.n) === name).map(x => seat(x.n) + ' ' + place(x.n))))), [['down 3.2', 'up 4.7'], ['down 2.2', 'up 3.6']]);
    // The fingers: the chapter's letters over its D scale, and the index across fret 2.
    assert.match(SNG_HTML, /<li><b>Which fingers\.<\/b> One finger to a fret, in both places, is this page's suggestion\. Bill Evans's D scale has the ring finger on both the A and the F♯ of the 4th string, and the middle finger on C♯\. \[10\] Fret 2 is the index finger's on three strings: E, A and C♯\. Eleven times one of them comes straight after another, so lay it across\. In one of those places, measure 3 of the first tab, the middle finger hammers on the C♯ while the index moves from E over to A\.<\/li>/);
    assert.deepStrictEqual([[4, 7], [4, 4], [3, 6]].map(([s, f]) => noteName({ s, f }) + ' ' + evans('D', s + '.' + f)[2]), ['A r', 'F♯ r', 'C♯ m']);
    const pairs = line.map((x, i) => [line[i - 1], x]).filter(([x, y]) => x && y.n.f && y.n.s !== 5 && x.n.f === y.n.f && x.n.s !== y.n.s && x.t < y.t);
    assert.deepStrictEqual([pairs.length, asc([...new Set(pairs.map(([, y]) => y.n.f))]), [...new Set(fretted.filter(x => x.n.f === 2).map(x => place(x.n) + ' ' + noteName(x.n)))].sort()], [11, [2], ['2.2 C♯', '3.2 A', '4.2 E']]);
    assert.deepStrictEqual(pairs.filter(([x]) => x.n.by === 'h').map(two => two.map(x => where(x.p, x.n) + ' ' + written(x.n) + ' ' + noteName(x.n)).join(', ')), ['first 3 h2.2 C♯, first 3 i3.2 A']);
    // What the tabs ask him to check by hand, and where each of those is.
    assert.match(named(a.id).ask, /^Listen for whether the song can still be heard through the line\. In measure 7 a B and a G come in while the tune still holds its A: check that the A still sounds long enough\. Check three things by hand\. In measure 3 the index has the E and then the A, both at fret 2, and C♯ is hammered on between them at the same fret: say which finger does that\. Measure 7 ends on a pull-off from fret 5 to fret 4, with the E at fret 2 straight after it\. In measure 8 the hand goes from fret 2 up to fret 5 with one open note between\.$/);
    const from = (p, m, start, k) => inMeasure(p, p.brk.notes, m).filter(n => n.t % M >= start).slice(0, k).map(n => written(n) + ' ' + noteName(n)).join(', '), long = a.tune.notes.find(n => measureOf(n) === 7 && noteName(n) === 'A');
    assert.deepStrictEqual([long.t % M, long.len, from(a, 7, 8, 5), from(a, 3, 0, 4), from(a, 8, 0, 3)], [8, 6, 't3.2 A, i2.0 B, t4.5 G, p4.4 F♯', 't4.2 E, i2.0 B, h2.2 C♯, i3.2 A', 't4.2 E, m1.0 D, i2.5 E']);
    assert.match(named(b.id).ask, /^Play it after the first eight and listen for the join\. Measures 1 and 9 go back and forth between F♯ and the 5th string for two beats: say whether that is too plain\. Say whether you like two more sounds: the D straight after the A♯ in measure 2, and the C♯ over the G chord that ends measures 2 and 10\. Check one finger across two strings at fret 2: A and C♯ in measures 6 and 14, and E and C♯ in measures 7 and 15\.$/);
    for (const m of [1, 9]) assert.strictEqual(from(b, m, 0, 5), 'm1.4 F♯, t5.7 A, m1.4 F♯, t5.7 A, i2.5 E');
    assert.strictEqual(from(b, 2, 8, 2), 't3.3 B♭, m1.0 D');
    assert.deepStrictEqual([2, 10].map(m => named(b.id).chords[m - 1] + ' ' + from(b, m, 14, 1)), ['G t3.6 C♯', 'G t3.6 C♯']);
    assert.deepStrictEqual(pairs.filter(([, y]) => noteName(y.n) === 'C♯').map(([x, y]) => where(y.p, y.n) + ' ' + noteName(x.n)), ['second 6 A', 'second 7 E', 'second 14 A', 'second 15 E']);
});

test('third song, melodic: what fills a gap depends on where the tune goes next, and the thirds, the long notes and the chords are in the line as the page says', () => {
    const { a, b, tune, line } = ringThrough(RING_MELODIC), M = T.MEASURE, KEY = T.SCALES['D major'], tones = x => IN_D[named(x.p.id).chords[measureOf(x.n)] || 'D'].map(pc);
    const all = tune.map((x, i) => ({ ...x, next: tune[i + 1], fill: line.filter(y => y.t > x.t && tune[i + 1] && y.t < tune[i + 1].t) })).slice(0, -1);
    // A note's place in the scale of D, counted in scale steps. The A♯ counts as the B it leans on.
    const rung = n => { let k = 0; for (let p = 40; p < high(n); p++) if (KEY.includes(p % 12)) k++; return k; }, at = x => where(x.p, x.n) + ' ' + [x, ...x.fill, x.next].map(y => noteName(y.n)).join(' ');
    // "The line never plays the tune's next note early."
    assert.deepStrictEqual([all.length, all.filter(x => x.fill.some(y => noteName(y.n) === noteName(x.next.n))).map(at)], [73, []]);
    const beat = all.filter(x => x.next.t - x.t === 4), goes = x => rung(x.next.n) - rung(x.n), skips = beat.filter(x => Math.abs(goes(x)) === 2), down = beat.filter(x => goes(x) === -1);
    assert.ok(beat.every(x => x.fill.length === 1));
    const between = skips.filter(x => 2 * rung(x.fill[0].n) === rung(x.n) + rung(x.next.n)), above = down.filter(x => rung(x.fill[0].n) === rung(x.n) + 2);
    assert.deepStrictEqual([beat.length, skips.length, between.length, down.length, above.length], [54, 15, 10, 19, 17]);
    assert.match(SNG_HTML, /<li><b>Where the tune goes next decides the fill,<\/b> as in the second song\. The line never plays the tune's next note early\. One beat leaves room for one more note:\s*<ul class="plain">\s*<li>The tune skips a note of the scale: most often, play that note\. B&nbsp;C♯&nbsp;D in measure 1 of the first tab, A&nbsp;G&nbsp;F♯ in measure 2\.<\/li>\s*<li>The tune comes down by one step: most often, play the note a third above first\. F♯&nbsp;A&nbsp;E&nbsp;G&nbsp;D, from count 3 of measure 3 of the first tab into measure 4\. C♯&nbsp;E&nbsp;B&nbsp;D&nbsp;A, from count 3 of measure 3 of the second\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.deepStrictEqual([[a, 1, 8, 3], [a, 2, 0, 3], [a, 3, 8, 5], [b, 3, 8, 5]].map(x => namesFrom(...x)), ['B C♯ D', 'A G F♯', 'F♯ A E G D', 'C♯ E B D A']);
    const kind = (list, names) => list.some(x => at(x).endsWith(' ' + names));
    assert.ok(kind(between, 'B C♯ D') && kind(between, 'A G F♯') && ['F♯ A E', 'E G D', 'C♯ E B', 'B D A'].every(names => kind(above, names)));
    // The thirds: a note, then the scale note two steps up on the next string. Every pair the page lists is somewhere in the line, and no other is.
    assert.match(SNG_HTML, /<li><b>Take the thirds to another tune\.<\/b> Six notes of the D scale have the note a third above them on the next string: E&nbsp;G, F♯&nbsp;A, G&nbsp;B, A&nbsp;C♯, B&nbsp;D and C♯&nbsp;E\. Where a melody in D comes down the scale, play the pair in place of the single note\. Measure 6 of the second tab is all thirds: B&nbsp;D, A&nbsp;C♯, F♯&nbsp;A, D&nbsp;F♯\. The last pair is on one string, so its F♯ is hammered on\.<\/li>/);
    const pairs = tune.map(x => [line.find(y => y.t === x.t && high(y.n) === high(x.n)).n, line.find(y => y.t === x.t + 2)]).filter(([n, y]) => y && rung(y.n) === rung(n) + 2 && high(n) < 62), next = pairs.filter(([n, y]) => y.n.s === n.s - 1);
    assert.deepStrictEqual([[...new Set(next.map(([n, y]) => noteName(n) + ' ' + noteName(y.n)))].sort(), [...new Set(pairs.filter(([n, y]) => y.n.s === n.s).map(([n, y]) => noteName(n) + ' ' + written(y.n) + ' ' + noteName(y.n)))]], [['A C♯', 'B D', 'C♯ E', 'E G', 'F♯ A', 'G B'], ['D h4.4 F♯']]);
    const six = inMeasure(b, b.brk.notes, 6);
    assert.deepStrictEqual([namesFrom(b, 6, 0, 8), six.filter((n, i) => i % 2).map((n, i) => rung(n) - rung(six[2 * i])), inMeasure(b, b.tune.notes, 6).map(n => n.t % M)], ['B D A C♯ F♯ A D F♯', [2, 2, 2, 2], [0, 4, 8, 12]]);
    // The long low notes: how high the line goes over each, what is on its beats, and the A it comes down to.
    assert.match(SNG_HTML, /<li><b>The long notes\.<\/b> Where the tune holds a low D or E for three beats before an A, the line goes up to the high F♯ or the high E and comes down to that A\. It has a note of the chord on every beat: D, F♯, D and A over D in measure 4 of the first tab, E, E, C♯ and A over A7 in measure 8\.<\/li>/);
    const held = all.filter(x => x.n.len === 12 && noteName(x.next.n) === 'A').map(x => ({ x, bar: [x, ...x.fill, x.next].map(y => line.find(z => z.t === y.t && high(z.n) === high(y.n))) }));
    assert.deepStrictEqual(held.map(({ x, bar }) => [where(x.p, x.n), noteName(x.n), bar.reduce((m, y) => (high(y.n) > high(m.n) ? y : m)).n].map(y => (y.s ? noteName(y) + ' ' + place(y) : y)).concat(bar.filter(y => y.t % 4 === 0).map(y => noteName(y.n)).join(' '), named(x.p.id).chords[measureOf(x.n)])), [
        ['first 4', 'D', 'F♯ 1.4', 'D F♯ D A', 'D'], ['first 8', 'E', 'E 2.5', 'E E C♯ A', 'A7'], ['second 8', 'D', 'F♯ 1.4', 'D F♯ D A', 'D']]);
    for (const { bar } of held) { const top = bar.findIndex(y => high(y.n) === Math.max(...bar.map(z => high(z.n)))); assert.ok(bar.slice(top).every((y, i, rest) => !i || high(y.n) < high(rest[i - 1].n)), 'does not come straight down'); }
    // The beats where the tune has no new note, and the one of them that is off the chord.
    assert.match(SNG_HTML, /<li><b>The chords are in the line\.<\/b> On a beat where the tune has no new note, the line has a note of the chord\. One beat breaks that: the G on count 4 of measure 7 in the first tab\. After it the tune has a quick F♯ and then an E, and all three are on the 4th string\. The F♯ is pulled off from the G, so that the E can be picked\. It is the one note of the tune that is not picked\.<\/li>/);
    const sung = new Set(tune.map(x => x.t)), beats = [...new Set(line.filter(x => x.t % 4 === 0 && !sung.has(x.t)).map(x => x.t))].map(t => line.filter(x => x.t === t));
    assert.deepStrictEqual([beats.length, beats.filter(xs => !xs.every(x => tones(x).includes(pcOf(x.n)))).map(([x]) => where(x.p, x.n) + ' at ' + x.n.t % M + ' ' + noteName(x.n))], [22, ['first 7 at 12 G']]);
    const off = line.findIndex(x => x.p === a && place(x.n) === '4.5');
    assert.deepStrictEqual(line.slice(off, off + 3).map(x => written(x.n) + ' ' + noteName(x.n) + (sung.has(x.t) ? ' of the tune' : '')), ['t4.5 G', 'p4.4 F♯ of the tune', 't4.2 E of the tune']);
});

test('third song, melodic: what it says of its picking hand, its ending and running on is what it plays', () => {
    const { a, b, line } = ringThrough(RING_MELODIC), first = named(a.id), second = named(b.id), M = T.MEASURE, picked = line.filter(x => 'tim'.includes(x.n.by)), end = line[line.length - 1].t;
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> Each finger has the strings it has in <a href="#song-break-melodic">the first song's melodic break<\/a>\. Before the last measure a finger picks twice in a row only five times, each time with a hammered or pulled note in between\. The 5th string is hooked at fret 7 and sounds A, the note both of Bill Evans's melodic tunes in D have it tuned to\. \[10\] The thumb plays it in measures 1 and 5 of the first tab and 1 and 9 of the second, and in the last pinch\.<\/li>/);
    const hands = list => [1, 2, 3, 4, 5].map(s => [...new Set(list.filter(n => n.s === s).map(n => n.by))].sort().join(''));
    assert.deepStrictEqual(hands(picked.map(x => x.n)), hands(picks(RRM)));
    const twice = picked.map((x, i) => [picked[i - 1], x]).filter(([x, y]) => x && x.t < y.t && y.t < end && (x.n.by === y.n.by || x.n.s === y.n.s)).map(([x, y]) => where(y.p, y.n) + ' ' + written(x.n) + ' ' + line.filter(z => z.t > x.t && z.t < y.t).map(z => written(z.n)).join(' ') + ' ' + written(y.n));
    assert.deepStrictEqual(twice, ['first 2 t4.0 h4.2 t4.4', 'first 3 i2.0 h2.2 i3.2', 'first 8 t4.5 p4.4 t4.2', 'second 7 t4.0 h4.4 t4.2', 'second 15 t4.0 h4.4 t4.2']);
    assert.deepStrictEqual(line.filter(x => x.n.s === 5).map(x => where(x.p, x.n) + ' ' + written(x.n)), ['first 1 t5.7', 'first 5 t5.7', 'second 1 t5.7', 'second 1 t5.7', 'second 9 t5.7', 'second 9 t5.7', 'second 16 t5.7']);
    assert.strictEqual(noteName({ s: 5, f: 7 }), 'A');
    // The ending is the rolled break's, and the pickup's two notes fill the beat it leaves empty.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 16 of the second tab is the one the other two breaks end on\. Its last beat is a rest, which is where the pickup goes when you play the song again\. Any of the three first tabs can run on into any of the three second ones, so you can change style half-way\.<\/li>/);
    assert.deepStrictEqual([RING, RING_SINGLE, RING_MELODIC].map(of => measure(of.second[1], 15)), Array(3).fill('t4.0:8 m1.4+i2.3+t5.7:4 r:4'));
    assert.deepStrictEqual(a.brk.notes.filter(n => n.t < M).map(n => n.t), [12, 14]);
    const ways = [RING, RING_SINGLE, RING_MELODIC];
    for (const x of ways) for (const y of ways) passes(joined(named(x.first[1]), named(y.second[1])), x.first[1] + ' into ' + y.second[1]);
    // The same check on a rolled second tab that passes alone but opens on the string and finger this first tab ends on: the join is what is refused.
    const rolled = named(RING.second[1]), clash = Object.assign({}, rolled, { tab: rolled.tab.replace('m1.4 t5.7 i2.3 t4.0', 'i2.3 t5.7 m1.4 t4.0') });
    assert.notStrictEqual(clash.tab, rolled.tab);
    passes(clash, 'the changed second tab alone');
    refuses(joined(first, clash), 'measure 10, count 1, string 2 fret 3: the index picks twice in a row');
    // One note is outside the key: the tune's own A♯, once, in the melody tab's words. No measure of either tab is a measure of the pages of licks, and neither tab is said to use a stock phrase.
    const out = p => p.brk.notes.filter(n => !T.SCALES['D major'].includes(pcOf(n))).map(n => where(p, n) + ' at ' + n.t % M + ' ' + place(n));
    assert.deepStrictEqual([out(a), out(b), first.outside || [], second.outside], [[], ['second 2 at 8 3.3'], [], named(b.tuneId).outside]);
    const theirs = new Set(['scruggs', 'single-string', 'melodic'].flatMap(page => PAGES[page]).flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([first, second].map(l => l.tab.split(' | ').filter(m => theirs.has(m))), [[], []]);
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
});

// ---- A break on a fourth song -----------------------------------------------------

const WAY = { first: ['brk-wayfaring-a', 'brk-wayfaring-a-break'], second: ['brk-wayfaring-b', 'brk-wayfaring-b-break'] };
// “Going Home”, No. 254 in the hymn book copyrighted in 1902 [8], as its four voices were read off the scan: soprano, alto, tenor
// and bass. Four flats, 3/2. Lengths in quarter notes, one where none is written. The page has a verse, then a chorus that goes back
// to the verse's music for its last two lines. Nothing here is from memory or from a recording.
const VOICES_1902 = {
    verse: [
        'C5 Db5 Eb5 | C5:3 Ab4 Bb4 C5 | Ab4 F4:2 F4 Ab4 C5 | Bb4:3 Ab4 F4 E4 | F4:3',
        'F4 F4 F4 | F4:3 F4 F4 F4 | F4 Db4:2 C4 F4 F4 | Db4:3 C4 C4 C4 | C4:3',
        'Ab3 Bb3 C4 | Ab3:3 C4 Bb3 Ab3 | Ab3 Ab3:2 Ab3 C4 Ab3 | Bb3:3 F3 Ab3 G3 | Ab3:3',
        'F3 F3 F3 | F3:3 F3 F3 C3 | Db3 Db3:2 F3 F3 F3 | Bb2:3 C3 C3 C3 | F3:3'
    ],
    chorus: [
        'Bb4 C5 Eb5 | F5:3 C5 Eb5 F5 | C5 Bb4:2 Bb4 C5 Eb5 | F5:3 C5 Eb5 F5 | C5:3',
        'G4 Ab4 Ab4 | Ab4:3 Ab4 Ab4 Ab4 | Ab4 G4:2 G4 Ab4 Ab4 | Ab4:3 Ab4 Ab4 Ab4 | Ab4:3',
        'Eb4 Eb4 C4 | Db4:3 Eb4 C4 Db4 | Eb4 Eb4:2 Eb4 Eb4 C4 | Db4:3 Eb4 C4 Db4 | Eb4:3',
        'Eb3 Ab3 Ab3 | Ab3:3 Ab3 Ab3 Ab3 | Ab3 Eb3:2 Eb3 Ab3 Ab3 | Ab3:3 Ab3 Ab3 Ab3 | Ab3:3'
    ]
};
// The chords those voices make, the note each is named for first and its third next. In F minor, as printed.
const IN_FM = { Fm: 'F A♭ C', 'B♭m': 'B♭ D♭ F', C: 'C E G', 'D♭': 'D♭ F A♭', 'E♭': 'E♭ G B♭', 'A♭': 'A♭ C E♭' };
// The 1896 print's words [3], a syllable to each note of the tune but the quick G, which shares its syllable with the A before it.
const WORDS_1896 = {
    first: "I am a poor way- far- ing stran- ger While trav'- ling thro' this world of woe",
    second: "I'm go- ing there to see my fa- ther I'm go- ing there no more to roam I'm on- ly go- ing o- ver Jor- dan I'm on- ly go- ing o- ver home"
};
const WALTZ = 12;       // a measure of three beats, in sixteenths
/** The pitch each voice is on, beat by beat, the soprano's first. */
const voiced = part => {
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const voices = VOICES_1902[part].map(line => line.split(/[\s|]+/).flatMap(cell => {
        const [, name, flat, octave, len] = /^([A-G])(b?)(\d)(?::(\d))?$/.exec(cell);
        return Array(Number(len || 1)).fill(12 * (Number(octave) + 1) + STEP[name] - (flat ? 1 : 0));
    }));
    assert.deepStrictEqual(voices.map(v => v.length), [24, 24, 24, 24], part + ': the four voices were not read whole');
    return voices[0].map((_, beat) => voices.map(v => v[beat]));
};
/** What the page has under each beat of each tab: the verse under the first part, the chorus and then the verse's music under the second. */
const sung = () => ({ first: voiced('verse'), second: voiced('chorus').concat(voiced('verse')) });
/** The chord of one beat: the one that has every note sung, with its root and its third among them. '' where there is none. */
const chordOf = beat => {
    const notes = beat.map(midi => midi % 12), fits = Object.keys(IN_FM).filter(c => { const tones = IN_FM[c].split(' ').map(pc); return notes.every(n => tones.includes(n)) && tones.slice(0, 2).every(n => notes.includes(n)); });
    assert.ok(fits.length < 2, 'one beat is two chords: ' + fits);
    return fits[0] || '';
};
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/** The notes of one beat, spelled as the page spells them, each named once, the lowest first. */
const lowFirst = beat => [...new Set([...beat].sort((x, y) => x - y).map(midi => FLATS[midi % 12]))];
/** A chord or a note of the hymn book moved from F minor down to E minor: a half step. */
const toEm = c => c.replace(/^[A-G]♭?/, root => T.NAMES[(pc(root) + 11) % 12]);
const IN_EM = Object.fromEntries(Object.entries(IN_FM).map(([chord, notes]) => [toEm(chord), notes.split(' ').map(toEm)]));
/** The two tabs of the song, the melody tab and the break as read, and where each note of the melody has to be: twice as far in, the three pickup notes a measure of their own. */
const wayParts = (of = WAY) => Object.entries(of).map(([part, [tuneId, id]]) => {
    const tune = T.read(named(tuneId)), brk = T.read(named(id));
    return { part, tuneId, id, tune, brk, wants: tune.notes.map(n => Object.assign({}, n, { t: 2 * n.t - WALTZ, len: 2 * n.len })) };
});
const barOf = n => Math.floor(n.t / WALTZ) + 1, beatOf = n => n.t % WALTZ / 4 + 1;
/** Where a note is, as the page says it: "first 4". */
const spot = (p, n) => p.part + ' ' + barOf(n);
/** The one note Kyle changed: the melody tab's A on “roam” is a B in the break. */
const roamed = (p, n) => (spot(p, n) === 'second 8' ? Object.assign({}, n, { s: 2, f: 0 }) : n);
/** The chord a break names on each beat: one name holds all measure, two change on count 3, three are one for each beat. */
const overBeats = p => named(p.id).chords.flatMap(c => { const names = [].concat(c); return names.length === 3 ? names : [names[0], names[0], names[names.length - 1]]; });
const over = (p, n) => overBeats(p)[Math.floor(n.t / 4)];

test('fourth song break: every note of the two melody tabs but one is in it, on the same string and fret, two measures for each of theirs', () => {
    const sizes = [], moved = [], off = [];
    for (const p of wayParts()) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l)], ['scruggs', 'break', 'G major', 3, []], p.id);
        for (const n of p.wants) {
            if (!inBreak(p, n)) moved.push(spot(p, n) + ' count ' + beatOf(n) + ', ' + n.s + '.' + n.f + ' ' + noteName(n));
            assert.ok(inBreak(p, roamed(p, n)), p.id + ' has no ' + n.s + '.' + n.f + ' at ' + n.t);
            if (n.t % 4) off.push(spot(p, n) + ' ' + noteName(n) + ' ' + inBreak(p, n).by);
        }
        // The melody tabs are the print’s [3], so the break is too. Held to the print itself as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], WALTZ).notes, missing = print.filter(q => !sounded(p.id).some(b => b.t === 2 * q.t - WALTZ && b.midi === q.midi));
        assert.deepStrictEqual(missing.map(q => [p.part, q.t, q.midi]), p.part === 'second' ? [['second', 48, 57]] : [], p.id);
        sizes.push([p.tune.notes.length, p.tune.measures, p.brk.measures, 2 * (p.tune.measures - 1)]);
    }
    assert.deepStrictEqual(sizes, [[18, 5, 8, 8], [35, 9, 16, 16]]);
    // One note differs: the long note on “roam”. The melody tab keeps its A, and the hymn book’s own tune has B there.
    assert.deepStrictEqual(moved, ['second 8 count 1, 3.2 A']);
    const [a, b] = wayParts(), first = named(a.id), second = named(b.id), roam = b.brk.notes.find(n => n.t === 7 * WALTZ);
    assert.deepStrictEqual([roam.s + '.' + roam.f, noteName(roam), over(b, roam), IN_EM.G.includes('A'), T.NAMES[(sung().second[21][0] + 11) % 12]], ['2.0', 'B', 'G', false, 'B']);
    assert.match(SNG_HTML, /<li><b>One note is changed\.<\/b> The long note on “roam,” in measure 8 of the second tab, is A in the melody tab and B here\. The chord there is G, and A is not in it\. The hymn book's own tune, moved to this key, has B there too\.<\/li>/);
    assert.match(second.use, / Every note of the melody is on the string and fret the melody tab has it, except the long note in measure 8: it is B here, the open 2nd string, and A there\.$/);
    assert.match(second.from, / Moved the same way, that page’s tune has B in measure 8 too\.$/);
    assert.match(second.ask, / In measure 8 say whether you want the B or the melody tab’s A\. /);
    // “All but one are on a beat: the quick G in measure 4 is pulled off.” The second part ends on the same music, so it has the same G.
    assert.deepStrictEqual(off, ['first 4 G p', 'second 12 G p']);
    for (const p of [a, b]) assert.strictEqual(p.brk.notes.filter(n => !'tim'.includes(n.by)).length, 1, p.id);
    assert.match(first.use, /^Eight measures of three beats, two for each measure of the melody tab, so one count there is two counts here\. The three pickup notes fill measure 1\. Play the tab twice, as the print repeats this part\. Every note of the melody is on the string and fret the melody tab has it, and all but one are on a beat: the quick G in measure 4 is pulled off\.$/);
    assert.match(SNG_HTML, /<li><b>Twice as long,<\/b> as in <a href="#song-break">the break on “Red River Valley”<\/a>: two measures here are one measure of the melody tab, with three beats in each\. The three pickup notes become a whole measure, the first of each tab\. At one tempo setting the tune goes half as fast here as it does there\.<\/li>/);
    for (const p of [a, b]) assert.deepStrictEqual(p.wants.slice(0, 4).map(n => n.t), [0, 4, 8, 12], p.id);
    // “Measures 5, 6 and 7 are measures 1, 2 and 3 again, and measures 10 to 15 are the first part’s 2 to 7.”
    assert.match(second.use, /^Sixteen measures of three beats, to play after the first part has gone round twice\. Measures 5, 6 and 7 are measures 1, 2 and 3 again, and measures 10 to 15 are the first part’s 2 to 7\. /);
    const m = (p, from, to) => named(p.id).tab.split(' | ').slice(from - 1, to);
    assert.deepStrictEqual([m(b, 5, 7), m(b, 10, 15)], [m(b, 1, 3), m(a, 2, 7)]);
    // The two notes outside the key are the melody tab's, each where the break has it.
    assert.deepStrictEqual(first.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['E♭, which the print writes as D♯, a fret under the tune’s last note']);
    for (const p of [a, b]) assert.deepStrictEqual(named(p.id).outside.map(o => o.pc), named(p.tuneId).outside.map(o => o.pc), p.id);
    assert.deepStrictEqual(second.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['C♯, which the print writes as D♭, in measure 9 only', 'E♭, which the print writes as D♯, a fret under the tune’s last note']);
    for (const p of [a, b]) assert.deepStrictEqual(p.brk.notes.filter(n => ['C♯', 'E♭'].includes(noteName(n))).map(n => barOf(n) + ' ' + noteName(n)), p === a ? ['7 E♭'] : ['9 C♯', '15 E♭'], p.id);
});

test('fourth song break: every note that is not the melody’s is a note of the chord named over it, and one hand position plays them', () => {
    const odd = [], cut = [], counts = [], fifth = new Set(), high = [], under = {}, passing = [];
    for (const p of wayParts()) {
        const key = n => n.t + ' ' + n.s + ' ' + n.f, wants = p.wants.map(n => roamed(p, n)), tune = new Set(wants.map(key)), added = p.brk.notes.filter(n => !tune.has(key(n)));
        for (const n of p.brk.notes) {
            const chord = over(p, n), inChord = IN_EM[chord].includes(noteName(n));
            if (n.f > 2) high.push(spot(p, n) + ' ' + n.s + '.' + n.f + ' under ' + chord);
            if (n.s === 5) fifth.add(chord);
            if (tune.has(key(n))) { if (!inChord) passing.push(spot(p, n) + ' count ' + beatOf(n) + ', ' + noteName(n) + ' under ' + chord); continue; }
            if (!inChord) odd.push(spot(p, n) + ', ' + noteName(n) + ' under ' + chord);
            (under[chord] = under[chord] || new Set()).add(n.s + '.' + n.f);
            // A fill on the string of a note the tune is still holding may pick that note again. At another fret it would cut the note short.
            const held = wants.find(m => m.s === n.s && m.t < n.t && n.t < m.t + m.len);
            if (held && held.f !== n.f) cut.push(spot(p, n) + ', ' + n.s + '.' + n.f + ' while the tune holds ' + held.s + '.' + held.f);
        }
        counts.push([p.brk.notes.length, tune.size, added.length]);
    }
    assert.deepStrictEqual(counts, [[45, 18, 27], [94, 35, 59]]);
    assert.deepStrictEqual([odd, cut], [[], []]);
    // “The 5th string is G, which is in Em, C and G, and it is played only under those three.”
    assert.deepStrictEqual([sorted(fifth), sorted(Object.keys(IN_EM).filter(c => IN_EM[c].includes('G')))], [['C', 'Em', 'G'], ['C', 'Em', 'G']]);
    assert.match(SNG_HTML, /<li><b>The chord fills the gaps\.<\/b> Every other note is a note of the chord named over it\. The 5th string is G, which is in Em, C and G, and it is played only under those three\.<\/li>/);
    // “Em is 4th string fret 2 and 1st string fret 2. C adds 2nd string fret 1, and Am adds 3rd string fret 2 to that. B is only two
    // notes here, 4th string fret 1 and the open 2nd string.” Each shape, with its open strings, is its chord, and the fills stay in it.
    assert.match(SNG_HTML, /<li><b>One hand position\.<\/b> Em is 4th string fret 2 and 1st string fret 2\. C adds 2nd string fret 1, and Am adds 3rd string fret 2 to that\. B is only two notes here, 4th string fret 1 and the open 2nd string\. Nothing is above fret 2 but the D chord in measure 4 of the second tab, the same shape as in “C and D without a capo” on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a>\.<\/li>/);
    const shapes = { Em: ['4.2', '3.0', '2.0', '1.2'], C: ['4.2', '3.0', '2.1', '1.2'], Am: ['4.2', '3.2', '2.1', '1.2'] };
    for (const [chord, places] of Object.entries(shapes)) {
        assert.deepStrictEqual(sorted(new Set(places.map(x => noteName({ s: +x[0], f: +x[2] })))), sorted(IN_EM[chord]), chord);
        assert.ok([...under[chord]].every(x => x === '5.0' || places.includes(x)), chord + ': ' + [...under[chord]]);
    }
    const [a, b] = wayParts(), first = named(a.id), second = named(b.id), all = [a, b].flatMap(p => p.brk.notes.map(n => ({ p, n })));
    assert.deepStrictEqual(sorted(new Set(all.filter(x => over(x.p, x.n) === 'B').map(x => x.n.s + '.' + x.n.f))), ['2.0', '4.1']);
    assert.deepStrictEqual(high, ['second 4 2.3 under D', 'second 4 1.4 under D']);
    assert.deepStrictEqual(sorted(b.brk.notes.filter(n => barOf(n) === 4 && beatOf(n) >= 2).map(n => n.s + '.' + n.f)), ['1.4', '2.3', '3.2', '4.0']);
    assert.match(named('brk-d-chords').use, /D is 3rd string fret 2, 2nd string fret 3, 1st string fret 4, over the open 4th string\./);
    // “Three times the tune’s A is over a chord with no A in it: on count 1 of measures 3 and 4 and on count 2 of measure 5.”
    assert.match(first.ask, /^Listen for whether the song can still be heard through the roll\. Three times the tune’s A is over a chord with no A in it: on count 1 of measures 3 and 4 and on count 2 of measure 5\. Check that each sounds like a note passing by\. /);
    assert.deepStrictEqual(passing.filter(x => x.startsWith('first')), ['first 3 count 1, A under Em', 'first 4 count 1, A under C', 'first 5 count 2, A under Em']);
    // The second part has the same three, and five of its own: B under D and E under G, each twice, and the print’s D♭ under Em.
    assert.deepStrictEqual(passing.filter(x => x.startsWith('second')), ['second 1 count 1, B under D', 'second 3 count 2, E under G', 'second 5 count 1, B under D', 'second 7 count 2, E under G',
        'second 9 count 3, C♯ under Em', 'second 11 count 1, A under Em', 'second 12 count 1, A under C', 'second 13 count 2, A under Em']);
    assert.match(second.ask, / In measures 1 and 5 the book has D under count 1, where the tune has B, a note D does not have: the roll plays the same notes if you call it G, so say which name is right\. /);
    for (const m of [1, 5]) assert.ok(b.brk.notes.filter(n => barOf(n) === m && beatOf(n) < 2).every(n => IN_EM.G.includes(noteName(n))), 'measure ' + m);
    assert.match(second.ask, / In measure 9 the C♯ is over Em, with the 1st string still at fret 2: check how it sounds\. /);
    assert.deepStrictEqual(b.brk.notes.filter(n => barOf(n) === 9 && n.s <= 2).map(n => n.s + '.' + n.f), ['2.0', '1.2', '2.2', '1.2']);
});

test('fourth song break: its chords are the hymn book’s four voices, moved from F minor down to E minor, and the page’s table and what it says of the reading are that reading', () => {
    const [a, b] = wayParts(), first = named(a.id), second = named(b.id), heard = sung(), left = [];
    // The key each is in, and how one is laid on the other: the melody tab has two sixteenths to each of the hymn book's quarter notes, and the break four, which is a beat.
    for (const p of [a, b]) {
        assert.deepStrictEqual([heard[p.part].length, 2 * SONGS[p.tuneId].unit], [3 * p.brk.measures, 4], p.id);
        overBeats(p).forEach((name, i) => {
            const real = chordOf(heard[p.part][i]), at = { t: 4 * i };
            assert.ok(name in IN_EM, p.id + ' names ' + name);
            if (toEm(real) !== name) left.push(spot(p, at) + ' count ' + beatOf(at) + ': ' + (real ? toEm(real) : lowFirst(heard[p.part][i]).map(toEm).join(' ')) + ' for ' + name);
            if (toEm(real) !== name) for (const by of [-1, 1]) assert.notStrictEqual(real, chordOf(heard[p.part][i + by]), p.id + ': what is left out at beat ' + i + ' lasts longer than it');
        });
    }
    assert.deepStrictEqual([first.chords, second.chords], [['Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em'],
        [['D', 'G', 'G'], 'C', 'G', ['G', 'D', 'D'], ['D', 'G', 'G'], 'C', 'G', 'G', 'Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em']]);
    // Every chord that lasts longer than one beat is named. What is left out is this, and the page lists it. That is a choice, not a rule:
    // the B lasts one beat too, and it is named, for the tune's D♯ is in it and not in Em.
    assert.deepStrictEqual([overBeats(a).filter(c => c === 'B').length, IN_EM.B.includes('E♭'), IN_EM.Em.includes('E♭')], [1, true, false]);
    assert.deepStrictEqual(left, ['first 1 count 2: Am for Em', 'first 1 count 3: E B D for Em', 'first 3 count 2: E A for Em', 'second 3 count 3: C for G', 'second 7 count 3: C for G',
        'second 9 count 2: Am for Em', 'second 9 count 3: E B D for Em', 'second 11 count 2: E A for Em']);
    assert.match(SNG_HTML, /<li>Left out, by this page's choice: in the first tab the Am on count 2 of measure 1, the E, B and D on count 3 of it, and the E and A on count 2 of measure 3\. They come back in measures 9 and 11 of the second tab, where the C on count 3 of measures 3 and 7 is left out as well\. Each lasts one beat\.<\/li>/);
    assert.deepStrictEqual(Object.keys(IN_FM).map(c => toEm(c) + ' for ' + c), ['Em for Fm', 'Am for B♭m', 'B for C', 'C for D♭', 'D for E♭', 'G for A♭']);
    assert.match(SNG_HTML, /<li>The hymn book names no chord\. These names are read from its four voices \[8\], which are in F minor\. The tab is in E minor, so each name is a half step lower: Em for Fm, Am for B♭m, B for C, C for D♭, D for E♭ and G for A♭\. The lines below use the E minor names\.<\/li>/);
    assert.match(SNG_HTML, /<li>“First” and “Second” are the two tabs\. The words are the 1896 print's \[3\], to show the place\. One beat of the break is one quarter note of the hymn book\.<\/li>/);
    // “The hymn book's Am, in measure 6 of the first tab and 14 of the second, is only A and C. The roll adds E, the 1st string at fret 2.”
    for (const [p, m] of [[a, 6], [b, 14]]) {
        assert.deepStrictEqual([0, 1, 2].map(k => sorted(lowFirst(heard[p.part][3 * (m - 1) + k]).map(toEm)).join(' ')), ['A C', 'A C', 'A C'], p.id);
        assert.ok(p.brk.notes.some(n => barOf(n) === m && n.s === 1 && n.f === 2 && noteName(n) === 'E'), p.id);
    }
    assert.match(SNG_HTML, /<li>The hymn book's Am, in measure 6 of the first tab and 14 of the second, is only A and C\. The roll adds E, the 1st string at fret 2\.<\/li>/);
    // The two tunes, syllable by syllable. The hymn book's soprano is a half step and an octave above the tab.
    const syllables = [a, b].flatMap(p => p.wants.filter(n => n.by !== 'p').map(n => ({ p, n, top: heard[p.part][n.t / 4][0] - 1, tab: T.pitch(n.s, n.f) + 12 })));
    assert.deepStrictEqual([syllables.length, syllables.filter(x => x.top === x.tab).length], [51, 27]);
    assert.deepStrictEqual([a, b].map(p => WORDS_1896[p.part].split(' ').length), [a, b].map(p => syllables.filter(x => x.p === p).length));
    // “Where a note of the tab's tune is not in the chord named over it, the hymn book has another note.”
    const outside = syllables.filter(x => !IN_EM[over(x.p, x.n)].includes(noteName(x.n)));
    assert.ok(outside.length === 12 && outside.every(x => x.top !== x.tab), outside.map(x => spot(x.p, x.n)).join(', '));
    assert.deepStrictEqual(outside.filter(x => over(x.p, x.n) === 'D').map(x => [spot(x.p, x.n), noteName(x.n), T.NAMES[x.top % 12]]), [['second 1', 'B', 'A'], ['second 5', 'B', 'A']]);
    assert.match(SNG_HTML, /<li>The hymn book's tune has the same note as the tab's on 27 of the 51 syllables\. Where a note of the tab's tune is not in the chord named over it, the hymn book has another note\. On “I'm,” in measures 1 and 5 of the second tab, the chord is D: the hymn book has A there, and the tab has B\.<\/li>/);
    // The print's doubtful D♭ falls on count 3 of measure 9 of the second tab. The hymn book has D there.
    const doubt = b.wants.find(n => noteName(n) === 'C♯');
    assert.deepStrictEqual([spot(b, doubt), beatOf(doubt), T.NAMES[(heard.second[doubt.t / 4][0] + 11) % 12]], ['second 9', 3, 'D']);
    assert.match(SNG_HTML, /that D♭ among them \[5\], and the tab plays it\. The hymn book the chords are from has a plain D there, in its own version of the tune\. \[8\]<\/li>/);
    // “On “there” the hymn book's lowest note is G, under C: A♭ under D♭ as printed.”
    for (const m of [2, 6]) assert.deepStrictEqual([chordOf(heard.second[3 * (m - 1)]), lowFirst(heard.second[3 * (m - 1)])[0], toEm('A♭'), overBeats(b)[3 * (m - 1)]], ['D♭', 'A♭', 'G', 'C'], 'measure ' + m);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. On “there” the hymn book's lowest note is G, under C: A♭ under D♭ as printed\.<\/li>/);
    // The table: the words over each measure, what the voices have beat by beat, and what is named. Measures that are the same share a row.
    const words = (p, m) => {
        const all = WORDS_1896[p.part].split(' '), notes = p.wants.filter(n => n.by !== 'p'), here = all.filter((_, i) => barOf(notes[i]) === m), before = all[notes.findIndex(n => barOf(n) === m) - 1] || '';
        return (before.endsWith('-') ? '-' : '') + here.join(' ').replace(/- /g, '');
    };
    const cell = beat => { const notes = lowFirst(beat); return chordOf(beat) || notes.slice(0, -1).join(', ') + ' and ' + notes[notes.length - 1]; };
    const row = (label, ...places) => {
        const read = places.map(([p, m]) => [heard[p.part].slice(3 * m - 3, 3 * m).map(cell).join('&nbsp;· '), [].concat(named(p.id).chords[m - 1]).filter((c, i, names) => c !== names[i - 1]).join(', then ')]);
        for (const r of read) assert.deepStrictEqual(r, read[0], label);
        return [label, [...new Set(places.map(([p, m]) => words(p, m)))].join(',<br>').replace('wayfaring', 'way&shy;faring'), ...read[0]];
    };
    // Two tabs sharing a row have a line each, for the measure and for its words, which also keeps the table narrow enough for a phone.
    assert.match(SNG_HTML, /<caption>The chords of “Wayfaring Stranger,” beat by beat, as the hymn book's four voices have them<\/caption>\s*<thead><tr><th scope="col">Measure<\/th><th scope="col">Words<\/th><th scope="col">Hymn book, in F minor<\/th><th scope="col">Tab, in E minor<\/th><\/tr><\/thead>/);
    // “wayfaring” may break after “way”, as the print hangs it on its notes: whole, it makes the table too wide for a phone 320 wide.
    assert.deepStrictEqual(table('wayfaring-chords'), [1, 2, 3, 4, 5, 6, 7, 8].map(m => row('First ' + m + ',<br>Second ' + (m + 8), [a, m], [b, m + 8]))
        .concat([1, 2, 3].map(m => row('Second ' + m + '<br>and ' + (m + 4), [b, m], [b, m + 4])), [4, 8].map(m => row('Second ' + m, [b, m]))));
    // Where the reading came from, said over each tab and in the list of sources, and what was not checked.
    assert.match(first.from, /^Written for this page on the melody tab above, whose notes are the 1896 print’s \[3\]\. That print has no chords\. These are read from the four voices of another book’s page of the tune \[8\], moved from F minor down to E minor\.$/);
    assert.match(second.from, /^Written for this page on the melody tab above, whose notes are the 1896 print’s \[3\]\. The chords are read from the four voices of another book’s page of the tune \[8\], moved from F minor down to E minor\. /);
    assert.match(source(8), /^<li><a href="https:\/\/archive\.org\/details\/primitive-baptist-hymn-and-tune-book\/page\/n165">John R\. Daily and J\. Harvey Daily, <i>Primitive Baptist Hymn and Tune Book<\/i><\/a>, Indianapolis: published and printed by the authors, No\. 254, “Going Home\.” The copyright line is of 1902, and the preface of this copy is dated September 1907\. A scan\.<\/li>$/);
    assert.match(SNG_HTML, /<li>The chords of “Wayfaring Stranger” were read by eye from the four voices on one scan of the hymn book, each measure on an enlarged image\. \[8\] The reading was not checked at a piano\. The chord names are this page's: the hymn book writes notes and names none\.<\/li>/);
});

// ---- The fourth song in single-string style ------------------------------------------

const WAY_SINGLE = { first: ['brk-wayfaring-a', 'brk-wayfaring-a-single'], second: ['brk-wayfaring-b', 'brk-wayfaring-b-single'] };
/** The tune of one part in the break's time, with “roam” changed: each note with the next one, the beats between them, and what the line has from the one up to the other. */
const wayGaps = p => p.wants.map(n => roamed(p, n)).map((n, i, tune) => {
    const next = tune[i + 1], end = next ? next.t : p.brk.measures * WALTZ;
    return { n, next, beats: (end - n.t) / 4, line: p.brk.notes.filter(x => x.t >= n.t && x.t < end) };
});

test('fourth song, single string: every note of the two melody tabs is picked in it where they have it, over the rolled break’s chords and as long, and “roam” is B again', () => {
    const [a, b] = wayParts(WAY_SINGLE), first = named(a.id), second = named(b.id), sizes = [], moved = [], off = [];
    for (const p of [a, b]) {
        const l = named(p.id), rolled = named(WAY[p.part][1]);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l)], ['single-string', 'break', 'G major', 3, []], p.id);
        for (const n of p.wants) {
            if (!inBreak(p, n)) moved.push(spot(p, n) + ' count ' + beatOf(n) + ', ' + place(n) + ' ' + noteName(n));
            assert.strictEqual((inBreak(p, roamed(p, n)) || {}).by, n.t % 4 ? 'i' : 't', p.id + ': ' + noteName(n) + ' at ' + n.t);
            if (n.t % 4) off.push(spot(p, n) + ' ' + noteName(n));
        }
        // The melody tabs are the print’s [3], so the break is too. Held to the print itself as well, by pitch.
        const missing = fromPrint(SONGS[p.tuneId], WALTZ).notes.filter(q => !sounded(p.id).some(s => s.t === 2 * q.t - WALTZ && s.midi === q.midi));
        assert.deepStrictEqual(missing.map(q => [p.part, q.t, q.midi]), p.part === 'second' ? [['second', 48, 57]] : [], p.id);
        assert.deepStrictEqual([l.chords, l.outside], [rolled.chords, rolled.outside], p.id);
        sizes.push([p.tune.notes.length, p.brk.measures, T.read(rolled).measures]);
        // The two notes outside the key are the melody tab's, and nothing else is outside it.
        assert.deepStrictEqual(p.brk.notes.filter(n => !T.SCALES['G major'].includes(pcOf(n))).map(n => barOf(n) + ' ' + noteName(n) + ' ' + place(n)), p === a ? ['7 E♭ 4.1'] : ['9 C♯ 2.2', '15 E♭ 4.1'], p.id);
        // The beats are the thumb's and the notes between them the index's, but for a hammer-on. The second tab's last measure is the rolled break's.
        for (const n of p.brk.notes.filter(x => x.t < 15 * WALTZ)) assert.strictEqual(n.by, n.t % 4 === 0 ? 't' : n.by === 'h' ? 'h' : 'i', p.id + ' at ' + n.t);
    }
    assert.deepStrictEqual([sizes, moved, off], [[[18, 8, 8], [35, 16, 16]], ['second 8 count 1, 3.2 A'], ['first 4 G', 'second 12 G']]);
    assert.match(SNG_HTML, /<h2 id="wayfaring-break-single-title">The fourth song in single-string style<\/h2>\s*<p class="small prose">“Wayfaring Stranger” again, built on the same two melody tabs\. It is as long as the break above and over the same chords, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-wayfaring-a-single"><\/div>\s*<div data-lick="brk-wayfaring-b-single"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The tune is under the thumb\.<\/b> The beats are the thumb's, and every note of the tune but one is on a beat\. The one is the quick G in measure 4 of the first tab and measure 12 of the second\. The rolled break pulls it off, and here the index picks it\. Each note is on the string and fret the melody tab has it, except “roam\.”<\/li>/);
    assert.deepStrictEqual(wayParts().flatMap(p => p.wants.filter(n => n.t % 4).map(n => spot(p, n) + ' ' + noteName(n) + ' ' + inBreak(p, n).by)), ['first 4 G p', 'second 12 G p']);
    assert.match(SNG_HTML, /<li><b>“Roam” is B again\.<\/b> The long note in measure 8 of the second tab is changed here as it is in the break above\.<\/li>/);
    // What the tabs say of themselves.
    const slurs = p => p.brk.notes.filter(n => !'tim'.includes(n.by)).map(n => spot(p, n) + ' at ' + n.t % WALTZ + ' ' + n.by + place(n) + ' ' + noteName(n));
    assert.deepStrictEqual([slurs(a), slurs(b)], [['first 8 at 10 h3.2 A'], ['second 8 at 10 h1.2 E']]);
    assert.match(first.use, /^Eight measures of three beats, as long as the rolled tab of this part and over the same chords\. Play it twice\. Every note of the melody is picked, on the string and fret the melody tab has it\. All but one are on a beat, for the thumb: the quick G in measure 4 is the index’s\. The index picks between the beats, where one note is hammered on instead, the A that ends measure 8\.$/);
    assert.match(second.use, /^Sixteen measures of three beats, to play after the first part has gone round twice\. Measures 5 and 7 are measures 1 and 3 again, and measures 10 to 15 are the first part’s 2 to 7\. Measures 2 and 6 have the same long E of the melody and fill it two ways\. Every note of the melody is picked, on the string and fret the melody tab has it, except the long note in measure 8: it is B here, as in the rolled break, and A in the melody tab\.$/);
    const m = (p, from, to) => named(p.id).tab.split(' | ').slice(from - 1, to || from);
    assert.deepStrictEqual([m(b, 5), m(b, 7), m(b, 10, 15)], [m(b, 1), m(b, 3), m(a, 2, 7)]);
    assert.notDeepStrictEqual(m(b, 6), m(b, 2));
    assert.deepStrictEqual([2, 6].map(k => b.wants.filter(n => barOf(n) === k).map(n => noteName(n) + ' ' + n.len)), [['E 12'], ['E 12']]);
    for (const l of [first, second]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1896 print’s \[3\]\. The chords are the rolled break’s, read from the four voices of another book’s page of the tune \[8\] and moved from F minor down to E minor\./, l.id);
});

test('fourth song, single string: the tune is five notes but for its D♯ and C♯, what is added is those five or in the chord, and the two notes of the tune beside a gap decide which', () => {
    const FIVE = T.SCALES['E minor pentatonic'], five = n => FIVE.includes(pcOf(n)), ps = wayParts(WAY_SINGLE), kinds = { between: [], above: [], open: [], chord: [], none: [] }, choices = new Set();
    // The five are the ones the linked section of the pentatonics page gives for the key.
    assert.deepStrictEqual(asc(rows('minor-table').find(r => r[0] === 'E minor')[1].split(' ').map(pc)), asc(FIVE));
    const tune = ps.flatMap(p => p.wants.map(n => ({ p, n }))), added = ps.flatMap(p => { const own = new Set(p.wants.map(n => roamed(p, n)).map(n => n.t + ' ' + place(n))); return p.brk.notes.filter(n => !own.has(n.t + ' ' + place(n))).map(n => ({ p, n })); });
    assert.deepStrictEqual([tune.filter(x => !five(x.n)).map(x => x.p.part + ' ' + noteName(x.n)), sorted(new Set(tune.filter(x => five(x.n)).map(x => noteName(x.n))))], [['first E♭', 'second C♯', 'second E♭'], ['A', 'B', 'D', 'E', 'G']]);
    const rest = added.filter(x => !five(x.n));
    assert.deepStrictEqual([added.length, rest.length, sorted(new Set(rest.map(x => noteName(x.n) + ' over ' + over(x.p, x.n))))], [89, 12, ['C over Am', 'C over C', 'F♯ over B', 'F♯ over D']]);
    for (const x of rest) assert.ok(IN_EM[over(x.p, x.n)].includes(noteName(x.n)), spot(x.p, x.n));
    assert.match(SNG_HTML, /<li><b>Five notes fill the gaps\.<\/b> Leave out one D♯ in each tab and one C♯ in the second, and the tune has only E, G, A, B and D\. Those are the notes of <a href="\.\.\/pentatonics\/#minor">E minor pentatonic<\/a>, and most of the notes added to the tune here are the same five\. The rest are notes of the chord: C over C and Am, F♯ over D and B\.<\/li>/);
    // Every gap of one beat, by the note in it.
    for (const p of ps) for (const { n, next, beats, line } of wayGaps(p)) {
        if (beats !== 1) continue;
        assert.strictEqual(line.length, 2, spot(p, n));
        const [from, put, to] = [n, line[1], next].map(high), top = Math.max(from, to), inside = [];
        for (let k = Math.min(from, to) + 1; k < top; k++) if (FIVE.includes(k % 12)) inside.push(k);
        const up = nearest(top, 1, m => FIVE.includes(m % 12));
        const kind = !five(n) ? (put > from && IN_EM[over(p, n)].includes(noteName(line[1])) ? 'chord' : 'none') : inside.length ? (inside.includes(put) ? 'between' : 'none') : put === up ? 'above' : place(line[1]) === n.s + '.0' ? 'open' : 'none';
        if (kind === 'between') choices.add(inside.length);
        kinds[kind].push(spot(p, n) + ' count ' + beatOf(n) + ', ' + [n, line[1], next].map(noteName).join(' ') + (kind === 'chord' ? ' over ' + over(p, n) : ''));
    }
    assert.deepStrictEqual(Object.entries(kinds).map(([k, list]) => k + ' ' + list.length), ['between 5', 'above 24', 'open 5', 'chord 3', 'none 0']);
    assert.deepStrictEqual([asc([...choices]), kinds.chord], [[1, 2], ['first 7 count 3, E♭ F♯ E over B', 'second 9 count 3, C♯ E B over Em', 'second 15 count 3, E♭ F♯ E over B']]);
    assert.match(SNG_HTML, /<li><b>Which of the five\?<\/b> Where the tune's next note is a beat away there is room for one\. Look at the two notes of the tune on either side of it\.\s*<ul class="plain">\s*<li>One or two of the five lie between them: play one of those\. E&nbsp;G&nbsp;B from count 2 of measure 1 in the first tab, E&nbsp;D&nbsp;B from count 2 of measure 3 in the second\.<\/li>\s*<li>None does: play the next one above both\. G&nbsp;B&nbsp;A at the start of measure 5 in the first tab, B&nbsp;D&nbsp;A from count 3 of it into measure 6\.<\/li>\s*<li>Or play the open string under the first one: E&nbsp;D&nbsp;E and A&nbsp;G&nbsp;B, at the start of measures 1 and 3 in the first tab\. Five gaps in the two tabs go that way\.<\/li>\s*<li>After the tune's D♯ or C♯: play a note of the chord above it, F♯ over B after the D♯ and E over Em after the C♯\.<\/li>\s*<\/ul>\s*<\/li>/);
    // Each example is where the page says it is, and of the kind it is given for.
    for (const [kind, ...list] of [['between', 'first 1 count 2, E G B', 'second 3 count 2, E D B'], ['above', 'first 5 count 1, G B A', 'first 5 count 3, B D A'], ['open', 'first 1 count 1, E D E', 'first 3 count 1, A G B']])
        for (const x of list) assert.ok(kinds[kind].includes(x), kind + ': ' + x + ' is not in ' + kinds[kind].join('; '));
    assert.match(SNG_HTML, /<li><b>Take it to another tune\.<\/b> Only the notes belong to this song\. For a melody in another key, find the five notes of that key, put the tune on the beats and fill the gaps the same way\. <a href="\.\.\/pentatonics\/#minor">The pentatonics page<\/a> has the five for four minor keys\.<\/li>/);
    assert.strictEqual(rows('minor-table').length, 4);
});

test('fourth song, single string: a held note has a note of the chord on every beat, its runs go where the page says, and its tabs ask about what is in the line', () => {
    const [a, b] = wayParts(WAY_SINGLE), first = named(a.id), second = named(b.id), held = [a, b].flatMap(p => wayGaps(p).filter(x => x.beats > 1).map(x => Object.assign({ p }, x)));
    assert.deepStrictEqual(held.map(x => spot(x.p, x.n) + ' ' + noteName(x.n) + ' ' + x.beats), ['first 2 B 3', 'first 4 E 2', 'first 6 A 3', 'first 8 E 3', 'second 2 E 3', 'second 4 A 2', 'second 6 E 3', 'second 8 B 3', 'second 10 B 3', 'second 12 E 2', 'second 14 A 3', 'second 16 E 3']);
    // The last one is the ending, where a pinch is held.
    for (const x of held.slice(0, -1)) {
        const on = x.line.filter(n => n.t % 4 === 0);
        assert.deepStrictEqual([x.line.length, on.length, on.filter(n => !IN_EM[over(x.p, n)].includes(noteName(n)))], [2 * x.beats, x.beats, []], spot(x.p, x.n));
    }
    assert.match(SNG_HTML, /<li><b>A held note gets a run,<\/b> with a note of the chord on every beat\. On “poor,” measure 2 of the first tab, the line climbs the five notes, B&nbsp;D&nbsp;E&nbsp;G, and turns back\. On “thro',” measure 6, it climbs the Am chord, A&nbsp;C&nbsp;E, and comes down through D, C and B to the tune's next note, G\.<\/li>/);
    const sung = a.wants.filter(n => n.by !== 'p'), word = m => WORDS_1896.first.split(' ')[sung.findIndex(n => barOf(n) === m)], run = m => held.find(x => x.p === a && barOf(x.n) === m), names = ns => ns.map(noteName).join(' '), rises = ns => ns.slice(1).every((n, i) => high(n) > high(ns[i])), falls = ns => rises([...ns].reverse());
    assert.deepStrictEqual([word(2), word(6), names(run(2).line), names(run(6).line.concat(run(6).next))], ['poor', "thro'", 'B D E G E D', 'A C E D C B G']);
    assert.ok(rises(run(2).line.slice(0, 4)) && falls(run(2).line.slice(3)) && run(2).line.every(n => T.SCALES['E minor pentatonic'].includes(pcOf(n))));
    assert.ok(rises(run(6).line.slice(0, 3)) && falls(run(6).line.slice(2).concat(run(6).next)));
    assert.deepStrictEqual([first.chords[5], sorted(new Set(run(6).line.slice(0, 3).map(noteName)))], ['Am', sorted(IN_EM.Am)]);
    // What the first tab asks: the four notes that come twice, and two reaches.
    assert.match(first.ask, /^Listen for whether the song can still be heard through the line\. Where the tune stays on B the line goes B D B D, from count 3 of measure 1 into measure 2 and again in measure 3: say whether that is once too often\. Check two reaches by hand: E at fret 2 and G at fret 5 of the 1st string, in measure 2, and D♯ at fret 1 and F♯ at fret 4 of the 4th string, in measure 7\.$/);
    const from = (p, m, count) => p.brk.notes.filter(n => n.t >= (m - 1) * WALTZ + 4 * (count - 1));
    for (const [m, count] of [[1, 3], [3, 2]]) assert.strictEqual(names(from(a, m, count).slice(0, 4)), 'B D B D', 'measure ' + m);
    for (const [m, string, want] of [[2, 1, 'E 1.2, G 1.5'], [7, 4, 'E♭ 4.1, F♯ 4.4']]) assert.ok(a.brk.notes.filter(n => barOf(n) === m && n.s === string).map(n => noteName(n) + ' ' + place(n)).join(', ').includes(want), 'measure ' + m);
    // And the second: the D before the C♯, and the move in measure 6.
    assert.match(second.ask, /^Play it after the first part and listen for the join\. Say which you would rather have on the long E, measure 2 or measure 6, and in measure 8 whether you want the B or the melody tab’s A\. In measure 9 the line has D straight before the tune’s C♯, a half step lower: check how it sounds\. In measure 6 the hand goes from fret 5 to fret 1 while the open 1st string sounds: check that it is time enough\.$/);
    const sharp = b.brk.notes.findIndex(n => noteName(n) === 'C♯'), before = b.brk.notes[sharp - 1];
    assert.deepStrictEqual([barOf(b.brk.notes[sharp]), noteName(before), high(before) - high(b.brk.notes[sharp])], [9, 'D', 1]);
    assert.strictEqual(b.brk.notes.filter(n => barOf(n) === 6).map(place).join(' '), '1.2 1.5 1.2 1.0 2.1 1.2');
});

test('fourth song, single string: what it says of its two hands, its ending and running on is what it plays', () => {
    const [a, b] = wayParts(WAY_SINGLE), first = named(a.id), second = named(b.id);
    // The index straight after the thumb never goes to a lower string. The same count finds the first song's three.
    const back = id => picks(id).filter((n, i, all) => i && n.by === 'i' && all[i - 1].by === 't' && n.t > all[i - 1].t && n.s > all[i - 1].s).length;
    assert.deepStrictEqual([back(a.id), back(b.id), back(RRS)], [0, 0, 3]);
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> After the thumb, the index always picks the same string or a higher one, so the crossing <a href="\.\.\/single-string\/#right-hand">the single-string page<\/a> has a drill for never comes up\. The last note of measure 8 is hammered on in both tabs, which gives this hand a beat to get ready for the next measure\.<\/li>/);
    for (const p of [a, b]) {
        const end = p.brk.notes.filter(n => barOf(n) === 8).pop(), last = picks(p.id).filter(n => barOf(n) === 8).pop();
        assert.deepStrictEqual([end.by, 8 * WALTZ - last.t], ['h', 4], p.id);
    }
    // Between two open strings the hand stays in one place, frets 2 to 5 or frets 1 to 4, through the first part twice and the second.
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> has two places, one fret apart\. The high G is the 1st string at fret 5, and there the hand is at frets 2 to 5\. C is the 2nd string at fret 1 and D♯ the 4th string at fret 1, and there it is at frets 1 to 4\. An open string always comes between the two\. Move the hand while it sounds\.<\/li>/);
    const all = [a, a, b].flatMap(p => p.brk.notes), at = f => sorted(new Set(all.filter(n => n.f === f).map(n => noteName(n) + ' ' + place(n)))), stays = [[]];
    assert.deepStrictEqual([at(5), at(1), Math.max(...all.map(n => n.f))], [['G 1.5'], ['C 2.1', 'E♭ 4.1'], 5]);
    for (const n of all) if (n.f) stays[stays.length - 1].push(n.f); else stays.push([]);
    const having = f => stays.filter(fs => fs.includes(f));
    assert.deepStrictEqual([having(5).length, having(1).length, having(5).filter(fs => fs.includes(1))], [8, 15, []]);
    // The ending is the rolled break's.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 16 of the second tab is the one the rolled break ends on\. The first part goes round twice, so you can play it once rolled and once like this, in either order, and then either second tab\.<\/li>/);
    assert.strictEqual(measure(b.id, 15), measure(WAY.second[1], 15));
    assert.match(second.from, / Measure 16 is the rolled break’s too\.$/);
    const [firsts, seconds] = ['first', 'second'].map(part => [WAY, WAY_SINGLE].map(x => named(x[part][1])));
    for (const x of firsts) for (const y of firsts.concat(seconds)) passes(joined(x, y), x.id + ' into ' + y.id);
    for (const x of seconds) for (const y of firsts) passes(joined(x, y), x.id + ' into ' + y.id);
    // The hammer-on is what lets the rolled second part follow: with that A picked, the index would have to pick twice running.
    const picked = Object.assign({}, first, { tab: first.tab.replace(/h3\.2$/, 'i3.2') });
    assert.notStrictEqual(picked.tab, first.tab);
    passes(picked, 'the changed first tab alone');
    refuses(joined(picked, seconds[0]), 'measure 9, count 1, string 2 fret 0: the index picks twice in a row');
    // No measure of either tab is a measure of the pages of licks, and neither tab is said to use a stock phrase.
    const theirs = new Set(['scruggs', 'single-string', 'melodic', 'pentatonics'].flatMap(page => PAGES[page]).flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([first, second].map(l => l.tab.split(' | ').filter(m => theirs.has(m))), [[], []]);
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
});

// ---- The fourth song in melodic style ------------------------------------------------

const WAY_MELODIC = { first: ['brk-wayfaring-a', 'brk-wayfaring-a-melodic'], second: ['brk-wayfaring-b', 'brk-wayfaring-b-melodic'] };

test('fourth song, melodic: every note of the two melody tabs is in it at its count and pitch, all but the quick G picked, over the rolled break’s chords and as long, and the ones that move are the ones the page says', () => {
    const [a, b] = wayParts(WAY_MELODIC), first = named(a.id), second = named(b.id), sizes = [], moved = {}, slurred = [];
    for (const p of [a, b]) {
        const l = named(p.id), rolled = named(WAY[p.part][1]);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l)], ['melodic', 'break', 'G major', 3, []], p.id);
        for (const n of p.wants.map(x => roamed(p, x))) {
            const x = p.brk.notes.find(q => q.t === n.t && high(q) === high(n)), key = noteName(n) + ' ' + place(n) + ' to ' + place(x || n);
            assert.ok(x, p.id + ': no ' + noteName(n) + ' at ' + n.t);
            if (!'tim'.includes(x.by)) slurred.push(spot(p, n) + ' at ' + n.t % WALTZ + ' ' + written(x) + ' ' + noteName(x));
            if (place(x) === place(n)) continue;
            assert.strictEqual(x.s, n.s + 1, key);
            (moved[key] = moved[key] || []).push(spot(p, n) + ' count ' + beatOf(n));
        }
        // The melody tabs are the print’s [3], so the break is too. Held to the print itself as well, by pitch: only “roam” is changed.
        const missing = fromPrint(SONGS[p.tuneId], WALTZ).notes.filter(q => !sounded(p.id).some(s => s.t === 2 * q.t - WALTZ && s.midi === q.midi));
        assert.deepStrictEqual(missing.map(q => [p.part, q.t, q.midi]), p.part === 'second' ? [['second', 48, 57]] : [], p.id);
        assert.deepStrictEqual([l.chords, l.outside], [rolled.chords, rolled.outside], p.id);
        sizes.push([p.tune.notes.length, p.brk.measures, T.read(rolled).measures]);
    }
    assert.deepStrictEqual([sizes, slurred], [[[18, 8, 8], [35, 16, 16]], ['first 4 at 2 p3.0 G', 'second 12 at 2 p3.0 G']]);
    assert.match(SNG_HTML, /<h2 id="wayfaring-break-melodic-title">The fourth song in melodic style<\/h2>\s*<p class="small prose">“Wayfaring Stranger” a third time, built on the same two melody tabs\. It is as long as the two breaks above and over the same chords, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-wayfaring-a-melodic"><\/div>\s*<div data-lick="brk-wayfaring-b-melodic"><\/div>\s*<\/div>/);
    // The notes: the scale that opens the melodic page, which is E minor's too, and the tune's own two outside it.
    assert.match(SNG_HTML, /<li><b>The G scale, at home on E\.<\/b> E minor has the same notes as G major\. So the line is made of the notes of <a href="\.\.\/melodic\/">the scale at the top of the melodic page<\/a>, with E as their home, the way <a href="\.\.\/breaks\/#minor">the A minor tab on the page on building a break<\/a> has the notes of the C scale\. Only the tune's own D♯ and C♯ are outside it\.<\/li>/);
    const G = asc(T.SCALES['G major']), pcs = id => asc([...new Set(T.read(named(id)).notes.map(pcOf))]);
    assert.strictEqual(/data-lick="([a-z-]+)"/.exec(file('melodic/index.html'))[1], 'mel-scale-g');
    assert.deepStrictEqual([asc([0, 2, 3, 5, 7, 8, 10].map(k => (pc('E') + k) % 12)), pcs('mel-scale-g'), pcs('brk-am-scale')], [G, G, asc(T.SCALES['C major'])]);
    const out = p => p.brk.notes.filter(n => !G.includes(pcOf(n))), own = (p, n) => p.wants.some(w => w.t === n.t && high(w) === high(n));
    assert.deepStrictEqual([a, b].map(p => out(p).map(n => barOf(n) + ' ' + noteName(n) + ' ' + place(n))), [['7 E♭ 4.1'], ['9 C♯ 3.6', '15 E♭ 4.1']]);
    for (const p of [a, b]) for (const n of out(p)) assert.ok(own(p, n), p.id + ': ' + noteName(n) + ' is not the tune’s');
    // The places: what is on another string than in the melody tab, each one string lower.
    assert.match(SNG_HTML, /<li><b>What moves\.<\/b> Every high E of the tune is the 2nd string at fret 5 here and the C♯ is the 3rd string at fret 6, each one string lower than in the melody tab\. So are the G that starts measure 7 of the first tab and measure 15 of the second, and in the second tab the A in measure 4 and the B that starts measure 10\. “Roam” is B again, as in the two breaks above\.<\/li>/);
    assert.deepStrictEqual(moved, { 'G 3.0 to 4.5': ['first 7 count 1', 'second 15 count 1'], 'E 1.2 to 2.5': ['second 2 count 1', 'second 3 count 2', 'second 6 count 1', 'second 7 count 2', 'second 9 count 2'],
        'A 3.2 to 4.7': ['second 4 count 2'], 'C♯ 2.2 to 3.6': ['second 9 count 3'], 'B 2.0 to 3.4': ['second 10 count 1'] });
    assert.deepStrictEqual([a, b].map(p => p.wants.filter(n => high(n) === T.pitch(1, 2)).length), [0, moved['E 1.2 to 2.5'].length]);
    // What the tabs say of themselves.
    assert.match(first.use, /^Eight measures of three beats, as long as the other two tabs of this part and over the same chords\. Play it twice\. Every note of the melody is at the count and pitch the rolled tab has, and all but one are picked: the quick G in measure 4 is pulled off\. Each is where the melody tab has it but one, the G that starts measure 7\. It is on the 4th string at fret 5, so that F♯ can be pulled off from it\.$/);
    assert.deepStrictEqual(a.brk.notes.filter(n => barOf(n) === 7).slice(0, 2).map(n => written(n) + ' ' + noteName(n)), ['t4.5 G', 'p4.4 F♯']);
    assert.match(second.use, /^Sixteen measures of three beats, to play after the first part has gone round twice\. Measures 5 and 7 are measures 1 and 3 again, and measures 11 to 15 are the first part’s 3 to 7\. Measures 2 and 6 have the same long E of the melody and fill it two ways\. Every note of the melody is at the count and pitch the rolled tab has, so the long note in measure 8 is B and not the melody tab’s A\. All but one are picked: the quick G in measure 12 is pulled off\.$/);
    const m = (p, from, to) => named(p.id).tab.split(' | ').slice(from - 1, to || from);
    assert.deepStrictEqual([m(b, 5), m(b, 7), m(b, 11, 15)], [m(b, 1), m(b, 3), m(a, 3, 7)]);
    assert.notDeepStrictEqual(m(b, 6), m(b, 2));
    // Where the notes from B up come from.
    for (const l of [first, second]) assert.match(l.from, /^Written for this page on the melody tab above, whose notes are the 1896 print’s \[3\]\. The chords are the rolled break’s, read from the four voices of another book’s page of the tune \[8\] and moved from F minor down to E minor\. /, l.id);
    assert.match(first.from, / From the open 2nd string up, each note is where the melodic page’s G scale has it\.$/);
    assert.match(second.from, / In measures 1 to 15, from the open 2nd string up, each note is where the melodic page’s G scale has it, but for two: the C♯ is where the D scale on the page on building a break has it, and the B on the 3rd string at fret 4 is this break’s own choice\. Measure 16 is the rolled break’s\.$/);
    const known = new Set(picks('mel-scale-g').map(place)), strange = p => sorted(new Set(p.brk.notes.filter(n => barOf(n) < 16 && high(n) >= T.pitch(2, 0) && !known.has(place(n))).map(n => noteName(n) + ' ' + place(n))));
    assert.deepStrictEqual([strange(a), strange(b), T.read(named('brk-d-scale')).notes.some(n => place(n) === '3.6')], [[], ['B 3.4', 'C♯ 3.6'], true]);
    assert.match(SNG_HTML, /<li>The three breaks on “Wayfaring Stranger” are this page's own\. So are making them twice as long as the melody tabs, playing B for A on the long note in measure 8 of the second part, and playing them in E minor with no capo\. So are three choices in the single-string one: the rule for what goes in a gap, the runs on the held notes, and the two places for the hand\. So are four in the melodic one: its own rule for what goes in a gap, the runs on the held notes, the two places for the hand with one finger to a fret, and the G on the 4th string that F♯ is pulled off from\. No banjo arrangement of the song was read or heard for any of the three\.<\/li>/);
});

test('fourth song, melodic: where the tune goes next decides the fill, and four moves fill every gap of one beat', () => {
    const KEY = T.SCALES['G major'], ps = wayParts(WAY_MELODIC), kinds = { same: [], skip: [], down: [], up: [] }, odd = [];
    // A note's place in the scale, counted in its steps. The tune's D♯ and C♯ count as the D and C they are raised from.
    const rung = n => { let k = 0; for (let p = 40; p <= high(n); p++) if (KEY.includes(p % 12)) k++; return k; };
    for (const p of ps) for (const { n, next, beats, line } of wayGaps(p)) {
        if (beats !== 1) continue;
        assert.strictEqual(line.length, 2, spot(p, n));
        const goes = rung(next) - rung(n), put = rung(line[1]) - rung(n), kind = !goes ? 'same' : Math.abs(goes) > 1 ? 'skip' : goes < 0 ? 'down' : 'up';
        const says = spot(p, n) + ' count ' + beatOf(n) + ', ' + [n, line[1], next].map(noteName).join(' ');
        // The same again: one step up. A step down or up: a third the other way. A skip: anything strictly between.
        if (kind === 'skip' ? put * goes <= 0 || Math.abs(put) >= Math.abs(goes) : put !== { same: 1, down: 2, up: -2 }[kind]) odd.push(kind + ' ' + says + ', ' + put);
        kinds[kind].push(says);
    }
    assert.deepStrictEqual(Object.entries(kinds).map(([k, list]) => k + ' ' + list.length), ['same 8', 'skip 9', 'down 8', 'up 12']);
    // The three the page makes room for: the low E's next note up is on E's own string, and the third below D♯ is an octave up.
    assert.deepStrictEqual(odd, ['same first 1 count 1, E G E, 2', 'up first 7 count 3, E♭ B E, 5', 'up second 15 count 3, E♭ B E, 5']);
    assert.ok([1, 2, 3, 5].every(s => T.pitch(s, 0) > T.pitch(4, 4)) && noteName({ s: 4, f: 4 }) === 'F♯');
    const under = T.pitch(4, 1) - 4;
    assert.deepStrictEqual([T.NAMES[under % 12], under < T.pitch(4, 0), under + 12], ['B', true, T.pitch(2, 0)]);
    assert.match(SNG_HTML, /<li><b>Where the tune goes next decides the fill,<\/b> as in the second and third songs\. One beat leaves room for one more note:\s*<ul class="plain">\s*<li>The tune has the same note again: play the next note up the scale\. B&nbsp;C&nbsp;B, from count 3 of measure 1 of the first tab into measure 2\. After the low E that note is on the same string, so play the one above it: E&nbsp;G&nbsp;E, at the start of measure 1\.<\/li>\s*<li>The tune skips a note or more: play one of those\. E&nbsp;F♯&nbsp;B, from count 2 of measure 1 of the first tab\. E&nbsp;D&nbsp;B, from count 2 of measure 3 of the second\.<\/li>\s*<li>The tune comes down a step: first play the note a third above\. B&nbsp;D&nbsp;A, from count 3 of measure 3 of the first tab into measure 4\.<\/li>\s*<li>The tune goes up a step: first play the note a third below\. A&nbsp;F♯&nbsp;B, at the start of measure 3 of the first tab\. D&nbsp;B&nbsp;E, at the start of measure 3 of the second\.<\/li>\s*<\/ul>\s*<\/li>/);
    for (const [kind, ...list] of [['same', 'first 1 count 3, B C B', 'first 1 count 1, E G E'], ['skip', 'first 1 count 2, E F♯ B', 'second 3 count 2, E D B'], ['down', 'first 3 count 3, B D A'], ['up', 'first 3 count 1, A F♯ B', 'second 3 count 1, D B E']])
        for (const x of list) assert.ok(kinds[kind].includes(x), kind + ': ' + x + ' is not in ' + kinds[kind].join('; '));
    assert.match(SNG_HTML, /<li><b>Take it to another tune\.<\/b> These four moves fill every gap of one beat in the two tabs\. The last two are one idea: before a step, go the other way\. Where the third below is lower than the open 4th string, play it an octave up\. Here that is the B between D♯ and E, in measure 7 of the first tab and measure 15 of the second\.<\/li>/);
    // The songs it says it does this like: each of their sections has the same lead sentence.
    assert.strictEqual(SNG_HTML.split('<b>Where the tune goes next decides the fill').length - 1, 3);
});

test('fourth song, melodic: a held note has a note of the chord on every beat, its runs go where the page says, and the open 5th string is the top of four of them', () => {
    const [a, b] = wayParts(WAY_MELODIC), KEY = T.SCALES['G major'], held = [a, b].flatMap(p => wayGaps(p).filter(x => x.beats > 1).map(x => Object.assign({ p }, x)));
    assert.deepStrictEqual(held.map(x => spot(x.p, x.n) + ' ' + noteName(x.n) + ' ' + x.beats), ['first 2 B 3', 'first 4 E 2', 'first 6 A 3', 'first 8 E 3', 'second 2 E 3', 'second 4 A 2', 'second 6 E 3', 'second 8 B 3', 'second 10 B 3', 'second 12 E 2', 'second 14 A 3', 'second 16 E 3']);
    // The last one is the ending, where a pinch is held.
    for (const x of held.slice(0, -1)) {
        const on = x.line.filter(n => n.t % 4 === 0);
        assert.deepStrictEqual([x.line.length, on.length, on.filter(n => !IN_EM[over(x.p, n)].includes(noteName(n)))], [2 * x.beats, x.beats, []], spot(x.p, x.n));
    }
    assert.match(SNG_HTML, /<li><b>A held note gets a run,<\/b> with a note of the chord on every beat\. On “poor,” measure 2 of the first tab, it goes up to the open 5th string and comes down the scale, G&nbsp;F♯&nbsp;E&nbsp;D, to the tune's A\. On “thro',” measure 6, it goes up the scale from A to D and turns back, to the tune's G\. “There” comes twice in the second tab, in measures 2 and 6, and has a run of its own each time\.<\/li>/);
    const rung = n => { let k = 0; for (let p = 40; p <= high(n); p++) if (KEY.includes(p % 12)) k++; return k; }, steps = ns => ns.slice(1).map((n, i) => rung(n) - rung(ns[i]));
    const word = (p, m) => WORDS_1896[p.part].split(' ')[p.wants.filter(n => n.by !== 'p').findIndex(n => barOf(n) === m)], run = (p, m) => held.find(x => x.p === p && barOf(x.n) === m), names = ns => ns.map(noteName).join(' ');
    assert.deepStrictEqual([word(a, 2), word(a, 6), word(b, 2), word(b, 6)], ['poor', "thro'", 'there', 'there']);
    const poor = run(a, 2), thro = run(a, 6);
    assert.deepStrictEqual([names(poor.line), noteName(poor.next), written(poor.line[2]), steps(poor.line.slice(2))], ['B D G F♯ E D', 'A', 't5.0', [-1, -1, -1]]);
    assert.ok(poor.line.slice(1, 3).every((n, i) => high(n) > high(poor.line[i])));
    assert.deepStrictEqual([names(thro.line), noteName(thro.next), steps(thro.line)], ['A B C D C B', 'G', [1, 1, 1, -1, -1]]);
    assert.deepStrictEqual([2, 6].map(k => names(run(b, k).line)), ['E F♯ G F♯ E C', 'E D C D E G']);
    // The 5th string: a note of the scale, and the one highest note of the run it is in.
    const fifth = [a, b].flatMap(p => p.brk.notes.filter(n => n.s === 5).map(n => ({ p, n })));
    assert.deepStrictEqual(fifth.map(x => spot(x.p, x.n) + ' ' + written(x.n)), ['first 2 t5.0', 'second 2 t5.0', 'second 6 t5.0', 'second 10 t5.0', 'second 16 t5.0']);
    for (const { p, n } of fifth.slice(0, 4)) assert.ok(run(p, barOf(n)).line.every(x => x === n || high(x) < high(n)), spot(p, n));
});

test('fourth song, melodic: what it says of its two hands, its ending and running on is what it plays, and its tabs ask about what is in the line', () => {
    const [a, b] = wayParts(WAY_MELODIC), first = named(a.id), second = named(b.id), both = [a, b];
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> Each finger has the strings it has in <a href="#song-break-melodic">the first song's melodic break<\/a>\. The low E and F♯ are both on the 4th string, so F♯ is hammered on after E, and before E it is pulled off from G\. Before the last measure a finger picks twice in a row only five times, each time with a hammered or pulled note in between\. The open 5th string is a note of the scale here: the thumb plays it four times before the ending, each time as the top note of a run\.<\/li>/);
    const hands = list => [1, 2, 3, 4, 5].map(s => [...new Set(list.filter(n => n.s === s).map(n => n.by))].sort().join(''));
    assert.deepStrictEqual(hands(both.flatMap(p => picks(p.id))), hands(picks(RRM)));
    // One note straight after another on the 4th string, and every time a finger or a string is used twice running.
    const low = both.flatMap(p => p.brk.notes.map((y, i, all) => [all[i - 1], y]).filter(([x, y]) => x && x.s === 4 && y.s === 4).map(([x, y]) => spot(p, y) + ' ' + written(x) + ' ' + noteName(x) + ', ' + written(y) + ' ' + noteName(y)));
    assert.deepStrictEqual(low, ['first 1 t4.2 E, h4.4 F♯', 'first 7 t4.5 G, p4.4 F♯', 'first 7 p4.4 F♯, t4.2 E', 'first 8 t4.2 E, h4.4 F♯', 'second 15 t4.5 G, p4.4 F♯', 'second 15 p4.4 F♯, t4.2 E']);
    const twice = both.flatMap(p => picks(p.id).map((y, i, all) => [all[i - 1], y]).filter(([x, y]) => x && x.t < y.t && y.t < 15 * WALTZ && (x.by === y.by || x.s === y.s))
        .map(([x, y]) => [spot(p, y), written(x), ...p.brk.notes.filter(z => z.t > x.t && z.t < y.t).map(written), written(y)].join(' ')));
    assert.deepStrictEqual(twice, ['first 4 t3.2 p3.0 t4.2', 'first 7 t4.5 p4.4 t4.2', 'first 8 i3.0 h3.2 i2.0', 'second 12 t3.2 p3.0 t4.2', 'second 15 t4.5 p4.4 t4.2']);
    // The two places, the way down between them, and the step back for D♯.
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> has two places\. One finger to a fret, in both, is this page's suggestion\. The first tab is at frets 2 to 5\. Only the D♯ is below them: the index goes back a fret for it, with an open string before it and after it\. The second tab is at frets 4 to 7, where the melodic page's scale is, for ten measures\. Then it goes down to the first tab's place, at the start of measure 11, while the open 1st string sounds\. At frets 4 to 7 <a href="\.\.\/melodic\/#right-hand">the melodic page's fingers<\/a> differ on two notes: the index for C and the ring finger for A\. Where two notes in a row are at one fret, as E and C are in measure 2 of the second tab, the same finger frets both, moving over in time\.<\/li>/);
    assert.deepStrictEqual(atOneFret(b.brk.notes.filter(n => barOf(n) === 2)), ['E 2.5, C 3.5']);
    const frets = (notes, from, to) => { const fs = notes.filter(n => n.f && noteName(n) !== 'E♭' && barOf(n) >= from && barOf(n) <= to).map(n => n.f); return [Math.min(...fs), Math.max(...fs)]; }, ys = b.brk.notes, down = ys.findIndex(n => barOf(n) === 11);
    assert.deepStrictEqual([frets(a.brk.notes, 1, 8), frets(ys, 1, 10), frets(ys, 11, 15), frets(picks('mel-scale-g').map(n => ({ ...n, t: 0 })), 1, 1)], [[2, 5], [4, 7], [2, 5], [4, 7]]);
    for (const p of both) { const i = p.brk.notes.findIndex(n => noteName(n) === 'E♭'); assert.deepStrictEqual(p.brk.notes.slice(i - 2, i + 2).map(place), ['4.2', '3.0', '4.1', '2.0'], p.id); }
    assert.deepStrictEqual(ys.slice(down - 2, down + 1).map(n => written(n) + ' ' + noteName(n)), ['i2.5 E', 'm1.0 D', 'i3.2 A']);
    assert.match(file('melodic/index.html'), /the ring finger for A, the 4th string at fret 7; the index for C, the 3rd string at fret 5; the middle for E, the 2nd string at fret 5; and the index for F♯, the 1st string at fret 4\./);
    const theirs = { '4.7': 'ring', '3.5': 'index', '2.5': 'middle', '1.4': 'index' }, differ = from => Object.keys(theirs).filter(at => at.slice(2) >= from && at.slice(2) <= from + 3 && theirs[at] !== ['index', 'middle', 'ring', 'little'][at.slice(2) - from]).map(at => noteName({ s: Number(at[0]), f: Number(at.slice(2)) }) + ' ' + theirs[at]).sort();
    // At frets 2 to 5 other notes differ, which is why the sentence names the place it is about.
    assert.deepStrictEqual([differ(4), differ(2)], [['A ring', 'C index'], ['C index', 'E middle', 'F♯ index']]);
    // One measure note for note the single-string break's.
    assert.match(SNG_HTML, /<li><b>Same notes, other style\.<\/b> Measure 9 of the second tab has the six notes of the same measure in single-string style, and four of them are on another string\. Play one after the other to hear what the style changes\.<\/li>/);
    const nine = [WAY_MELODIC, WAY_SINGLE].map(of => T.read(named(of.second[1])).notes.filter(n => barOf(n) === 9));
    assert.deepStrictEqual([nine[0].map(n => [n.t, high(n)]), nine[0].length, nine[0].filter((n, i) => n.s !== nine[1][i].s).length], [nine[1].map(n => [n.t, high(n)]), 6, 4]);
    // The ending, and running on: any first tab into any tab, and any second tab back into any first.
    assert.match(SNG_HTML, /<li><b>The ending\.<\/b> Measure 16 of the second tab is the one the other two breaks end on\. The first part goes round twice, so you can play it in two of the three styles, and any of the three second tabs can follow\.<\/li>/);
    const ways = [WAY, WAY_SINGLE, WAY_MELODIC], [firsts, seconds] = ['first', 'second'].map(part => ways.map(of => named(of[part][1])));
    assert.strictEqual(new Set(seconds.map(l => measure(l.id, 15))).size, 1);
    for (const x of firsts) for (const y of firsts.concat(seconds)) passes(joined(x, y), x.id + ' into ' + y.id);
    for (const x of seconds) for (const y of firsts) passes(joined(x, y), x.id + ' into ' + y.id);
    // The same check on a rolled second tab that passes alone but opens on the string and finger this first tab ends on: the join is what is refused.
    const clash = Object.assign({}, seconds[0], { tab: seconds[0].tab.replace('i2.0 m1.0 i2.0 t3.0 m1.0 t5.0', 'm1.0 i2.0 t3.0 i2.0 m1.0 t5.0') });
    assert.notStrictEqual(clash.tab, seconds[0].tab);
    passes(clash, 'the changed second tab alone');
    refuses(joined(first, clash), 'measure 9, count 1, string 1 fret 0: the middle picks twice in a row');
    // What the tabs ask him to listen for and to check by hand, and where each of those is.
    assert.match(first.ask, /^Listen for whether the song can still be heard through the line\. Five notes are not picked: F♯ in measures 1, 7 and 8, G in measure 4 and A in measure 8\. Say whether they are as loud as the rest\. Check two things by hand, with one finger to a fret\. In measure 5 the index has E and then A, on two strings at fret 2\. In measure 7 the little finger pulls off to the ring finger, and after the E the index goes back to fret 1 for D♯ while the open G sounds\.$/);
    const from = (p, m, start, k) => p.brk.notes.filter(n => n.t >= (m - 1) * WALTZ + start).slice(0, k).map(n => written(n) + ' ' + noteName(n)).join(', ');
    assert.deepStrictEqual(a.brk.notes.filter(n => !'tim'.includes(n.by)).map(n => noteName(n) + ' ' + barOf(n)), ['F♯ 1', 'G 4', 'F♯ 7', 'F♯ 8', 'A 8']);
    assert.deepStrictEqual([from(a, 5, 2, 2), from(a, 7, 0, 5)], ['t4.2 E, i3.2 A', 't4.5 G, p4.4 F♯, t4.2 E, i3.0 G, t4.1 E♭']);
    assert.match(second.ask, /^Play it after the first part and listen for the join\. Measures 1 and 5 start B C B C: say whether that is too plain\. Say which you would rather have on the long E, measure 2 or measure 6\. Check two things by hand\. In measure 2 E and C come one straight after the other at fret 5, on two strings: say which fingers you use\. At the start of measure 11 the hand goes from fret 5 down to fret 2 with one open note between\.$/);
    for (const m of [1, 5]) assert.strictEqual(from(b, m, 0, 4), 'i2.0 B, t3.5 C, i2.0 B, t3.5 C');
    assert.strictEqual(from(b, 2, 8, 2), 'i2.5 E, t3.5 C');
    // No measure of either tab is a measure of the pages of licks, and neither tab is said to use a stock phrase.
    const licks = new Set(['scruggs', 'single-string', 'melodic', 'pentatonics'].flatMap(page => PAGES[page]).flatMap(x => x.tab.split(' | ')));
    assert.deepStrictEqual([first, second].map(l => l.tab.split(' | ').filter(m => licks.has(m))), [[], []]);
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
});

// The hand lies thumb, index, middle from the 5th string down. An eighth apart, the thumb on the 2nd string and then the index on the 3rd
// is a knot. In single-string style the thumb and index take turns on any string, so there it is no fault.
const ORDER = { t: 0, i: 1, m: 2 }, crossed = l => {
    const r = T.read(l), notes = r.notes.filter(n => n.by in ORDER);
    return notes.filter((n, i) => {
        const was = notes[i - 1], style = Array.isArray(l.style) ? l.style[Math.floor(n.t / r.measure)] : l.style;
        return was && style !== 'single-string' && n.t > was.t && n.t - was.t <= 2 && (ORDER[n.by] - ORDER[was.by]) * (was.s - n.s) < 0;
    }).map(n => l.id + ', string ' + n.s + ' fret ' + n.f + ' at ' + n.t);
};
test('no finger crosses the one before it in Scruggs or melodic style', () => {
    assert.deepStrictEqual(LICKS.flatMap(crossed), []);
    // The notes of measure 1 of the fourth song's second tab, fingered both ways.
    const three = tab => lick(tab, { beats: 3 });
    assert.deepStrictEqual([crossed(three('i2.0 m1.0 i2.0 t3.0 m1.0 t5.0')).length, crossed(three('i2.0 m1.0 t2.0 i3.0 m1.0 t5.0')).length], [0, 1]);
});

test('fourth song break: what it says of its fingers, its rolls and its ending is what it plays, and it runs on where it says it does', () => {
    const [a, b] = wayParts(), first = named(a.id), second = named(b.id), thumbB = [];
    // “the thumb picks the tune on the 3rd and 4th strings, the index on the 2nd and the middle on the 1st. One B goes to the thumb
    // instead, on count 3 of measure 3 of the first tab and of measure 11 of the second. The quick G in measure 4 of the first tab and
    // measure 12 of the second is pulled off, as in the melody tabs.”
    for (const p of [a, b]) p.wants.map(n => roamed(p, n)).forEach(n => {
        const by = inBreak(p, n).by;
        if (n.s === 2 && by === 't') thumbB.push(spot(p, n) + ' count ' + beatOf(n) + ', ' + noteName(n));
        else if (by !== 'p') assert.strictEqual(by, n.s >= 3 ? 't' : n.s === 2 ? 'i' : 'm', spot(p, n) + ' count ' + beatOf(n));
        assert.strictEqual(by === 'p', n.by === 'p', spot(p, n) + ' is not slurred as in the melody tab');
    });
    assert.deepStrictEqual(thumbB, ['first 3 count 3, B', 'second 11 count 3, B']);
    assert.match(SNG_HTML, /<li><b>The string decides the finger,<\/b> as in the rolled breaks above: the thumb picks the tune on the 3rd and 4th strings, the index on the 2nd and the middle on the 1st\. One B goes to the thumb instead, on count 3 of measure 3 of the first tab and of measure 11 of the second\. The quick G in measure 4 of the first tab and measure 12 of the second is pulled off, as in the melody tabs\.<\/li>/);
    // “In measure 4 check the pull-off, which has the thumb back on the 4th string a count later.”
    assert.match(first.ask, / In measure 4 check the pull-off, which has the thumb back on the 4th string a count later\.$/);
    assert.deepStrictEqual(a.brk.notes.filter(n => barOf(n) === 4).slice(0, 3).map(n => [n.t % WALTZ, n.by, n.s, n.f]), [[0, 't', 3, 2], [2, 'p', 3, 0], [4, 't', 4, 2]]);
    // “On “thro'” and “woe,” measures 6 and 8 of the first tab, the hand goes thumb, index, middle twice, the forward roll's order. On “there,”
    // measures 2 and 6 of the second, it goes middle, index, thumb twice, the backward roll's.”
    const hand = (p, m) => p.brk.notes.filter(n => barOf(n) === m).map(n => n.by).join(''), roll = id => picks(id).map(n => n.by).join('').slice(0, 6);
    assert.deepStrictEqual([roll('roll-forward'), hand(a, 6), hand(a, 8)], ['timtim', 'timtim', 'timtim']);
    assert.deepStrictEqual([roll('roll-backward'), hand(b, 2), hand(b, 6)], ['mitmit', 'mitmit', 'mitmit']);
    const longest = [a, b].flatMap(p => p.wants.filter(n => n.len === WALTZ).map(n => spot(p, n)));
    assert.deepStrictEqual(longest, ['first 2', 'first 6', 'first 8', 'second 2', 'second 6', 'second 8', 'second 10', 'second 14', 'second 16']);
    assert.match(SNG_HTML, /<li><b>Held notes get a roll\.<\/b> On “thro'” and “woe,” measures 6 and 8 of the first tab, the hand goes thumb, index, middle twice, the forward roll's order\. On “there,” measures 2 and 6 of the second, it goes middle, index, thumb twice, the backward roll's\. Both are on <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a>\.<\/li>/);
    // “Its measure 16 is the tune's low E, then on count 2 a pinch of Em, held.”
    const end = b.brk.notes.filter(n => barOf(n) === 16);
    assert.deepStrictEqual(end.map(n => [beatOf(n), n.s + '.' + n.f, n.by, n.len]), [[1, '4.2', 't', 4], [2, '1.2', 'm', 8], [2, '2.0', 'i', 8], [2, '5.0', 't', 8]]);
    const home = b.wants[b.wants.length - 1];
    assert.deepStrictEqual([noteName(end[0]), end[0].t, home.t, T.pitch(1, 2) - T.pitch(4, 2), sorted(end.slice(1).map(noteName)), over(b, end[0])], ['E', 15 * WALTZ, 15 * WALTZ, 12, sorted(IN_EM.Em), 'Em']);
    assert.match(SNG_HTML, /<li><b>The ending is in the second tab\.<\/b> Its measure 16 is the tune's low E, then on count 2 a pinch of Em, held\. Measure 8 of the first tab rolls on instead, so that measure 1 can follow it when the part is repeated\.<\/li>/);
    assert.match(second.ask, / Measure 16 ends on a pinch of three strings: check that it is an ending you would use\.$/);
    // “Play the tab twice”, “to play after the first part has gone round twice”: joined end to end the tabs still pass every rule.
    const runOn = l => Object.assign({}, first, { chords: first.chords.concat(l.chords), tab: first.tab + ' | ' + l.tab, outside: l.outside });
    passes(runOn(first), 'the first part run on into itself');
    passes(runOn(second), 'the first part run on into the second');
    // The same two checks on tabs that pass alone but meet on one finger: the join is what is refused.
    const badEnd = Object.assign({}, first, { tab: first.tab.replace(/t4\.2 i2\.0 m1\.2 t5\.0 i2\.0 m1\.2$/, 't4.2 i2.0 m1.2 i2.0 m1.2 t5.0') }), badStart = Object.assign({}, second, { tab: second.tab.replace(/^i2\.0 m1\.0 i2\.0/, 'm1.0 i2.0 m1.0') });
    assert.ok(badEnd.tab !== first.tab && badStart.tab !== second.tab);
    passes(badEnd, 'the changed first tab alone');
    passes(badStart, 'the changed second tab alone');
    refuses(Object.assign({}, badEnd, { chords: first.chords.concat(first.chords), tab: badEnd.tab + ' | ' + first.tab }), 'measure 9, count 1, string 4 fret 2: the thumb picks twice in a row');
    refuses(runOn(badStart), 'measure 9, count 1, string 1 fret 0: the middle picks twice in a row');
    assert.match(second.ask, /^Play it after the first part and listen for the join\. /);
    // Neither tab is said to use a stock phrase, and none of their measures could be one of the Scruggs page's, which are all in four.
    for (const l of [first, second]) assert.doesNotMatch([l.use, l.from, l.ask].join(' '), /stock|from memory/, l.id);
});

// ---- A break on a fifth song ------------------------------------------------------

const CIRCLE = { verse: ['brk-circle-verse', 'brk-circle-verse-break'], chorus: ['brk-circle-chorus', 'brk-circle-chorus-break'] };
// “Will the Circle Be Unbroken?”, No. 55 in the book of 1908 [12], as its four voices were read off the scan: soprano, alto, tenor and
// bass. Four flats, 4/4. Lengths in sixteenths, each of which is one count of the tab. The page of the 1915 book reads the same.
// Nothing here is from memory or from a recording.
const VOICES_1908 = {
    verse: [
        'C4:3 Db4 | Eb4:4 Eb4:8 Ab4:3 Bb4 | C5:4 C5:8 C5:3 Bb4 | Ab4:6 Bb4:2 Ab4:4 F4:4 | Eb4:12 C4:3 Db4 | Eb4:4 Eb4:8 Ab4:3 Bb4 | C5:4 C5:8 Ab4:3 Ab4 | Bb4:6 Bb4:2 Bb4:4 C5:4 | Bb4:12',
        'Ab3:3 Bb3 | C4:4 C4:8 C4:3 Db4 | Eb4:4 Eb4:8 Eb4:3 Eb4 | F4:6 G4:2 F4:4 Db4:4 | C4:12 Ab3:3 Bb3 | C4:4 C4:8 Eb4:3 Eb4 | Eb4:4 Eb4:8 Eb4:3 Eb4 | Eb4:6 Eb4:2 D4:4 D4:4 | Eb4:12',
        'Eb3:3 Eb3 | Ab3:4 Ab3:8 Ab3:3 Ab3 | Ab3:4 Ab3:8 Ab3:3 Ab3 | Db4:6 Db4:2 Db4:4 Ab3:4 | Ab3:12 Eb3:3 Eb3 | Ab3:4 Ab3:8 Ab3:3 G3 | Ab3:4 Ab3:8 Ab3:3 Ab3 | G3:6 G3:2 Ab3:4 Ab3:4 | G3:12',
        'Ab2:3 Ab2 | Ab2:4 Ab2:8 Ab2:3 Ab2 | Ab3:4 Ab3:8 Ab3:3 C3 | Db3:6 Db3:2 Db3:4 Db3:4 | Ab2:12 Ab2:3 Ab2 | Ab2:4 Ab2:8 C3:3 Eb3 | Ab3:4 Ab3:8 C3:3 C3 | Eb3:6 Eb3:2 Bb2:4 Bb2:4 | Eb3:12'
    ],
    chorus: [
        'Ab4:3 Bb4 | C5:4 Eb5:8 C5:3 Bb4 | Ab4:4 C5:8 Ab4:3 G4 | F4:6 Bb4:2 Ab4:4 F4:4 | Eb4:12 Eb4:3 Eb4 | F4:4 Ab4:8 Ab4:3 Bb4 | C5:4 C5:8 C5:3 Db5 | Eb5:12 C5:3 Bb4 | Ab4:12',
        'C4:3 Db4 | Eb4:4 Eb4:8 Eb4:3 Db4 | C4:4 Eb4:8 Eb4:3 Eb4 | Db4:6 G4:2 F4:4 Db4:4 | C4:12 C4:3 C4 | Db4:4 F4:8 Eb4:3 Eb4 | Eb4:4 Eb4:8 Eb4:3 Eb4 | Eb4:12 Eb4:3 Db4 | C4:12',
        'Ab3:3 Ab3 | Ab3:4 C4:8 Ab3:3 Ab3 | Ab3:4 Ab3:8 Ab3:3 Ab3 | Ab3:8 Db4:4 Ab3:4 | Ab3:12 Ab3:3 Ab3 | Ab3:4 Db4:8 Ab3:3 G3 | Ab3:4 Ab3:8 Ab3:3 Bb3 | C4:12 Ab3:3 Eb3 | Eb3:12',
        'Ab3:3 Ab3 | Ab3:4 Ab3:8 Ab2:3 Ab2 | Ab2:4 Ab2:8 C3:3 C3 | Db3:8 Db3:4 Db3:4 | Ab2:12 Ab2:3 Ab2 | Db3:4 Db3:8 C3:3 Eb3 | Ab3:4 Ab3:8 Eb3:3 Eb3 | Eb3:12 Eb3:3 Eb3 | Ab2:12'
    ]
};
// The chords those voices make, the note each is named for first. In A♭, as printed.
const IN_AB = { 'A♭': 'A♭ C E♭', 'D♭': 'D♭ F A♭', 'E♭': 'E♭ G B♭', 'E♭7': 'E♭ G B♭ D♭', 'B♭7': 'B♭ D F A♭' };
// The hymn's words [12], the first verse and the chorus, a syllable to each note of the tune. “~” is the second note of a word.
const WORDS_1907 = {
    verse: 'There are loved ones in the glo- ry, whose dear forms you of- ten miss, when you close your earth- ly sto- ry, will you join them in their bliss?',
    chorus: 'Will the cir- cle be un- bro- ken by and by, ~ by and by? Is a bet- ter home a- wait- ing in the sky, in the sky?'
};
/** A chord or a note of the hymn moved from A♭ up to C: two whole steps. */
const upToC = c => c.replace(/^[A-G]♭?/, root => T.NAMES[(pc(root) + 4) % 12]);
const CIRCLE_TONES = Object.fromEntries(Object.entries(IN_AB).map(([chord, notes]) => [upToC(chord), notes.split(' ').map(upToC)]));
/** The two tabs of the song, each with a pickup measure before the hymn's first. */
const circleParts = (of = CIRCLE) => parts(of).map(p => Object.assign(p, { lead: 1 }));
const PICKUP = T.MEASURE / 2;       // four counts of rest come before the first note of each tab
const barNo = n => Math.floor(n.t / T.MEASURE), inHymn = (p, n) => p.part + ' ' + (barNo(n) || 'pickup');
/** The note of the tune that is sounding at a time, and the break's note that has to be it: same time, same pitch, and not the 5th string that sounds with it. */
const tuneAt = (p, t) => p.tune.notes.find(n => n.t <= t && t < n.t + n.len);
const playedAs = (p, n) => p.brk.notes.find(b => b.t === n.t && b.s !== 5 && T.pitch(b.s, b.f) === T.pitch(n.s, n.f));
const chordOver = (p, n) => halvesOf(p)[Math.floor(n.t / PICKUP)];

test('fifth song break: every note of the two melody tabs is in it at its count, a measure for each of theirs, and only the quick D between C and E changes string', () => {
    const sizes = [], moved = [], between = [], slurred = [], long = [];
    for (const p of circleParts()) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l)], ['scruggs', 'break', 'C major', undefined, []], p.id);
        p.tune.notes.forEach((n, i, all) => {
            const b = playedAs(p, n);
            assert.ok(b, p.id + ' has no ' + noteName(n) + ' at ' + n.t);
            if (b.s !== n.s || b.f !== n.f) moved.push(inHymn(p, n) + ' ' + noteName(n) + ' ' + n.s + '.' + n.f + ' to ' + written(b));
            if (noteName(n) === 'D' && n.len === 2 && i && noteName(all[i - 1]) === 'C' && noteName(all[i + 1]) === 'E') between.push([inHymn(p, n), written(playedAs(p, all[i + 1]))]);
            if (!'tim'.includes(b.by)) slurred.push(inHymn(p, n) + ' count ' + (n.t % T.MEASURE / 2 + 1) + ', ' + noteName(n) + ' ' + b.by);
            if (n.len >= 6) long.push(n);
        });
        // The melody tabs are the print’s [12], so the break is too. Held to the print itself as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.deepStrictEqual(print.filter(q => !sounded(p.id).some(b => b.t === q.t && b.midi === q.midi)), [], p.id);
        sizes.push([p.tune.notes.length, print.length, p.tune.measures, p.brk.measures, new Set(p.brk.notes.map(n => n.t)).size, p.brk.notes.length]);
    }
    assert.deepStrictEqual(sizes, [[30, 30, 17, 17, 128, 128], [29, 29, 17, 17, 126, 129]]);
    assert.deepStrictEqual(moved, ['verse 2 D 1.0 to i2.3', 'verse 10 D 1.0 to i2.3', 'chorus pickup D 1.0 to i2.3', 'chorus 10 D 1.0 to i2.3']);
    assert.deepStrictEqual(between, ['verse 2', 'verse 10', 'chorus pickup', 'chorus 10'].map(at => [at, 'm1.2']));
    assert.deepStrictEqual(slurred, ['chorus 9 count 1, A h', 'chorus 13 count 1, G s']);
    const [v, c] = circleParts(), verse = named(v.id), chorus = named(c.id);
    // “A note on every count until the rest at the end”: 128 counts from the pickup to the middle of measure 16.
    assert.deepStrictEqual(v.brk.notes.map(n => n.t), Array.from({ length: 128 }, (_, i) => PICKUP + 2 * i));
    assert.strictEqual(verse.use, 'A pickup and sixteen measures, one for each measure of the melody tab, with a note on every count until the rest at the end, where the chorus’s pickup goes. Every note of the melody is picked, at the count the melody tab has it. All but two are on the same string and fret too: the quick D that ends measures 2 and 10 is on the 2nd string at fret 3, because the middle finger has the E after it. Measures 9 to 11 are measures 1 to 3 again.');
    assert.strictEqual(chorus.use, 'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Measures 6, 7 and 11 are the verse’s 6, 7 and 3. Every note of the melody is at the count the melody tab has it, and all but two are on the same string and fret: the quick D in the pickup and in measure 10 is on the 2nd string, as in the verse. The A that starts measure 9 is hammered on, and the high G that starts measure 13 is a slide.');
    // The measures that come back are those and no others.
    const bars = [v, c].map(p => named(p.id).tab.split(' | ')), same = (a, b) => a.flatMap((m, i) => b.flatMap((x, j) => (m === x && (a !== b || i < j) ? [i + ' is ' + j] : [])));
    assert.deepStrictEqual([same(bars[0], bars[0]), same(bars[1], bars[1]), same(bars[1], bars[0])], [['1 is 9', '2 is 10', '3 is 11', '13 is 15'], ['2 is 14'], ['6 is 6', '7 is 7', '11 is 3', '11 is 11']]);
    // “Most notes of this tune last three counts or more.”
    assert.deepStrictEqual([long.length, sizes[0][0] + sizes[1][0]], [43, 59]);
    assert.match(SNG_HTML, /<li><b>Measure for measure\.<\/b> Most notes of this tune last three counts or more, which leaves room for a roll\. At one tempo setting the tune goes as fast here as it does in the melody tabs\.<\/li>/);
    // No measure of either tab is a measure of another page or of another song. This song's other two breaks borrow one, and their own tests say which.
    const others = new Set(LICKS.filter(l => l !== verse && l !== chorus && ![CIRCLE_SINGLE, CIRCLE_MELODIC].flatMap(Object.values).some(x => x[1] === l.id)).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(b => b.filter(m => others.has(m))), [[], []]);
});

test('fifth song break: one finger picks both notes of each long and quick pair, count 1 is always the tune’s, and the string decides the finger but where the page says', () => {
    const pairs = [], again = [], odd = [], [v, c] = circleParts(), HAND = { 4: 'timt', 3: 'timt', 2: 'imti', 1: 'mitm' };
    for (const p of [v, c]) {
        p.tune.notes.forEach((n, i, all) => {
            const next = all[i + 1];
            if (!next || n.len !== 6 || next.len !== 2) return;
            const line = p.brk.notes.filter(b => b.t >= n.t && b.t <= next.t);
            assert.deepStrictEqual([line.map(b => b.by).join(''), playedAs(p, n) === line[0], playedAs(p, next) === line[3]], [HAND[n.s], true, true], inHymn(p, n));
            pairs.push(inHymn(p, n) + ' ' + noteName(n) + ' ' + noteName(next));
        });
        for (let m = 1; m <= 16; m++) {
            const t = m * T.MEASURE, n = tuneAt(p, t), b = p.brk.notes.find(x => x.t === t && x.s === n.s && x.f === n.f);
            assert.ok(b, p.part + ' ' + m + ' does not start on the tune’s ' + noteName(n));
            if (n.t < t) { assert.ok('tim'.includes(b.by), p.part + ' ' + m); again.push(p.part + ' ' + m); }
        }
        // The tune's notes, and the held ones picked again on count 1.
        for (const b of p.brk.notes) {
            const n = tuneAt(p, b.t);
            if (b.s === 5 || !n || T.pitch(b.s, b.f) !== T.pitch(n.s, n.f) || (b.t !== n.t && b.t % T.MEASURE)) continue;
            if (b.by !== (b.s >= 3 ? 't' : b.s === 2 ? 'i' : 'm')) odd.push(inHymn(p, b) + ' ' + written(b));
        }
    }
    assert.deepStrictEqual(pairs, ['verse pickup E F', 'verse 2 C D', 'verse 4 E D', 'verse 8 E F', 'verse 10 C D', 'verse 12 C C', 'chorus pickup C D', 'chorus 2 E D', 'chorus 4 C B', 'chorus 8 G G', 'chorus 10 C D', 'chorus 12 E F', 'chorus 14 E D']);
    assert.match(SNG_HTML, /<li><b>Three counts, then a quick note\.<\/b> The tune does this thirteen times, starting with the E and F of the first pickup\. One finger picks both notes and the other two go between them: thumb, index, middle, thumb on the 3rd or 4th string, index, middle, thumb, index on the 2nd, and middle, index, thumb, middle on the 1st\. So where the tune goes C, D, E, the D is the 2nd string at fret 3 and not the open 1st string: the index picks it, and the middle is free for the E\.<\/li>/);
    assert.strictEqual(pairs.length, 13);
    assert.deepStrictEqual(again, [2, 4, 8, 10, 12, 16].map(m => 'verse ' + m).concat([2, 4, 8, 10, 12, 14, 16].map(m => 'chorus ' + m)));
    assert.match(SNG_HTML, /<li><b>Count 1 is always the tune's\.<\/b> A note held over a barline is picked again there\. If you lose the song in the roll, that is where to find it\.<\/li>/);
    // “The G that starts measures 1, 2, 9 and 10 of the verse goes to the index instead”, the two that are not picked, and the thumb's last C, which “The endings” has.
    assert.deepStrictEqual(odd, ['verse 1 i3.0', 'verse 2 i3.0', 'verse 9 i3.0', 'verse 10 i3.0', 'chorus 9 h3.2', 'chorus 13 s1.5', 'chorus 16 t2.1']);
    const before = (p, m) => p.brk.notes.filter(n => n.t < m * T.MEASURE).pop();
    assert.deepStrictEqual([1, 2, 9, 10].map(m => before(v, m).by), ['t', 't', 't', 't']);
    assert.deepStrictEqual([written(before(c, 9)), written(before(c, 13))], ['t3.0', 'm1.3']);
    assert.match(SNG_HTML, /<li><b>The string decides the finger,<\/b> as in the rolled breaks above: the thumb picks the tune on the 3rd and 4th strings, the index on the 2nd and the middle on the 1st\. The G that starts measures 1, 2, 9 and 10 of the verse goes to the index instead, on the open 3rd string, because the thumb has just picked the note before\. Two notes are not picked at all: the A that starts measure 9 of the chorus is hammered on, on the string the thumb has just picked, and the high G that starts measure 13 is a slide\.<\/li>/);
});

test('fifth song break: every note that is not the tune’s is in the chord named over it and in its shape, and the high G has open strings before it and after it', () => {
    const under = {}, fifth = new Set(), high = new Set(), [v, c] = circleParts();
    for (const p of [v, c]) for (const n of p.brk.notes) {
        const chord = chordOver(p, n);
        if (n.s === 5) fifth.add(chord);
        if (n.f > 4) high.add(p.part + ' ' + barNo(n) + ' ' + n.s + '.' + n.f);
        const mine = p.tune.notes.find(x => x.t === n.t);
        if (mine && n === playedAs(p, mine)) continue;
        assert.ok(CIRCLE_TONES[chord].includes(noteName(n)), inHymn(p, n) + ', ' + noteName(n) + ' under ' + chord);
        (under[chord] = under[chord] || new Set()).add(n.s + '.' + n.f);
    }
    // C and F are held as the page on building a break has them, G is open strings, and D7 is this page's three notes.
    const shape = { C: ['4.2', '3.0', '2.1', '1.2', '5.0'], F: ['4.3', '3.2', '2.1', '1.3'], G: ['5.0', '3.0', '2.0', '1.0'], D7: ['2.1', '4.4', '4.0'] }, atFive = ['1.5', '2.5'];
    assert.deepStrictEqual(sorted(Object.keys(under)), sorted(Object.keys(shape)));
    for (const chord in shape) {
        assert.deepStrictEqual([...under[chord]].filter(x => !shape[chord].includes(x) && !(chord === 'C' && atFive.includes(x))), [], chord);
        assert.ok(shape[chord].every(x => CIRCLE_TONES[chord].includes(noteName({ s: +x[0], f: +x[2] }))), chord);
    }
    assert.deepStrictEqual(sorted(under.D7), sorted(shape.D7));
    assert.match(named('brk-c-chords').use, /C is 4th string fret 2, 2nd string fret 1, 1st string fret 2\. F is 4th string fret 3, 3rd string fret 2, 2nd string fret 1, 1st string fret 3\. G is the open strings\./);
    assert.match(BRK_HTML, /<section class="card" id="c-and-d"[^>]*>\s*<h2 id="[a-z-]+">C and D without a capo<\/h2>[\s\S]*?data-lick="brk-c-chords"/);
    // “The 5th string is G, which is in C and G, and it is played only under those two.”
    assert.deepStrictEqual([sorted(fifth), sorted(new Set([...halvesOf(v), ...halvesOf(c)].filter(x => x && CIRCLE_TONES[x].includes('G'))))], [['C', 'G'], ['C', 'G']]);
    assert.match(SNG_HTML, /<li><b>The chord fills the gaps\.<\/b> Every other note is a note of the chord named over it\. C and F are the shapes in “C and D without a capo” on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a>, and G is the open strings\. D7 is C, the 2nd string at fret 1, with F♯ and D on the 4th string, at fret 4 and open\. The 5th string is G, which is in C and G, and it is played only under those two\.<\/li>/);
    // “The high G of the chorus is the 1st string at fret 5, and the 2nd string at fret 5 goes with it.”
    assert.deepStrictEqual([...high], ['chorus 1 1.5', 'chorus 1 2.5', 'chorus 2 1.5', 'chorus 13 1.5', 'chorus 13 2.5', 'chorus 14 1.5']);
    // “In measure 1 two open strings sound before it, and in measures 2 and 14 three sound after it.”
    const line = m => c.brk.notes.filter(n => barNo(n) === m), up = line(1).findIndex(n => n.f === 5);
    assert.deepStrictEqual(line(1).slice(up - 3, up).map(n => n.f), [1, 0, 0]);
    for (const m of [2, 14]) assert.deepStrictEqual(line(m).slice(0, 5).map(n => n.f), [5, 0, 0, 0, 2], 'measure ' + m);
    // “A slide from the quick F, and the thumb picks the open 5th string, the same G, as the slide ends.”
    const [quick] = line(12).slice(-1), landing = line(13).filter(n => n.t === 13 * T.MEASURE);
    assert.deepStrictEqual([written(quick), noteName(quick), quick.len, landing.map(written), T.pitch(5, 0) === T.pitch(1, 5)], ['m1.3', 'F', 2, ['s1.5', 't5.0'], true]);
    assert.match(SNG_HTML, /<li><b>Up to fret 5 and back\.<\/b> The high G of the chorus is the 1st string at fret 5, and the 2nd string at fret 5 goes with it\. In measure 1 two open strings sound before it, and in measures 2 and 14 three sound after it, while the hand moves\. In measure 13 the hand gets there on a slide from the quick F, and the thumb picks the open 5th string, the same G, as the slide ends\.<\/li>/);
});

test('fifth song break: which rolls it takes from the Scruggs page, how its two tabs end and join, and what they ask are what it plays', () => {
    const [v, c] = circleParts(), verse = named(v.id), chorus = named(c.id), bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m);
    const hand = notes => notes.map(n => n.by).join(''), strings = notes => notes.map(n => n.by + n.s).join(' ');
    // The measures that have a roll of that page's, finger for finger, and those of them that have its strings too.
    const rolls = PAGES.scruggs.filter(l => l.job === 'roll'), order = [], whole = [];
    for (const p of [v, c]) for (let m = 1; m <= 16; m++) for (const r of rolls) {
        if (hand(bar(p, m)) !== hand(picks(r.id))) continue;
        (strings(bar(p, m)) === strings(picks(r.id)) ? whole : order).push(p.part + ' ' + m + ' ' + r.id);
    }
    assert.deepStrictEqual(whole, ['verse 3 roll-middle-leading', 'verse 7 roll-forward', 'verse 11 roll-middle-leading', 'chorus 7 roll-forward', 'chorus 11 roll-middle-leading']);
    assert.deepStrictEqual(order, ['verse 1 roll-foggy-mountain', 'verse 9 roll-foggy-mountain', 'verse 13 roll-backward', 'verse 15 roll-backward']);
    for (const m of [13, 15]) assert.deepStrictEqual(bar(v, m).filter(n => n.by === 't').map(n => n.s), [3, 5], 'verse ' + m);
    // “Where the tune stays on E”, “the long G”.
    for (const [p, m, name, counts] of [[v, 3, 'E', 0], [v, 11, 'E', 0], [c, 11, 'E', 0], [v, 7, 'G', 12], [c, 7, 'G', 12]]) {
        const tune = p.tune.notes.filter(n => barNo(n) === m);
        assert.ok(tune.length && tune.every(n => noteName(n) === name) && [].concat(named(p.id).chords[m]).join() === 'C' && (!counts || tune[0].len === 2 * counts), p.part + ' ' + m);
    }
    assert.match(SNG_HTML, /<li><b>Rolls from <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a>\.<\/b> Measures 1 and 9 of the verse have the finger order of the Foggy Mountain roll, on other strings\. Where the tune stays on E, in measures 3 and 11 of the verse and 11 of the chorus, the hand plays the middle-leading roll over the C chord\. The long G in measure 7 of both tabs gets the forward roll\. In measures 13 and 15 of the verse the hand goes middle, index, thumb, the backward roll's order, with the thumb on the 3rd string first\.<\/li>/);
    // The endings: the verse stops half-way, and the chorus ends as the tag does, finger for finger and count for count, on its own chord.
    const bare = tab => tab.replace(/[1-5]\.\d+/g, ''), last = bar(c, 16);
    assert.match(verse.tab, / r:8$/);
    assert.match(chorus.tab, /^r:8 [\s\S]* r:8$/);
    assert.strictEqual(bare(measure(c.id, 16)), bare(measure('tag-stock', 1)));
    assert.deepStrictEqual([written(last[0]), noteName(last[0]), last.slice(1).map(n => n.t % T.MEASURE / 4), sorted(last.slice(1).map(noteName))], ['t2.1', 'C', [1, 1, 1], sorted(CIRCLE_TONES.C)]);
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The verse stops half-way through its last measure, where the chorus's pickup goes\. The chorus ends on C with the thumb, then a pinch of the C chord: the shape of the last measure of the tag on <a href="\.\.\/scruggs\/#endings">the Scruggs page<\/a>\. The rest after it is where the verse's pickup goes\.<\/li>/);
    // Played on into each other, the pickup in the half measure the other leaves, the two still pass every rule.
    const runOn = (a, b) => Object.assign({}, verse, { chords: [...a.chords.slice(0, -1), [a.chords[16], 'C'], ...b.chords.slice(1)], tab: a.tab.replace(/ r:8$/, ' ') + b.tab.replace(/^r:8 /, '') });
    passes(runOn(verse, chorus), 'the verse run on into the chorus');
    passes(runOn(chorus, verse), 'the chorus run on into the verse');
    // The same check on a chorus that passes alone but starts on the finger and string the verse ends on: the join is what is refused.
    const clash = Object.assign({}, chorus, { tab: chorus.tab.replace(/^r:8 i2\.1 m1\.2 t5\.0/, 'r:8 m1.2 i2.1 t5.0') });
    assert.notStrictEqual(clash.tab, chorus.tab);
    passes(clash, 'the changed chorus alone');
    refuses(runOn(verse, clash), 'measure 17, count 3, string 1 fret 2: the middle picks twice in a row');
    // What the tabs say of where they come from, and what they ask him to listen for and to check by hand.
    assert.strictEqual(verse.from, 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are read from the hymn’s four voices [12], moved from A♭ up to C.');
    assert.strictEqual(chorus.from, verse.from + ' Measure 16 has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory: one note of the thumb’s, then a pinch.');
    assert.match(named('tag-stock').from, /^A stock phrase, written from memory\./);
    assert.strictEqual(verse.ask, 'Listen for whether the song can still be heard through the roll. The little finger has the quick F that ends the pickup and measure 8, on the 4th string, and the quick D that ends measures 2 and 10, on the 2nd, both at fret 3, while the C chord stays down: check that reach. The D7 in measure 14 is the hymn’s, so check whether you want it. It has C, the 2nd string at fret 1, and F♯, the 4th string at fret 4: check that stretch too.');
    assert.deepStrictEqual([0, 8, 2, 10].map(m => { const n = bar(v, m).pop(); return noteName(n) + ' ' + n.s + '.' + n.f + ' under ' + chordOver(v, n); }), ['F 4.3 under C', 'F 4.3 under C', 'D 2.3 under C', 'D 2.3 under C']);
    assert.strictEqual(chorus.ask, 'Play it after the verse and listen for the join. The hand goes up to fret 5 in measure 1 while two open strings sound, and comes back in measures 2 and 14 while three do: check that it is time enough. In measure 13 the slide from fret 3 ends on the beat as the thumb picks the open 5th string, the same note: check that the two sound as one. No G chord is named here, because the hymn has one only on quick notes, a count at a time: say whether you want G in measure 14. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.');
    assert.deepStrictEqual(verse.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['F♯, the third of D7, in measure 14 only']);
    assert.deepStrictEqual(v.brk.notes.filter(n => noteName(n) === 'F♯').map(n => barNo(n) + ' ' + chordOver(v, n)), ['14 D7']);
});

test('fifth song break: its chords are the hymn’s four voices, moved from A♭ up to C, and the page’s table and what it says of the reading are that reading', () => {
    const [v, c] = circleParts(), STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, heard = {}, left = [];
    for (const p of [v, c]) {
        const voices = VOICES_1908[p.part].map(line => line.split(/[\s|]+/).flatMap(cell => {
            const [, name, flat, octave, len] = /^([A-G])(b?)(\d)(?::(\d+))?$/.exec(cell);
            return Array(Number(len || 1)).fill(12 * (Number(octave) + 1) + STEP[name] - (flat ? 1 : 0));
        }));
        // Thirty-two beats of four sixteenths, and a sixteenth is a count: the tab from its pickup to the middle of measure 16.
        assert.deepStrictEqual(voices.map(x => x.length), [128, 128, 128, 128], p.part + ': the four voices were not read whole');
        heard[p.part] = voices[0].map((_, k) => voices.map(x => x[k]));
        // The soprano is the tune of the melody tab, an octave above it less the two whole steps.
        assert.ok(heard[p.part].every((beat, k) => { const n = tuneAt(p, PICKUP + 2 * k); return T.pitch(n.s, n.f) === beat[0] + 4 - 12; }), p.part + ': the soprano is not the tune');
    }
    const is = (a, b) => a.every((midi, i) => midi === b[i]), allIn = (beat, x) => beat.every(midi => IN_AB[x].split(' ').map(pc).includes(midi % 12));
    // The chord of one sixteenth: the one that has every note sung. One whose own root is not sung is named only if it lasts a beat, and a
    // chord holds while the three lower voices stay on its notes, whatever the tune does over them. '' is a passing chord.
    const reading = {};
    for (const { part } of [v, c]) {
        const all = heard[part], out = reading[part] = [];
        all.forEach((beat, k) => {
            const fit = Object.keys(IN_AB).find(x => allIn(beat, x)), rooted = fit && beat.some(midi => midi % 12 === pc(IN_AB[fit].split(' ')[0])), was = out[k - 1];
            let from = k, to = k;
            while (from && is(all[from - 1], beat)) from--;
            while (to + 1 < all.length && is(all[to + 1], beat)) to++;
            out.push(fit && (rooted || to - from >= 3) ? fit : was && allIn(beat.slice(1), was) ? was : '');
        });
    }
    for (const p of [v, c]) reading[p.part].forEach((real, k) => {
        const at = { t: PICKUP + 2 * k }, name = chordOver(p, at);
        assert.ok(name in CIRCLE_TONES, p.id + ' names ' + name);
        if (upToC(real) !== name) left.push(inHymn(p, at) + ' count ' + (at.t % T.MEASURE / 2 + 1) + ' of 8: ' + (real ? upToC(real) : 'passing') + ' for ' + name);
    });
    assert.deepStrictEqual([v, c].map(p => named(p.id).chords), [[['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'D7', 'G', 'G'], [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'F', ['F', 'C'], 'C', 'C', 'C', 'C', 'C', 'C']]);
    // What is left out is this, each a count or two long, and the page lists it.
    assert.deepStrictEqual(left, ['verse pickup count 8 of 8: passing for C', 'verse 2 count 8 of 8: passing for C', 'verse 5 count 7 of 8: passing for F', 'verse 5 count 8 of 8: passing for F', 'verse 8 count 8 of 8: passing for C', 'verse 10 count 8 of 8: G for C',
        'chorus pickup count 8 of 8: passing for C', 'chorus 2 count 8 of 8: passing for C', 'chorus 5 count 7 of 8: passing for F', 'chorus 5 count 8 of 8: passing for F', 'chorus 10 count 8 of 8: G for C', 'chorus 12 count 8 of 8: G7 for C', 'chorus 14 count 8 of 8: G7 for C']);
    assert.match(SNG_HTML, /<li>Left out, by this page's choice, because each is over in a count or two: the passing chords, the G on the last count of measure 10 of both tabs, and the G7 on the last count of measures 12 and 14 of the chorus\. So the tab names no G chord in the chorus\.<\/li>/);
    assert.ok(!named(c.id).chords.flat().some(x => /^G/.test(x)));
    assert.deepStrictEqual(Object.keys(IN_AB).map(x => upToC(x) + ' for ' + x), ['C for A♭', 'F for D♭', 'G for E♭', 'G7 for E♭7', 'D7 for B♭7']);
    assert.match(SNG_HTML, /<li>The hymn names no chord\. These names are read from its four voices \[12\], which are in A♭\. The tab is in C, so each name is two whole steps higher: C for A♭, F for D♭, G for E♭, G7 for E♭7 and D7 for B♭7\. The lines below use the names in C\.<\/li>/);
    assert.match(SNG_HTML, /<li>A row is one measure of the hymn, which is two measures of the tab\. The dots part its beats, and the line in the last column parts the tab's two measures\. The words are the hymn's, from its first verse and its chorus, to show the place\.<\/li>/);
    // “The hymn's D7 is D, F♯ and C, with no A. The tab has the same three, under the tune's D and then its E.”
    const within = (part, m, from = 0, to = 8) => heard[part].slice(8 * m - 4 + from, 8 * m - 4 + to), inC = beats => sorted(new Set(beats.flat().map(midi => T.NAMES[(midi + 4) % 12])));
    assert.deepStrictEqual(inC(within('verse', 14).map(beat => beat.slice(1))), ['C', 'D', 'F♯']);
    assert.ok(!inC(within('verse', 14)).includes('A'));
    const bar14 = v.brk.notes.filter(n => barNo(n) === 14), tune14 = v.tune.notes.filter(n => barNo(n) === 14);
    assert.deepStrictEqual([tune14.map(noteName), sorted(new Set(bar14.filter(n => !tune14.some(x => x.t === n.t)).map(noteName)))], [['D', 'E'], ['C', 'D', 'F♯']]);
    assert.match(SNG_HTML, /<li>The hymn's D7 is D, F♯ and C, with no A\. The tab has the same three, under the tune's D and then its E\.<\/li>/);
    // “All through “in the sky, in the” the hymn's lowest note is G”: from count 3 of measure 12 to the end of 14, and neither side of it.
    const low = heard.chorus.map(beat => T.NAMES[(Math.min(...beat) + 4) % 12]), start = 8 * 12 - 4 + 4, stop = 8 * 15 - 4;
    assert.deepStrictEqual([low[start - 1], sorted(new Set(low.slice(start, stop))), low[stop], upToC('E♭')], ['C', ['G'], 'C', 'G']);
    assert.ok(halvesOf(c).slice(2 * 12 + 1, 2 * 15).every(x => x === 'C'));
    assert.deepStrictEqual(inC(within('chorus', 13)), ['E', 'G']);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. All through “in the sky, in the” the hymn's lowest note is G, E♭ as printed, and the tab names C there\. On the long “sky” the four voices have only G and E\.<\/li>/);
    // The table: the words over each measure of the hymn, what its voices have beat by beat, and what the tab names.
    const syllables = p => { const all = WORDS_1907[p.part].split(' '); assert.strictEqual(all.length, p.tune.notes.length, p.part); return all; };
    const words = (p, from, to) => {
        const all = syllables(p), here = p.tune.notes.map((n, i) => (barNo(n) >= from && barNo(n) <= to ? i : -1)).filter(i => i >= 0);
        // The hyphen of a word begun in the row above stays with the rest of it: alone on a phone's line it reads as a dash.
        return (/-$/.test(all[here[0] - 1] || '') ? '-&NoBreak;' : '') + here.map(i => all[i]).filter(x => x !== '~').join(' ').replace(/- /g, '');
    };
    const beatsOf = (p, from, to) => {
        const all = reading[p.part].slice(Math.max(0, 8 * from - 4), 8 * to + 4), out = [];
        for (let k = 0; k < all.length; k += 4) out.push(all.slice(k, k + 4).filter((x, i, four) => !i || x !== four[i - 1]).map(x => x || 'a passing chord').join(', then '));
        return out.join('&nbsp;· ');
    };
    // A line parts the tab's two measures, as in the first song's table. The measures are on two lines, which keeps the table narrow enough for a phone.
    const namedOver = (p, from, to) => named(p.id).chords.slice(from, to + 1).map(x => [].concat(x).filter(Boolean).join(', then ')).join(' | ');
    const row = (p, from, to) => [(p.part === 'verse' ? 'Verse' : 'Chorus') + (to ? ' ' + from + '<br>and ' + to : '<br>pickup'), words(p, from, to), beatsOf(p, from, to), namedOver(p, from, to)];
    assert.deepStrictEqual(table('circle-chords'), [v, c].flatMap(p => [row(p, 0, 0), ...[1, 3, 5, 7, 9, 11, 13, 15].map(m => row(p, m, m + 1))]));
    assert.match(SNG_HTML, /<caption>The chords of “Will the Circle Be Unbroken,” beat by beat, as the hymn's four voices have them<\/caption>\s*<thead><tr><th scope="col">Measure<\/th><th scope="col">Words<\/th><th scope="col">Hymn, in A♭<\/th><th scope="col">Tab, in C<\/th><\/tr><\/thead>/);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “Will the Circle Be Unbroken” were read by eye from the four voices on a scan of each of the two hymn books, which read the same\. \[12\] The quarter notes and shorter ones were measured on the 1908 page image too\. The reading was not checked at a piano\. The chord names are this page's: the hymn books write notes and name none\.<\/li>/);
    assert.match(SNG_HTML, /<li>The three breaks on “Will the Circle Be Unbroken” are this page's own\. So are keeping them to the length of the melody tabs, moving a quick D to the 2nd string in the first two, and leaving out the chords that last a count or two\. So are three choices in the rolled one: picking a held note again on count 1, its one hammer-on and its one slide\. So are four in the single-string one: keeping each beat on one string, the two runs, the rules for the other gaps, and the notes from outside the key\. So are four in the melodic one: the walks of three notes, the two runs, the fingers, and leaving out one of the two scale notes under a chord's own\. That last rule comes from counting notes, not from a source\. No banjo arrangement of the song was read or heard for any of the three\.<\/li>/);
});

// ---- The fifth song in single-string style ----------------------------------------

const CIRCLE_SINGLE = { verse: ['brk-circle-verse', 'brk-circle-verse-single'], chorus: ['brk-circle-chorus', 'brk-circle-chorus-single'] };
/** The two tabs played through, the chorus's pickup in the half measure the verse leaves: each note of the tune, the counts from it to the next one, and what the line plays in them. */
const circleGaps = (of = CIRCLE_SINGLE) => {
    const ps = circleParts(of), through = of => ps.flatMap((p, i) => p[of].notes.map(n => ({ p, n, t: n.t + 16 * T.MEASURE * i }))), tune = through('tune'), line = through('brk');
    return tune.map((x, i) => {
        const next = tune[i + 1];
        return { p: x.p, n: x.n, next: next && next.n, counts: next ? (next.t - x.t) / 2 : Infinity, line: line.filter(b => b.t >= x.t && (!next || b.t < next.t)) };
    });
};
/** The notes of a break beat by beat, and whether a beat is the thumb's and then the index's on one string, with at most a hammer-on between the two. */
const inBeats = id => Object.values(T.read(named(id)).notes.reduce((all, n) => { const k = Math.floor(n.t / 4); (all[k] = all[k] || []).push(n); return all; }, {}));
const oneString = ns => new Set(ns.map(n => n.s)).size === 1 && ns.every(n => n.by === { 0: 't', 1: 'h', 2: 'i' }[n.t % 4]);
const spelled = xs => xs.map(x => noteName(x.n || x)).join(' ');
/** One tab straight after another, its pickup in the half measure the first leaves: the last pick before the join and the first after it are a beat apart, or have another finger and another string. */
const circleJoins = (a, b) => { const end = a.filter(n => n.t === a[a.length - 1].t), gap = 16 * T.MEASURE + b[0].t - end[0].t; return gap >= 4 || end.every(n => n.by !== b[0].by && n.s !== b[0].s); };

test('fifth song, single string: every note of the two melody tabs is picked in it at its count and pitch, over the rolled break’s chords, and two of them change string', () => {
    const [v, c] = circleParts(CIRCLE_SINGLE), verse = named(v.id), chorus = named(c.id), sizes = [], moved = [], quick = [];
    for (const p of [v, c]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l), l.chords], ['single-string', 'break', 'C major', undefined, [], named(CIRCLE[p.part][1]).chords], p.id);
        for (const n of p.tune.notes) {
            const b = playedAs(p, n);
            assert.strictEqual((b || {}).by, n.t % 4 ? 'i' : 't', p.id + ': ' + noteName(n) + ' at ' + n.t);
            if (place(b) !== place(n)) moved.push(inHymn(p, n) + ' ' + noteName(n) + ' ' + place(n) + ' to ' + place(b));
            if (n.t % 4) quick.push(n.len);
        }
        // The melody tabs are the print’s [12], so the break is too. Held to the print itself as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.deepStrictEqual(print.filter(q => !sounded(p.id).some(b => b.t === q.t && b.midi === q.midi)), [], p.id);
        sizes.push([p.tune.notes.length, print.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[30, 30, 17, 17], [29, 29, 17, 17]]);
    assert.deepStrictEqual(moved, ['verse 2 D 1.0 to 2.3', 'verse 10 D 1.0 to 2.3', 'chorus pickup D 1.0 to 2.3', 'chorus 8 G 3.0 to 4.5', 'chorus 8 G 3.0 to 4.5', 'chorus 10 D 1.0 to 2.3']);
    // What the index has of the tune is its quick notes, which the verse's `ask` says.
    assert.deepStrictEqual(quick, Array(13).fill(2));
    assert.match(SNG_HTML, /<h2 id="circle-break-single-title">The fifth song in single-string style<\/h2>\s*<p class="small prose">“Will the Circle Be Unbroken” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-circle-verse-single"><\/div>\s*<div data-lick="brk-circle-chorus-single"><\/div>\s*<\/div>/);
    // What the tabs say of themselves.
    assert.strictEqual(verse.use, 'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the melody tab’s count and pitch. The quick D that ends measures 2 and 10 is on the 2nd string at fret 3, as in the rolled break, and every other note is where the melody tab has it. The thumb picks on the beats, and the index picks the same string between them. In measures 2, 7 and 10 an E♭ is hammered up to E inside one count. Measures 9 to 11 are measures 1 to 3 again.');
    assert.strictEqual(chorus.use, 'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Measures 2 and 14 are the verse’s 4, measures 6 and 7 are its 6 and 7, and measure 11 is its 3. Every note of the melody is picked, at the melody tab’s count and pitch, and two of them change string. The quick D in the pickup and in measure 10 is on the 2nd string, as in the verse. The G that ends measure 8, picked twice, is on the 4th string at fret 5.');
    assert.deepStrictEqual([2, 10].map(m => written(v.brk.notes.filter(n => barNo(n) === m).pop())), ['i2.3', 'i2.3']);
    assert.deepStrictEqual([2, 10].map(m => playedAs(circleParts()[0], v.tune.notes.filter(n => barNo(n) === m).pop())).map(place), ['2.3', '2.3']);
    // The measures that come back are those and no others.
    const bars = [v, c].map(p => named(p.id).tab.split(' | ')), same = (a, b) => a.flatMap((m, i) => b.flatMap((x, j) => (m === x && (a !== b || i < j) ? [i + ' is ' + j] : [])));
    assert.deepStrictEqual([same(bars[0], bars[0]), same(bars[1], bars[1]), same(bars[1], bars[0])], [['1 is 9', '2 is 10', '3 is 11'], ['2 is 14'], ['2 is 4', '6 is 6', '7 is 7', '11 is 3', '11 is 11', '14 is 4']]);
    // No measure of either tab is a measure of another tab, but for the last, which is the rolled break's.
    const others = new Set(LICKS.filter(l => l !== verse && l !== chorus).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(b => b.filter(m => others.has(m))), [[], [measure(CIRCLE.chorus[1], 16)]]);
});

test('fifth song, single string: each beat stays on one string, and what the page and its tabs say of the two hands is what they play', () => {
    const [v, c] = circleParts(CIRCLE_SINGLE), all = [v, c].flatMap(p => p.brk.notes.map(n => ({ p, n }))), bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m);
    assert.deepStrictEqual([v, c].map(p => inBeats(p.id).filter(ns => !oneString(ns)).map(ns => inHymn(p, ns[0]) + ' ' + ns.map(written).join('+'))), [[], ['chorus 16 m1.2+i2.1+t5.0']]);
    // The drill of that name is in the section the link goes to, and it keeps the same rule.
    assert.deepStrictEqual([named('ss-two-a-string').title, inBeats('ss-two-a-string').every(oneString)], ['Two notes a string', true]);
    assert.match(file('single-string/index.html'), /<section class="card" id="right-hand"(?:(?!<\/section>)[\s\S])*data-lick="ss-two-a-string"/);
    assert.match(SNG_HTML, /<li><b>Each beat stays on one string\.<\/b> The beats are <a href="\.\.\/single-string\/#right-hand">the thumb's<\/a>, and between them the index picks the string the thumb has just picked: the drill “Two notes a string” on that page, put to work\. So the string changes only from one beat to the next\. Two notes of the tune move for that, the quick D between C and E and the G that ends measure 8 of the chorus\. The rest are where the melody tab has them, and all are picked\.<\/li>/);
    // Frets 1 to 5 but for one note, which is the highest of the break too.
    const top = Math.max(...all.map(x => high(x.n)));
    assert.deepStrictEqual([all.filter(x => x.n.f > 5), all.filter(x => high(x.n) === top)].map(xs => xs.map(x => inHymn(x.p, x.n) + ' ' + noteName(x.n) + ' ' + place(x.n))), [['chorus 13 A 1.7'], ['chorus 13 A 1.7']]);
    // C's two places, by what it shares a beat with.
    const cs = [v, c].flatMap(p => inBeats(p.id).filter(oneString).flatMap(ns => ns.filter(n => noteName(n) === 'C').map(n => (ns.some(x => noteName(x) === 'A') ? 'with A ' : 'without A ') + place(n))));
    assert.deepStrictEqual(sorted(new Set(cs)), ['with A 3.5', 'without A 2.1']);
    const fromE = measure(v.id, 3).split(' ').slice(4).concat(measure(v.id, 4).split(' ').slice(0, 4)).map(x => x.slice(1));
    assert.deepStrictEqual(fromE, ['1.2', '1.0', '3.5', '3.2', '3.0', '3.2', '2.1', '2.3']);
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> stays at frets 1 to 5 but for the A in measure 13 of the chorus, the 1st string at fret 7\. In a beat with A, C is the 3rd string at fret 5, and in any other beat C is the 2nd string at fret 1\. In the run from E the hand goes up to fret 5 while the open 1st string sounds, and comes back while the open 3rd does\.<\/li>/);
    // What the tabs ask him to listen for and to check by hand.
    assert.strictEqual(named(v.id).ask, 'Listen for whether the song can still be heard through the line: the thumb has it on the beats, and the index has only its quick notes. Say whether you like three sounds: the E♭ hammered up to E in measures 2, 7 and 10, the F♯ that ends measure 6, and the half steps in measure 14, F♯ F E and then C C♯ D. Check two things by hand. In measures 2, 7 and 10 the 1st string goes straight from the hammer-on, fret 1 to fret 2, up to fret 5. In measure 5 the first six notes are at frets 1 to 5 on three strings, with no open string among them.');
    const jumps = p => p.brk.notes.flatMap((n, i, ns) => (ns.slice(i, i + 3).map(written).join(' ') === 't1.1 h1.2 i1.5' ? [barNo(n)] : []));
    assert.deepStrictEqual([jumps(v), jumps(c), noteName(bar(v, 6).pop()), spelled(bar(v, 14).slice(2).concat(bar(v, 15)[0]))], [[2, 7, 10], [7, 15], 'F♯', 'F♯ F E D C C♯ D']);
    const six = bar(v, 5).slice(0, 6);
    assert.deepStrictEqual([asc([...new Set(six.map(n => n.f))]), new Set(six.map(n => n.s)).size, bar(v, 5)[6].f], [[1, 2, 3, 5], 3, 0]);
    assert.strictEqual(named(c.id).ask, 'Play it after the verse and listen for the join. In measure 13 the line goes up to A, the 1st string at fret 7, the highest note of the break: say whether you like it there, and check that the hand gets up and back in time. In measure 8 G is the open 3rd string on count 2 and the 4th string at fret 5 on count 3: listen for whether the two sound alike. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.');
    assert.deepStrictEqual([4, 8].map(t => written(bar(c, 8).find(n => n.t % T.MEASURE === t))), ['t3.0', 't4.5']);
});

test('fifth song, single string: the way from one note of the tune to the next depends on the counts between them and how far the tune goes, as the page says', () => {
    const SCALE = T.SCALES['C major'], step = (midi, way) => nearest(midi, way, m => SCALE.includes(m % 12));
    const gapsHere = circleGaps(), inChord = x => CIRCLE_TONES[chordOver(x.p, x.n)].includes(noteName(x.n)), same = (a, b) => a.length === b.length && a.every((m, i) => m === b[i]);
    const kinds = { quick: [], one: [], three: [], third: [], again: [], step: [], root: [], long: [], none: [] };
    gapsHere.forEach((x, i, all) => {
        const at = x.line.map(b => high(b.n)), [own] = at, to = x.next && high(x.next), after = all[i + 2] && high(all[i + 2].n), way = Math.sign((to === own ? after : to) - own);
        const up = nearest(own, 1, m => CIRCLE_TONES[chordOver(x.p, x.n)].includes(T.NAMES[m % 12]));
        const kind = x.counts === 1 && same(at, [own]) ? 'quick'
            : x.counts === 2 && same(at, [own, step(own, 1)]) ? 'one'
            : x.counts === 3 && x.next.len === 2 && same(at, [own, step(own, -way), own]) ? 'three'
            : x.counts === 4 && to === step(step(own, way), way) && same(at, [own, step(own, -way), own, step(own, way)]) ? 'third'
            : x.counts === 4 && to === own && same(at, [own, step(own, 1), up, step(own, 1)]) ? 'again'
            : x.counts === 4 && to === step(own, way) && same(at, [own, to, to + 2 * way, to + way]) ? 'step'
            : x.counts === 6 && x.n.t % T.MEASURE === 0 && at[2] < own && noteName(x.line[2].n) === chordOver(x.p, x.line[2].n)[0] && at.slice(3).concat(to).every((m, k) => m > at[k + 2]) ? 'root'
            : x.counts >= 8 ? 'long' : 'none';
        kinds[kind].push(inHymn(x.p, x.n) + ' ' + spelled(x.line) + (x.next ? ' to ' + noteName(x.next) : ''));
    });
    assert.deepStrictEqual(Object.entries(kinds).map(([k, list]) => k + ' ' + list.length), ['quick 13', 'one 3', 'three 13', 'third 5', 'again 5', 'step 4', 'root 3', 'long 13', 'none 0']);
    // The move of three counts and a quick note, with the note the tune goes on to.
    const moves = gapsHere.flatMap((x, i, all) => (x.counts === 3 ? [inHymn(x.p, x.n) + ' ' + spelled(x.line) + ' ' + spelled(all[i + 1].line) + ' to ' + noteName(all[i + 2].n)] : []));
    assert.match(SNG_HTML, /<li><b>Learn one move first\.<\/b> Thirteen times the tune holds a note for three counts and then has a quick one\. The line plays the note, a step the other way, the note again, then the quick one: C&nbsp;B&nbsp;C&nbsp;D on the way up to E, E&nbsp;F&nbsp;E&nbsp;D on the way down to C\. The same move fills two beats where the tune goes a third up or down, as in measure 6 of both tabs, C&nbsp;D&nbsp;C&nbsp;B on the way to A\. Up to G it is frets 2&nbsp;0&nbsp;2&nbsp;3, on the 4th string in the pickup and measure 8 of the verse, on the 1st in measures 1 and 12 of the chorus\.<\/li>/);
    for (const x of ['verse 2 C B C D to E', 'verse 4 E F E D to C']) assert.ok(moves.includes(x), x + ' is not in ' + moves.join('; '));
    for (const x of ['verse 6 C D C B to A', 'chorus 6 C D C B to A']) assert.ok(kinds.third.includes(x), x + ' is not in ' + kinds.third.join('; '));
    const upToG = [];
    gapsHere.forEach((x, i, all) => {
        const four = x.counts === 3 ? x.line.concat(all[i + 1].line) : x.line, then = x.counts === 3 ? all[i + 2] : all[i + 1];
        if (spelled(four) === 'E D E F' && noteName(then.n) === 'G') upToG.push(inHymn(x.p, x.n) + ' ' + [...new Set(four.map(b => b.n.s))].join() + ': ' + four.map(b => b.n.f).join(' '));
    });
    assert.deepStrictEqual(upToG, ['verse pickup 4: 2 0 2 3', 'verse 8 4: 2 0 2 3', 'chorus 1 1: 2 0 2 3', 'chorus 12 1: 2 0 2 3']);
    // “After every note of two beats or more but the last”, and “every beat on the way has a note of the chord, or an E♭ hammered up to one”.
    const held = gapsHere.filter(x => x.counts >= 4), leaps = held.slice(0, -1).map(x => Math.abs(high(x.next) - high(x.line[x.line.length - 1].n)));
    assert.deepStrictEqual([held.length, held[held.length - 1].next, sorted(new Set(leaps))], [30, undefined, [1, 2]]);
    const onBeats = held.flatMap(x => x.line.slice(1)).filter(x => x.n.t % 4 === 0 && !inChord(x));
    assert.deepStrictEqual(onBeats.map(x => { const next = x.p.brk.notes[x.p.brk.notes.indexOf(x.n) + 1]; return inHymn(x.p, x.n) + ' ' + noteName(x.n) + ' ' + next.by + ' ' + noteName(next) + ' ' + inChord({ p: x.p, n: next }); }), ['verse 2 E♭ h E true', 'verse 7 E♭ h E true', 'verse 10 E♭ h E true', 'chorus 7 E♭ h E true', 'chorus 15 E♭ h E true']);
    assert.match(SNG_HTML, /<li><b>Aim for the next note\.<\/b> After every note of two beats or more but the last, the line comes into the tune's next note from a step or a half step away\. Every beat on the way has a note of the chord, or an E♭ hammered up to one\. The gap decides the rest:\s*<ul class="plain">\s*<li>One beat: the next note up the scale, E after D each time\.<\/li>\s*<li>Two beats to the same note: up to the next note of the chord and back\. G&nbsp;A&nbsp;C&nbsp;A, then G, in measure 1 of the verse\.<\/li>\s*<li>Two beats to a note a step away: through it to a whole step past, and back by half steps\. A&nbsp;G&nbsp;F&nbsp;F♯, then G, in measure 6 of both tabs\.<\/li>\s*<li>Three beats: on count 2 drop to the note the chord is named for, and climb\. F&nbsp;G&nbsp;A&nbsp;C, then D, in measure 5 of both tabs\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.deepStrictEqual(kinds.one.map(x => x.split(' ').slice(2, 4).join(' ')), ['D E', 'D E', 'D E']);
    assert.ok(kinds.again.includes('verse 1 G A C A to G'));
    for (const part of ['verse', 'chorus']) assert.ok(kinds.step.includes(part + ' 6 A G F F♯ to G'), part);
    assert.deepStrictEqual(kinds.root, ['verse 5 C D F G A C to D', 'verse 13 D E G A B C to D', 'chorus 5 A G F G A C to D']);
    // The notes from outside the key are in those moves and in the runs, where the tabs say.
    const outside = Object.values(CIRCLE_SINGLE).map(([, id]) => named(id).outside.map(o => T.NAMES[o.pc] + ', ' + o.why));
    assert.deepStrictEqual(outside, [['E♭, a half step under E and hammered up to it, in measures 2, 7 and 10', 'F♯, a half step under G at the end of measure 6, and the third of D7 in measure 14', 'C♯, a half step under D, at the end of measure 14 only'], ['E♭, a half step under E and hammered up to it, in measures 7 and 15', 'F♯, a half step under G, at the end of measure 6 only']]);
    const off = circleParts(CIRCLE_SINGLE).map(p => p.brk.notes.filter(n => !SCALE.includes(pcOf(n))).map(n => barNo(n) + ' ' + noteName(n)));
    assert.deepStrictEqual(off, [['2 E♭', '6 F♯', '7 E♭', '10 E♭', '14 F♯', '14 C♯'], ['6 F♯', '7 E♭', '15 E♭']]);
    assert.strictEqual(CIRCLE_TONES.D7[1], 'F♯');
});

test('fifth song, single string: two runs do for every long note over C, the other two are what the page says, and either verse runs on into either chorus and back', () => {
    const [v, c] = circleParts(CIRCLE_SINGLE), long = circleGaps().filter(x => x.counts >= 8), G_RUN = 'G A C D E♭ E G E D', E_RUN = 'E D C A G A C D', bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m);
    const line = long.map(x => [chordOver(x.p, x.n), inHymn(x.p, x.n) + ' count ' + (x.n.t % T.MEASURE / 4 + 1), spelled(x.line)]);
    assert.deepStrictEqual(line, [
        ['C', 'verse 1 count 3', G_RUN], ['C', 'verse 3 count 3', E_RUN], ['C', 'verse 7 count 1', G_RUN + ' C A G F'], ['C', 'verse 9 count 3', G_RUN], ['C', 'verse 11 count 3', E_RUN], ['G', 'verse 15 count 1', 'D E B C G A D E G A B'],
        ['C', 'chorus 1 count 3', 'G E C A G A C D'], ['C', 'chorus 3 count 3', 'E D C A G A C B'], ['C', 'chorus 7 count 1', G_RUN + ' C A G A'], ['F', 'chorus 9 count 3', 'C D A G F G A B'], ['C', 'chorus 11 count 3', E_RUN], ['C', 'chorus 13 count 1', 'G A G F ' + E_RUN],
        ['C', 'chorus 15 count 1', 'C D E♭ E G E D C B C E C G']
    ]);
    // Eleven over C, in five notes but for the E♭, and the same five as C's three tabs on the pentatonics page.
    const five = xs => sorted(new Set(xs.split(' ').filter(x => x !== 'E♭'))), there = id => sorted(new Set(T.read(named(id)).notes.map(noteName)));
    assert.strictEqual(line.filter(x => x[0] === 'C').length, 11);
    assert.deepStrictEqual([five(G_RUN), five(E_RUN), ...PLACE.C.map(there)], Array(5).fill(['A', 'C', 'D', 'E', 'G']));
    for (const id of PLACE.C) assert.ok(section('place').includes('data-lick="' + id + '"'), id);
    // On both runs' notes and strings: the pages' own two, each time the whole run comes.
    const places = x => x.line.map(b => written(b.n)).join(' ');
    assert.deepStrictEqual([...new Set(long.filter(x => spelled(x.line).startsWith(G_RUN)).map(x => places(x).split(' ').slice(0, 9).join(' ')))], ['t3.0 i3.2 t2.1 i2.3 t1.1 h1.2 i1.5 t1.2 i1.0']);
    assert.deepStrictEqual([...new Set(long.filter(x => spelled(x.line).endsWith(E_RUN)).map(x => places(x).split(' ').slice(-8).join(' ')))], ['t1.2 i1.0 t3.5 i3.2 t3.0 i3.2 t2.1 i2.3']);
    // Where a run ends on its D and nothing follows it, the tune goes on to C or to E, and it goes to both.
    const goesTo = long.filter(x => x.next && noteName(x.line[x.line.length - 1].n) === 'D').map(x => noteName(x.next));
    assert.deepStrictEqual([goesTo.length, sorted(new Set(goesTo))], [7, ['C', 'E']]);
    // “The start or the end of one is changed”: the run from E without its first two notes, the same run with another last note, and the run from G from its third note on.
    const has = at => long.find(x => inHymn(x.p, x.n) === at), wrong = has('chorus 3').line.slice(-1)[0].n;
    assert.ok(spelled(has('chorus 1').line).endsWith(E_RUN.slice(4)) && spelled(has('chorus 3').line).startsWith(E_RUN.slice(0, -2)) && spelled(has('chorus 15').line).startsWith(G_RUN.slice(4)));
    assert.deepStrictEqual([barNo(wrong), noteName(wrong)], [4, 'B']);
    // “The three G's of six beats have four more notes, in measure 8 of both tabs and measure 13 of the chorus.”
    const six = long.filter(x => x.n.len === 24 && noteName(x.n) === 'G');
    assert.deepStrictEqual(six.map(x => { const run = spelled(x.line).startsWith(G_RUN) ? x.line.slice(9) : x.line.slice(0, 4); return inHymn(x.p, run[0].n) + ' ' + run.length; }), ['verse 8 4', 'chorus 8 4', 'chorus 13 4']);
    assert.match(SNG_HTML, /<li><b>Two runs for the long notes over C\.<\/b> Eleven notes of the tune last four beats or more over the C chord\. Two runs of the five notes of C major pentatonic do for all of them:\s*<ul class="plain">\s*<li>From G: G&nbsp;A&nbsp;C&nbsp;D&nbsp;E&nbsp;G&nbsp;E&nbsp;D, with an E♭ hammered up to the first E, from count 3 of measure 1 in the verse\.<\/li>\s*<li>From E: E&nbsp;D&nbsp;C&nbsp;A&nbsp;G&nbsp;A&nbsp;C&nbsp;D, from count 3 of measure 3\.<\/li>\s*<li>Both end on D, a step from C and from E, so the tune can go to either\. In measures 1, 4 and 15 of the chorus the start or the end of one is changed to fit\.<\/li>\s*<li>The three G's of six beats have four more notes, in measure 8 of both tabs and measure 13 of the chorus\.<\/li>\s*<\/ul>\s*<\/li>/);
    // The other two: the open strings under the thumb with the next note of the scale after each, and the F chord under the thumb and back up.
    const d = has('verse 15').line.map(b => b.n), f = has('chorus 9').line.map(b => b.n), thumb = ns => ns.filter(n => n.by === 't'), SCALE = T.SCALES['C major'];
    assert.deepStrictEqual([thumb(d).slice(0, 4).map(place), thumb(d).slice(0, 4).map(noteName).join(' ')], [['1.0', '2.0', '3.0', '4.0'], 'D B G D']);
    for (let k = 0; k < 8; k += 2) assert.strictEqual(high(d[k + 1]), nearest(high(d[k]), 1, m => SCALE.includes(m % 12)), 'after ' + noteName(d[k]));
    assert.deepStrictEqual([thumb(f).slice(0, 3).map(noteName).join(' '), sorted(CIRCLE_TONES.F)], ['C A F', ['A', 'C', 'F']]);
    const climb = f.slice(4).concat(has('chorus 9').next);
    assert.ok(noteName(climb[0]) === 'F' && noteName(climb[climb.length - 1]) === 'C' && climb.slice(1).every((n, i) => high(n) > high(climb[i])));
    assert.match(SNG_HTML, /<li><b>The other two long notes\.<\/b> The D in measure 15 of the verse is over G, the open strings: the thumb goes down them, D&nbsp;B&nbsp;G&nbsp;D, and the index adds the next note up the scale on each\. The C on count 3 of measure 9 in the chorus is over F: the thumb goes down that chord, C&nbsp;A&nbsp;F, and the line climbs back to C\.<\/li>/);
    // Both runs are in the scale of G too.
    assert.ok(five(G_RUN).every(x => T.SCALES['G major'].includes(pc(x))));
    assert.match(SNG_HTML, /<li><b>Take it to another song\.<\/b> Both runs fit over any C chord, so they work in a song in G too\. <a href="\.\.\/pentatonics\/#place">The pentatonics page<\/a> has the same five notes at frets 7 to 10, once in each style\. For any other gap, ask how long it is and how far away the next note is\.<\/li>/);
    // The endings, and the joins: the last note before one and the first after it are a quarter note apart, or have another finger and another string.
    assert.deepStrictEqual([spelled(bar(v, 16)), noteName(c.brk.notes[0]), high(c.brk.notes[0]) - high(bar(v, 16).pop())], ['G A B', 'C', 1]);
    assert.strictEqual(measure(c.id, 16), measure(CIRCLE.chorus[1], 16));
    // “The pickup fills the rest that ends it”, and the rest that ends the chorus is where the verse's goes.
    for (const p of [v, c]) assert.match(named(p.id).tab, /^r:8 [\s\S]* r:8$/, p.id);
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The verse ends G&nbsp;A&nbsp;B, up to the C of the chorus's pickup, and the chorus ends on the rolled break's last measure\. Either verse can run on into either chorus and back, so you can change style at every pickup\.<\/li>/);
    const tabs = part => [CIRCLE, CIRCLE_SINGLE].map(of => T.read(named(of[part][1])).notes);
    for (const a of tabs('verse')) for (const b of tabs('chorus')) assert.deepStrictEqual([b[0].t, circleJoins(a, b), circleJoins(b, a)], [PICKUP, true, true]);
    // The same check on a first note that repeats the finger, or the string, that the rolled verse ends on.
    const [rolled] = tabs('verse'), first = tabs('chorus')[1][0];
    assert.deepStrictEqual([{ by: 'm' }, { s: 1 }].map(x => circleJoins(rolled, [Object.assign({}, first, x)])), [false, false]);
    // Where the two tabs say they come from. Only the ending is a stock phrase, and it says so.
    const [verse, chorus] = [v, c].map(p => named(p.id)), from = 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C.';
    assert.deepStrictEqual([verse.from, chorus.from], [from, from + ' Measure 16 is the rolled break’s too: it has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory.']);
    assert.doesNotMatch([verse.use, verse.from, verse.ask, chorus.use, chorus.ask].join(' '), /stock|from memory/);
});

// ---- The fifth song in melodic style ------------------------------------------------

const CIRCLE_MELODIC = { verse: ['brk-circle-verse', 'brk-circle-verse-melodic'], chorus: ['brk-circle-chorus', 'brk-circle-chorus-melodic'] };
/** The gaps of the tune from one note on a beat to the next one, a quick note of the tune counted into the gap it ends. */
const circleWalks = () => circleGaps(CIRCLE_MELODIC).flatMap((x, i, all) => {
    if (x.n.t % 4) return [];
    const quick = x.counts === 3 ? all[i + 1] : null;
    return [{ p: x.p, n: x.n, line: x.line.concat(quick ? quick.line : []).map(b => b.n), quick: quick && quick.n, next: quick ? quick.next : x.next, beats: (x.counts + (quick ? 1 : 0)) / 2 }];
});

test('fifth song, melodic: every note of the two melody tabs is picked in it at its count and pitch, over the rolled break’s chords, and the ones that move are the ones the page says', () => {
    const [v, c] = circleParts(CIRCLE_MELODIC), verse = named(v.id), chorus = named(c.id), moved = {}, sizes = [], bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m);
    for (const p of [v, c]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.beats, T.check(l), l.chords], ['melodic', 'break', 'C major', undefined, [], named(CIRCLE[p.part][1]).chords], p.id);
        for (const n of p.tune.notes) {
            const b = p.brk.notes.find(x => x.t === n.t && high(x) === high(n));
            assert.ok(b && 'tim'.includes(b.by), p.id + ': ' + noteName(n) + ' at ' + n.t + ' is not picked');
            if (place(b) !== place(n)) { const key = p.part + ' ' + noteName(n) + ' ' + place(n) + ' to ' + place(b); moved[key] = (moved[key] || 0) + 1; }
        }
        // The melody tabs are the print’s [12], so the break is too. Held to the print itself as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.deepStrictEqual(print.filter(q => !sounded(p.id).some(b => b.t === q.t && b.midi === q.midi)), [], p.id);
        sizes.push([p.tune.notes.length, print.length, p.tune.measures, p.brk.measures]);
    }
    assert.deepStrictEqual(sizes, [[30, 30, 17, 17], [29, 29, 17, 17]]);
    assert.deepStrictEqual(moved, { 'verse C 2.1 to 3.5': 6, 'verse E 1.2 to 2.5': 6, 'verse A 3.2 to 4.7': 1, 'chorus C 2.1 to 3.5': 7, 'chorus E 1.2 to 2.5': 7, 'chorus G 1.5 to 5.0': 2, 'chorus A 3.2 to 4.7': 3 });
    // Every note at one of those places moves, so none of them is left where it was, and the low E is not among them.
    const from = p => p.tune.notes.filter(n => ['2.1', '1.2', '3.2', '1.5'].includes(place(n))).length;
    assert.deepStrictEqual([from(v), from(c), v.tune.notes.filter(n => place(n) === '4.2').length, c.tune.notes.filter(n => place(n) === '4.2').length], [13, 19, 2, 0]);
    assert.match(SNG_HTML, /<h2 id="circle-break-melodic-title">The fifth song in melodic style<\/h2>\s*<p class="small prose">“Will the Circle Be Unbroken” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-circle-verse-melodic"><\/div>\s*<div data-lick="brk-circle-chorus-melodic"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>What moves\.<\/b> C is the 3rd string at fret 5 here, E is the 2nd string at fret 5, A is the 4th string at fret 7 and the high G is the open 5th string: the places <a href="\.\.\/breaks\/#c-and-d">the C scale on the page on building a break<\/a> has for them\. The rest of the tune, the low E included, stays where the melody tab has it\. All of it is picked\.<\/li>/);
    assert.match(BRK_HTML, /<section class="card" id="c-and-d"(?:(?!<\/section>)[\s\S])*data-lick="brk-c-scale"/);
    // What the tabs say of themselves.
    assert.strictEqual(verse.use, 'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the count and pitch the melody tab has. Every C and A of it and every high E is on the next lower string, and the rest is where the melody tab has it. No string is picked twice in a row but the 4th, in measure 8, with a pulled-off note in between. Measures 9 to 11 are measures 1 to 3 again, and measure 7 is measure 4.');
    assert.strictEqual(chorus.use, 'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Every note of the melody is picked, at the count and pitch the melody tab has. Every C, E and A of it is on the next lower string, and the high G is the open 5th string. Measures 6, 11 and 14 are the verse’s 6, 3 and 4.');
    const bars = [v, c].map(p => named(p.id).tab.split(' | ')), same = (a, b) => a.flatMap((m, i) => b.flatMap((x, j) => (m === x && (a !== b || i < j) ? [i + ' is ' + j] : [])));
    assert.deepStrictEqual([same(bars[0], bars[0]), same(bars[1], bars[1]), same(bars[1], bars[0])], [['1 is 9', '2 is 10', '3 is 11', '4 is 7'], [], ['6 is 6', '11 is 3', '11 is 11', '14 is 4', '14 is 7']]);
    // Where they say it comes from: the C scale's places, and what is not in that tab.
    const hymn = 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C. ';
    assert.strictEqual(verse.from, hymn + 'Away from the low notes in the pickup and measure 8, each note but the F♯ is where the C scale on the page on building a break has it. The F♯ is where the melodic page’s G scale has it. Measure 15 is “Down to G and back” on that page. The G F E D that ends the verse, with the C that starts the chorus, is the end of “The seventh that leans on C” there.');
    assert.strictEqual(chorus.from, hymn + 'Before the last measure each note is where the C scale on the page on building a break has it, but for the A in measure 13, which is an octave above that scale’s. Measure 15 is the first measure of that scale. Measure 16 is the rolled break’s: it has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory.');
    const scale = T.read(named('brk-c-scale')).notes, known = new Set(scale.map(place)), strange = (p, but) => p.brk.notes.filter(n => !known.has(place(n)) && !but(n)).map(n => inHymn(p, n) + ' ' + noteName(n) + ' ' + place(n));
    assert.deepStrictEqual([strange(v, n => barNo(n) === 0 || (barNo(n) === 8 && n.t % T.MEASURE >= 4)), strange(c, n => barNo(n) === 16)], [['verse 14 F♯ 1.4'], ['chorus 13 A 1.7']]);
    assert.ok(picks('mel-scale-g').some(n => place(n) === '1.4'));
    assert.strictEqual(T.pitch(1, 7) - Math.max(...scale.filter(n => noteName(n) === 'A').map(high)), 12);
    assert.deepStrictEqual([measure(v.id, 15), measure(c.id, 15), measure(c.id, 16)], [measure('mel-fill-g-dip', 0), measure('brk-c-scale', 0), measure(CIRCLE.chorus[1], 16)]);
    assert.deepStrictEqual(['mel-fill-g-dip', 'mel-to-c-seventh'].map(id => named(id).title), ['Down to G and back', 'The seventh that leans on C']);
    const lean = T.read(named('mel-to-c-seventh')).notes.map(written).slice(4, 9);
    assert.deepStrictEqual([bar(v, 16).concat(c.brk.notes[0]).map(written), spelled(bar(v, 16).concat(c.brk.notes[0]))], [lean, 'G F E D C']);
    // No other measure of either tab is a measure of another tab.
    const others = new Set(LICKS.filter(l => l !== verse && l !== chorus).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(b => b.flatMap((m, i) => (others.has(m) ? [i] : []))), [[15], [15, 16]]);
    // One note from outside the key, and only the verse has it.
    assert.deepStrictEqual([verse.outside, chorus.outside], [[{ pc: 6, why: 'the third of D7, in measure 14 only' }], undefined]);
    assert.deepStrictEqual([v, c].map(p => p.brk.notes.filter(n => !T.SCALES['C major'].includes(pcOf(n))).map(n => barNo(n) + ' ' + noteName(n) + ' ' + chordOver(p, n))), [['14 F♯ D7'], []]);
});

test('fifth song, melodic: three scale notes that walk into the next note fill twenty of its 27 gaps of two beats, and the page says what fills the others', () => {
    const SCALE = T.SCALES['C major'], all = circleWalks(), of = beats => all.filter(x => x.beats === beats), says = x => inHymn(x.p, x.n) + ' ' + spelled(x.line), kinds = { walk: [], again: [], quick: [], low: [], none: [] }, into = {};
    // A note's place in the scale, counted in its steps. The F♯ over D7 counts as the F it is raised from.
    const rung = n => { let k = 0; for (let m = 40; m <= high(n); m++) if (SCALE.includes(m % 12)) k++; return k; };
    for (const x of of(2)) {
        const way = x.line.slice(1).concat(x.next), steps = way.slice(1).map((n, i) => rung(n) - rung(way[i]));
        assert.strictEqual(x.line.length, 4, says(x));
        // By step and all one way, or down from B to G with the A left out.
        const kind = steps.every((s, i) => s === Math.sign(steps[0]) || (s === -2 && steps[0] === -1 && spelled(way.slice(i, i + 2)) === 'B G')) ? 'walk'
            : high(x.next) === high(x.n) && spelled(x.line) === 'E F G F' ? 'again'
            : x.quick && high(x.quick) === high(x.n) && noteName(x.line[1]) === 'E' && place(x.line[2]) === '5.0' ? 'quick'
            : place(x.n) === '4.2' ? 'low' : 'none';
        kinds[kind].push(says(x));
        if (kind === 'walk') { const to = (high(x.next) === 67 ? 'high ' : high(x.next) === 55 ? 'low ' : '') + noteName(x.next) + (high(x.line[3]) > high(x.next) ? ' from above' : ' from below') + ' over ' + chordOver(x.p, x.n); (into[to] = into[to] || new Set()).add(spelled(x.line.slice(1))); }
    }
    assert.deepStrictEqual([of(2).length, ...Object.values(kinds).map(k => k.length)], [27, 20, 3, 2, 2, 0]);
    assert.deepStrictEqual(Object.fromEntries(Object.entries(into).map(([to, set]) => [to, [...set].join(', ')])), {
        'low G from above over C': 'D C B', 'E from below over C': 'B C D', 'C from above over C': 'F E D', 'A from above over F': 'D C B', 'low G from above over F': 'D C B',
        'E from below over D7': 'B C D', 'D from above over D7': 'G F♯ E', 'high G from below over C': 'D E F', 'A from above over C': 'D C B', 'C from below over F': 'G A B' });
    assert.match(SNG_HTML, /<li><b>Walk into the next note\.<\/b> Two beats are four notes: the tune's own, then three notes of the scale that lead into its next one, the way <a href="\.\.\/melodic\/#kickoffs">the melodic page's kickoffs<\/a> lead into a tune\. A quick note of the tune is the last of the three\. Twenty of the 27 gaps of two beats are filled like this:\s*<ul class="plain">\s*<li>Into C: F&nbsp;E&nbsp;D from above, G&nbsp;A&nbsp;B from below\.<\/li>\s*<li>Into E: B&nbsp;C&nbsp;D\. Into the high G: D&nbsp;E&nbsp;F\.<\/li>\s*<li>Into A or the low G: D&nbsp;C&nbsp;B\.<\/li>\s*<li>Into D, over D7: G&nbsp;F♯&nbsp;E\.<\/li>\s*<\/ul>\s*<\/li>/);
    const quick = all.filter(x => x.quick);
    assert.deepStrictEqual([quick.length, quick.filter(x => x.line.length !== 4 || x.line[3].t !== x.quick.t || high(x.line[3]) !== high(x.quick))], [13, []]);
    // The melodic page's kickoffs: three notes, then the landing.
    const kicks = MEL.filter(l => l.job === 'kickoff');
    assert.deepStrictEqual([kicks.length, kicks.filter(l => T.read(l).notes.filter(n => n.t < T.MEASURE).length !== 3)], [4, []]);
    // The gaps that are not walks, and those of one beat and of three.
    assert.match(SNG_HTML, /<li><b>The other gaps\.<\/b>\s*<ul class="plain">\s*<li>One beat: E after the tune's D, each time\.<\/li>\s*<li>Two beats from E to E: up to the high G and back, E&nbsp;F&nbsp;G&nbsp;F\.<\/li>\s*<li>Two beats that end on the same note, played quickly: E and the high G in between, in measure 12 of the verse and 8 of the chorus\.<\/li>\s*<li>Three beats to a D: on count 3 the note the chord is named for, then E\. F&nbsp;E in measure 5 of both tabs, G&nbsp;E in measure 13 of the verse\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.deepStrictEqual([kinds.again, kinds.quick, kinds.low], [['verse 3 E F G F', 'verse 11 E F G F', 'chorus 11 E F G F'], ['verse 12 C E G C', 'chorus 8 G E G G'], ['verse pickup E A G F', 'verse 8 E A G F']]);
    assert.ok(of(2).filter(x => spelled(x.line) === 'E F G F').every(x => place(x.line[2]) === '5.0'));
    assert.deepStrictEqual(of(1).map(says), ['verse 5 D E', 'verse 13 D E', 'chorus 5 D E']);
    assert.deepStrictEqual(of(3).map(x => { const on3 = x.line.findIndex(n => n.t % T.MEASURE === 8); return [inHymn(x.p, x.n), spelled(x.line.slice(on3)), chordOver(x.p, x.line[on3]), noteName(x.next)].join(' '); }), ['verse 5 F E F D', 'verse 13 G E G D', 'chorus 5 F E F D']);
    // Every note of the tune on a beat is the start of a gap that has been counted, or of a longer one.
    assert.deepStrictEqual([all.length, all.filter(x => x.beats > 3).map(x => x.beats)], [46, [4, 4, 6, 4, 4, 6, 4, 4, 6, 4, 4, 6, Infinity]]);
});

test('fifth song, melodic: with one of the two scale notes under a chord’s own left out every second note is in the chord, and every beat of the line is, but where the tune is not', () => {
    const [v, c] = circleParts(CIRCLE_MELODIC), from = (key, root) => { const s = asc(T.SCALES[key]), i = s.indexOf(pc(root)); return s.slice(i).concat(s.slice(0, i)); };
    assert.match(SNG_HTML, /<li><b>Leave one note out\.<\/b> Go up the C scale from a G on a beat, and the beats have G, B, D and F, which is not a C chord\. Leave out the A or the B, and they have G, C, E and G\. Every second note is now in the chord, so the line can turn round anywhere and stay in it on the beats\. That is why D&nbsp;C&nbsp;B goes straight to G\. For any major or minor chord, of the two scale notes just under the one it is named for, play one and skip the other\. In a song in G that is E or F♯ under G, A or B under C, and B or C under D\.<\/li>/);
    // Up the C scale from the open 3rd string, two notes to a beat, with one note of it left out or none.
    const beats = out => { const up = []; for (let m = T.pitch(3, 0); up.length < 7; m++) if (T.SCALES['C major'].includes(m % 12) && T.NAMES[m % 12] !== out) up.push(T.NAMES[m % 12]); return up.filter((_, i) => i % 2 === 0).join(' '); };
    assert.deepStrictEqual([beats(''), beats('A'), beats('B')], ['G B D F', 'G C E G', 'G C E G']);
    // Every major and minor chord of the two keys: from its own note up, with either of the two notes under that one left out, it is every second note, all the way round.
    let chords = 0;
    for (const [key, roots] of [['C major', 'C D E F G A'], ['G major', 'G A B C D E']]) for (const root of roots.split(' ')) {
        const up = from(key, root), chord = [up[0], up[2], up[4]], size = chord.map(x => (x - up[0] + 12) % 12);
        assert.ok((size[1] === 3 || size[1] === 4) && size[2] === 7, root + ' in ' + key);
        for (const gone of [5, 6]) { const six = up.filter((_, i) => i !== gone); assert.deepStrictEqual([six.length, six.filter((_, i) => i % 2 === 0)], [6, chord], root + ' in ' + key); }
        chords++;
    }
    assert.strictEqual(chords, 12);
    assert.deepStrictEqual(['G', 'C', 'D'].map(root => from('G major', root).slice(5).map(x => T.NAMES[x]).join(' or ')), ['E or F♯', 'A or B', 'B or C']);
    // The line: the beats that are not in the chord.
    const inChord = (p, n) => CIRCLE_TONES[chordOver(p, n)].includes(noteName(n)), off = p => p.brk.notes.filter(n => n.t % 4 === 0 && !inChord(p, n)).map(n => inHymn(p, n) + ' ' + noteName(n) + ' over ' + chordOver(p, n) + (p.tune.notes.some(x => x.t === n.t) ? ', the tune’s' : ''));
    assert.deepStrictEqual([off(v), off(c)], [['verse 5 D over F, the tune’s', 'verse 14 E over D7, the tune’s', 'verse 16 E over G'], ['chorus 5 D over F, the tune’s']]);
});

test('fifth song, melodic: its two runs come nine times, are where the page says, and can follow each other round and round', () => {
    const [v, c] = circleParts(CIRCLE_MELODIC), RUN = 'G B C D E F E D', ARCH = 'E F G F E D C B', found = { [RUN]: [], [ARCH]: [] };
    for (const p of [v, c]) p.brk.notes.forEach((n, i, ns) => { const list = found[spelled(ns.slice(i, i + 8))]; if (list) list.push(inHymn(p, n) + ' count ' + (n.t % T.MEASURE / 4 + 1) + ' to ' + noteName(ns[i + 8])); });
    assert.deepStrictEqual(found, { [RUN]: ['verse 1 count 3 to C', 'verse 4 count 1 to C', 'verse 7 count 1 to C', 'verse 9 count 3 to C', 'chorus 14 count 1 to C'], [ARCH]: ['verse 3 count 1 to G', 'verse 11 count 1 to C', 'chorus 7 count 3 to G', 'chorus 11 count 1 to G'] });
    assert.match(SNG_HTML, /<li><b>Learn two runs first\.<\/b> A longer note takes two walks: aim for a note of the chord on the way\. These two come nine times in the 32 measures:\s*<ul class="plain">\s*<li>G&nbsp;B&nbsp;C&nbsp;D&nbsp;E&nbsp;F&nbsp;E&nbsp;D, then C: a walk into E and a walk into C\. It is measure 4 of the verse\.<\/li>\s*<li>E&nbsp;F&nbsp;G&nbsp;F&nbsp;E&nbsp;D&nbsp;C&nbsp;B, then G or C: up to the high G and back, and a walk down\. It is measure 3 of the verse\.<\/li>\s*<li>Play one after the other, round and round, over a C chord\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.strictEqual(v.brk.measures - 1 + c.brk.measures - 1, 32);
    const [run, arch] = [4, 3].map(m => measure(v.id, m)), over = (...bars) => ({ style: 'melodic', scale: 'C major', chords: bars.map(() => 'C'), tab: bars.join(' | ') });
    passes(over(run, arch, run, arch), 'the two runs one after the other');
    // The same check on the second run straight after itself: the index would pick the 2nd string twice.
    refuses(over(arch, arch), 'string 2 is picked twice in a row');
    // “Over a C chord”: every beat of both is in it.
    assert.deepStrictEqual(sorted(new Set(T.read(over(run, arch)).notes.filter(n => n.t % 4 === 0).map(noteName))), ['C', 'E', 'G']);
    assert.strictEqual(T.read(over(arch)).notes[2].s, 5);
});

test('fifth song, melodic: what it says of its two hands, its endings and running on is what it plays, and its tabs ask about what is in the line', () => {
    const [v, c] = circleParts(CIRCLE_MELODIC), verse = named(v.id), chorus = named(c.id), both = [v, c], bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m), last = n => barNo(n) === 16;
    // The low E and F of the tune, and what goes between them.
    assert.match(SNG_HTML, /<li><b>The low E and F<\/b> are both on the 4th string, and there is <a href="\.\.\/melodic\/#scale">no lower string<\/a> to take one of them\. So an A goes between them, pulled off to the open G, and both are picked\.<\/li>/);
    const low = both.flatMap(p => p.tune.notes.filter(n => n.s === 4).map(n => inHymn(p, n) + ' ' + noteName(n))), between = v.brk.notes.flatMap((n, i, ns) => (place(n) === '4.2' ? [inHymn(v, n) + ' ' + ns.slice(i, i + 4).map(x => written(x) + ' ' + noteName(x)).join(', ')] : []));
    assert.deepStrictEqual([low, between], [['verse pickup E', 'verse pickup F', 'verse 8 E', 'verse 8 F'], ['verse pickup t4.2 E, i3.2 A, p3.0 G, t4.3 F', 'verse 8 t4.2 E, i3.2 A, p3.0 G, t4.3 F']]);
    // The picking hand.
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b> Each finger has the strings it has in <a href="#song-break-melodic">the first song's melodic break<\/a>\. Before the last measure a finger picks twice in a row only once, in measure 8 of the verse: the thumb has G and then E on the 4th string, and the F between them is pulled off\.<\/li>/);
    const hands = list => [1, 2, 3, 4, 5].map(s => [...new Set(list.filter(n => n.s === s && !last(n)).map(n => n.by))].sort().join(''));
    assert.deepStrictEqual([hands(both.flatMap(p => picks(p.id))), hands(picks(RRM))], Array(2).fill(['m', 'i', 'it', 't', 't']));
    const twice = both.flatMap(p => picks(p.id).map((y, i, all) => [all[i - 1], y]).filter(([x, y]) => x && !last(y) && (x.by === y.by || x.s === y.s)).map(([x, y]) => inHymn(p, y) + ' ' + p.brk.notes.filter(z => z.t >= x.t && z.t <= y.t).map(z => written(z) + ' ' + noteName(z)).join(', ')));
    assert.deepStrictEqual(twice, ['verse 8 t4.5 G, p4.3 F, t4.2 E']);
    // The fretting hand: three notes under three fingers, and the seven other places it goes to.
    assert.match(SNG_HTML, /<li><b>The fretting hand\.<\/b> Keep the index over F, the 1st string at fret 3, the middle finger over C, the 3rd string at fret 5, and the ring finger over E, the 2nd string at fret 5: 120 of the 141 notes the hand frets\. The little finger has the A at fret 7, with an open string before it and after it each time\. The index goes up a fret for the F♯\. On the low notes A follows E at the same fret, 2: the index frets both, moving over in time\. The ring finger has F and the little finger G\. This is this page's suggestion: <a href="\.\.\/melodic\/#right-hand">the melodic page's fingers<\/a> have the index on C and the middle finger on E\.<\/li>/);
    const fretted = both.flatMap(p => p.brk.notes.filter(n => n.f).map(n => ({ p, n }))), rest = fretted.filter(x => !['1.3', '3.5', '2.5'].includes(place(x.n)));
    assert.deepStrictEqual([fretted.length, fretted.length - rest.length], [141, 120]);
    assert.deepStrictEqual(sorted(new Set(rest.filter(x => !last(x.n)).map(x => noteName(x.n) + ' ' + place(x.n)))), ['A 1.7', 'A 3.2', 'A 4.7', 'E 4.2', 'F 4.3', 'F♯ 1.4', 'G 4.5']);
    const up = rest.filter(x => x.n.f === 7).map(({ p, n }) => { const i = p.brk.notes.indexOf(n); return [p.brk.notes[i - 1].f, noteName(n), p.brk.notes[i + 1].f].join(' '); });
    assert.deepStrictEqual([up.length, sorted(new Set(up))], [9, ['0 A 0']]);
    assert.match(file('melodic/index.html'), /the ring finger for A, the 4th string at fret 7; the index for C, the 3rd string at fret 5; the middle for E, the 2nd string at fret 5; and the index for F♯, the 1st string at fret 4\./);
    // The endings, and the joins: into and out of all three styles, and with the picking rules over the join itself where both sides have the same ones.
    assert.match(SNG_HTML, /<li><b>The endings\.<\/b> The verse ends G&nbsp;F&nbsp;E&nbsp;D, a walk into the C of the chorus's pickup, and the chorus ends on the measure the other two breaks end on\. Any of the three verses can run on into any of the three choruses and back\.<\/li>/);
    assert.deepStrictEqual([spelled(bar(v, 16)), noteName(c.brk.notes[0]), new Set([CIRCLE, CIRCLE_SINGLE, CIRCLE_MELODIC].map(of => measure(of.chorus[1], 16))).size], ['G F E D', 'C', 1]);
    const ways = [CIRCLE, CIRCLE_SINGLE, CIRCLE_MELODIC], tabs = part => ways.map(of => T.read(named(of[part][1])).notes);
    for (const p of both) assert.match(named(p.id).tab, /^r:8 [\s\S]* r:8$/, p.id);
    for (const a of tabs('verse')) for (const b of tabs('chorus')) assert.deepStrictEqual([circleJoins(a, b), circleJoins(b, a)], [true, true]);
    const runsOn = (x, y) => Object.assign({}, x, { style: 'melodic', scale: 'C major', outside: [{ pc: 6, why: 'the verse has it' }], chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:8$/, '') + ' ' + y.tab.replace(/^r:8 /, '') }), picked = part => [CIRCLE, CIRCLE_MELODIC].map(of => named(of[part][1]));
    for (const x of picked('verse')) for (const y of picked('chorus')) for (const l of [runsOn(x, y), runsOn(y, x)]) passes(l, x.id + ' and ' + y.id);
    // The same check on a chorus that would open on the string and finger the verse ends on.
    refuses(runsOn(verse, Object.assign({}, chorus, { tab: chorus.tab.replace('r:8 t3.5 i2.0 t3.5 m1.0', 'r:8 m1.0 i2.0 t3.5 m1.0') })), 'string 1 is picked twice in a row');
    assert.match(SNG_HTML, /<li><b>Take it to another song\.<\/b> Find the note the tune has on each count 1 and count 3\. Walk into each one by three notes of the scale\. Where the tune has no new note there, walk into a note of the chord instead\.<\/li>/);
    // What the tabs ask him to listen for and to check by hand.
    assert.strictEqual(verse.ask, 'Listen for whether the song can still be heard through the line. Every G of the tune in measures 1, 7 and 9 is cut short a beat later, by a C on the same string. Say whether the pulled-off notes are as loud as the rest: G in the pickup, F and G in measure 8. Say whether you like two sounds: the F♯ on count 4 of measure 14, and the E over the G chord on count 2 of measure 16. Check the low notes by hand: E and A come one straight after the other at fret 2, on two strings.');
    const gs = v.tune.notes.filter(n => noteName(n) === 'G').map(n => barNo(n) + ' ' + v.brk.notes.filter(x => x.t > n.t && x.s === n.s).slice(0, 1).map(x => noteName(x) + ' after ' + (x.t - n.t)).join());
    assert.deepStrictEqual(gs, ['1 C after 4', '1 C after 4', '7 C after 4', '9 C after 4', '9 C after 4']);
    assert.deepStrictEqual(both.map(p => p.brk.notes.filter(n => !'tim'.includes(n.by)).map(n => n.by + ' ' + noteName(n) + ' ' + barNo(n))), [['p G 0', 'p F 8', 'p G 8'], []]);
    assert.deepStrictEqual([[14, 12], [16, 4]].map(([m, t]) => bar(v, m).filter(n => n.t % T.MEASURE === t).map(n => noteName(n) + ' over ' + chordOver(v, n)).join()), ['F♯ over D7', 'E over G']);
    assert.strictEqual(chorus.ask, 'Play it after the verse and listen for the join. In measure 8 the high G sounds between two low ones of the tune: say whether you can still hear the tune there. In measure 13 the line goes up to A, the 1st string at fret 7, with the open 5th string before it and after it: check that the hand gets there and back in time. At the end it goes from fret 5 down to frets 1 and 2 while the open 1st string sounds. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.');
    const eight = bar(c, 8).slice(4), top = bar(c, 13).slice(0, 3);
    assert.deepStrictEqual([eight.map(n => noteName(n) + ' ' + place(n)), eight.filter(n => c.tune.notes.some(x => x.t === n.t)).map(place)], [['G 3.0', 'E 2.5', 'G 5.0', 'G 3.0'], ['3.0', '3.0']]);
    assert.deepStrictEqual([top.map(place), bar(c, 15).slice(-2).concat(bar(c, 16)).map(place)], [['5.0', '1.7', '5.0'], ['2.5', '1.0', '2.1', '1.2', '2.1', '5.0']]);
    // Only the ending is a stock phrase, and `from` says so.
    assert.doesNotMatch([verse.use, verse.from, verse.ask, chorus.use, chorus.ask].join(' '), /stock|from memory/);
});

// ---- A break on a fiddle tune -----------------------------------------------------

const DREAM = { first: ['brk-devils-dream-a', 'brk-devils-dream-a-break'], second: ['brk-devils-dream-b', 'brk-devils-dream-b-break'] };
// The left hand of the piano part of “The Devil’s Dream” in the book of 1918 [14], as it was read off the scan: an eighth note of the print
// at a time, every note it has, and ‘r’ where it rests. The print is in 2/4, so an eighth note is a beat of the tab. In A, as printed.
// The right hand plays the tune. Nothing here is from memory or from a recording.
const LEFT_HAND_1918 = {
    first: 'A2+C#3+E3+A3 A3+C#4+E4 E3 A3+C#4+E4 | A3 C#4+E4 E3 C#4+E4 | G#3 D4+E4 E3 D4+E4 | G#3 D4+E4 E3 D4+E4 | A3 C#4+E4 E3 C#4+E4 | A3 C#4+E4 C#3 E3+A3 | D3 F#3+B3 E3+A3+C#4 E3+B3+D4 | A2 E3+A3+C#4 E3+A3+C#4 r',
    second: 'A3 C#4+E4 E3 C#4+E4 | A3 C#4+E4 C#3 E3+A3 | D3 F#3+B3+D4 D3 F#3+B3+D4 | D3 F#3+B3+D4 E3 G#3+B3+D4 | A2+E3 A3+C#4 E3 A3+C#4 | A3 C#4+E4 C#3 E3+A3 | D3 F#3+B3 E3+A3+C#4 E3+B3+D4 | A2 E3+A3+C#4 E3+A3+C#4 r'
};
// The chords that hand makes, the note each is named for first. In A, as printed.
const IN_A = { A: 'A C♯ E', Bm: 'B D F♯', E7: 'E G♯ B D' };
/** A chord or a note moved from A down to G: a whole step. */
const downToG = c => c.replace(/^[A-G]♯?/, root => T.NAMES[(pc(root) + 10) % 12]);
const DREAM_TONES = Object.fromEntries(Object.entries(IN_A).map(([chord, notes]) => [downToG(chord), notes.split(' ').map(downToG)]));
/** The two parts, each with a pickup measure before the print's first. */
const dreamParts = () => parts(DREAM).map(p => Object.assign(p, { lead: 1 }));
/** The break's note that is the tune's: same count and same pitch, whatever its string. */
const samePitch = (p, n) => p.brk.notes.find(b => b.t === n.t && T.pitch(b.s, b.f) === T.pitch(n.s, n.f));
/** Where a note is: "first 3 count 2.5" is the first part's measure 3, half a beat after its beat 2. */
const onCount = (p, n) => p.part + ' ' + (barNo(n) + 1 - p.lead || 'pickup') + ' count ' + (n.t % T.MEASURE / 4 + 1);
/** One section of the songs page, for a line that two of them have. */
const sectionOf = id => new RegExp('<section class="card" id="' + id + '"[\\s\\S]*?</section>').exec(SNG_HTML)[0];
/** Each half measure from measure 1 on: its name, the tune's notes in it and the break's. */
const halfBars = p => Array.from({ length: 16 }, (_, h) => {
    const at = h + 2 * p.lead, inside = n => Math.floor(n.t / 8) === at;
    return { at: p.part + ' ' + ((h >> 1) + 1) + (h % 2 ? ' second half' : ' first half'), tune: p.tune.notes.filter(inside), brk: p.brk.notes.filter(inside), chord: halvesOf(p)[at] };
});

test('fiddle tune break: 108 of the tune’s 120 notes are in it, every one on a beat among them, and the twelve that give way are the ones the page says', () => {
    const [a, b] = dreamParts(), first = named(a.id), second = named(b.id), kept = [], changed = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.outside, T.check(l)], ['scruggs', 'break', 'G major', undefined, []], p.id);
        assert.deepStrictEqual([p.tune.notes.length, p.tune.measures, p.brk.measures], [60, 9, 9], p.id);
        kept.push(p.tune.notes.filter(n => samePitch(p, n)).length);
        for (const n of p.tune.notes) if (!samePitch(p, n)) {
            const got = p.brk.notes.filter(x => x.t === n.t), next = p.brk.notes.find(x => x.t > n.t);
            assert.strictEqual(got.length, 1, onCount(p, n));
            assert.ok(DREAM_TONES[chordOver(p, n)].includes(noteName(got[0])), onCount(p, n) + ' is not a note of the chord');
            changed.push({ at: onCount(p, n), was: noteName(n), is: written(got[0]) + ' ' + noteName(got[0]), offBeat: n.t % 4 === 2, usual: n.s >= 3 ? 't' : n.s === 2 ? 'i' : 'm', next: next.by + ' ' + noteName(next) });
        }
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.strictEqual(print.filter(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)).length, kept[kept.length - 1], p.id);
        // “A note on every count until its last measure”, and in the break until the rest at the end.
        assert.deepStrictEqual(p.tune.notes.map(n => n.t), [12, ...Array.from({ length: 56 }, (_, i) => 16 + 2 * i), 128, 132, 136], p.tuneId);
        assert.deepStrictEqual([...new Set(p.brk.notes.map(n => n.t))], Array.from({ length: 63 }, (_, i) => 12 + 2 * i), p.id);
    }
    assert.deepStrictEqual(kept, [52, 56]);
    assert.ok(changed.length === 12 && changed.every(c => c.offBeat), 'a note on a beat is not the tune’s');
    assert.match(SNG_HTML, /<li><b>The tune is the roll\.<\/b> The songs above leave gaps, and a roll fills them\. This tune has a note on every count until its last measure, so the roll is made of its own notes: 108 of its 120 are here, and every one that falls on a beat is among them\.<\/li>/);
    // Six E's over the D7, and six that would have had one finger pick twice in a row: the finger that has the tune's string has the next note too.
    const [es, rest] = [changed.filter(c => c.was === 'E'), changed.filter(c => c.was !== 'E')];
    assert.deepStrictEqual(es.map(c => c.at + ' ' + c.is), [3, 3, 3, 3, 4, 4].map((m, i) => 'first ' + m + ' count ' + (i % 4 + 1.5) + ' m1.0 D'));
    assert.deepStrictEqual(rest.map(c => [c.at, c.was, c.is, c.next]), [
        ['first 7 count 2.5', 'C', 't3.2 A', 'i B'], ['first 7 count 4.5', 'G', 'm1.0 D', 't D'],
        ['second 2 count 2.5', 'D', 'i2.0 B', 'm E'], ['second 6 count 2.5', 'D', 'i2.0 B', 'm E'],
        ['second 7 count 2.5', 'C', 't3.2 A', 'i B'], ['second 7 count 4.5', 'G', 'm1.0 D', 't D']]);
    for (const c of rest) assert.strictEqual(c.usual, c.next[0], c.at);
    assert.match(SNG_HTML, /<li><b>Twelve notes give way,<\/b> all of them between beats, and each to a note of the chord\. Six are those E's\. Each of the other six would have one finger picking twice in a row: the middle on D and then E in measures 2 and 6 of the second part, the index on C and then B in measure 7 of both, and the thumb on the G that ends measure 7 of both and then the D after it\.<\/li>/);
    // What the two tabs say of themselves.
    const bars = [first, second].map(l => l.tab.split(' | ')), clean = m => ![...changed].some(c => c.at.startsWith('second ' + m + ' '));
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab, with a note on every count until the rest at the end, where the next pickup goes. Every note of the tune that falls on a beat is here at its own pitch. Eight of its 60 notes are changed, all of them between beats. The high G is the open 5th string every time, so nothing is fretted above fret 4. Measures 5 and 6 are measures 1 and 2 again.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. Measures 1, 3, 4 and 5 are the tune note for note, and 1 and 5 are all open strings. Four of the tune’s 60 notes are changed, all of them between beats, in measures 2, 6 and 7. Measures 7 and 8 are the first part’s.');
    assert.deepStrictEqual(bars.map(x => [x[5] === x[1], x[6] === x[2]]), [[true, true], [true, true]]);
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].filter(m => bars[0][m] === bars[1][m]), [7, 8]);
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].filter(clean), [1, 3, 4, 5]);
    for (const m of [1, 5]) assert.ok(b.brk.notes.filter(n => barNo(n) === m).every(n => n.f === 0), 'measure ' + m);
    assert.ok(T.read(second).notes.filter(n => [2, 3, 4, 6, 7].includes(barNo(n))).some(n => n.f));
    // Every high G of the tune is the open 5th string, the thumb's, and no note of either tab is above fret 4.
    for (const p of [a, b]) {
        const high = p.tune.notes.filter(n => T.pitch(n.s, n.f) === T.pitch(5, 0));
        assert.deepStrictEqual([high.length, [...new Set(high.map(n => written(samePitch(p, n))))], Math.max(...p.brk.notes.map(n => n.f))], [p === a ? 13 : 1, ['t5.0'], 4], p.part);
    }
    // No measure of either tab is a measure of another tab on any page, but for the two that the melodic break has as they are.
    const others = new Set(LICKS.filter(l => l !== first && l !== second).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(x => x.flatMap((m, i) => (others.has(m) ? [i] : []))), [[], [1, 5]]);
});

test('fiddle tune break: the hand patterns, the pull-offs and the two chords over one tune are where the page says', () => {
    const [a, b] = dreamParts(), all = [a, b].flatMap(halfBars), hand = h => h.brk.map(n => n.by).join(''), names = h => h.tune.map(noteName).join(' '), spots = h => h.brk.map(place).join(' ');
    const bar = m => all.filter(h => h.at.startsWith(m)), roll = id => picks(id).map(n => n.by).join('');
    // Broken chords: index, middle, thumb, middle.
    const broken = all.filter(h => hand(h) === 'imtm');
    assert.deepStrictEqual(broken.map(h => h.at), ['first 3 first half', 'first 3 second half', 'first 4 first half', 'second 1 first half', 'second 1 second half', 'second 3 first half', 'second 3 second half', 'second 4 first half', 'second 5 first half', 'second 5 second half']);
    assert.ok(roll('roll-foggy-mountain').startsWith('imtm'));
    assert.deepStrictEqual([...new Set(broken.map(names))], ['C E A E', 'B D G D']);
    assert.match(SNG_HTML, /<li><b>Broken chords\.<\/b> Where the tune goes back and forth over a chord, the hand goes index, middle, thumb, middle, the way the Foggy Mountain roll on <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a> starts\. That is measures 1, 3 and 5 of the second part, measure 3 of the first, and the first half of measure 4 of both\.<\/li>/);
    // The high G: six times in the first part, never in the second, under the alternating thumb roll begun on its third note.
    const down = all.filter(h => names(h) === 'G F♯ G D'), alternating = roll('roll-alternating-thumb');
    assert.deepStrictEqual(down.map(h => h.at), ['first 1 first half', 'first 1 second half', 'first 2 first half', 'first 5 first half', 'first 5 second half', 'first 6 first half']);
    for (const h of down) assert.deepStrictEqual([hand(h), spots(h)], ['tmti', '5.0 1.4 5.0 2.3'], h.at);
    assert.strictEqual(alternating.slice(2) + alternating.slice(0, 2), 'tmti'.repeat(2));
    assert.deepStrictEqual([...new Set(a.tune.notes.filter(n => T.pitch(n.s, n.f) === T.pitch(5, 0)).map(place))], ['1.5']);
    assert.match(SNG_HTML, /<li><b>The high G is the open 5th string\.<\/b> Six times in the first part the tune goes G, F♯, G, D\. The left hand holds F♯, the 1st string at fret 4, and D, the 2nd string at fret 3, and the right hand goes thumb, middle, thumb, index: the alternating thumb roll, begun on its third note\. The melody tab has that G on the 1st string at fret 5\.<\/li>/);
    assert.match(file('scruggs/index.html'), /<section class="card" id="rolls"[\s\S]*?data-lick="roll-alternating-thumb"[\s\S]*?<\/section>/);
    // Steps down.
    for (const m of ['first 2', 'first 6', 'second 2', 'second 6']) { const h = bar(m)[1]; assert.deepStrictEqual([names(h), hand(h), spots(h)], ['E D C B', 'mpip', '1.2 1.0 2.1 2.0'], m); }
    const three = bar('second 4')[1];
    assert.deepStrictEqual([names(three), hand(three), spots(three)], ['G F♯ E D', 'tmpp', '5.0 1.4 1.2 1.0']);
    assert.match(SNG_HTML, /<li><b>Steps down are pull-offs\.<\/b> In measures 2 and 6 of both parts the tune comes down E, D, C, B: pick E, pull off to D, pick C, pull off to B\. In measure 4 of the second part one stroke of the middle finger makes three notes, F♯, E and D\. Pull-offs are on <a href="\.\.\/scruggs\/#left-hand">the Scruggs page<\/a>\.<\/li>/);
    assert.match(file('scruggs/index.html'), /<section class="card" id="left-hand"[\s\S]*?data-lick="move-pull"[\s\S]*?<\/section>/);
    assert.ok(T.read(named('move-pull')).notes.some(n => n.by === 'p'));
    // The same four notes of the tune, D7 under them in one part and Am in the other.
    const shared = part => [...bar(part + ' 3'), bar(part + ' 4')[0]];
    for (const [part, chord, played] of [['first', 'D7', 'C D A D'], ['second', 'Am', 'C E A E']]) for (const h of shared(part)) {
        assert.deepStrictEqual([names(h), h.chord, h.brk.map(noteName).join(' '), h.brk[0].s + '.' + h.brk[0].f, h.brk[2].s + '.' + h.brk[2].f], ['C E A E', chord, played, '2.1', '3.2'], h.at);
        assert.deepStrictEqual([1, 3].map(i => place(h.brk[i])), part === 'first' ? ['1.0', '1.0'] : ['1.2', '1.2'], h.at);
    }
    assert.notStrictEqual(names(bar('first 4')[1]), 'C E A E');
    assert.deepStrictEqual(['D7', 'Am'].map(c => DREAM_TONES[c].includes('E')), [false, true]);
    assert.match(SNG_HTML, /<li><b>The same notes over two chords\.<\/b> Both parts have C, E, A, E through measure 3 and into measure 4\. The piano has D7 under them in the first part and Am in the second\. \[14\] The left hand holds C, the 2nd string at fret 1, and A, the 3rd string at fret 2, for both\. Am has the tune's E, the 1st string at fret 2\. D7 has no E, so there the middle finger plays the open 1st string, D\.<\/li>/);
    // Every note that is not the tune's is in the chord named over it. The pickups' own have no chord over them, and are in the G that comes next.
    for (const p of [a, b]) for (const n of p.brk.notes) {
        const mine = p.tune.notes.find(x => x.t === n.t);
        if (mine && samePitch(p, mine) === n) continue;
        assert.ok(DREAM_TONES[chordOver(p, n) || 'G'].includes(noteName(n)), onCount(p, n) + ', ' + noteName(n) + ' under ' + chordOver(p, n));
    }
});

test('fiddle tune break: either part can follow either, and what the two tabs ask is what they play', () => {
    const [a, b] = dreamParts(), first = named(a.id), second = named(b.id), PICK = 'tim';
    // “Both parts end D, G, G with the thumb, the last G in a pinch, and leave count 4 for the next pickup.”
    for (const p of [a, b]) {
        const last = p.brk.notes.filter(n => barNo(n) === 8), thumb = last.filter(n => n.by === 't'), rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([thumb.map(n => n.t % T.MEASURE / 4 + 1), thumb.map(noteName).join(' '), last.filter(n => n.t === thumb[2].t).map(written).sort()], [[1, 2, 3], 'D G G', ['m1.0', 't3.0']], p.part);
        assert.deepStrictEqual([[rest.t % T.MEASURE, rest.len], p.brk.notes[0].t], [[12, 4], 12], p.part);
        assert.strictEqual(written(p.brk.notes[0]), 'm1.0', p.part);
    }
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> Both parts end D, G, G with the thumb, the last G in a pinch, and leave count 4 for the next pickup\. So either part can follow either, and each can be played twice\.<\/li>/);
    // What it comes to for another tune. The beats, the rolls, the pull-offs and the notes that give way are checked in the two tests above.
    assert.match(SNG_HTML, /<li><b>Take it to another fast tune\.<\/b> Keep the note on every beat\. Between beats, roll where the tune goes back and forth over a chord, pull off where it steps down, and where one finger would have to pick twice in a row, play a note of the chord instead\.<\/li>/);
    // Played on into each other, the pickup in the beat the other leaves, all four joins still pass every rule.
    const runOn = (x, y) => Object.assign({}, first, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') });
    for (const [x, y] of [[first, first], [first, second], [second, second], [second, first]]) {
        const both = runOn(x, y);
        assert.strictEqual(T.read(both).measures, 17);
        passes(both, x.id + ' run on into ' + y.id);
    }
    // The same check on an ending that passes alone but pinches a count late: the join is what is refused.
    const late = Object.assign({}, first, { tab: first.tab.replace('i2.0 m1.0+t3.0:4 r:4', 'i2.0 r m1.0+t3.0 r:4') });
    assert.notStrictEqual(late.tab, first.tab);
    passes(late, 'the late ending alone');
    refuses(runOn(late, second), 'measure 9, count 4, string 1 fret 0: the middle picks twice in a row');
    // What they say of where they come from.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that print [14], moved from A down to G.');
    assert.strictEqual(second.from, first.from);
    // “The F♯ rings on against the open 5th string, a half step above it.” “Three notes on a beat are slurred and not picked.”
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard. In measures 3 and 4 the middle finger has the open 1st string, for the D7, where the tune has E: play measure 3 of the second part in place of measure 3 here, and say which you would rather have. In measure 1 the F♯ rings on against the open 5th string, a half step above it: say whether you like that, or lift the finger as the thumb picks. Three notes on a beat are slurred and not picked: E on count 4 of measure 4, and D on count 2 and A on count 4 of measure 7. Check that they are as loud as the rest.');
    assert.strictEqual(T.pitch(5, 0) - T.pitch(1, 4), 1);
    const slurred = p => p.brk.notes.filter(n => !PICK.includes(n.by)), onBeat = p => slurred(p).filter(n => n.t % 4 === 0).map(n => noteName(n) + ' ' + onCount(p, n));
    assert.deepStrictEqual([onBeat(a), onBeat(b)], ['first', 'second'].map(part => ['E ' + part + ' 4 count 4', 'D ' + part + ' 7 count 2', 'A ' + part + ' 7 count 4']));
    // The measure he is asked to try in place of the other fits there.
    const swapped = first.tab.split(' | ');
    swapped[3] = measure(second.id, 3);
    passes(Object.assign({}, first, { tab: swapped.join(' | '), chords: first.chords.map((c, m) => (m === 3 ? 'Am' : c)) }), 'the first part with the second part’s measure 3');
    // “One stroke of the middle finger makes three notes”, “the note before the E is B where the tune has D”, “the Am in measures 3, 4 and 7”.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. In measure 4 one stroke of the middle finger makes three notes, F♯, E and D: check that the D is loud enough. In measures 2 and 6 the note before the E is B where the tune has D: say whether you miss the D. The Am in measures 3, 4 and 7 is the piano’s, so check whether you want it. The four notes the print accents, on count 3 of measures 2, 4 and 6 and the first of measure 8, are all picked: lean on them.');
    assert.deepStrictEqual(second.chords.map((c, m) => ([].concat(c).includes('Am') ? m : 0)).filter(Boolean), [3, 4, 7]);
    for (const [m, at] of [[2, 8], [4, 8], [6, 8], [8, 0]]) {
        const n = b.tune.notes.find(x => x.t === m * T.MEASURE + at), it = samePitch(b, n);
        assert.ok(it && PICK.includes(it.by), 'the accent in measure ' + m + ' is not picked');
    }
    // The two tabs have one hammer-on each and the rest of the slurs are pull-offs. What the page says is its own is checked with the next break.
    assert.deepStrictEqual([a, b].map(p => slurred(p).map(n => n.by).join('')), ['pppppph', 'ppppppph']);
});

test('fiddle tune break: its chords are the left hand of the 1918 piano part, moved from A down to G, and the page’s table and what it says of the reading are that reading', () => {
    const [a, b] = dreamParts(), rows = [['Each pickup', 'no chord', 'none']], left = [], thin = [], low = [], rests = [];
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, inG = midi => T.NAMES[(midi + 10) % 12];
    const midiOf = x => { const [, name, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(x); return 12 * (Number(octave) + 1) + STEP[name] + (sharp ? 1 : 0); };
    /** The one chord that has all these notes, or nothing where two chords do or none does. */
    const only = notes => { const fit = Object.keys(IN_A).filter(x => notes.every(midi => IN_A[x].split(' ').map(pc).includes(midi % 12))); return fit.length === 1 ? fit[0] : ''; };
    for (const p of [a, b]) {
        const chords = named(p.id).chords, title = p.part[0].toUpperCase() + p.part.slice(1);
        const read = LEFT_HAND_1918[p.part].split(' | ').map(bar => bar.split(' ').map(cell => (cell === 'r' ? [] : cell.split('+').map(midiOf))));
        assert.deepStrictEqual(read.map(bar => bar.length), Array(8).fill(4), p.part + ': the left hand was not read whole');
        assert.deepStrictEqual([chords.length, chords[0]], [9, ''], p.id);
        read.forEach((bar, k) => {
            // A beat of the print is two of its eighth notes and half a measure of the tab. One chord names the whole beat if it has all its
            // notes, and if none does, each eighth note is named by itself.
            const beats = [bar.slice(0, 2), bar.slice(2)].map(two => {
                const whole = two.every(notes => notes.length) && only(two.flat());
                return whole ? [{ chord: whole, notes: two.flat() }] : two.map(notes => ({ chord: only(notes), notes }));
            });
            const names = beats.map(spans => downToG(spans[0].chord)), entry = chords[k + 1], at = p.part + ' ' + (k + 1);
            assert.deepStrictEqual(entry, names[0] === names[1] ? names[0] : names, at);
            beats.forEach((spans, half) => spans.forEach(({ chord, notes }, i) => {
                const when = at + ' count ' + (2 * half + 1 + i), name = downToG(chord);
                if (!notes.length) { rests.push(when); return; }
                assert.ok(chord, when + ' has a chord with no name');
                if (i) left.push(name + ', ' + when); else low.push([name, when, inG(Math.min(...notes))]);
                const lacks = DREAM_TONES[name].filter(n => !notes.map(inG).includes(n));
                if (name === 'D7' && lacks.length) thin.push(when + ' no ' + lacks.join(' and no '));
            }));
            rows.push([title + ' ' + (k + 1), beats.map(spans => spans.map(x => (x.notes.length ? x.chord : 'no chord')).join(', then ')).join('&nbsp;· '), [].concat(entry).join(', then ')]);
        });
    }
    assert.deepStrictEqual([a, b].map(p => named(p.id).chords), [['', 'G', 'G', 'D7', 'D7', 'G', 'G', ['Am', 'G'], 'G'], ['', 'G', 'G', 'Am', ['Am', 'D7'], 'G', 'G', ['Am', 'G'], 'G']]);
    assert.deepStrictEqual(table('dream-chords'), rows);
    assert.strictEqual(rows.length, 1 + 8 + 8);
    assert.match(SNG_HTML, /<caption>The chords of “Devil's Dream,” measure by measure, as the piano part has them<\/caption>\s*<thead><tr><th scope="col">Measure<\/th><th scope="col">Piano part, in A<\/th><th scope="col">Named, in G<\/th><\/tr><\/thead>/);
    // The tab is a whole step under the print, less an octave, and one of the print's beats, four of its sixteenth notes, is half a measure.
    for (const p of [a, b]) assert.deepStrictEqual([(SONGS[p.tuneId].move + 24) % 12, 4 * SONGS[p.tuneId].unit], [10, T.MEASURE / 2], p.tuneId);
    assert.deepStrictEqual(Object.keys(IN_A).map(x => downToG(x) + ' for ' + x), ['G for A', 'Am for Bm', 'D7 for E7']);
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the left hand of its piano part \[14\], because the right hand plays the tune\. The print is in A and the tab in G, so each name is a whole step lower: G for A, Am for Bm and D7 for E7\. The lines below use the names in G\.<\/li>/);
    assert.match(sectionOf('dream-break'), /<li>“First” and “Second” are the tune's two parts\. One beat of the print is half a measure of the tab, and the dot parts the two\.<\/li>/);
    // The one chord left out, and what the break plays there.
    assert.deepStrictEqual([left, rests], [['D7, first 7 count 4', 'D7, second 7 count 4'], ['first 8 count 4', 'second 8 count 4']]);
    for (const p of [a, b]) assert.deepStrictEqual(p.brk.notes.filter(n => barNo(n) === 7 && n.t % T.MEASURE >= 12).map(noteName), ['A', 'D'], p.part);
    assert.ok(['A', 'D'].every(n => DREAM_TONES.D7.includes(n)));
    assert.match(SNG_HTML, /<li>The tab names one chord for half a measure, so the D7 on count 4 of measure 7 of both parts is left out\. This break plays A and D there, which are both in it\.<\/li>/);
    // The notes the left hand's D7 is short of. The one in measure 4 of the second part has all four.
    assert.deepStrictEqual(thin, ['first 3 count 1 no A', 'first 3 count 3 no F♯ and no A', 'first 4 count 1 no A', 'first 4 count 3 no F♯ and no A', 'first 7 count 4 no F♯', 'second 7 count 4 no F♯']);
    for (const m of [3, 4]) assert.ok(a.tune.notes.some(n => barNo(n) === m && noteName(n) === 'A'), 'measure ' + m);
    assert.match(SNG_HTML, /<li>In measures 3 and 4 of the first part the left hand's D7 has no A, which the tune has\. On count 4 of measure 7 it has no F♯\.<\/li>/);
    // “Under the Am the lowest note is C, and under the G on count 3 of measure 7 it is D.”
    assert.deepStrictEqual([...new Set(low.filter(x => x[0] === 'Am').map(x => x[2]))], ['C']);
    assert.deepStrictEqual(low.filter(x => / 7 count 3$/.test(x[1])).map(x => [x[0], x[2]]), [['G', 'D'], ['G', 'D']]);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. Under the Am the lowest note is C, and under the G on count 3 of measure 7 it is D\.<\/li>/);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “Devil's Dream” were read by eye from the left hand of the piano part on one scan of the 1918 book, on enlarged images, and most of its notes were measured on the page image too\. \[14\] The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
});

// ---- The fiddle tune in single-string style ---------------------------------------

const DREAM_SINGLE = { first: ['brk-devils-dream-a', 'brk-devils-dream-a-single'], second: ['brk-devils-dream-b', 'brk-devils-dream-b-single'] };
const singleParts = () => parts(DREAM_SINGLE).map(p => Object.assign(p, { lead: 1 }));
/** The notes that start a string: the one before is on another. */
const stringStarts = ns => ns.filter((n, i) => i && n.s !== ns[i - 1].s);
/** Whether the hand has a pitch on the string the thumb has just picked: open, or inside four frets with the thumb's note, or in the first four frets if that note is open. */
const underHand = (thumb, midi) => { const f = midi - T.pitch(thumb.s, 0); return f === 0 || (f > 0 && (thumb.f ? Math.abs(f - thumb.f) < 4 : f < 5)); };

test('fiddle tune, single string: 101 of the tune’s 120 notes are in it, every one on a beat among them, over the rolled break’s chords, and the nineteen that change are the ones it says', () => {
    const [a, b] = singleParts(), first = named(a.id), second = named(b.id), kept = [], changed = [], added = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l), l.chords], ['single-string', 'break', 'G major', [], named(DREAM[p.part][1]).chords], p.id);
        assert.deepStrictEqual(l.outside.map(o => T.NAMES[o.pc] + ', ' + o.why), ['C♯, a half step between C and D, in measure 7 only', 'B♭, a half step between B and A, in measure 7 only'], p.id);
        // A note on every count to the end, the thumb's on the beats and the index's between: nothing slurred and nothing pinched.
        assert.deepStrictEqual(p.brk.notes.map(n => [n.t, n.by]), Array.from({ length: 63 }, (_, i) => [12 + 2 * i, i % 2 ? 'i' : 't']), p.id);
        for (const n of p.tune.notes) {
            const got = p.brk.notes.find(x => x.t === n.t), same = high(got) === high(n);
            if (same) kept.push(n); else changed.push(onCount(p, n) + ' ' + noteName(n) + ' to ' + noteName(got));
            assert.ok(same || n.t % 4 === 2, onCount(p, n) + ' is a beat, and not the tune’s note');
        }
        added.push(...p.brk.notes.filter(n => !p.tune.notes.some(x => x.t === n.t)).map(n => onCount(p, n) + ' ' + noteName(n)));
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.strictEqual(print.filter(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)).length, { first: 52, second: 49 }[p.part], p.id);
    }
    assert.deepStrictEqual([a.tune.notes.length + b.tune.notes.length, kept.length, kept.filter(n => n.t % 4 === 0).length], [120, 101, 64]);
    assert.deepStrictEqual(changed, [
        'first 3 count 1.5 E to B', 'first 3 count 2.5 E to B', 'first 3 count 3.5 E to B', 'first 3 count 4.5 E to B', 'first 4 count 1.5 E to B', 'first 5 count 2.5 D to A', 'first 7 count 1.5 E to C♯', 'first 7 count 3.5 G to B♭',
        'second 1 count 2.5 D to A', 'second 1 count 4.5 D to A', 'second 3 count 1.5 E to D', 'second 3 count 2.5 E to B', 'second 3 count 3.5 E to D', 'second 3 count 4.5 E to B', 'second 4 count 1.5 E to D', 'second 5 count 2.5 D to A', 'second 5 count 4.5 D to A', 'second 7 count 1.5 E to C♯', 'second 7 count 3.5 G to B♭']);
    assert.deepStrictEqual(added, ['first pickup count 4.5 F♯', 'first 8 count 1.5 F♯', 'first 8 count 2.5 F♯', 'second pickup count 4.5 C', 'second 8 count 1.5 F♯', 'second 8 count 2.5 F♯']);
    assert.match(SNG_HTML, /<h2 id="dream-break-single-title">The fiddle tune in single-string style<\/h2>\s*<p class="small prose">“Devil's Dream” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-devils-dream-a-single"><\/div>\s*<div data-lick="brk-devils-dream-b-single"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The melody tabs are this style already\.<\/b> They have the tune note for note, the thumb on the beats and the index between\. Learn those first\. This break keeps 101 of the tune's 120 notes, every one on a beat among them, and most of the others change so that the line can stay on one string\.<\/li>/);
    // “The melody tabs are this style already”: every note of them picked, the thumb on the beats and the index between.
    for (const p of [a, b]) assert.ok(named(p.tuneId).style === 'single-string' && p.tune.notes.every(n => n.by === (n.t % 4 ? 'i' : 't')), p.tuneId);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. Every note is picked. Measures 1, 2 and 6 are the melody tab’s, note for note, and measure 5 is measure 1 with an A, the highest note of the break, in place of one D. Eight of the tune’s 60 notes are changed, all of them between beats. The line changes string only six times.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. Every note is picked. Eleven of the tune’s 60 notes are changed, all of them between beats. Measures 5 and 6 are measures 1 and 2 again, and measures 7 and 8 are the first part’s.');
    const bars = [first, second].map(l => l.tab.split(' | ')), tuneBars = [a, b].map(p => named(p.tuneId).tab.split(' | '));
    assert.deepStrictEqual([bars[0].flatMap((m, i) => (m === tuneBars[0][i] ? [i] : [])), bars[0][5], bars[0][5].replace('i1.7', 'i1.0')], [[1, 2, 6], 't1.5 i1.4 t1.5 i1.7 t1.5 i1.4 t1.5 i1.0', bars[0][1]]);
    const top = Math.max(...[a, b].flatMap(p => p.brk.notes.map(high)));
    assert.deepStrictEqual([a, b].flatMap(p => p.brk.notes.filter(n => high(n) === top).map(n => onCount(p, n) + ' ' + noteName(n) + ' ' + written(n))), ['first 5 count 2.5 A i1.7']);
    assert.deepStrictEqual([bars[1][5] === bars[1][1], bars[1][6] === bars[1][2], [1, 2, 3, 4, 5, 6, 7, 8].filter(m => bars[0][m] === bars[1][m])], [true, true, [7, 8]]);
    // “One for each measure of the melody tab”, and the second's pickup fills the rest that ends the first.
    assert.deepStrictEqual([a, b].map(p => [p.tune.measures, p.brk.measures, /^r:12 [\s\S]* r:4$/.test(named(p.id).tab)]), Array(2).fill([9, 9, true]));
    // No measure of either tab is a measure of another tab on any page, but for the three that are the melody tab's.
    const others = new Set(LICKS.filter(l => l !== first && l !== second).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(x => x.flatMap((m, i) => (others.has(m) ? [i] : []))), [[1, 2, 6], []]);
});

test('fiddle tune, single string: each part is the drill it names, and what the index plays between beats depends on where the tune’s own note is, as the page says', () => {
    const [a, b] = singleParts(), bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m), strings = (p, m) => [...new Set(bar(p, m).map(n => n.s))].join(), SCALE = T.SCALES['G major'];
    // The two drills are in the section the link goes to: one stays on a string, and the other has a beat on each, the thumb leading.
    for (const [id, title] of [['ss-one-string', 'One string'], ['ss-two-a-string', 'Two notes a string']]) {
        assert.strictEqual(named(id).title, title);
        assert.match(file('single-string/index.html'), new RegExp('<section class="card" id="right-hand"(?:(?!</section>)[\\s\\S])*data-lick="' + id + '"'));
    }
    assert.deepStrictEqual([stringStarts(T.read(named('ss-one-string')).notes).length, inBeats('ss-two-a-string').every(oneString)], [0, true]);
    // First part: whole measures on one string.
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].filter(m => strings(a, m).length === 1).map(m => m + ' on ' + strings(a, m)), ['1 on 1', '3 on 3', '5 on 1', '8 on 4']);
    assert.deepStrictEqual([a.brk, a.tune].map(x => stringStarts(x.notes).length), [6, 18]);
    assert.match(SNG_HTML, /<li><b>First part: one string at a time\.<\/b> Measures 1 and 5 are all on the 1st string, measure 3 on the 3rd and measure 8 on the 4th: the drill “One string” on <a href="\.\.\/single-string\/#right-hand">the single-string page<\/a>, put to work\. The line changes string six times, where the melody tab does eighteen\.<\/li>/);
    // Second part: a beat to a string, and the next beat on another.
    const pairs = m => { const beats = inBeats(b.id).filter(ns => barNo(ns[0]) === m); return beats.every(oneString) && beats.every((ns, i) => !i || ns[0].s !== beats[i - 1][0].s); };
    assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 8].filter(pairs), [1, 3, 5]);
    assert.deepStrictEqual([1, 3].map(m => bar(b, m).slice(0, 4).map(n => noteName(n) + ' ' + place(n)).join(', ')), ['B 2.0, D 2.3, G 3.0, A 3.2', 'C 2.1, D 2.3, A 3.2, B 3.4']);
    assert.match(SNG_HTML, /<li><b>Second part: two notes a string\.<\/b> In measures 1, 3 and 5 the thumb starts each string and the index picks it once more, as in the drill of that name\. B&nbsp;D&nbsp;G&nbsp;A is frets 0&nbsp;3 on the 2nd string and 0&nbsp;2 on the 3rd\. C&nbsp;D&nbsp;A&nbsp;B is frets 1&nbsp;3 and 2&nbsp;4\.<\/li>/);
    // The list, held to every note between beats. A sixth is nine half steps.
    const kinds = { there: [], door: [], leap: [], change: [], none: [] };
    for (const p of [a, b]) for (const got of p.brk.notes.filter(n => n.t % 4 === 2)) {
        const at = t => p.brk.notes.find(n => n.t === t), own = p.tune.notes.find(n => n.t === got.t), thumb = at(got.t - 2), next = at(got.t + 2), leap = high(next) - high(thumb);
        const reach = own && underHand(thumb, high(own)), same = own && high(own) === high(got), door = [1, -1].map(way => nearest(high(thumb), way, m => SCALE.includes(m % 12)));
        const kind = !own ? (Math.abs(high(next) - high(got)) === 1 ? 'none' : 'change')
            : reach && same && got.s === thumb.s ? 'there'
            : !reach && leap >= 9 && same && got.s === 1 ? 'leap'
            : !reach && leap < 9 && door.includes(high(got)) && got.s === thumb.s ? 'door' : 'change';
        kinds[kind].push(onCount(p, got) + ' ' + [thumb, got, next].map(noteName).join(' '));
    }
    assert.deepStrictEqual(Object.entries(kinds).map(([k, list]) => k + ' ' + list.length), ['there 33', 'door 14', 'leap 4', 'change 5', 'none 6']);
    assert.deepStrictEqual(kinds.leap, ['first 4 count 2.5 A E G', 'second 2 count 2.5 G D E', 'second 4 count 2.5 A E G', 'second 6 count 2.5 G D E']);
    assert.deepStrictEqual(kinds.none, ['first pickup count 4.5 D F♯ G', 'first 8 count 1.5 D F♯ G', 'first 8 count 2.5 G F♯ G', 'second pickup count 4.5 D C B', 'second 8 count 1.5 D F♯ G', 'second 8 count 2.5 G F♯ G']);
    assert.deepStrictEqual(kinds.change, ['first 5 count 2.5 G A G', 'first 7 count 1.5 C C♯ D', 'first 7 count 3.5 B B♭ A', 'second 7 count 1.5 C C♯ D', 'second 7 count 3.5 B B♭ A']);
    // The examples the list gives: the line, and the tune under it.
    const line = (p, m) => [p.brk, p.tune].map(x => x.notes.filter(n => barNo(n) === m).slice(0, 4).map(noteName).join(' '));
    assert.deepStrictEqual([line(a, 1), line(a, 3), line(b, 3), line(b, 1)], [['G F♯ G D', 'G F♯ G D'], ['C B A B', 'C E A E'], ['C D A B', 'C E A E'], ['B D G A', 'B D G D']]);
    assert.match(SNG_HTML, /<li><b>What the index plays<\/b> depends on where the tune's own note is:\s*<ul class="plain">\s*<li>On the thumb's string, open or under the hand: it plays that note\. G&nbsp;F♯&nbsp;G&nbsp;D in measure 1 of the first part\.<\/li>\s*<li>Out of reach on that string: it plays the next note of the scale there\. C&nbsp;B&nbsp;A&nbsp;B in the first part and C&nbsp;D&nbsp;A&nbsp;B in the second, where the tune has C&nbsp;E&nbsp;A&nbsp;E, and B&nbsp;D&nbsp;G&nbsp;A where it has B&nbsp;D&nbsp;G&nbsp;D\.<\/li>\s*<li>Out of reach, and the tune leaps up a sixth or more to the next beat: it goes to the 1st string for the tune's note\. A&nbsp;E&nbsp;G in measure 4 of both parts, G&nbsp;D&nbsp;E in measures 2 and 6 of the second\.<\/li>\s*<li>None, because the tune holds a note, in the pickups and measure 8: it adds the note a half step from the next one\. F♯ before G, C before B\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.match(SNG_HTML, /<li><b>Five notes are only for a change\.<\/b> In measure 5 of the first part an A, the 1st string at fret 7, takes the place of a D\. In measure 7 of both parts the index has half steps, C&nbsp;C♯&nbsp;D and B&nbsp;B♭&nbsp;A\.<\/li>/);
    assert.deepStrictEqual(underHand({ s: 2, f: 1 }, T.pitch(2, 5)), false);
    assert.match(SNG_HTML, /<li><b>Take it to another fast tune\.<\/b> Give the thumb the tune's note on every beat, each on a string the line can stay on\. Then use the list above for the notes between\.<\/li>/);
});

test('fiddle tune, single string: the crossings and the fretting hand are as the page says', () => {
    const [a, b] = singleParts(), byIndex = x => stringStarts(x.notes).filter(n => n.by === 'i').map(n => { const from = x.notes[x.notes.indexOf(n) - 1]; return barNo(n) + ' ' + noteName(from) + ' to ' + noteName(n) + (n.s > from.s ? ' down' : ' up'); });
    assert.deepStrictEqual([a, b].map(p => byIndex(p.brk)), [['4 A to E up'], ['2 G to D up', '4 A to E up', '6 G to D up']]);
    const downs = x => byIndex(x).filter(s => s.endsWith('down'));
    assert.deepStrictEqual([a, b].map(p => downs(p.tune)), Array(2).fill(['7 D to C down', '7 B to G down']));
    // The drill does have that crossing, and says so.
    assert.ok(named('ss-three-a-string').title === 'Three notes a string' && downs(T.read(named('ss-three-a-string'))).length);
    assert.match(named('ss-three-a-string').use, /it picks that lower string straight after the thumb picked a higher one\. That crossing does not come naturally to the hand/);
    assert.match(SNG_HTML, /<li><b>Easy crossings\.<\/b> The index starts a string only in the four places that list gives, and each time it is a higher one\. It never goes to a lower string straight after the thumb, the crossing in the drill “Three notes a string\.” The melody tabs do that twice each, in measure 7\.<\/li>/);
    // Notes fretted one after another with no open string between them: the hand's places, and the one stretch that is wider than four frets.
    const runs = p => p.brk.notes.reduce((all, n, i, ns) => { if (!n.f) return all; if (i && ns[i - 1].f) all[all.length - 1].push(n); else all.push([n]); return all; }, []);
    const span = ns => { const f = ns.map(n => n.f); return [Math.min(...f), Math.max(...f)]; }, over = p => runs(p).filter(ns => span(ns)[1] - span(ns)[0] > 3).map(ns => [barNo(ns[0]), barNo(ns[ns.length - 1]), ...span(ns)].join(' '));
    const inBar = (p, ...ms) => span(p.brk.notes.filter(n => ms.includes(barNo(n)) && n.f));
    assert.deepStrictEqual([over(a), over(b)], [[], ['3 4 1 5']]);
    assert.deepStrictEqual([inBar(a, 3, 4), inBar(a, 5), inBar(a, 7), inBar(b, 7)], [[2, 5], [4, 7], [1, 4], [1, 4]]);
    // “It goes up a fret”: from frets 1 to 4 to frets 2 to 5, and G is the first note the lower place does not have.
    const four = b.brk.notes.filter(n => barNo(n) === 4), g = four.find(n => n.f > 4);
    assert.deepStrictEqual([inBar(b, 3), span(four.slice(four.indexOf(g) - 2).filter(n => n.f)), written(g), noteName(g), four[four.indexOf(g) - 1].f > 0], [[1, 4], [2, 5], 't1.5', 'G', true]);
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> has a finger for each fret: frets 2 to 5 in measures 3 and 4 of the first part, 4 to 7 in its measure 5, and 1 to 4 in measure 7 of both\. It moves while an open string sounds, but for once: in measure 4 of the second part it goes up a fret between two fretted notes, to reach G\.<\/li>/);
});

test('fiddle tune, single string: either part can follow either, in this style or rolled, and what the two tabs ask is what they play', () => {
    const [a, b] = singleParts(), first = named(a.id), second = named(b.id);
    for (const p of [a, b]) {
        const end = p.brk.notes[p.brk.notes.length - 1], rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([barNo(end), noteName(end), written(end), [rest.t % T.MEASURE, rest.len], p.brk.notes[0].t], [8, 'G', 't4.5', [12, 4], 12], p.part);
    }
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> Both parts end on G, the 4th string at fret 5, and leave count 4 for the next pickup\. So either part can follow either, and you can change to the rolled break and back at every pickup\.<\/li>/);
    // Played on into each other, the pickup in the beat the other leaves, all four joins in this style pass every rule.
    const runOn = (x, y) => Object.assign({}, first, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') });
    for (const x of [first, second]) for (const y of [first, second]) passes(runOn(x, y), x.id + ' run on into ' + y.id);
    // With the rolled break before or after it: the last pick before the join and the first after it are a quarter note apart, which is as quick as a finger or a string may come twice.
    const gap = (x, y) => { const [p, q] = [x, y].map(l => T.read(l).notes); return 8 * T.MEASURE + q[0].t - p[p.length - 1].t; };
    for (const [part, id] of Object.values(DREAM).map((x, i) => [i, x[1]])) for (const mine of [first, second]) assert.deepStrictEqual([gap(named(id), mine), gap(mine, named(id))], [4, 4], part + ' with ' + mine.id);
    // The same check on an ending a count late.
    assert.strictEqual(gap(Object.assign({}, first, { tab: first.tab.replace('t4.5:4 r:4', 't4.5 i4.5 r:4') }), second), 2);
    // Where they say they come from: no stock phrase in either.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G.');
    assert.strictEqual(second.from, first.from);
    // What the first asks: its sounds, the measure he is to try in place of its own, the hand and the end.
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard. Say whether you like three things: the B where the tune has E, in measures 3 and 4; the A in measure 5; and the half steps in measure 7, C C♯ D and B B♭ A. Play measure 3 of the second part in place of measure 3 here, and say which you would rather have. Check by hand measures 3 and 4, where fifteen notes in a row are fretted, all at frets 2 to 5. Measure 8 is all on the 4th string: check that it sounds like the end of the tune.');
    const swapped = first.tab.split(' | ');
    swapped[3] = measure(second.id, 3);
    passes(Object.assign({}, first, { tab: swapped.join(' | ') }), 'the first part with the second part’s measure 3');
    const three4 = a.brk.notes.filter(n => [3, 4].includes(barNo(n))), open = three4.findIndex(n => !n.f);
    assert.deepStrictEqual([open, asc([...new Set(three4.slice(0, open).map(n => n.f))]), a.brk.notes[a.brk.notes.indexOf(three4[0]) - 1].f], [15, [2, 4, 5], 0]);
    assert.deepStrictEqual([...new Set([a, b].flatMap(p => p.brk.notes.filter(n => barNo(n) === 8).map(n => n.s)))], [4]);
    // What the second asks. “In the middle of a beat”: the index's pick, on a string the thumb has not.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. Say whether you like two sounds: B D G A in measures 1 and 5, where the tune has B D G D, and C D A B in measure 3, where it has C E A E. In measures 2, 4 and 6 the index goes up to the 1st string in the middle of a beat: check that it comes out even. In measure 4 the hand moves up a fret with no open string to cover it: check that it gets to G, the 1st string at fret 5, in time.');
    const up = b.brk.notes.filter((n, i, ns) => n.by === 'i' && i && n.s === 1 && ns[i - 1].s !== 1);
    assert.deepStrictEqual(up.map(barNo), [2, 4, 6]);
    // What the page says is its own, where it lists what is not confirmed: all three breaks, in one item.
    assert.match(SNG_HTML, /<li>The three breaks on “Devil's Dream” are this page's own\. So are keeping them to the length of the melody tabs, and the advice in each for another fast tune, which comes from working this one out and not from a source\. So are, in the rolled one, the twelve notes that give way, every high G on the open 5th string, and which notes are slurred and not picked\. In the single-string one so are the nineteen notes that change, the six that are added, and the string each note is on\. In the melodic one so are the six notes that are added, the fingers that take turns, the middle finger on the 2nd string in measure 7, and the index finger on the low F♯\. No banjo arrangement of the tune was read or heard for any of the three, Bill Keith's included\. A scale leaves little to choose, so some measures of the melodic one may be in other versions too\.<\/li>/);
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- The fiddle tune in melodic style ---------------------------------------------

const DREAM_MELODIC = { first: ['brk-devils-dream-a', 'brk-devils-dream-a-melodic'], second: ['brk-devils-dream-b', 'brk-devils-dream-b-melodic'] };
const melodicParts = () => parts(DREAM_MELODIC).map(p => Object.assign(p, { lead: 1 }));
/** The G scale of the melodic page's two scale tabs, from the low F♯ to the high G, lowest first: one note for each place they have. */
const melScale = () => [...new Map(['mel-below', 'mel-scale-g'].flatMap(id => T.read(named(id)).notes).map(n => [place(n), n])).values()].sort((x, y) => high(x) - high(y));

/** Every way to pick these strings in turn with no finger twice in a row and none crossing the one before it, each finger on the strings `may` gives it. */
const ways = (strings, may) => strings.reduce((all, s) => all.flatMap(w => [...'tim'].filter(f => {
    const was = w[w.length - 1];
    return may[f].includes(s) && (!was || (was.f !== f && ('tim'.indexOf(f) - 'tim'.indexOf(was.f)) * (was.s - s) >= 0));
}).map(f => w.concat({ f, s }))), [[]]).map(w => w.map(x => x.f).join(''));

test('fiddle tune, melodic: all 120 of the tune’s notes are in it and picked, over the rolled break’s chords, and the six that are added are the ones it says', () => {
    const [a, b] = melodicParts(), first = named(a.id), second = named(b.id), moved = {}, stayed = new Set(), added = [], slurred = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, l.outside, T.check(l), l.chords], ['melodic', 'break', 'G major', undefined, [], named(DREAM[p.part][1]).chords], p.id);
        // A note on every count until the rest at the end, and only one at a time.
        assert.deepStrictEqual(p.brk.notes.map(n => n.t), Array.from({ length: 63 }, (_, i) => 12 + 2 * i), p.id);
        for (const n of p.tune.notes) {
            const got = samePitch(p, n);
            assert.ok(got && 'tim'.includes(got.by), onCount(p, n) + ', ' + noteName(n) + ' is not picked');
            if (place(got) === place(n)) stayed.add(noteName(n) + ' ' + place(n));
            else { const key = noteName(n) + ' ' + place(n) + ' to ' + place(got); moved[key] = (moved[key] || 0) + 1; }
        }
        added.push(...p.brk.notes.flatMap((n, i, ns) => (p.tune.notes.some(x => x.t === n.t) ? [] : [onCount(p, n) + ' ' + written(n) + ', ' + noteName(n) + ' before ' + noteName(ns[i + 1])])));
        slurred.push(...p.brk.notes.flatMap((n, i, ns) => ('tim'.includes(n.by) ? [] : [onCount(p, n) + ' ' + n.by + ', string ' + n.s + ' after string ' + ns[i - 1].s])));
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.deepStrictEqual([print.length, print.filter(q => !sounded(p.id).some(x => x.t === q.t && x.midi === q.midi))], [60, []], p.id);
    }
    assert.deepStrictEqual([moved, sorted(stayed)], [{ 'C 2.1 to 3.5': 14, 'E 1.2 to 2.5': 20, 'A 3.2 to 4.7': 8, 'G 1.5 to 5.0': 14 }, ['B 2.0', 'D 1.0', 'D 4.0', 'F♯ 1.4', 'G 3.0']]);
    assert.match(SNG_HTML, /<h2 id="dream-break-melodic-title">The fiddle tune in melodic style<\/h2>\s*<p class="small prose">“Devil's Dream” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-devils-dream-a-melodic"><\/div>\s*<div data-lick="brk-devils-dream-b-melodic"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>Every note of the tune\.<\/b> All 120 are here, each at the melody tab's count and pitch, and all of them are picked\. What changes is the string: C is the 3rd string at fret 5, E is the 2nd string at fret 5, A is the 4th string at fret 7 and the high G is the open 5th string, where the G scale at the top of <a href="\.\.\/melodic\/">the melodic page<\/a> has them\. The other notes stay where they were\.<\/li>/);
    // The scale at the top of that page, the first tab on it, has the four that move where the break has them.
    const top = new Set(T.read(named('mel-scale-g')).notes.map(n => noteName(n) + ' ' + place(n)));
    assert.deepStrictEqual([/data-lick="([^"]+)"/.exec(file('melodic/index.html'))[1], Object.keys(moved).filter(k => !top.has(k.replace(/ \S+ to/, '')))], ['mel-scale-g', []]);
    assert.deepStrictEqual(added, ['first pickup count 4.5 i2.5, E before G', 'first 8 count 1.5 h4.4, F♯ before G', 'first 8 count 2.5 t4.4, F♯ before G', 'second pickup count 4.5 t3.5, C before B', 'second 8 count 1.5 h4.4, F♯ before G', 'second 8 count 2.5 t4.4, F♯ before G']);
    assert.deepStrictEqual(slurred, ['first 8 count 1.5 h, string 4 after string 4', 'second 8 count 1.5 h, string 4 after string 4']);
    assert.match(SNG_HTML, /<li><b>Where the tune holds a note,<\/b> the scale fills in: E before G in the first pickup, C before B in the second, and F♯ before each G of measure 8\. The first F♯ is on the string of the D before it, so it is hammered on\. It is the only note in either part that is not picked\.<\/li>/);
    // “Each note is where the melodic page’s G scale has it”: in one of its scale tabs, or the low D, which that page gives in words.
    const scale = new Set(melScale().map(place));
    assert.deepStrictEqual([...new Set([a, b].flatMap(p => p.brk.notes.map(place)))].filter(x => !scale.has(x)), ['4.0']);
    assert.match(file('melodic/index.html'), /Lower than that F♯, the E and the D are on the 4th string as well, and no lower string is left to take one of them\./);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. It is the tune note for note: all 60 of its notes are here, at the melody tab’s count and pitch, and every one is picked. Every C, E, A and high G is on another string than in the melody tab. Three notes are added where the tune holds one: E in the pickup, and F♯ twice in measure 8, the first time hammered on. Measures 5 and 6 are measures 1 and 2 again.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. All 60 of the tune’s notes are here and every one is picked. Three notes are added: C in the pickup, and F♯ twice in measure 8. Measures 1 and 5 are all open strings, and are the rolled break’s too. Measures 5 and 6 are measures 1 and 2 again, and measures 3, 4, 7 and 8 are the first part’s.');
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G. Each note is where the melodic page’s G scale has it.');
    assert.strictEqual(second.from, first.from);
    const bars = [first, second].map(l => l.tab.split(' | ')), rolled = named(DREAM.second[1]).tab.split(' | ');
    assert.deepStrictEqual([bars.map(x => [x[5] === x[1], x[6] === x[2]]), [1, 2, 3, 4, 5, 6, 7, 8].filter(m => bars[0][m] === bars[1][m])], [Array(2).fill([true, true]), [3, 4, 7, 8]]);
    for (const m of [1, 5]) assert.ok(bars[1][m] === rolled[m] && b.brk.notes.filter(n => barNo(n) === m).every(n => n.f === 0), 'measure ' + m);
    // “One for each measure of the melody tab”, and the second's pickup fills the rest that ends the first.
    assert.deepStrictEqual([a, b].map(p => [p.tune.measures, p.brk.measures, /^r:12 [\s\S]* r:4$/.test(named(p.id).tab)]), Array(2).fill([9, 9, true]));
    // No other measure of either tab is a measure of another tab on any page.
    const others = new Set(LICKS.filter(l => l !== first && l !== second).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual(bars.map(x => x.flatMap((m, i) => (others.has(m) ? [i] : []))), [[], [1, 5]]);
});

test('fiddle tune, melodic: the four leaps the page names are all the scale has on one string, and the tune makes none of them', () => {
    const scale = melScale(), onOne = scale.flatMap((x, i) => scale.slice(i + 1).flatMap((y, k) => (x.s === y.s ? [noteName(x) + ' to ' + noteName(y) + ', ' + (k + 1)] : [])));
    // Every note of the key from the low F♯ to the high G, each at one place.
    assert.deepStrictEqual(scale.map(high), Array.from({ length: 14 }, (_, i) => T.pitch(4, 4) + i).filter(m => T.SCALES['G major'].includes(m % 12)));
    assert.deepStrictEqual(onOne, ['F♯ to A, 2', 'G to C, 3', 'B to E, 3', 'D to F♯, 2']);
    assert.match(SNG_HTML, /<li><b>Why they all fit\.<\/b> One teacher gives the style one principle: never strike a string twice in a row with the same finger in eighth notes\. \[16\] In that scale, from the low F♯ up to the high G, two notes a step apart are never on one string\. Four leaps are: D to F♯, G to C, B to E and F♯ to A\. The tune makes none of them\.<\/li>/);
    // The tune, each note at the break's place for it: the one string that comes twice running has the same G twice.
    for (const p of melodicParts()) {
        const line = p.tune.notes.map(n => samePitch(p, n));
        assert.deepStrictEqual(line.flatMap((n, i) => (i && n.s === line[i - 1].s ? [barNo(n) + ' ' + noteName(line[i - 1]) + ' ' + place(line[i - 1]) + ' to ' + place(n)] : [])), ['8 G 3.0 to 3.0'], p.part);
    }
    // The teacher's principle, and the finger on the 2nd string, are from the text of the sixteenth source.
    assert.strictEqual(source(16), '<li><a href="https://banjonews.com/2016-01/understanding_keith-style.html">Eddie Collins, “Beginner\'s Corner: Understanding Keith-Style”</a>, <i>Banjo Newsletter</i>, January 2016. Its text was read. Its tabs were not looked at.</li>');
    assert.match(SNG_HTML, /<li><b>Take it to another fiddle tune\.<\/b> Put each note where the scale has it, then look for three things:\s*<ul class="plain">\s*<li>Two notes running on one string\. The four leaps above do that, and so do the steps under the low F♯\. Slur the second note\.<\/li>\s*<li>One finger twice running\. Move the hand over a string, or play another note of the chord\.<\/li>\s*<li>A held note\. Fill it with the next note of the scale\.<\/li>\s*<\/ul>\s*<\/li>/);
    // “So do the steps under the low F♯”: D, E and F♯ are all on the 4th string.
    assert.deepStrictEqual([0, 2, 4].map(f => T.NAMES[T.pitch(4, f) % 12]), ['D', 'E', 'F♯']);
    assert.match(SNG_HTML, /<li><b>Bill Keith's first\.<\/b> This is the first tune he worked out in this style, in 1959 or early 1960\. <a href="\.\.\/melodic\/#sources">The melodic page<\/a> has the sources\. The break here was worked out from the old print and that scale, without his version\.<\/li>/);
    assert.match(file('melodic/index.html'), /<section class="card" id="sources"[\s\S]*When Keith first worked out a tune in the style, “Devil's Dream”: the fall of 1959 in the Bluegrass Music Hall of Fame's biography \[7\], the winter of 1959 to 1960 in his own account\. \[8\]/);
});

test('fiddle tune, melodic: the picking is as the page gives it, and with each finger on its usual strings measure 7 cannot be picked', () => {
    const [a, b] = melodicParts(), first = named(a.id), hand = ns => ns.map(n => n.by).join(''), spell = ns => ns.map(noteName).join(' '), found = {};
    for (const h of [a, b].flatMap(halfBars)) { const key = spell(h.brk) + ', ' + hand(h.brk); (found[key] = found[key] || []).push(h.at.replace(' first half', '').replace(' second half', '+')); }
    assert.deepStrictEqual(found, {
        'G F♯ G D, tmtm': ['first 1', 'first 1+', 'first 2', 'first 5', 'first 5+', 'first 6'],
        'E D C B, imti': ['first 2+', 'first 6+', 'second 2+', 'second 6+'],
        'C E A E, titi': ['first 3', 'first 3+', 'first 4', 'second 3', 'second 3+', 'second 4'],
        'G F♯ E D, tmim': ['first 4+', 'second 4+'],
        'C E D C, timt': ['first 7', 'second 7'],
        'B G A G, miti': ['first 7+', 'second 7+'],
        'D F♯ G F♯, thit': ['first 8', 'second 8'],
        'G, i': ['first 8+', 'second 8+'],
        'B D G D, imtm': ['second 1', 'second 1+', 'second 2', 'second 5', 'second 5+', 'second 6']
    });
    assert.match(SNG_HTML, /<li><b>The picking hand\.<\/b>\s*<ul class="plain">\s*<li>Down the scale, the scale's own fingers: index, middle, thumb, index for E&nbsp;D&nbsp;C&nbsp;B, and thumb, middle, index, middle for G&nbsp;F♯&nbsp;E&nbsp;D\.<\/li>\s*<li>Back and forth, two fingers in turn: thumb and middle for G&nbsp;F♯&nbsp;G&nbsp;D, thumb and index for C&nbsp;E&nbsp;A&nbsp;E\.<\/li>\s*<li>B&nbsp;D&nbsp;G&nbsp;D goes index, middle, thumb, middle, as in the rolled break\.<\/li>\s*<\/ul>\s*<\/li>/);
    // The scale's own fingers on the way down, from its top G, and the rolled break's for B D G D.
    const down = picks('mel-scale-g').slice(7);
    assert.deepStrictEqual([[0, 4], [2, 6]].map(([i, j]) => spell(down.slice(i, j)) + ', ' + hand(down.slice(i, j))), ['G F♯ E D, tmim', 'E D C B, imti']);
    const rolled = dreamParts().flatMap(halfBars).filter(h => spell(h.brk) === 'B D G D');
    assert.deepStrictEqual([rolled.length, [...new Set(rolled.map(h => hand(h.brk)))]], [4, ['imtm']]);
    // Every way to pick measure 7.
    const seven = a.brk.notes.filter(n => barNo(n) === 7), strings = seven.map(n => n.s), withD = strings.map((s, i) => (i === 5 ? 1 : s));
    assert.deepStrictEqual([strings.slice(4), noteName(seven[5])], [[2, 3, 4, 3], 'G']);
    assert.deepStrictEqual([ways(strings, T.USUAL), ways(strings, Object.assign({}, T.USUAL, { m: [1, 2] })).includes(hand(seven)), ways(withD, T.USUAL)], [[], true, ['timtimti']]);
    assert.match(SNG_HTML, /<li><b>Learn measure 7 first\.<\/b> It ends B&nbsp;G&nbsp;A&nbsp;G, on the 2nd, 3rd, 4th and 3rd strings\. With each finger on its usual strings, one of them would have to pick twice in a row or cross another\. So the hand moves over a string: middle, index, thumb, index\. One teacher's G scale has the middle finger on the open 2nd string too\. \[16\] If it will not come out even, play D, the open 1st string, for that first G, and every finger is back on its usual strings\.<\/li>/);
    // The way out it gives, D for that G, needs no reason for any finger. The tab as it is needs one, and only there.
    const eased = Object.assign({}, first, { reach: undefined, tab: first.tab.replace('m2.0 i3.0 t4.7', 'i2.0 m1.0 t4.7') });
    assert.strictEqual(picks(first.id).filter(n => n.by === 'm' && n.s === 2).map(barNo).join(), '7');
    passes(eased, 'measure 7 with D for the first G');
    refuses(Object.assign({}, first, { reach: undefined }), 'has the middle on string 2, off its usual strings, with no reason given');
    for (const p of [a, b]) assert.deepStrictEqual(named(p.id).reach, { m2: 'B, G, A and G in measure 7 are on the 2nd, 3rd, 4th and 3rd strings, and no finger can have two of them running' }, p.id);
});

test('fiddle tune, melodic: the fretting hand stays at frets 4 to 7 with a finger for each note, as the page says', () => {
    const [a, b] = melodicParts(), notes = [a, b].flatMap(p => p.brk.notes), fretted = notes.filter(n => n.f), FINGER = { C: 'index', 'F♯': 'index', E: 'middle', A: 'ring' };
    assert.deepStrictEqual([Math.min(...fretted.map(n => n.f)), Math.max(...fretted.map(n => n.f)), sorted(new Set(fretted.map(noteName)))], [4, 7, sorted(Object.keys(FINGER))]);
    assert.deepStrictEqual([notes.length, notes.length - fretted.length], [126, 70]);
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> stays at frets 4 to 7, with <a href="\.\.\/melodic\/#right-hand">the melodic page's fingers<\/a>: the index for C and F♯, the middle finger for E and the ring finger for A\. The index takes the low F♯ too\. In measure 3 and the first half of measure 4, hold C, E and A down together\. They are an A minor chord\. More than half of all the notes are open strings\.<\/li>/);
    assert.match(file('melodic/index.html'), /<section class="card" id="right-hand"(?:(?!<\/section>)[\s\S])*the ring finger for A, the 4th string at fret 7; the index for C, the 3rd string at fret 5; the middle for E, the 2nd string at fret 5; and the index for F♯, the 1st string at fret 4\./);
    for (const p of [a, b]) {
        // No finger goes from one place straight to another: an open string sounds while it moves.
        p.brk.notes.forEach((n, i, ns) => { const was = ns[i - 1]; if (was && was.f && n.f && place(was) !== place(n)) assert.notStrictEqual(FINGER[noteName(was)], FINGER[noteName(n)], onCount(p, n)); });
        // The three notes held down together: a string each, and all the notes of A minor.
        const held = p.brk.notes.filter(n => barNo(n) === 3 || (barNo(n) === 4 && n.t % T.MEASURE < 8));
        assert.deepStrictEqual([held.length, sorted(new Set(held.map(n => noteName(n) + ' ' + place(n))))], [12, ['A 4.7', 'C 3.5', 'E 2.5']], p.part);
    }
    assert.deepStrictEqual(sorted(DREAM_TONES.Am), ['A', 'C', 'E']);
});

test('fiddle tune, melodic: any first part can go on to any second one and back, and what the two tabs ask is what they play', () => {
    const [a, b] = melodicParts(), first = named(a.id), second = named(b.id), rolled = named(DREAM.second[1]);
    for (const p of [a, b]) {
        const end = p.brk.notes[p.brk.notes.length - 1], rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([barNo(end), noteName(end), written(end), [rest.t % T.MEASURE, rest.len], p.brk.notes[0].t], [8, 'G', 'i3.0', [12, 4], 12], p.part);
    }
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> Both parts end on G, the open 3rd string, and leave count 4 for the next pickup\. So a first part in any style can go on to a second part in any style, and back\. Measures 1 and 5 of the second part are the rolled break's, finger for finger, so you can change style there too\. To mix two styles, try the first part rolled and the second part melodic\.<\/li>/);
    // Any of the three to any of the three: the last pick before the join and the first after it are a quarter note apart.
    const styles = [DREAM, DREAM_SINGLE, DREAM_MELODIC], gap = (x, y) => { const [p, q] = [x, y].map(id => T.read(named(id)).notes); return 8 * T.MEASURE + q[0].t - p[p.length - 1].t; };
    for (const x of styles) for (const y of styles) assert.deepStrictEqual([gap(x.first[1], y.second[1]), gap(y.second[1], x.first[1])], [4, 4], x.first[1] + ' and ' + y.second[1]);
    // In this style, played on into each other, all four joins pass every rule.
    const runOn = (x, y) => Object.assign({}, first, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') });
    for (const x of [first, second]) for (const y of [first, second]) passes(runOn(x, y), x.id + ' run on into ' + y.id);
    // A change of style after measure 1 or 5 of the second part, from the rolled break into this one and back.
    const change = (x, y, m) => Object.assign({}, second, { reach: y.reach, style: second.chords.map((_, i) => (i > m ? y : x).style), tab: x.tab.split(' | ').slice(0, m + 1).concat(y.tab.split(' | ').slice(m + 1)).join(' | ') });
    for (const m of [1, 5]) for (const [x, y] of [[rolled, second], [second, rolled]]) passes(change(x, y, m), 'from ' + x.id + ' to ' + y.id + ' after measure ' + m);
    // What the first asks: the hard measure, which the test above picks both ways, and the F♯ on the 2nd string, which works where the thumb and the middle finger take turns and not in measure 4.
    assert.strictEqual(first.ask, 'Every note of the tune is here, so listen for the beat: check that counts 1, 2, 3 and 4 still stand out. In measure 7 the picking hand moves over a string for B, G, A and G: middle, index, thumb, index. Check that it comes out even. If it does not, play D, the open 1st string, for the first G, with the index on the B, and say which you would rather have. In measures 1 and 2 the thumb and the middle finger take turns for twelve notes. Try the F♯ there on the 2nd string at fret 7, picked by the index, and say which you would rather have. If you know Bill Keith’s version of the tune, say whether this is too close to it to publish.');
    assert.strictEqual(picks(first.id).map(n => n.by).join('').slice(1, 15), 'i' + 'tm'.repeat(6) + 'i');
    const atSeven = ms => Object.assign({}, first, { tab: first.tab.split(' | ').map((x, m) => (ms.includes(m) ? x.replace(/m1\.4/g, 'i2.7') : x)).join(' | ') });
    assert.strictEqual(T.pitch(2, 7), T.pitch(1, 4));
    passes(atSeven([1, 2, 5, 6]), 'the F♯ on the 2nd string at fret 7');
    refuses(atSeven([4]), 'string 2 is picked twice in a row');
    // What the second asks.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. In measure 8 the first F♯ is hammered on and the second is picked: check that they are as loud as each other, and that D F♯ G F♯ G sounds like the end of the tune. Then try the first part in one style and the second in another, and say which style you would give each.');
    assert.deepStrictEqual([a, b].map(p => p.brk.notes.filter(n => barNo(n) === 8).map(n => noteName(n) + ' ' + n.by).join(', ')), Array(2).fill('D t, F♯ h, G i, F♯ t, G i'));
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- A break on a second fiddle tune ----------------------------------------------

const ARKANSAS = { first: ['brk-arkansas-a', 'brk-arkansas-a-break'], second: ['brk-arkansas-b', 'brk-arkansas-b-break'] };
// The left hand of the piano part of “The Arkansas Traveller” in the sheet of 1859 [17], as it was read off the scan: an eighth note of the
// print at a time, every note it has, and ‘r’ where it rests. The print is in 2/4, so an eighth note is a beat of the tab. In D, as printed.
// The right hand plays the tune. Nothing here is from memory or from a recording.
const LEFT_HAND_1859 = {
    first: 'D2 D3 D2 D3 | D2 D3 D2 D3 | F#3 F#3 A3 A3 | D4 D4 A3 r | D2 D3 D2 D3 | D2 D3 D2 D3 | D3+F#3+A3 D3+F#3+A3 G3+B3 G3+B3 | A3 A2 D3 D2',
    second: 'D3+F#3+A3 D3+F#3+A3 C#3+G3+A3 C#3+G3+A3 | D3+F#3+A3 D3+F#3+A3 A2+E3+A3 A2+E3+A3 | D3+F#3+A3 D3+F#3+A3 C#3+G3+A3 C#3+G3+A3 | D3+F#3+A3 D3+F#3+A3 A2+C#3+E3+A3 r | D3+F#3+A3 D3+F#3+A3 C#3+G3+A3 C#3+G3+A3 | D3+F#3+A3 D3+F#3+A3 A2+E3+A3 A2+E3+A3 | D3+F#3+A3 D3+F#3+A3 G3+B3 G3+B3 | A3 A2 D3 r'
};
// The chords that hand makes, the note each is named for first. In D, as printed.
const ARKANSAS_IN_D = { D: 'D F♯ A', G: 'G B D', A: 'A C♯ E', A7: 'A C♯ E G' };
/** A chord or a note moved from D down to G: a fifth. */
const aFifthDown = c => c.replace(/^[A-G]♯?/, root => T.NAMES[(pc(root) + 5) % 12]);
const ARKANSAS_TONES = Object.fromEntries(Object.entries(ARKANSAS_IN_D).map(([chord, notes]) => [aFifthDown(chord), notes.split(' ').map(aFifthDown)]));
/** When a count of a measure starts, for a tune with no pickup, and a break's notes from one time up to another. */
const timeOf = (m, count) => (m - 1) * T.MEASURE + (count - 1) * 4, between = (p, from, to) => p.brk.notes.filter(n => n.t >= from && n.t < to);

test('second fiddle tune break: 93 of the tune’s 100 notes are in it at their own pitch, every one on a beat among them, and the seven that are changed are the ones the page says', () => {
    const [a, b] = parts(ARKANSAS), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), kept = [], changed = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l)], ['scruggs', 'break', 'G major', []], p.id);
        assert.deepStrictEqual([p.tune.notes.length, p.tune.measures, p.brk.measures, p.brk.notes[0].t], [p === a ? 43 : 57, 8, 8, 0], p.id);
        kept.push(p.tune.notes.filter(n => samePitch(p, n)).length);
        for (const n of p.tune.notes) if (!samePitch(p, n)) {
            const got = p.brk.notes.filter(x => x.t === n.t);
            assert.strictEqual(got.length, 1, onCount(p, n));
            assert.ok(ARKANSAS_TONES[chordOver(p, n)].includes(noteName(got[0])), onCount(p, n) + ' is not a note of the chord');
            changed.push([onCount(p, n), noteName(n), written(got[0]) + ' ' + noteName(got[0]), high(got[0]) - high(n)]);
            // “Where the melody tabs have them, one finger would pick twice in a row, or one string would be picked twice”: each of the seven, put
            // back by any finger that has that string.
            const fingers = Object.keys(T.USUAL).filter(f => T.USUAL[f].includes(n.s));
            assert.ok(fingers.length, onCount(p, n));
            for (const f of fingers) {
                const back = l.tab.split(' | ').map(x => x.split(' '));
                back[barNo(n)][n.t % T.MEASURE / 2] = f + place(n);
                refuses(Object.assign({}, l, { tab: back.map(x => x.join(' ')).join(' | ') }), 'twice in a row');
            }
        }
        // The melody tabs are the print’s [17], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.strictEqual(print.filter(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)).length, kept[kept.length - 1], p.id);
    }
    assert.deepStrictEqual([kept, a.tune.notes.length + b.tune.notes.length], [[38, 55], 100]);
    assert.deepStrictEqual(changed, [['first 1 count 2.5', 'G', 'm1.0 D', 7], ['first 2 count 2.5', 'D', 'm1.0 D', 12], ['first 3 count 2.5', 'G', 't5.0 G', 12], ['first 5 count 2.5', 'G', 'm1.0 D', 7], ['first 6 count 2.5', 'D', 'm1.0 D', 12],
        ['second 1 count 2.5', 'D', 't5.0 G', -7], ['second 5 count 2.5', 'D', 't5.0 G', -7]]);
    assert.match(SNG_HTML, /<li><b>Seven notes are changed,<\/b> each of them the one between counts 2 and 3\. Where the melody tabs have them, one finger would pick twice in a row, or one string would be picked twice\. Three are the tune's own note an octave up: D in measures 2 and 6 of the first part, and G in its measure 3\. Four give way to a note of the chord: in measures 1 and 5 the first part has D for G, and the second has G for D\.<\/li>/);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'Eight measures, one for each measure of the melody tab, with a note on every count. Every note of the tune that falls on a beat is here at its own pitch. Five of its 43 notes are changed, all of them between beats: three are an octave up, and two give way to D. Nothing is fretted above fret 4. Measures 5 and 6 are measures 1 and 2 again. The last four notes are open strings, which is the time to go up the neck for the second part.');
    assert.strictEqual(second.use, 'Eight measures, one for each measure of the melody tab and at the same height: the first six are at frets 7 to 12. Two of the tune’s 57 notes give way, the D between counts 2 and 3 of measures 1 and 5, where the thumb has the open 5th string. Every other note is here at its own pitch. Measures 5 and 6 are measures 1 and 2 again, with the D that ends measure 6 held: that is the time to come back down. Measures 7 and 8 are the first part’s up to the last G, which is a pinch here, with a rest after it.');
    assert.deepStrictEqual([a.brk.notes.map(n => n.t), a.brk.rests.length, Math.max(...a.brk.notes.map(n => n.f)), a.brk.notes.slice(-4).map(n => n.f)], [Array.from({ length: 64 }, (_, i) => 2 * i), 0, 4, [0, 0, 0, 0]]);
    assert.deepStrictEqual([bars[0][4] === bars[0][0], bars[0][5] === bars[0][1], bars[1][4] === bars[1][0], bars[1][5] === bars[1][1].replace('m1.0 i2.7', 'm1.0:4')], [true, true, true, true]);
    const up = between(b, 0, timeOf(7, 1)).filter(n => n.f).map(n => n.f);
    assert.deepStrictEqual([Math.min(...up), Math.max(...up), bars[1][6] === bars[0][6], bars[1][7].slice(0, 19) === bars[0][7].slice(0, 19), bars[1][7].slice(19), bars[0][7].slice(19)], [7, 12, true, true, ' m1.0+i3.0:4 r:4', ' i3.0 m1.0 t5.0 i2.0']);
    // The one note from outside the scale, with the tune's A on each side of it.
    const sharp = b.brk.notes.findIndex(n => noteName(n) === 'G♯');
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    assert.deepStrictEqual([onCount(b, b.brk.notes[sharp]), [-1, 1].map(i => high(b.brk.notes[sharp + i]) - high(b.brk.notes[sharp]))], ['second 3 count 3.5', [1, 1]]);
    // No measure of either tab is a measure of another tab on any page, but for the one the two parts share.
    for (const l of [first, second]) {
        const others = new Set(LICKS.filter(x => x !== l).flatMap(x => x.tab.split(' | ')));
        assert.deepStrictEqual(l.tab.split(' | ').flatMap((m, i) => (others.has(m) ? [i + 1] : [])), [7], l.id);
    }
});

test('second fiddle tune break: the thumb and then the index have the tune, and the lead-in, the pairs and the places for the hand are where the page says', () => {
    const [a, b] = parts(ARKANSAS), all = [a, b].flatMap(halfBars), roll = id => picks(id).map(n => n.by).join(''), hand = notes => notes.map(n => n.by).join('');
    // The finger that has each note of the tune, from one time up to another, where the note is the tune's own.
    const has = (from, to) => hand(a.tune.notes.filter(n => n.t >= from && n.t < to).map(n => samePitch(a, n)).filter(Boolean));
    // The alternating thumb roll, once and a half.
    const alternating = roll('roll-alternating-thumb'), middle = roll('roll-lick').slice(3, 7);
    assert.deepStrictEqual([hand(between(a, timeOf(1, 3), timeOf(3, 1))), has(timeOf(1, 3), timeOf(3, 1))], [(alternating + alternating).slice(0, 12), 'tttttt']);
    // The index, three times in the order of the lick roll's middle, and the thumb on the open string that goes with the chord.
    assert.deepStrictEqual([middle, all.filter(h => /^first [34] /.test(h.at)).map(h => hand(h.brk)), has(timeOf(3, 1), timeOf(5, 1))], ['imit', ['imit', 'imit', 'imit', 'imth'], 'iiiiiii']);
    assert.deepStrictEqual([3, 4].map(m => a.tune.notes.filter(n => barNo(n) + 1 === m).map(noteName).join(' ')), ['G G G A A', 'B B A']);
    assert.deepStrictEqual(between(a, timeOf(3, 1), timeOf(5, 1)).filter(n => n.by === 't').map(n => place(n) + ' over ' + chordOver(a, n)), ['5.0 over G', '4.0 over D', '5.0 over G', '4.0 over D']);
    assert.match(SNG_HTML, /<li><b>The thumb has the tune, then the index\.<\/b> From count 3 of measure 1 of the first part to the end of measure 2, the hand plays the alternating thumb roll, with the thumb on the tune\. In measures 3 and 4 the tune repeats its notes, and the index has them: index, middle, index, thumb, the order in the middle of the lick roll on <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a>\. That leaves the thumb free for the open 5th string, or over D for the open 4th\.<\/li>/);
    for (const id of ['roll-alternating-thumb', 'roll-lick']) assert.match(file('scruggs/index.html'), new RegExp('<section class="card" id="rolls"[\\s\\S]*?data-lick="' + id + '"[\\s\\S]*?</section>'));
    // The rest in the middle of the first part, and what fills it.
    assert.deepStrictEqual([a.tune.rests.map(r => [r.t, r.len]), between(a, timeOf(4, 4), timeOf(5, 1)).map(n => written(n) + ' ' + noteName(n)), [a.tune, a.brk].map(r => noteName(r.notes.find(n => n.t === timeOf(5, 1))))], [[[timeOf(4, 4), 4], [timeOf(8, 4), 4]], ['t4.0 D', 'h4.4 F♯'], ['G', 'G']]);
    assert.match(SNG_HTML, /<li><b>A rest is room for a lead-in\.<\/b> In the first part the tune rests on count 4 of measure 4\. The thumb picks the open 4th string there, and a hammer-on to F♯, at fret 4, leads up to the G of measure 5\.<\/li>/);
    // The quick notes of the second part up the neck, two by two: down is a pick and a pull-off on one string, up is two picks on two strings.
    const pairs = b.tune.notes.filter(n => n.t < timeOf(7, 1) && n.t % 4 === 0 && n.len === 2).map(n => {
        const next = b.tune.notes.find(x => x.t === n.t + 2), [x, y] = [n, next].map(q => b.brk.notes.find(z => z.t === q.t)), pick = z => 'tim'.includes(z.by);
        return { at: onCount(b, n) + ', ' + noteName(n) + ' ' + noteName(next), down: high(next) < high(n), one: x.s === y.s && pick(x) && y.by === 'p', two: x.s !== y.s && pick(x) && pick(y) };
    });
    const down = pairs.filter(x => x.down), rising = pairs.filter(x => !x.down);
    assert.deepStrictEqual([down.length, rising.length, down.filter(x => !x.one).map(x => [x.at, x.two]), rising.filter(x => !x.two)], [11, 9, [['second 3 count 1, G F♯', true]], []]);
    for (const p of [a, b]) {
        const top = p.tune.notes.filter(n => high(n) === T.pitch(5, 0));
        assert.deepStrictEqual([top.length, [...new Set(top.map(n => written(samePitch(p, n))))]], [p === a ? 3 : 7, ['t5.0']], p.part);
    }
    assert.match(SNG_HTML, /<li><b>Down is a pull-off, up is a new string\.<\/b> The tune's quick notes go in pairs\. In measures 1 to 6 of the second part, a pair that goes down is a pick and a pull-off on one string, and a pair that goes up is picked on two\. The one exception is G, F♯ in measure 3: its G is the open 5th string, as every high G of the tune is\.<\/li>/);
    // The hand's two places. Each move is made while an open G sounds.
    const under = [timeOf(2, 2), timeOf(3, 2), timeOf(6, 2)], frets = (from, to) => { const f = between(b, from, to).map(n => n.f).filter(Boolean); return [Math.min(...f), Math.max(...f)]; };
    assert.deepStrictEqual(under.map(t => b.brk.notes.filter(n => n.t === t).map(written).join()), ['t5.0', 't5.0', 't5.0']);
    assert.deepStrictEqual([0, ...under].map((t, i, list) => frets(t, list[i + 1] || timeOf(7, 1))), [[9, 12], [7, 10], [9, 12], [7, 10]]);
    // The chord shape at the end of measure 4: one string for each note, in three frets.
    const shape = between(b, timeOf(4, 3), timeOf(5, 1));
    assert.deepStrictEqual([shape.map(n => noteName(n) + ' ' + place(n)), [...new Set(shape.map(noteName))].sort(), ARKANSAS_TONES.D.slice().sort(), chordOver(b, shape[0])], [['A 2.10', 'D 1.12', 'D 4.12', 'F♯ 3.11'], ['A', 'D', 'F♯'], ['A', 'D', 'F♯'], 'D']);
    assert.match(SNG_HTML, /<li><b>The hand moves under an open string\.<\/b> Up the neck it has two places: frets 9 to 12, and frets 7 to 10\. It goes down while the open G on count 2 of measure 2 sounds, and back up during the one on count 2 of measure 3\. Measure 4 ends in a D chord shape: A is the 2nd string at fret 10, F♯ the 3rd string at fret 11, and D the 4th string at fret 12 and the 1st string at fret 12\.<\/li>/);
    // Measure 7 starts as the other fiddle tune does.
    const four = (p, line, m) => p[line].notes.filter(n => barNo(n) + 1 - p.lead === m).slice(0, 4), dream = dreamParts()[0];
    for (const [p, m] of [[a, 7], [b, 7], [dream, 1]]) assert.deepStrictEqual([four(p, 'tune', m).map(noteName).join(' '), four(p, 'brk', m).map(written).join(' ')], ['G F♯ G D', 't5.0 m1.4 t5.0 i2.3'], p.id);
    assert.match(SNG_HTML, /<li><b>You may know measure 7\.<\/b> In both parts it starts G, F♯, G, D, as measure 1 of the first part of “Devil's Dream” does, and the hand picks them the same way\.<\/li>/);
    // Every note that is not the tune's is in the chord named over it.
    for (const p of [a, b]) for (const n of p.brk.notes) {
        const mine = p.tune.notes.find(x => x.t === n.t);
        if (mine && samePitch(p, mine) === n) continue;
        assert.ok(ARKANSAS_TONES[chordOver(p, n)].includes(noteName(n)), onCount(p, n) + ', ' + noteName(n) + ' under ' + chordOver(p, n));
    }
});

test('second fiddle tune break: either part can follow either, and what the two tabs ask is what they play', () => {
    const [a, b] = parts(ARKANSAS), first = named(a.id), second = named(b.id);
    // Half a measure of open strings ends each: four of them rolled, or a pinch and a rest.
    assert.deepStrictEqual([a, b].map(p => between(p, timeOf(8, 3), timeOf(9, 1)).map(n => n.t % T.MEASURE / 4 + 1 + ' ' + written(n))), [['3 i3.0', '3.5 m1.0', '4 t5.0', '4.5 i2.0'], ['3 m1.0', '3 i3.0']]);
    assert.deepStrictEqual([a, b].map(p => p.brk.rests.map(r => [r.t, r.len])), [[], [[timeOf(8, 4), 4]]]);
    assert.match(SNG_HTML, /<li><b>Two endings\.<\/b> The first part rolls on over four open strings\. The second stops on a pinch and a rest\. Both leave time to go up the neck, so either part can follow either, and each can be played twice\.<\/li>/);
    // What it comes to for another tune. The rolls, the lead-in and the pairs are checked in the test above.
    assert.match(SNG_HTML, /<li><b>Take it to another fast tune\.<\/b> Where the tune repeats a note, put the index on it and fill with the middle finger and thumb\. Where it rests, lead up to its next note\. Up the neck, pull off where it goes down and change string where it goes up\.<\/li>/);
    // Played on into each other, all four joins still pass every rule.
    const runOn = (x, y) => Object.assign({}, first, { chords: x.chords.concat(y.chords), tab: x.tab + ' | ' + y.tab, outside: [x, y].flatMap(l => l.outside || []).slice(0, 1) });
    for (const [x, y] of [[first, first], [first, second], [second, second], [second, first]]) {
        const both = runOn(x, y);
        assert.strictEqual(T.read(both).measures, 16);
        passes(both, x.id + ' run on into ' + y.id);
    }
    // The same check on an ending that passes alone but has its pinch last: the join is what is refused.
    const late = Object.assign({}, second, { tab: second.tab.replace('m1.0+i3.0:4 r:4', 'r:6 m1.0+i3.0') });
    assert.notStrictEqual(late.tab, second.tab);
    passes(late, 'the late ending alone');
    refuses(runOn(late, second), 'measure 9, count 1, string 1 fret 12: the middle picks twice in a row');
    // What they say of where they come from.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are read from the piano part of that sheet [17], moved from D down to G.');
    assert.strictEqual(second.from, first.from);
    // What the first asks. The index and the lead-in are checked above. The one note of the tune on a beat that no finger picks is the same in both parts.
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard. In measures 3 and 4 the index has the tune, on the 3rd string too: say whether it comes out as strong as the thumb does in measures 1 and 2. The tune rests on count 4 of measure 4, and the tab has D and a hammer-on to F♯ there: say whether they lead well into measure 5. The A on count 2 of measure 8 is hammered on, and every other note of the tune on a beat is picked: check that it is as loud as they are.');
    const slurred = p => p.tune.notes.filter(n => n.t % 4 === 0 && !'tim'.includes(samePitch(p, n).by)).map(n => noteName(n) + ' ' + onCount(p, n) + ' ' + samePitch(p, n).by);
    assert.deepStrictEqual([slurred(a), slurred(b)], [['A first 8 count 2 h'], ['A second 8 count 2 h']]);
    assert.deepStrictEqual([...new Set(between(a, timeOf(3, 1), timeOf(5, 1)).filter(n => n.by === 'i').map(n => n.s))].sort(), [2, 3]);
    // What the second asks: the moves, the shape and the low D in it, the last pinch, and the same measures an octave lower.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. Check the fretting hand by itself: it moves down two frets under the open G of measure 2, back up under the second open G of measure 3, and down to the first frets while the D that ends measure 6 is held. Measure 4 ends in a D chord shape at frets 10 to 12: check that it rings, and that the tune’s low D can be heard on the 4th string. The last pinch is the index and middle fingers, since the thumb has just picked F♯: check that it is comfortable. Then say whether you would rather have measures 1 to 6 an octave lower, in the first four frets.');
    assert.deepStrictEqual([2, 3].map(m => between(b, timeOf(m, 1), timeOf(m + 1, 1)).filter(n => n.s === 5).map(n => onCount(b, n))), [['second 2 count 2'], ['second 3 count 1', 'second 3 count 2']]);
    const held = between(b, timeOf(6, 4), timeOf(7, 1)), low = samePitch(b, b.tune.notes.find(n => n.t === timeOf(4, 4)));
    assert.deepStrictEqual([held.map(n => [written(n), n.len]), b.brk.notes.find(n => n.t >= timeOf(7, 1) && n.f).f, written(low) + ' ' + noteName(low)], [[['m1.0', 4]], 4, 't4.12 D']);
    const last = b.brk.notes.slice(-3);
    assert.deepStrictEqual([last.map(n => written(n) + ' ' + noteName(n)), last[1].t - last[0].t, last[2].t - last[1].t], [['t4.4 F♯', 'm1.0 D', 'i3.0 G'], 2, 0]);
    assert.ok(between(b, 0, timeOf(7, 1)).every(n => [1, 2, 3, 4].some(s => high(n) - 12 - T.OPEN[s] >= 0 && high(n) - 12 - T.OPEN[s] <= 4)));
    // What the page says is its own.
    assert.match(SNG_HTML, /<li>The three breaks on “Arkansas Traveler” are this page's own\. So are keeping them to the length of the melody tabs and at their height, and the advice in each for another tune, which comes from working this one out and not from a source\. So are, in the rolled one, the seven notes that are changed, the two notes that fill a rest, every high G on the open 5th string, and which notes are slurred and not picked\. In the single-string one so are the twenty-three notes that are added and the string each note is on\. In the melodic one so are the twenty-four notes that are added, the two D's an octave up, every place that is not the melodic page's scale's, and the fingers of the fretting hand\. No banjo arrangement of the tune was read or heard for any of the three, Don Reno's included\.<\/li>/);
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

test('second fiddle tune break: its chords are the left hand of the 1859 piano part, moved from D down to G, and the page’s table and what it says of the reading are that reading', () => {
    const [a, b] = parts(ARKANSAS), rows = [], bare = [], short = [], low = [], rests = [];
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, inG = midi => T.NAMES[(midi + 5) % 12];
    const midiOf = x => { const [, name, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(x); return 12 * (Number(octave) + 1) + STEP[name] + (sharp ? 1 : 0); };
    /** The plainest chord that has all these notes. One note alone is the chord named for it, or if none is, the one chord that has it. */
    const nameOf = notes => {
        const set = [...new Set(notes.map(midi => midi % 12))], fit = Object.keys(ARKANSAS_IN_D).filter(x => set.every(q => ARKANSAS_IN_D[x].split(' ').map(pc).includes(q)));
        if (set.length === 1) return fit.find(x => pc(x) === set[0]) || (fit.length === 1 ? fit[0] : '');
        return fit.sort((x, y) => ARKANSAS_IN_D[x].length - ARKANSAS_IN_D[y].length)[0] || '';
    };
    for (const p of [a, b]) {
        const chords = named(p.id).chords, title = p.part[0].toUpperCase() + p.part.slice(1);
        const read = LEFT_HAND_1859[p.part].split(' | ').map(bar => bar.split(' ').map(cell => (cell === 'r' ? [] : cell.split('+').map(midiOf))));
        assert.deepStrictEqual([read.map(bar => bar.length), chords.length], [Array(8).fill(4), 8], p.part + ': the left hand was not read whole');
        read.forEach((bar, k) => {
            // A beat of the print is two of its eighth notes and half a measure of the tab, and one chord names it.
            const halves = [bar.slice(0, 2), bar.slice(2)].map((two, half) => {
                const notes = two.flat(), chord = nameOf(notes), at = p.part + ' ' + (k + 1), name = aFifthDown(chord), have = [...new Set(notes.map(inG))];
                assert.ok(chord && two[0].length, at + ' has a chord with no name');
                if (!two[1].length) rests.push(at + ' count ' + (2 * half + 2));
                if (have.length === 1) bare.push([at, have[0], name]);
                else {
                    const lacks = ARKANSAS_TONES[name].filter(n => !have.includes(n));
                    // “And the tune has it each time.”
                    for (const n of lacks) assert.ok(p.tune.notes.some(x => Math.floor(x.t / 8) === 2 * k + half && noteName(x) === n), at + ': the tune has no ' + n);
                    if (lacks.length) short.push([at, name, lacks.join(' and ')]);
                }
                if (inG(Math.min(...notes)) !== name[0]) low.push([at, name, inG(Math.min(...notes))]);
                return { chord, name, rest: !two[1].length };
            });
            assert.deepStrictEqual(chords[k], halves[0].name === halves[1].name ? halves[0].name : halves.map(h => h.name), p.part + ' ' + (k + 1));
            rows.push([title + ' ' + (k + 1), halves.map(h => h.chord + (h.rest ? ', then no chord' : '')).join('&nbsp;· '), [].concat(chords[k]).join(', then ')]);
        });
    }
    assert.deepStrictEqual([a, b].map(p => named(p.id).chords), [['G', 'G', ['G', 'D'], ['G', 'D'], 'G', 'G', ['G', 'C'], ['D', 'G']], [['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'C'], ['D', 'G']]]);
    assert.deepStrictEqual(table('arkansas-chords'), rows);
    assert.strictEqual(rows.length, 8 + 8);
    assert.match(SNG_HTML, /<caption>The chords of “Arkansas Traveler,” measure by measure, as the piano part has them<\/caption>\s*<thead><tr><th scope="col">Measure<\/th><th scope="col">Piano part, in D<\/th><th scope="col">Named, in G<\/th><\/tr><\/thead>/);
    // The tab is a fifth under the print, and one of the print's beats, four of its sixteenth notes, is half a measure.
    for (const p of [a, b]) assert.deepStrictEqual([SONGS[p.tuneId].move, 4 * SONGS[p.tuneId].unit], [-7, T.MEASURE / 2], p.tuneId);
    assert.deepStrictEqual(Object.keys(ARKANSAS_IN_D).map(x => aFifthDown(x) + ' for ' + x), ['G for D', 'C for G', 'D for A', 'D7 for A7']);
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the left hand of its piano part \[17\], because the right hand plays the tune\. The print is in D and the tab in G, so each name is a fifth lower: G for D, C for G, D for A and D7 for A7\. The lines below use the names in G\.<\/li>/);
    assert.match(sectionOf('arkansas-break'), /<li>“First” and “Second” are the tune's two parts\. One beat of the print is half a measure of the tab, and the dot parts the two\.<\/li>/);
    // The names that rest on one note at a time, and the B that is taken as part of G.
    assert.deepStrictEqual(bare, [['first 1', 'G', 'G'], ['first 1', 'G', 'G'], ['first 2', 'G', 'G'], ['first 2', 'G', 'G'], ['first 3', 'B', 'G'], ['first 3', 'D', 'D'], ['first 4', 'G', 'G'], ['first 4', 'D', 'D'],
        ['first 5', 'G', 'G'], ['first 5', 'G', 'G'], ['first 6', 'G', 'G'], ['first 6', 'G', 'G'], ['first 8', 'D', 'D'], ['first 8', 'G', 'G'], ['second 8', 'D', 'D'], ['second 8', 'G', 'G']]);
    assert.match(SNG_HTML, /<li>Some names rest on very little\. In measures 1, 2, 5 and 6 of the first part the left hand has only G's, high and low\. In its measures 3 and 4, and in measure 8 of both parts, it has one note at a time: B then D, G then D, and D then G\. This page takes each as the note its chord is named for, and the B as part of G\.<\/li>/);
    // The notes its fuller chords are short of.
    assert.deepStrictEqual(short, [['first 7', 'C', 'G'], ['second 1', 'D7', 'A'], ['second 2', 'D', 'F♯'], ['second 3', 'D7', 'A'], ['second 5', 'D7', 'A'], ['second 6', 'D', 'F♯'], ['second 7', 'C', 'G']]);
    assert.match(SNG_HTML, /<li>Three chords are missing a note in the left hand, and the tune has it each time: G in the C of measure 7, A in the D7, and F♯ in the D of measures 2 and 6 of the second part\.<\/li>/);
    // Where the lowest note is not the one the chord is named for, and where that hand rests.
    assert.deepStrictEqual(low, [['first 3', 'G', 'B'], ['second 1', 'D7', 'F♯'], ['second 3', 'D7', 'F♯'], ['second 5', 'D7', 'F♯']]);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. Under the D7 the lowest note is F♯, and under the G of measure 3 of the first part it is B\.<\/li>/);
    assert.deepStrictEqual(rests, ['first 4 count 4', 'second 4 count 4', 'second 8 count 4']);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “Arkansas Traveler” were read by eye from the left hand of the piano part on one scan of the 1859 sheet, on enlarged images, and most of its notes were measured on the page image too\. \[17\] The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
});

// ---- The second fiddle tune in single-string style --------------------------------

const ARKANSAS_SINGLE = { first: ['brk-arkansas-a', 'brk-arkansas-a-single'], second: ['brk-arkansas-b', 'brk-arkansas-b-single'] };
/** The notes of a break that the tune has none of its own under, each with the tune's note before it and the one after. */
const addedTo = p => p.brk.notes.filter(n => !p.tune.notes.some(x => x.t === n.t)).map(n => ({ n, from: p.tune.notes.filter(x => x.t < n.t).pop(), next: p.tune.notes.find(x => x.t > n.t) }));

test('second fiddle tune, single string: all 100 notes of the tune are picked in it at their own count and pitch, over the rolled break’s chords, and thirty-five are on another string', () => {
    const [a, b] = parts(ARKANSAS_SINGLE), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), kept = [], moved = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l), l.chords], ['single-string', 'break', 'G major', [], named(ARKANSAS[p.part][1]).chords], p.id);
        assert.deepStrictEqual([p.tune.measures, p.brk.measures], [8, 8], p.id);
        // Every note is picked: the thumb on the beats and the index between, nothing slurred and nothing pinched.
        assert.ok(p.brk.notes.every(n => n.by === (n.t % 4 ? 'i' : 't')) && new Set(p.brk.notes.map(n => n.t)).size === p.brk.notes.length, p.id);
        kept.push(p.tune.notes.filter(n => samePitch(p, n)).length);
        moved.push(p.tune.notes.filter(n => samePitch(p, n).s !== n.s).length);
        assert.strictEqual(p.tune.notes.filter(n => place(samePitch(p, n)) !== place(n)).length, moved[moved.length - 1], p.id);
        // The melody tabs are the print’s [17], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.strictEqual(print.filter(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)).length, print.length, p.id);
    }
    assert.deepStrictEqual([kept, moved, a.tune.notes.length, b.tune.notes.length], [[43, 57], [15, 20], 43, 57]);
    assert.deepStrictEqual([a, b].map(p => addedTo(p).map(x => onCount(p, x.n).replace(/^\w+ (\d) count /, '$1.') + ' ' + noteName(x.n)).join(', ')), [
        '1.3.5 F♯, 1.4.5 E, 2.1.5 G, 2.3.5 F♯, 2.4.5 F♯, 3.1.5 B, 3.3.5 D, 3.4.5 C, 4.1.5 D, 4.2.5 G, 4.3.5 D, 4.4 D, 4.4.5 F♯, 5.3.5 F♯, 5.4.5 E, 6.1.5 G, 6.3.5 F♯, 6.4.5 D, 8.3.5 B, 8.4 D',
        '2.4.5 F♯, 4.3.5 D, 4.4.5 F♯']);
    assert.match(SNG_HTML, /<h2 id="arkansas-break-single-title">The second fiddle tune in single-string style<\/h2>\s*<p class="small prose">“Arkansas Traveler” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-arkansas-a-single"><\/div>\s*<div data-lick="brk-arkansas-b-single"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The whole tune is here\.<\/b> All 100 of its notes are picked, each at its own count and pitch\. Thirty-five of them are on another string than in the melody tabs, so that the fretting hand can stay in one place\.<\/li>/);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'Eight measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the tune is picked, at the melody tab’s count and pitch. Fifteen of its 43 notes are on another string, which keeps every fretted note at frets 2 to 5. Twenty notes are added, in the gaps and the rests. Measures 5 and 6 are measures 1 and 2 again up to the last note, which is D here, on the way to the high G. The last three notes are open strings, which is the time to go up the neck for the second part.');
    assert.strictEqual(second.use, 'Eight measures, one for each measure of the melody tab and at the same height. Every note of the tune is picked again, and twenty of its 57 notes are on another string. Measures 1 to 6 are at frets 9 to 12. The one open string in them is the D that ends measure 6, which is the time to come down. Three notes are added, in measures 2 and 4. Measures 5 and 6 are measures 1 and 2 again up to that D. Measures 7 and 8 are the first part’s up to the last G, which has a rest after it.');
    assert.deepStrictEqual([bars[0][4] === bars[0][0], bars[0][5] === bars[0][1].replace(/i4\.4$/, 'i2.3'), bars[0][7].endsWith(' t3.0 i2.0 t1.0:4')], [true, true, true]);
    assert.deepStrictEqual([bars[1][4] === bars[1][0], bars[1][5] === bars[1][1].replace('t4.12 i3.11', 't1.0:4'), bars[1][6] === bars[0][6], bars[1][7] === bars[0][7].replace('t3.0 i2.0 t1.0:4', 't3.0:4 r:4')], [true, true, true, true]);
    // The one note from outside the scale is the tune's own, and the melody tab's reason for it stands.
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    // No measure of either tab is a measure of another tab on any page, but for the one the two parts share and the one that is the melody tab's.
    for (const [l, shared] of [[first, [7]], [second, [1, 5, 7]]]) {
        const others = new Set(LICKS.filter(x => x !== l).flatMap(x => x.tab.split(' | ')));
        assert.deepStrictEqual(l.tab.split(' | ').flatMap((m, i) => (others.has(m) ? [i + 1] : [])), shared, l.id);
    }
    assert.deepStrictEqual([1, 5].map(m => bars[1][m - 1] === named(b.tuneId).tab.split(' | ')[m - 1]), [true, true]);
});

test('second fiddle tune, single string: each part keeps the hand in four frets that hold a shape for every chord, and what fills a gap goes by the tune’s next note', () => {
    const [a, b] = parts(ARKANSAS_SINGLE), up = b.brk.notes.filter(n => n.t < timeOf(7, 1)), own = sectionOf('arkansas-break-single');
    const span = ns => { const f = ns.map(n => n.f).filter(Boolean); return [Math.min(...f), Math.max(...f)]; };
    assert.deepStrictEqual([span(a.brk.notes), span(up), span(b.brk.notes.filter(n => n.t >= timeOf(7, 1)))], [[2, 5], [9, 12], [2, 5]]);
    assert.deepStrictEqual(up.filter(n => !n.f).map(n => onCount(b, n) + ' ' + noteName(n) + ' for ' + n.len), ['second 6 count 4 D for 4']);
    // Two notes in a row at one fret on neighbouring strings: one finger has both.
    const flat = [a, b].flatMap(p => p.brk.notes.flatMap((n, i, ns) => (i && n.f && n.f === ns[i - 1].f && Math.abs(n.s - ns[i - 1].s) === 1 && n.t - ns[i - 1].t === 2 ? [noteName(ns[i - 1]) + ' ' + noteName(n) + ' at ' + n.f] : [])));
    assert.deepStrictEqual([flat.length, sorted([...new Set(flat)])], [9, ['A C at 10', 'B D at 12', 'E G at 5', 'G B at 12']]);
    assert.match(own, /<li><b>One place for each part\.<\/b> The first part is at frets 2 to 5\. The second is at frets 9 to 12, until it comes down for its last two measures\. Each fret has its own finger\. Nine times two notes in a row are at one fret on neighbouring strings, as E and G are at fret 5: the same finger frets both, moving over in time\.<\/li>/);
    // The shapes, as this page gives them, are the single-string page's: each is there under its name or is one of those moved along the neck.
    const shape = (text, chord, kind) => { const m = new RegExp(chord + ' is the ' + kind + '(?: shape, ([\\d ]+)| at fret (\\d+))\\.').exec(text); return m[1] ? m[1].split(' ').map(Number) : Array(4).fill(Number(m[2])); };
    const plain = own.replace(/&nbsp;/g, ' '), low = plain.match(/<li>Frets 2 to 5: .*<\/li>/)[0], top = plain.match(/<li>Frets 9 to 12: .*<\/li>/)[0], there = file('single-string/index.html');
    const SHAPES = [['G', low, 'F'], ['D', low, 'D'], ['C', low, 'barre'], ['G', top, 'barre'], ['D', top, 'F']].map(([chord, text, kind]) => [chord, kind, shape(text, chord, kind), text === low ? [2, 5] : [9, 12]]);
    assert.deepStrictEqual(SHAPES.map(s => s.slice(0, 3).join(' ')), ['G F 5,4,3,5', 'D D 4,2,3,4', 'C barre 5,5,5,5', 'G barre 12,12,12,12', 'D F 12,11,10,12']);
    for (const [chord, kind, frets, [from, to]] of SHAPES) {
        assert.deepStrictEqual(sorted(new Set(frets.map((f, i) => T.NAMES[T.pitch(4 - i, f) % 12]))), sorted(ARKANSAS_TONES[chord]), chord + ' ' + kind);
        assert.ok(frets.every(f => f >= from && f <= to), chord + ' ' + kind + ' is not under the hand');
        const model = { F: [3, 2, 1, 3], D: [4, 2, 3, 4], barre: [2, 2, 2, 2] }[kind];
        assert.strictEqual(new Set(frets.map((f, i) => f - model[i])).size, 1, chord + ' is not the ' + kind + ' shape');
    }
    for (const text of ['F shape, 4th string to 1st: F is <b class="mark">3 2 1 3</b>, G is <b class="mark">5 4 3 5</b>', 'D is <b class="mark">12 11 10 12</b>', 'D shape: D is <b class="mark">4 2 3 4</b>', 'A is fret <b class="mark">2</b>, C is fret <b class="mark">5</b>']) assert.ok(there.includes(text), text);
    // They cover the tab: the first part needs G, D and C, the second G and D (its D7 is that D with the tune's C) up to the measures that come down.
    assert.deepStrictEqual([sorted(new Set(halvesOf(a))), sorted(new Set(halvesOf(b).slice(0, 12)))], [['C', 'D', 'G'], ['D', 'D7', 'G']]);
    assert.match(own, /<li><b>The chords are in the same place,<\/b> in the three shapes on <a href="\.\.\/single-string\/#positions">the single-string page<\/a>, from the 4th string to the 1st:\s*<ul class="plain">\s*<li>Frets 2 to 5: G is the F shape, 5&nbsp;4&nbsp;3&nbsp;5\. D is the D shape, 4&nbsp;2&nbsp;3&nbsp;4\. C is the barre at fret 5\.<\/li>\s*<li>Frets 9 to 12: G is the barre at fret 12\. D is the F shape, 12&nbsp;11&nbsp;10&nbsp;12\.<\/li>\s*<\/ul>\s*<\/li>/);
    // The held notes with nothing after them are the two it names.
    assert.deepStrictEqual([a, b].map(p => p.tune.notes.filter(n => n.len > 2 && !addedTo(p).some(x => x.from === n)).map(n => onCount(p, n) + ' ' + noteName(n))), [[], ['second 6 count 4 D', 'second 8 count 3 G']]);
    // What each added note is, by where the tune goes next. The page’s list leaves out the end of measure 4 and the end of the first part, which have points of their own.
    const kinds = { again: [], third: [], step: [], octave: [], rest: [], other: [] };
    for (const p of [a, b]) for (const { n, from, next } of addedTo(p)) {
        const near = next && next.t - n.t === 2, chord = chordOver(p, n), leap = near && high(next) - high(from), into = near && (barNo(next) !== barNo(n) || chordOver(p, next) !== chord);
        const above = nearest(high(from), 1, m => ARKANSAS_TONES[chord].includes(T.NAMES[m % 12])), between = high(from) < high(n) && high(n) < (near ? high(next) : 0);
        const kind = !near ? 'rest' : n.t - from.t !== 2 ? 'other' : leap === 12 && ARKANSAS_TONES[chord].includes(noteName(n)) ? 'octave' : into && Math.abs(high(next) - high(n)) <= 2 ? 'step'
            : !leap && high(n) === above ? 'again' : (leap === 3 || leap === 4) && between ? 'third' : 'other';
        kinds[kind].push(onCount(p, n) + ' ' + [from, n].concat(near ? next : []).map(noteName).join(' '));
    }
    assert.deepStrictEqual(kinds, {
        again: ['first 2 count 1.5 D G D', 'first 3 count 1.5 G B G', 'first 3 count 3.5 A D A', 'first 4 count 1.5 B D B', 'first 6 count 1.5 D G D'],
        third: ['first 1 count 3.5 E F♯ G', 'first 2 count 3.5 E F♯ G', 'first 5 count 3.5 E F♯ G', 'first 6 count 3.5 E F♯ G'],
        step: ['first 1 count 4.5 G E D', 'first 2 count 4.5 G F♯ G', 'first 3 count 4.5 A C B', 'first 4 count 2.5 B G A', 'first 5 count 4.5 G E D', 'second 2 count 4.5 D F♯ G'],
        octave: ['first 6 count 4.5 G D G', 'second 4 count 4.5 D F♯ D'],
        rest: ['first 4 count 3.5 A D', 'first 4 count 4 A D', 'first 8 count 3.5 G B', 'first 8 count 4 G D'],
        other: ['first 4 count 4.5 A F♯ G', 'second 4 count 3.5 A D D']
    });
    assert.match(own, /<li><b>What fills a gap\.<\/b> Where the tune holds a note, the index adds one after it, but for the D that ends measure 6 of the second part and that part's last G\. Which one depends on where the tune goes next:\s*<ul class="plain">\s*<li>The same note again: the next note of the chord above it\. D&nbsp;G&nbsp;D in measure 2 of the first part, G&nbsp;B&nbsp;G and A&nbsp;D&nbsp;A in its measure 3, B&nbsp;D&nbsp;B in its measure 4\.<\/li>\s*<li>Up a third: the note between\. E&nbsp;F♯&nbsp;G in its measures 1 and 2\.<\/li>\s*<li>Into a new measure or a new chord: a note a step from the next one\. E before D, F♯ before G, C before B, G before A\.<\/li>\s*<li>Up an octave: a note of the chord on the way\. G&nbsp;D&nbsp;G into measure 7 of the first part, D&nbsp;F♯&nbsp;D into measure 5 of the second\.<\/li>\s*<\/ul>\s*<\/li>/);
    // The end of measure 4: the same four notes over D in both parts, an octave apart, and the rolled break's.
    const four = (p, id) => T.read(named(id)).notes.filter(n => n.t >= timeOf(4, 3) && n.t < timeOf(5, 1)), whole = id => T.read(named(id)).notes.filter(n => barNo(n) === 3).map(n => [n.t, n.s, n.f]);
    const [lowEnd, highEnd] = [a, b].map(p => four(p, p.id));
    assert.deepStrictEqual([lowEnd.map(noteName).join(' '), highEnd.map((n, i) => high(n) - high(lowEnd[i])), [a, b].map(p => halvesOf(p)[7])], ['A D D F♯', [12, 12, 12, 12], ['D', 'D']]);
    assert.deepStrictEqual([a.tune.rests[0].t, four(a, ARKANSAS.first[1]).slice(2).map(place), lowEnd.slice(2).map(place)], [timeOf(4, 4), ['4.0', '4.4'], ['4.0', '4.4']]);
    assert.deepStrictEqual(whole(b.id), whole(ARKANSAS.second[1]));
    assert.match(own, /<li><b>Measure 4 ends alike in both parts:<\/b> A&nbsp;D&nbsp;D&nbsp;F♯ over D, an octave apart\. In the first part the last two fill the tune's rest, as in the rolled break\. In the second the whole measure has the rolled break's notes, each at the same string and fret\. Play the two one after the other to hear what the picking changes\.<\/li>/);
    assert.match(own, /<li><b>Take it to another tune\.<\/b> Find four frets that have the tune in them and a shape for each of its chords\. Give the thumb the beats\. Then use the list above for the gaps\.<\/li>/);
});

test('second fiddle tune, single string: the six crossings, and the keys the second part moves to, are as the page says', () => {
    const [a, b] = parts(ARKANSAS_SINGLE), own = sectionOf('arkansas-break-single');
    // The index on a lower string straight after the thumb, two counts apart.
    const back = ns => ns.flatMap((n, i) => (i && n.by === 'i' && ns[i - 1].by === 't' && n.t - ns[i - 1].t === 2 && n.s > ns[i - 1].s ? [barNo(n) + 1 + ' ' + noteName(ns[i - 1]) + ' to ' + noteName(n)] : []));
    assert.deepStrictEqual([a, b].map(p => back(p.brk.notes)), [['7 D to C', '8 A to F♯'], ['2 A to F♯', '6 A to F♯', '7 D to C', '8 A to F♯']]);
    assert.deepStrictEqual([a, b].map(p => back(p.tune.notes).length), [5, 6]);
    assert.ok(back(T.read(named('ss-three-a-string')).notes).length && named('ss-three-a-string').title === 'Three notes a string');
    assert.match(file('single-string/index.html'), /<section class="card" id="right-hand"(?:(?!<\/section>)[\s\S])*data-lick="ss-three-a-string"/);
    assert.match(own, /<li><b>The picking hand\.<\/b> After the thumb, the index picks the same string or a higher one, all but six times\. It goes back to a lower one from D to C in measure 7 and from A to F♯ in measure 8, in both parts, and from A to F♯ in measures 2 and 6 of the second\. The melody tabs have that crossing eleven times\. The drill for it is “Three notes a string,” on <a href="\.\.\/single-string\/#right-hand">the single-string page<\/a>\.<\/li>/);
    // The second part up to its open D, moved down the neck: five frets for the print's key and seven for C, with every note still on the neck.
    const line = b.brk.notes.filter(n => n.t < timeOf(6, 4)), print = fromPrint(SONGS[b.tuneId], T.MEASURE);
    assert.ok(line.every(n => n.f) && !b.brk.notes[line.length].f && b.brk.notes[line.length].t === timeOf(6, 4));
    for (const [down, key, frets] of [[5, 'D', [4, 7]], [7, 'C', [2, 5]]]) {
        const f = line.map(n => n.f - down);
        assert.deepStrictEqual([Math.min(...f), Math.max(...f), T.NAMES[(pc('G') - down + 12) % 12]], [...frets, key]);
    }
    // The print is in D, a fifth above the tab: five frets down is the print's own notes an octave lower.
    assert.strictEqual(SONGS[b.tuneId].move, -7);
    assert.ok(b.tune.notes.filter(n => n.t < timeOf(6, 4)).every((n, i) => high(samePitch(b, n)) - 5 === print.notes[i].midi + 7 - 12));
    assert.match(own, /<li><b>Another key\.<\/b> Up to the open D that ends measure 6, the second part has no open string\. So that much of it moves whole, as the line on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a> does\. Five frets down, at frets 4 to 7, it is in D, the key of the print\. Seven down, at frets 2 to 5, it is in C\.<\/li>/);
    assert.match(file('breaks/index.html'), /<section class="card" id="c-and-d"(?:(?!<\/section>)[\s\S])*A single-string line with no open string moves whole: five frets up for C, seven for D\./);
    // The recording the page sends a reader to is on that list.
    assert.match(file('breaks/index.html'), /<section class="card" id="listen"(?:(?!<\/section>)[\s\S])*<li><b>Don Reno, “Arkansas Traveler\.”<\/b>/);
    assert.match(own, /<p class="small prose">Don Reno's “Arkansas Traveler” is on the listening list on <a href="\.\.\/breaks\/#listen">the page on building a break<\/a>\.<\/p>/);
});

test('second fiddle tune, single string: either part can follow either, in this style or rolled, and what the two tabs ask is what they play', () => {
    const [a, b] = parts(ARKANSAS_SINGLE), first = named(a.id), second = named(b.id), rolled = Object.values(ARKANSAS).map(ids => named(ids[1]));
    assert.deepStrictEqual([a, b].map(p => between(p, timeOf(8, 3), timeOf(9, 1)).map(n => written(n) + ' ' + noteName(n))), [['t3.0 G', 'i2.0 B', 't1.0 D'], ['t3.0 G']]);
    assert.deepStrictEqual([a, b].map(p => p.brk.rests.map(r => [r.t, r.len])), [[], [[timeOf(8, 4), 4]]]);
    // Played on into each other, each measure by the rules of its own style: all four joins here, and the eight with the rolled break.
    const pairs = [first, second].flatMap(x => [first, second].map(y => [x, y])).concat([first, second].flatMap(x => rolled.flatMap(y => [[x, y], [y, x]])));
    assert.strictEqual(pairs.length, 12);
    // The last pick before the join and the first after it: a beat apart, or another finger on another string.
    const meets = (x, y) => { const ends = T.read(x).notes, last = ends.filter(n => n.t === ends[ends.length - 1].t), start = T.read(y).notes[0]; return 8 * T.MEASURE - last[0].t >= 4 || last.every(n => n.by !== start.by && n.s !== start.s); };
    for (const [x, y] of pairs) {
        assert.strictEqual(T.read(joined(x, y)).measures, 16);
        passes(joined(x, y), x.id + ' run on into ' + y.id);
        assert.ok(meets(x, y), x.id + ' into ' + y.id);
    }
    // The same check on an ending that passes alone but has a late note on the 1st string, where the second part starts: the join is what is caught.
    const late = Object.assign({}, second, { tab: second.tab.replace('t3.0:4 r:4', 't3.0 r:4 i1.0') });
    assert.notStrictEqual(late.tab, second.tab);
    passes(late, 'the late ending alone');
    assert.deepStrictEqual([meets(late, second), meets(late, first)], [false, true]);
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> The first part ends G&nbsp;B&nbsp;D on three open strings\. The second ends on G, the open 3rd string, and a rest\. The fretting hand is free there, so either part can follow either, in this style or rolled, and each can be played twice\.<\/li>/);
    // What they say of where they come from.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.');
    assert.strictEqual(second.from, first.from);
    // What the first asks: the row on the 4th string, the two places of one G, and E and G side by side.
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard through the notes that are added. From count 3 of measure 1 to the start of measure 3, thirteen notes in a row are on the 4th string: check that they come out even. The low G is sometimes the open 3rd string and sometimes the 4th string at fret 5: listen for whether the two sound alike. In measure 7, E and G are next to each other at fret 5: say whether you lay one finger across the two strings or use two.');
    const row = a.brk.notes.filter(n => n.t >= timeOf(1, 3) && n.t <= timeOf(3, 1)), after = a.brk.notes.find(n => n.t > timeOf(3, 1)), before = a.brk.notes.filter(n => n.t < timeOf(1, 3)).pop();
    assert.deepStrictEqual([row.length, new Set(row.map(n => n.s)).size, row[0].s, after.s, before.s], [13, 1, 4, 3, 3]);
    assert.deepStrictEqual(sorted(new Set(a.brk.notes.filter(n => high(n) === T.pitch(3, 0)).map(place))), ['3.0', '4.5']);
    const seven = between(a, timeOf(7, 3), timeOf(7, 4));
    assert.deepStrictEqual(seven.map(n => noteName(n) + ' ' + place(n)), ['E 2.5', 'G 1.5']);
    // What the second asks: the hand at frets 9 to 12, the melody tab's other place, the crossing, the key of D, and the one recording it could be too near.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. Measures 1 to 6 are at frets 9 to 12, a finger to a fret: check that the hand can stay there. The melody tab has measures 2, 3 and 6 at frets 7 to 10: say which you would rather have. In measures 2 and 6 the index goes back to a lower string straight after the thumb, from A to F♯: check that it comes out even. Then play measures 1 to 5 five frets lower and say whether it is the tune in D. If you know Don Reno’s “Arkansas Traveler,” say whether this is too close to it to publish.');
    const tuneAt7 = [2, 3, 6].map(m => { const f = b.tune.notes.filter(n => barNo(n) + 1 === m && n.f).map(n => n.f); return [Math.min(...f), Math.max(...f)]; });
    assert.deepStrictEqual([Math.min(...tuneAt7.map(x => x[0])), Math.max(...tuneAt7.map(x => x[1]))], [7, 10]);
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- The second fiddle tune in melodic style --------------------------------------

const ARKANSAS_MELODIC = { first: ['brk-arkansas-a', 'brk-arkansas-a-melodic'], second: ['brk-arkansas-b', 'brk-arkansas-b-melodic'] };
/** Where the melodic page has each note, by pitch: its scale tabs, its tab of the notes above the high G, and the low E and D that it gives in words. */
const scalePlaces = () => new Map(melScale().concat(T.read(named('mel-above')).notes).map(n => [high(n), place(n)]).concat([[T.pitch(4, 2), '4.2'], [T.pitch(4, 0), '4.0']]));

test('second fiddle tune, melodic: all 100 notes of the tune are picked in it at their own count, two of them an octave up, over the rolled break’s chords, and the twenty-four that are added are the ones it says', () => {
    const [a, b] = parts(ARKANSAS_MELODIC), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), up = [];
    for (const p of [a, b]) {
        const l = named(p.id);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l), l.chords], ['melodic', 'break', 'G major', [], named(ARKANSAS[p.part][1]).chords], p.id);
        assert.deepStrictEqual([p.tune.measures, p.brk.measures], [8, 8], p.id);
        // One note on every count, but where the second part holds the D of measure 6 and its last G.
        assert.deepStrictEqual(p.brk.notes.map(n => n.t), Array.from({ length: 64 }, (_, i) => 2 * i).filter(t => p === a || (t !== timeOf(6, 4.5) && t <= timeOf(8, 3))), p.id);
        for (const n of p.tune.notes) {
            const got = p.brk.notes.find(x => x.t === n.t);
            assert.ok(got && 'tim'.includes(got.by) && noteName(got) === noteName(n), onCount(p, n) + ', ' + noteName(n) + ' is not picked');
            if (high(got) !== high(n)) up.push([onCount(p, n) + ' ' + noteName(n), written(got), high(got) - high(n), written(T.read(named(ARKANSAS[p.part][1])).notes.find(x => x.t === n.t))]);
        }
        // The melody tabs are the print’s [17], so the break is held to the print as well, by pitch.
        const print = fromPrint(SONGS[p.tuneId], T.MEASURE).notes;
        assert.deepStrictEqual([print.length, print.filter(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)).length], p === a ? [43, 41] : [57, 57], p.id);
    }
    assert.deepStrictEqual(up, [['first 2 count 2.5 D', 'm1.0', 12, 'm1.0'], ['first 6 count 2.5 D', 'm1.0', 12, 'm1.0']]);
    assert.match(SNG_HTML, /<h2 id="arkansas-break-melodic-title">The second fiddle tune in melodic style<\/h2>\s*<p class="small prose">“Arkansas Traveler” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-arkansas-a-melodic"><\/div>\s*<div data-lick="brk-arkansas-b-melodic"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The whole tune is here\.<\/b> All 100 of its notes are picked, each at its own count\. Two are an octave up, on the open 1st string as in the rolled break: the second of the two quick D's in measures 2 and 6 of the first part\.<\/li>/);
    // What each added note is, with the tune's note before it and the one after.
    const kinds = { again: [], between: [], end: [], chord: [], last: [], other: [] };
    for (const p of [a, b]) for (const { n, from, next } of addedTo(p)) {
        const near = next && n.t - from.t === 2 && next.t - n.t === 2, beside = near && Math.abs(high(n) - high(from)) <= 2 && T.SCALES['G major'].includes(pcOf(n));
        const kind = !next ? 'last' : beside && high(from) === high(next) ? 'again' : beside && high(from) < high(n) && high(n) < high(next) && high(next) - high(from) <= 3 ? 'between'
            : n.t % T.MEASURE === 14 && place(n) === '1.0' ? 'end' : chordOver(p, n) === 'D' && ARKANSAS_TONES.D.includes(noteName(n)) ? 'chord' : 'other';
        kinds[kind].push(onCount(p, n) + ' ' + [from, n].concat(next || []).map(noteName).join(' '));
    }
    assert.deepStrictEqual(kinds, {
        again: ['first 2 count 1.5 D E D', 'first 3 count 1.5 G F♯ G', 'first 4 count 1.5 B C B', 'first 6 count 1.5 D E D'],
        between: ['first 1 count 3.5 E F♯ G', 'first 2 count 3.5 E F♯ G', 'first 5 count 3.5 E F♯ G', 'first 6 count 3.5 E F♯ G'],
        end: ['first 1 count 4.5 G D D', 'first 2 count 4.5 G D G', 'first 3 count 4.5 A D B', 'first 5 count 4.5 G D D', 'first 6 count 4.5 G D G'],
        chord: ['first 3 count 3.5 A F♯ A', 'first 4 count 3.5 A D G', 'first 4 count 4 A F♯ G', 'first 4 count 4.5 A A G', 'second 2 count 4.5 D A G', 'second 4 count 3.5 A F♯ D', 'second 4 count 4.5 D A D'],
        last: ['first 8 count 3.5 G G', 'first 8 count 4 G D', 'first 8 count 4.5 G B'],
        other: ['first 4 count 2.5 B G A']
    });
    assert.deepStrictEqual([namesFrom(a, 4, 8, 4), [a, b].map(p => addedTo(p).length)], ['A D F♯ A', [21, 3]]);
    // “At the end of a measure, most often the open 1st string”: five of the nine that are added there.
    assert.strictEqual([a, b].flatMap(p => addedTo(p)).filter(x => x.n.t % T.MEASURE === 14).length, 9);
    const slurred = [a, b].map(p => p.brk.notes.flatMap((n, i, ns) => ('tim'.includes(n.by) ? [] : [onCount(p, n) + ' ' + n.by + ' ' + noteName(n) + ', string ' + n.s + ' after string ' + ns[i - 1].s])));
    assert.deepStrictEqual(slurred, [['first 1 count 3.5 h F♯', 'first 2 count 1.5 h E', 'first 2 count 3.5 h F♯', 'first 5 count 3.5 h F♯', 'first 6 count 1.5 h E', 'first 6 count 3.5 h F♯'].map(x => x + ', string 4 after string 4'), []]);
    assert.match(SNG_HTML, /<li><b>The gaps\.<\/b> Before the same note again, the scale note beside it: D&nbsp;E&nbsp;D, G&nbsp;F♯&nbsp;G, B&nbsp;C&nbsp;B\. From E up to G, the F♯ between\. Over D, notes of the chord, as in A&nbsp;D&nbsp;F♯&nbsp;A\. At the end of a measure, most often the open 1st string\. Six times an added E or F♯ is on the string just picked, so it is hammered on\.<\/li>/);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'Eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 43 notes of the tune are picked, each at its own count. Two of them, the second D in measures 2 and 6, are an octave up. Every fretted note is at frets 2 to 5. Twenty-one notes are added, in the gaps and the rests, and six of those are hammered on. Measures 5 and 6 are measures 1 and 2 again. The last four notes are open strings, which is the time to go up the neck for the second part.');
    assert.strictEqual(second.use, 'Eight measures, one for each measure of the melody tab and at the same height. All 57 notes of the tune are picked, each at its own count and pitch. Three are added, over the D chords of measures 2 and 4. Measures 1 to 6 are at frets 9 to 12, but for one G♯ at fret 13. Measures 5 and 6 are measures 1 and 2 again, with the D that ends measure 6 held: that is the time to come down. Measures 7 and 8 are the first part’s up to the last G, which has a rest after it.');
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.');
    assert.strictEqual(second.from, first.from);
    assert.deepStrictEqual([bars[0][4] === bars[0][0], bars[0][5] === bars[0][1], bars[1][4] === bars[1][0], bars[1][5] === bars[1][1].replace('m1.0 i2.10', 'm1.0:4'), bars[1][6] === bars[0][6], bars[1][7] === bars[0][7].replace('i3.0 t5.0 m1.0 i2.0', 'i3.0:4 r:4')], Array(6).fill(true));
    // The one note from outside the scale is the tune's own, and the melody tab's reason for it stands.
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    // No measure of either tab is a measure of another tab on any page, but for the one the two parts share.
    for (const l of [first, second]) {
        const others = new Set(LICKS.filter(x => x !== l).flatMap(x => x.tab.split(' | ')));
        assert.deepStrictEqual(l.tab.split(' | ').flatMap((m, i) => (others.has(m) ? [i + 1] : [])), [7], l.id);
    }
});

test('second fiddle tune, melodic: in ten places quick notes of the tune share a string on the melodic page’s scale, and each time one of them is somewhere else, where the page says', () => {
    const [a, b] = parts(ARKANSAS_MELODIC), home = scalePlaces(), on = n => (home.get(high(n)) || '-')[0], up = b.brk.notes.filter(n => n.t < timeOf(7, 1)), both = a.brk.notes.concat(b.brk.notes);
    // Every note of the key from the low D to the high D, each at one place.
    assert.deepStrictEqual([...home.keys()].sort((x, y) => x - y), Array.from({ length: 25 }, (_, i) => T.OPEN[4] + i).filter(m => T.SCALES['G major'].includes(m % 12)));
    // Quick notes in a row that this scale has on one string, a row at a time.
    const rows = notes => notes.reduce((all, n, i) => (i && n.t - notes[i - 1].t === 2 && on(n) === on(notes[i - 1]) ? all.slice(0, -1).concat([all[all.length - 1].concat(n)]) : all.concat([[n]])), []).filter(r => r.length > 1);
    const moved = [a, b].flatMap(p => rows(p.tune.notes).map(row => {
        const got = row.map(n => p.brk.notes.find(x => x.t === n.t));
        return p.part + ' ' + (barNo(row[0]) + 1) + ' ' + row.map(noteName).join(' ') + ': ' + got.filter((x, i) => place(x) !== home.get(high(row[i]))).map(x => noteName(x) + ' ' + place(x)).join(', ');
    }));
    assert.deepStrictEqual(moved, ['first 2 D D E: D 1.0', 'first 3 G G: G 4.5', 'first 6 D D E: D 1.0', 'first 8 A F♯: A 3.2',
        'second 1 B D: B 2.12', 'second 2 F♯ D: F♯ 3.11', 'second 4 B D: B 5.9', 'second 5 B D: B 2.12', 'second 6 F♯ D: F♯ 3.11', 'second 8 A F♯: A 3.2']);
    // “Devil’s Dream” has none, and all of it is where the scale has it.
    assert.deepStrictEqual(parts(DREAM_MELODIC).map(p => [rows(p.tune.notes).length, p.brk.notes.filter(n => home.get(high(n)) !== place(n)).length]), [[0, 0], [0, 0]]);
    // The high F♯, the low A and the G straight before it are at one place each, and that G is there nowhere else.
    const at = (ns, midi) => [...new Set(ns.filter(n => high(n) === midi).map(place))], before = both.filter((n, i) => both[i + 1] && noteName(n) === 'G' && high(n) === T.pitch(3, 0) && high(both[i + 1]) === T.pitch(3, 2));
    assert.deepStrictEqual([at(up, T.pitch(1, 4)), at(both, T.pitch(3, 2)), [...new Set(before.map(place))], both.filter(n => place(n) === '4.5').length === before.length], [['3.11'], ['3.2'], ['4.5'], true]);
    assert.strictEqual(Math.min(...Object.values(T.OPEN)), T.OPEN[4]);
    assert.match(SNG_HTML, /<li><b>Two notes, one string\.<\/b> “Devil's Dream” goes straight onto <a href="\.\.\/melodic\/#scale">the melodic page's scale<\/a>\. In this tune there are ten places where quick notes in a row would share a string there, so one of them moves:\s*<ul class="plain">\s*<li>B&nbsp;D, high up, three times: B moves to the 2nd string at fret 12 or the 5th string at fret 9\.<\/li>\s*<li>F♯&nbsp;D, twice: every F♯ up there is the 3rd string at fret 11\.<\/li>\s*<li>A&nbsp;F♯, twice, and G&nbsp;G, once: every low A is the 3rd string at fret 2, and a G straight before it is the 4th string at fret 5\.<\/li>\s*<li>D&nbsp;D&nbsp;E, low down, twice: no string is lower than the 4th, so the second D goes up an octave\.<\/li>\s*<\/ul>\s*<\/li>/);
    assert.match(file('melodic/index.html'), /<section class="card" id="scale" aria-labelledby="scale-title">\s*<h2 id="scale-title">The G scale along the neck<\/h2>/);
    // The rule for the other place of a note, all along the neck.
    assert.deepStrictEqual([[1, 2], [2, 3], [3, 4]].map(([x, y]) => T.OPEN[x] - T.OPEN[y]), [3, 4, 5]);
    assert.deepStrictEqual(new Set([[1, 4], [2, 7], [3, 11]].map(([s, f]) => T.pitch(s, f) + ' ' + T.NAMES[T.pitch(s, f) % 12])).size, 1);
    assert.strictEqual(T.NAMES[T.pitch(1, 4) % 12], 'F♯');
    for (let f = 6; f <= 17; f++) assert.strictEqual(T.pitch(5, f), T.pitch(1, f), 'fret ' + f);
    assert.match(SNG_HTML, /<li><b>Find the other place\.<\/b> The same note is 3 frets higher on the 2nd string than on the 1st, 4 more on the 3rd and 5 more on the 4th: F♯ is at fret 4 of the 1st string, fret 7 of the 2nd and fret 11 of the 3rd\. From fret 6 up, the 5th string has the notes of the 1st at the same frets\.<\/li>/);
    // Each high B, with the note on each side of it: never on the string of either.
    const highB = up.flatMap((n, i) => (high(n) === T.pitch(1, 9) ? [{ n, was: up[i - 1], next: up[i + 1] }] : []));
    assert.ok(highB.every(x => x.n.s !== x.was.s && x.n.s !== x.next.s));
    const told = highB.map(x => onCount(b, x.n) + ' ' + [x.was, x.n, x.next].map(noteName).join(' ') + ' ' + place(x.n));
    assert.deepStrictEqual([told.length, told.filter(x => !x.endsWith(' 1.9'))], [11, ['second 1 count 2 C B D 2.12', 'second 4 count 2 A B D 5.9', 'second 5 count 2 C B D 2.12']]);
    assert.match(SNG_HTML, /<li><b>Look at both neighbours\.<\/b> In the second part the high B has three places, each on a string that neither neighbour uses\. Between C and D, in measures 1 and 5, B is the 2nd string at fret 12\. Between A and D, in measure 4, B is the 5th string at fret 9\. Everywhere else B is the 1st string at fret 9\.<\/li>/);
    assert.match(SNG_HTML, /<li><b>Take it to another tune\.<\/b> Put each note where the scale has it\. Mark the quick notes in a row that share a string\. Move one of them by the rule above, to the place nearest your hand\. Then look for a roll you know in the picking\.<\/li>/);
});

test('second fiddle tune, melodic: the second part is picked with two of the Scruggs page’s rolls, and only the start of measures 1 and 5 of the first moves the hand over a string', () => {
    const [a, b] = parts(ARKANSAS_MELODIC), first = named(a.id), hand = ns => ns.map(n => n.by).join(''), roll = title => hand(picks(LICKS.find(l => l.title === title).id));
    const bar = (p, m) => p.brk.notes.filter(n => barNo(n) === m - 1), scruggs = file('scruggs/index.html');
    for (const title of ['Backward', 'Forward-reverse']) assert.ok(/<section class="card" id="rolls"[\s\S]*?<\/section>/.exec(scruggs)[0].includes('data-lick="' + LICKS.find(l => l.title === title).id + '"'), title);
    assert.deepStrictEqual([2, 4, 6].map(m => hand(bar(b, m))), [roll('Backward'), roll('Backward'), roll('Backward').slice(0, 7)]);
    assert.deepStrictEqual([1, 5].map(m => hand(bar(b, m)).slice(1)), Array(2).fill(roll('Forward-reverse').slice(0, 7)));
    assert.strictEqual(roll('Backward').slice(0, 6), 'mitmit');
    // What is held down in measure 2, a finger to a fret, and the open D on the string of the B.
    const two = bar(b, 2), held = [...new Set(two.filter(n => n.f).map(n => noteName(n) + ' ' + place(n)))];
    assert.deepStrictEqual([held, [...new Set(two.filter(n => !n.f && noteName(n) === 'D').map(n => n.s))]], [['B 1.9', 'A 2.10', 'F♯ 3.11'], [1]]);
    assert.match(SNG_HTML, /<li><b>Start with measure 2 of the second part\.<\/b> Hold B, the 1st string at fret 9, A, the 2nd string at fret 10, and F♯, the 3rd string at fret 11, and pick the backward roll from <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a>: middle, index, thumb, over and over\. For the open D, lift the finger that holds B\. Measures 4 and 6 have the same picking\. Measure 1, after its first note, has the forward-reverse roll's\.<\/li>/);
    // G A B G E: with each finger on its usual strings there is no way to pick it, and with the middle finger on the 2nd string there is one.
    for (const m of [1, 5]) {
        const five = bar(a, m).slice(0, 5), strings = five.map(n => n.s);
        assert.deepStrictEqual([five.map(noteName).join(' '), strings, hand(five)], ['G A B G E', [4, 3, 2, 3, 4], 'timit'], 'measure ' + m);
        assert.deepStrictEqual([ways(strings, T.USUAL), ways(strings, Object.assign({}, T.USUAL, { m: [1, 2] }))], [[], ['timit']]);
    }
    const off = [a, b].flatMap(p => picks(p.id).filter(n => !T.USUAL[n.by].includes(n.s)).map(n => onCount(p, n) + ' ' + written(n)));
    assert.deepStrictEqual([off, named(b.id).reach], [['first 1 count 2 m2.0', 'first 5 count 2 m2.0'], undefined]);
    refuses(Object.assign({}, first, { reach: undefined }), 'has the middle on string 2, off its usual strings, with no reason given');
    assert.deepStrictEqual(first.reach, { m2: 'G, A, B, G and E at the start of measures 1 and 5 go from the 4th string to the 2nd and back, and with the thumb on the B the thumb and the index would cross' });
    assert.deepStrictEqual([...new Set(picks(DREAM_MELODIC.first[1]).filter(n => !T.USUAL[n.by].includes(n.s)).map(barNo))], [7]);
    assert.match(SNG_HTML, /<li><b>The picking hand<\/b> moves over a string for G&nbsp;A&nbsp;B&nbsp;G&nbsp;E, at the start of measures 1 and 5 of the first part, as in measure 7 of <a href="#dream-break-melodic">“Devil's Dream”<\/a>: thumb, index, middle, index, thumb\. Everywhere else each finger has its usual strings\.<\/li>/);
});

test('second fiddle tune, melodic: the fretting hand is where the single-string break has it, with a finger to a fret and the thumb on the 5th string', () => {
    const [a, b] = parts(ARKANSAS_MELODIC), [low, top] = parts(ARKANSAS_SINGLE), frets = ns => [...new Set(ns.map(n => n.f).filter(Boolean))].sort((x, y) => x - y), early = p => p.brk.notes.filter(n => n.t < timeOf(7, 1)), late = p => p.brk.notes.filter(n => n.t >= timeOf(7, 1));
    assert.deepStrictEqual([frets(a.brk.notes), frets(early(b)), frets(late(b))], [[2, 4, 5], [9, 10, 11, 12, 13], [2, 4, 5]]);
    assert.deepStrictEqual([frets(low.brk.notes), frets(early(top)), frets(late(top))], [[2, 3, 4, 5], [9, 10, 11, 12], [2, 3, 4, 5]]);
    // A finger to a fret in each place, the little finger up one more for the G♯, and the thumb for whatever is fretted on the 5th string.
    const finger = (p, n) => (n.s === 5 ? 'thumb' : ['index', 'middle', 'ring', 'little', 'little'][n.f - (p === b && n.t < timeOf(7, 1) ? 9 : 2)]);
    const said = [];
    for (const p of [a, b]) p.brk.notes.forEach((n, i, ns) => {
        const was = ns[i - 1];
        if (was && was.f && n.f && place(was) !== place(n) && finger(p, was) === finger(p, n)) said.push(onCount(p, n) + ' ' + finger(p, n) + ' ' + place(was) + ' ' + place(n));
    });
    // Only the little finger goes straight from one place to another, across B and D at one fret.
    assert.deepStrictEqual(said, ['second 1 count 2.5 little 2.12 1.12', 'second 5 count 2.5 little 2.12 1.12']);
    assert.deepStrictEqual([[2, 12], [1, 12]].map(([s, f]) => T.NAMES[T.pitch(s, f) % 12]), ['B', 'D']);
    const thumb = early(b).filter(n => n.s === 5 && n.f), thirteen = early(b).filter(n => n.f === 13);
    assert.deepStrictEqual([sorted(new Set(thumb.map(n => noteName(n) + ' ' + n.f))), thumb.length, thumb.filter(n => n.f === 9).map(n => onCount(b, n))], [['B 9', 'C 10'], 8, ['second 4 count 2']]);
    assert.deepStrictEqual(thirteen.map(n => onCount(b, n) + ' ' + noteName(n) + ' ' + place(n)), ['second 3 count 3.5 G♯ 3.13']);
    assert.match(SNG_HTML, /<li><b>The fretting hand<\/b> is where the single-string break has it, a finger to a fret: frets 2 to 5 in the first part, 9 to 12 in the second until the D that ends measure 6\. Up there the fretting thumb takes the 5th string, and the little finger lies across B and D at fret 12 and goes up a fret for the one G♯\. At frets 2 to 5 it goes from C to G three times, both at fret 5: it moves over while the open B between them sounds\.<\/li>/);
    const over = [a, b].flatMap(p => p.brk.notes.flatMap((n, i, ns) => (ns[i + 2] && [n, ns[i + 1], ns[i + 2]].map(x => noteName(x) + ' ' + place(x)).join(' ') === 'C 3.5 B 2.0 G 4.5' ? [onCount(p, n) + ' ' + finger(p, n) + ' ' + finger(p, ns[i + 2])] : [])));
    assert.deepStrictEqual(over, ['first 4 count 1.5 little little', 'first 7 count 4.5 little little', 'second 7 count 4.5 little little']);
});

test('second fiddle tune, melodic: either part can follow either, in any of the three styles, and what the two tabs ask is what they play', () => {
    const [a, b] = parts(ARKANSAS_MELODIC), first = named(a.id), second = named(b.id), all = [ARKANSAS, ARKANSAS_SINGLE, ARKANSAS_MELODIC].flatMap(of => Object.values(of).map(ids => named(ids[1])));
    assert.deepStrictEqual([a, b].map(p => between(p, timeOf(8, 3), timeOf(9, 1)).map(n => written(n) + ' ' + noteName(n))), [['i3.0 G', 't5.0 G', 'm1.0 D', 'i2.0 B'], ['i3.0 G']]);
    assert.deepStrictEqual([a, b].map(p => p.brk.rests.map(r => [r.t, r.len])), [[], [[timeOf(8, 4), 4]]]);
    // Played on into each other, each measure by the rules of its own style: any of the six tabs into any of them.
    const runOn = (x, y) => Object.assign(joined(x, y), { reach: Object.assign({}, x.reach, y.reach) });
    // The last pick before the join and the first after it: a beat apart, or another finger on another string.
    const meets = (x, y) => { const ends = T.read(x).notes, last = ends.filter(n => n.t === ends[ends.length - 1].t), start = T.read(y).notes[0]; return 8 * T.MEASURE - last[0].t >= 4 || last.every(n => n.by !== start.by && n.s !== start.s); };
    assert.strictEqual(all.length, 6);
    for (const x of all) for (const y of all) {
        assert.strictEqual(T.read(runOn(x, y)).measures, 16);
        passes(runOn(x, y), x.id + ' run on into ' + y.id);
        assert.ok(meets(x, y), x.id + ' into ' + y.id);
    }
    // The same check on an ending that passes alone but has a late D on the 1st string, where the second part starts: the join is what is caught.
    const late = Object.assign({}, second, { tab: second.tab.replace('i3.0:4 r:4', 'i3.0 r:4 m1.0') });
    assert.notStrictEqual(late.tab, second.tab);
    passes(late, 'the late ending alone');
    assert.deepStrictEqual([meets(late, second), meets(late, first)], [false, true]);
    refuses(runOn(late, second), 'measure 9, count 1, string 1 fret 12: the middle picks twice in a row');
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> The first part ends on four open strings, G&nbsp;G&nbsp;D&nbsp;B, and the second on an open G and a rest\. The fretting hand is free there, so either part can follow either, in any of the three styles\.<\/li>/);
    // What the first asks: the hand moved over a string and the notes hammered on are in the tests above. One G in two places, and the little finger from C to G.
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard through the notes that are added. Measures 1 and 5 start with the picking hand moved over a string, thumb, index, middle, index, thumb: check that it comes out even. In measure 2 the E and the F♯ are hammered on: check that they are as loud as the picked notes. In measure 3 a G on the open 3rd string is followed by one on the 4th string at fret 5: check that they sound like one note played twice. In measure 4, and again from measure 7 into measure 8, the little finger goes from C, the 3rd string at fret 5, to G, the 4th string at fret 5, with only the open B between: say whether it moves in time or has to lie across both strings.');
    const pairs = (x, y) => a.brk.notes.flatMap((n, i, ns) => (ns[i + 1] && place(n) === x && place(ns[i + 1]) === y ? [barNo(n) + 1] : [])), over = a.brk.notes.flatMap((n, i, ns) => (ns[i + 2] && place(n) === '3.5' && place(ns[i + 1]) === '2.0' && place(ns[i + 2]) === '4.5' ? [[barNo(n) + 1, barNo(ns[i + 2]) + 1]] : []));
    assert.deepStrictEqual([pairs('3.0', '4.5'), over], [[3], [[4, 4], [7, 8]]]);
    // What the second asks: the thumb, and the two notes that have another place, each of which passes there too.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. The fretting thumb plays the 5th string: every high C, at fret 10, and the B at fret 9 in measure 4. Check that it reaches, or say which finger you would use. If none reaches that B, hammer it on from the A before it, on the 2nd string from fret 10 to fret 12. In measure 3 the G♯ is the 3rd string at fret 13. The 1st string at fret 6 has the same note, picked by the middle finger: say which you would rather have. If you know a melodic version of the tune from a record, say whether this is too close to it to publish.');
    assert.deepStrictEqual([...new Set(between(b, 0, timeOf(7, 1)).filter(n => high(n) === T.pitch(1, 10)).map(place))], ['5.10']);
    const swap = (m, was, now) => { const t = second.tab.split(' | '); assert.ok(t[m - 1].includes(was)); t[m - 1] = t[m - 1].replace(was, now); return Object.assign({}, second, { tab: t.join(' | ') }); };
    for (const [m, was, now] of [[4, 'i2.10 t5.9', 'i2.10 h2.12'], [3, 't3.13', 'm1.6']]) {
        const other = swap(m, was, now);
        passes(other, now);
        assert.deepStrictEqual(T.read(other).notes.map(high), b.brk.notes.map(high), now);
    }
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- A break on a third fiddle tune -----------------------------------------------

const HORNPIPE = { first: ['brk-hornpipe-a', 'brk-hornpipe-a-break'], second: ['brk-hornpipe-b', 'brk-hornpipe-b-break'] };
// The left hand of the piano part of “College Hornpipe” in the book of 1918 [14], as it was read off the scan: an eighth note of the print at a
// time, every note it has, and ‘r’ where it rests. The print is in 2/4, so an eighth note is a beat of the tab. In B♭, as printed. The E of
// measure 3 of the second part has its own natural sign. The right hand plays the tune. Nothing here is from memory or from a recording.
const LEFT_HAND_COLLEGE = {
    first: 'Bb2 D3+F3 D3+F3 r | Bb2 F3+Bb3 D3 F3+Bb3 | F2 F3+A3 F3+A3 r | F3 A3+C4 Eb3 A3+C4 | D3 F3+Bb3+D4 D3 F3+Bb3+D4 | C3 F3+A3+Eb4 F2 F3+A3+Eb4 | F3 C4+Eb4 F3+Bb3+D4 F3+A3+Eb4 | Bb2 F3+Bb3+D4 F3+Bb3+D4 r',
    second: 'Bb2 F3+Bb3 D3 F3+Bb3 | Eb3 G3+Bb3 G3+Bb3 r | C3 G3+Bb3+C4 E3 G3+Bb3+C4 | F3 A3+C4 A3+C4 r | Eb3 G3+C4+Eb4 C3 G3+C4+Eb4 | C3 F3+A3+Eb4 F2 F3+A3+Eb4 | F3 C4+Eb4 F3+Bb3+D4 F3+A3+Eb4 | Bb2 F3+Bb3+D4 F3+Bb3+D4 r'
};
// The chords that hand makes, the note each is named for first. In B♭, as printed.
const IN_B_FLAT = { 'B♭': 'B♭ D F', F: 'F A C', F7: 'F A C E♭', 'E♭': 'E♭ G B♭', C7: 'C E G B♭', Cm: 'C E♭ G' };
/** A chord or a note moved from B♭ up to D: two whole steps. */
const upToD = c => c.replace(/^[A-G][♯♭]?/, root => T.NAMES[(pc(root) + 4) % 12]);
const HORNPIPE_TONES = Object.fromEntries(Object.entries(IN_B_FLAT).map(([chord, notes]) => [upToD(chord), notes.split(' ').map(upToD)]));
/** The two parts, each with a pickup measure before the print's first, one measure of a break, and when a count of it starts. */
const hornpipeParts = () => parts(HORNPIPE).map(p => Object.assign(p, { lead: 1 }));
const barNotes = (p, m) => p.brk.notes.filter(n => barNo(n) === m), after = (m, count) => timeOf(m + 1, count);
/** The break's notes that are not the tune's: same count and same pitch. */
const notTheTunes = p => p.brk.notes.filter(n => !p.tune.notes.some(x => samePitch(p, x) === n));

test('third fiddle tune break: all 105 of the tune’s notes are in it at their own count and pitch, a finger picks every one on a beat, and what is added fills each held note from its chord', () => {
    const [a, b] = hornpipeParts(), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), filled = [];
    for (const p of [a, b]) {
        const l = named(p.id), extra = notTheTunes(p), low = extra.pop(), end = p.tune.notes[p.tune.notes.length - 1];
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l), p.tune.measures, p.brk.measures], ['scruggs', 'break', 'D major', [], 9, 9], p.id);
        for (const n of p.tune.notes) assert.ok(samePitch(p, n) && (n.t % 4 || 'tim'.includes(samePitch(p, n).by)), onCount(p, n) + ' is not the tune’s, or no finger picks it');
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        assert.ok(fromPrint(SONGS[p.tuneId], T.MEASURE).notes.every(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)), p.id);
        // “Notes are added only where the tune holds one”: one after each of its notes that last two counts, but for the last, which is the pinch.
        assert.deepStrictEqual(extra.map(n => n.t - 2), p.tune.notes.filter(n => n.len === 4 && n !== end).map(n => n.t), p.id);
        for (const n of extra) assert.ok('tim'.includes(n.by) && HORNPIPE_TONES[chordOver(p, n)].includes(noteName(n)), onCount(p, n) + ', ' + noteName(n) + ' under ' + chordOver(p, n));
        assert.deepStrictEqual([low.t, written(low), high(end) - high(low)], [end.t, 't4.0', 12], p.id);
        filled.push(p.tune.notes.length + ' and ' + extra.length);
    }
    assert.deepStrictEqual(filled, ['52 and 11', '53 and 10']);
    assert.match(SNG_HTML, /<li><b>The whole tune is here\.<\/b> All 105 of its notes are at their own count and pitch, and a finger picks every one that falls on a beat\. Notes are added only where the tune holds one: 21 of them, each from the chord named over it, and a low D under each ending\.<\/li>/);
    // The high A: the hooked 5th string where the tune holds it or comes to it from above, and pulled off to where a finger is on the note over it.
    const top = p => p.tune.notes.filter(n => high(n) === T.pitch(5, 7)).map(n => written(samePitch(p, n)));
    assert.deepStrictEqual([top(a), top(b), called({ s: 5, f: 7 })], [['t5.7', 't5.7', 't5.7', 'p1.7'], ['p1.7'], 'A']);
    assert.match(SNG_HTML, /<li><b>In D, with the 5th string at A\.<\/b> The melody tabs are in D, so the break is too, played as in “C and D without a capo” on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a>: the 5th string is hooked at fret 7 and the tab writes it 7\. It sounds A, which is also the tune's own high A\. The first part has that note four times, and three of them are the thumb's, on the 5th string\.<\/li>/);
    // What the two tabs say of themselves. Where the hand is, is checked in the next test.
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. All 52 notes of the tune are here, each at its own count and pitch. Eleven more fill in where the tune holds a note, each from the chord named over it, and a low D joins the last one. The hand goes up to frets 9 to 12 at the end of measure 4, down to frets 7 to 9 in the middle of measure 5, and back to the first frets in the middle of measure 6.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab. All 53 notes of the tune are here, each at its own count and pitch. Ten more fill in where the tune holds a note, each from the chord named over it, and a low D joins the last one. Measures 1 and 3 have no gap to fill: they are the tune’s own broken chords, picked thumb, index, middle, index, thumb, index, middle, thumb. From count 3 of measure 5 to the end it is the first part’s break again.');
    for (const m of [1, 3]) assert.deepStrictEqual([barNotes(b, m).map(n => n.by).join(''), notTheTunes(b).filter(n => barNo(n) === m), new Set(barNotes(b, m).map(noteName)).size], ['timitimt', [], 3], 'measure ' + m);
    const tail = (p, from) => p.brk.notes.filter(n => n.t >= from).map(n => n.t + ' ' + written(n));
    assert.deepStrictEqual(tail(b, after(5, 3)), tail(a, after(5, 3)));
    assert.notDeepStrictEqual(tail(b, after(5, 2.5)), tail(a, after(5, 2.5)));
    // The one note from outside the scale is the tune's own.
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    // No measure of either tab is a measure of another tab on any page, but for the three the two parts share and the broken chord that starts the second, which the melodic break has too.
    const others = new Set(LICKS.filter(l => l !== first && l !== second).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual([bars.flat().filter(m => others.has(m)), bars[0].flatMap((m, i) => (m === bars[1][i] ? [i] : []))], [[bars[1][1]], [6, 7, 8]]);
});

test('third fiddle tune break: the two rolls, the climb, the pull-offs and the places for the hand are where the page says', () => {
    const [a, b] = hornpipeParts(), hand = notes => notes.map(n => n.by).join(''), WORDS = { t: 'thumb', i: 'index', m: 'middle' };
    // Seven notes of each roll, and a slur in place of its eighth.
    const [forward, foggy] = ['roll-forward', 'roll-foggy-mountain'].map(id => hand(picks(id)));
    assert.deepStrictEqual([hand(barNotes(a, 2)), hand(barNotes(a, 4))], [forward.slice(0, 7) + 'p', foggy.slice(0, 7) + 'h']);
    for (const roll of [forward, foggy]) assert.ok(sectionOf('hornpipe-break').includes(': ' + [...roll.slice(0, 7)].map(f => WORDS[f]).join(', ') + '.'), roll);
    for (const id of ['roll-forward', 'roll-foggy-mountain']) assert.match(file('scruggs/index.html'), new RegExp('<section class="card" id="rolls"[\\s\\S]*?data-lick="' + id + '"[\\s\\S]*?</section>'));
    assert.match(SNG_HTML, /<li><b>Two rolls you know\.<\/b> Measure 2 of the first part is picked in the order of the forward roll on <a href="\.\.\/scruggs\/#rolls">the Scruggs page<\/a>: thumb, index, middle, thumb, index, middle, thumb\. Measure 4 is picked in the order of the Foggy Mountain roll: index, middle, thumb, middle, thumb, index, middle\. Each ends on a slur where the roll has one more note\.<\/li>/);
    // The lower note of each pair climbs the 2nd string, index and thumb in turn, to the F♯ that starts measure 8. The upper ones are the middle finger's.
    for (const p of [a, b]) {
        const climb = barNotes(p, 7).concat(barNotes(p, 8)[0]);
        assert.strictEqual(climb.map(noteName).join(' '), 'B D C♯ E D F♯ E G F♯', p.part);
        assert.deepStrictEqual([climb.filter(n => n.t % 4 === 0).map(written), climb.filter(n => n.t % 4).map(n => n.by + n.s)], [['i2.0', 't2.2', 'i2.3', 't2.5', 'i2.7'], ['m1', 'm1', 'm1', 'm1']], p.part);
    }
    assert.match(SNG_HTML, /<li><b>Measure 7 climbs\.<\/b> In both parts the tune goes up in pairs there: B D, C♯ E, D F♯, E G\. The index and the thumb take turns on the lower notes, on the 2nd string at frets 0, 2, 3 and 5, and the middle finger has the upper ones on the 1st string\. The F♯ that starts measure 8 is the next step, at fret 7\.<\/li>/);
    // Two quick notes that step down from a beat, and how the break plays them.
    const steps = [a, b].flatMap(p => p.tune.notes.filter(n => n.t % 4 === 0 && n.len === 2).map(n => [n, p.tune.notes.find(x => x.t === n.t + 2)]).filter(([n, x]) => [1, 2].includes(high(n) - high(x)))
        .map(two => ({ at: onCount(p, two[0]), how: two.map(n => samePitch(p, n)) })));
    assert.deepStrictEqual([steps.filter(s => s.how[1].by === 'p').length, steps.filter(s => s.how[1].by !== 'p').map(s => s.at + ', ' + written(s.how[1]))], [18, ['first 5 count 2, t5.7', 'first 6 count 2, m1.0', 'second 6 count 2, m1.0']]);
    // No other note is pulled off, and one is hammered on: the first part's measure 4 ends on the tune's one step up from a beat.
    assert.deepStrictEqual([a, b].map(p => hand(p.brk.notes.filter(n => !'tim'.includes(n.by)))), ['pppphpppppp', 'pppppppp']);
    assert.match(SNG_HTML, /<li><b>Steps down are pull-offs\.<\/b> Where two quick notes step down from a beat, the first is picked and the second is pulled off, eighteen times in all\. Three times the second is a string with no finger on it, and is picked: the 5th string in measure 5 of the first part, and the open 1st string in measure 6 of both\.<\/li>/);
    // The frets under the fingers from one move to the next, and what sounds while the hand moves. The 5th string is hooked, so no finger is on it.
    const frets = (p, from, to) => { const f = between(p, from, to).filter(n => n.f && n.s !== 5).map(n => n.f); return Math.min(...f) + ' to ' + Math.max(...f); };
    assert.deepStrictEqual([[a, 0, after(4, 4)], [a, after(4, 4), after(5, 3)], [a, after(5, 3), after(6, 3)], [a, after(6, 3), after(8, 1)]].map(x => frets(...x)), ['2 to 5', '9 to 12', '7 to 9', '2 to 5']);
    assert.deepStrictEqual([[b, 0, after(4, 4)], [b, after(4, 4), after(6, 3)], [b, after(6, 3), after(8, 1)]].map(x => frets(...x)), ['1 to 4', '7 to 9', '2 to 5']);
    assert.deepStrictEqual([[a, 4, 3], [a, 4, 3.5], [a, 5, 2.5], [a, 6, 2.5], [b, 4, 3], [b, 4, 3.5], [b, 6, 2.5]].map(([p, m, count]) => place(p.brk.notes.find(n => n.t === after(m, count)))), ['5.7', '3.0', '5.7', '1.0', '3.2', '5.7', '1.0']);
    assert.match(SNG_HTML, /<li><b>The hand moves under those strings\.<\/b> Up the neck it has two places: frets 9 to 12, and frets 7 to 9\. In the first part it goes up during count 3 of measure 4, while the 5th string and the open 3rd sound\. It goes down to the second place under the 5th string in measure 5, and back to the first frets under the open D in measure 6\. In the second part it goes up to the second place in one count, under the 5th string in measure 4\.<\/li>/);
    // What it comes to for another tune. Each part of it is checked above or in the first of these tests.
    assert.match(SNG_HTML, /<li><b>Take it to another fast tune\.<\/b> Keep the tune's own notes, and add one only where it holds a note\. Pull off where it steps down\. To go up or down the neck, find a note of the tune or of the chord on a string that needs no finger, and move while it sounds\.<\/li>/);
});

test('third fiddle tune break: either part can follow either, and what the two tabs ask is what they play', () => {
    const [a, b] = hornpipeParts(), first = named(a.id), second = named(b.id);
    for (const p of [a, b]) {
        const rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([p.brk.notes.slice(-2).map(n => [n.t, written(n), noteName(n)]), [rest.t, rest.len], p.brk.notes[0].t], [[[after(8, 3), 'm1.0', 'D'], [after(8, 3), 't4.0', 'D']], [after(8, 4), 4], 12], p.part);
    }
    assert.match(SNG_HTML, /<li><b>The ends meet\.<\/b> Both parts end on a pinch of the tune's last D and the open 4th string, and leave count 4 for the next pickup\. So either part can follow either, and each can be played twice\.<\/li>/);
    // Played on into each other, the pickup in the beat the other leaves, all four joins still pass every rule.
    const runOn = (x, y) => Object.assign({}, second, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') }, x === first && y === first ? { outside: undefined } : {});
    for (const [x, y] of [[first, first], [first, second], [second, second], [second, first]]) {
        const both = runOn(x, y);
        assert.strictEqual(T.read(both).measures, 17);
        passes(both, x.id + ' run on into ' + y.id);
    }
    // The same check on an ending that passes alone but pinches a count late: the join is what is refused.
    const late = Object.assign({}, first, { tab: first.tab.replace('i3.2 m1.0+t4.0:4 r:4', 'i3.2 r m1.0+t4.0 r:4') });
    assert.notStrictEqual(late.tab, first.tab);
    passes(late, 'the late ending alone');
    refuses(runOn(late, second), 'measure 9, count 4, string 3 fret 2: the thumb picks twice in a row');
    // What they say of where they come from.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that book [14], moved from B♭ up to D.');
    assert.strictEqual(second.from, first.from);
    // What the first asks: the low notes under the thumb, the shape and its last pull-off, the time to go up, the pull-offs up there and the climb.
    assert.strictEqual(first.ask, 'Hook the 5th string at fret 7 first. Listen for whether the tune can still be heard: in measures 1 and 3 its low D’s and E’s are under the thumb, with higher strings picked between them. Measure 3 holds the four long strings at fret 2, and its last E is pulled off to the open 1st string: check that both notes sound. In measure 4 the hand has all of count 3, on the 5th string and the open 3rd, to go from fret 2 to fret 9: say whether that is enough. Six notes in measures 5 and 6 are pulled off: check that they are as loud as the picked ones. Measure 7 climbs the 2nd string a beat at a time, to the F♯ at fret 7 that starts measure 8: check it at speed.');
    const low = [1, 3].flatMap(m => a.tune.notes.filter(n => barNo(n) === m && high(n) <= T.pitch(4, 2)).map(n => samePitch(a, n))), third = barNotes(a, 3);
    assert.deepStrictEqual([low.map(n => written(n) + ' ' + noteName(n)), low.map(n => a.brk.notes.find(x => x.t > n.t).s < 4)], [['t4.0 D', 't4.0 D', 't4.2 E', 't4.2 E'], [true, true, true, true]]);
    assert.deepStrictEqual([[...new Set(third.filter(n => n.f).map(place))].sort(), third.slice(-2).map(n => written(n) + ' ' + noteName(n))], [['1.2', '2.2', '3.2', '4.2'], ['m1.2 E', 'p1.0 D']]);
    assert.deepStrictEqual([barNotes(a, 4).slice(3, 7).map(place), barNotes(a, 5).concat(barNotes(a, 6)).filter(n => n.by === 'p').length], [['1.2', '5.7', '3.0', '1.9'], 6]);
    // What the second asks: the reach, the chord with no D, the two A's and the move after them, and the shape.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. The last B of measure 3 is the 3rd string at fret 4, with the 1st string still held at fret 2: check that reach. Measure 3 is named E7 because the piano has a seventh chord there, and the tab has no D: check whether you want one. In measure 4 the tune has A twice, first under the thumb and then under the index: say whether they come out alike. After them the hand goes from fret 2 to fret 8 in one count, while the 5th string sounds: say whether that is enough. Measure 5 starts in an E minor shape at frets 8 and 9: check that it rings.');
    const [three, four, shape] = [barNotes(b, 3), barNotes(b, 4), barNotes(b, 5).slice(0, 4)];
    assert.deepStrictEqual([three.slice(-2).map(n => place(n) + ' ' + noteName(n)), four.slice(0, 2).map(place), second.chords[3], three.some(n => noteName(n) === 'D')], [['1.2 E', '3.4 B'], ['2.2', '1.2'], 'E7', false]);
    assert.deepStrictEqual([b.tune.notes.filter(n => barNo(n) === 4 && noteName(n) === 'A').map(n => written(samePitch(b, n))), four.slice(4, 7).map(place)], [['t3.2', 'i3.2'], ['3.2', '5.7', '2.8']]);
    assert.deepStrictEqual([shape.map(n => noteName(n) + ' ' + place(n)), chordOver(b, shape[0])], [['G 2.8', 'E 3.9', 'B 1.9', 'G 2.8'], 'Em']);
    // What the page says is its own.
    assert.match(SNG_HTML, /<li>The three breaks on “Sailor's Hornpipe” are this page's own\. So are keeping them to the length of the melody tabs and at their height, the notes that are added, and the places for the hand\. So is the advice in each for another tune, which comes from working this one out and not from a source\. So are, in the rolled one and the melodic one, which notes are slurred and not picked, and in the single-string one and the melodic one, the string each note is on\. No banjo arrangement of the tune was read or heard for any of the three, Bill Keith's included\. As with “Devil's Dream,” some measures of the melodic one may be in other versions too\.<\/li>/);
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

test('third fiddle tune break: its chords are the left hand of the 1918 piano part, moved from B♭ up to D, and the page’s table and what it says of the reading are that reading', () => {
    const [a, b] = hornpipeParts(), rows = [['Each pickup', 'no chord', 'none']], left = [], short = [], low = [], rests = [], size = x => IN_B_FLAT[x].split(' ').length;
    const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, inD = midi => T.NAMES[(midi + 4) % 12];
    const midiOf = x => { const [, name, flat, octave] = /^([A-G])(b?)(\d)$/.exec(x); return 12 * (Number(octave) + 1) + STEP[name] - (flat ? 1 : 0); };
    /** The plainest chord that has all these notes: three notes before four. */
    const nameOf = notes => Object.keys(IN_B_FLAT).filter(x => notes.every(midi => IN_B_FLAT[x].split(' ').map(pc).includes(midi % 12))).sort((x, y) => size(x) - size(y))[0] || '';
    for (const p of [a, b]) {
        const chords = named(p.id).chords, title = p.part[0].toUpperCase() + p.part.slice(1);
        const read = LEFT_HAND_COLLEGE[p.part].split(' | ').map(bar => bar.split(' ').map(cell => (cell === 'r' ? [] : cell.split('+').map(midiOf))));
        assert.deepStrictEqual([read.map(bar => bar.length), chords.length, chords[0]], [Array(8).fill(4), 9, ''], p.part + ': the left hand was not read whole');
        read.forEach((bar, k) => {
            // A beat of the print is two of its eighth notes and half a measure of the tab. One chord names the whole beat if it has all its
            // notes, and if none does, each eighth note is named by itself.
            const each = [0, 2].flatMap(i => { const two = bar.slice(i, i + 2), whole = two.every(notes => notes.length) && nameOf(two.flat()); return two.map(notes => whole || (notes.length ? nameOf(notes) : '')); });
            const names = each.map(upToD), at = p.part + ' ' + (k + 1), entry = names[0] === names[2] ? names[0] : [names[0], names[2]];
            each.forEach((chord, i) => (bar[i].length ? assert.ok(chord, at + ' has a chord with no name') : rests.push(at + ' count ' + (i + 1))));
            assert.deepStrictEqual(chords[k + 1], entry, at);
            if (names[3] && names[3] !== names[2]) left.push(at + ' ' + names[3]);
            // From where a chord starts to where it stops: which of its notes the left hand has not, and its lowest note at the start.
            [0, 1, 2, 3].filter(i => names[i] && names[i] !== names[i - 1]).forEach(i => {
                const stop = [1, 2, 3].find(j => j > i && names[j] !== names[i]) || 4, have = bar.slice(i, stop).flat().map(inD), what = at + ' count ' + (i + 1) + ', ' + names[i];
                for (const n of HORNPIPE_TONES[names[i]].filter(x => !have.includes(x))) {
                    // “And the tune has it each time.”
                    assert.ok(p.tune.notes.some(x => x.t >= after(k + 1, i + 1) && x.t < after(k + 1, stop + 1) && noteName(x) === n), what + ': the tune has no ' + n);
                    short.push(what + ' has no ' + n);
                }
                const lowest = inD(Math.min(...bar[i]));
                if (lowest !== HORNPIPE_TONES[names[i]][0]) low.push(what + ' over ' + lowest);
            });
            rows.push([title + ' ' + (k + 1), [each.slice(0, 2), each.slice(2)].map(two => [...new Set(two)].map(c => c || 'no chord').join(', then ')).join('&nbsp;· '), [].concat(entry).join(', then ')]);
        });
    }
    assert.deepStrictEqual([a, b].map(p => named(p.id).chords), [['', 'D', 'D', 'A', ['A', 'A7'], 'D', 'A7', ['A7', 'D'], 'D'], ['', 'D', 'G', 'E7', 'A', 'Em', 'A7', ['A7', 'D'], 'D']]);
    assert.deepStrictEqual(table('hornpipe-chords'), rows);
    assert.strictEqual(rows.length, 1 + 8 + 8);
    assert.match(SNG_HTML, /<caption>The chords of “Sailor's Hornpipe,” measure by measure, as the piano part has them<\/caption>\s*<thead><tr><th scope="col">Measure<\/th><th scope="col">Piano part, in B♭<\/th><th scope="col">Named, in D<\/th><\/tr><\/thead>/);
    // The tab is two whole steps over the print, less an octave, and one of the print's beats, four of its sixteenth notes, is half a measure.
    for (const p of [a, b]) assert.deepStrictEqual([(SONGS[p.tuneId].move + 24) % 12, 4 * SONGS[p.tuneId].unit], [4, T.MEASURE / 2], p.tuneId);
    assert.deepStrictEqual(Object.keys(IN_B_FLAT).map(x => upToD(x) + ' for ' + x), ['D for B♭', 'A for F', 'A7 for F7', 'G for E♭', 'E7 for C7', 'Em for Cm']);
    assert.match(SNG_HTML, /<li>The print names no chord\. These names are read from the left hand of its piano part \[14\], because the right hand plays the tune\. The print is in B♭ and the tab in D, so each name is two whole steps higher: D for B♭, A for F, A7 for F7, G for E♭, E7 for C7 and Em for Cm\. The lines below use the names in D\.<\/li>/);
    assert.match(sectionOf('hornpipe-break'), /<li>“First” and “Second” are the tune's two parts\. One beat of the print is half a measure of the tab, and the dot parts the two\.<\/li>/);
    // The one chord left out, and what is played there.
    assert.deepStrictEqual([left, rests], [['first 7 A7', 'second 7 A7'], ['first 1 count 4', 'first 3 count 4', 'first 8 count 4', 'second 2 count 4', 'second 4 count 4', 'second 8 count 4']]);
    for (const p of [a, b]) assert.deepStrictEqual(between(p, after(7, 4), after(8, 1)).map(noteName), ['E', 'G'], p.part);
    assert.ok(['E', 'G'].every(n => HORNPIPE_TONES.A7.includes(n)));
    assert.match(SNG_HTML, /<li>The tab names one chord for half a measure, so the A7 on count 4 of measure 7 of both parts is left out\. The tune has E and G there, which are both in it\.<\/li>/);
    // The one note a chord has at the piano and not in the tab.
    assert.deepStrictEqual([LEFT_HAND_COLLEGE.second.split(' | ')[2].split(/[ +]/).some(x => inD(midiOf(x)) === 'D'), [...new Set(barNotes(b, 3).map(noteName))].sort()], [true, ['B', 'E', 'G♯']]);
    assert.match(SNG_HTML, /<li>The left hand's E7 in measure 3 of the second part has a D\. The tab has none, and plays E, G♯ and B\.<\/li>/);
    // The notes its chords are short of.
    assert.deepStrictEqual(short, ['first 3 count 1, A has no E', 'first 4 count 3, A7 has no A', 'first 7 count 1, A7 has no C♯', 'first 7 count 4, A7 has no E', 'second 7 count 1, A7 has no C♯', 'second 7 count 4, A7 has no E']);
    assert.match(SNG_HTML, /<li>Some chords are short of a note in the left hand, and the tune has it each time\. In the first part that is E in measure 3 and, in the A7 of measure 4, A\. In measure 7 of both parts it is C♯ in the first A7 and E in the second\.<\/li>/);
    // Where a chord starts on another of its notes. The page gives the first, the second and the fifth.
    assert.deepStrictEqual(low, ['first 4 count 3, A7 over G', 'first 5 count 1, D over F♯', 'first 6 count 1, A7 over E', 'first 7 count 3, D over A', 'second 5 count 1, Em over G', 'second 6 count 1, A7 over E', 'second 7 count 3, D over A']);
    assert.match(SNG_HTML, /<li>A name gives a chord's notes and not its lowest note\. For example, where the A turns into A7, on count 3 of measure 4 of the first part, the lowest note is G\. Measure 5 starts on F♯ in the first part, under the D, and on G in the second, under the Em\.<\/li>/);
    // What was and was not checked, said where the page lists what is not confirmed.
    assert.match(SNG_HTML, /<li>The chords of “Sailor's Hornpipe” were read by eye from the left hand of the piano part on one scan of the 1918 book, on enlarged images, and most of its notes were measured on the page image too\. \[14\] The reading was not checked at a piano\. The chord names are this page's: the print writes notes and names none\.<\/li>/);
});

// ---- The third fiddle tune in single-string style ---------------------------------

const HORNPIPE_SINGLE = { first: ['brk-hornpipe-a', 'brk-hornpipe-a-single'], second: ['brk-hornpipe-b', 'brk-hornpipe-b-single'] };
const hornpipeSingle = () => parts(HORNPIPE_SINGLE).map(p => Object.assign(p, { lead: 1 }));
/** Who picks each note, on which string and at which fret, with every fret moved up by so many. */
const fingered = (ns, up = 0) => ns.map(n => n.by + n.s + '.' + (n.f + up));
/** The lowest and the highest fret under a finger from one time up to another. */
const fretsIn = (p, from, to) => { const f = between(p, from, to).map(n => n.f).filter(Boolean); return [Math.min(...f), Math.max(...f)]; };
/** The names of so many of a break's notes in a row, from a count of a measure. */
const heard = (p, m, count, k) => p.brk.notes.filter(n => n.t >= after(m, count)).slice(0, k);

test('third fiddle tune, single string: all 105 notes of the tune are picked in it at their own count and pitch, over the rolled break’s chords, and seventy-one are on another string', () => {
    const [a, b] = hornpipeSingle(), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), counts = [];
    for (const p of [a, b]) {
        const l = named(p.id), held = p.tune.notes.filter(n => n.len === 4);
        assert.deepStrictEqual([l.style, l.job, l.scale, T.check(l), l.chords], ['single-string', 'break', 'D major', [], named(HORNPIPE[p.part][1]).chords], p.id);
        assert.deepStrictEqual([p.tune.measures, p.brk.measures], [9, 9], p.id);
        // Every note is picked, the thumb on the beats and the index between, with nothing slurred, nothing pinched and nothing on the 5th string.
        assert.ok(p.brk.notes.every(n => n.by === (n.t % 4 ? 'i' : 't') && n.s < 5) && new Set(p.brk.notes.map(n => n.t)).size === p.brk.notes.length, p.id);
        for (const n of p.tune.notes) assert.ok(samePitch(p, n), onCount(p, n) + ' is not the tune’s');
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        assert.ok(fromPrint(SONGS[p.tuneId], T.MEASURE).notes.every(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)), p.id);
        // “Where the tune holds a note, the index adds one after it, but for the last D.”
        assert.deepStrictEqual(addedTo(p).map(x => [x.n.t - 2, x.n.by]), held.slice(0, -1).map(n => [n.t, 'i']), p.id);
        assert.deepStrictEqual([held.pop(), noteName(p.tune.notes[p.tune.notes.length - 1])], [p.tune.notes[p.tune.notes.length - 1], 'D'], p.id);
        counts.push([p.tune.notes.length, p.tune.notes.filter(n => samePitch(p, n).s !== n.s).length, addedTo(p).length]);
        assert.strictEqual(p.tune.notes.filter(n => place(samePitch(p, n)) !== place(n)).length, counts[counts.length - 1][1], p.id);
    }
    assert.deepStrictEqual(counts, [[52, 31, 11], [53, 40, 10]]);
    assert.match(SNG_HTML, /<h2 id="hornpipe-break-single-title">The third fiddle tune in single-string style<\/h2>\s*<p class="small prose">“Sailor's Hornpipe” again, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the break above, so the table above holds for both\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-hornpipe-a-single"><\/div>\s*<div data-lick="brk-hornpipe-b-single"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The whole tune is here\.<\/b> All 105 of its notes are picked, each at its own count and pitch\. Seventy-one of them are on another string than in the melody tabs, so that a phrase can move along the neck as it is\.<\/li>/);
    // What the two tabs say of themselves. The phrases that come again are checked in the next test.
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 52 notes of the tune are picked, each at its own count and pitch, and eleven more fill in where the tune holds a note. The 5th string is not used. The hand is at frets 2 to 5 up to count 3 of measure 3, at frets 9 to 12 from there to count 1 of measure 5, and at frets 6 to 9 from there to the last D, which is open. Measure 4 is measure 2 again, seven frets up, all but its last note.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 53 notes of the tune are picked, each at its own count and pitch, and ten more fill in where the tune holds a note. The first fifteen notes come again two frets up, from count 4 of measure 2 to count 3 of measure 4. So the hand goes up two frets at a time: it is at frets 2 to 5 for measures 1 and 2, at frets 4 to 7 from measure 3, and at frets 6 to 9 from count 2 of measure 4. From count 2 of measure 5 to the end it is the first part’s break again.');
    assert.deepStrictEqual([fretsIn(a, 0, after(3, 4)), fretsIn(a, after(3, 4), after(5, 2)), fretsIn(a, after(5, 2), after(8, 3))], [[2, 5], [9, 12], [6, 9]]);
    assert.deepStrictEqual([fretsIn(b, 0, after(3, 1)), fretsIn(b, after(3, 1), after(4, 4 - .5)), fretsIn(b, after(4, 2), after(8, 3))], [[2, 5], [4, 7], [6, 9]]);
    // The one note from outside the scale is the tune's own.
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    // After the pickups, no measure of either tab is a measure of another tab on any page, but for the three the two parts share and the second part's
    // measure 1: the tune holds no note there, and the melody tab has it in the same place.
    const owners = m => LICKS.filter(l => l !== first && l !== second && l.tab.split(' | ').includes(m)).map(l => l.id).join();
    assert.deepStrictEqual([bars.map(ms => ms.slice(1).map(owners)), bars[0].flatMap((m, i) => (m === bars[1][i] ? [i] : []))], [[Array(8).fill(''), [b.tuneId].concat(Array(7).fill(''))], [6, 7, 8]]);
});

test('third fiddle tune, single string: what comes back in it is the same strings and picking, two frets up or seven, and both parts end on one line', () => {
    const [a, b] = hornpipeSingle(), own = sectionOf('hornpipe-break-single').replace(/&nbsp;/g, ' '), there = /<section class="card" id="positions"[\s\S]*?<\/section>/.exec(file('single-string/index.html'))[0];
    const names = frets => frets.map((f, i) => T.NAMES[T.pitch(4 - i, f) % 12]).join(' '), D_SHAPE = [4, 2, 3, 4];
    // Both phrases start on the single-string page's D shape, which is E two frets up and A seven up.
    assert.deepStrictEqual([barNotes(a, 2), barNotes(b, 1)].map(ns => ns.slice(0, 3).map(n => noteName(n) + ' ' + place(n)).join(', ')), Array(2).fill('F♯ 4.4, A 3.2, D 2.3'));
    assert.deepStrictEqual([0, 2, 7].map(up => names(D_SHAPE.map(f => f + up))), ['F♯ A D F♯', 'G♯ B E G♯', 'C♯ E A C♯']);
    assert.ok(there.includes('D shape: D is <b class="mark">4 2 3 4</b>'));
    // The second part's first fifteen notes and the ones two frets up: no fewer and no more, with the same time between them.
    const B = b.brk.notes, from = B.findIndex(n => n.t === after(2, 4)), run = B.findIndex((n, i) => fingered([n], 2)[0] !== fingered([B[from + i]])[0]), later = B.slice(from, from + run);
    assert.deepStrictEqual([run, onCount(b, B[0]), onCount(b, later[0]), onCount(b, later[run - 1])], [15, 'second pickup count 4', 'second 2 count 4', 'second 4 count 3']);
    assert.ok(later.every((n, i) => n.t - B[i].t === 2 * T.MEASURE && n.len === B[i].len));
    assert.deepStrictEqual([3, 4].map(m => chordOver(b, barNotes(b, m)[0])), ['E7', 'A']);
    // It is the tune that does this: thirteen of the fifteen are its own, and it says them again two half steps higher.
    const tune = b.tune.notes.filter(n => n.t <= after(2, 3)), again = b.tune.notes.filter(n => n.t >= after(2, 4) && n.t <= after(4, 3));
    assert.deepStrictEqual([tune.length, again.map((n, i) => high(n) - high(tune[i]))], [13, Array(13).fill(2)]);
    const [two, four] = [2, 4].map(m => barNotes(a, m));
    assert.deepStrictEqual([fingered(four).slice(0, 7), fingered(four)[7] === fingered(two, 7)[7], chordOver(a, four[0])], [fingered(two, 7).slice(0, 7), false, 'A']);
    assert.match(own, /<li><b>One shape, moved\.<\/b> Measure 2 of the first part and measure 1 of the second both start F♯ A D\. That is the D shape on <a href="\.\.\/single-string\/#positions">the single-string page<\/a>, 4 2 3 4 from the 4th string to the 1st\. When the tune says the same thing higher up, the strings and the picking stay and the hand moves:\s*<ul class="plain">\s*<li>Two frets up, for E7 and A\. The second part's first fifteen notes come again from count 4 of measure 2\.<\/li>\s*<li>Seven frets up, for A\. Measure 4 of the first part is its measure 2 again, all but the last note\.<\/li>\s*<\/ul>\s*<\/li>/);
    // From count 2 of measure 5 the two are one line, and the note before it is not in it.
    const tail = (p, t) => p.brk.notes.filter(n => n.t >= t).map(n => n.t + ' ' + written(n));
    assert.deepStrictEqual(tail(b, after(5, 2)), tail(a, after(5, 2)));
    assert.notDeepStrictEqual(tail(b, after(5, 1.5)), tail(a, after(5, 1.5)));
    const line = between(a, after(5, 2), after(8, 3)), pairs = [];
    assert.deepStrictEqual([line.length, line.filter(n => !n.f), tail(a, after(8, 3))], [26, [], [after(8, 3) + ' t1.0']]);
    for (let t = after(5, 2); t < after(7, 1); t += 4) pairs.push(line.filter(n => n.t >= t && n.t < t + 4));
    assert.ok(pairs.length === 7 && pairs.every(ns => ns.length === 2 && oneString(ns)));
    assert.ok(named('ss-two-a-string').title === 'Two notes a string' && inBeats('ss-two-a-string').every(oneString));
    const climb = barNotes(a, 7), thirds = [0, 2, 4, 6].map(i => high(climb[i + 1]) - high(climb[i]));
    assert.deepStrictEqual([climb.map(noteName).join(' '), thirds.every(x => x === 3 || x === 4), barNotes(a, 8).slice(0, 4).map(n => n.f)], ['B D C♯ E D F♯ E G', true, [7, 7, 7, 7]]);
    assert.deepStrictEqual([names([7, 7, 7, 7]), sorted(new Set(names([7, 7, 7, 7]).split(' ')))], ['A D F♯ A', sorted(HORNPIPE_TONES.D)]);
    assert.match(there, /Barre, one finger across: [^<]*A is fret <b class="mark">2<\/b>[\s\S]{0,80}D is fret <b class="mark">7<\/b>/);
    assert.match(own, /<li><b>One line for both endings\.<\/b> From count 2 of measure 5 the two parts are the same, so learn that first\. Up to the open D at the end it is at frets 6 to 9, a finger to a fret, around the D barre at fret 7\. To the end of measure 6 each beat is two notes on one string, as in the drill “Two notes a string” on the single-string page\. Measure 7 goes up in thirds, and measure 8 is the notes of that barre\. Where two notes in a row are at one fret, as D and F♯ are in each, the same finger frets both, moving over in time\.<\/li>/);
    for (const p of [a, b]) assert.deepStrictEqual([7, 8].map(m => atOneFret(barNotes(p, m))), [['D 3.7, F♯ 2.7'], ['F♯ 2.7, A 1.7', 'D 3.7, F♯ 2.7']], p.part);
});

test('third fiddle tune, single string: what fills each gap and where the hand moves are as the page says', () => {
    const [a, b] = hornpipeSingle(), own = sectionOf('hornpipe-break-single').replace(/&nbsp;/g, ' ');
    // Every added note is one of four kinds. Four notes in a row that go up a step, back, and up a third are the tune's own figure, D E D F♯.
    const kinds = { chord: [], figure: [], between: [], other: [] }, inChord = [];
    for (const p of [a, b]) {
        const figures = p.brk.notes.flatMap((n, i, ns) => (n.t % 4 === 0 && ns[i + 3] && [1, 2, 3].map(k => high(ns[i + k]) - high(n)).join() === '2,0,4' ? ns.slice(i, i + 4) : []));
        for (const { n, from, next } of addedTo(p)) {
            const leap = Math.abs(high(next) - high(from)), mid = (high(n) - high(from)) * (high(next) - high(n)) > 0, tone = HORNPIPE_TONES[chordOver(p, n)].includes(noteName(n));
            if (tone) inChord.push(n);
            kinds[figures.includes(n) ? 'figure' : (leap === 3 || leap === 4) && mid ? 'between' : tone ? 'chord' : 'other'].push(onCount(p, n) + ' ' + [from, n, next].map(noteName).join(' '));
        }
    }
    assert.deepStrictEqual(kinds, {
        chord: ['first 1 count 1.5 D A D', 'first 3 count 1.5 E C♯ E', 'first 3 count 2.5 E A E', 'first 8 count 1.5 F♯ A D', 'first 8 count 2.5 D F♯ D',
            'second 2 count 2.5 G B G', 'second 4 count 2.5 A C♯ A', 'second 4 count 3.5 A E G', 'second 8 count 1.5 F♯ A D', 'second 8 count 2.5 D F♯ D'],
        figure: ['first 1 count 2.5 D E D', 'first 1 count 3.5 D F♯ A', 'first 2 count 2.5 D E D', 'first 4 count 2.5 A B A', 'first 4 count 3.5 A C♯ B'],
        between: ['second 2 count 1.5 B A G', 'second 2 count 3.5 G A B', 'second 4 count 1.5 C♯ B A', 'second 5 count 1.5 G A B'],
        other: ['first 3 count 3.5 E D E', 'second 5 count 2.5 B A B']
    });
    // “Most often a note of the chord”: twelve of the 21.
    assert.strictEqual(inChord.length, 12);
    const said = (...at) => heard(...at).map(noteName).join(' ');
    assert.deepStrictEqual([said(a, 1, 1, 3), said(a, 3, 1, 5), said(b, 2, 2, 3), said(b, 4, 2, 4), said(a, 8, 1, 5), said(b, 8, 1, 5)], ['D A D', 'E C♯ E A E', 'G B G', 'A C♯ A E', 'F♯ A D F♯ D', 'F♯ A D F♯ D']);
    assert.deepStrictEqual([said(a, 2, 2, 4), said(a, 1, 2, 4), said(a, 4, 2, 4)], ['D E D F♯', 'D E D F♯', 'A B A C♯']);
    assert.ok(heard(a, 1, 2, 4).every((n, i) => high(heard(a, 2, 2, 4)[i]) - high(n) === 12));
    // The B A B is the tune's own in the first part.
    assert.strictEqual(a.tune.notes.filter(n => n.t >= after(5, 2)).slice(0, 3).map(noteName).join(' '), 'B A B');
    assert.match(own, /<li><b>What fills a gap\.<\/b> Where the tune holds a note, the index adds one after it, but for the last D:\s*<ul class="plain">\s*<li>Most often a note of the chord\. D A D in measure 1 of the first part, E C♯ E A E in its measure 3, G B G in measure 2 of the second, A C♯ A E in its measure 4, F♯ A D F♯ D in measure 8 of both\.<\/li>\s*<li>In measure 2 of the first part, an E between two D's, which makes D E D F♯\. Measure 1 has those four notes an octave lower, and measure 4 has them over A: A B A C♯\.<\/li>\s*<li>In measures 2, 4 and 5 of the second part, where the tune goes a third up or down: the note between\. B A G, G A B, C♯ B A\.<\/li>\s*<li>Two for other reasons\. The open D in measure 3 of the first part gives the hand time to move\. The A between two B's in measure 5 of the second comes from the first part, which has B A B there\.<\/li>\s*<\/ul>\s*<\/li>/);
    // The hand: up under the open D with one finger landing in the shape that measure 4 starts on, and down the 1st string.
    assert.deepStrictEqual([heard(a, 3, 3, 4).map(place), barNotes(a, 4).slice(0, 3).map(place), noteName(heard(a, 3, 4, 1)[0])], [['4.2', '1.0', '3.9', '1.0'], ['4.11', '3.9', '2.10'], 'E']);
    assert.deepStrictEqual(barNotes(a, 5).slice(0, 4).map(place), ['1.12', '1.11', '1.9', '1.7']);
    // The second part goes up twice with no open string: from one measure to the next, and on two notes that are in reach from both places.
    assert.deepStrictEqual(b.brk.notes.filter(n => !n.f).map(n => onCount(b, n) + ' ' + noteName(n)), ['second pickup count 4.5 G', 'second 8 count 3 D']);
    assert.deepStrictEqual([heard(b, 2, 4.5, 2).map(place), heard(b, 4, 2, 3).map(n => noteName(n) + ' ' + place(n)), fretsIn(b, after(4, 2), after(4, 3.5))], [['3.2', '4.6'], ['A 4.7', 'C♯ 3.6', 'A 4.7'], [6, 7]]);
    assert.match(own, /<li><b>Where the hand moves\.<\/b> In measure 3 of the first part it goes up from fret 2 to fret 9 under that open D\. One finger lands, on E, and a second open D gives time for the rest of the shape\. In measure 5 it comes back along the 1st string, at frets 12, 11, 9 and 7\. In the second part it goes up two frets twice: after measure 2, and in measure 4 on an A and a C♯ that both places have\. The open D at the end is the time to go back down\.<\/li>/);
    assert.match(own, /<li><b>Take it to another tune\.<\/b> Look for a phrase that comes back higher or lower\. Finger it with no open string the first time, and the second time it is the same fingers somewhere else\.<\/li>/);
});

test('third fiddle tune, single string: the crossings, the joins, the other keys and what the two tabs ask are what they play', () => {
    const [a, b] = hornpipeSingle(), first = named(a.id), second = named(b.id), own = sectionOf('hornpipe-break-single');
    // The index on a lower string straight after the thumb, two counts apart.
    const back = ns => ns.flatMap((n, i) => (i && n.by === 'i' && ns[i - 1].by === 't' && n.t - ns[i - 1].t === 2 && n.s > ns[i - 1].s ? [barNo(n) + ' ' + noteName(ns[i - 1]) + ' to ' + noteName(n)] : []));
    assert.deepStrictEqual([a, b].map(p => back(p.brk.notes)), [['1 D to A'], ['1 D to A', '1 D to A', '3 E to B', '3 E to B']]);
    assert.deepStrictEqual([a, b].map(p => back(p.tune.notes).length), [3, 7]);
    assert.ok(back(T.read(named('ss-three-a-string')).notes).length && named('ss-three-a-string').title === 'Three notes a string');
    assert.match(file('single-string/index.html'), /<section class="card" id="right-hand"(?:(?!<\/section>)[\s\S])*data-lick="ss-two-a-string"(?:(?!<\/section>)[\s\S])*data-lick="ss-three-a-string"/);
    const index = b.brk.notes.filter(n => n.by === 'i'), stays = index.findIndex(n => n.s !== 3), thumb = b.brk.notes.filter(n => n.by === 't' && n.t < index[stays].t);
    assert.deepStrictEqual([stays, sorted(new Set(thumb.map(n => n.s)))], [16, [2, 3, 4]]);
    assert.match(own, /<li><b>The picking hand\.<\/b> After the thumb, the index picks the same string or a higher one, all but five times: once in measure 1 of the first part, and twice each in measures 1 and 3 of the second\. The melody tabs have that crossing ten times\. The drill for it is “Three notes a string,” on <a href="\.\.\/single-string\/#right-hand">the single-string page<\/a>\. In the second part the index also has its first sixteen picks on the 3rd string, while the thumb changes string around it\.<\/li>/);
    // Both parts end on the open 1st string with a beat of rest, which is where a pickup goes. So the next part's first pick is a beat after the last one, and no finger is down.
    const rolled = hornpipeParts();
    for (const p of [a, b]) {
        const end = p.brk.notes[p.brk.notes.length - 1], rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([written(end), end.t, rest.t, rest.len, p.brk.notes[0].t], ['t1.0', after(8, 3), after(8, 4), 4, 12], p.part);
    }
    for (const x of [a, b, ...rolled]) for (const y of [a, b, ...rolled]) {
        const last = x.brk.notes.filter(n => n.t === after(8, 3)), start = y.brk.notes[0];
        assert.ok(last.length && last.every(n => !n.f) && after(8, 1) + start.t - last[0].t === 4 && x.brk.notes.every(n => n.t <= last[0].t), x.id + ' into ' + y.id);
    }
    // Played on into each other, the pickup in the beat the other leaves, all four joins of this style pass every rule.
    const runOn = (x, y) => Object.assign({}, second, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') }, x === first && y === first ? { outside: undefined } : {});
    for (const [x, y] of [[first, first], [first, second], [second, second], [second, first]]) {
        const both = runOn(x, y);
        assert.strictEqual(T.read(both).measures, 17);
        passes(both, x.id + ' run on into ' + y.id);
    }
    // The same check on a pickup that starts with the index: it is refused, so the check does look past the join.
    const early = Object.assign({}, second, { tab: second.tab.replace(/^r:12 t3\.2/, 'r:12 i3.2') });
    assert.notStrictEqual(early.tab, second.tab);
    refuses(runOn(first, early), 'measure 9, count 4');
    assert.deepStrictEqual([[a, b], rolled, hornpipeMelodic()].map(ps => ps.map(p => p.brk.notes.some(n => n.s === 5))), [[false, false], [true, true], [true, true]]);
    assert.match(own, /<li><b>The ends meet\.<\/b> Both parts end on the open 1st string and leave count 4 for the next pickup\. So either part can follow either, in this style or rolled, and each can be played twice\. If you mix styles, hook the 5th string at fret 7 before you start: the rolled tabs and the melodic ones play it\.<\/li>/);
    // The second part with its two open strings closed is the same notes, and moved it is still a tab that passes, over the chords of the other key.
    const closed = second.tab.replace('t3.2 i3.0 |', 't3.2 i4.5 |').replace('t1.0:4 r:4', 't3.7:4 r:4'), notes = T.read(Object.assign({}, second, { tab: closed })).notes;
    assert.deepStrictEqual([notes.map(high), notes.every(n => n.f)], [b.brk.notes.map(high), true]);
    for (const [up, key] of [[-2, 'C'], [5, 'G']]) {
        const move = c => c.replace(/^[A-G]♯?/, root => T.NAMES[(pc(root) + up + 12) % 12]), tab = closed.replace(/\.(\d+)/g, (_, f) => '.' + (Number(f) + up));
        const moved = Object.assign({}, second, { tab, scale: key + ' major', chords: second.chords.map(c => (Array.isArray(c) ? c.map(move) : move(c))), outside: second.outside.map(x => ({ pc: (x.pc + up + 12) % 12, why: x.why })) });
        passes(moved, 'the second part in ' + key);
        assert.deepStrictEqual([T.read(moved).notes.every((n, i) => high(n) - high(b.brk.notes[i]) === up), moved.chords[1]], [true, key]);
    }
    assert.match(own, /<li><b>Another key\.<\/b> The second part has two open strings, the G in its pickup and the last D\. Play that G on the 4th string at fret 5 and that D on the 3rd string at fret 7, and the whole part moves: two frets down for C, five up for G\.<\/li>/);
    // What they say of where they come from.
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.');
    assert.strictEqual(second.from, first.from);
    // What the first asks: the filled D's, the two moves, and D and F♯ side by side.
    assert.strictEqual(first.ask, 'Listen for whether the tune can still be heard through the notes that are added. In measure 1 the two low D’s have E and then F♯ after them: say whether that is too busy. In measure 3 the hand goes from fret 2 to fret 9 while one open D sounds, and lands one finger, on E: say whether that is enough time. In measure 5 it comes down the 1st string at frets 12, 11, 9 and 7, with no open string to move under: check that no note is cut short. In measures 7 and 8, D and F♯ are next to each other at fret 7: say whether you lay one finger across the two strings or use two.');
    assert.deepStrictEqual(a.brk.notes.flatMap((n, i, ns) => (i && ns[i - 1].f === 7 && n.f === 7 && ns[i - 1].s - n.s === 1 && noteName(ns[i - 1]) === 'D' ? [onCount(a, ns[i - 1]) + ' ' + noteName(n)] : [])), ['first 7 count 3 F♯', 'first 8 count 2 F♯']);
    // What the second asks: the move with no open string, the index on one string, the two places for the run, and the two places for the last D.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. After measure 2 the hand goes up two frets with no open string to move under: check that the A before the move is not cut short. In measures 1 and 3 the index stays on the 3rd string while the thumb goes from the 4th to the 2nd and back: check that the notes come out even. From count 2 of measure 5 the run down is at frets 6 to 9. The melody tabs start it at frets 9 to 12: say which you would rather have. The last D is the open 1st string, so that the hand can go back down while it sounds. It is also the 3rd string at fret 7: say which sounds better. If you know a single-string version of the tune from a record, say whether this is too close to it to publish.');
    assert.strictEqual(noteName(heard(b, 2, 4.5, 1)[0]), 'A');
    for (const m of [1, 3]) assert.deepStrictEqual([barNotes(b, m).filter(n => n.by === 'i').map(n => n.s), barNotes(b, m).filter(n => n.by === 't').map(n => n.s)], [[3, 3, 3, 3], [4, 2, 4, 2]], 'measure ' + m);
    for (const p of [a, b]) {
        const start = p.tune.notes.filter(n => n.t >= after(5, 2) && n.t <= after(6, 2)).map(n => n.f);
        assert.deepStrictEqual([Math.min(...start), Math.max(...start)], [9, 12], p.part);
    }
    assert.strictEqual(T.pitch(1, 0), T.pitch(3, 7));
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- The third fiddle tune in melodic style ---------------------------------------

const HORNPIPE_MELODIC = { first: ['brk-hornpipe-a', 'brk-hornpipe-a-melodic'], second: ['brk-hornpipe-b', 'brk-hornpipe-b-melodic'] };
const hornpipeMelodic = () => parts(HORNPIPE_MELODIC).map(p => Object.assign(p, { lead: 1 }));
/** A note that needs no finger: an open string, or the 5th string where it is hooked. */
const needsNone = n => !n.f || (n.s === 5 && n.f === 7);
/** The lowest and the highest fret under a finger from one time up to another, the hook aside. */
const underFingers = (p, from, to) => { const f = between(p, from, to).filter(n => !needsNone(n)).map(n => n.f); return [Math.min(...f), Math.max(...f)]; };
/**
 * Where the hand is, a finger to a fret, in as few places as the notes allow: the lowest fret each place can start at, its first note, and what sounds while
 * the hand gets there. A row of notes with no free string among them has to lie in four frets, or the hand would move with nothing to move under. The thumb has the 5th string.
 */
const handPlaces = p => {
    const rows = [], places = [];
    let under = [];
    for (const n of p.brk.notes) {
        if (needsNone(n)) { under.push(n); continue; }
        if (under.length || !rows.length) rows.push({ under, notes: [] });
        rows[rows.length - 1].notes.push(n);
        under = [];
    }
    for (const r of rows) {
        const frets = r.notes.filter(n => n.s < 5).map(n => n.f), lo = Math.max(...frets) - 3, hi = Math.min(...frets), was = places[places.length - 1];
        assert.ok(lo <= hi, onCount(p, r.notes[0]) + ': frets ' + frets.join(' ') + ' are more than a finger to a fret');
        if (was && Math.max(was.lo, lo) <= Math.min(was.hi, hi)) Object.assign(was, { lo: Math.max(was.lo, lo), hi: Math.min(was.hi, hi) });
        else places.push({ lo, hi, first: r.notes[0], under: r.under });
    }
    return places;
};

test('third fiddle tune, melodic: all 105 notes of the tune are in it at their own count and pitch, over the rolled break’s chords, three of them pulled off, and fifty-five are on another string', () => {
    const [a, b] = hornpipeMelodic(), first = named(a.id), second = named(b.id), bars = [first, second].map(l => l.tab.split(' | ')), counts = [], slurred = [], quick = ns => ns.filter((n, i) => i && n.t - ns[i - 1].t === 2 && n.s === ns[i - 1].s).length;
    for (const p of [a, b]) {
        const l = named(p.id), held = p.tune.notes.filter(n => n.len === 4), end = p.tune.notes[p.tune.notes.length - 1];
        assert.deepStrictEqual([l.style, l.job, l.scale, l.reach, T.check(l), l.chords], ['melodic', 'break', 'D major', undefined, [], named(HORNPIPE[p.part][1]).chords], p.id);
        assert.deepStrictEqual([p.tune.measures, p.brk.measures, new Set(p.brk.notes.map(n => n.t)).size], [9, 9, p.brk.notes.length], p.id);
        for (const n of p.tune.notes) assert.ok(samePitch(p, n), onCount(p, n) + ' is not the tune’s');
        // The melody tabs are the print’s [14], so the break is held to the print as well, by pitch.
        assert.ok(fromPrint(SONGS[p.tuneId], T.MEASURE).notes.every(q => sounded(p.id).some(x => x.t === q.t && x.midi === q.midi)), p.id);
        // “Where the tune holds a note, one note is added after it, but for the last D.”
        assert.deepStrictEqual(addedTo(p).map(x => x.n.t - 2), held.slice(0, -1).map(n => n.t), p.id);
        assert.deepStrictEqual([held[held.length - 1], noteName(end)], [end, 'D'], p.id);
        counts.push([p.tune.notes.length, p.tune.notes.filter(n => samePitch(p, n).s !== n.s).length, addedTo(p).length]);
        slurred.push(...p.brk.notes.filter(n => !'tim'.includes(n.by)).map(n => onCount(p, n) + ' ' + n.by + ' ' + noteName(n) + (p.tune.notes.some(x => x.t === n.t) ? '' : ', added')));
        // “Two quick picks are never on one string.” In the melody tabs they often are.
        assert.deepStrictEqual([quick(picks(p.id)), quick(p.tune.notes) > 5], [0, true], p.id);
    }
    assert.deepStrictEqual(counts, [[52, 29, 11], [53, 26, 10]]);
    assert.deepStrictEqual(slurred, ['first 1 count 3.5 h F♯, added', 'first 6 count 1.5 p F♯', 'first 8 count 1.5 p E, added', 'second 2 count 4.5 p A', 'second 6 count 1.5 p F♯', 'second 8 count 1.5 p E, added']);
    assert.match(SNG_HTML, /<h2 id="hornpipe-break-melodic-title">The third fiddle tune in melodic style<\/h2>\s*<p class="small prose">“Sailor's Hornpipe” a third time, built on the same two melody tabs, with a measure for each of theirs\. It is over the same chords as the two breaks above, so the table of chords holds for all three\.<\/p>\s*<div class="licks stack">\s*<div data-lick="brk-hornpipe-a-melodic"><\/div>\s*<div data-lick="brk-hornpipe-b-melodic"><\/div>\s*<\/div>/);
    assert.match(SNG_HTML, /<li><b>The whole tune is here\.<\/b> All 105 of its notes are at their own count and pitch\. Fifty-five of them are on another string than in the melody tabs, so that two quick picks are never on one string\. Three are pulled off: the F♯ in measure 6 of both parts, and the A that ends measure 2 of the second\. A finger picks all the others\.<\/li>/);
    // Hooked at fret 7, as the rolled break has it. The string is A there.
    assert.deepStrictEqual([[a, b].map(p => p.brk.notes.some(n => n.s === 5 && n.f === 7)), called({ s: 5, f: 7 })], [[true, true], 'A']);
    assert.match(sectionOf('hornpipe-break-melodic'), /<li><b>Hook the 5th string at fret 7 first,<\/b> as for the rolled break\. The tab writes it 7, and it sounds A\.<\/li>/);
    // What the two tabs say of themselves.
    assert.strictEqual(first.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. All 52 notes of the tune are here, each at its own count and pitch, and all but one are picked: the F♯ in measure 6 is pulled off. Eleven more fill in where the tune holds a note. The hand is at frets 2 to 7 up to count 3 of measure 4, at frets 9 to 12 from there to count 3 of measure 5, and at frets 4 to 7 from there to the end.');
    assert.strictEqual(second.use, 'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 53 notes of the tune are here, each at its own count and pitch, and all but two are picked: the A that ends measure 2 and the F♯ in measure 6 are pulled off. Ten more fill in where the tune holds a note. Measure 1 is the rolled break’s, and so is measure 3 but for its last note, which is the open B here. From count 2 of measure 5 to the end it is the first part’s break again.');
    assert.deepStrictEqual([underFingers(a, 0, after(4, 4)), underFingers(a, after(4, 4), after(5, 4)), underFingers(a, after(5, 4), after(9, 1))], [[2, 7], [9, 12], [4, 7]]);
    const tail = (p, from) => p.brk.notes.filter(n => n.t >= from).map(n => n.t + ' ' + written(n));
    assert.deepStrictEqual(tail(b, after(5, 2)), tail(a, after(5, 2)));
    assert.notDeepStrictEqual(tail(b, after(5, 1.5)), tail(a, after(5, 1.5)));
    assert.strictEqual(first.from, 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.');
    assert.strictEqual(second.from, first.from);
    // The one note from outside the scale is the tune's own.
    assert.deepStrictEqual([first.outside, second.outside], [undefined, named(b.tuneId).outside]);
    // No measure of either tab is a measure of another tab on any page, but for the three the two parts share, the second's pickup, which the third song's melodic break has, and the rolled break's measure 1.
    const others = new Set(LICKS.filter(l => l !== first && l !== second).flatMap(l => l.tab.split(' | ')));
    assert.deepStrictEqual([bars.flat().filter(m => others.has(m)), bars[0].flatMap((m, i) => (m === bars[1][i] ? [i] : []))], [bars[1].slice(0, 2), [6, 7, 8]]);
    assert.strictEqual(named(RING_MELODIC.first[1]).tab.split(' | ')[0], bars[1][0]);
});

test('third fiddle tune, melodic: measure 6 is the D scale tab’s way down, the run from the high D is on two strings at one string’s frets, and two measures are the rolled break’s', () => {
    const [a, b] = hornpipeMelodic(), [single] = hornpipeSingle(), [, rolled] = hornpipeParts(), own = sectionOf('hornpipe-break-melodic').replace(/&nbsp;/g, ' '), scale = T.read(named('brk-d-scale')).notes;
    // The scale tab from the G after its top note to its low A, and one D more.
    const six = barNotes(a, 6).map(written), down = scale.slice(5, 12), tune = a.tune.notes.filter(n => barNo(n) === 6);
    assert.deepStrictEqual([noteName(scale[4]), down.map(noteName).join(' '), high(down[6]) === Math.min(...scale.map(high))], ['A', 'G F♯ E D C♯ B A', true]);
    assert.deepStrictEqual([barNotes(b, 6).map(written), six.filter(x => x !== 't3.7'), six.length], [six, down.map(written), 8]);
    assert.deepStrictEqual([tune.map(noteName).join(' '), six.slice(3, 5), high(barNotes(a, 6)[3]) === high(barNotes(a, 6)[4])], ['G F♯ E D D C♯ B A', ['t3.7', 'm1.0'], true]);
    assert.ok(/<section class="card" id="c-and-d"[\s\S]*?<\/section>/.exec(BRK_HTML)[0].includes('data-lick="brk-d-scale"'));
    assert.match(own, /<li><b>Start with measure 6\.<\/b> It is the same in both parts\. It is the D scale tab on <a href="\.\.\/breaks\/#c-and-d">the page on building a break<\/a> on its way down, from G to the low A, with the same fingers and one more D\. The tune has D twice there: the first is the 3rd string at fret 7, and the second is the open 1st string\.<\/li>/);
    // Down from the high D: one string there, two here, at the same frets.
    const [run, theirs] = [a, single].map(p => barNotes(p, 5).slice(0, 4));
    assert.deepStrictEqual([run.map(written), theirs.map(place), run.map(n => n.f)], [['m1.12', 't5.11', 'm1.9', 't5.7'], ['1.12', '1.11', '1.9', '1.7'], theirs.map(n => n.f)]);
    assert.deepStrictEqual([run, theirs, a.tune.notes.filter(n => barNo(n) === 5).slice(0, 4)].map(ns => ns.map(noteName).join(' ')), Array(3).fill('D C♯ B A'));
    assert.match(own, /<li><b>One run, two strings\.<\/b> In measure 5 of the first part the tune comes down D C♯ B A\. The single-string break has all four on the 1st string, at frets 12, 11, 9 and 7\. Here every second one is on the 5th string at the same fret, so the middle finger and the thumb take turns\. The fretting thumb takes the C♯, and the hook holds the A\.<\/li>/);
    for (let f = 7; f <= 17; f++) assert.strictEqual(T.pitch(5, f), T.pitch(1, f), 'fret ' + f);
    assert.match(own, /<li><b>Take it to another tune in D\.<\/b> Look for its runs in the D scale tab first, and take the places from there\. From fret 7 up, put every second note of a run on the 5th string, at the fret it has on the 1st\. Where the tune holds a note and the hand has to move, fill with an open string\.<\/li>/);
    // The broken chords: the tune's own notes and no others, three to a chord, no string twice in a row, and the rolled break's but for one B.
    for (const m of [1, 3]) {
        const ns = barNotes(b, m), theirs = barNotes(rolled, m);
        assert.deepStrictEqual([addedTo(b).filter(x => barNo(x.n) === m), new Set(ns.map(noteName)).size, ns.every((n, i) => !i || n.s !== ns[i - 1].s)], [[], 3, true], 'measure ' + m);
        assert.deepStrictEqual(ns.flatMap((n, i) => (written(n) === written(theirs[i]) ? [] : [i + ' ' + noteName(n) + ' ' + place(n) + ', there ' + place(theirs[i])])), m === 1 ? [] : ['7 B 2.0, there 3.4']);
    }
    assert.match(own, /<li><b>Where the tune is a roll already\.<\/b> Measures 1 and 3 of the second part are its own broken chords, and change string on every note\. So measure 1 is the rolled break's, and measure 3 is too but for its last B, which is the open 2nd string here\.<\/li>/);
});

test('third fiddle tune, melodic: the 21 notes that fill the gaps are of the four kinds the page names', () => {
    const [a, b] = hornpipeMelodic(), kinds = { beside: [], between: [], chord: [], octave: [] };
    for (const p of [a, b]) for (const { n, from, next } of addedTo(p)) {
        const apart = Math.abs(high(next) - high(from)), mid = (high(n) - high(from)) * (high(next) - high(n)) > 0;
        const kind = !apart && Math.abs(high(n) - high(from)) <= 2 ? 'beside' : (apart === 3 || apart === 4) && mid ? 'between' : HORNPIPE_TONES[chordOver(p, n)].includes(noteName(n)) ? 'chord' : 'octave';
        assert.ok(T.SCALES['D major'].includes(pcOf(n)), onCount(p, n));
        if (kind === 'octave') assert.deepStrictEqual([noteName(from), noteName(next), apart, place(n)], ['E', 'E', 12, '1.0'], onCount(p, n));
        kinds[kind].push(onCount(p, n) + ' ' + [from, n, next].map(noteName).join(' ') + (kind === 'chord' ? ' over ' + chordOver(p, n) : ''));
    }
    assert.deepStrictEqual(kinds, {
        beside: ['first 2 count 2.5 D E D', 'first 4 count 2.5 A G A', 'first 8 count 2.5 D C♯ D', 'second 2 count 2.5 G F♯ G', 'second 4 count 2.5 A G A', 'second 5 count 2.5 B A B', 'second 8 count 2.5 D C♯ D'],
        between: ['first 8 count 1.5 F♯ E D', 'second 2 count 1.5 B A G', 'second 4 count 1.5 C♯ B A', 'second 5 count 1.5 G A B', 'second 8 count 1.5 F♯ E D'],
        chord: ['first 1 count 1.5 D A D over D', 'first 1 count 2.5 D D D over D', 'first 1 count 3.5 D F♯ A over D', 'first 3 count 2.5 E C♯ E over A', 'first 4 count 3.5 A G B over A7', 'second 2 count 3.5 G D B over G', 'second 4 count 3.5 A E G over A'],
        octave: ['first 3 count 1.5 E D E', 'first 3 count 3.5 E D E']
    });
    assert.match(sectionOf('hornpipe-break-melodic').replace(/&nbsp;/g, ' '), /<li><b>The gaps\.<\/b> Where the tune holds a note, one note is added after it, but for the last D\. That makes 21:\s*<ul class="plain">\s*<li>Seven are the scale note beside it, where the tune comes back to the same note: D E D, A G A, D C♯ D\.<\/li>\s*<li>Five are the note between, where the tune goes a third up or down: G A B, C♯ B A, F♯ E D\.<\/li>\s*<li>Seven are notes of the chord: D A D over D, E C♯ E over A\.<\/li>\s*<li>Two are the open D in measure 3 of the first part, while the hand goes from one E to another an octave away\.<\/li>\s*<\/ul>\s*<\/li>/);
});

test('third fiddle tune, melodic: the fretting hand has a finger to a fret and moves only under a string that needs none, and three measures are picked alike', () => {
    const [a, b] = hornpipeMelodic(), hand = ns => ns.map(n => n.by).join(''), WORDS = { t: 'thumb', i: 'index', m: 'middle' }, own = sectionOf('hornpipe-break-melodic'), places = [a, b].map(handPlaces);
    // “Up to that point it moves seven times in the first part and six in the second”: the first note after each move, and what sounds during it.
    const moves = places.map((ps, i) => ps.slice(1).map(x => onCount([a, b][i], x.first) + ' ' + place(x.first) + ' under ' + x.under.map(noteName).join(' ')));
    assert.deepStrictEqual(moves, [
        ['first 1 count 3.5 4.4 under D D D', 'first 2 count 1 4.4 under G', 'first 2 count 2.5 2.5 under D', 'first 3 count 2 4.2 under D', 'first 4 count 1 3.6 under D', 'first 4 count 4 1.9 under A G', 'first 5 count 4 1.5 under A'],
        ['second 1 count 1 4.4 under G', 'second 2 count 1.5 4.7 under B', 'second 2 count 4 3.4 under G D', 'second 4 count 1 3.6 under B', 'second 5 count 2 1.9 under A', 'second 5 count 4 1.5 under A']
    ]);
    // The last place in both is frets 4 to 7, from count 4 of measure 5, and most of what the fingers have to do is there.
    const fingers = [a, b].flatMap(p => p.brk.notes.filter(n => !needsNone(n) && n.s < 5));
    assert.deepStrictEqual(places.map(ps => [ps[ps.length - 1].lo, ps[ps.length - 1].hi]), [[4, 4], [4, 4]]);
    assert.deepStrictEqual([a, b].map(p => underFingers(p, after(5, 4), after(9, 1))), [[4, 7], [4, 7]]);
    assert.ok(fingers.filter(n => n.f >= 4 && n.f <= 7).length > fingers.length / 2);
    // The same check on the E of measure 8 picked at fret 9: the hand would have to stretch over five frets, so it is refused.
    const wide = Object.assign({}, a, { brk: T.read(Object.assign({}, named(a.id), { tab: named(a.id).tab.replace('i2.7 p2.5', 'i2.7 t3.9') })) });
    assert.throws(() => handPlaces(wide), /more than a finger to a fret/);
    assert.match(own, /<li><b>The fretting hand<\/b> has a finger to a fret, and its home is frets 4 to 7\. From count 4 of measure 5 to the end, in both parts, it stays there\. Up to that point it moves seven times in the first part and six in the second, each time while a string that needs no finger sounds: an open one, or the hooked A\. Where two notes in a row are at one fret, as E and G are in measure 7 of each part, the same finger frets both, moving over in time\.<\/li>/);
    for (const p of [a, b]) assert.deepStrictEqual(atOneFret(barNotes(p, 7)), ['E 2.5, G 1.5'], p.part);
    // The fretting thumb: C♯ twice, on the 5th string, and nothing else.
    assert.deepStrictEqual([a, b].map(p => p.brk.notes.filter(n => n.s === 5 && !needsNone(n)).map(n => onCount(p, n) + ' ' + noteName(n) + ' ' + place(n))), [['first 4 count 4.5 C♯ 5.11', 'first 5 count 1.5 C♯ 5.11'], []]);
    // The picking: every finger on its usual strings, and one order for three measures.
    for (const p of [a, b]) assert.ok(picks(p.id).every(n => T.USUAL[n.by].includes(n.s)), p.id);
    const alike = [barNotes(a, 3), barNotes(a, 7), barNotes(b, 7)].map(hand);
    assert.deepStrictEqual(alike, Array(3).fill('imtitmim'));
    assert.ok(own.includes('<li><b>The picking hand</b> has its usual strings throughout. Measure 3 of the first part and measure 7 of both are picked alike, so learn that once: ' + [...alike[0]].map(f => WORDS[f]).join(', ') + '.</li>'));
});

test('third fiddle tune, melodic: either part can follow either, in any of the three styles, and what the two tabs ask is what they play', () => {
    const [a, b] = hornpipeMelodic(), first = named(a.id), second = named(b.id), own = sectionOf('hornpipe-break-melodic'), all = [hornpipeParts(), hornpipeSingle(), [a, b]].flat();
    for (const p of [a, b]) {
        const end = p.brk.notes[p.brk.notes.length - 1], rest = p.brk.rests[p.brk.rests.length - 1];
        assert.deepStrictEqual([written(end), end.t, rest.t, rest.len, p.brk.notes[0].t], ['m1.0', after(8, 3), after(8, 4), 4, 12], p.part);
    }
    // Any of the six tabs into any of them: the next pickup starts a beat after the last pick, with no finger down.
    assert.strictEqual(all.length, 6);
    for (const x of all) for (const y of all) {
        const last = x.brk.notes.filter(n => n.t === after(8, 3)), start = y.brk.notes[0];
        assert.ok(last.length && last.every(n => !n.f) && after(8, 1) + start.t - last[0].t === 4 && x.brk.notes.every(n => n.t <= last[0].t), x.id + ' into ' + y.id);
    }
    // Played on into each other, the pickup in the beat the other leaves, all four joins of this style pass every rule.
    const runOn = (x, y) => Object.assign({}, second, { chords: x.chords.concat(y.chords.slice(1)), tab: x.tab.replace(/ r:4$/, ' ') + y.tab.replace(/^r:12 /, '') }, x.outside || y.outside ? {} : { outside: undefined });
    for (const x of [first, second]) for (const y of [first, second]) {
        const both = runOn(x, y);
        assert.strictEqual(T.read(both).measures, 17);
        passes(both, x.id + ' run on into ' + y.id);
    }
    // The same check on an ending that passes alone but has the thumb pick a count late: it is refused where the next pickup starts with the thumb, so the check does look past the join.
    const late = Object.assign({}, first, { tab: first.tab.replace('t3.6 m1.0:4 r:4', 't3.6 m1.0 t3.6 r:4') });
    assert.notStrictEqual(late.tab, first.tab);
    passes(late, 'the late ending alone');
    passes(runOn(late, first), 'the late ending into the middle finger');
    refuses(runOn(late, second), 'measure 9, count 4, string 4 fret 7: the thumb picks twice in a row');
    assert.match(own, /<li><b>The ends meet\.<\/b> Both parts end on the open 1st string and leave count 4 for the next pickup\. So either part can follow either, in any of the three styles, and each can be played twice\.<\/li>/);
    // What the first asks: the moves, the thumb and its other way, one fret with two notes on it, and the slurs.
    assert.strictEqual(first.ask, 'Hook the 5th string at fret 7 first. Listen for whether the tune can still be heard through the notes that are added. In measures 1 to 3 the hand moves five times, up or down two frets, each time while an open string sounds: say whether that is too many. From measure 4 into measure 5 the fretting thumb takes C♯, the 5th string at fret 11, twice: check that it reaches. If it does not, C♯ is also the 1st string at fret 11, hammered on from B and then pulled off from D. In measure 7, E and G are next to each other at fret 5: say whether you lay one finger across the two strings or use two. Three notes are slurred, in measures 1, 6 and 8: check that they are as loud as the picked ones.');
    const early = handPlaces(a).filter(x => x.first.t <= after(4, 1)), slurs = p => p.brk.notes.filter(n => !'tim'.includes(n.by)).map(barNo);
    assert.deepStrictEqual([early.length - 1, early.every((x, i) => { const at = i % 2 ? 4 : 2; return x.lo <= at && at <= x.hi; }), early.slice(1).every(x => x.under.every(n => !n.f))], [5, true, true]);
    assert.deepStrictEqual([barNotes(a, 7).slice(-2).map(n => noteName(n) + ' ' + place(n)), slurs(a)], [['E 2.5', 'G 1.5'], [1, 6, 8]]);
    const other = Object.assign({}, first, { tab: first.tab.replace('m1.9 t5.11 | m1.12 t5.11', 'm1.9 h1.11 | m1.12 p1.11') });
    assert.notStrictEqual(other.tab, first.tab);
    passes(other, 'C♯ on the 1st string');
    assert.deepStrictEqual(T.read(other).notes.map(high), a.brk.notes.map(high));
    // What the second asks: three notes on one string, the move under one open B, and the two B's up the neck.
    assert.strictEqual(second.ask, 'Play the whole tune, each part twice, and listen for the joins. From measure 2 into measure 3, B, A and G♯ come one after the other on the 3rd string, at frets 4, 2 and 1, and the A is pulled off: check that the three come out even. After measure 3 the hand goes from frets 1 and 2 to fret 6 while one open B sounds: say whether that is enough time. In measure 5, B is the 1st string at fret 9, with the hooked A before it and after it: check that the hand gets up there and back in time. If you know Bill Keith’s “Sailor’s Hornpipe,” say whether this is too close to it to publish.');
    assert.deepStrictEqual(between(b, after(2, 4), after(3, 1.5)).map(n => noteName(n) + ' ' + written(n)), ['B t3.4', 'A p3.2', 'G♯ t3.1']);
    assert.deepStrictEqual([[...new Set(barNotes(b, 3).filter(n => n.f).map(n => n.f))], between(b, after(3, 4), after(4, 1.5)).map(place)], [[1, 2], ['1.2', '2.0', '3.6']]);
    assert.deepStrictEqual(barNotes(b, 5).slice(1, 6).map(n => noteName(n) + ' ' + place(n)), ['A 5.7', 'B 1.9', 'A 5.7', 'B 1.9', 'A 5.7']);
    assert.doesNotMatch([first, second].map(l => l.use + l.from + l.ask).join(' '), /stock|from memory/);
});

// ---- Three beats to a measure -----------------------------------------------------

test('a lick with beats: 3 has six counts to a measure adding up to 12, and is read, checked, drawn and spoken that way', () => {
    const three = (tab, more) => lick(tab, Object.assign({ beats: 3 }, more));
    const waltz = three('t3.0:4 t3.0:4 t3.0:4 | t4.0:8 t4.0:4', { chords: [['G', 'D'], 'C'] });
    passes(waltz);
    assert.deepStrictEqual([T.read(waltz).measure, T.read(lick(ROLL)).measure, T.MEASURE], [12, 16, 16]);
    assert.deepStrictEqual(T.read(waltz).notes.map(n => n.t), [0, 4, 8, 12, 20]);
    // Each kind of measure refuses the other's length, and says the length it wanted.
    refuses(three('t3.0:4 t3.0:4 t3.0:4 t3.0:4'), 'measure 1 adds up to 16 sixteenths, not 12');
    refuses(lick('t3.0:4 t3.0:4 t3.0:4'), 'measure 1 adds up to 12 sixteenths, not 16');
    // One way to write each thing: four beats is written by leaving `beats` off.
    for (const beats of [4, 2, '3', null]) refuses(lick(ROLL, { beats }), 'beats can only be 3');
    // A problem is named by its place in a measure of three. The third quarter note of the second measure is count 3 there: in a measure of four it would be count 2.
    refuses(three('t3.0:4 t3.0:4 t3.0:4 | t4.0:8 m4.0:4'), 'measure 2, count 3, string 4 fret 0: has the middle on string 4');
    // And the first note of the second measure is in the second measure: in measures of four it would still be in the first.
    refuses(three('t3.0:4 t3.0:4 t3.0:4 | m4.0:4 t4.0:8'), 'measure 2, count 1, string 4 fret 0: has the middle on string 4');
    refuses(three('t3.0:4 t3.0:4 t3.0:4 | t4.0:9 r:3'), 'measure 2, count 3: a rest starts between two counts');
    // A lick that changes style changes at its own barline: the second measure here is single-string from its first note.
    passes(three('t3.0:4 t3.0:4 t3.0:4 | t3.0 i3.0 t3.0 i3.0 t3.0 i3.0', { style: ['scruggs', 'single-string'] }));
    // Drawn: six counts, and a second chord over count 3 as in a measure of four.
    assert.deepStrictEqual(T.draw(waltz, 2).split('\n'), [
        '      G           D      C',
        '      1  &  2  &  3  &   1  &  2  &  3  &',
        '1 D |------------------|------------------|',
        '2 B |------------------|------------------|',
        '3 G |-0-----0-----0----|------------------|',
        '4 D |------------------|-0-----------0----|',
        '5 g |------------------|------------------|',
        '      t     t     t      t           t']);
    // A measure to a row is 24 characters, so on a phone a measure of three is never cut. Cut, it is cut before count 3, where a measure of four is.
    assert.deepStrictEqual([T.longest(T.draw(waltz, 1)), T.rows(waltz, 30), T.rows(waltz, 23)], [24, 1, 0.5]);
    assert.deepStrictEqual(T.draw(waltz, 0.5).split('\n\n').map(row => row.split('\n').slice(0, 3)), [
        ['      G', '      1  &  2  &', '1 D |------------'], ['      D', '      3  &', '1 D |------|'],
        ['      C', '      1  &  2  &', '1 D |------------'], ['      3  &', '1 D |------|', '2 B |------|']]);
    // Three names are one for each beat, and a name is drawn where the chord changes: over count 2 here, which two names cannot reach.
    const turn = three('t3.0:4 t3.0:4 t3.0:4 | t4.0:4 t4.0:4 t4.0:4 | t3.0:4 t3.0:4 t3.0:4', { chords: [['D', 'G', 'G'], ['G', 'G', 'D'], ['G', 'D', 'G']] });
    passes(turn);
    assert.deepStrictEqual(T.draw(turn, 4).split('\n').slice(0, 2), ['      D     G            G           D      G     D     G', '      1  &  2  &  3  &   1  &  2  &  3  &   1  &  2  &  3  &']);
    assert.deepStrictEqual(T.draw(turn, 0.5).split('\n\n').map(row => row.split('\n')[0]), ['      D     G', '      3  &', '      G', '      D', '      G     D', '      G']);
    refuses(three('t3.0:4 t3.0:4 t3.0:4', { chords: [['G', 'D', 'G', 'D']] }), 'or in a measure of three beats one for each beat');
    assert.strictEqual(T.say(waltz), 'Measure 1. Count 1: thumb on the 3rd string, open, held 2 counts. Count 2: thumb on the 3rd string, open, held 2 counts. Count 3: thumb on the 3rd string, open, held 2 counts. ' +
        'Measure 2. Count 1: thumb on the 4th string, open, held 4 counts. Count 3: thumb on the 4th string, open, held 2 counts.');
});

// ---- The blues page ---------------------------------------------------------------

const J = require('../blues/jam.js');
const BLU = PAGES.blues, FORM_IDS = Object.keys(J.FORMS), PLACES = [0, 1, 2, 3, 4, 5], PATTERNS = ['vamp', 'boogie', 'roll'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The four in G, which the jam can stop on. The fifth is in E and has a test of its own.
const ENDINGS = BLU.filter(l => l.job === 'ending' && l.id !== 'blues-end-e');
/** The notes of a chord, by its name: G7 is G, B, D and F. */
const spell = name => { const [, root, kind] = /^([A-G][♯♭]?)(m|7)$/.exec(name); return (kind === 'm' ? [0, 3, 7] : [0, 4, 7, 10]).map(x => (pc(root) + x) % 12); };
/** The chord a place in a tab is over. A measure with two of them changes on count 3. */
const chordUnder = (chords, t) => { const c = [].concat(chords[Math.floor(t / T.MEASURE)]); return c[Math.floor(t % T.MEASURE / (T.MEASURE / c.length))]; };

test('blues: the four forms are the twelve bars as the sources give them, with a seventh chord in every bar but where the minor ones come in', () => {
    const bars = s => s.split(' ').map(n => ({ 1: 'G7', 4: 'C7', 5: 'D7' })[n]);
    assert.deepStrictEqual(J.FORMS.plain.chords, bars('1 1 1 1 4 4 1 1 5 4 1 5'));
    // The quick change is the 4 in bar 2, and nothing else.
    assert.deepStrictEqual(J.FORMS.quick.chords, bars('1 4 1 1 4 4 1 1 5 4 1 5'));
    assert.deepStrictEqual(J.FORMS.six.chords, [...bars('1 1 1 1 4 4 1'), 'Em', ...bars('5 4 1 5')]);
    assert.deepStrictEqual(J.FORMS.turn.chords, [...bars('1 1 1 1 4 4 1 1 5 4'), ['G7', 'Em'], ['Am', 'D7']]);
    // Each chord’s number is its root’s place in the G scale, with an m for a minor one.
    const used = [...new Set(FORM_IDS.flatMap(f => J.FORMS[f].chords.flat()))];
    assert.deepStrictEqual(Object.keys(J.NUMBER).sort(), used.sort());
    for (const c of used) assert.strictEqual(J.NUMBER[c], (T.SCALES['G major'].indexOf(spell(c)[0]) + 1) + (c.endsWith('m') ? 'm' : ''), c);
});

test('blues: each lick is for two bars of the twelve, says which before anything else, and goes over the chords some form has there', () => {
    assert.deepStrictEqual([BLU.filter(l => !l.part && l.bar).length, BLU.filter(l => l.part).length, ENDINGS.length, BLU.length], [29, 8, 4, 42]);
    for (const l of BLU.filter(x => x.bar)) {
        assert.ok(l.bar % 2 && l.bar < 12 && T.read(l).measures === 2, l.id);
        assert.ok(l.use.startsWith('Bars ' + l.bar + ' and ' + (l.bar + 1)), l.id);
        const forms = FORM_IDS.filter(f => same(J.FORMS[f].chords.slice(l.bar - 1, l.bar + 1), l.chords));
        assert.ok(forms.length, l.id + ' fits no form');
        if (!forms.includes('plain')) assert.match(l.use, { quick: / with the quick change\. /, six: / when bar 8 is Em\. /, turn: / with four chords in them, two beats each: G7, Em, Am and D7\. / }[forms[0]], l.id);
    }
    // A pattern that goes behind the singer is not for two bars alone, but for the boogie’s turn at the end.
    assert.deepStrictEqual(BLU.filter(l => l.part && l.bar).map(l => [l.id, l.bar]), [['blues-boogie-turn', 11]]);
    assert.ok(BLU.every(l => (l.job === 'backup') === Boolean(l.part)), 'a pattern is filed as a lick, or a lick as a pattern');
    assert.ok(BLU.filter(l => !l.part).every(l => (l.job === 'turnaround') === (l.bar === 11)));
});

test('blues: an ending is bars 11 and 12 with the 1 back on count 3, stops there on a G, and is never in the menus of the jam, which goes round', () => {
    for (const l of ENDINGS) {
        assert.ok(same(l.chords, ['G7', ['D7', 'G7']]) && !l.bar && !l.part, l.id);
        assert.ok(l.use.startsWith('Bars 11 and 12, the last time round. '), l.id);
        const home = picks(l.id).filter(n => n.t >= 24);
        assert.ok(home.some(n => n.t === 24 && T.pitch(n.s, n.f) % 12 === pc('G')) && home.every(n => spell('G7').includes(T.pitch(n.s, n.f) % 12)), l.id + ' is not home on count 3');
        for (const form of FORM_IDS) for (const k of PLACES) assert.ok(J.menu(BLU, form, k).every(o => o.id !== l.id), l.id);
    }
    assert.strictEqual(named('blues-end-down').tab.split(' | ')[0], named('blues-s-walk-down').tab.split(' | ')[0]);
    assert.ok(BLU_HTML.includes('is home on G7 by count 3 of bar 12, or in E on E7. Turn Loop off to hear one stop. The jam goes round until you press “Last time round”, and then it stops on one of the four in G.'));
    // A played tab hides where it came from, so the page has to say it.
    assert.ok(ENDINGS.every(l => /^A stock (phrase|tag), written from memory\. No written source was read for it\.$/.test(l.from)));
    assert.ok(unsure('blues').some(line => line.startsWith('Three stock phrases were written from memory, with no written source: ') && line.endsWith(' So were the five endings, and where the one in E sits on the banjo was worked out from the tuning. The other licks were written for this page.')));
});

test('blues: the notes the words over each ending name are the ones it plays', () => {
    const says = (id, words) => assert.ok(named(id).use.includes(words), id + ' no longer says: ' + words), name = n => T.NAMES[T.pitch(n.s, n.f) % 12];
    says('blues-end-down', 'the thumb climbs the 4th string, D, F♯ and G, and the last pinch is the G7 of the vamp.');
    assert.deepStrictEqual(picks('blues-end-down').filter(n => n.t >= 16 && n.by === 't' && n.s === 4).map(name), ['D', 'F♯', 'G']);
    assert.ok(named('blues-end-down').tab.endsWith(' m1.3+i2.3+t3.4:4') && named('blues-vamp').tab.includes(' m1.3+i2.3+t3.4 '));
    says('blues-end-up', 'climbs the 3rd string a fret at a time with every note picked twice, B, C, C♯ and D, and D is there on count 1 of bar 12. Then F♯ and A lead to the high G');
    const up = picks('blues-end-up'), climb = up.filter(n => n.t >= 4 && n.t < 20);
    assert.deepStrictEqual(climb.map(n => [n.s, n.f]), [4, 4, 5, 5, 6, 6, 7, 7].map(f => [3, f]));
    assert.deepStrictEqual([climb.map(name).join(' '), climb[6].t, up.slice(9).map(name).join(' ')], ['B B C C C♯ C♯ D D', 16, 'F♯ A G']);
    says('blues-end-shave', 'G, D, D, E and D, a beat of nothing on count 1 of bar 12, then F♯ and G. The second D is the 2nd string at fret 3');
    const tune = picks('blues-end-shave').filter(n => n.t < 24), last = picks('blues-end-shave').filter(n => n.t >= 24);
    assert.deepStrictEqual([tune.map(name).join(' '), tune[2].s, tune[2].f, tune[5].t], ['G D D E D F♯', 2, 3, 20]);
    assert.deepStrictEqual([last.map(n => n.f), last.some(n => name(n) === 'G')], [[0, 0, 0], true]);
    says('blues-end-run', 'From the open 5th string the scale runs down, G, F, E, D, C, B and A, each note on another string from the one before. In bar 12 the line turns back up, D, F♯, A and F♯, to the same open G on count 3');
    const run = picks('blues-end-run');
    assert.deepStrictEqual([run.filter(n => n.t < 16), run.filter(n => n.t >= 16)].map(ns => ns.map(name).join(' ')), ['G F E D C B A', 'D F♯ A F♯ G']);
    assert.ok(run.every((n, i) => !i || n.s !== run[i - 1].s) && [run[0], run[run.length - 1]].every(n => n.s === 5 && !n.f) && run[run.length - 1].t === 24);
});

test('blues: the ending in E is the walk down moved to E, out of the vamp and home to it on count 3, with no open string, and no capo moves it', () => {
    const l = named('blues-end-e'), p = picks(l.id), name = n => T.NAMES[T.pitch(n.s, n.f) % 12], vamp = named('blues-vamp-e').tab, app = file('blues/app.js');
    assert.deepStrictEqual([l.chords, l.scale, l.bar, l.part, T.read(l).measures], [['E7', ['B7', 'E7']], 'E7, A7 and B7', undefined, undefined, 2]);
    assert.ok(l.use.startsWith('Bars 11 and 12, the last time round, in E with no capo and no open string. ') && p.every(n => n.f));
    // The line: a fret to a beat from count 2 to count 1 of bar 12, and the same one as in G, nine half steps up.
    const walk = p.filter(n => n.by === 't' && n.t >= 4 && n.t <= 16), inG = picks('blues-end-down').filter(n => n.by === 'm' && n.t >= 4 && n.t <= 16);
    assert.deepStrictEqual([walk.map(n => [n.t, n.s, n.f]), walk.map(name)], [[[4, 3, 7], [8, 3, 6], [12, 3, 5], [16, 3, 4]], ['D', 'C♯', 'C', 'B']]);
    assert.deepStrictEqual(walk.map(n => T.pitch(n.s, n.f) % 12), inG.map(n => (T.pitch(n.s, n.f) + 9) % 12));
    assert.ok(l.use.includes('From count 2 the thumb walks down the 3rd string a fret at a time, D, C♯, C and B, and is on B at count 1 of bar 12. After each of the first three the index finger picks E, the 2nd string at fret 5. For B7 the 2nd string goes down to fret 4 as well, and A is the 1st string at fret 7.'));
    assert.deepStrictEqual(p.filter(n => n.t > 4 && n.t < 24 && n.by !== 't').map(n => [n.by, n.t, n.s, n.f]), [['i', 6, 2, 5], ['i', 10, 2, 5], ['i', 14, 2, 5], ['i', 18, 2, 4], ['m', 20, 1, 7]]);
    assert.ok(p.filter(n => n.t >= 16 && n.t < 24).every(n => spell('B7').includes(T.pitch(n.s, n.f) % 12)));
    // The first note and the last pinch are the vamp's own E7, and E is in the pinch.
    assert.ok(l.tab.startsWith('t4.6:4 ') && l.tab.endsWith(' m1.6+i2.5+t3.7:8') && vamp.includes('| t4.6:4 m1.6+i2.5+t3.7 x '));
    assert.ok(p.some(n => n.t === 24 && name(n) === 'E') && p.every(n => n.t <= 24));
    // It comes straight out of the vamp in E, in every form.
    for (const form of FORM_IDS) {
        const c = J.chorus(BLU, form, J.preset(BLU, form, 'vamp'), 'E'), ten = list => list.slice(0, 10);
        passes(Object.assign({}, l, { chords: ten(c.chords).concat(l.chords), tab: ten(c.tab.split(' | ')).concat(l.tab).join(' | ') }), form);
    }
    // The page's script leaves it out of the jam's menu and takes the capo off for it, by its scale. The page says both.
    assert.deepStrictEqual(BLU.filter(x => x.scale === 'E7, A7 and B7').map(x => x.id), ['blues-vamp-e', 'blues-vamp-e-six', 'blues-end-e']);
    for (const line of ["const inE = l => l.scale === 'E7, A7 and B7';", "LICKS.filter(l => l.job === 'ending' && !inE(l))", 'LICKS.some(l => inE(l) && l.id === S.playing()) ? 0 : ']) assert.ok(app.includes(line), line);
    assert.ok(BLU_HTML.includes('Both tabs above, and <a href="#endings">the ending in E</a>, sound in E whatever key is chosen at the top.'));
    assert.match(BLU_HTML, /<p class="eyebrow">The same two bars in E, with no open string · E7 B7 E7<\/p>\s*<div data-lick="blues-end-e"><\/div>/);
});

test('blues: for every two bars of every form there are the three patterns behind the singer and a lick in each style', () => {
    for (const form of FORM_IDS) for (const k of PLACES) {
        const menu = J.menu(BLU, form, k), chords = J.FORMS[form].chords.slice(2 * k, 2 * k + 2);
        assert.deepStrictEqual(menu.filter(o => o.back).map(o => o.id), PATTERNS);
        assert.deepStrictEqual([...new Set(menu.filter(o => !o.back).map(o => o.style))].sort(), T.STYLES.slice().sort(), form + ', bars ' + (2 * k + 1));
        for (const o of menu) {
            assert.strictEqual(o.bars.length, 2, o.id);
            const l = BLU.find(x => (o.back ? x.part : x.id) === o.id);
            assert.strictEqual(o.title, l.title);
            if (!o.back) assert.ok(same([l.chords, l.tab, l.style], [chords, o.bars.join(' | '), o.style]), o.id);
        }
    }
});

test('blues: any choice for two bars goes on to any choice for the next two, in every form, and from bar 12 back to bar 1', () => {
    let joins = 0;
    for (const form of FORM_IDS) {
        const chords = J.FORMS[form].chords;
        for (const k of PLACES) for (const a of J.menu(BLU, form, k)) for (const b of J.menu(BLU, form, (k + 1) % 6)) {
            const next = 2 * ((k + 1) % 6), l = { id: form + ', bars ' + (2 * k + 1) + ' on: ' + a.id + ', then ' + b.id, style: [a.style, a.style, b.style, b.style], scale: 'G7, C7 and D7',
                chords: [...chords.slice(2 * k, 2 * k + 2), ...chords.slice(next, next + 2)], tab: [...a.bars, ...b.bars].join(' | ') };
            passes(Object.assign(l, { outside: J.outside(BLU, l) }), l.id);
            assert.deepStrictEqual(crossed(l), [], l.id);
            // Two fretted notes more than four frets apart need a quarter note between them, for the hand to move.
            const held = T.read(l).notes.filter(n => n.f && n.t >= 24 && n.t < 40);
            held.forEach((n, i) => { const was = held[i - 1]; if (was && n.t > was.t && n.t - was.t < 4) assert.ok(Math.abs(n.f - was.f) <= 4, l.id + ': fret ' + was.f + ' to ' + n.f); });
            joins++;
        }
    }
    // Six choices for most places, and seven for bars 3 and 4 and for the plain turnaround: 240 joins in each of three forms and 228 in the fourth.
    assert.strictEqual(joins, 3 * 240 + 228);
});

test('blues: a pattern behind the singer has every bar over its own chord, and a chord it has no bar for is left to the roll', () => {
    const bars = part => BLU.filter(l => l.part === part).flatMap(l => l.tab.split(' | ').map((tab, i) => ({ tab, chord: l.chords[i] })));
    let left = 0;
    for (const form of FORM_IDS) for (const k of PLACES) for (const o of J.menu(BLU, form, k).filter(x => x.back)) o.bars.forEach((tab, i) => {
        const chord = J.FORMS[form].chords[2 * k + i], own = bars(o.id).filter(b => same(b.chord, chord));
        if (own.length) assert.ok(own.some(b => b.tab === tab), o.id + ' over ' + chord);
        else { left++; assert.ok(o.id === 'boogie' && bars('roll').some(b => b.tab === tab && same(b.chord, chord)), o.id + ' over ' + chord); }
    });
    // The boogie has no minor chord: Em in bar 8, and both bars at the end of the form with four chords there.
    assert.strictEqual(left, 3);
});

test('blues: over G7 the vamp and the boogie do something else in the bar before the chord changes, and the boogie has a turnaround of its own', () => {
    for (const form of FORM_IDS) J.FORMS[form].chords.forEach((chord, b, all) => {
        if (chord !== 'G7') return;
        const bar = part => J.menu(BLU, form, b >> 1).find(o => o.id === part).bars[b % 2], changes = all[b + 1] !== 'G7', where = form + ', bar ' + (b + 1);
        // The vamp’s thumb goes down to F, and the boogie ends on its hammer-on.
        assert.strictEqual(bar('vamp').includes('t4.3'), changes, where);
        assert.strictEqual(bar('boogie').includes('t3.3h4'), changes && b !== 10, where);
        if (b === 10) assert.strictEqual(J.menu(BLU, form, 5).find(o => o.id === 'boogie').bars.join(' | '), named('blues-boogie-turn').tab, where);
    });
});

test('blues: a chorus is one lick of twelve measures that keeps every rule, and is the choices in their order', () => {
    for (const form of FORM_IDS) for (const name of [...PATTERNS, 'answer', ...T.STYLES]) {
        const parts = J.preset(BLU, form, name), c = J.chorus(BLU, form, parts, 'G');
        passes(c, form + ', ' + name);
        assert.deepStrictEqual(crossed(Object.assign({ id: name }, c)), []);
        assert.deepStrictEqual([c.chords, T.read(c).measures], [J.FORMS[form].chords, 12]);
        const chosen = parts.map((id, k) => J.menu(BLU, form, k).find(o => o.id === id));
        assert.strictEqual(c.tab, chosen.flatMap(o => o.bars).join(' | '));
        assert.deepStrictEqual(c.style, chosen.flatMap(o => [o.style, o.style]));
        // The boxes say whose bar it is only where the banjo backs some bars and leads others.
        assert.deepStrictEqual(c.lead, name === 'answer' ? chosen.flatMap(o => [!o.back, !o.back]) : null, name);
    }
    // The notes outside the three chords are those of the licks that are in it, with their reasons.
    const single = J.chorus(BLU, 'plain', J.preset(BLU, 'plain', 'single-string'), 'G'), rolled = J.chorus(BLU, 'plain', J.preset(BLU, 'plain', 'scruggs'), 'G');
    assert.deepStrictEqual([single.outside.map(o => o.pc), rolled.outside.map(o => o.pc)], [[1], [3]]);
    assert.ok([single, rolled].every(c => c.outside.every(o => BLU.some(l => (l.outside || []).includes(o)))));
});

test('blues: the ready-made choruses, what stays when the form changes, and Surprise me with its numbers handed in', () => {
    const style = id => BLU.find(l => l.id === id).style;
    for (const form of FORM_IDS) {
        for (const part of PATTERNS) assert.deepStrictEqual(J.preset(BLU, form, part), Array(6).fill(part));
        // The singer has the first two bars of each line, and the banjo answers in the other two.
        const answer = J.preset(BLU, form, 'answer');
        assert.deepStrictEqual([0, 2, 4].map(k => answer[k]), ['vamp', 'vamp', 'vamp']);
        assert.ok([1, 3, 5].every(k => style(answer[k]) === 'scruggs'));
        for (const s of T.STYLES) assert.deepStrictEqual(J.preset(BLU, form, s).map(style), Array(6).fill(s));
        // Every choice a new form still has is kept, and one it has not gives way to a lick in the same style.
        for (const from of FORM_IDS) for (const name of ['answer', ...T.STYLES]) {
            const before = J.preset(BLU, from, name), after = J.fit(BLU, form, before);
            after.forEach((id, k) => {
                const ids = J.menu(BLU, form, k).map(o => o.id);
                assert.ok(ids.includes(id));
                if (ids.includes(before[k])) assert.strictEqual(id, before[k]); else assert.strictEqual(style(id), style(before[k]));
            });
        }
        // Chance picks among the licks and never a pattern: the lowest number the first of them, the highest the last.
        const licks = k => J.menu(BLU, form, k).filter(o => !o.back).map(o => o.id);
        assert.deepStrictEqual(J.surprise(BLU, form, () => 0), PLACES.map(k => licks(k)[0]));
        assert.deepStrictEqual(J.surprise(BLU, form, () => 1 - 1e-12), PLACES.map(k => licks(k).pop()));
    }
});

test('blues: in each key the chords keep their numbers, and the capo and the 5th string are where the page on building a break has them', () => {
    const rows = table('capo-table', BRK_HTML);
    assert.deepStrictEqual(Object.keys(J.KEYS), ['G', ...rows.map(r => r[0]), 'E']);
    for (const [key, capo, fifth, sounds] of rows) {
        assert.strictEqual(J.capo(key), Number(capo), key);
        assert.deepStrictEqual(['G7', 'C7', 'D7'].map(c => J.inKey(c, key)), sounds.split(' ').map(c => c + '7'));
        assert.ok(J.setUp(key).startsWith('Key of ' + key + ': capo at fret ' + capo + ', and the 5th string up as far, to fret ' + fifth + '. '), J.setUp(key));
    }
    for (const key of Object.keys(J.KEYS)) for (const c of Object.keys(J.NUMBER)) {
        const up = (pc(key) - pc('G') + 12) % 12;
        assert.deepStrictEqual(spell(J.inKey(c, key)), spell(c).map(x => (x + up) % 12), c + ' in ' + key);
    }
    assert.deepStrictEqual(['G7', 'C7', 'D7', 'Em', 'Am'].map(c => J.inKey(c, 'E')), ['E7', 'A7', 'B7', 'C♯m', 'F♯m']);
    // In G and in E there is no capo.
    assert.deepStrictEqual([J.capo('G'), J.capo('E')], [0, 0]);
    for (const key of ['G', 'E']) assert.ok(J.setUp(key).startsWith('Key of ' + key + ': no capo. '), J.setUp(key));
    // Most of the licks have open strings, which only a capo can raise: nine frets of it for E.
    assert.ok(J.setUp('E').includes(' Most licks on this page have open strings in them, and it would take a capo at fret ' + J.KEYS.E + ' '), J.setUp('E'));
    assert.deepStrictEqual(BLU.filter(l => !l.part && T.read(l).notes.every(n => n.f)).map(l => l.id), ['blues-ss-call', 'blues-s-two-frets', 'blues-ss-two-frets', 'blues-ss-call-c', 'blues-end-e']);
});

test('blues: in E the chorus is the closed vamp, with no open string in it, over E’s own chords and with the band moved to them', () => {
    const parts = J.preset(BLU, 'plain', 'melodic');
    for (const form of FORM_IDS) {
        const c = J.chorus(BLU, form, parts, 'E'), real = J.FORMS[form].chords;
        passes(c, form);
        assert.deepStrictEqual(c.chords, real.map(x => (Array.isArray(x) ? x.map(y => J.inKey(y, 'E')) : J.inKey(x, 'E'))));
        assert.deepStrictEqual([c.lead, c.outside, [...new Set(c.style)]], [null, [], ['scruggs']]);
        const own = BLU.filter(l => l.part === 'vamp-e').flatMap(l => l.tab.split(' | '));
        assert.ok(c.tab.split(' | ').every(bar => own.includes(bar)), form);
        assert.ok(T.read(c).notes.every(n => n.f > 4 && n.f < 10), form);
        assert.deepStrictEqual(c.band, J.band(real).map(m => ({ ...m, midi: m.midi - 3 })));
    }
    // It is the vamp in G, chord for chord, on shapes that can move.
    assert.deepStrictEqual(picks('blues-vamp-e').map(n => [n.by, n.s, n.t]), picks('blues-vamp').map(n => [n.by, n.s, n.t]));
});

test('blues: the bass is on the root when a chord comes in, comes to it from no more than two frets away, and plays every beat', () => {
    for (const form of FORM_IDS) {
        const { chords } = J.FORMS[form], bass = J.band(chords).filter(m => m.part === 'bass');
        assert.deepStrictEqual(bass.map(m => m.t), Array.from({ length: 48 }, (_, i) => 4 * i));
        bass.forEach((m, i) => {
            const was = bass[(i + 47) % 48], chord = chordUnder(chords, m.t);
            // A bass string sounds from the low E to about the G two octaves and a bit up.
            assert.ok(m.midi >= 36 && m.midi <= 55, m.midi);
            if (chord === chordUnder(chords, was.t)) return;
            assert.strictEqual(m.midi % 12, spell(chord)[0], form + ', beat ' + (i + 1));
            assert.ok(Math.abs(m.midi - was.midi) <= 2, form + ', beat ' + (i + 1) + ' comes from ' + was.midi);
        });
        // Where a chord stays, the line goes up in its first bar and comes down in the next.
        let run = 0;
        chords.forEach((c, b) => {
            run = same(c, chords[b - 1]) ? run + 1 : 0;
            if (!run && !same(c, chords[b + 1])) return;
            const line = bass.slice(4 * b, 4 * b + 4).map(m => m.midi), way = run % 2 ? -1 : 1;
            assert.ok(line.every((x, i) => !i || (x - line[i - 1]) * way > 0), form + ', bar ' + (b + 1) + ': ' + line.join(' '));
        });
    }
});

test('blues: the chop is on 2 and 4 with a light stroke between the beats, in the chord, and has a seventh chord’s third and seventh', () => {
    for (const form of FORM_IDS) {
        const { chords } = J.FORMS[form], band = J.band(chords), part = name => band.filter(m => m.part === name), times = name => [...new Set(part(name).map(m => m.t))].sort((a, b) => a - b);
        assert.deepStrictEqual(times('chop'), Array.from({ length: 24 }, (_, i) => 8 * i + 4));
        assert.deepStrictEqual(times('up'), Array.from({ length: 48 }, (_, i) => 4 * i + 2));
        for (const t of times('chop')) {
            const chord = chordUnder(chords, t), notes = part('chop').filter(m => m.t === t), has = notes.map(m => m.midi % 12);
            assert.ok(has.every(x => spell(chord).includes(x)) && (chord.endsWith('m') || [1, 3].every(i => has.includes(spell(chord)[i]))), chord);
            // The strings are struck one after the other, low to high, in a hundredth of a second.
            assert.deepStrictEqual(notes.map(m => m.late), [0, 0.005, 0.01]);
            assert.ok(notes[0].midi < notes[1].midi && notes[1].midi < notes[2].midi);
        }
        for (const t of times('up')) {
            const notes = part('up').filter(m => m.t === t), chop = part('chop').filter(m => chordUnder(chords, m.t) === chordUnder(chords, t)).map(m => m.midi);
            assert.ok(notes.length === 2 && notes[0].midi > notes[1].midi && notes.every(m => chop.includes(m.midi)), 'at ' + t);
        }
        assert.strictEqual(band.length, 48 + 24 * 3 + 48 * 2);
    }
});

test('blues: counts 1 and 3 come to a note of the chord, but for the blue third over G7 and one step of the walk down', () => {
    const odd = [];
    for (const l of BLU.filter(x => !x.part)) for (const v of T.voices(l).filter(x => x.t % 8 === 0)) {
        // A slide or a hammer-on counts for the note it goes to.
        const to = v.bends.filter(b => b.t < v.t + 2).pop() || v, chord = chordUnder(l.chords, v.t);
        if (!spell(chord).includes(to.midi % 12)) odd.push([l.id, T.NAMES[to.midi % 12], chord].join(' '));
    }
    assert.deepStrictEqual([...new Set(odd.filter(x => !/ B♭ G7$/.test(x)))], ['blues-s-walk-down E G7', 'blues-mel-walk-down E G7',
        // The endings: the same walk down, the walk up through C, and the E that is in the tune of the third.
        'blues-end-down E G7', 'blues-end-up C G7', 'blues-end-shave E G7', 'blues-end-e C♯ E7']);
    assert.ok(odd.length > 4);
});

test('blues: no lick has B over C7, and F♯ over G7 comes only between G and E, on the way to the 6 minor', () => {
    for (const l of BLU.filter(x => x.scale === 'G7, C7 and D7')) for (const n of sounded(l.id)) assert.ok(!(n.midi % 12 === pc('B') && chordUnder(l.chords, n.t) === 'C7'), l.id);
    const seen = [];
    for (const l of BLU.filter(x => !x.part)) {
        // In a roll the line is the thumb’s, and in the other two styles it is every note.
        const line = T.read(l).notes.filter(n => l.style !== 'scruggs' || n.by === 't');
        line.forEach((n, i) => {
            if (T.pitch(n.s, n.f) % 12 !== pc('F♯') || chordUnder(l.chords, n.t) !== 'G7') return;
            assert.deepStrictEqual([line[i - 1], line[i + 1]].map(x => T.pitch(x.s, x.f) % 12), [pc('G'), pc('E')], l.id);
            seen.push(l.id);
        });
    }
    assert.deepStrictEqual(seen, ['blues-s-walk-six', 'blues-s-four', 'blues-ss-four']);
});

test('blues: its single-string licks stay on a string and its melodic ones cross over, as on those two styles’ own pages', () => {
    const higher = (a, b) => (T.pitch(b.s, b.f) - T.pitch(a.s, a.f)) * (T.OPEN[b.s] - T.OPEN[a.s]) < 0;
    for (const [style, holds] of [['single-string', (a, b) => a.s === b.s], ['melodic', higher]]) {
        const licks = BLU.filter(l => l.style === style && !ENDINGS.includes(l));
        assert.strictEqual(licks.length, 9);
        for (const l of licks) assert.ok(picks(l.id).some((n, i, all) => i && all[i - 1].t < n.t && holds(all[i - 1], n)), l.id + ' is not in ' + style + ' style');
    }
});

test('blues: every tab stays below fret 10, so no choice changes how many measures of a chorus fit across a screen', () => {
    for (const l of BLU) assert.ok(T.read(l).notes.every(n => n.f < 10), l.id);
});

test('blues: every chord shape the page spells out is the chord it is named for', () => {
    const text = BLU.map(l => l.use).join('\n'), shapes = [...text.matchAll(/([A-G][♯♭]?(?:7|m)) is (\d+) (\d+) (\d+) (\d+)/g)];
    for (const [said, name, ...frets] of shapes) {
        const has = new Set(frets.map((f, i) => T.pitch(4 - i, Number(f)) % 12)), chord = spell(name);
        // The 5th of the chord may be left out. The root, the third and the seventh may not.
        assert.ok([...has].every(x => chord.includes(x)) && chord.every((x, i) => i === 2 || has.has(x)), said);
    }
    assert.ok(new Set(shapes.map(m => m[1])).size >= 10, 'only ' + shapes.length + ' shapes were read');
    // What the vamps hold is those shapes: under each chord, the four strings at the frets the words give.
    for (const l of BLU.filter(x => /^vamp/.test(x.part))) for (const t of T.read(l).notes.filter(n => n.t % 8 === 4).map(n => n.t)) {
        const chord = chordUnder(l.chords, t), shape = shapes.find(m => m[1] === chord), held = T.read(l).notes.filter(n => n.t === t || n.t === t - 4 && chordUnder(l.chords, t - 4) === chord);
        assert.ok(shape, chord + ' has no shape in the words');
        // The bass is off the shape once: F under G7, going on to E or F♯.
        for (const n of held) assert.ok(String(n.f) === shape[6 - n.s] || (chord === 'G7' && n.s === 4 && n.f === 3), l.id + ': ' + chord + ' string ' + n.s + ' fret ' + n.f);
    }
});

test('blues: every list of notes in a lick’s words is in its tab in that order, and in a single line with nothing between', () => {
    let lists = 0;
    for (const l of BLU) for (const m of l.use.matchAll(/(?<![\p{L}\p{N}])((?:[A-G][♯♭]?, )*[A-G][♯♭]? and [A-G][♯♭]?)(?![\p{L}\p{N}])/gu)) {
        const want = m[1].split(/, | and /).map(pc), has = sounded(l.id).map(n => n.midi % 12);
        let i = 0;
        for (const x of has) if (x === want[i]) i++;
        assert.strictEqual(i, want.length, l.id + ' does not play ' + m[1]);
        // A roll puts other strings between the notes of a line, and the walk down on the scale has the open 5th.
        if (l.style !== 'scruggs' && !l.use.includes('ringing between')) {
            const run = has.filter((x, k) => x !== has[k - 1]).join(' ') + ' ';
            assert.ok((' ' + run).includes(' ' + want.join(' ') + ' '), l.id + ' has something between ' + m[1]);
        }
        lists++;
    }
    assert.ok(lists >= 40, 'only ' + lists + ' lists were read');
});

test('blues: where the page and its licks say a note sits is what the tab plays', () => saysWhatIsPlayed('blues', BLU, 24, 0));

test('blues: the lines the words pick out are on the beats, strings and fingers they say', () => {
    const at4 = (id, by) => picks(id).filter(n => n.by === by && n.t % 4 === 0), name = n => T.NAMES[T.pitch(n.s, n.f) % 12], thumb = id => picks(id).filter(n => n.by === 't').map(name).join(' ');
    // The vamp: the thumb on the 4th string on 1 and 3, the pinch on 2 and 4, and the strings stopped straight after.
    for (const l of BLU.filter(x => /^vamp/.test(x.part))) {
        const r = T.read(l);
        for (let t = 0; t < 16 * r.measures; t += 8) {
            assert.deepStrictEqual(r.notes.filter(n => n.t === t).map(n => n.by + n.s), ['t4'], l.id);
            assert.deepStrictEqual(r.notes.filter(n => n.t === t + 4).map(n => n.by + n.s), ['m1', 'i2', 't3'], l.id);
            assert.deepStrictEqual(r.rests.find(x => x.t === t + 6).stop, [1, 2, 3], l.id);
        }
    }
    // The boogie: the root under every beat, and over it the fifth, the sixth, the flat seventh and the sixth.
    const boogie = named('blues-boogie');
    boogie.chords.forEach((chord, m) => [0, 4, 8, 12].forEach((beat, i) => {
        const has = T.read(boogie).notes.filter(n => n.t === 16 * m + beat && 'tim'.includes(n.by)).map(n => T.pitch(n.s, n.f)).sort((a, b) => a - b), [root, , fifth, seventh] = spell(chord);
        // The last beat of all is the hammer-on that ends it.
        if (m === 3 && i === 3) { assert.deepStrictEqual(has.map(x => T.NAMES[x % 12]), ['B♭']); return; }
        assert.deepStrictEqual(has.map(x => x % 12), [root, [fifth, (root + 9) % 12, seventh, (root + 9) % 12][i]], chord + ' beat ' + (i + 1));
    }));
    // The walk down: a fret at a time and one to a beat, from count 2 of bar 11 to count 1 of bar 12.
    for (const [id, s, places] of [['blues-s-walk-down', 1, [3, 2, 1, 0]], ['blues-mel-walk-down', 2, [6, 5, 4]]]) assert.deepStrictEqual(picks(id).filter(n => n.s === s && n.t >= 4 && n.t <= 16 && n.t % 4 === 0).map(n => [n.t, n.f]), places.map((f, i) => [4 * i + 4, f]), id);
    assert.deepStrictEqual(picks('blues-mel-walk-down').filter(n => n.t === 16).map(n => n.s + '.' + n.f), ['1.0']);
    assert.deepStrictEqual(picks('blues-boogie-turn').filter(n => n.s === 1 && n.t < 16).map(n => [n.t, n.f]), [[0, 3], [4, 2], [8, 1], [12, 0]]);
    // The thumb’s own lines in the rolls.
    assert.deepStrictEqual(at4('blues-s-rock', 't').map(name), ['E', 'G', 'B♭', 'A', 'G', 'E']);
    assert.deepStrictEqual(at4('blues-s-climb', 't').filter(n => n.t >= 16).map(n => n.s + ' ' + name(n)), ['3 G', '3 A', '3 B♭', '3 B']);
    assert.deepStrictEqual([thumb('blues-s-walk-six').startsWith('G G F♯ E'), thumb('blues-s-four').startsWith('G F♯ E'), thumb('blues-s-four').endsWith('F♯')], [true, true, true]);
    // Nine and ten: one shape and the same line, two frets down, picked alike.
    for (const [id, from, to] of [['blues-s-two-frets', 7, 7], ['blues-ss-two-frets', 5, 5]]) {
        const [a, b] = [0, 16].map(t => picks(id).filter(n => n.t >= t && n.t < t + 16).map(n => [n.by, n.s, n.f]));
        assert.deepStrictEqual(b.slice(0, to), a.slice(0, from).map(([by, s, f]) => [by, s, f - 2]), id);
    }
    // A lick that says it starts after a rest leaves count 1 empty, and one for the end of a line of the song does.
    for (const l of BLU.filter(x => !x.part)) {
        const rests = T.read(l).rests.some(x => x.t === 0);
        assert.strictEqual(rests, /After a rest|A rest on count 1|starts after half a beat of rest/.test(l.use), l.id);
        if ([3, 7].includes(l.bar)) assert.ok(rests, l.id + ' plays over the end of the singer’s line');
    }
    // The low slide is open strings and B♭ and F, but for the note its slide goes to.
    assert.deepStrictEqual([...new Set(T.read(named('blues-s-slide')).notes.filter(n => n.f && n.by !== 's').map(name))].sort(), ['B♭', 'F']);
    // Each chord’s last note is a step from the next one’s first.
    const four = picks('blues-ss-four'), step = t => { const i = four.findIndex(n => n.t === t); return [four[i - 1], four[i]].map(name).join(' to '); };
    assert.deepStrictEqual([8, 16, 24].map(step), ['F♯ to E', 'G to A', 'G to F♯']);
});

const BLU_HTML = file('blues/index.html');

test('blues: what the page says of its menus, its forms and its capo is what the rules give', () => {
    const ways = PLACES.reduce((n, k) => n * J.menu(BLU, 'plain', k).filter(o => !o.back).length, 1);
    assert.ok(BLU_HTML.includes('the licks alone fill the plain twelve bars in ' + ways.toLocaleString('en-US') + ' ways'), 'there are ' + ways + ' ways');
    // Lost in the form, wait for the 5: it comes nowhere before bar 9.
    for (const id of FORM_IDS) assert.strictEqual(J.FORMS[id].chords.findIndex(c => [].concat(c).includes('D7')), 8, id);
    assert.match(BLU_HTML, /wait for the 5\. In every form on this page it comes first in bar 9\.</);
    const capos = Object.keys(J.KEYS).filter(key => J.capo(key));
    assert.ok(BLU_HTML.includes('For ' + capos.join(', ').replace(/, (?=[^,]*$)/, ' and ') + ', put the capo on'), capos.join());
    // The check of the 5th string: the 1st is the same note five frets above the capo, at any fret the capo goes on.
    for (const key of capos) assert.strictEqual(T.pitch(5, 5 + J.capo(key)), T.pitch(1, J.capo(key) + 5), key);
    assert.match(BLU_HTML, /The 5th string should then sound the same as the 1st string five frets above the capo\./);
    const vamps = BLU.filter(l => /^vamp/.test(l.part));
    assert.ok(vamps.length === 4 && vamps.every(l => T.read(l).notes.every(n => n.s !== 5)) && /The vamp never plays the 5th string/.test(BLU_HTML));
    // How many of the signals have two sources is what the table shows.
    const cited = [.../<table class="facts" id="signals">[\s\S]*?<\/table>/.exec(BLU_HTML)[0].matchAll(/<td>[^<]*?((?: \[\d+\])+)<\/td><\/tr>/g)].map(m => m[1].match(/\d+/g).length), WORDS = ['none', 'one', 'two', 'three', 'four', 'five'];
    assert.strictEqual(cited.length, 8);
    assert.ok(cited.every(n => n < 3) && BLU_HTML.includes('Two sources agree on ' + WORDS[cited.filter(n => n === 2).length] + ' of them here, and each of the others is in one.'), 'two sources: ' + cited.join(' '));
    // What is said of the 6 minor: two of its notes are the G chord's.
    assert.deepStrictEqual(spell('Em').filter(n => spell('G7').includes(n)).map(n => T.NAMES[n]), ['G', 'B']);
    assert.match(BLU_HTML, /Two of its three notes, G and B, are in the G chord too/);
});

test('blues: the jam’s script finds every part of the page it asks for, there is a button for each ready-made chorus, and it runs before the tabs are drawn', () => {
    const app = file('blues/app.js'), asked = new Set([...app.matchAll(/\$\('([a-z-]+)'\)/g)].map(m => m[1]));
    assert.ok(asked.size > 10, 'only ' + asked.size + ' were read');
    // Loop is the one that page.js makes.
    for (const id of asked) assert.ok(id === 'loop' || BLU_HTML.includes(' id="' + id + '"'), 'the page has no ' + id);
    assert.match(file('lib/page.js'), /add\('loop', /);
    // Its four switches are read by name.
    for (const id of ['shuffle', 'band', 'banjo', 'trade']) assert.match(BLU_HTML, new RegExp('<input type="checkbox" id="' + id + '" autocomplete="off"( checked)?>'), id);
    const buttons = [...BLU_HTML.matchAll(/data-preset="([a-z-]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(buttons, [...J.PATTERNS, 'answer', 'scruggs', 'single-string', 'melodic']);
    for (const what of buttons) for (const form of FORM_IDS) assert.strictEqual(J.preset(BLU, form, what).length, 6, what);
    assert.deepStrictEqual([...BLU_HTML.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]), ['../lib/tab.js', '../lib/pluck.js', 'licks.js', 'jam.js', '../lib/sound.js', 'app.js', '../lib/marks.js', '../lib/page.js', '../lib/mine.js']);
});

test('blues: the last time round keeps the first ten bars and has an ending in the other two, from any choice in any form, and the band is home with it on count 3', () => {
    let joins = 0;
    for (const form of FORM_IDS) for (const o of J.menu(BLU, form, 4)) for (const end of ENDINGS) {
        const parts = J.preset(BLU, form, 'answer').map((id, k) => (k === 4 ? o.id : id)), c = J.chorus(BLU, form, parts, 'G'), l = J.ended(BLU, c, end), where = form + ', ' + o.id + ' to ' + end.id, ten = list => list.slice(0, 10);
        passes(l, where);
        assert.deepStrictEqual(crossed(Object.assign({ id: where }, l)), []);
        assert.deepStrictEqual(l.tab.split(' | '), ten(c.tab.split(' | ')).concat(end.tab.split(' | ')), where);
        assert.deepStrictEqual([l.chords, l.style, l.scale], [ten(c.chords).concat(end.chords), ten(c.style).concat(end.style, end.style), c.scale], where);
        // The ending is the banjo's own, after a line of the singer's.
        assert.deepStrictEqual(l.lead, c.lead && ten(c.lead).concat(true, true), where);
        // Up to bar 11 the band does what it did. Then the bass is on every beat as far as the 1 on count 3 of bar 12, and after that nobody plays.
        const before = list => list.filter(m => m.t < 160), bass = l.band.filter(m => m.part === 'bass'), home = l.band.filter(m => m.t === 184);
        assert.deepStrictEqual(before(l.band), before(c.band), where);
        assert.deepStrictEqual(bass.map(m => m.t), Array.from({ length: 47 }, (_, i) => 4 * i), where);
        assert.ok(l.band.every(m => m.t <= 184 && spell(chordUnder(l.chords, m.t)).length), where);
        assert.ok(bass.slice(1).every((m, i) => m.t < 160 || chordUnder(l.chords, m.t) === chordUnder(l.chords, bass[i].t) || Math.abs(m.midi - bass[i].midi) <= 2 && m.midi % 12 === spell(chordUnder(l.chords, m.t))[0]), where + ': the bass leaps to a new chord');
        assert.deepStrictEqual(home.map(m => [m.part, m.late]), [['bass', 0], ['chop', 0], ['chop', 0.005], ['chop', 0.01]], where);
        assert.ok(home[0].midi % 12 === pc('G') && [1, 3].every(i => home.slice(1).some(m => m.midi % 12 === spell('G7')[i])), where + ': the band is not home');
        assert.deepStrictEqual(l.band.filter(m => m.part === 'chop' && m.t >= 160).map(m => m.t - 160), [4, 4, 4, 12, 12, 12, 20, 20, 20, 24, 24, 24], where);
        assert.ok(l.band.filter(m => m.part !== 'bass' && m.t >= 160).every(m => spell(chordUnder(l.chords, m.t)).includes(m.midi % 12)), where);
        joins++;
    }
    assert.ok(joins >= 96, 'only ' + joins + ' joins');
    // Where the banjo does the same in all twelve bars, no box says whose it is. And what a chorus has to say about its own last bars goes with them.
    const c = J.chorus(BLU, 'plain', J.preset(BLU, 'plain', 'vamp'), 'G');
    assert.deepStrictEqual([J.ended(BLU, c, named('blues-end-up')).lead, J.ended(BLU, c, named('blues-end-up')).outside.map(o => o.pc), J.ended(BLU, c, named('blues-end-run')).outside], [null, [1], []]);
});

test('sound: the last time round it stops with Loop on, and the banjo plays the last two measures though the turn is the reader’s', () => {
    const chorus = () => Object.assign({ id: 'last', title: 'Last', use: 'x', from: 'x' }, J.chorus(BLU, 'plain', J.preset(BLU, 'plain', 'scruggs'), 'G')), end = l => Object.assign(l, J.ended(BLU, l, named('blues-end-down')));
    // At 60 a chorus is 24 seconds and a bar is two. Trading, the second time round is the reader's.
    let l = chorus(), all = jamming({ trade: true }, l);
    all.go(30);
    assert.ok(all.sound.yours());
    all.set.last = true;
    end(l);
    all.sound.reread();
    all.go(44.05);
    assert.ok(all.sound.yours() && !all.notes.some(n => n.at > 24.07 && n.at < 44.07), 'the banjo plays in the reader’s ten bars');
    all.go(44.1);
    assert.strictEqual(all.sound.yours(), false, 'the ending is still called the reader’s');
    all.go(49.5);
    assert.strictEqual(all.sound.playing(), 'last', 'the last note is cut short');
    all.go(80);
    assert.strictEqual(all.sound.playing(), null, 'it goes round again');
    assert.deepStrictEqual(all.notes.filter(n => n.at > 24.07).map(n => n.midi), tuneOf(l, 10, 11).map(n => n.midi));
    assert.strictEqual(all.band.filter(n => n.at > 24.07 + 0.01).length, l.band.filter(m => m.t > 0).length, 'the band plays on to its end, and once');
    // With the banjo's box off it stays off, for the ending too.
    l = end(chorus());
    all = jamming({ last: true, banjo: false }, l);
    all.go(40);
    assert.ok(!all.notes.length && all.sound.playing() === null);
    // Measures chosen to go round are set aside: from there it goes on to the end.
    l = chorus();
    all = jamming({ part: [2, 2] }, l);
    all.go(1);
    all.set.last = true;
    end(l);
    all.sound.reread();
    assert.strictEqual(all.go(2.08), 48);
    all.go(40);
    assert.deepStrictEqual([all.sound.playing(), all.notes.map(n => n.midi)], [null, tuneOf(l, 2, 11).map(n => n.midi)]);
});

test('sound: once more and then the last: it goes round whether Loop is on or off and whatever measures are chosen, from the top, and not counted in again', () => {
    for (const more of [{ loop: true }, { loop: false }, { loop: true, part: [1, 1] }]) {
        const { sound, go, set, clicks } = jamming(more);
        // Two measures, four seconds. Measure 2 alone is the first thing heard where it was chosen.
        go(1);
        set.again = true;
        const over = more.part ? 2.08 : 4.08;
        assert.strictEqual(go(over), 0, JSON.stringify(more) + ': it does not go round');
        assert.strictEqual(go(over + 2), 16, JSON.stringify(more) + ': it stays in the chosen measure');
        Object.assign(set, { again: false, last: true });
        go(over + 5);
        assert.strictEqual(sound.playing(), 'jam', JSON.stringify(more));
        go(over + 5.7);
        assert.deepStrictEqual([sound.playing(), clicks.length], [null, 0], JSON.stringify(more));
    }
});

test('blues: the page says what “Last time round” does, its menu counts the endings, and the button is off until the jam plays', () => {
    const app = file('blues/app.js');
    assert.ok(BLU_HTML.includes('<button type="button" class="btn" id="last" aria-pressed="false" disabled>Last time round</button>'));
    assert.match(BLU_HTML, /<label class="ctl"><span>Ending<\/span><select id="ending" autocomplete="off"><\/select><\/label>/);
    assert.ok(BLU_HTML.includes('Last time round: press it while the jam plays, and bars 11 and 12 become the ending you chose, the banjo plays it, and the band stops with it. If bar 11 is too near, you get one more chorus first. Press it again to call it off. In E it rests, because the four endings it plays are in G and have open strings in them.'));
    // True of every one of them, or the button could stay on in E.
    assert.ok(ENDINGS.every(l => T.read(l).notes.some(n => !n.f)));
    assert.match(app, /last\.disabled = e \|\| S\.playing\(\) !== jam\.id;/);
    // The latest press: the notes are on the clock a fifth of a second ahead, and there is a look at them every 30 ms. At the top speed what is left is still longer.
    const late = /const LATE = 10 \* 16 - (\d+);/.exec(app);
    assert.ok(late && Number(late[1]) * T.sixteenth(180) > 0.3, 'an ending can be put in too late');
});

// ---- The front page ---------------------------------------------------------------

const HUB = PAGES.front, HUB_HTML = file('index.html');
// Each of its tabs, and the tab on another page that it is a copy of. The one left out, the pinch, is the last measure of the rolled tune.
const COPIES = { 'hub-phrase': 'phrase-bare', 'hub-phrase-scruggs': 'phrase-rolled', 'hub-phrase-single': 'ss-phrase-run', 'hub-phrase-melodic': 'mel-phrase-dressed',
    'hub-slide': 'move-slide', 'hub-hammer': 'move-hammer', 'hub-pull': 'move-pull',
    'hub-hand-scruggs': 'roll-forward-reverse', 'hub-hand-single': 'ss-one-string', 'hub-hand-melodic': 'mel-hand-open' };
const PINCH_FROM = 'brk-a-scruggs';
const SAID = { scruggs: /on the Scruggs page/, 'single-string': /on the single-string page/, melodic: /on the melodic page/, breaks: /on the page on building a break/ };
const ordinal = s => ['', '1st', '2nd', '3rd', '4th', '5th'][s];
const PHRASE_TABS = ['hub-phrase', 'hub-phrase-scruggs', 'hub-phrase-single', 'hub-phrase-melodic'];

test('front page: every tab is a tab from another page, note for note, says which, and is marked played only when that one is', () => {
    assert.strictEqual(Object.keys(COPIES).length + 1, HUB.length);
    for (const l of HUB) {
        const whole = COPIES[l.id], o = named(whole || PINCH_FROM);
        // A reader's mark on the copy is a mark on the tab itself. The pinch is one measure of a longer tab, and has its own.
        assert.strictEqual(l.of, whole, l.id + ' is marked as another tab');
        if (whole) assert.deepStrictEqual([l.tab, l.chords, l.job], [o.tab, o.chords, o.job], l.id + ' is not ' + whole);
        else {
            assert.strictEqual(l.id, 'hub-pinch');
            assert.deepStrictEqual([l.tab, l.chords], [o.tab.split(' | ').pop(), o.chords.slice(-1)], l.id + ' is not the last measure of ' + o.id);
            assert.match(l.from, /^The last measure of /);
        }
        // Kyle marks a tab on the page it belongs to. The copy here may not say more, or less, than that page does.
        assert.deepStrictEqual([l.style, l.scale, l.outside, l.played], [o.style, o.scale, o.outside, o.played], l.id + ' differs from ' + o.id);
        // Where it says it came from: the page, the title of the tab or the heading over it, and the step if it is one of three.
        const page = Object.keys(SAID).find(p => PAGES[p].includes(o)), quoted = [...l.from.matchAll(/“([^”]+)”/g)].map(m => m[1]), step = /^Step (\d)/.exec(o.title);
        assert.match(l.from, SAID[page], l.id + ' names the wrong page');
        assert.strictEqual(quoted.length, 1, l.id + ' must name one tab or heading');
        assert.ok(step ? file(page + '/index.html').includes('">' + quoted[0] + '</h2>') : quoted[0] === o.title, l.id + ' names “' + quoted[0] + '”, which is not what that page calls it');
        assert.strictEqual((/step (\d) of “/.exec(l.from) || [])[1], (step || [])[1], l.id + ' names the wrong step');
    }
});

test('front page: the phrase is the same eleven notes on the same beats in all four tabs, and each version is as its text says', () => {
    const at4 = id => picks(id).map(n => n.t + ' ' + T.pitch(n.s, n.f)), phrase = at4('hub-phrase');
    assert.strictEqual(phrase.length, 11);
    assert.match(named('hub-phrase').use, /^Eleven notes over G, C, D7 and G\./);
    assert.match(HUB_HTML, /<li>All four tabs have the same eleven notes on the same beats\./);
    for (const id of PHRASE_TABS) {
        for (const n of phrase) assert.ok(at4(id).includes(n), id + ' has lost the note at ' + n);
        assert.deepStrictEqual(named(id).chords, ['G', 'C', 'D7', 'G'], id);
        // "The phrase above uses none of these four": no slide, hammer-on, pull-off or pinch in any version.
        assert.doesNotMatch(named(id).tab, /[shp+]/, id);
    }
    assert.deepStrictEqual(PHRASE_TABS.map(id => named(id).style), ['scruggs', 'scruggs', 'single-string', 'melodic']);
    // The page puts them in that order, in one column, so the measures of one sit under the measures of the next.
    assert.match(HUB_HTML, new RegExp('<div class="licks stack">\\s*' + PHRASE_TABS.map(id => '<div data-lick="' + id + '"></div>').join('\\s*') + '\\s*</div>'));
    // The two versions that say they fill the long last note do, and all three run in eighth notes up to it.
    for (const id of PHRASE_TABS.slice(1)) assert.ok(picks(id).filter(n => n.t < 3 * T.MEASURE).every(n => n.len === 2), id + ' stops moving before the last measure');
    for (const id of ['hub-phrase-scruggs', 'hub-phrase-single']) assert.ok(picks(id).filter(n => n.t >= 3 * T.MEASURE).length > 1 && /long last note is filled/.test(named(id).use), id);
    // Single-string: "the thumb plays every note of the phrase on its beat".
    assert.match(named('hub-phrase-single').use, /^The thumb plays every note of the phrase on its beat\./);
    for (const n of picks('hub-phrase-single')) if (phrase.includes(n.t + ' ' + T.pitch(n.s, n.f))) assert.strictEqual(n.by, 't', 'the index plays the note at ' + n.t);
    // Melodic: the notes it says have moved are the ones that have, and no string is picked twice running anywhere.
    const where = id => new Map(picks(id).map(n => [n.t, n.s + ' ' + n.f])), plain = where('hub-phrase'), mel = where('hub-phrase-melodic');
    const moved = [...new Set(picks('hub-phrase').filter(n => mel.get(n.t) !== plain.get(n.t)).map(n => T.NAMES[T.pitch(n.s, n.f) % 12]))];
    assert.deepStrictEqual(moved, ['E', 'C', 'A']);
    assert.match(named('hub-phrase-melodic').use, /but three have moved to where this style’s scale keeps them: E is the 2nd string at fret 5, C the 3rd string at fret 5 and A the 4th string at fret 7\./);
    for (const [name, place] of [['E', '2 5'], ['C', '3 5'], ['A', '4 7']]) assert.ok(picks('hub-phrase').filter(n => T.NAMES[T.pitch(n.s, n.f) % 12] === name).every(n => mel.get(n.t) === place), name + ' is not at ' + place);
    assert.match(named('hub-phrase-melodic').use, /No string is picked twice in a row\.$/);
    picks('hub-phrase-melodic').forEach((n, i, all) => assert.ok(!i || n.s !== all[i - 1].s, 'the ' + ordinal(n.s) + ' string is picked twice running at ' + n.t));
    // Kyle has heard all three and says each sounds like its style, so the page's list no longer leaves that to be judged.
    assert.ok(unsure('front').includes('The phrase is made up for practice.'));
});

test('front page: each sign the phrase never uses has a measure that shows it, written and picked as its text says', () => {
    const notes = id => T.read(named(id)).notes, first = id => notes(id).filter(n => n.t < 2);
    // A slide spread over two counts: picked on count 1, arriving on the "and".
    assert.deepStrictEqual(notes('hub-slide').slice(0, 2).map(n => [n.by, n.s, n.f, n.t]), [['t', 3, 2, 0], ['s', 3, 4, 2]]);
    assert.match(named('hub-slide').use, /^The thumb picks the 3rd string at fret 2 on count 1\. The s says the fretting finger then slides to fret 4 with no second stroke, arriving on the “and”\.$/);
    // A hammer-on and a pull-off, each squeezed into one count with the note it starts from.
    assert.deepStrictEqual(first('hub-hammer').map(n => [n.by, n.s, n.f]), [['t', 4, 0], ['h', 4, 2]]);
    assert.match(named('hub-hammer').use, /an h between them: the thumb picks the open 4th string, and a finger hammers down at fret 2 before the count is over\.$/);
    assert.deepStrictEqual(first('hub-pull').map(n => [n.by, n.s, n.f]), [['m', 1, 2], ['p', 1, 0]]);
    assert.match(named('hub-pull').use, /a p in one count: the middle finger picks the 1st string at fret 2, and the fretting finger pulls off sideways, so the open string sounds before the count is over\.$/);
    // Two strings at once on count 1, then the open 3rd string on counts 2 and 3, and nothing on count 4.
    const pinch = notes('hub-pinch'), together = pinch.filter(n => n.t === 0), FINGER = { t: 'thumb', i: 'index finger', m: 'middle finger' };
    assert.deepStrictEqual(pinch.map(n => [n.by, n.s, n.f, n.t]), [['m', 1, 0, 0], ['t', 5, 0, 0], ['t', 3, 0, 4], ['t', 3, 0, 8]]);
    assert.ok(named('hub-pinch').use.includes('On count 1 two letters are stacked: the ' + together.map(n => FINGER[n.by]).join(' and the ') + ' pick the ' + together.map(n => ordinal(n.s)).join(' and ') + ' strings together. Then the open 3rd string on counts 2 and 3, and nothing on count 4.'), 'the pinch is not picked the way its text says');
    // What the page says of the three ways of writing them, under the four tabs in this order.
    assert.match(HUB_HTML, new RegExp('<div class="licks pairs">\\s*' + ['hub-slide', 'hub-hammer', 'hub-pull', 'hub-pinch'].map(id => '<div data-lick="' + id + '"></div>').join('\\s*') + '\\s*</div>\\s*<p class="small prose">The phrase above uses none of these four, so each has a measure of its own here\\. A slide, a hammer-on or a pull-off is written one of two ways: spread over two counts, like this slide, which takes count 1 and the “and” after it, or squeezed into one, like this hammer-on and this pull-off\\.</p>'));
    assert.ok(/ [shp]\d/.test(named('hub-slide').tab) && !/\d[shp]\d/.test(named('hub-slide').tab), 'the slide is not spread over two counts');
    for (const id of ['hub-hammer', 'hub-pull']) assert.ok(/\d[hp]\d/.test(named(id).tab) && !/ [shp]\d/.test(named(id).tab), id + ' is not squeezed into one count');
});

test('front page: the three right hands are on open strings, one for each style, and each is picked as its text says', () => {
    const hands = ['hub-hand-scruggs', 'hub-hand-single', 'hub-hand-melodic'];
    assert.deepStrictEqual(hands.map(id => named(id).style), ['scruggs', 'single-string', 'melodic']);
    for (const id of hands) assert.ok(picks(id).length === 8 && T.read(named(id)).notes.every(n => n.f === 0 && n.len === 2), id + ' is not eight open strings');
    // "No finger and no string twice in a row", and none when the measure is looped either.
    for (const id of ['hub-hand-scruggs', 'hub-hand-melodic']) {
        assert.match(named(id).use, /no finger and no string twice in a row/i, id);
        picks(id).forEach((n, i, all) => { const b = all[(i + 7) % 8]; assert.ok(n.by !== b.by && n.s !== b.s, id + ' repeats a finger or a string at ' + n.t); });
    }
    assert.ok(named('hub-hand-scruggs').use.startsWith('A roll: three fingers, eight strokes,') && new Set(picks('hub-hand-scruggs').map(n => n.by)).size === 3);
    // "One string. The thumb plays on counts 1, 2, 3 and 4 and the index on every “and”."
    assert.ok(named('hub-hand-single').use.startsWith('One string. The thumb plays on counts 1, 2, 3 and 4 and the index on every “and”.'));
    assert.strictEqual(picks('hub-hand-single').map(n => n.by + n.s).join(' '), 't3 i3 t3 i3 t3 i3 t3 i3');
    // "index, thumb, index, thumb, middle, index, middle, thumb"
    assert.strictEqual(/fretting hand taken away: ([a-z, ]+)\./.exec(named('hub-hand-melodic').use)[1], picks('hub-hand-melodic').map(n => ({ t: 'thumb', i: 'index', m: 'middle' })[n.by]).join(', '));
});

test('front page: every section that teaches opens with tab, the card that explains the tab follows the first of them, and every link lands somewhere that exists', () => {
    const sections = [...HUB_HTML.matchAll(/<section class="card" id="([a-z-]+)"[\s\S]*?<\/section>/g)].map(m => [m[1], m[0]]);
    assert.deepStrictEqual(sections.map(s => s[0]), ['styles', 'signs', 'practice', 'sources']);
    for (const [id, html] of sections) {
        const tab = html.indexOf('data-lick='), text = html.search(/<ul|<ol|<p class="(?:small )?prose"/);
        // The sources are a list, with nothing to play.
        if (id !== 'sources') assert.ok(tab > 0 && tab < text, id + ' explains before it plays');
    }
    assert.match(HUB_HTML, /id="styles"[\s\S]*?<\/section>\s*<section class="card" aria-labelledby="read-title">[\s\S]*?<\/section>\s*<section class="card" id="signs"/);
    for (const m of HUB_HTML.matchAll(/href="#([a-z-]+)"/g)) assert.ok(HUB_HTML.includes(' id="' + m[1] + '"'), m[0]);
    assert.deepStrictEqual([...HUB_HTML.matchAll(/<a class="btn" href="#([a-z-]+)">/g)].map(m => m[1]), ['styles', 'read-title', 'practice', 'pages', 'sources']);
    const out = [...HUB_HTML.matchAll(/href="([a-z-]+)\/(?:#([a-z-]+))?"/g)];
    assert.ok(out.length >= 30, 'only ' + out.length + ' links to the other pages were read');
    for (const m of out) {
        assert.ok(m[1] !== 'front' && (m[1] in PAGES || m[0] === 'href="practice/"'), m[0]);
        if (m[2]) assert.ok(file(m[1] + '/index.html').includes(' id="' + m[2] + '"'), m[0] + ' lands nowhere');
    }
    // Every other way off the page is a source, the site's own front page, or a file the page loads.
    for (const m of HUB_HTML.matchAll(/<a\b[^>]*href="([^"]*)"/g)) assert.match(m[1], /^(#[a-z-]+|[a-z-]+\/(#[a-z-]+)?|\/|https:\/\/[^"]+)$/, m[0]);
});

test('front page: the practice order goes through every other page in the order it gives, and names each place in a break in all three styles', () => {
    const practice = /<section class="card" id="practice"[\s\S]*?<\/section>/.exec(HUB_HTML)[0], order = /<ol class="plain prose">([\s\S]*)<\/ol>/.exec(practice)[1];
    assert.strictEqual(order.match(/^ {10}<li><b>/gm).length, 8);
    // The front page gives no number of pages, so there is none to go out of date.
    assert.deepStrictEqual([Object.keys(PAGES).length - 1, HUB_HTML.match(/(?:two|three|four|five|six|seven|eight) pages/g)], [7, null]);
    for (const page of Object.keys(PAGES)) if (page !== 'front') assert.ok(order.includes('href="' + page + '/'), 'the practice order never reaches ' + page);
    // Right hands, scales, the phrase, licks, the five notes, one tune, five songs, a blues: the first link of each step, in that order.
    const steps = ['single-string/#right-hand', 'single-string/#positions', 'scruggs/#melody', 'scruggs/#kickoffs', 'pentatonics/', 'breaks/#find', 'breaks/#styles', 'breaks/#joins', 'breaks/#switch', 'breaks/#keys', 'songs/', 'blues/'];
    const found = steps.map(href => order.indexOf('href="' + href + '"'));
    assert.ok(found.every((at5, i) => at5 > (i ? found[i - 1] : -1)), 'the steps are out of order: ' + found.join(' '));
    // A place in a break is called what its section is called on each of the three pages, and links to that section on each.
    const heading = (page, id) => new RegExp('<section class="card" id="' + id + '"[^>]*>\\s*<h2 id="[a-z-]+">([^<]+)</h2>').exec(file(page + '/index.html'))[1];
    const places = [...order.matchAll(/<li>([^<:]+): <a href="scruggs\/#([a-z-]+)">Scruggs<\/a>, <a href="single-string\/#([a-z-]+)">single-string<\/a>, <a href="melodic\/#([a-z-]+)">melodic<\/a><\/li>/g)];
    assert.deepStrictEqual(places.map(m => m[2]), ['kickoffs', 'fills', 'to-c', 'd-to-g', 'endings']);
    for (const m of places) for (const [i, page] of ['scruggs', 'single-string', 'melodic'].entries()) {
        assert.strictEqual(m[2 + i], m[2], m[1] + ' sends ' + page + ' to another section');
        assert.strictEqual(heading(page, m[2]), m[1], page + ' calls that section something else');
    }
    // The phrase's three steps are on a section of each style's page that holds three tabs of it.
    for (const page of ['scruggs', 'single-string', 'melodic']) assert.strictEqual((new RegExp('<section class="card" id="melody"[\\s\\S]*?</section>').exec(file(page + '/index.html'))[0].match(/data-lick="[a-z-]*phrase-[a-z]+"/g) || []).length, 3, page);
    // The four steps for one tab use the three controls the tempo bar has, by the names the bar gives them.
    const routine = /<b>One tab at a time<\/b>[\s\S]*?<ul class="plain prose">([\s\S]*?)<\/ul>/.exec(practice)[1], bar = file('lib/page.js');
    assert.strictEqual(routine.match(/<li>/g).length, 4);
    for (const word of ['Loop', 'Count-in']) assert.ok(bar.includes("'" + word + "'"), 'the tempo bar has no ' + word);
    assert.match(routine, /Set the tempo[\s\S]*turn Loop on[\s\S]*raise the tempo a few clicks[\s\S]*turn Loop off[\s\S]*from the count-in/);
});

test('front page: it says that clawhammer exists, with a source for each thing it says of it, and that these pages leave it out', () => {
    const styles = /<section class="card" id="styles"[\s\S]*?<\/section>/.exec(HUB_HTML)[0], sources = sourcesOf(HUB_HTML);
    const note = /<p class="prose">There is another way to play\. In <b>clawhammer<\/b>, also called frailing, [^<]*<\/p>/.exec(styles);
    // After the three styles, because it is not one of them.
    assert.ok(note && note.index > styles.lastIndexOf('</ul>'), 'the note is not after the list of styles');
    assert.match(note[0], /strikes down on the strings with the back of its nail, and the thumb catches the short 5th string on the way\. \[5\] It is older than bluegrass picking \[6\] and a common part of old-time music\. \[5\] It is a style of its own, and these pages do not cover it\.<\/p>$/);
    assert.deepStrictEqual(sources.map(s => /Clawhammer/.test(s)), [false, false, false, false, true, true]);
});

test('front page and breaks: both say that backup playing is here for a blues only, and send the reader to it', () => {
    assert.match(HUB_HTML, /<li>Backup playing, what the banjo does behind a singer or behind someone else's break, is here only for a twelve-bar blues, on <a href="blues\/#behind">the blues page<\/a>\.<\/li>/);
    assert.match(BRK_HTML, /<li>Backup playing is not covered here\. For a blues it is on <a href="\.\.\/blues\/#behind">the blues page<\/a>\. No tuning but open G is covered\.<\/li>/);
});

test('front page: where the page and its tabs say a note sits is what the tab plays', () => saysWhatIsPlayed('front', HUB, 3, 0));

test('every source a page cites is in its list, and every source in the list is cited', () => {
    for (const [page, licks] of Object.entries(PAGES)) {
        // The list of sources is the numbered list under that heading. The front page has another numbered list above it.
        const html = file(at(page, 'index.html')), listed = /id="sources"[\s\S]*?<ol class="plain prose">([\s\S]*?)<\/ol>/.exec(html)[1].match(/<li>/g).length;
        const cited = new Set([...(html + licks.map(l => [l.use, l.from, l.ask].join(' ')).join(' ')).matchAll(/\[(\d+)\]/g)].map(m => Number(m[1])));
        // The front page says little that needs a source: its tabs and most of its sentences point to the page that has them.
        assert.ok(listed >= (page === 'front' ? 4 : 7), page + ' lists only ' + listed + ' sources');
        for (let n = 1; n <= listed; n++) assert.ok(cited.has(n), page + ' lists source ' + n + ' and never cites it');
        for (const n of cited) assert.ok(n >= 1 && n <= listed, page + ' cites [' + n + '], which is not in its list');
    }
});

test('the pages obey the site policy: no inline script, no handler attributes, nothing loaded from another host', () => {
    for (const page of [...Object.keys(PAGES), 'practice'].map(p => at(p, 'index.html'))) {
        const html = file(page);
        for (const m of html.matchAll(/<script\b([^>]*)>/g)) assert.match(m[1], /\ssrc="(\/|\.\.\/|[a-z])[^":]*"\s+defer/, page + ': ' + m[0]);
        assert.doesNotMatch(html, /\son[a-z]+\s*=/i, page + ' has a handler attribute');
        for (const m of html.matchAll(/<(?:link|script|img|audio|source)\b[^>]*(?:href|src)="([^"]*)"/g)) assert.doesNotMatch(m[1], /^(?:[a-z]+:)?\/\//i, page + ' loads ' + m[1]);
    }
});

test('no page still says it is a draft, or stays out of search engines', () => {
    for (const name of [...[...Object.keys(PAGES), 'practice'].map(p => at(p, 'index.html')), 'lib/page.js']) assert.doesNotMatch(file(name), /\bdraft|not published|not linked from|data-unplayed|name="robots"/i, name);
});

test('the rules files know nothing of the page, the network or storage, and only lib/mine.js stores anything', () => {
    for (const name of ['lib/tab.js', 'lib/pluck.js', 'lib/marks.js', 'blues/jam.js', ...Object.keys(PAGES).map(p => at(p, 'licks.js'))]) {
        assert.doesNotMatch(file(name), /document\.|localStorage|sessionStorage|fetch\(|AudioContext|setTimeout|Math\.random|Date\./, name);
    }
    for (const name of ['lib/sound.js', 'lib/page.js', 'blues/app.js', 'practice/collect.js', 'practice/app.js']) assert.doesNotMatch(file(name), /localStorage|sessionStorage|fetch\(|innerHTML/, name);
    assert.doesNotMatch(file('lib/mine.js'), /sessionStorage|fetch\(|innerHTML/);
    // Each look at the storage can throw, and a page has to go on without it.
    for (const line of file('lib/mine.js').split('\n').filter(l => l.includes('localStorage'))) assert.match(line, /^\s*try \{ .*localStorage.* \} catch \{ keeps = false; \}$/, line);
});

// ---- The reader's own marks --------------------------------------------------------

const M = require('../lib/marks.js');
const STYLE_IDS = ['scruggs', 'single-string', 'melodic'];
// The practice page's tabs, in the order it loads them.
const PRACTICE_HTML = file('practice/index.html');
const SHEETS = Object.keys(PAGES).map(page => at(page, 'licks.js'));
const tabsOf = pages => pages.flatMap(page => PAGES[page].map(l => ({ lick: l, page: page === 'front' ? 'banjo' : page })));
const TABS = tabsOf(Object.keys(PAGES));

test('marks: a tab keeps the id its marks are kept under', () => {
    // A reader's marks are in their own browser, where nobody can move them to a new id. So none may be renamed or dropped.
    // PLAYED and COPIES hold every id, each with more about its tab.
    for (const id of [...Object.keys(PLAYED), ...Object.keys(COPIES), 'hub-pinch']) assert.ok(named(id), id);
    assert.match(file('lib/mine.js'), /KEY = 'banjo\.v1'/, 'a new key throws away every mark made under the old one');
    assert.ok(LICKS.every(l => /^[a-z0-9-]+$/.test(l.id)), 'an id that parse() would not read back');
});

test('marks: a clean run keeps the best speed and the last day, and touches nothing else', () => {
    const none = {}, first = M.clean(none, 'a', 84, '2027-01-02');
    assert.deepStrictEqual([none, first], [{}, { a: { best: 84, last: '2027-01-02' } }], 'the marks handed in were changed');
    assert.deepStrictEqual(M.clean(first, 'a', 70, '2027-01-05').a, { best: 84, last: '2027-01-05' }, 'a slower run');
    assert.deepStrictEqual(M.clean(first, 'a', 96, '2027-01-05').a, { best: 96, last: '2027-01-05' }, 'a faster run');
    const both = M.change(M.change(first, 'a', { fav: true }), 'a', { mastered: true });
    assert.deepStrictEqual(both.a, { fav: true, mastered: true, best: 84, last: '2027-01-02' });
    assert.deepStrictEqual(M.clean(both, 'b', 60, '2027-01-03').a, both.a, 'another tab');
    // Undo of a first clean run puts back no speed and no day. A tab with nothing set is not kept at all.
    assert.deepStrictEqual(M.change(both, 'a', { best: 0, last: '' }).a, { fav: true, mastered: true });
    assert.deepStrictEqual(M.change(first, 'a', { best: 0, last: '' }), {});
    assert.deepStrictEqual(M.get({}, 'a'), { fav: false, mastered: false, best: 0, last: '' });
});

test('marks: what was kept is read back, and what cannot be read is left out', () => {
    const kept = { 'roll-lick': { fav: true, mastered: true, best: 120, last: '2026-12-31' }, 'hub-pinch': { best: 30, last: '2027-01-01' }, tag: { mastered: true } };
    assert.deepStrictEqual(M.parse(JSON.stringify(kept)), kept);
    assert.strictEqual(JSON.stringify(M.parse(JSON.stringify(kept))), JSON.stringify(kept), 'the order of the keys');
    for (const text of [null, '', '{', '[]', '7', '"a"', 'null', '[{"fav":true}]']) assert.deepStrictEqual(M.parse(text), {}, String(text));
    const ran = m => M.parse(JSON.stringify({ a: m })).a;
    assert.strictEqual(M.parse('{"A b":{"fav":true},"__proto__":{"fav":true}}').fav, undefined);
    assert.deepStrictEqual(Object.keys(M.parse('{"A b":{"fav":true},"a":null,"b":3}')), []);
    for (const best of [29, 181, 84.5, '84', null]) assert.strictEqual(ran({ best, last: '2027-01-01' }), undefined, 'best ' + best);
    for (const last of ['', 'soon', '2027-13-40', 20270101, undefined]) assert.strictEqual(ran({ best: 84, last }), undefined, 'last ' + last);
    assert.deepStrictEqual(ran({ fav: 'yes', mastered: true, best: 84 }), { mastered: true }, 'one bad part takes no other with it');
});

test('marks: days are counted from one day to another, over the end of a month and a change of the clocks', () => {
    for (const [day, now, words] of [['2027-01-01', '2027-01-01', 'today'], ['2026-12-31', '2027-01-01', 'yesterday'], ['2027-02-27', '2027-03-01', '2 days ago'], ['2027-03-13', '2027-03-15', '2 days ago'], ['2026-01-01', '2027-01-01', '365 days ago'], ['2027-01-02', '2027-01-01', 'today']]) {
        assert.strictEqual(M.ago(day, now), words, day + ' from ' + now);
    }
});

test('practice: the page loads every page’s tabs, and each has one place in the table', () => {
    const scripts = [...PRACTICE_HTML.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
    assert.deepStrictEqual(scripts, ['collect.js', ...SHEETS.map(s => '../' + s), '../lib/marks.js', '../lib/mine.js', 'app.js']);
    for (const t of TABS) assert.strictEqual(M.PLACES.filter((p, i) => M.place(t) === i).length, 1, t.lick.id + ' has no place, with the job ' + t.lick.job);
    // Looked at on its own, no job is in two places.
    const jobs = M.PLACES.flatMap(p => p[1]);
    assert.strictEqual(new Set(jobs).size, jobs.length);
    const s = M.summary(TABS, {}, STYLE_IDS);
    // 242 pieces of tab, ten of them copies.
    assert.deepStrictEqual([s.total, s.played, s.working, s.mastered, s.favorites], [LICKS.length - Object.keys(COPIES).length, 0, [], [], []]);
    assert.strictEqual(s.table.flatMap(r => r[1]).reduce((n, c) => n + c.of, 0), s.total, 'a tab is in no cell, or in two');
    assert.deepStrictEqual(s.table.map(r => [r[0], ...r[1].map(c => c.of)]).slice(0, 5), [['Kickoffs', 4, 3, 4], ['Fills over G', 8, 6, 5], ['Getting to C', 2, 4, 2], ['From D back to G', 2, 4, 2], ['Tags and endings', 4, 2, 2]]);
    assert.strictEqual(s.table[8][1].reduce((n, c) => n + c.of, 0), BLU.length);
});

test('practice: what is worked on, mastered and a favorite, and the next tab in each cell', () => {
    const marks = {
        'kick-to-b': { best: 90, last: '2027-01-03' }, 'roll-lick': { fav: true, best: 70, last: '2026-12-20' }, 'kick-to-g': { mastered: true, best: 120, last: '2027-01-01' },
        'kick-to-d': { best: 60, last: '2027-01-03' }, 'tag-stock': { fav: true, mastered: true }, 'blues-s-slide': { fav: true }, 'phrase-bare': { best: 50, last: '2026-12-25' }, 'no-such-tab': { fav: true, mastered: true, best: 60, last: '2027-01-01' }
    };
    const s = M.summary(TABS, marks, STYLE_IDS), ids = list => list.map(t => t.lick.id);
    assert.deepStrictEqual(ids(s.working), ['roll-lick', 'phrase-bare', 'kick-to-b', 'kick-to-d'], 'the one left longest is first, and two from one day are in the pages’ order');
    assert.deepStrictEqual(ids(s.mastered), ['tag-stock', 'kick-to-g']);
    // A tab called mastered was played, with a speed or without one. A mark on a tab that is not there is not counted.
    assert.strictEqual(s.played, 6);
    assert.deepStrictEqual(s.favorites.map(([name, list]) => [name, ids(list)]), [['Tags and endings', ['tag-stock']], ['Rolls, scales and drills', ['roll-lick']], ['Twelve-bar blues', ['blues-s-slide']]]);
    const [kick] = s.table[0][1];
    assert.deepStrictEqual([kick.of, kick.mastered, kick.next.lick.id], [4, 1, 'kick-to-b']);
    const done = M.summary(tabsOf(['scruggs']), Object.fromEntries(PAGES.scruggs.map(l => [l.id, { mastered: true }])), STYLE_IDS);
    assert.ok(done.table.every(r => r[1][0].mastered === r[1][0].of && r[1][0].next === null));
});

test('marks: every page with tab loads the rules before its tabs are drawn and the buttons after, and has the way to the practice page', () => {
    for (const page of Object.keys(PAGES)) {
        const html = file(at(page, 'index.html')), up = page === 'front' ? '' : '../', order = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]).slice(-3);
        assert.deepStrictEqual(order, ['marks', 'page', 'mine'].map(n => up + 'lib/' + n + '.js'), page);
        assert.strictEqual(html.split('<a class="btn" href="' + up + 'practice/">★ My practice</a>').length, 2, page);
    }
    // The jam's chorus is another tab at every choice.
    assert.match(file('blues/app.js'), /id: 'blues-jam', title: 'Your chorus', played: '', joined: true,/);
    assert.match(file('lib/mine.js'), /if \(!controls \|\| lick\.joined\) return;/);
});
