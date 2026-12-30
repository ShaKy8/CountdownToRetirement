/*
 * The banjo pages' shared wiring. A page marks where each lick goes with
 * <div data-lick="id">, and this draws the lick's tab to fit the width it
 * has, adds Play, and builds the tempo bar every page shares. While a tab
 * plays, it lights the count in play and moves the page along. When a phone
 * is turned, it draws the tabs again and puts the reader back in place.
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

    // Tempo is clicks a minute with four notes to a click: the number a banjo player sets a metronome to.
    const set = { tempo: 60, loop: false, countIn: true, follow: true };
    const tabs = [];

    document.querySelectorAll('[data-lick]').forEach(slot => {
        const lick = LICKS.find(l => l.id === slot.dataset.lick);
        slot.classList.add('lick');
        if (!lick) { slot.appendChild(el('p', 'problems', 'There is no lick called "' + slot.dataset.lick + '".')); return; }
        const head = el('div', 'headrow'), problems = T.check(lick);
        slot.id = 'lick-' + lick.id;
        head.appendChild(el('h3', '', lick.title));
        // The two labels stay together, beside the title or under it.
        const marks = mixed ? head.appendChild(el('span', 'marks')) : head;
        // One label for each style in the order it is played, so a long run of them wraps on a phone and is not cut off.
        const said = T.styles(lick).map(s => STYLE[s]);
        if (mixed && said.every(Boolean)) said.forEach((name, i) => marks.appendChild(el('span', 'pill style', (i ? '→ ' : '') + name)));
        if (!lick.played) marks.appendChild(el('span', 'pill unplayed', 'Not yet played'));
        slot.appendChild(head);
        slot.appendChild(el('p', '', lick.use));
        if (problems.length) {
            const list = el('ul', 'problems');
            problems.forEach(p => list.appendChild(el('li', '', p)));
            slot.appendChild(list);
            return;
        }
        const pre = el('pre', 'tab'), row = el('div', 'btns'), play = el('button', 'btn', '▶ Play');
        // The drawing is a picture to a screen reader, which would otherwise read out every dash.
        pre.setAttribute('role', 'img');
        pre.setAttribute('aria-label', 'Tab. ' + T.say(lick));
        play.type = 'button';
        play.setAttribute('aria-label', 'Play ' + lick.title);
        play.addEventListener('click', () => { if (S.playing() === lick.id) S.stop(); else S.play(lick, () => set); });
        row.appendChild(play);
        slot.appendChild(pre);
        (lick.outside || []).forEach(o => slot.appendChild(el('p', 'small', 'Outside ' + lick.scale + ': ' + T.NAMES[o.pc] + ', ' + o.why + '.')));
        slot.appendChild(row);
        slot.appendChild(el('p', 'small', lick.played ? 'Played and checked on ' + lick.played + '.' : lick.from + (lick.ask ? ' ' + lick.ask : '')));
        tabs.push({ lick, pre, play });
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
        const inner = el('div', 'transport-in'), words = el('div', 'tempo'), read = el('p', 'tempo-read'), now = el('b'), rest = el('span', 'small');
        const row = el('div', 'transport-row'), range = el('input');
        const check = (id, text, on) => {
            const label = el('label', 'check ' + id), box = el('input');
            box.type = 'checkbox'; box.id = id; box.checked = on;
            label.appendChild(box);
            label.appendChild(document.createTextNode(' ' + text));
            row.appendChild(label);
            return box;
        };
        const show = () => {
            now.textContent = String(set.tempo);
            rest.textContent = ' · four notes to a click · ' + set.tempo * 2 + ' as written';
            range.setAttribute('aria-valuetext', set.tempo + ' clicks a minute');
        };
        bar = el('div', 'transport');
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Playback');
        range.type = 'range'; range.id = 'tempo'; range.min = '30'; range.max = '180'; range.step = '2'; range.value = String(set.tempo);
        range.setAttribute('aria-label', 'Tempo in clicks a minute, four notes to a click');
        range.addEventListener('input', () => { set.tempo = Number(range.value); show(); });
        read.appendChild(now);
        read.appendChild(document.createTextNode(' clicks a minute'));
        read.appendChild(rest);
        row.appendChild(range);
        check('loop', 'Loop', set.loop).addEventListener('change', e => { set.loop = e.target.checked; });
        check('count-in', 'Count-in', set.countIn).addEventListener('change', e => { set.countIn = e.target.checked; });
        check('follow', 'Follow', set.follow).addEventListener('change', e => { set.follow = e.target.checked; });
        halt.type = 'button';
        halt.addEventListener('click', () => S.stop());
        words.appendChild(read);
        words.appendChild(halt);
        inner.appendChild(words);
        inner.appendChild(row);
        bar.appendChild(inner);
        show();
        // First inside <main>, so the skip link and the Tab key reach the tempo before thirty Play buttons.
        document.getElementById('main').prepend(bar);
    }

    // The reader's place: the first title or row of tab to start in the upper half of the screen, or else the first thing to
    // start below its top edge, and how far down that is. A turned phone has laid the page out again before it says so, so the
    // place is noted at every scroll. A row is noted by its measure, because a turn changes the rows.
    const root = document.documentElement, top = e => e.getBoundingClientRect().top;
    const widths = () => [root, ...tabs.map(t => t.pre)].map(e => e.clientWidth).join();
    let drawnFor = '', at = 0, place = null;
    function note() {
        // Until the tabs are drawn for a new width, a scroll is the browser's own. So is one of less than two pixels.
        if (widths() !== drawnFor || Math.abs(window.scrollY - at) < 2) return;
        at = window.scrollY;
        // Only the sections on this screen and the next: the longest page has 750 things to look through.
        const near = [...document.querySelectorAll('main > :not(.transport)')]
            .filter(e => e.getBoundingClientRect().bottom > 0 && top(e) < 2 * window.innerHeight)
            .flatMap(e => [...e.querySelectorAll('h2, h3, p, li, tr, .tab span')]).filter(e => top(e) > -4);
        const e = near.find(n => /^(H|SPAN)/.test(n.tagName) && top(n) < window.innerHeight / 2) || near[0];
        const tab = e && tabs.find(t => t.pre === e.parentNode);
        // The top of the page stays the top.
        place = !e || at <= 0 ? null : {
            e, tab,
            measure: tab && [...tab.pre.children].indexOf(e) * tab.per,
            down: Math.max(top(e), 0) / window.innerHeight
        };
    }
    function keep() {
        if (!place) return;
        const { e, tab, measure, down } = place;
        window.scrollBy(0, top(tab ? tab.pre.children[Math.floor(measure / tab.per)] : e) - down * window.innerHeight);
        at = window.scrollY;
    }

    const fitBar = () => { if (bar) root.style.setProperty('--bar', bar.offsetHeight + 'px'); };

    // The light. While a tab plays, the count in play is lit and its measure tinted: two boxes under the text of the row they are in.
    // They are measured from that row each time, because lines of type do not come out quite as tall as the stylesheet says.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)'), tint = el('i', 'lit'), light = el('i', 'lit count');
    let lit = null, shown = null, inPlay = null, along = true, asked = 0;
    const low = () => window.innerHeight - bar.offsetHeight;
    const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < low(); };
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
        const r = row.getBoundingClientRect();
        if (r.top >= 0 && next.getBoundingClientRect().bottom <= low()) return;
        window.scrollBy({ top: Math.max(r.top - 12, r.bottom - low()), behavior: inView(row) && !calm.matches ? 'smooth' : 'instant' });
    }
    function step() {
        asked = requestAnimationFrame(step);
        // The count that is heard, from 0. Below that the tab is still being counted in, and an outline waits where it will start.
        const now = Math.floor(S.at() / 2);
        if (now === shown) return;
        shown = now;
        const spot = T.spot(lit.lick, lit.per, 2 * Math.max(now, 0));
        // After the last count its note still rings.
        light.hidden = !spot;
        tint.hidden = !spot || now < 0;
        if (!spot) return;
        const rows = lit.pre.querySelectorAll('span'), row = rows[spot.row];
        light.classList.toggle('wait', now < 0);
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

    // As many measures to a row as the measured width holds: four, two, one, or half of one.
    function drawAll() {
        note();
        tabs.forEach(t => {
            const probe = el('span', '', '0'.repeat(50));
            t.pre.textContent = '';
            t.pre.appendChild(probe);
            const each = probe.getBoundingClientRect().width / 50;
            t.per = T.rows(t.lick, Math.floor(t.pre.clientWidth / each + 0.01));
            t.pre.textContent = '';
            // Each row is an element of its own, so that its place on the screen can be measured.
            T.draw(t.lick, t.per).split('\n\n').forEach((row, i) => t.pre.append(i ? '\n\n' : '', el('span', '', row)));
            t.pre.dataset.rows = t.per;
        });
        drawnFor = widths();
        fitBar();
        keep();
        // The light went with the old rows: the next frame puts it in the new ones.
        shown = null;
    }

    drawAll();
    // Again once the font is in, because the fallback's characters may be a different width.
    const ready = () => { drawAll(); document.documentElement.dataset.ready = '1'; };
    document.fonts.load('15px "JetBrains Mono"').then(ready, ready);
    // When only the height changes, as when a phone's address bar slides away, the tabs stay as they are.
    window.addEventListener('resize', () => { if (widths() === drawnFor) fitBar(); else drawAll(); });
    window.addEventListener('scroll', note);
    // A reader who scrolls away from the light is left alone until they scroll back to it. When the page moves itself, the light is in view all the way.
    window.addEventListener('scroll', () => { if (inPlay && inPlay.isConnected) along = inView(inPlay); });
    // A hidden tab slows its timers, and a loop would bunch up: stop instead.
    document.addEventListener('visibilitychange', () => { if (document.hidden) S.stop(); });
})();
