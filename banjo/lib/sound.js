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
 */
(function (root) {
    'use strict';

    const T = root.BanjoTab, P = root.BanjoPluck;

    // Broad peaks standing in for a banjo head, as [Hz, Q, gain]. Set by ear, not measured from an instrument.
    const HEAD = [[420, 3, 0.9], [760, 4, 0.7], [1350, 4, 0.5], [2700, 3, 0.6]];
    const LEVEL = 1.6;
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
    function buffer(c, midi) {
        const key = midi + ':' + c.sampleRate;
        if (!made.has(key)) {
            const s = P.string(c.sampleRate, midi, P.STRING);
            const b = c.createBuffer(1, s.data.length, c.sampleRate);
            b.getChannelData(0).set(s.data);
            made.set(key, { b, tune: s.tune });
        }
        return made.get(key);
    }

    /** One picked note, ringing. bend(midi, at, glide) moves its pitch, stop(at) ends it. */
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
            stop(at) { out.gain.setValueAtTime(LEVEL, at); out.gain.linearRampToValueAtTime(0, at + 0.005); src.stop(at + 0.02); }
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

    /**
     * Put one pass of a lick on the clock, `six` seconds to a sixteenth.
     * `open` holds the note ringing on each string, and carries over to the
     * next pass so a loop cuts a string the same way the lick itself does.
     */
    function schedule(ch, lick, t0, six, open) {
        T.voices(lick).forEach(n => {
            const t = t0 + n.t * six;
            if (open[n.s]) open[n.s].stop(t);
            const ringing = open[n.s] = pluck(ch, n.midi, t);
            pick(ch, t);
            let was = n.t;
            n.bends.forEach(b => {
                // A slide spends most of its note getting there and arrives on time.
                ringing.bend(b.midi, t0 + b.t * six, b.kind === 's' ? Math.min(0.08, (b.t - was) * six * 0.7) : 0);
                was = b.t;
            });
        });
    }

    function tick(ch, t, first) {
        const o = ch.c.createOscillator(), g = ch.c.createGain();
        o.frequency.value = first ? 1760 : 1320;
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        o.connect(g); g.connect(ch.master); o.start(t); o.stop(t + 0.05);
    }

    /**
     * Play a lick. get() returns { tempo, loop, countIn } and is asked again
     * before every pass, so a change of tempo is heard on the next time round.
     * tempo is clicks a minute, four notes to a click.
     */
    function play(lick, get) {
        stop();
        const c = ensure();
        if (!c) return false;
        const ch = chain(c), s = sess = { lick, ch, open: {}, timer: 0, passes: [] };
        const r = T.read(lick), CLICK = clickOf(r.measure), span = r.measures * r.measure, first = Math.min(...T.voices(lick).map(n => n.t));
        notify();
        let t0 = c.currentTime + 0.08;
        if (get().countIn) {
            // Two measures of clicks: four of them, or six where a measure has three beats.
            const click = CLICK * T.sixteenth(get().tempo), clicks = 2 * r.measure / CLICK;
            for (let i = 0; i < clicks; i++) tick(ch, t0 + i * click, i === 0);
            t0 += clicks * click;
            // A pickup comes in part-way through its measure: keep clicking up to its first note, so the ear knows where count 1 was.
            for (let at = 0; at < first; at += CLICK) tick(ch, t0 + at * T.sixteenth(get().tempo), at === 0);
        }
        const pass = start => {
            const o = get(), six = T.sixteenth(o.tempo), end = start + span * six;
            schedule(ch, lick, start, six, s.open);
            // This pass goes on the clock while the one before it still sounds, and may have another tempo: at() needs both.
            s.passes = s.passes.slice(-1).concat({ start, six });
            s.timer = setTimeout(() => {
                if (sess !== s) return;
                // A late timer must not schedule into the past: the notes would all sound at once.
                if (get().loop) pass(Math.max(end, c.currentTime + 0.03));
                else s.timer = setTimeout(() => { if (sess === s) stop(); }, Math.max(0, (end + 1.5 - c.currentTime) * 1000));
            }, Math.max(0, (end - c.currentTime - 0.2) * 1000));
        };
        pass(t0);
        return true;
    }

    function stop() {
        if (!sess) return;
        const s = sess;
        sess = null;
        clearTimeout(s.timer);
        try { s.ch.master.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (e) { /* already closed */ }
        setTimeout(() => { try { s.ch.master.disconnect(); } catch (e) { /* gone */ } }, 300);
        notify();
    }

    /** What is heard now, in sixteenths from the start of the lick: below zero while it is counted in, null when nothing plays. */
    function at() {
        if (!sess) return null;
        // The clock runs ahead of the ear by the time a speaker, or a pair of wireless headphones, takes to sound.
        const now = ctx.currentTime - (ctx.outputLatency || 0), begun = sess.passes.filter(p => p.start <= now), p = begun.pop() || sess.passes[0];
        return (now - p.start) / p.six;
    }

    /** One pass of a lick as samples, with no speaker and no gesture: what the browser check measures. */
    function render(lick, tempo) {
        const OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext;
        const rate = 48000, six = T.sixteenth(tempo), t0 = 0.05;
        const r = T.read(lick), c = new OAC(1, Math.ceil((t0 + r.measures * r.measure * six + 1.5) * rate), rate);
        schedule(chain(c), lick, t0, six, {});
        return c.startRendering().then(b => ({ data: b.getChannelData(0), rate, t0, six }));
    }

    root.BanjoSound = {
        play, stop, render, at,
        playing: () => (sess ? sess.lick.id : null),
        // Read-only: lets a check tell a running clock from one the browser never started.
        clock: () => (ctx ? { state: ctx.state, time: ctx.currentTime } : null),
        onChange: fn => listeners.push(fn)
    };
})(window);
