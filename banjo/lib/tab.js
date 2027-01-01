/*
 * Banjo tab as data, and the rules it has to pass. No page and no sound in
 * here, so the tests run the same code the browser runs.
 *
 * A lick is written one count at a time, eight counts to a measure of 4/4:
 *
 *     t3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t4.0 m1.0 | t3.0:4 m1.0+t5.0:4 r:8
 *
 *   t3.0       the thumb picks the 3rd string open. t i m are the picking
 *              fingers: thumb, index, middle.
 *   h3.2       a note nobody picks: hammered on (h), pulled off (p) or slid
 *              to (s) from the note before it on that string.
 *   t3.2s3     both halves of a slur inside one count.
 *   m1.0+t5.0  a pinch: strings picked together.
 *   :4         how long it lasts, in sixteenths. Left off, it is one count (2).
 *   r          a rest.
 *   x          a rest with the strings stopped: the fretting fingers lift just
 *              after the stroke before it, so that stroke is a short chop.
 *   ~          the note before it, held on over the barline. It opens a
 *              measure, and what it adds is in sixteenths as well: ~:8.
 *   |          a barline. Every measure has to add up to 16, so a pickup is
 *              written as a first measure that opens with rests.
 *
 * A lick with `beats: 3` has three beats to a measure: six counts, adding up
 * to 12. Nothing else about its writing changes. Its chord entry for a
 * measure may be three names, one for each beat.
 *
 * Strings are numbered the way a player numbers them: 1 is the D nearest the
 * floor and the top line of the tab, 5 is the short string and the bottom
 * line. A fret is counted along the whole neck, so the 5th string, whose nut
 * is at the 5th fret, has no frets 1 to 5: its first fretted note is 6.
 *
 * The tab text, the spoken version and the sound are all made from that one
 * line of writing, so they cannot disagree with each other. check() is what
 * stops the line itself being wrong.
 */
(function (root) {
    'use strict';

    // Standard open G. The 5th is the short string: the highest pitch of the five.
    const OPEN = { 1: 62, 2: 59, 3: 55, 4: 50, 5: 67 };     // MIDI for D4 B3 G3 D3 G4
    const LABEL = { 1: 'D', 2: 'B', 3: 'G', 4: 'D', 5: 'g' };
    const STRINGS = [1, 2, 3, 4, 5];
    const ORDINAL = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th' };
    const LAST_FRET = 22;
    const FIFTH_NUT = 5;
    const PICKED = 'tim';
    const FINGER = { t: 'thumb', i: 'index', m: 'middle' };
    const SLUR = { h: 'hammer on', p: 'pull off', s: 'slide' };
    const STYLES = ['scruggs', 'single-string', 'melodic'];
    const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
    // A pentatonic scale is five notes. E minor pentatonic is G major
    // pentatonic's five with E as home, so the two lists hold the same notes.
    // A minor's and C major's are another such pair.
    const SCALES = {
        'G major': [7, 9, 11, 0, 2, 4, 6],
        // The two keys a banjo player meets without a capo. C has F where G has F♯; D adds C♯.
        'C major': [0, 2, 4, 5, 7, 9, 11],
        'D major': [2, 4, 6, 7, 9, 11, 1],
        'G major pentatonic': [7, 9, 11, 2, 4],
        'C major pentatonic': [0, 2, 4, 7, 9],
        'D major pentatonic': [2, 4, 6, 9, 11],
        'E minor pentatonic': [4, 7, 9, 11, 2],
        'A minor pentatonic': [9, 0, 2, 4, 7],
        'G minor pentatonic': [7, 10, 0, 2, 5],
        // A blues has no one scale: each of its chords is a seventh chord, and these are the notes of the three.
        'G7, C7 and D7': [7, 9, 10, 11, 0, 2, 4, 5, 6],
        'E7, A7 and B7': [4, 6, 7, 8, 9, 11, 1, 2, 3]
    };
    // The strings each finger plays in the rolls of a published method. A
    // lick that goes anywhere else has to say why, in its `reach`.
    const USUAL = { t: [5, 4, 3, 2], i: [3, 2], m: [1] };
    // Single-string playing takes the thumb and index to every long string,
    // and the middle to whichever string a line climbs to.
    const SINGLE = { t: [5, 4, 3, 2, 1], i: [4, 3, 2, 1], m: [3, 2, 1] };
    const COUNT = ['1', '&', '2', '&', '3', '&', '4', '&'];
    const SPOKEN = ['1', 'and', '2', 'and', '3', 'and', '4', 'and'];
    const MEASURE = 16, QUARTER = 4;
    const NOTE = /^([timhps])([1-5])\.(\d{1,2})(?:([hps])(\d{1,2}))?$/;

    const picked = n => PICKED.includes(n.by);

    /** A measure's length in sixteenths: four beats, or three for a lick that says so. */
    const lengthOf = lick => (lick.beats === 3 ? 3 * QUARTER : MEASURE);

    /**
     * Seconds for one sixteenth at a tempo given the way banjo players set a
     * metronome: clicks a minute, four notes to a click. A note of a roll is
     * an eighth, two of these.
     */
    const sixteenth = click => 60 / click / 8;

    /**
     * Where a place in a tab falls once the beats are swung, and back again. The first count of a beat lasts `by` times as long as the
     * second: 2 is a shuffle, where the second comes two thirds of the way through the beat. At 1 they are even and nothing moves.
     */
    const longer = by => QUARTER * by / (by + 1);
    const stretch = (t, from, to) => { const beat = Math.floor(t / QUARTER) * QUARTER, x = t - beat; return beat + (x < from ? x * to / from : to + (x - from) * (QUARTER - to) / (QUARTER - from)); };
    const swing = (t, by) => (by === 1 ? t : stretch(t, 2, longer(by)));
    const unswing = (t, by) => (by === 1 ? t : stretch(t, longer(by), 2));

    /** The 5th string's nut is the 5th fret: fret 7 there is two above open, not seven. */
    const pitch = (s, f) => (s === 5 && f ? OPEN[5] + f - FIFTH_NUT : OPEN[s] + f);

    /**
     * A lick's line of writing as notes on a grid of sixteenths, in the order
     * they sound (top string first within a pinch), with whatever could not be
     * read listed in `bad`.
     */
    function read(lick) {
        const notes = [], rests = [], bad = [], measure = lengthOf(lick);
        const bars = typeof lick.tab === 'string' && lick.tab.trim() ? lick.tab.split('|') : [];
        if (!bars.length) bad.push('has no tab written');
        bars.forEach((bar, m) => {
            const cells = bar.trim().split(/\s+/).filter(Boolean);
            let at = 0;
            if (!cells.length) bad.push('measure ' + (m + 1) + ' is empty');
            cells.forEach(cell => {
                const here = 'measure ' + (m + 1) + ', "' + cell + '": ';
                const halves = cell.split(':'), len = halves.length === 1 ? 2 : Number(halves[1]);
                const t = m * measure + at;
                if (halves.length > 2 || !Number.isInteger(len) || len < 1) { bad.push(here + 'the length after the colon must be a whole number of sixteenths'); return; }
                at += len;
                if (halves[0] === 'r') { rests.push({ t, len }); return; }
                if (halves[0] === 'x') {
                    const cut = notes.filter(n => picked(n) && n.len === 2 && n.t + 2 === t);
                    if (!cut.length) { bad.push(here + 'x stops a stroke of one count just before it, and there is none'); return; }
                    cut.forEach(n => { n.cut = true; });
                    rests.push({ t, len, stop: cut.map(n => n.s) });
                    return;
                }
                if (halves[0] === '~') {
                    const held = notes.filter(n => n.t + n.len === t);
                    if (t % measure || !held.length) { bad.push(here + 'only a note that lasts up to the barline can be held over it'); return; }
                    held.forEach(n => { n.len += len; });
                    return;
                }
                const parts = halves[0].split('+').map(p => NOTE.exec(p));
                if (parts.some(p => !p)) { bad.push(here + 'cannot be read'); return; }
                parts.forEach(([, by, s, f, kind, f2]) => {
                    if (!kind) { notes.push({ t, len, s: +s, f: +f, by }); return; }
                    // One way to write each thing: a slur spread over two counts is two counts, each written out.
                    if (parts.length > 1 || len !== 2 || !PICKED.includes(by)) { bad.push(here + 'two notes in one count must start with a picked note, last one count and stand outside a pinch'); return; }
                    notes.push({ t, len: 1, s: +s, f: +f, by }, { t: t + 1, len: 1, s: +s, f: +f2, by: kind });
                });
            });
            if (cells.length && at !== measure) bad.push('measure ' + (m + 1) + ' adds up to ' + at + ' sixteenths, not ' + measure);
        });
        notes.sort((a, b) => a.t - b.t || a.s - b.s);
        return { notes, rests, measures: bars.length, measure, bad };
    }

    const where = (n, measure) => 'measure ' + (1 + Math.floor(n.t / measure)) + ', count ' + COUNT[Math.floor(n.t % measure / 2)] +
        (n.s ? ', string ' + n.s + ' fret ' + n.f : '');

    /** A two-digit fret needs a wider count, or a slur over two counts would read like one squeezed into a single count. */
    const cellOf = ns => (ns.some(n => n.f > 9) ? 4 : 3);

    /** Every problem with a lick, as sentences. An empty list means it passed. */
    function check(lick) {
        const r = read(lick), bad = r.bad.slice(), ns = r.notes;
        const say = (n, msg) => { bad.push(where(n, r.measure) + ': ' + msg); };

        // A break that changes style names one for each measure, the way it names its chords.
        const styleAt = t => (Array.isArray(lick.style) ? lick.style[Math.floor(t / r.measure)] : lick.style);
        [].concat(lick.style).forEach(s => { if (!STYLES.includes(s)) bad.push('style "' + s + '" is not known'); });
        if (Array.isArray(lick.style) && lick.style.length !== r.measures) bad.push('a lick that changes style needs one style for each measure');
        if (!SCALES[lick.scale]) bad.push('scale "' + lick.scale + '" is not known');
        if (lick.beats !== undefined && lick.beats !== 3) bad.push('beats can only be 3: left off, a measure has four');
        if (!Array.isArray(lick.chords) || lick.chords.length !== r.measures) bad.push('needs one chord entry for each measure');
        else if (lick.chords.some(c => [].concat(c).length > (lick.beats === 3 ? 3 : 2) || [].concat(c).some(x => typeof x !== 'string'))) bad.push('a chord entry is one name, two for a change on count 3, or in a measure of three beats one for each beat');
        ns.forEach(n => {
            if (n.f > LAST_FRET) say(n, 'no such fret');
            else if (n.s === 5 && n.f > 0 && n.f <= FIFTH_NUT) say(n, 'the 5th string has no frets below 6');
        });
        if (bad.length) return bad;     // the rules below assume a line that could be read

        // Notes that start together are a pinch.
        const groups = [];
        ns.forEach(n => { const g = groups[groups.length - 1]; if (g && g[0].t === n.t) g.push(n); else groups.push([n]); });
        groups.forEach(g => { if (new Set(g.map(n => n.s)).size !== g.length) say(g[0], 'two notes at once on one string'); });

        // Slurs: joined to the note just before on the same string, which must still be sounding.
        const last = {};
        ns.forEach(n => {
            const p = last[n.s];
            last[n.s] = n;
            if (picked(n)) return;
            if (!p || p.t + p.len !== n.t) say(n, 'has no note sounding on its string to slur from');
            else if (n.by === 'h' && pitch(n.s, n.f) <= pitch(p.s, p.f)) say(n, 'a hammer-on must go up the string');
            else if (n.by === 'p' && pitch(n.s, n.f) >= pitch(p.s, p.f)) say(n, 'a pull-off must go down the string');
            else if (n.by === 's' && (n.f === p.f || !n.f || !p.f)) say(n, 'a slide joins two different fretted notes');
        });

        // What the text can show: a note between two counts only as the second half of a slur squeezed into one count.
        const cell = cellOf(ns);
        ns.forEach(n => {
            if (n.t % 2 === 0) return;
            const first = ns.find(p => p.s === n.s && p.t === n.t - 1 && p.len === 1);
            if (picked(n) || !first) say(n, 'starts between two counts without being slurred from the count before, which the tab cannot draw');
            else if (('' + first.f + n.by + n.f).length > cell) say(n, 'two notes in one count do not fit when both frets have two digits');
            else if (ns.some(q => q.s === n.s && q.t === n.t + n.len && !picked(q))) say(n, 'a third slurred note in a row has no room for its letter');
        });
        r.rests.forEach(x => { if (x.t % 2) bad.push(where(x, r.measure) + ': a rest starts between two counts, which the tab cannot draw'); });

        // Right hand. Slurred notes are left out: no finger plays them.
        const hits = groups.map(g => g.filter(picked)).filter(g => g.length);
        const reach = lick.reach || {}, reached = new Set();
        hits.forEach((g, i) => {
            // A note is held to the style of the measure it is in, and that covers how it follows the note before it.
            const fingers = g.map(n => n.by), next = hits[i + 1], single = styleAt(g[0].t) === 'single-string', usual = single ? SINGLE : USUAL;
            if (new Set(fingers).size !== fingers.length) say(g[0], 'one finger cannot pick two strings at once');
            g.forEach(n => {
                if (usual[n.by].includes(n.s)) return;
                reached.add(n.by + n.s);
                if (!reach[n.by + n.s]) say(n, 'has the ' + FINGER[n.by] + ' on string ' + n.s + ', off its usual strings, with no reason given');
            });
            // Single-string playing copies a flatpick going down and up: a note picked alone is the thumb's on a beat and the index's or middle's between beats.
            if (single && g.length === 1 && (g[0].by === 't') !== (g[0].t % QUARTER === 0)) say(g[0], g[0].by === 't' ? 'the thumb is between beats, where the index or middle goes in single-string playing' : 'the ' + FINGER[g[0].by] + ' is on the beat, which belongs to the thumb in single-string playing');
            if (!next) return;
            // A quarter note apart, a finger or a string may repeat (a thumb note, then a pinch). Any quicker, it may not.
            const quick = next[0].t - g[0].t < QUARTER;
            if (quick) next.forEach(n => { if (fingers.includes(n.by)) say(n, 'the ' + FINGER[n.by] + ' picks twice in a row, quicker than a quarter note'); });
            // Single-string playing is the one style built on staying on a string. A melodic line is picked like a roll.
            if (quick && styleAt(next[0].t) !== 'single-string') next.forEach(n => { if (g.some(p => p.s === n.s)) say(n, 'string ' + n.s + ' is picked twice in a row'); });
        });
        Object.keys(reach).forEach(k => { if (!reached.has(k)) bad.push('a reason is given for ' + k + ', which is never played'); });

        // Every pitch belongs to the named scale, or is declared with its reason.
        const scale = SCALES[lick.scale], declared = lick.outside || [], used = new Set();
        ns.forEach(n => {
            const pc = pitch(n.s, n.f) % 12;
            if (scale.includes(pc)) return;
            used.add(pc);
            if (!declared.some(d => d.pc === pc && d.why)) say(n, NAMES[pc] + ' is outside ' + lick.scale + ' and is not declared');
        });
        declared.forEach(d => { if (!used.has(d.pc)) bad.push(NAMES[d.pc] + ' is declared as an outside note but never played'); });
        return bad;
    }

    // A tab too long for one row of four measures names its measures, so the words about it can point at one.
    // A first measure that opens with a rest is the pickup, and the count starts after it.
    const nameOf = r => {
        const lead = r.rests.some(x => x.t === 0) ? 1 : 0;
        return m => (r.measures <= 4 ? '' : m < lead ? 'pickup' : 'measure ' + (m + 1 - lead));
    };

    /**
     * The lick as lines of monospace text, perRow measures to a row: 4, 2, 1,
     * or 0.5 for half a measure, which is what a wide lick needs on a phone.
     * A measure of three beats is cut in the same place, before count 3.
     *
     * Each count (an eighth note) is three characters: the fret, right-aligned
     * in two, then a dash, or the slur's letter when the next note on that
     * string is slurred from this one. Two notes squeezed into one count are
     * written fret-letter-fret. A lick with a two-digit fret gets four
     * characters a count, so "10h-12" (two counts) cannot be taken for "2h3"
     * (one count).
     *
     * A tab longer than four measures has each measure's name above it.
     */
    function draw(lick, perRow) {
        const r = read(lick), ns = r.notes, cell = cellOf(ns), name = nameOf(r);
        const at = (s, t) => ns.find(n => n.s === s && n.t === t);
        const link = n => { const q = at(n.s, n.t + n.len); return q && !picked(q) ? q.by : '-'; };
        const put = (row, pos, text) => row.slice(0, pos) + text + row.slice(pos + text.length);

        // Part of a measure: counts `from` to `to`, and whether a barline ends it.
        const part = (m, from, to, closes) => {
            const seg = { closes, chord: ' '.repeat((to - from) * cell), count: '', hand: ['', '', ''] };
            seg.name = put(seg.chord, 1, from ? '' : name(m));
            // The tab's font has no ♯ or ♭, and a sign borrowed from another font can stand wider than a column: a chord's name is drawn with # and b.
            const names = [].concat(lick.chords[m]).map(n => n.replace(/♯/g, '#').replace(/♭/g, 'b'));
            STRINGS.forEach(s => { seg[s] = ''; });
            for (let k = from; k < to; k++) {
                const t = m * r.measure + 2 * k, hand = [];
                const stopped = r.rests.find(x => x.t === t && x.stop);
                STRINGS.forEach(s => {
                    const a = at(s, t), b = a && a.len === 1 ? at(s, t + 1) : null;
                    seg[s] += b ? ('' + a.f + b.by + b.f).padStart(cell, '-') : a ? (String(a.f).padStart(2, '-') + link(a)).padEnd(cell, '-') : (stopped && stopped.stop.includes(s) ? '-x' : '').padEnd(cell, '-');
                    // The letter sits under the last digit of the fret it picks.
                    const under = b ? cell - String(b.f).length - 2 : 1;
                    if (a && picked(a)) hand.push(' '.repeat(under) + a.by + ' '.repeat(cell - under - 1));
                });
                // A pinch stacks its letters, top string first, as the fingers stack on the strings.
                seg.hand = seg.hand.map((row, i) => row + (hand[i] || ' '.repeat(cell)));
                seg.count += (' ' + COUNT[k]).padEnd(cell);
                // Three names are one for each beat, and a name is written where the chord changes.
                const name = names.length === 3 ? (k % 2 || names[k / 2] === names[k / 2 - 1] ? '' : names[k / 2]) : k === 0 ? names[0] : k === 4 ? names[1] : '';
                if (name) seg.chord = put(seg.chord, (k - from) * cell + 1, name);
            }
            return seg;
        };

        const parts = [], lines = [], counts = r.measure / 2;
        for (let m = 0; m < r.measures; m++) {
            if (perRow < 1) parts.push(part(m, 0, 4, false), part(m, 4, counts, true));
            else parts.push(part(m, 0, counts, true));
        }
        const per = Math.max(1, perRow);
        for (let i = 0; i < parts.length; i += per) {
            const sys = parts.slice(i, i + per);
            const loose = key => ('     ' + sys.map(g => key(g) + (g.closes ? ' ' : '')).join('')).trimEnd();
            if (i) lines.push('');
            if (sys.some(g => g.name.trim())) lines.push(loose(g => g.name));
            if (sys.some(g => g.chord.trim())) lines.push(loose(g => g.chord));
            lines.push(loose(g => g.count));
            STRINGS.forEach(s => lines.push(s + ' ' + LABEL[s] + ' |' + sys.map(g => g[s] + (g.closes ? '|' : '')).join('')));
            [0, 1, 2].forEach(n => { if (sys.some(g => g.hand[n].trim())) lines.push(loose(g => g.hand[n])); });
        }
        return lines.join('\n');
    }

    /**
     * Where the count that sounds at `t` stands in the drawing: its row, and the columns it and its measure take up there, each as
     * [first, how many]. In rows of half a measure that is the half in play. Null once the lick is over.
     */
    function spot(lick, perRow, t) {
        const r = read(lick), cell = cellOf(r.notes), counts = r.measure / 2;
        const m = Math.floor(t / r.measure), k = Math.floor(t % r.measure / 2);
        if (m >= r.measures) return null;
        const half = perRow < 1, from = half && k > 3 ? 4 : 0, many = half && !from ? 4 : counts - from;
        // A count four characters wide has its fret, its number and its letter in the first three: half a character back puts them in the middle.
        const first = 5 + (half ? 0 : (m % perRow) * (counts * cell + 1)) - (cell > 3 ? 0.5 : 0);
        return { row: half ? 2 * m + from / 4 : Math.floor(m / perRow), count: [first + (k - from) * cell, cell], measure: [first, many * cell] };
    }

    /** What each measure is called: what is drawn above it, or its place where nothing is. */
    const names = lick => { const r = read(lick), name = nameOf(r); return Array.from({ length: r.measures }, (_, m) => name(m) || 'measure ' + (m + 1)); };

    /**
     * The measures a loop goes over, as [first, last], once measure `m` is pressed: that one alone, then from the one to the other, and
     * then one alone again. The only one, pressed again, gives null, which is the whole lick.
     */
    const choose = (part, m) => (!part || part[0] !== part[1] ? [m, m] : part[0] === m ? null : [Math.min(part[0], m), Math.max(part[0], m)]);

    const longest = text => Math.max(...text.split('\n').map(line => line.length));

    /** The styles a lick is in, in the order it plays them: one, unless it changes style at a barline. */
    const styles = lick => [].concat(lick.style).filter((s, i, all) => s !== all[i - 1]);

    /** As many measures to a row as fit in `columns` characters: four, two, one, or half of one. */
    const rows = (lick, columns) => [4, 2, 1].find(n => longest(draw(lick, n)) <= columns) || 0.5;

    /** The lick in words, for a reader who cannot see the tab. */
    function say(lick) {
        const r = read(lick), out = [], called = names(lick);
        const fret = f => (f ? 'fret ' + f : 'open');
        const held = len => (len > 2 ? ', held ' + len / 2 + ' counts' : '');
        const one = n => {
            let text = FINGER[n.by] + ' on the ' + ORDINAL[n.s] + ' string, ' + fret(n.f), now = n;
            for (;;) {
                const q = r.notes.find(x => x.s === now.s && x.t === now.t + now.len && !picked(x));
                if (!q) break;
                text += ', ' + SLUR[q.by] + ' to ' + fret(q.f);
                now = q;
            }
            return text;
        };
        const starts = [...new Set(r.notes.filter(picked).map(n => n.t).concat(r.rests.map(x => x.t)))].sort((a, b) => a - b);
        let measure = -1;
        starts.forEach(t => {
            const m = Math.floor(t / r.measure), rest = r.rests.find(x => x.t === t), group = r.notes.filter(n => n.t === t && picked(n));
            if (m !== measure) { out.push(called[m][0].toUpperCase() + called[m].slice(1) + '.'); measure = m; }
            const what = rest ? (rest.stop ? 'mute' : 'rest') + held(rest.len).replace(', held', ' for') : (group.length > 1 ? 'pinch, ' : '') + group.map(one).join(', with ') + held(group[0].len);
            out.push('Count ' + SPOKEN[Math.floor(t % r.measure / 2)] + ': ' + what + '.');
        });
        return out.join(' ');
    }

    /**
     * The lick as the sound engine wants it: one entry for each picked note,
     * carrying the slurs that follow it on its string as changes of pitch,
     * and `cut` when the strings are stopped just after it.
     */
    function voices(lick) {
        const out = [], open = {};
        read(lick).notes.forEach(n => {
            const midi = pitch(n.s, n.f);
            if (picked(n)) { open[n.s] = { s: n.s, t: n.t, midi, bends: [] }; if (n.cut) open[n.s].cut = true; out.push(open[n.s]); }
            else open[n.s].bends.push({ t: n.t, midi, kind: n.by });
        });
        return out;
    }

    const api = { OPEN, LABEL, NAMES, SCALES, STYLES, USUAL, MEASURE, sixteenth, swing, unswing, pitch, read, check, draw, spot, names, choose, longest, rows, styles, say, voices };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.BanjoTab = api;
})(typeof window !== 'undefined' ? window : null);
