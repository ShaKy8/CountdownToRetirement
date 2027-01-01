/*
 * The melodic page's drills, scales and licks, one record each, in the same
 * form as ../scruggs/licks.js: `tab` is written the way ../lib/tab.js
 * explains at its top, and the tab on the page, the spoken version and the
 * sound are all made from it.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` (where the
 * notes came from) and `ask` (what to listen for).
 *
 * A melodic line is made of the scale, and a scale leaves little to choose:
 * every note here sits on the string and fret where one method's scale tabs
 * put it. A record that is nothing but a stretch of that scale says so. No
 * lick and no tune here was copied from a tab book or taken note for note
 * from a recording.
 *
 * Every id starts "mel-", so it cannot collide with an id on another page.
 */
(function (root) {
    'use strict';

    const MINE = 'Written for this page. The notes sit where the method’s scale tabs put them [4].';
    const SCALE = 'A stretch of the scale, not a lick. The strings, frets and picking fingers are the scale’s as the method prints it [4]. Where it starts and stops is this page’s.';
    const SEVENTH = { pc: 5, why: 'the flat seventh, which turns G into G7 and leans toward C' };
    // The measure a lick lands in, there only to show the landing.
    const LAND_G = 'i3.0 t4.7 i2.0 t4.7 i3.0:8';
    const LAND_G_HIGH = 't5.0 m1.4 i2.5 m1.4 t5.0:8';
    const LAND_B = 'i2.0 t4.7 i3.0 t4.7 i2.0:8';
    const LAND_D = 'm1.0 i2.5 m1.0 i2.0 m1.0:8';
    const LAND_C = 't3.5 m1.0 i2.5 m1.0 t3.5:8';
    // The open 3rd string and a three-finger pinch: how the other two pages end a tag.
    const END = 'i3.0:4 m1.0+i2.0+t5.0:4 r:8';
    const TOP_TURN = 't5.0 m1.4 i2.5 m1.4 t5.0 m1.4 i2.5 m1.0';

    const base = { style: 'melodic', scale: 'G major', played: '', from: MINE, ask: '' };
    const lick = (id, title, job, chords, tab, use, more) => Object.assign({}, base, { id, title, job, chords, tab, use }, more);

    const licks = [
        lick('mel-scale-g', 'The G scale', 'exercise', ['G', 'G'],
            'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.4 t5.0 | m1.4 i2.5 m1.0 t3.5 i2.0 t4.7 i3.0:4',
            'G up to G and back, and no string is picked twice running. Three times on the way up the next note is on a lower-pitched string than the one before it: A, C and E.',
            { played: '2026-12-29', from: 'A scale, not a lick. The method prints it with these fingers [4], and its author spells it out note by note [3].',
              ask: 'Listen for each note ringing on under the next.' }),

        lick('mel-hand-open', 'The scale’s picking, on open strings', 'roll', ['G'],
            'i3.0 t4.0 i2.0 t3.0 m1.0 i2.0 m1.0 t5.0',
            'The right hand of the scale with the fretting hand taken away: index, thumb, index, thumb, middle, index, middle, thumb. The last four notes are the Scruggs page’s middle-leading roll.',
            { played: '2026-12-29', from: 'The picking is the one the method marks under its scale [4]. Playing it on open strings is this page’s.' }),
        lick('mel-pairs', 'Two notes at a time', 'exercise', ['G', 'G'],
            'i3.0 t4.7 i3.0 t4.7 i2.0 t3.5 i2.0 t3.5 | m1.0 i2.5 m1.0 i2.5 m1.4 t5.0 m1.4 t5.0',
            'The scale in four pairs, each played twice. In the first three the open string is the lower note, and the higher note is fretted on the lower-pitched string beside it.',
            { played: '2026-12-29' }),

        lick('mel-below', 'Under the G', 'position', ['G', 'G'],
            'i3.0 t4.4 i3.0 t4.7 i2.0 t4.7 i3.0 t4.4 | i3.0:16',
            'F♯, the note under the open 3rd string, is the 4th string at fret 4. The line dips to it, climbs to B and comes back. The thumb plays both notes on the 4th string, F♯ and A, and the index the two open strings.',
            { played: '2026-12-29' }),
        lick('mel-top-turn', 'Up to A on the 1st string', 'position', ['D', 'D'],
            'm1.0 i2.5 m1.4 t5.0 m1.7 t5.0 m1.4 i2.5 | m1.0:16',
            'D up to A and back. When the line turns straight back down, as it does here, A is the 1st string at fret 7. Fret it with the little finger, as the method does. [4] Over a D chord, counts 1, 2, 3 and 4 are D, F♯, A and F♯, all notes of the chord.',
            { played: '2026-12-29', from: SCALE, ask: 'The method frets the A with the little finger [4]. Check the reach from fret 4.' }),
        lick('mel-above', 'The four notes above the top G', 'position', ['G', 'G'],
            't5.0 i2.10 m1.9 i2.10 m1.9 t5.10 m1.9 t5.10 | m1.12 t5.10 m1.9 i2.10 t5.0:8',
            'Going on up, A moves to the 2nd string at fret 10. B is the 1st string at fret 9, C the 5th string at fret 10 and D the 1st string at fret 12. Fret that C with the left thumb. The method does too, and shows the middle finger as another way. [4] The line climbs by threes, G A B, A B C, B C D, and comes straight back.',
            { played: '2026-12-29', from: 'Written for this page. The four notes are where the method’s scale tabs put them [4], and the way back down is the scale’s.',
              ask: 'The method frets the C on the 5th string with the left thumb, and shows the middle finger as another way [4]. Check which you use.' }),
        lick('mel-seq-up', 'Climbing by threes', 'exercise', ['G', 'G'],
            'i3.0 t4.7 i2.0 t4.7 i2.0 t3.5 i2.0 t3.5 | m1.0 t3.5 m1.0 i2.5 m1.0 i2.5 m1.4 t5.0',
            'Three notes up the scale, then three more starting one note higher: G A B, A B C, B C D, C D E, D E F♯, and the top G.',
            { played: '2026-12-29', ask: 'Groups of three against counts of two move the accent around. Check that the notes stay even.' }),
        lick('mel-seq-down', 'Falling by threes', 'exercise', ['G', 'G'],
            't5.0 m1.4 i2.5 m1.4 i2.5 m1.0 i2.5 m1.0 | t3.5 m1.0 t3.5 i2.0 t3.5 i2.0 t4.7 i3.0',
            'The same pattern coming down: G F♯ E, F♯ E D, E D C, D C B, C B A, and the bottom G.',
            { played: '2026-12-29', ask: 'Groups of three against counts of two move the accent around. Check that the notes stay even.' }),

        lick('mel-phrase-bare', 'Step 1 · the phrase, moved onto the scale', 'melody', ['G', 'C', 'D7', 'G'],
            'i3.0:4 i2.0:4 m1.0:4 m1.0:4 | i2.5:4 i2.5:4 t3.5:8 | m1.0:4 t3.5:4 t4.7:8 | t3.0:16',
            'The made-up practice phrase from the Scruggs page, which is not a tune. Three of its notes have moved to where this scale keeps them: E to the 2nd string at fret 5, C to the 3rd string at fret 5 and A to the 4th string at fret 7. The two Ds are both on the 1st string and the two Es both on the 2nd, which only notes this slow allow.',
            { played: '2026-12-29' }),
        lick('mel-phrase-run', 'Step 2 · the phrase joined up', 'melody', ['G', 'C', 'D7', 'G'],
            'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 | i2.5 m1.4 i2.5 m1.0 t3.5:8 | m1.0 i2.5 t3.5 i2.0 t4.7:8 | t3.0:16',
            'Every note of step 1 is still on its beat, on the same string and under the same finger. Between them goes a note of the scale that lies next to one of them.',
            { played: '2026-12-29', ask: 'Listen for whether the phrase from step 1 can still be heard.' }),
        lick('mel-phrase-dressed', 'Step 3 · the long notes kept moving', 'melody', ['G', 'C', 'D7', 'G'],
            'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 | i2.5 m1.4 i2.5 m1.0 t3.5 m1.0 i2.5 t3.5 | m1.0 i2.5 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 | t3.0 i2.0 m1.0 t3.5 i2.0 t4.7 i3.0:4',
            'Where step 2 holds a long note, this one keeps going: up to E and back over the C, down to G and back over the A, and over the last G a run up the chord and down the scale to G again. Every note of step 1 is still in its place.',
            { played: '2026-12-29', ask: 'Check that it still sounds like the phrase, and that the last measure sounds like an ending.' }),

        lick('mel-kick-to-g', 'Down to a tune that starts on G', 'kickoff', ['', 'G'],
            'r:8 r t3.5 i2.0 t4.7 | ' + LAND_G,
            'Count “1, 2, 3” and come in on the “and” of 3: C, B, A, landing on the open 3rd string. The notes under that G are all on the 4th string, so this kickoff comes down to it.',
            { played: '2026-12-29' }),
        lick('mel-kick-to-g-high', 'Up to the G an octave higher', 'kickoff', ['', 'G'],
            'r:8 r m1.0 i2.5 m1.4 | ' + LAND_G_HIGH,
            'D, E, F♯, and the thumb lands on the open 5th string. They are the notes of “Three pickup notes into G” on the Scruggs page, an octave higher.',
            { played: '2026-12-29' }),
        lick('mel-kick-to-b', 'Into a tune that starts on B', 'kickoff', ['', 'G'],
            'r:8 r t4.4 i3.0 t4.7 | ' + LAND_B,
            'F♯, G, A, and the index lands on the open 2nd string, B, on count 1.',
            { played: '2026-12-29' }),
        lick('mel-kick-to-d', 'Into a tune that starts on D', 'kickoff', ['', 'G'],
            'r:8 r t4.7 i2.0 t3.5 | ' + LAND_D,
            'A, B, C, and the middle finger lands on the open 1st string, D, on count 1.',
            { played: '2026-12-29' }),

        lick('mel-fill-g-dip', 'Down to G and back', 'fill', ['G'],
            'm1.0 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0',
            'One measure of G with nothing to sing. D down the scale to G and back up to D. Counts 1, 2, 3 and 4 are D, B, G and B, all notes of the chord.',
            { played: '2026-12-29' }),
        lick('mel-fill-g-arch', 'Up to E and back', 'fill', ['G'],
            'i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 i2.0 t3.0',
            'B up the scale to E and back down to B, and the thumb drops to the open 3rd string. Counts 1, 2, 3 and 4 are B, D, D and B.',
            { played: '2026-12-29' }),
        lick('mel-fill-g-turn', 'Around the top G', 'fill', ['G'], TOP_TURN,
            'The open 5th string as a note of the line, with F♯ and E turning under it, ending on the open 1st string. Counts 1, 2, 3 and 4 are G, E, G and E.',
            { played: '2026-12-29', ask: 'The 5th string is usually the drone. Check that it sounds like part of the line here.' }),
        lick('mel-fill-g-threes', 'Falling by threes to G', 'fill', ['G', 'G'],
            'm1.0 t3.5 i2.0 t3.5 i2.0 t4.7 i2.0 t4.7 | i3.0 t4.7 i3.0 t4.4 i3.0:8',
            'Two measures of G. The pattern from the scale section, started on D: D C B, C B A, B A G, A G F♯, and G. Started there, it puts a note of the chord on every count.',
            { played: '2026-12-29' }),

        lick('mel-to-c-walk', 'Down to G, up to C', 'to-c', ['G', 'C'],
            'i2.0 t4.7 i3.0 t4.7 i2.0 t3.5 m1.0 i2.0 | ' + LAND_C,
            'The last measure of G before a C. B down to G, back up through C to D, and B again, so the thumb lands on C from the note under it.',
            { played: '2026-12-29' }),
        lick('mel-to-c-seventh', 'The seventh that leans on C', 'to-c', ['G', 'C'],
            TOP_TURN.replace(/m1\.4/g, 'm1.3') + ' | ' + LAND_C,
            'The fill “Around the top G” with one note changed: F♯, the 1st string at fret 4, becomes F at fret 3. The F turns G into G7, and is what makes the ear want the C.',
            { played: '2026-12-29', outside: [SEVENTH], ask: 'Check that the F sounds like it is leaning on the C, and not like a wrong note.' }),

        lick('mel-d-to-g-walk', 'Through the D7 chord to G', 'd-to-g', ['D7', 'G'],
            't4.4 i3.0 t4.7 i2.0 t4.7 m1.0 i3.5 t4.7 | ' + LAND_G,
            'A measure of D or D7 before G. Counts 1, 2, 3 and 4 are F♯, A, A and C, all notes of D7, and the line falls D, C, A onto G.',
            { played: '2026-12-29', ask: 'The index takes the C here, where the thumb takes it in the scale. Check that it falls under your hand.' }),
        lick('mel-d-to-g-climb', 'Up the scale to the high G', 'd-to-g', ['D7', 'G'],
            't4.7 i2.0 t3.5 m1.0 t3.5 m1.0 i2.5 m1.4 | ' + LAND_G_HIGH,
            'A up to F♯, the note a half step under G, and the thumb lands on the open 5th string. Counts 1, 2 and 3 are A, C and C, notes of D7.',
            { played: '2026-12-29' }),

        lick('mel-tag', 'The tag', 'tag', ['G', 'G'],
            'm1.0 i2.5 t5.0 m1.0 i2.0 t4.7 i3.0 t4.4 | ' + END,
            'After the last line of a song or a break. D, E and the open 5th string, then down through D, B, A and G to the F♯ under it, and home: the open 3rd string and a three-finger pinch. Counts 1, 2, 3 and 4 are D, G, B and G.',
            { played: '2026-12-29', from: 'Written for this page. The notes sit where the method’s scale tabs put them [4]. The closing G and pinch are the ones the other two pages end their tags with.',
              ask: 'Check that this is a tag you would play.' }),
        lick('mel-ending', 'The long fall', 'ending', ['G', 'G', 'G'],
            'm1.12 t5.10 m1.9 t5.10 m1.9 i2.10 m1.9 i2.10 | t5.0 m1.4 i2.5 m1.0 i2.0 t3.5 i2.0 t4.7 | ' + END,
            'An ending that starts on the D at fret 12 and comes down to the open 3rd string. By threes from the top, D C B, C B A, B A, then down the scale from the open 5th string, with a turn before the last G, and the pinch.',
            { played: '2026-12-29', from: 'Written for this page. The notes sit where the method’s scale tabs put them [4]. From the open 5th string down to D it is the plain scale.',
              ask: 'The fretting hand has one note, the open 5th string, to get from fret 10 down to fret 4. Check that it is enough at your tempo.' })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
