/*
 * The blues jam's rules, with no page and no sound in them: the twelve bars
 * in four forms, the keys, which tabs fit which two bars, how six choices
 * become one tab of twelve measures, and what a bass and a chop play under
 * it. ./app.js does the buttons, and ../lib/ draws the tab and sounds it.
 *
 * Everything is worked out in G, the banjo's own key. A chord is a name, G7
 * or Em, or two names in a bar that changes on count 3.
 */
(function (root) {
    'use strict';

    const T = typeof module !== 'undefined' && module.exports ? require('../lib/tab.js') : root.BanjoTab;
    const same = (a, b) => String(a) === String(b);
    const each = (chord, fn) => (Array.isArray(chord) ? chord.map(fn) : fn(chord));

    // The twelve bars. Plain, the quick change and the turnaround's four chords are from sources, on the page. That bar 8 can be the 6 *minor* is not.
    const form = (name, bars) => ({ name, chords: bars.split(' ').map(b => (b.includes('+') ? b.split('+') : b)) });
    const FORMS = {
        plain: form('Plain: the 1, the 4 and the 5', 'G7 G7 G7 G7 C7 C7 G7 G7 D7 C7 G7 D7'),
        quick: form('Quick change: the 4 in bar 2', 'G7 C7 G7 G7 C7 C7 G7 G7 D7 C7 G7 D7'),
        six: form('6 minor in bar 8', 'G7 G7 G7 G7 C7 C7 G7 Em D7 C7 G7 D7'),
        turn: form('6 minor in the turnaround', 'G7 G7 G7 G7 C7 C7 G7 G7 D7 C7 G7+Em Am+D7')
    };
    // What a jam calls each chord, in any key.
    const NUMBER = { G7: '1', C7: '4', D7: '5', Em: '6m', Am: '2m' };

    // How many half steps each key is above G, which is the capo's fret for all but the last. E would need it at fret 9, over half the
    // neck, so there the banjo plays a vamp with no open string in it and no capo.
    const KEYS = { G: 0, A: 2, 'B♭': 3, B: 4, C: 5, D: 7, E: 9 };
    const inKey = (chord, key) => chord.replace(/^[A-G][♯♭]?/, note => T.NAMES[(T.NAMES.indexOf(note) + KEYS[key]) % 12]);
    const capo = key => (key === 'E' ? 0 : KEYS[key]);
    function setUp(key) {
        const up = capo(key);
        if (up) return 'Key of ' + key + ': capo at fret ' + up + ', and the 5th string up as far, to fret ' + (5 + up) + '. Count the frets in the tab from the capo. G7, C7 and D7 come out as ' + ['G7', 'C7', 'D7'].map(c => inKey(c, key)).join(', ').replace(/, (?=[^,]*$)/, ' and ') + '.';
        return 'Key of ' + key + ': no capo. ' + (key === 'G' ? 'The tab sounds as it is written.' : 'Most licks on this page have open strings in them, and it would take a capo at fret ' + KEYS.E + ' to bring those up to E. So here the banjo plays a vamp with no open string in it.');
    }

    // What a banjo can play behind a singer, by the `part` of its records.
    const PATTERNS = ['vamp', 'boogie', 'roll'], PLACES = [0, 1, 2, 3, 4, 5];
    const bars = l => l.tab.split(' | ');

    /**
     * A pattern's two bars for one place in the form, 0 to 5. A version written for just those two is taken whole. Otherwise each bar is
     * one the pattern has over that chord: one that goes on to the same chord as here, or else one that stays or moves as this one does.
     * The roll fills in where a pattern has no bar for a chord.
     */
    function behind(licks, part, chords, k) {
        const at = [2 * k, 2 * k + 1], whole = licks.find(l => l.part === part && l.bar === at[0] + 1 && same(l.chords, at.map(b => chords[b])));
        if (whole) return bars(whole);
        const over = (p, chord) => licks.filter(l => l.part === p && !l.bar).flatMap(l => bars(l).map((tab, i) => ({ tab, chord: l.chords[i], next: l.chords[(i + 1) % l.chords.length] }))).filter(b => same(b.chord, chord));
        return at.map(b => {
            const chord = chords[b], next = chords[(b + 1) % 12], own = over(part, chord), has = own.length ? own : over('roll', chord);
            return (has.find(x => same(x.next, next)) || has.find(x => same(x.next, x.chord) === same(next, chord)) || has[0]).tab;
        });
    }

    /** What can be played in one place in a form: the three patterns, then every lick written for those two bars and those chords. */
    function menu(licks, name, k) {
        const { chords } = FORMS[name];
        return PATTERNS.map(part => ({ id: part, back: true, title: licks.find(l => l.part === part).title, style: 'scruggs', bars: behind(licks, part, chords, k) }))
            .concat(licks.filter(l => !l.part && l.bar === 2 * k + 1 && same(l.chords, chords.slice(2 * k, 2 * k + 2))).map(l => ({ id: l.id, back: false, title: l.title, style: l.style, bars: bars(l) })));
    }
    const inStyle = (all, style) => all.find(o => !o.back && o.style === style).id;

    /** The six choices of a ready-made chorus: a pattern all through, the first licks of a style, or the vamp with an answer after each line the singer sings. */
    const preset = (licks, name, what) => PLACES.map(k => (PATTERNS.includes(what) ? what : what === 'answer' ? (k % 2 ? inStyle(menu(licks, name, k), 'scruggs') : 'vamp') : inStyle(menu(licks, name, k), what)));

    /** Six choices made in one form, for another: what the new form has no place for gives way to a lick in the same style. */
    const fit = (licks, name, parts) => parts.map((id, k) => {
        const all = menu(licks, name, k);
        return all.some(o => o.id === id) ? id : inStyle(all, licks.find(l => l.id === id).style);
    });

    /** A lick for each place, by chance. `rand` gives a number from 0 up to 1, and never 1. */
    const surprise = (licks, name, rand) => PLACES.map(k => {
        const all = menu(licks, name, k).filter(o => !o.back);
        return all[Math.floor(rand() * all.length)].id;
    });

    /** The notes of a tab that are outside its scale, each with the reason a lick on the page gives for it. */
    function outside(licks, l) {
        const notes = new Set(T.read(l).notes.map(n => T.pitch(n.s, n.f) % 12));
        return licks.flatMap(x => x.outside || []).filter((o, i, all) => notes.has(o.pc) && !T.SCALES[l.scale].includes(o.pc) && all.findIndex(x => x.pc === o.pc) === i);
    }

    // The bass, a note to a beat, by the chord of its bar and the next one's first: from the root, and at the end to a note no more than two
    // frets from the root that comes next. Where a chord stays, the line goes up in its first bar and comes down in the next.
    const WALK = {
        'G7>G7': [[43, 47, 50, 52], [53, 52, 50, 47]], 'G7>C7': [[43, 41, 40, 38]], 'G7>D7': [[43, 42, 40, 39]], 'G7>Em': [[43, 45, 43, 42]],
        'C7>C7': [[36, 40, 43, 45]], 'C7>G7': [[36, 38, 40, 42], [46, 45, 43, 42]], 'D7>C7': [[38, 42, 40, 37]], 'D7>G7': [[38, 40, 41, 42]], 'Em>D7': [[40, 47, 43, 39]],
        'G7,Em>Am': [[43, 42, 40, 44]], 'Am,D7>G7': [[45, 40, 38, 42]]
    };
    // The chop: three strings, low to high. A seventh chord has its third and its seventh, which are what tell it from another.
    const CHOP = { G7: [65, 71, 74], C7: [64, 70, 72], D7: [66, 72, 74], Em: [67, 71, 76], Am: [64, 69, 72] };

    /**
     * What the bass and the chop play over twelve bars, in G, as ../lib/sound.js takes it: a bass note on every beat, the chop on 2 and 4,
     * and a light stroke back up between the beats. `late` is how many seconds after the first each string of a stroke is struck.
     */
    function band(chords) {
        const out = [];
        let down = 0;
        chords.forEach((chord, b) => {
            const t = b * T.MEASURE, two = [].concat(chord), next = [].concat(chords[(b + 1) % 12])[0], lines = WALK[chord + '>' + next];
            down = same(chords[(b + 11) % 12], chord) ? 1 - down : 0;
            (lines[down] || lines[0]).forEach((midi, i) => out.push({ t: t + 4 * i, midi, part: 'bass', late: 0 }));
            for (let i = 0; i < T.MEASURE; i += 2) {
                const strings = CHOP[two[Math.floor(i / T.MEASURE * two.length)]];
                if (i % 8 === 4) strings.forEach((midi, n) => out.push({ t: t + i, midi, part: 'chop', late: n * 0.005 }));
                if (i % 4 === 2) strings.slice(1).reverse().forEach((midi, n) => out.push({ t: t + i, midi, part: 'up', late: n * 0.004 }));
            }
        });
        return out;
    }

    /**
     * Six choices as one tab of twelve measures, with the band under it. `lead` says of each bar whether the banjo leads in it, and is
     * null where it does the same in all twelve. A capo moves nothing here: the tab, its chords and the band stay in G, and the player
     * takes them up. In E the choices are set aside for the vamp in E.
     */
    function chorus(licks, name, parts, key) {
        const real = FORMS[name].chords, e = key === 'E', chords = e ? real.map(c => each(c, x => inKey(x, key))) : real;
        const chosen = PLACES.map(k => (e ? { back: true, style: 'scruggs', bars: behind(licks, 'vamp-e', chords, k) } : menu(licks, name, k).find(o => o.id === parts[k])));
        const l = { style: chosen.flatMap(o => [o.style, o.style]), scale: e ? 'E7, A7 and B7' : 'G7, C7 and D7', chords, tab: chosen.flatMap(o => o.bars).join(' | ') };
        const mixed = new Set(chosen.map(o => o.back)).size > 1;
        return Object.assign(l, { outside: outside(licks, l), lead: mixed ? chosen.flatMap(o => [!o.back, !o.back]) : null, band: band(real).map(m => (e ? Object.assign(m, { midi: m.midi - 3 }) : m)) });
    }

    /** A chorus the last time round: an ending in its last two bars, and the band home with it on count 3 of the last one. */
    function ended(licks, c, ending) {
        const ten = list => list.slice(0, 10), chords = ten(c.chords).concat(ending.chords), G = CHOP.G7, D = CHOP.D7, last = 11 * T.MEASURE;
        const l = { style: ten(c.style).concat(ending.style, ending.style), scale: c.scale, chords, tab: ten(c.tab.split(' | ')).concat(bars(ending)).join(' | ') };
        const hit = (t, midi, part, late) => ({ t: last + t, midi, part, late: late || 0 });
        const home = [hit(0, 38, 'bass'), hit(4, 42, 'bass'), ...D.map((m, n) => hit(4, m, 'chop', n * 0.005)), hit(8, 43, 'bass'), ...G.map((m, n) => hit(8, m, 'chop', n * 0.005))];
        // Bar 11 as it is on the way to D7, in any form: its chords there may be others.
        const plain = band(ten(FORMS.plain.chords).concat('G7', 'D7')).filter(m => m.t >= 10 * T.MEASURE && m.t < last);
        return Object.assign(l, { outside: outside(licks, l), lead: c.lead && ten(c.lead).concat(true, true), band: c.band.filter(m => m.t < 10 * T.MEASURE).concat(plain, home) });
    }

    const api = { FORMS, NUMBER, KEYS, PATTERNS, inKey, capo, setUp, menu, preset, fit, surprise, outside, band, chorus, ended };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.BanjoJam = api;
})(typeof window !== 'undefined' ? window : null);
