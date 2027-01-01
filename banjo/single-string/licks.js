/*
 * The single-string page's drills, scales and licks, one record each, in the
 * same form as ../scruggs/licks.js: `tab` is written the way ../lib/tab.js
 * explains at its top, and the tab on the page, the spoken version and the
 * sound are all made from it.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` (where the
 * notes came from) and `ask` (what to listen for). The two scales are
 * fingerings one method also prints, and say so. No lick and no tune here was
 * copied from a tab book or taken note for note from a recording.
 *
 * Every id starts "ss-", so it cannot collide with an id on another page.
 */
(function (root) {
    'use strict';

    const MINE = 'Written for this page.';
    const MEMORY = 'A stock phrase, written from memory. No written source was read for it.';
    const DRILL = 'The right hand is the pattern the method drills on open strings [6]. The fretted notes are this page’s.';
    const BLUE = { pc: 10, why: 'the blue third, a fret below the B it leans on' };
    const SEVENTH = { pc: 5, why: 'the flat seventh, which turns G into G7 and leans toward C' };
    const G_RUN = 't3.0 i3.2 t3.3 h3.4 t1.0 i1.2 t1.5:4';
    // The measure a lick lands in, there only to show the landing.
    const LAND_G = 't3.0 i3.2 t3.4 i3.2 t3.0:8';
    const LAND_C = 't2.1 i1.2 t1.5 i1.2 t2.1:8';

    const base = { style: 'single-string', scale: 'G major', played: '', from: MINE, ask: '' };
    const lick = (id, title, job, chords, tab, use, more) => Object.assign({}, base, { id, title, job, chords, tab, use }, more);

    const licks = [
        lick('ss-scale-open', 'The G scale, open position', 'exercise', ['G', 'G'],
            't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.4 i1.5 | t1.5 i1.4 t1.2 i1.0 t2.1 i2.0 t3.2 i3.0',
            'G up to G and back. The thumb plays on counts 1, 2, 3 and 4 and the index on every “and”, and each new string starts with the thumb.',
            { played: '2026-12-29', from: 'A scale, not a lick: in open position the open strings decide the fingering. The method’s single-string chapter prints the same scale [6].' }),

        lick('ss-one-string', 'One string', 'exercise', ['G'],
            't3.0 i3.0 t3.0 i3.0 t3.0 i3.0 t3.0 i3.0',
            'Eight notes on the open 3rd string. The index has to sound as loud as the thumb, and the eight notes have to be evenly spaced. [3] [7]',
            { played: '2026-12-29', from: 'The first drill both sources describe in words [3] [7]. The choice of string is this page’s.' }),
        lick('ss-two-a-string', 'Two notes a string', 'exercise', ['G', 'G'],
            't4.0 i4.2 t3.0 i3.2 t2.0 i2.1 t1.0 i1.2 | t1.2 i1.0 t2.1 i2.0 t3.2 i3.0 t4.2 i4.0',
            'Across the four long strings and back, an open note and a fretted one on each. The thumb leads onto every new string, going up and coming down.',
            { played: '2026-12-29', from: DRILL }),
        lick('ss-three-a-string', 'Three notes a string', 'exercise', ['G', 'G'],
            't3.0 i3.0 t3.0 i2.0 t2.0 i2.0 t1.0 i1.0 | t1.0 i1.0 t1.0 i2.0 t2.0 i2.0 t3.0 i3.0',
            'Three notes on a string, so it is the index that leads onto the 2nd string. On the way back it picks that lower string straight after the thumb picked a higher one. That crossing does not come naturally to the hand, and is worth practising on its own. [7]',
            { played: '2026-12-29' }),
        lick('ss-middle-crossing', 'The middle finger takes the crossing', 'exercise', ['G'],
            't4.0 i4.2 t4.4 m3.0 t3.2 i3.4 t3.5 m2.3',
            'Thumb, index, thumb, middle: the fingers of the alternating thumb roll. Three notes on a string, then the middle finger picks the first note on the next string up, and the thumb follows it there. [7]',
            { played: '2026-12-29', from: DRILL, ask: 'Check that the middle finger falls where you would put it.' }),

        lick('ss-scale-closed', 'The G scale, closed position', 'position', ['G', 'G'],
            't4.5 i3.2 t3.4 i3.5 t2.3 i2.5 t1.4 i1.5 | t1.5 i1.4 t2.5 i2.3 t3.5 i3.4 t3.2 i4.5',
            'The same eight notes with no open string. It starts with the little finger on the 4th string at fret 5, and every note falls inside frets 2 to 5. [8] Each fret has its own finger: the index at 2, the middle at 3, the ring at 4 and the little finger at 5. Nothing in it rests on the nut, so the whole fingering can be moved along the neck.',
            { played: '2026-12-29', from: 'A scale, not a lick. The box is the one the method’s author describes [8], and his single-string chapter prints the scale [6].',
              ask: 'Work out which finger takes each fret. The article names only the little finger.' }),
        lick('ss-box-g', 'A closed lick over G', 'position', ['G', 'G'],
            't4.5 i3.2 t3.4 i2.3 t2.5 i2.3 t3.4 i3.2 | t4.5:16',
            'Five notes of that scale, G, A, B, D and E, up and back to G, without leaving frets 2 to 5. They are the G major pentatonic scale. The G chord in the F shape sits in the same frets: 4th string fret 5, 3rd string fret 4, 2nd string fret 3, 1st string fret 5.',
            { played: '2026-12-29', ask: 'Check the chord shape against the one you use.' }),
        lick('ss-box-c', 'The same lick over C', 'position', ['C', 'C'],
            't4.10 i3.7 t3.9 i2.8 t2.10 i2.8 t3.9 i3.7 | t4.10:16',
            'Every fret is five higher and nothing else has changed. The notes are now C, D, E, G and A, which are all still in the key of G.',
            { played: '2026-12-29' }),
        lick('ss-box-d', 'And over D', 'position', ['D', 'D'],
            't4.12 i3.9 t3.11 i2.10 t2.12 i2.10 t3.11 i3.9 | t4.12:16',
            'Seven frets above the G lick: D, E, F♯, A and B, again all in the key of G.',
            { played: '2026-12-29' }),

        lick('ss-phrase-bare', 'Step 1 · the phrase on its own', 'melody', ['G', 'C', 'D7', 'G'],
            't3.0:4 t2.0:4 t1.0:4 t1.0:4 | t1.2:4 t1.2:4 t2.1:8 | t1.0:4 t2.1:4 t3.2:8 | t3.0:16',
            'The made-up practice phrase from the Scruggs page, which is not a tune. Every note falls on a beat, so the thumb plays every one.',
            { played: '2026-12-29' }),
        lick('ss-phrase-run', 'Step 2 · the phrase joined up', 'melody', ['G', 'C', 'D7', 'G'],
            't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 | t1.2 i1.4 t1.2 i1.0 t2.1 i2.0 t2.1 i1.2 | t1.0 i1.2 t2.1 i2.0 t3.2 i3.0 t3.2 i3.4 | t3.0 i3.2 t3.4 i3.2 t3.0:8',
            'The thumb still plays every melody note on its beat. Between them the index adds a note of the scale that lies next to one of them, and the long last note is filled with a small turn.',
            { played: '2026-12-29', ask: 'Listen for whether the phrase from step 1 can still be heard.' }),
        lick('ss-phrase-dressed', 'Step 3 · the phrase dressed up', 'melody', ['G', 'C', 'D7', 'G'],
            't3.0 i3.2 t3.3s4 i2.1 t1.0 i1.2 t1.0 i1.4 | t1.0h2 i1.4 t1.2 i1.0 t2.0h1 i2.0 t2.1 i1.2 | t1.0 i1.2 t2.1 i2.0 t3.0h2 i3.0 t3.2 i3.4 | ' + G_RUN,
            'The B is slid into from the blue third, a fret below it. The E, the C and the A are each hammered on from the open string under them. The long last note becomes the G run.',
            { played: '2026-12-29', outside: [BLUE], from: 'Written for this page, except the last measure: the G run is a stock phrase, written from memory.',
              ask: 'The slide and the hammer-ons bring those notes in a little after the beat. Check that it still sounds like the phrase.' }),

        lick('ss-kick-to-g', 'Into a tune that starts on G', 'kickoff', ['', 'G'],
            'r:8 r i4.0 t4.2 i4.4 | ' + LAND_G,
            'Count “1, 2, 3” and come in on the “and” of 3: D, E, F♯, landing on G. The first note falls between beats, so the index starts it, and the thumb has count 1. The second measure is only there to show the landing.',
            { played: '2026-12-29' }),
        lick('ss-kick-to-b', 'Into a tune that starts on B', 'kickoff', ['', 'G'],
            'r:8 r i4.4 t3.0 i3.2 | t2.0 i2.1 t2.3 i2.1 t2.0:8',
            'F♯, G, A, and the thumb lands on the open 2nd string, B, on count 1.',
            { played: '2026-12-29' }),
        lick('ss-kick-to-d', 'Into a tune that starts on D', 'kickoff', ['', 'G'],
            'r:8 r i3.2 t2.0 i2.1 | t1.0 i1.2 t1.4 i1.2 t1.0:8',
            'A, B, C, and the thumb lands on the open 1st string, D, on count 1.',
            { played: '2026-12-29' }),

        lick('ss-g-run', 'The G run', 'fill', ['G'], G_RUN,
            'One measure of G with nothing to sing. Up from the open 3rd string, through the blue third, to the G an octave higher on the 1st string at fret 5.',
            { played: '2026-12-29', outside: [BLUE], from: MEMORY, ask: 'Check the rhythm against the run you know, and whether you hammer the third or slide it.' }),
        lick('ss-fill-g-fall', 'Fall from the top', 'fill', ['G'],
            't1.5 i1.2 t2.3 i2.0 t3.2 i3.0 t4.2 i4.4',
            'From the G on the 1st string down to the bottom of the banjo, two notes a string with the thumb leading onto each. It ends on F♯, a half step under the G that follows.',
            { played: '2026-12-29' }),
        lick('ss-fill-g-blue', 'A blue fill', 'fill', ['G'],
            't1.0 i1.3 t1.2 i1.0 t3.3 i3.2 t3.0:4',
            'Both blue notes on the way down from D to G: the F on the 1st string at fret 3 and the B♭ on the 3rd string at fret 3. Four notes on the 1st string, then three on the 3rd.',
            { played: '2026-12-29', outside: [{ pc: 5, why: 'the flat seventh, a blue note in G' }, { pc: 10, why: 'the blue third, on its way down to A and G' }],
              ask: 'Check that it sounds like bluegrass to you, and not like a blues lick from somewhere else.' }),
        lick('ss-fill-g-high', 'Out of the chord at frets 7 to 9', 'fill', ['G'],
            't3.7 i3.9 t2.8 i2.10 t1.9 i1.7 t2.8:4',
            'The G chord in the D shape is 4th string fret 9, 3rd string fret 7, 2nd string fret 8, 1st string fret 9. The lick climbs through it and settles on the 2nd string at fret 8, the note that names a chord in this shape. [9]',
            { played: '2026-12-29', ask: 'Check the chord shape, and the reach from fret 8 to fret 10 on the 2nd string.' }),

        lick('ss-to-c-walk', 'Along the 3rd string to C', 'to-c', ['G', 'C'],
            't3.0 i3.2 t3.4 i3.0 t3.2 i3.4 t2.3 i2.0 | ' + LAND_C,
            'The last measure of G before a C. G, A, B twice over on the 3rd string, then D and B on the 2nd, and the thumb lands on C, the 2nd string at fret 1.',
            { played: '2026-12-29' }),
        lick('ss-to-c-seventh', 'The seventh that leans on C', 'to-c', ['G', 'C'],
            't3.0 i2.0 t1.0 i1.3 t1.2 i1.0 t2.0 i2.3 | ' + LAND_C,
            'Up the G chord, G, B, D, to F on the 1st string at fret 3, and back down to land on C. The F is what makes the ear want the C.',
            { played: '2026-12-29', outside: [SEVENTH] }),

        lick('ss-d-to-g-fall', 'Run down from D', 'd-to-g', ['D7', 'G'],
            't1.4 i1.0 t2.1 i2.0 t3.2 i3.0 t4.2 i4.4 | ' + LAND_G,
            'A measure of D or D7 before G. Two notes a string from F♯ down, through C, the seventh of the chord. The last note is F♯ again, a half step under the G it lands on.',
            { played: '2026-12-29' }),
        lick('ss-d-to-g-chord', 'Up the chord and home', 'd-to-g', ['D7', 'G'],
            't4.0 i4.4 t3.2 i3.5 t3.4 i3.2 t4.4 i3.2 | ' + LAND_G,
            'Up the D7 chord, D, F♯, A, C, then B, A, F♯, A, and the thumb lands on G. Four notes in a row are on the 3rd string.',
            { played: '2026-12-29' }),

        lick('ss-tag', 'The tag', 'tag', ['G', 'G'],
            G_RUN + ' | t3.0:4 m1.0+i2.0+t5.0:4 r:8',
            'After the last line of a song or a break: the G run, then the open 3rd string and a three-finger pinch.',
            { played: '2026-12-29', outside: [BLUE], from: 'The G run is a stock phrase, written from memory. Following it with the pinch is this page’s.', ask: 'Check that this is a tag you would play.' }),
        lick('ss-ending-shave', 'Shave and a haircut, in single notes', 'ending', ['G', ['D7', 'G']],
            't1.5:4 t1.0 i1.0 t1.2:4 t1.0:4 | r:4 t1.4:4 t1.5:4 r:4',
            'The five-note knock and its two-note answer from the Scruggs page, one note at a time on the 1st string.',
            { played: '2026-12-29', from: MEMORY, ask: 'Check the rhythm against the one you know.' })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
