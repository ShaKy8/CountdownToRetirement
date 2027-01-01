/*
 * The practice page. It shows what ../lib/marks.js makes of the marks each
 * time it is looked at, and keeps nothing itself. Every word goes in as text.
 */
(function () {
    'use strict';

    const M = window.BanjoMarks, K = window.BanjoMine, $ = id => document.getElementById(id);
    const STYLES = { scruggs: 'Scruggs', 'single-string': 'Single-string', melodic: 'Melodic' };
    const tabs = window.BanjoSets.flatMap(s => s.licks.map(lick => ({ lick, page: s.page, url: s.url + '#lick-' + lick.id })));
    const el = (tag, text, cls) => {
        const e = document.createElement(tag);
        if (text) e.textContent = text;
        if (cls) e.className = cls;
        return e;
    };
    const link = (t, text) => { const a = el('a', text); a.href = t.url; return a; };
    const head = (text, scope) => { const th = el('th', text); th.scope = scope; return th; };
    function list(found) {
        const ul = el('ul', '', 'todo');
        ul.append(...found.map(t => {
            const li = el('li'), m = t.mark, styles = [...new Set([].concat(t.lick.style))].map(s => STYLES[s]).join(', ');
            li.append(link(t, t.lick.title), el('span', [styles, m.best && 'best ' + m.best, m.last && M.ago(m.last, K.today())].filter(Boolean).join(' · '), 'small'));
            return li;
        }));
        return ul;
    }
    const fill = (id, found, none) => $(id).replaceChildren(...(found.length ? found : [el('p', none, 'small')]));

    function draw() {
        const s = M.summary(tabs, K.load(), Object.keys(STYLES));
        // With a page's tabs missing every count here would be too low, and would not look it.
        const short = window.BanjoSets.length < document.querySelectorAll('script[src*="licks.js"]').length;
        $('trouble').textContent = short ? 'Some of the tabs did not load, so these lists and counts are not complete. Load the page again.' : K.lost();
        $('total').textContent = 'You have played ' + s.played + ' of ' + s.total + ' tabs and mastered ' + s.mastered.length + '.';
        fill('working', s.working.length ? [list(s.working)] : [], 'Nothing yet. When you have played a tab cleanly, press “Clean at” under it.');
        fill('favorites', s.favorites.map(([name, found]) => { const box = el('div'); box.append(el('h3', name), list(found)); return box; }), 'None yet. Press the star under a tab.');
        fill('mastered', s.mastered.length ? [list(s.mastered)] : [], 'None yet. Tick “Mastered” under a tab when you say it is.');
        const top = el('tr'), thead = el('thead'), body = el('tbody');
        top.append(head('Place', 'col'), ...Object.values(STYLES).map(name => head(name, 'col')));
        thead.append(top);
        body.append(...s.table.map(([name, cells]) => {
            const tr = el('tr');
            tr.append(head(name, 'row'), ...cells.map(c => {
                const td = el('td'), words = c.of ? c.mastered + ' of ' + c.of : '–';
                td.append(c.next ? link(c.next, words) : words);
                return td;
            }));
            return tr;
        }));
        $('places').replaceChildren(thead, body);
    }
    draw();
    K.onReturn(draw);
})();
