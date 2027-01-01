/*
 * The banjo pages' shared wiring. A page marks where each lick goes with
 * <div data-lick="id">, and this draws the lick's tab to fit the width it
 * has, adds Play, the speed and Loop, and builds the bar every page shares.
 * With Loop on, a measure pressed in the drawing goes round by itself. While
 * a tab plays, it lights the count in play and moves the page along. When a
 * phone is turned, it draws the tabs again and puts the reader back in place.
 *
 * A page with settings of its own reaches this one through window.BanjoPage:
 * `set` is what the player reads while a tab plays, and change() rewrites a
 * tab that is on the page, as the jam on the blues page does.
 *
 * A lick that fails its rules is never drawn or played: wrong tab is worse
 * than none. Every word goes in as text, never as markup.
 */
(function () {
    'use strict';

    const T = window.BanjoTab, S = window.BanjoSound, LICKS = window.BanjoLicks || [];
    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
    };

    // A page that holds tabs in more than one style says on each tab which it is in, and in what order when one tab changes style.
    const STYLE = { scruggs: 'Scruggs', 'single-string': 'Single-string', melodic: 'Melodic' };
    const mixed = new Set(LICKS.flatMap(l => l.style)).size > 1;

    // Tempo is clicks a minute with four notes to a click: the number a banjo player sets a metronome to. It and Loop are one setting
    // for the whole page, shown beside every Play button and in the bar. `part` is the measures a loop goes over, or null for them all.
    const set = { tempo: 60, loop: false, part: null, countIn: true, follow: true };
    const tabs = [], range = el('input'), rest = el('span', 'small');
    range.type = 'range'; range.id = 'tempo'; range.min = '30'; range.max = '180'; range.step = '2'; range.value = String(set.tempo);
    // A screen reader may speak a live line again each time it is written, the same words too.
    const say = (line, words) => { if (line.textContent !== words) line.textContent = words; };
    function show() {
        set.tempo = Number(range.value);
        // A screen reader says the bar's number after − and +. The slider says its own.
        number.setAttribute('aria-live', document.activeElement === range ? 'off' : 'polite');
        document.querySelectorAll('.speed b').forEach(b => say(b, String(set.tempo)));
        // At its end a press writes no new number, so the button itself says that it goes no further. It stays in reach of the keyboard.
        document.querySelectorAll('.speed button').forEach(b => b.setAttribute('aria-disabled', String(range.value === (b.textContent === '+' ? range.max : range.min))));
        document.querySelectorAll('.check.loop input').forEach(box => { box.checked = set.loop; });
        rest.textContent = ' · four notes to a click · ' + set.tempo * 2 + ' as written';
        range.setAttribute('aria-valuetext', set.tempo + ' clicks a minute');
    }
    // One press is two of the slider's steps: four clicks.
    const speed = () => {
        const box = el('span', 'seg speed'), press = (sign, name, way) => {
            const b = el('button', '', sign);
            b.type = 'button';
            b.setAttribute('aria-label', name);
            b.addEventListener('click', () => { range[way](2); show(); });
            return b;
        };
        box.setAttribute('role', 'group');
        box.setAttribute('aria-label', 'Speed');
        box.append(press('−', 'Slower', 'stepDown'), el('b'), press('+', 'Faster', 'stepUp'));
        return box;
    };
    const pace = speed(), number = pace.querySelector('b');
    const check = (cls, text, on, change) => {
        const label = el('label', 'check ' + cls), box = el('input');
        box.type = 'checkbox'; box.checked = on;
        box.addEventListener('change', () => change(box.checked));
        label.append(box, ' ' + text);
        return label;
    };

    document.querySelectorAll('[data-lick]').forEach(slot => {
        const lick = LICKS.find(l => l.id === slot.dataset.lick);
        slot.classList.add('lick');
        if (!lick) { slot.appendChild(el('p', 'problems', 'There is no lick called "' + slot.dataset.lick + '".')); return; }
        const head = el('div', 'headrow'), problems = T.check(lick);
        slot.id = 'lick-' + lick.id;
        head.appendChild(el('h3', '', lick.title));
        // The two labels stay together, beside the title or under it.
        const marks = mixed ? head.appendChild(el('span', 'marks')) : head;
        slot.appendChild(head);
        slot.appendChild(el('p', '', lick.use));
        if (problems.length) {
            const list = el('ul', 'problems');
            problems.forEach(p => list.appendChild(el('li', '', p)));
            slot.appendChild(list);
            return;
        }
        const sheet = el('div', 'sheet'), pre = el('pre', 'tab'), row = el('div', 'btns'), play = el('button', 'btn', '▶ Play');
        const hint = el('span', 'small hint'), t = { lick, pre, play, hint, tell };
        let odd = [];
        // What is said of the notes. It is said again when they change.
        function tell() {
            marks.querySelectorAll('.pill').forEach(p => p.remove());
            // One label for each style in the order it is played, so a long run of them wraps on a phone and is not cut off.
            const said = T.styles(lick).map(s => STYLE[s]);
            if (mixed && said.every(Boolean)) said.forEach((name, i) => marks.appendChild(el('span', 'pill style', (i ? '→ ' : '') + name)));
            if (!lick.played) marks.appendChild(el('span', 'pill unplayed', 'Tab not yet checked'));
            // The drawing is a picture to a screen reader, which would otherwise read out every dash.
            pre.setAttribute('aria-label', 'Tab. ' + T.say(lick));
            odd.forEach(p => p.remove());
            odd = (lick.outside || []).map(o => el('p', 'small outside', 'Outside ' + lick.scale + ': ' + T.NAMES[o.pc] + ', ' + o.why + '.'));
            sheet.after(...odd);
        }
        pre.setAttribute('role', 'img');
        play.type = 'button';
        play.setAttribute('aria-label', 'Play ' + lick.title);
        play.addEventListener('click', () => { take(t); if (S.playing() === lick.id) S.stop(); else S.play(lick, () => set); });
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', lick.title);
        hint.setAttribute('aria-live', 'polite');
        row.append(play, el('span', 'small word', 'Speed'), speed(), check('loop', 'Loop', set.loop, on => { set.loop = on; take(t); }), hint);
        sheet.appendChild(pre);
        // With Loop on, a press on a tab that is not in hand takes it up, and counts for the measure it falls on. Text dragged over to be
        // copied ends in a click too.
        pre.addEventListener('click', e => {
            if (!set.loop || here === t || !getSelection().isCollapsed) return;
            take(t);
            const pad = document.elementFromPoint(e.clientX, e.clientY).closest('.pad');
            if (pad) pad.click();
        });
        slot.appendChild(sheet);
        tell();
        slot.appendChild(row);
        slot.appendChild(el('p', 'small', lick.played ? 'Checked on a banjo, ' + lick.played + '.' : lick.from + (lick.ask ? ' ' + lick.ask : '')));
        tabs.push(t);
    });

    S.onChange(id => tabs.forEach(t => {
        const on = t.lick.id === id;
        t.play.textContent = on ? '■ Stop' : '▶ Play';
        t.play.setAttribute('aria-label', (on ? 'Stop ' : 'Play ') + t.lick.title);
        t.play.classList.toggle('on', on);
    }));

    let bar = null;
    const halt = el('button', 'btn on halt', '■ Stop');
    if (tabs.length) {
        const inner = el('div', 'transport-in'), words = el('div', 'tempo'), read = el('p', 'tempo-read', 'clicks a minute'), row = el('div', 'transport-row');
        const add = (id, text, on, change) => { row.appendChild(check(id, text, on, change)).firstChild.id = id; };
        bar = el('div', 'transport');
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Playback');
        range.setAttribute('aria-label', 'Tempo in clicks a minute, four notes to a click');
        range.addEventListener('input', show);
        read.appendChild(rest);
        row.appendChild(range);
        add('loop', 'Loop', set.loop, on => { set.loop = on; pads(); });
        add('count-in', 'Count-in', set.countIn, on => { set.countIn = on; });
        add('follow', 'Follow', set.follow, on => { set.follow = on; });
        halt.type = 'button';
        halt.addEventListener('click', () => S.stop());
        words.append(pace, read, halt);
        inner.appendChild(words);
        inner.appendChild(row);
        bar.appendChild(inner);
        // First inside <main>, so the skip link and the Tab key reach the tempo before thirty Play buttons.
        document.getElementById('main').prepend(bar);
    }

    // The reader's place: the first title or row of tab to start in the upper half of the screen, or else the first thing to
    // start below its top edge, and how far down that is. A turned phone has laid the page out again before it says so, so the
    // place is noted at every scroll. A row is noted by its measure, because a turn changes the rows.
    const root = document.documentElement, top = e => e.getBoundingClientRect().top;
    const widths = () => [root, ...tabs.map(t => t.pre)].map(e => e.clientWidth).join();
    // The blues page keeps its chart of the twelve bars at the top of the screen, over the rest of the jam. This is how much of the screen it takes
    // from a thing under it. On a screen too short for both, the chart scrolls away and takes none.
    const over = e => { const chart = e.parentNode?.closest('.round')?.firstElementChild; return chart && getComputedStyle(chart).position === 'sticky' ? chart.offsetHeight : 0; };
    let drawnFor = '', at = 0, place = null;
    function note() {
        // Until the tabs are drawn for a new width, a scroll is the browser's own. So is one of less than two pixels.
        if (widths() !== drawnFor || Math.abs(window.scrollY - at) < 2) return;
        at = window.scrollY;
        // Only the sections on this screen and the next: the longest page has 750 things to look through. And nothing in the blues page's chart:
        // stuck to the top of the screen, it is there wherever the reader is, and a turn would take them back to where it belongs. But less than
        // a hundred pixels past that it is the chart that is watched, and on a phone turned sideways it does not stick. So there the block that
        // holds it, which does not stick either, is the reader's place.
        const near = [...document.querySelectorAll('main > :not(.transport)')]
            .filter(e => e.getBoundingClientRect().bottom > 0 && top(e) < 2 * window.innerHeight)
            .flatMap(e => [...e.querySelectorAll('h2, h3, p, li, tr, .tab span, .round')])
            .filter(e => top(e) > (e.matches('.round') && over(e.firstElementChild) ? -100 : -4) && !e.closest('.chart-box'));
        const e = near.find(n => /^(H|SPAN)/.test(n.tagName) && top(n) < window.innerHeight / 2) || near[0];
        const tab = e && tabs.find(t => t.pre === e.parentNode);
        // The top of the page stays the top.
        place = !e || at <= 0 ? null : {
            e, tab,
            measure: tab && [...tab.pre.children].indexOf(e) * tab.per,
            down: top(e) / window.innerHeight,
            under: over(e)
        };
    }
    function keep() {
        if (!place) return;
        const { e, tab, measure, down, under } = place, line = tab ? tab.pre.children[Math.floor(measure / tab.per)] : e;
        // What was read with no chart over it must not come out behind the chart.
        const to = down * window.innerHeight, chart = under ? 0 : over(line);
        window.scrollBy(0, top(line) - (chart ? Math.max(to, chart) : to));
        at = window.scrollY;
    }

    const fitBar = () => { if (bar) root.style.setProperty('--bar', bar.offsetHeight + 'px'); };

    // The light. While a tab plays, the count in play is lit and its measure tinted: two boxes under the text of the row they are in.
    // They are measured from that row each time, because lines of type do not come out quite as tall as the stylesheet says.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)'), tint = el('i', 'lit'), light = el('i', 'lit count');
    let lit = null, shown = null, inPlay = null, along = true, asked = 0;
    const low = () => window.innerHeight - bar.offsetHeight;
    const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > over(e) && r.top < low(); };
    function cover(box, row, [first, many]) {
        const lines = row.textContent.split('\n'), from = lines.findIndex(l => l.startsWith('1 D |')) - 1;
        const r = row.getBoundingClientRect(), each = r.width / T.longest(row.textContent), line = r.height / lines.length;
        box.style.left = first * each + 'px';
        box.style.width = many * each + 'px';
        box.style.top = r.top - top(row.parentNode) + from * line + 'px';
        box.style.height = (lines.length - from) * line + 'px';
    }
    // The row in play and the one after it, where they can be read. The page glides while the row is in view, so that the eye can go
    // along. From out of sight, as back to the top of a loop, it jumps: the music is there already.
    function follow(row, next) {
        const r = row.getBoundingClientRect(), high = over(row);
        if (r.top >= high && next.getBoundingClientRect().bottom <= low()) return;
        window.scrollBy({ top: Math.max(r.top - high - 12, r.bottom - low()), behavior: inView(row) && !calm.matches ? 'smooth' : 'instant' });
    }
    function step() {
        asked = requestAnimationFrame(step);
        // The count that is heard, from 0. Below that the tab is still being counted in, and an outline waits where it will start.
        const now = Math.floor(S.at() / 2);
        if (now === shown) return;
        shown = now;
        const spot = T.spot(lit.lick, lit.per, now < 0 ? (set.part ? set.part[0] : 0) * T.read(lit.lick).measure : 2 * now);
        // After the last count its note still rings.
        light.hidden = !spot;
        tint.hidden = !spot || now < 0;
        if (!spot) return;
        const rows = lit.pre.querySelectorAll('span'), row = rows[spot.row];
        // While choruses are traded it is an outline in the reader's too: no banjo plays there.
        light.classList.toggle('wait', now < 0 || S.yours());
        // After the rows, which note() counts.
        lit.pre.append(tint, light);
        cover(tint, row, spot.measure);
        cover(light, row, spot.count);
        if (row === inPlay) return;
        inPlay = row;
        if (along && set.follow) follow(row, rows[spot.row + 1] || row);
    }
    S.onChange(id => {
        const was = lit;
        cancelAnimationFrame(asked);
        tint.remove();
        light.remove();
        lit = tabs.find(t => t.lick.id === id) || null;
        // Stop goes away with the sound. A reader who pressed it from the keyboard goes on from the tab it stopped.
        if (!lit && document.activeElement === halt) was.play.focus({ preventScroll: true });
        bar.classList.toggle('playing', Boolean(lit));
        fitBar();
        if (!lit) return;
        halt.setAttribute('aria-label', 'Stop ' + lit.lick.title);
        shown = inPlay = null;
        along = true;
        asked = requestAnimationFrame(step);
    });

    // With Loop on, each measure of the tab in hand, the one that was pressed last, is a button over its drawing. In rows of half a measure
    // the second half is one too, for a finger only.
    const picks = el('div', 'picks');
    let here = null;
    picks.setAttribute('role', 'group');
    picks.setAttribute('aria-label', 'Measures to loop');
    function take(t) {
        // The words under the tab before this one go, and what was pressed must not move for that.
        const was = top(t.play);
        if (here && here !== t) { set.part = null; here.hint.textContent = ''; }
        here = t;
        pads();
        window.scrollBy(0, top(t.play) - was);
    }
    function pads() {
        const held = picks.contains(document.activeElement) ? document.activeElement.dataset.measure : '';
        if (!set.loop) set.part = null;
        show();
        picks.remove();
        picks.textContent = '';
        if (!here) return;
        const { measure, measures } = T.read(here.lick), rows = here.pre.querySelectorAll('span');
        if (!set.loop) { here.hint.textContent = ''; return; }
        for (let m = 0; m < measures; m++) for (const half of here.per < 1 ? [0, 8] : [0]) {
            const pad = el('button', 'pad'), spot = T.spot(here.lick, here.per, m * measure + half);
            pad.type = 'button';
            pad.dataset.measure = m;
            if (half) { pad.tabIndex = -1; pad.setAttribute('aria-hidden', 'true'); }
            pad.addEventListener('click', () => press(m));
            cover(pad, rows[spot.row], spot.measure);
            picks.appendChild(pad);
        }
        here.pre.after(picks);
        mark();
        // A shorter tab may not have that measure.
        if (held) picks.querySelector('[data-measure="' + held + '"]')?.focus({ preventScroll: true });
    }
    // What the loop goes over, on the drawing and in words.
    function mark() {
        const names = T.names(here.lick).map(n => n.replace('pickup', 'the pickup')), [first, last] = set.part || [];
        [...picks.children].forEach(pad => {
            const m = Number(pad.dataset.measure);
            pad.setAttribute('aria-label', 'Loop ' + names[m]);
            pad.setAttribute('aria-pressed', String(m >= first && m <= last));
        });
        say(here.hint, names.length < 2 ? '' : !set.part ? 'Press a measure in the tab to loop just that one.'
            : first === last ? 'Looping ' + names[first] + '. Press another to stretch the loop to it, or this one again for the whole tab.'
            : 'Looping ' + names[first] + ' to ' + names[last] + '. Press one to loop it alone.');
    }
    // A press is heard: it starts a tab that is not playing.
    function press(m) {
        set.part = T.choose(set.part, m);
        mark();
        if (S.playing() !== here.lick.id) S.play(here.lick, () => set);
    }

    // As many measures to a row as the measured width holds: four, two, one, or half of one.
    function draw(t) {
        const probe = el('span', '', '0'.repeat(50));
        t.pre.textContent = '';
        t.pre.appendChild(probe);
        const each = probe.getBoundingClientRect().width / 50;
        t.per = T.rows(t.lick, Math.floor(t.pre.clientWidth / each + 0.01));
        t.pre.textContent = '';
        // Each row is an element of its own, so that its place on the screen can be measured.
        T.draw(t.lick, t.per).split('\n\n').forEach((row, i) => t.pre.append(i ? '\n\n' : '', el('span', '', row)));
        t.pre.dataset.rows = t.per;
    }
    function drawAll() {
        note();
        tabs.forEach(draw);
        drawnFor = widths();
        fitBar();
        keep();
        // The light went with the old rows: the next frame puts it in the new ones.
        shown = null;
        pads();
    }

    /** Give a tab other notes, on the page and in the sound. Notes that break a rule are refused: the tab stays as it was, and this says false. */
    function change(lick, next) {
        const t = tabs.find(x => x.lick === lick);
        if (!t || T.check(Object.assign({}, lick, next)).length) return false;
        Object.assign(lick, next);
        t.tell();
        draw(t);
        shown = null;
        pads();
        S.reread();
        // What marked the reader's place may be a line that has gone.
        at = Infinity;
        note();
        return true;
    }
    window.BanjoPage = { set, change };

    drawAll();
    // Again once the font is in, because the fallback's characters may be a different width.
    const ready = () => { drawAll(); document.documentElement.dataset.ready = '1'; };
    document.fonts.load('15px "JetBrains Mono"').then(ready, ready);
    // When only the height changes, as when a phone's address bar slides away, the tabs stay as they are.
    window.addEventListener('resize', () => { S.ahead(); if (widths() === drawnFor) fitBar(); else drawAll(); });
    window.addEventListener('scroll', note);
    // A reader who scrolls away from the light is left alone until they scroll back to it. When the page moves itself, the light is in view all the way.
    window.addEventListener('scroll', () => { if (inPlay && inPlay.isConnected) along = inView(inPlay); });
    // A hidden tab slows its timers, and a loop would bunch up: stop instead.
    document.addEventListener('visibilitychange', () => { if (document.hidden) S.stop(); });
})();
