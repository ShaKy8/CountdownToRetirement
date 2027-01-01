/*
 * The pentatonics page's scales, shapes and licks, one record each, in the
 * same form as ../scruggs/licks.js: `tab` is written the way ../lib/tab.js
 * explains at its top, and the tab on the page, the spoken version and the
 * sound are all made from it.
 *
 * This page is about a scale, not a style, so each record names the style it
 * is played in and is held to that style's right-hand rules.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` (where the
 * notes came from) and `ask` (what to listen for). Where each note sits was
 * worked out from the tuning. No lick and no tune here was copied from a tab
 * book or taken note for note from a recording.
 *
 * Every id starts "pent-", so it cannot collide with an id on another page.
 */
(function (root) {
    'use strict';

    const MINE = 'Written for this page.';
    const SHAPE = 'Not a lick: every note of the scale inside those frets, worked out from the tuning. No source was read for where they sit.';
    // No source read for this page fingers a pentatonic box. One article sets the box at frets 2 to 5 by its little finger [3], and
    // Kyle plays every box that has a date that way. It goes in `use`, because the page hides `ask` once a tab is played.
    const hand = fret => ' One finger to a fret, with the index at fret ' + fret + '.';
    const THIRD = { pc: 11, why: 'the major third, where the blue third comes to rest' };
    // The measure a tag closes on: the open 3rd string and a three-finger pinch, as on the other pages.
    const CLOSE = 't3.0:4 m1.0+i2.0+t5.0:4 r:8';
    const SCRUGGS = 'scruggs', MELODIC = 'melodic';

    const base = { style: 'single-string', scale: 'G major pentatonic', played: '', from: MINE, ask: '' };
    const lick = (id, title, job, chords, tab, use, more) => Object.assign({}, base, { id, title, job, chords, tab, use }, more);

    const licks = [
        lick('pent-five', 'Five notes, G to G', 'exercise', ['G', 'G'],
            't3.0 i3.2 t2.0 i1.0 t1.2 i1.5:6 | t1.5 i1.2 t1.0 i2.0 t3.2 i3.0:6',
            'G, then A, B, D and E, then the G above, and back down. A is the 3rd string at fret 2 and E is the 1st string at fret 2. The top G is the 1st string at fret 5, and the other three notes are open strings. The thumb picks on the count and the index between, as on the single-string page.',
            { played: '2026-12-29', from: 'A scale, not a lick. The open strings decide where its notes sit.',
              ask: 'Set it beside the G scale on the single-string page: C and F♯ are the two notes that are gone.' }),

        // ---- The same notes in each style ----
        lick('pent-open-roll', 'Scruggs style: the roll reaches fret 2', 'exercise', ['G', 'G'],
            't4.0h2 i2.0 m1.0 t3.0h2 i2.0 m1.0 t5.0 m1.0 | t3.2s4 i2.0 m1.0 t5.0 m1.2p0 i2.0 t3.0:4',
            'The open strings give a roll G, B and D. The fretting hand adds the other two notes in four moves: a hammer-on to E, the 4th string at fret 2; a hammer-on to A, the 3rd string at fret 2; a slide from that A up to B; and a pull-off from E, the 1st string at fret 2.',
            { played: '2026-12-29', style: SCRUGGS, from: 'Written for this page. Each of the four moves is in a lick on the Scruggs page.',
              ask: 'The first measure is picked as a forward roll, and the second as a forward-reverse roll that stops one note early. Each joined pair shares one count.' }),
        lick('pent-box-0', 'Single-string style: frets 0 to 3', 'position', ['G', 'G'],
            't4.0 i4.2 t3.0 i3.2 t2.0 i2.3 t1.2 i1.0 | t2.0 i3.2 t3.0:12',
            'Every note of the scale inside the first three frets, two to a string, then down to the open 3rd string. One note is there twice: D is the 2nd string at fret 3, and it is the open 1st string too. The middle finger takes fret 2 and the ring finger fret 3.',
            { played: '2026-12-29', from: SHAPE }),
        lick('pent-open-mel', 'Melodic style: no string twice running', 'position', ['G', 'G'],
            'i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 i2.5 m1.0 | i2.0 t4.7 i3.0:12',
            'G up to G and back with every note on a different string from the last. A is the 4th string at fret 7 and E is the 2nd string at fret 5. The top G is the open 5th string.',
            { played: '2026-12-29', style: MELODIC, from: 'The scale on the melodic page with C and F♯ taken out. The strings, frets and picking fingers are that scale’s, which are the method’s [7].',
              ask: 'Listen for each note ringing on under the next.' }),

        // ---- Along the neck ----
        lick('pent-box-2', 'Frets 2 to 5, around the F shape', 'position', ['G', 'G'],
            't4.2 i4.5 t3.2 i3.4 t2.3 i2.5 t1.5 i1.2 | t2.3 i3.4 t3.2 i4.5:10',
            'The G chord in the F shape is four of these eight notes. Home is G, the 4th string at fret 5.' + hand(2),
            { played: '2026-12-29', from: SHAPE }),
        lick('pent-box-4', 'Frets 4 to 8, between the shapes', 'position', ['G', 'G'],
            't4.5 i4.7 t3.4 i3.7 t2.5 i2.8 t1.7 i1.5 | t2.5 i3.7 t3.4 i4.7 t4.5:8',
            'No whole chord shape lies in this one. It joins the box below to the box above, and it is the widest of the five. It starts and ends on G, the 4th string at fret 5.' + hand(5) + ' The hand stays there, and the index reaches back for one note: B, the 3rd string at fret 4.',
            { played: '2026-12-29', from: SHAPE }),
        lick('pent-box-7', 'Frets 7 to 10, around the D shape', 'position', ['G', 'G'],
            't4.7 i4.9 t3.7 i3.9 t2.8 i2.10 t1.9 i1.7 | t2.8:16',
            'The G chord in the D shape is four of these eight notes. Home is G, the 2nd string at fret 8. One note is there twice: A is the 2nd string at fret 10, and A is the 1st string at fret 7.' + hand(7),
            { played: '2026-12-29', from: SHAPE }),
        lick('pent-box-9', 'Frets 9 to 12, under the barre', 'position', ['G', 'G'],
            't4.9 i4.12 t3.9 i3.12 t2.10 i2.12 t1.12 i1.9 | t2.10 i3.12:14',
            'The top of this box is the G chord as a barre at fret 12, which is the open strings an octave up. Home is G, the 3rd string at fret 12. From fret 12 the first box starts again.' + hand(9),
            { played: '2026-12-29', from: SHAPE }),
        lick('pent-high-roll', 'Scruggs style around the D shape', 'fill', ['G', 'G'],
            't3.7 i2.8 m1.9 t5.0 i2.8 m1.7 t5.0 m1.9 | t3.7 i2.8 m1.9 t3.9 i2.8 m1.7 i2.8:4',
            'Hold the top three strings of the D-shape G chord: the index laid flat across fret 7, the middle finger at fret 8 and the little finger at fret 9. Two notes move as you roll. Lift the little finger, and B drops to A, the 1st string at fret 7. Add the ring finger, and D rises to E, the 3rd string at fret 9. The open 5th string is a note of the scale, so it rings through.',
            { played: '2026-12-29', style: SCRUGGS }),
        lick('pent-mel-climb', 'Melodic style: on up to fret 12', 'position', ['G', 'G'],
            'i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 i2.10 m1.9 | t5.0 m1.12 i2.10 m1.9 t5.0:8',
            'The melodic climb carried on past the open 5th string. That open string covers the move: while it rings, the hand goes up the neck to A, the 2nd string at fret 10. B is the 1st string at fret 9 and D is the 1st string at fret 12.',
            { played: '2026-12-29', style: MELODIC, from: 'Written for this page. The three notes above the open 5th string sit where the melodic page puts them, which is where the method’s tab does [7].' }),

        // ---- When the chord changes ----
        lick('pent-to-c-stay', 'To C on G’s five notes', 'to-c', ['G', 'C'],
            't3.0 i3.2 t2.0 i1.0 t2.0 i3.2 t2.0 i1.0 | t1.2 i1.0 t2.0 i3.2 t3.0:8',
            'The line never leaves G’s five notes. As the chord changes it lands on E, the 1st string at fret 2, and it comes to rest on the open 3rd string. Both are notes of the C chord.',
            { played: '2026-12-29' }),
        lick('pent-to-c-follow', 'To C, following the chord', 'to-c', ['G', 'C'],
            't3.0 i3.2 t2.0 i1.0 t2.0 i3.2 t2.0 i1.0 | t1.2 i1.0 t2.1 i3.2 t3.0:8',
            'The same line with one note changed. The B in the second measure is now C, the 2nd string at fret 1, so over the C chord the line is made of C’s own five notes.',
            { played: '2026-12-29', scale: 'G major' }),
        lick('pent-d-to-g-stay', 'From D on G’s five notes', 'd-to-g', ['D', 'G'],
            't1.0 i1.2 t1.0 i2.0 t3.2 i3.0 t4.2 i4.0 | t3.0 i2.0 t1.0 i2.0 t3.0:8',
            'Over D the line starts on the open 1st string and reaches A, the 3rd string at fret 2, on count 3. D and A are the two notes of the D chord that G’s five hold. The open 3rd string after the A only passes.',
            { played: '2026-12-29' }),
        lick('pent-d-to-g-follow', 'From D, following the chord', 'd-to-g', ['D', 'G'],
            't1.0 i1.2 t1.0 i2.0 t3.2 i4.4 t4.2 i4.0 | t3.0 i2.0 t1.0 i2.0 t3.0:8',
            'The same line with one note changed. The passing G in the first measure is now F♯, the 4th string at fret 4, so over the D chord the line is made of D’s own five notes.',
            { played: '2026-12-29', scale: 'G major' }),

        // ---- C and D where the D-shape G chord is, frets 7 to 10 ----
        lick('pent-c-box', 'C’s box, frets 7 to 10', 'position', ['C', 'C'],
            't4.7 i4.10 t3.7 i3.9 t2.8 i2.10 t1.10 i1.7 | t2.8 i3.9 t3.7 i4.10:10',
            'The box at frets 2 to 5 moved up five frets, note for note. Against G’s box at these same frets, both Bs have gone up a fret to C, on the 4th string and on the 1st. Home is C, the 4th string at fret 10.' + hand(7),
            { played: '2026-12-29', scale: 'C major pentatonic', from: SHAPE }),
        lick('pent-d-box', 'D’s box, frets 7 to 10', 'position', ['D', 'D'],
            't4.7 i4.9 t3.7 i3.9 t2.7 i2.10 t1.9 i1.7 | t2.7 i3.9 t3.7:12',
            'The first box, frets 0 to 3, moved up seven frets, note for note. Against G’s box at these same frets, G has gone down a fret to F♯, the 2nd string at fret 7. Home is D, the 3rd string at fret 7.' + hand(7),
            { played: '2026-12-29', scale: 'D major pentatonic', from: SHAPE }),
        lick('pent-c-roll', 'The roll over C', 'fill', ['C', 'C'],
            't3.9 i2.8 m1.10 t5.0 i2.8 m1.7 t5.0 m1.10 | t3.9 i2.8 m1.7 t3.7 i2.8 t3.9 m1.10:4',
            'From the roll over G, two fingers move and the chord is C: the ring finger goes down on E, the 3rd string at fret 9, and the little finger goes up to C, the 1st string at fret 10. The first measure is picked as it was over G. Lift the little finger for A and the ring finger for D. The open 5th string, G, is one of C’s five as well.',
            { played: '2026-12-29', style: SCRUGGS, scale: 'C major pentatonic' }),
        lick('pent-d-roll', 'The roll over D', 'fill', ['D', 'D'],
            't3.7 i2.7 m1.7 t4.0 i2.7 m1.9 t4.0 m1.7 | t3.7 i2.7 m1.7 t3.9 i2.7 m1.7 t3.7:4',
            'Lift every finger but the index, and the chord is D: fret 7 on the top three strings. The little finger adds B, the 1st string at fret 9, and the ring finger adds E, the 3rd string at fret 9. The open 5th string is G, which D’s five leave out, so the thumb picks the open 4th string, D, in its place.',
            { played: '2026-12-29', style: SCRUGGS, scale: 'D major pentatonic' }),
        lick('pent-c-mel', 'The melodic line over C', 'position', ['C', 'C'],
            't4.10 m1.0 i3.9 t5.0 i2.10 m1.10 i2.10 t5.0 | i3.9 m1.0 t4.10:12',
            'C up to C and back, with every note on a different string from the last. The open 1st string gives D and the open 5th string gives G. The index takes E, the 3rd string at fret 9. The other three notes are at fret 10, a finger to each: the middle finger on the 4th string, the ring finger on the 2nd and the little finger on the 1st.',
            { played: '2026-12-29', style: MELODIC, scale: 'C major pentatonic' }),
        lick('pent-d-mel', 'The melodic line over D', 'position', ['D', 'D'],
            'm1.0 t3.9 i2.7 m1.7 i2.7 t3.9 m1.0 i2.0 | t4.7 i2.0 m1.0:12',
            'From D up to A, back past D to the A below, and home, with every note on a different string from the last. The open 1st string gives D and the open 2nd string gives B. The ring finger takes E, the 3rd string at fret 9. The index takes every note at fret 7, laid flat across the top two strings for F♯ and A.',
            { played: '2026-12-29', style: MELODIC, scale: 'D major pentatonic' }),

        // ---- Blue notes ----
        lick('pent-minor-five', 'G minor’s five notes, G to G', 'exercise', ['G', 'G'],
            't3.0 i3.3 t2.1 i1.0 t1.3 i1.5:6 | t1.5 i1.3 t1.0 i2.1 t3.3 i3.0:6',
            'The picking of the five notes at the top of the page, with three notes each moved up one fret: A to B♭, B to C and E to F. G and D stay where they were.',
            { played: '2026-12-29', scale: 'G minor pentatonic', from: 'A scale, not a lick.' }),
        lick('pent-minor-box', 'The minor shape, frets 3 to 6', 'position', ['G', 'G'],
            't4.3 i4.5 t3.3 i3.5 t2.3 i2.6 t1.5 i1.3 | t2.3 i3.5 t3.3 i4.5:10',
            'The first measure is the box at frets 0 to 3 moved up three frets, note for note. Home is still G, the 4th string at fret 5.' + hand(3),
            { played: '2026-12-29', scale: 'G minor pentatonic', from: SHAPE }),
        lick('pent-fill-g-blue', 'Home through the blue third', 'fill', ['G'],
            't1.5 i1.3 t2.3 i3.3 h3.4 i2.3 t4.5:4',
            'Down the minor shape from the G on the 1st string, then a hammer-on from the blue third into B, the 3rd string at fret 4, and home through D. The hammered B lands on count 3.',
            { played: '2026-12-29', scale: 'G minor pentatonic', outside: [THIRD], ask: 'Say if this is not a sound you would use in a bluegrass break.' }),

        // ---- Minor keys ----
        lick('pent-em-roll', 'A roll over E minor', 'fill', ['Em'],
            't4.2 i2.0 m1.2 t5.0 m1.2p0 i2.0 t4.2:4',
            'E minor’s five notes are G major’s five, so this is the open position again with E as home. The chord is fret 2 on the 4th string and on the 1st, over the open 3rd and 2nd strings. The pull-off drops the top E to D, and the last note comes home.',
            { played: '2026-12-29', style: SCRUGGS, scale: 'E minor pentatonic' }),
        lick('pent-am-box', 'A minor, frets 5 to 8', 'position', ['Am', 'Am'],
            't4.5 i4.7 t3.5 i3.7 t2.5 i2.8 t1.7 i1.5 | t2.5 i3.7 t3.5 i4.7:10',
            'Home is A, the 4th string at fret 7. The first measure is the box at frets 4 to 8 with one note moved: B has gone up a fret to C, the 3rd string at fret 5.' + hand(5),
            { played: '2026-12-29', scale: 'A minor pentatonic', from: SHAPE }),

        // ---- For a break ----
        lick('pent-fill-g-mid', 'A fill down the box at frets 4 to 8', 'fill', ['G'],
            't1.5 i1.7 t1.5 i2.5 t3.7 i3.4 t4.7 i4.5',
            'From the G on the 1st string down the box to the G an octave below. Counts 1 and 3 are G and D.',
            { played: '2026-12-29' }),
        lick('pent-fill-g-fall', 'A melodic fall', 'fill', ['G'],
            't5.0 i2.5 m1.0 i2.5 m1.0 i2.0 t4.7 i3.0',
            'From the open 5th string down an octave, each note on a different string from the last. Counts 1 and 3 are G and D.',
            { played: '2026-12-29', style: MELODIC }),
        lick('pent-tag', 'A tag on the five notes', 'tag', ['G', 'G'],
            'm1.2p0 i2.0 t3.2s4 m1.0 t5.0 i2.0 t4.0h2 m1.0 | ' + CLOSE,
            'Three of the four moves from the Scruggs roll near the top of the page, then the close the other pages’ tags use: the open 3rd string and a three-finger pinch.',
            { played: '2026-12-29', style: SCRUGGS })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
