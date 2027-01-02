/*
 * The blues page's jam card: the form, the key, the ready-made choruses, the
 * six menus, the four switches and the last time round, and the chart of the twelve bars that is
 * lit as the jam plays. What goes in the bars is worked out by ./jam.js, and
 * ../lib/page.js draws the tab and plays it.
 *
 * It loads before page.js. The jam is one more tab on the page, made of the
 * others, so it has to be there when page.js looks for them.
 */
(function () {
    'use strict';

    const J = window.BanjoJam, S = window.BanjoSound, LICKS = window.BanjoLicks.slice(), $ = id => document.getElementById(id);
    const el = (tag, text, cls) => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        if (cls) e.className = cls;
        return e;
    };
    const presets = [...document.querySelectorAll('[data-preset]')], go = $('go'), chart = $('chart'), turn = $('turn');
    // The two vamps and the ending in E are in that key as they are written.
    const inE = l => l.scale === 'E7, A7 and B7';
    const COLOUR = { 4: 'four', 5: 'five', '6m': 'six' };

    // What is chosen, and the chorus it makes. `set` is what the player reads, and page.js brings it.
    let now = { form: 'plain', key: 'G', parts: J.preset(LICKS, 'plain', 'answer') }, set = {};
    // The ending that is in bars 11 and 12 the last time round, or null, and the one before it. In E there is none: these are the four in G, and they have open strings.
    let ending = null, before = null;
    const ENDINGS = LICKS.filter(l => l.job === 'ending' && !inE(l)), last = $('last');
    const make = to => { const c = J.chorus(LICKS, to.form, to.parts, to.key); return ending ? J.ended(LICKS, c, ending) : c; };
    const jam = Object.assign({
        id: 'blues-jam', title: 'Your chorus', played: '', joined: true,
        use: 'The twelve bars as they are chosen above. Where there is an x, the strings are stopped, so the chord ends short.',
        from: 'Each pattern and lick in it is also further down this page, with the day it was checked on a banjo. Where two of them meet is checked by this page\'s rules, and not on a banjo.'
    }, make(now));
    window.BanjoLicks.push(jam);
    $('jam-tab').dataset.lick = jam.id;

    Object.entries(J.FORMS).forEach(([id, form]) => $('form').append(new Option(form.name, id)));
    $('ending').append(new Option('Any of the ' + ['none', 'one', 'two', 'three', 'four', 'five', 'six'][ENDINGS.length], ''), ...ENDINGS.map(l => new Option(l.title, l.id)));
    Object.keys(J.KEYS).forEach(key => $('key').append(new Option(key)));
    const menus = [0, 1, 2, 3, 4, 5].map(k => {
        const label = el('label', '', 'ctl'), box = el('select');
        // A browser that filled it in again after a reload would show a choice that is not in the tab.
        box.autocomplete = 'off';
        box.addEventListener('change', () => choose({ parts: now.parts.map((id, i) => (i === k ? box.value : id)) }, box));
        label.append(el('span', 'Bars ' + (2 * k + 1) + ' and ' + (2 * k + 2)), box);
        $('places').append(label);
        return box;
    });

    function choose(what, pressed) {
        if (what.key === 'E') off();
        const to = Object.assign({}, now, what), top = () => pressed.getBoundingClientRect().top, was = top();
        // A tab that breaks a rule is refused, and then the menus go back to the one that is there.
        if (window.BanjoPage.change(jam, make(to))) now = to;
        show();
        // On a phone the chart is a line taller with some choices than with others, and what was pressed under it must not move for that.
        window.scrollBy(0, top() - was);
    }
    // The last time round. An ending can be put in until half a bar before bar 11, because the notes go on the clock a fifth of a second ahead.
    // After that the jam goes round once more, and the time after is the last. `set.last` and `set.again` tell the player which it is.
    const LATE = 10 * 16 - 8;
    function bring() {
        const left = ENDINGS.filter(l => l !== before);
        ending = before = ENDINGS.find(l => l.id === $('ending').value) || left[Math.floor(Math.random() * left.length)];
        Object.assign(set, { last: true, again: false });
        choose({}, last);
    }
    function off() { ending = null; Object.assign(set, { last: false, again: false }); last.setAttribute('aria-pressed', 'false'); }
    last.addEventListener('click', () => {
        const at = S.at();
        // Pressed again it is called off, until the ending has begun.
        if (set.last || set.again) { if (set.again || at < LATE) { off(); choose({}, last); } return; }
        last.setAttribute('aria-pressed', 'true');
        if (at < LATE) bring(); else { set.again = true; shown = null; }
    });
    $('ending').addEventListener('change', () => { if (set.last && S.at() < LATE) bring(); });
    $('form').addEventListener('change', e => choose({ form: e.target.value, parts: J.fit(LICKS, e.target.value, now.parts) }, e.target));
    $('key').addEventListener('change', e => choose({ key: e.target.value }, e.target));
    presets.forEach(b => b.addEventListener('click', () => choose({ parts: J.preset(LICKS, now.form, b.dataset.preset) }, b)));
    $('surprise').addEventListener('click', e => choose({ parts: J.surprise(LICKS, now.form, Math.random) }, e.target));
    go.addEventListener('click', () => document.querySelector('#lick-' + jam.id + ' .btns > .btn').click());

    // The capo is on for every tab but those in E, which are played without one.
    const tune = () => { set.up = LICKS.some(l => inE(l) && l.id === S.playing()) ? 0 : J.capo(now.key); };

    function fill(box, k) {
        const groups = new Map();
        J.menu(LICKS, now.form, k).forEach(o => {
            const name = o.back ? 'Behind the singer' : presets.find(b => b.dataset.preset === o.style).textContent;
            if (!groups.has(name)) groups.set(name, Object.assign(el('optgroup'), { label: name }));
            groups.get(name).append(new Option(o.title, o.id));
        });
        box.replaceChildren(...groups.values());
        box.dataset.form = now.form;
    }
    // A screen reader may speak these two lines each time they are written, so the same words are not written again.
    const say = (line, words) => { if (line.textContent !== words) line.textContent = words; };
    function show() {
        const { form, key, parts } = now, real = J.FORMS[form], e = key === 'E';
        last.disabled = e || S.playing() !== jam.id;
        $('ending').disabled = e;
        $('form').value = form;
        $('key').value = key;
        say($('set-up'), J.setUp(key));
        $('chart-name').textContent = 'Key of ' + key + ' · ' + real.name.split(':')[0];
        menus.forEach((box, k) => {
            // Only for another form: a phone may still be putting away the list that was just used.
            if (box.dataset.form !== form) fill(box, k);
            box.value = parts[k];
        });
        presets.forEach(b => {
            const on = !e && String(J.preset(LICKS, form, b.dataset.preset)) === String(parts);
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
        });
        // In E there is one thing to play, and the sentence under the key says why.
        [...menus, ...presets, $('surprise')].forEach(b => { b.disabled = e; });
        chart.replaceChildren(...(set.last ? jam : real).chords.map((bar, i) => {
            const chords = [].concat(bar), numbers = chords.map(c => J.NUMBER[c]), box = el('li', '', COLOUR[numbers[numbers.length - 1]]);
            box.append(el('b', numbers.join(' ')), ' ', el('span', chords.map(c => J.inKey(c, key)).join(' ')));
            if (jam.lead) box.append(' ', el('em', jam.lead[i] ? 'banjo' : 'singer'));
            return box;
        }));
        shown = null;
        tune();
    }

    // The chart while the jam plays: the bar that is heard, how far into it, and the one that comes next.
    let shown = null, asked = 0;
    function step() {
        asked = requestAnimationFrame(step);
        const beat = Math.floor(S.at() / 4);
        if (beat === shown) return;
        // It has come round, so this is the last time. Not only on its first beat: a page that is out of sight gets no frames.
        if (set.again && 4 * beat < LATE) { bring(); return; }
        shown = beat;
        const [first, end] = (!set.last && !set.again && set.part) || [0, 11], bar = Math.floor(beat / 4), next = beat < 0 || (bar === end && set.loop && !set.last) ? first : bar + 1;
        [...chart.children].forEach((box, i) => {
            box.classList.toggle('now', i === bar);
            // Marked all through the count-in, and one beat before the change.
            box.classList.toggle('next', i === next && (beat < 0 || beat % 4 === 3));
            box.style.setProperty('--beat', beat % 4 + 1);
        });
        say(turn, set.again ? 'One more first' : set.last ? (S.yours() ? 'Yours, then out' : bar < 10 ? 'Ending at bar 11' : 'The ending') : !set.trade ? '' : S.yours() ? 'Your turn' : 'The banjo’s turn');
    }
    S.onChange(id => {
        const on = id === jam.id;
        tune();
        cancelAnimationFrame(asked);
        go.textContent = on ? '■ Stop' : '▶ Play';
        go.setAttribute('aria-label', on ? 'Stop the jam' : 'Play the jam');
        last.disabled = !on || now.key === 'E';
        // It has stopped, so the chorus that was chosen is there again.
        if (!on && (set.last || set.again)) { off(); choose({}, last); }
        shown = null;
        if (on) asked = requestAnimationFrame(step);
        else {
            turn.textContent = '';
            [...chart.children].forEach(box => box.classList.remove('now', 'next'));
        }
    });

    // The four switches, and every Loop on the page after page.js has heard it.
    const flip = (id, on) => { set[id] = $(id).checked = on; };
    document.addEventListener('change', ({ target: { id, checked } }) => {
        if (id === 'shuffle') set.swing = checked ? 2 : 1;
        if (['band', 'banjo', 'trade'].includes(id)) set[id] = checked;
        // Trading takes a banjo to trade with, and a tab that goes round.
        if (id === 'trade' && checked) {
            flip('banjo', true);
            if (!set.loop) $('loop').click();
        } else if (set.trade && !(set.banjo && set.loop)) flip('trade', false);
        shown = null;
    });

    show();
    // The chart is not as tall with every choice, screen and type, and what takes the focus has to stop under it.
    new ResizeObserver(([{ target }]) => target.parentElement.style.setProperty('--chart', target.offsetHeight + 'px')).observe(chart.parentElement);
    document.addEventListener('DOMContentLoaded', () => {
        set = Object.assign(window.BanjoPage.set, { swing: 2, up: 0, band: true, banjo: true, trade: false });
        // A jam goes round.
        $('loop').click();
    });
})();
