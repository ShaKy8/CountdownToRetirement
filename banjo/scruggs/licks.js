/*
 * The Scruggs page's rolls, exercises and licks, one record each.
 *
 * `tab` is the lick, written the way ../lib/tab.js explains at its top. The
 * tab on the page, the spoken version and the sound are all made from it.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` (where the
 * notes came from) and `ask` (what to listen for). The eight open-string
 * rolls are patterns one method prints, and say so. No lick and no tune here
 * was copied from a tab book or taken note for note from a recording.
 */
(function (root) {
    'use strict';

    const METHOD = 'The pattern as the method prints it [4].';
    const MINE = 'Written for this page.';
    const MEMORY = 'A stock phrase, written from memory. No written source was read for it.';
    const BLUE = { pc: 10, why: 'the blue third, a fret below the B it leans on' };
    const G_LICK = 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0';
    const HOME = 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0';

    const base = { style: 'scruggs', scale: 'G major', played: '' };
    const roll = (id, title, tab, use, ask, played) => Object.assign({}, base, { id, title, job: 'roll', chords: ['G'], tab, use, from: METHOD, ask: ask || '', played: played || '' });

    const licks = [
        roll('roll-forward-reverse', 'Forward-reverse', 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0',
            'Out across the strings and back. The thumb is on the 3rd string on counts 1 and 4, so a melody note there sits well.', '', '2026-12-29'),
        roll('roll-alternating-thumb', 'Alternating thumb', 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0',
            'The thumb plays every other note. On counts 1 and 3 it is on the 3rd and 4th strings, where a low melody note goes.', '', '2026-12-29'),
        roll('roll-forward', 'Forward', 't3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0',
            'Three, three and two. The pattern starts again on count 1, the “and” of 2 and count 4, and that push is the drive of the style.', '', '2026-12-29'),
        roll('roll-forward-2nd', 'Forward, from the 2nd string', 't2.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0',
            'Two, then three and three. The thumb starts on the 2nd string, and after that the index takes it.', '', '2026-12-29'),
        roll('roll-backward', 'Backward', 'm1.0 i2.0 t5.0 m1.0 i2.0 t5.0 m1.0 i2.0',
            'The middle finger leads, so a melody on the 1st string comes out on top.',
            'An article from the author’s other book gives the last two strings as 2nd then 1st [7], which would cross the middle finger under the index. Check which you play.', '2026-12-29'),
        roll('roll-foggy-mountain', 'Foggy Mountain', 'i2.0 m1.0 t2.0 m1.0 t5.0 i2.0 m1.0 t5.0',
            'The 2nd string is picked on count 1 by the index and on count 2 by the thumb, so a melody that sits on that string gets both beats.', '', '2026-12-29'),
        roll('roll-lick', 'Lick roll', 't3.0 m1.0 t5.0 i3.0 m1.0 i3.0 t4.0 m1.0',
            'The right hand under the stock G fill-in lick further down, but for the seventh note: that lick has it on the 5th string. The 3rd string is picked three times, by the thumb and then twice by the index.',
            'The method’s printed tab has the seventh note on the 4th string, as here. An article from the author’s other book gives the 5th string [7]. Play both and say which you use.', '2026-12-29'),
        roll('roll-middle-leading', 'Middle leading', 'm1.0 i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 t5.0',
            'The middle finger plays every other note, for a melody that stays on the 1st string.', '', '2026-12-29'),

        Object.assign({}, base, {
            id: 'chords-one-roll', played: '2026-12-29', title: 'One roll through G, C and D7', job: 'exercise', chords: ['G', 'C', 'D7', 'G'],
            tab: 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0 | t3.0 i2.1 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 | t3.2 i2.1 t5.0 m1.0 t4.0 i2.1 t5.0 m1.0 | t3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0',
            use: 'Hold each chord and let the alternating thumb roll play whatever is under the fingers. C is 4th string fret 2, 2nd string fret 1, 1st string fret 2. D7 is 3rd string fret 2, 2nd string fret 1.',
            from: MINE, ask: 'Check the two chord shapes against the ones you use.'
        }),

        Object.assign({}, base, {
            id: 'move-slide', played: '2026-12-29', title: 'Slide', job: 'exercise', chords: ['G'],
            tab: 't3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0',
            use: 'Pick the 3rd string at fret 2 on count 1 and slide to fret 4, arriving on the “and”. The slide turns A into B, the same note as the open 2nd string.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'move-hammer', played: '2026-12-29', title: 'Hammer-on', job: 'exercise', chords: ['G'],
            tab: 't4.0h2 i2.0 t5.0 m1.0 t4.0h2 i2.0 t5.0 m1.0',
            use: 'Pick the open 4th string and hammer fret 2 inside the same count: two quick notes, D then E, for one stroke of the thumb.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'move-pull', played: '2026-12-29', title: 'Pull-off', job: 'exercise', chords: ['G'],
            tab: 'm1.2p0 t5.0 i2.0 m1.2p0 t5.0 i2.0 m1.0 t5.0',
            use: 'Pick the 1st string at fret 2 and pull the finger off sideways, so the open string sounds inside the same count.',
            from: MINE, ask: ''
        }),

        Object.assign({}, base, {
            id: 'phrase-bare', played: '2026-12-29', title: 'Step 1 · the phrase on its own', job: 'melody', chords: ['G', 'C', 'D7', 'G'],
            tab: 't3.0:4 i2.0:4 m1.0:4 m1.0:4 | m1.2:4 m1.2:4 i2.1:8 | m1.0:4 i2.1:4 t3.2:8 | t3.0:16',
            use: 'A made-up practice phrase, not a tune. Find each note where it is easiest to reach in the chord, and learn which string it is on.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'phrase-rolled', played: '2026-12-29', title: 'Step 2 · the phrase inside a roll', job: 'melody', chords: ['G', 'C', 'D7', 'G'],
            tab: 't3.0 m1.0 i2.0 t5.0 m1.0 t5.0 m1.0 t5.0 | m1.2 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 t5.0 | m1.0 t5.0 i2.1 t4.0 i3.2 m1.0 t4.0 m1.0 | ' + HOME,
            use: 'Every melody note is still on its beat, on counts 1, 2, 3 and 4, played a little harder. The notes between come from the chord, and no finger picks twice in a row. The long last note is filled with a roll.',
            from: MINE, ask: 'Listen for whether the phrase from step 1 can still be heard.'
        }),
        Object.assign({}, base, {
            id: 'phrase-dressed', played: '2026-12-29', title: 'Step 3 · the phrase dressed up', job: 'melody', chords: ['G', 'C', 'D7', 'G'],
            outside: [BLUE],
            tab: 't3.0 m1.0 t3.2 s3.4 m1.0 t5.0 m1.0 t5.0 | m1.0h2 t5.0 m1.2 t4.2 i2.0h1 t5.0 m1.2 t5.0 | m1.0 t5.0 i2.1 t4.0 i3.0h2 m1.0 t4.0 m1.0 | ' + G_LICK,
            use: 'The B is reached by a slide, and the E, C and A by hammer-ons from the open string below them. The long last note is filled with the stock G lick.',
            from: MINE, ask: 'The slide makes the B arrive half a beat late. Check that it still sounds like the phrase.'
        }),

        Object.assign({}, base, {
            id: 'kick-to-g', played: '2026-12-29', title: 'Into a tune that starts on G', job: 'kickoff', chords: ['', 'G'],
            tab: 'm1.0+t5.0:4 t4.0 i2.0 t4.2 m1.0 t4.4 m1.0 | ' + HOME,
            use: 'A pinch, then the thumb walks up the 4th string, D, E, F♯, to the open 3rd string on count 1 of the tune. The second measure is only there to show the landing.',
            from: MINE, ask: 'Is a walk-up on the 4th string a kickoff you would play?'
        }),
        Object.assign({}, base, {
            id: 'kick-to-b', played: '2026-12-29', title: 'Into a tune that starts on B', job: 'kickoff', chords: ['', 'G'],
            tab: 'm1.0+t5.0:4 t3.0 m1.0 t5.0 m1.0 t3.2 m1.0 | i2.0 m1.0 t2.0 m1.0 t5.0 i2.0 m1.0 t5.0',
            use: 'The thumb plays G and then A on the 3rd string, and the index lands on the open 2nd string, B, on count 1. The landing measure is the Foggy Mountain roll.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'kick-to-d', played: '2026-12-29', title: 'Into a tune that starts on D', job: 'kickoff', chords: ['', 'G'],
            tab: 'm1.0+t5.0:4 t4.0 m1.0 t5.0 m1.0 t3.0 i2.0 | m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 t3.0 m1.0',
            use: 'The last two notes climb the chord, G then B, and the middle finger lands on the open 1st string, D, on count 1.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'kick-pickup', played: '2026-12-29', title: 'Three pickup notes into G', job: 'kickoff', chords: ['', 'G'],
            tab: 'r:8 r t4.0 h4.2 t4.4 | i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0',
            use: 'Count “1, 2, 3” and come in on the “and” of 3: D, a hammer-on to E, then F♯, landing on G. For a tune whose melody starts before the first full measure.',
            from: MINE, ask: ''
        }),

        Object.assign({}, base, {
            id: 'fill-g-stock', played: '2026-12-29', title: 'The stock G lick', job: 'fill', chords: ['G'], outside: [BLUE],
            tab: G_LICK,
            use: 'One measure of G with nothing to sing: the end of a line, or the last measure of a break. A slide up to the blue third, a pull-off back down, and home to the open 3rd string.',
            from: MEMORY, ask: 'The seventh note has moved from the 4th string to the 5th. Play it again as it stands.'
        }),
        Object.assign({}, base, {
            id: 'fill-g-slides', played: '2026-12-29', title: 'Two slides and a forward roll', job: 'fill', chords: ['G'],
            tab: 't3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0',
            use: 'A brighter fill with no blue note: the slide to B twice, inside a forward roll. Use it where the stock lick would be one time too many.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'fill-g-pull', played: '2026-12-29', title: 'Pull-off from the top', job: 'fill', chords: ['G'],
            tab: 'm1.2p0 t5.0 i2.0 m1.0 t5.0 i2.0 t3.0 m1.0',
            use: 'Starts on the 1st string, so it follows a line that ended high. The pull-off is E to D.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'fill-g-high', played: '2026-12-29', title: 'Up the neck', job: 'fill', chords: ['G', 'G'],
            tab: 't2.8 m1.9 t5.0 i2.8 m1.9 t5.0 i2.8 m1.9 | i2.10 h2.12 m1.12 t5.0 i2.8 m1.9 t5.0 m1.9',
            use: 'Two measures out of the G shape at frets 7 to 9 (2nd string fret 8, 1st string fret 9). The second measure reaches up to frets 10 and 12 and comes back.',
            from: MINE, ask: 'Check that the reach to fret 12 and back is playable at speed.'
        }),

        Object.assign({}, base, {
            id: 'to-c-seventh', played: '2026-12-29', title: 'The seventh that leans on C', job: 'to-c', chords: ['G', 'C'],
            outside: [{ pc: 5, why: 'the flat seventh, which turns G into G7 and leans toward C' }],
            tab: 't3.0 i2.0 m1.0 t5.0 i2.0 m1.3 t5.0 m1.3 | t4.2 i2.1 m1.2 t5.0 m1.2 i2.1 t4.2 m1.2',
            use: 'The last measure of G before a C. Halfway through, the 1st string goes to fret 3, an F, and the ear wants the C that follows.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'to-c-walk', played: '2026-12-29', title: 'Walk the thumb up to C', job: 'to-c', chords: ['G', 'C'],
            tab: 't3.0 i2.0 t5.0 m1.0 t3.2 m1.0 t3.4 m1.0 | i2.1 t4.2 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2',
            use: 'The thumb climbs the 3rd string, G, A, B, and the index lands on C, 2nd string fret 1, on count 1 of the C measure.',
            from: MINE, ask: ''
        }),

        Object.assign({}, base, {
            id: 'd-to-g-run', played: '2026-12-29', title: 'Run down from D', job: 'd-to-g', chords: ['D7', 'G'],
            tab: 'm1.0 t5.0 i2.1 t4.0 i2.0 m1.0 t3.2 m1.0 | ' + HOME,
            use: 'A measure of D or D7 before G. The notes on the four beats step down, D, C, B, A, and land on G.',
            from: MINE, ask: ''
        }),
        Object.assign({}, base, {
            id: 'd-to-g-leading', played: '2026-12-29', title: 'Hammer in, lead home', job: 'd-to-g', chords: ['D7', 'G'],
            tab: 't3.0h2 i2.1 m1.0 t5.0 i2.1 m1.0 t4.4 m1.0 | ' + HOME,
            use: 'A hammer-on into the D7, then on count 4 the thumb plays F♯, 4th string fret 4, a half step under the G it resolves to.',
            from: MINE, ask: ''
        }),

        Object.assign({}, base, {
            id: 'tag-stock', played: '2026-12-29', title: 'The tag', job: 'tag', chords: ['G', 'G'], outside: [BLUE],
            tab: G_LICK + ' | t3.0:4 m1.0+i2.0+t5.0:4 r:8',
            use: 'After the last line of a song or a break: the stock G lick, then the open 3rd string and a three-finger pinch. It tells the band the tune is over.',
            from: MEMORY, ask: 'The seventh note of the first measure has moved from the 4th string to the 5th. Play it again as it stands.'
        }),

        Object.assign({}, base, {
            id: 'ending-shave', played: '2026-12-29', title: 'Shave and a haircut', job: 'ending', chords: ['G', ['D7', 'G']],
            tab: 'm1.5+t3.0:4 m1.0 i2.3 m1.2+t4.2:4 m1.0+t4.0:4 | r:4 m1.4+t4.4:4 m1.5+t3.0:4 r:4',
            use: 'The old five-note knock and its two-note answer, in pinches an octave apart. A very common way to end a tune. [6]',
            from: MEMORY, ask: 'Check the rhythm against the one you know, and whether you pinch it or pick single notes.'
        }),
        Object.assign({}, base, {
            id: 'ending-double-tag', played: '2026-12-29', title: 'Double tag', job: 'ending', chords: ['G', 'G', 'G'], outside: [BLUE],
            tab: G_LICK + ' | t3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0 | t3.0:4 m1.0+i2.0+t5.0:4 r:8',
            use: 'Two fill licks back to back, then the final pinch. Many instrumentals end with a double tag. [5]',
            from: MEMORY, ask: 'The seventh note of the first measure has moved from the 4th string to the 5th. Play it again as it stands.'
        })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
