/*
 * The banjo's sound, on Web Audio. Synthesised, never sampled, like the guitar
 * tools. The AudioContext is made on the first Play press, the gesture
 * browsers require before sound.
 *
 * What keeps it from sounding like a music box is that a string rings until it
 * is picked again. Each string has one voice: a new note on a string ends the
 * old one, and a slide, hammer-on or pull-off moves the pitch of the note that
 * is already ringing instead of plucking a new one.
 *
 * The recipe is the one Kyle chose from four candidates: the modelled string
 * in pluck.js, through a few broad resonances standing in for the banjo's
 * head, with a short burst of noise for the pick.
 *
 * A tab may have a band under it, as the jam on the blues page has: `band` is
 * a list of { t, midi, part, late }, a bass and a chop that go by its counts.
 */
(function (root) {
    'use strict';

    const T = root.BanjoTab, P = root.BanjoPluck;

    // Broad peaks standing in for a banjo head, as [Hz, Q, gain]. Set by ear, not measured from an instrument.
    const HEAD = [[420, 3, 0.9], [760, 4, 0.7], [1350, 4, 0.5], [2700, 3, 0.6]];
    const LEVEL = 1.6;
    // The band beside it, set so that it is still there on a phone's speaker, which plays next to nothing of a bass string's lowest tone.
    const BAND = { bass: 0.55, chop: 0.45, up: 0.2 };
    // How long a stopped stroke sounds before the fingers lift, in seconds: a chop is as short at any speed.
    const CUT = 0.11;
    // How far ahead of the ear the notes go on the clock, in seconds. A change of speed is heard after this long at most, and a page
    // held up for less than this leaves no gap in the music.
    const AHEAD = 0.2;
    // Four notes to a click: a click every half measure, on counts 1 and 3.
    // A measure of three beats has no half, so there the click is on every beat.
    const clickOf = measure => (measure === T.MEASURE ? measure / 2 : measure / 3);

    let ctx = null, sess = null;
    const listeners = [];
    const notify = () => listeners.forEach(fn => { try { fn(sess ? sess.lick.id : null); } catch (e) { /* a page's handler must not stop the sound */ } });
    const ratio = semitones => Math.pow(2, semitones / 12);

    function ensure() {
        if (!ctx) {
            const AC = root.AudioContext || root.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    /** The fixed part of the graph, for a live context or an offline one. */
    function chain(c) {
        const master = c.createGain(), comp = c.createDynamicsCompressor();
        master.gain.value = 0.5;
        master.connect(comp); comp.connect(c.destination);
        const head = c.createGain(), low = c.createBiquadFilter(), dry = c.createGain();
        low.type = 'highpass'; low.frequency.value = 140;     // a banjo has nothing under its lowest string
        low.connect(master);
        dry.gain.value = 0.4; head.connect(dry); dry.connect(low);
        HEAD.forEach(([hz, q, gain]) => {
            const f = c.createBiquadFilter(), g = c.createGain();
            f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q; g.gain.value = gain;
            head.connect(f); f.connect(g); g.connect(low);
        });
        return { c, master, head };
    }

    const made = new Map();
    function buffer(c, midi, part = '') {
        // There is nothing in the bass above 2600 Hz, so half the rate holds all of it and takes half the time to make.
        const rate = part === 'bass' ? Math.max(22050, c.sampleRate / 2) : c.sampleRate, key = part + midi + ':' + rate;
        if (!made.has(key)) {
            const s = part === 'bass' ? P.bass(rate, midi) : P.string(rate, midi, part ? P.DAMPED[part] : P.STRING);
            const b = c.createBuffer(1, s.data.length, rate);
            b.getChannelData(0).set(s.data);
            made.set(key, { b, tune: s.tune });
        }
        return made.get(key);
    }

    /** One note of the band. The bass is one string's worth of sound: a new note on it ends the old one. */
    function strike(ch, m, midi, t) {
        const c = ch.c, b = buffer(c, midi, m.part), src = c.createBufferSource(), out = c.createGain(), at = t + (m.late || 0);
        src.buffer = b.b;
        src.playbackRate.value = b.tune;
        out.gain.setValueAtTime(BAND[m.part], at);
        src.connect(out); out.connect(ch.master); src.start(at);
        if (m.part !== 'bass') return;
        if (ch.bass) ch.bass.gain.setTargetAtTime(0, at, 0.02);
        ch.bass = out;
    }

    /** One picked note, ringing. bend(midi, at, glide) moves its pitch, stop(at) ends it, hush(at) is the fingers lifting off it. */
    function pluck(ch, midi, t) {
        const c = ch.c, m = buffer(c, midi), src = c.createBufferSource(), out = c.createGain();
        src.buffer = m.b;
        src.playbackRate.setValueAtTime(m.tune, t);
        out.gain.setValueAtTime(LEVEL, t);
        src.connect(out); out.connect(ch.head); src.start(t);
        let now = midi;
        return {
            // At once for a hammer-on or pull-off, gliding in for a slide.
            bend(to, at, glide) {
                const from = m.tune * ratio(now - midi), rate = m.tune * ratio(to - midi);
                if (glide) { src.playbackRate.setValueAtTime(from, at - glide); src.playbackRate.exponentialRampToValueAtTime(rate, at); }
                else src.playbackRate.setValueAtTime(rate, at);
                now = to;
            },
            // Five milliseconds, not zero: cutting a ringing string dead makes a click of its own.
            stop(at) { out.gain.setValueAtTime(LEVEL, at); out.gain.linearRampToValueAtTime(0, at + 0.005); src.stop(at + 0.02); },
            hush(at) { out.gain.setTargetAtTime(0, at, 0.015); src.stop(at + 0.12); }
        };
    }

    /** The pick against the string: twelve milliseconds of noise, which Karplus-Strong alone leaves out. */
    function pick(ch, t) {
        const c = ch.c;
        if (!ch.noise) {
            ch.noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.02), c.sampleRate);
            const d = ch.noise.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = ch.noise;
        f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8;
        g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.012);
        s.connect(f); f.connect(g); g.connect(ch.head); s.start(t); s.stop(t + 0.02);
    }

    /** A lick as what happens in it, in order: a string picked, or the note ringing on it moved, by a slur from the note at `was`. The band's notes go in with them. */
    const moves = lick => T.voices(lick).flatMap(n => [{ t: n.t, s: n.s, midi: n.midi, cut: n.cut }].concat(
        n.bends.map((b, i) => ({ t: b.t, s: n.s, midi: b.midi, was: i ? n.bends[i - 1].t : n.t, slide: b.kind === 's' })))).concat(lick.band || []).sort((x, y) => x.t - y.t);

    /**
     * Put one of them on the clock at `t`, with `six` seconds to a sixteenth. `open` holds the note ringing on each string, and carries
     * over from one time round to the next, so a loop cuts a string the same way the lick itself does. A slur has no note to move where a
     * loop of some measures starts, where the banjo sat the note before it out, or where the tab has just been changed: that one is
     * picked. `o` is what get() gives, and `silent` leaves the banjo out.
     */
    function put(ch, m, t, six, open, o, silent) {
        // A capo takes every string up by as much. The band goes the shorter way to the new key, so that its bass stays a bass.
        const up = o.up || 0;
        if (m.part) { if (o.band !== false) strike(ch, m, m.midi + (up > 5 ? up - 12 : up), t); return; }
        if (silent) { delete open[m.s]; return; }
        const on = open[m.s];
        if (on && on.last === m.was) {
            // A slide spends most of its note getting there and arrives on time.
            on.bend(m.midi + on.up, t, m.slide ? Math.min(0.08, (m.t - m.was) * six * 0.7) : 0);
            on.last = m.t;
            return;
        }
        if (on) on.stop(t);
        open[m.s] = Object.assign(pluck(ch, m.midi + up, t), { up, last: m.t });
        pick(ch, t);
        // The hand holds a chord, so all of it stops when the fingers lift.
        if (m.cut) Object.keys(open).forEach(s => { open[s].hush(t + CUT); delete open[s]; });
    }

    function tick(ch, t, first) {
        const o = ch.c.createOscillator(), g = ch.c.createGain();
        o.frequency.value = first ? 1760 : 1320;
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        o.connect(g); g.connect(ch.master); o.start(t); o.stop(t + 0.05);
    }

    /** Where in the tab a run is at `when`, as it is written: a swung beat goes by unevenly. */
    const place = (run, when) => T.unswing(T.swing(run.at, run.swing) + (when - run.when) / run.six, run.swing);

    /**
     * Play a lick. get() returns { tempo, loop, part, countIn }. It is asked again all the way through, so a change is heard on the next
     * note. tempo is clicks a minute, four notes to a click. part is the first and the last measure of a loop, counted from 0: without
     * one, the loop is the whole lick. When it changes, the music goes on if it is in the new one, and otherwise starts again there.
     *
     * It may also give swing, as T.swing() takes it, and up, the capo's fret. For a tab with a band there are three more: band and banjo,
     * where false leaves one out, and trade, where every second time round is the listener's and the banjo sits it out.
     *
     * Two more bring it to an end with Loop on, and set the chosen measures aside: last, where this time round is the last and the banjo
     * has its last two measures whoever's turn it is, and again, where it goes round once more, Loop or not, until last is given.
     */
    function play(lick, get) {
        stop();
        const c = ensure();
        if (!c) return false;
        const s = sess = { lick, get, ch: chain(c), timer: 0, runs: [] }, open = {};
        const { measure, measures } = T.read(lick), CLICK = clickOf(measure);
        // From where to where it plays, in sixteenths.
        const looped = () => { const o = get(); return o.loop && !o.last && !o.again && o.part; };
        const span = () => { const [first, last] = looped() || [0, measures - 1]; return [first * measure, (last + 1) * measure]; };
        notify();
        const [start, end] = span();
        let all = moves(lick), from = start, todo = all.filter(m => m.t >= from), done = c.currentTime + 0.08, run, yours = false;
        // A run is a stretch at one speed: place `at` sounds at `when`, and before `start` the lick is still being counted in. Up to a
        // second of them is kept, because the ear is behind the clock.
        const pace = () => ({ six: T.sixteenth(get().tempo), swing: get().swing || 1 });
        const begin = (when, at, startsAt) => {
            run = { when, at, ...pace(), start: startsAt, yours };
            s.runs = s.runs.filter((x, i, runs) => i === runs.length - 1 || runs[i + 1].when > c.currentTime - 1).concat(run);
        };
        const due = t => run.when + (T.swing(t, run.swing) - T.swing(run.at, run.swing)) * run.six;
        // Whether place `t` of a run is the listener's.
        s.theirs = (x, t) => Boolean(lick.band && get().trade && x.yours && !(get().last && t >= (measures - 2) * measure));
        const silent = m => Boolean(lick.band) && (get().banjo === false || s.theirs(run, m.t));
        // The tab has been written afresh. What is on the clock stays there, and the rest of the count-in goes on.
        s.reread = () => {
            all = moves(lick);
            todo = todo.filter(m => m.click).concat(all.filter(m => m.t >= from && due(m.t) >= done));
        };
        const counted = get().countIn ? 2 * measure : 0;
        if (counted) {
            // Two measures of clicks: four of them, or six where a measure has three beats. A pickup comes in part-way through its
            // measure: they go on up to its first note, so the ear knows where count 1 was.
            const first = Math.min(end, ...todo.slice(0, 1).map(m => m.t)), clicks = [];
            for (let t = start - counted; t < first; t += CLICK) clicks.push({ t, click: true, high: t === start || t === start - counted });
            todo = clicks.concat(todo);
        }
        begin(done, start - counted, start);
        const step = s.step = (by = AHEAD) => {
            clearTimeout(s.timer);
            // All up to `done` is on the clock, and that is as far as place `here`.
            const now = c.currentTime, until = now + by, here = place(run, done), [first, last] = span(), next = pace();
            // A hundredth of a sixteenth is left for rounding.
            if (looped() && (here < run.start ? run.start !== first : here < first - 0.01 || here > last + 0.01)) { play(lick, get); return; }
            // A new speed holds from there, but not once the tab is over: it would move the end, and the last note rings for as long at any
            // speed. The old one does when the page was held up for longer than that: put into the past, the notes would all sound at once.
            if ((here < last && (next.six !== run.six || next.swing !== run.swing)) || done < now) begin(Math.max(done, now + 0.03), here, run.start);
            for (;;) {
                const m = todo[0], more = m && m.t < last;
                if (due(more ? m.t : last) >= until) break;
                if (more) {
                    todo.shift();
                    if (m.click) tick(s.ch, due(m.t), m.high); else put(s.ch, m, due(m.t), run.six, open, get(), silent(m));
                } else if ((get().loop || get().again) && !get().last) {
                    from = first;
                    todo = all.filter(x => x.t >= from);
                    // Trading put on part-way leaves the turn in hand to the banjo.
                    yours = Boolean(get().trade) && !yours;
                    // Without a gap, unless Loop was put on while the last note rang.
                    begin(Math.max(due(last), done), from, 0);
                } else {
                    // The last note rings for a second and a half, and Loop may still be put on.
                    if (now >= due(last) + 1.5) { stop(); return; }
                    break;
                }
            }
            done = Math.max(done, until);
            s.timer = setTimeout(step, 30);
        };
        step();
        return true;
    }

    /** Put a second of notes on the clock now, for a page that is about to be busy: on a slow phone, drawing every tab again takes half of one. */
    const ahead = () => { if (sess) sess.step(1); };

    /** The lick in play has been written afresh. */
    const reread = () => { if (sess) sess.reread(); };

    function stop() {
        if (!sess) return;
        const s = sess;
        sess = null;
        clearTimeout(s.timer);
        try { s.ch.master.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (e) { /* already closed */ }
        setTimeout(() => { try { s.ch.master.disconnect(); } catch (e) { /* gone */ } }, 300);
        notify();
    }

    // The clock runs ahead of the ear by the time a speaker, or a pair of wireless headphones, takes to sound.
    const heard = () => ctx.currentTime - (ctx.outputLatency || 0);
    const inEar = () => sess.runs.filter(x => x.when <= heard()).pop() || sess.runs[0];

    /** What is heard now, in sixteenths from the start of the lick: below zero while it is counted in, null when nothing plays. */
    function at() {
        if (!sess) return null;
        const run = inEar(), t = place(run, heard());
        return t < run.start ? t - run.start : t;
    }

    /** While choruses are traded, whether the one that is heard now is the listener's. */
    const yours = () => Boolean(sess && sess.theirs(inEar(), at()));

    /** One pass of a lick as samples, with no speaker and no gesture: what the browser check measures. `o` is what get() may also give. */
    function render(lick, tempo, o = {}) {
        const OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext;
        const rate = 48000, six = T.sixteenth(tempo), t0 = 0.05;
        const r = T.read(lick), c = new OAC(1, Math.ceil((t0 + r.measures * r.measure * six + 1.5) * rate), rate);
        const ch = chain(c), open = {};
        moves(lick).forEach(m => put(ch, m, t0 + T.swing(m.t, o.swing || 1) * six, six, open, o, Boolean(lick.band) && o.banjo === false));
        return c.startRendering().then(b => ({ data: b.getChannelData(0), rate, t0, six }));
    }

    root.BanjoSound = {
        play, stop, ahead, reread, render, at, yours,
        playing: () => (sess ? sess.lick.id : null),
        // Read-only: lets a check tell a running clock from one the browser never started.
        clock: () => (ctx ? { state: ctx.state, time: ctx.currentTime } : null),
        onChange: fn => listeners.push(fn)
    };
})(window);
