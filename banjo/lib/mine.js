/*
 * The reader's own marks on a page: Favorite, "Clean at" and Mastered under
 * every tab, and the one place that reads and writes them in the browser.
 * The rules are in ./marks.js.
 *
 * It loads after page.js, which draws the tabs. The practice page has none,
 * and takes only window.BanjoMine from here.
 */
(function () {
    'use strict';

    const M = window.BanjoMarks, KEY = 'banjo.v1';
    // `held` is for a browser that refuses storage: the marks then last as long as the page, and the page says so.
    let held = {}, keeps = true;
    function load() {
        try { held = M.parse(localStorage.getItem(KEY)); } catch { keeps = false; }
        return held;
    }
    // Read again before each change, because another tab of the browser may have written since.
    function save(make) {
        held = make(load());
        try { localStorage.setItem(KEY, JSON.stringify(held)); keeps = true; } catch { keeps = false; }
    }
    /** The reader's own day, not the one in Greenwich. */
    const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
    /** Call this when the marks or the day may have changed somewhere else. */
    function onReturn(tell) {
        window.addEventListener('storage', e => { if (!e.key || e.key === KEY) tell(); });
        window.addEventListener('pageshow', tell);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) tell(); });
    }
    const LOST = 'This browser is not keeping marks. They go when the page closes.';
    window.BanjoMine = { load, today, onReturn, lost: () => (keeps ? '' : LOST) };

    const page = window.BanjoPage, number = document.querySelector('.transport .speed b');
    if (!page || !number) return;
    const el = (tag, cls, text) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text) e.textContent = text;
        return e;
    };
    const button = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };
    const all = [];
    window.BanjoLicks.forEach(lick => {
        const controls = document.querySelector('#lick-' + lick.id + ' .btns');
        // A tab that broke a rule has no controls. The jam's chorus is another tab at every choice, so a mark on it would say nothing.
        if (!controls || lick.joined) return;
        const id = M.key(lick), row = el('div', 'mine'), star = button('btn star'), sign = el('span'), clean = button('btn'), master = el('label', 'check'), box = el('input');
        // Not a <p>: page.js takes those for the reader's place, and a hidden one is at the top of every screen.
        const line = el('div', 'mine-said small'), said = el('span'), undo = button('btn undo', 'Undo');
        let before = null;
        row.setAttribute('role', 'group');
        row.setAttribute('aria-label', 'My marks for ' + lick.title);
        sign.setAttribute('aria-hidden', 'true');
        star.setAttribute('aria-label', 'Favorite');
        star.append(sign, el('span', 'star-word', 'Favorite'));
        box.type = 'checkbox';
        // A browser that filled it in again after a reload would show what is not kept.
        box.autocomplete = 'off';
        master.append(box, ' Mastered');
        said.setAttribute('aria-live', 'polite');
        function tell(marks) {
            const m = M.get(marks, id), words = !keeps ? LOST : m.best ? 'Best ' + m.best + ' · last played ' + M.ago(m.last, today()) : '';
            sign.textContent = m.fav ? '★' : '☆';
            star.setAttribute('aria-pressed', String(m.fav));
            clean.textContent = 'Clean at ' + page.set.tempo;
            box.checked = m.mastered;
            // A screen reader may speak the line again each time it is written, the same words too.
            if (said.textContent !== words) said.textContent = words;
            undo.hidden = !before;
            line.hidden = !words && !before;
        }
        const press = (make, was) => { save(make); before = was || null; tell(held); };
        star.addEventListener('click', () => press(marks => M.change(marks, id, { fav: !M.get(marks, id).fav })));
        box.addEventListener('change', () => press(marks => M.change(marks, id, { mastered: box.checked })));
        clean.addEventListener('click', () => {
            const { best, last } = M.get(load(), id);
            press(marks => M.clean(marks, id, page.set.tempo, today()), { best, last });
        });
        undo.addEventListener('click', () => {
            const was = before;
            press(marks => M.change(marks, id, was));
            clean.focus({ preventScroll: true });
        });
        row.append(star, clean, master);
        line.append(said, undo);
        controls.after(row, line);
        all.push(tell);
    });
    const tellAll = () => { const marks = load(); all.forEach(tell => tell(marks)); };
    tellAll();
    // page.js writes the bar's number whenever the speed changes, wherever it was changed from.
    new MutationObserver(tellAll).observe(number, { childList: true });
    onReturn(tellAll);
})();
