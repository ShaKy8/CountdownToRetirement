/*
 * The arithmetic behind the banjo's sound: one modelled string, and the pitch
 * meter the checks point at it. Numbers only, so Node runs the same code the
 * page does. Nothing here is a recording, and nothing is random: a note is the
 * same every time, so a check can be run twice.
 */
(function (root) {
    'use strict';

    const freq = m => 440 * Math.pow(2, (m - 69) / 12);
    const cents = (hz, want) => 1200 * Math.log2(hz / want);

    // A bright, short string, picked close to the bridge. Chosen by ear from
    // four candidates (it was "sound C"): the numbers are not measurements of a banjo.
    const STRING = { seconds: 1.5, t60: 0.9, damp: 0.3, pick: 0.09, bright: 0.9 };

    /**
     * One plucked string (Karplus-Strong): a burst of noise goes round a delay
     * line one period long, losing a little on each lap through a gentle
     * low-pass. The line is a whole number of samples, so the note comes out
     * slightly off pitch: `tune` is the playback rate that puts it right.
     */
    function string(rate, midi, o) {
        const want = freq(midi);
        const n = Math.max(2, Math.round(rate / want - o.damp));
        const is = rate / (n + o.damp);                 // the low-pass adds `damp` samples to each lap
        const keep = Math.pow(10, -3 / (o.t60 * is));   // per lap, so the note falls 60 dB in t60 seconds
        const out = new Float32Array(Math.floor(rate * o.seconds));

        // The pluck: noise, softened, minus itself a little later, which is
        // the comb a pick leaves at its place along the string.
        const burst = new Float32Array(n);
        let seed = 12345 + midi, soft = 0, peak = 0;
        for (let i = 0; i < n; i++) {
            seed = seed * 16807 % 2147483647;
            soft += o.bright * (seed / 1073741823.5 - 1 - soft);
            burst[i] = soft;
        }
        const gap = Math.max(1, Math.round(n * o.pick));
        const shaped = burst.map((v, i) => v - burst[(i - gap + n) % n]);
        shaped.forEach(v => { peak = Math.max(peak, Math.abs(v)); });

        for (let i = 0; i < out.length; i++) {
            const a = i >= n ? out[i - n] : 0, b = i > n ? out[i - n - 1] : 0;
            out[i] = (i < n ? shaped[i] / peak : 0) + keep * ((1 - o.damp) * a + o.damp * b);
        }
        return { data: out, tune: want / is };
    }

    /** The pitch of a steady tone near `near` Hz, from how well it matches itself one period later. */
    function pitchOf(data, rate, near, from, span) {
        const start = Math.floor(from * rate), size = Math.floor(span * rate);
        const match = lag => {
            let xy = 0, xx = 0, yy = 0;
            for (let i = start; i < start + size; i++) { const x = data[i], y = data[i + lag] || 0; xy += x * y; xx += x * x; yy += y * y; }
            return xy / (Math.sqrt(xx * yy) || 1);
        };
        const best = (lo, hi) => { let at = lo, top = -2; for (let lag = lo; lag <= hi; lag++) { const m = match(lag); if (m > top) { top = m; at = lag; } } return at; };
        // One period first, looked for within a fret and a half either way, so
        // a wrong note cannot pass as the right one many periods further on.
        const one = best(Math.floor(rate / near / 1.09), Math.ceil(rate / near * 1.09));
        // Then about 30 ms of periods, where one sample of error is a small part of the whole.
        const laps = Math.max(1, Math.round(0.03 * rate / one));
        const lag = best(Math.floor(laps * (one - 0.75)), Math.ceil(laps * (one + 0.75)));
        const a = match(lag - 1), b = match(lag), c = match(lag + 1);
        const fine = lag + (a - c) / (2 * (a - 2 * b + c) || 1);
        return { hz: rate * laps / fine, match: b };
    }

    const api = { freq, cents, STRING, string, pitchOf };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.BanjoPluck = api;
})(typeof window !== 'undefined' ? window : null);
