/*
 * The rules for the reader's own marks: a favorite, the fastest speed a tab
 * was played cleanly at and the day of the last clean run, and whether they
 * call it mastered. No page, no clock and no storage here: the marks and the
 * day come in, and new marks go out. ./mine.js keeps them in the browser.
 *
 * They are not `played` in licks.js. That is the day Kyle checked that a tab
 * is right, and it is the same for everyone.
 *
 * What is kept is { "tab's id": { fav, mastered, best, last } }, with only
 * what is set. So a tab's id may never change: its marks would be lost.
 */
(function (root) {
    'use strict';

    const SLOWEST = 30, FASTEST = 180;
    const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(+new Date(s));

    /** Marks from stored text. What cannot be read is left out, so a damaged record never stops a page. */
    function parse(text) {
        let read;
        try { read = JSON.parse(text); } catch { read = null; }
        const marks = {};
        if (!read || typeof read !== 'object' || Array.isArray(read)) return marks;
        for (const [id, m] of Object.entries(read)) {
            if (!/^[a-z0-9-]+$/.test(id) || !m || typeof m !== 'object') continue;
            // A speed and its day are one thing: neither says anything without the other.
            const ran = Number.isInteger(m.best) && m.best >= SLOWEST && m.best <= FASTEST && isDay(m.last);
            put(marks, id, { fav: m.fav === true, mastered: m.mastered === true, best: ran ? m.best : 0, last: ran ? m.last : '' });
        }
        return marks;
    }
    function put(marks, id, m) {
        const kept = {};
        for (const k of ['fav', 'mastered', 'best', 'last']) if (m[k]) kept[k] = m[k];
        if (Object.keys(kept).length) marks[id] = kept; else delete marks[id];
        return marks;
    }
    const get = (marks, id) => Object.assign({ fav: false, mastered: false, best: 0, last: '' }, marks[id]);
    /** The id a tab is marked under. The front page's copies go under the tab they are copies of. */
    const key = lick => lick.of || lick.id;
    /** The marks with some of one tab's changed. The ones handed in stay as they were. */
    const change = (marks, id, what) => put(Object.assign({}, marks), id, Object.assign(get(marks, id), what));
    /** A clean run. A slower one than the best moves the day and not the speed. */
    const clean = (marks, id, tempo, day) => change(marks, id, { best: Math.max(get(marks, id).best, tempo), last: day });

    function ago(day, today) {
        const n = Math.round((new Date(today) - new Date(day)) / 864e5);
        // A clock that was set back gives a day still to come.
        return n < 1 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago';
    }

    // Where a tab goes in a break, from its `job`. Every tab on the blues page is in one place of its own.
    const PLACES = [
        ['Kickoffs', ['kickoff']], ['Fills over G', ['fill']], ['Getting to C', ['to-c']], ['From D back to G', ['d-to-g']], ['Tags and endings', ['tag', 'ending']],
        ['Rolls, scales and drills', ['roll', 'position', 'exercise']], ['Melodies', ['melody']], ['Whole breaks', ['break']], ['Twelve-bar blues', []]
    ];
    const place = tab => (tab.page === 'blues' ? PLACES.length - 1 : PLACES.findIndex(p => p[1].includes(tab.lick.job)));
    /** The style a tab is in, and for one that changes style the one it starts in. */
    const style = lick => [].concat(lick.style)[0];

    /**
     * What the practice page says. `tabs` are { lick, page }, in the order of the pages. A copy is left out, because its tab is there already.
     * The table has a row for each place and a cell for each style: how many tabs, how many are mastered, and the first that is not.
     */
    function summary(tabs, marks, styles) {
        const all = tabs.filter(t => !t.lick.of).map(t => Object.assign({}, t, { mark: get(marks, t.lick.id) }));
        // The one left longest is first. The sort keeps the pages' order where two are from the same day.
        const longest = list => list.sort((a, b) => (a.mark.last < b.mark.last ? -1 : a.mark.last > b.mark.last ? 1 : 0));
        const played = t => t.mark.best > 0 || t.mark.mastered;
        return {
            total: all.length,
            played: all.filter(played).length,
            working: longest(all.filter(t => t.mark.best && !t.mark.mastered)),
            mastered: longest(all.filter(t => t.mark.mastered)),
            favorites: PLACES.map(([name], i) => [name, all.filter(t => t.mark.fav && place(t) === i)]).filter(g => g[1].length),
            table: PLACES.map(([name], i) => [name, styles.map(s => {
                const here = all.filter(t => place(t) === i && style(t.lick) === s), left = here.filter(t => !t.mark.mastered);
                return { of: here.length, mastered: here.length - left.length, next: left[0] || null };
            })])
        };
    }

    const api = { PLACES, parse, get, key, change, clean, ago, place, summary };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.BanjoMarks = api;
})(typeof window !== 'undefined' ? window : null);
