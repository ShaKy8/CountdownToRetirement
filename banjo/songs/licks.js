/*
 * The songs page's tab, one record each.
 *
 * `tab` is the lick, written the way ../lib/tab.js explains at its top. The
 * tab on the page, the spoken version and the sound are all made from it.
 *
 * The first fifteen records are melody only: five songs and three fiddle
 * tunes, Devil's Dream, Arkansas Traveler and Sailor's Hornpipe. Their notes
 * are the ones old prints have, read off scans of those prints, with one
 * measure of the print to one measure of tab, or to two in Will the Circle Be
 * Unbroken. Kyle approved each print after seeing what was read: those of Will
 * the Circle Be Unbroken and the three fiddle tunes on 2026-12-28, the others
 * on 2026-12-25. The tests hold every one of those tabs to its print.
 *
 * The last forty-five records are breaks on those eight tunes, built on
 * their melody tabs.
 * Fifteen are Scruggs style: Red River Valley and Oh! Susanna, which Kyle
 * asked for on 2026-12-25, I'll Twine 'Mid the Ringlets and Wayfaring
 * Stranger, which he asked for on 2026-12-26, and Will the Circle Be
 * Unbroken, Devil's Dream, Arkansas Traveler and Sailor's Hornpipe, which he
 * asked for on 2026-12-28. The other thirty are over the same chords: each of
 * the eight tunes in single-string style and in melodic style. He asked for
 * the first four songs on 2026-12-27 and for the other four tunes on
 * 2026-12-28.
 * Every one but Red River Valley has two tabs, one for each of its melody
 * tabs. The chords are read from the same print: from its piano part, or in
 * Will the Circle Be Unbroken from its four voices. The print of
 * Wayfaring Stranger has none, so Kyle chose another book's page of the tune
 * for them.
 * The breaks on Red River Valley and Wayfaring Stranger have two measures
 * for each measure of their melody tabs, which puts the melody on the beats.
 * The other six have one. The tests hold each to its melody tab note by
 * note, and its chords to the reading of the page they come from.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` and `ask`.
 *
 * Every id starts "brk-", as the ones on the page on building a break do:
 * all but Will the Circle Be Unbroken and the three fiddle tunes were written
 * there first. A test refuses an id that two tabs share.
 */
(function (root) {
    'use strict';

    const BLUE = { pc: 10, why: 'the blue third, a fret below the B it leans on' };
    const bars = (...m) => m.join(' | ');
    // The Scruggs page's forward-reverse roll. The tests hold each measure that uses it to that page.
    const HOME = 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0';

    // The songs, melody only: a print's notes and nothing else. The thumb picks each note that starts on a beat, the index each note between two beats.
    const HAND = 'Which string and finger plays each one is this page’s.';
    const S_UP = 't2.0:4 t1.0:4 t1.0:4 t1.2:4', S_DOWN = 't1.0:4 t2.0:4 t3.0:6 i3.2', S_HALF = 't2.0:4 t2.0:4 t3.2:4 t3.0:4';
    const S_TURN = 't3.2:12 t3.0 i3.2', S_HOME = 't2.0:4 t2.0:4 t3.2:4 t3.2:4', S_END = 't3.0:8 r:8';
    const SUSANNA_VERSE = ['r:12 t3.0 i3.2', S_UP, S_DOWN, S_HALF, S_TURN, 't2.0:4 t1.0:4 t1.0:6 i1.2', S_DOWN, S_HOME, 't3.0:12 t3.0 i3.2',
        S_UP, S_DOWN, S_HALF, S_TURN, S_UP, S_DOWN, S_HOME, S_END];
    const SUSANNA_CHORUS = ['t2.1:8 t2.1:8', 't1.2:4 t1.2:8 t1.2:4', 't1.0:4 t1.0:4 t2.0:4 t3.0:4', S_TURN, S_UP, S_DOWN, S_HOME, S_END];
    const RED_RIVER = ['r:12 t4.0 i3.0', 't2.0:4 t2.0 i3.2 t3.0:4 t3.2 i3.0', 't4.2 i3.0:8 r t4.0 i3.0', 't2.0:4 t2.0 i2.0 t1.0:4 t2.1 i2.0', 't3.2:12 t4.0 i3.0',
        't2.0:4 t2.0 i3.2 t3.0:4 t3.2 i2.0', 't1.0 i2.1:6 r:4 t4.2:4', 't4.0:4 t3.0 i3.2 t2.0:4 t3.2 i3.2', 't3.0:10 r:6'];
    const R_RISE = 't3.2:8 t2.0:4 t1.0:4', R_HOME = 't4.0:12 t3.2:4';
    const RINGLETS_FIRST = ['r:12 t3.2:4', R_RISE, 't3.2:4 t4.4:4 t4.0:4 t4.4:4', 't4.2:8 t4.4:4 t4.2:4', R_HOME, R_RISE, 't1.0:8 t4.4:4 t4.4:4', 't4.4:4 t3.0:4 t3.2:6 i4.4', 't4.2:12 t3.2:4'];
    // The second eight measures, which the print writes out twice: only measures 2 and 8 differ.
    const second = (two, eight) => ['t1.4:8 t1.2:4 t1.0:4', two, 't1.0:8 t2.2:4 t2.0:4', 't3.2:8 t4.4:4 t4.2:4', 't4.0:8 t4.4:4 t3.2:4', 't2.0:4 t3.2:4 t4.4:4 t4.0:4', 't4.2:4 t4.2:4 t4.4:4 t4.2:4', eight];
    const RINGLETS_SECOND = second('t2.0:4 r:4 t3.3:4 t2.0:4', R_HOME).concat(second('t2.0:4 r:4 t2.0:4 t2.0:4', 't4.0:12 r:4'));
    const R_SHARP = { pc: 10, why: 'written A♯ in this key (the print’s G♯), in measure 2 only, a half step under the B on each side of it' };
    // Three beats to a measure. Both parts of the print end on the same four measures.
    const W_END = ['t2.0:6 i3.2 t2.0 i2.0', 't3.2p0 i4.2:4 i3.0 t3.2 i2.0', 't3.2:6 i3.0 t4.2 i4.1', 't4.2:6 r:6'];
    const W_CLIMB = 't1.2:6 i1.0 t1.2 i2.0';
    const WAYFARING_FIRST = ['r:6 i4.2 t4.2 i2.0'].concat(W_END);
    const WAYFARING_SECOND = ['r:6 i2.0 t2.0 i1.0', W_CLIMB, 't2.0 i3.2:4 i2.0 t2.0 i1.0', W_CLIMB, 't3.2:6 i2.0 t1.2 i2.2'].concat(W_END);
    const W_SHARP = { pc: 3, why: 'which the print writes as D♯, a fret under the last note' };
    // Will the Circle Be Unbroken. Its quickest note is a sixteenth, and tab picks nothing between two counts, so a sixteenth is one count here and a measure of the print is two.
    const C_RISE = ['t3.0:8 t3.0:8', '~:8 t2.1:6 i1.0'], C_HIGH = 't1.2:8 t1.2:8', C_FALL = 't2.1:8 t3.2:8';
    const CIRCLE_VERSE = ['r:8 t4.2:6 i4.3'].concat(C_RISE, C_HIGH, '~:8 t1.2:6 i1.0', 't2.1:12 t1.0:4', C_FALL, 't3.0:16', '~:8 t4.2:6 i4.3',
        C_RISE, C_HIGH, '~:8 t2.1:6 i2.1', 't1.0:12 t1.0:4', 't1.0:8 t1.2:8', 't1.0:16', '~:8 r:8');
    const CIRCLE_CHORUS = ['r:8 t2.1:6 i1.0', 't1.2:8 t1.5:8', '~:8 t1.2:6 i1.0', 't2.1:8 t1.2:8', '~:8 t2.1:6 i2.0', 't3.2:12 t1.0:4', C_FALL, 't3.0:16', '~:8 t3.0:6 i3.0',
        't3.2:8 t2.1:8', '~:8 t2.1:6 i1.0', C_HIGH, '~:8 t1.2:6 i1.3', 't1.5:16', '~:8 t1.2:6 i1.0', 't2.1:16', '~:8 r:8'];
    // Devil's Dream, a fiddle tune in two parts. Only measures 1, 2, 5 and 6 differ between them, and 5 and 6 are 1 and 2 again.
    const DREAM_MIDDLE = ['t2.1 i1.2 t3.2 i1.2 t2.1 i1.2 t3.2 i1.2', 't2.1 i1.2 t3.2 i1.2 t1.5 i1.4 t1.2 i1.0'], DREAM_END = ['t2.1 i1.2 t1.0 i2.1 t2.0 i3.0 t3.2 i3.0', 't4.0:4 t3.0:4 t3.0:4 r:4'];
    const dream = (...two) => ['r:12 t1.0:4'].concat(two, DREAM_MIDDLE, two, DREAM_END);
    const DREAM_FIRST = dream('t1.5 i1.4 t1.5 i1.0 t1.5 i1.4 t1.5 i1.0', 't1.5 i1.4 t1.5 i1.0 t1.2 i1.0 t2.1 i2.0');
    const DREAM_SECOND = dream('t2.0 i1.0 t3.0 i1.0 t2.0 i1.0 t3.0 i1.0', 't2.0 i1.0 t3.0 i1.0 t1.2 i1.0 t2.1 i2.0');
    // Arkansas Traveler. The print writes its quick notes in pairs, a dotted sixteenth and a thirty-second. Tab picks nothing between two
    // counts, so both notes of a pair are one count here. Kyle saw that proposed before he asked for the tab. The parts end alike.
    const A_LOW = ['t3.0 i3.2 t2.0 i3.0 t4.2:4 t3.0:4', 't4.0:4 t4.0 i4.0 t4.2:4 t3.0:4'], A_END = ['t1.5 i1.4 t1.5 i1.0 t1.2 i1.5 t1.0 i2.1', 't2.0 i3.0 t3.2 i4.4 t3.0:4 r:4'];
    // One finger to a fret holds each measure of the high part in one place: frets 9 to 12, or 7 to 10. So each of its notes has one place too.
    const A_HIGH = ['t1.12 i1.10 t1.9 i1.12 t1.10 i1.9 t2.10 i1.10', 't1.9 i2.10 t2.8 i1.9 t2.10 i2.7 t1.0:4'];
    const ARKANSAS_FIRST = A_LOW.concat('t3.0:4 t3.0 i3.0 t3.2:4 t3.2:4', 't2.0:4 t2.0:4 t3.2:4 r:4', A_LOW, A_END);
    const ARKANSAS_SECOND = A_HIGH.concat('t2.8 i2.7 t2.8 i1.9 t2.10 i2.9 t2.10 i1.10', 't1.9 i2.10 t1.9 i1.12 t2.10:4 t1.0:4', A_HIGH, A_END);
    const A_SHARP = { pc: 8, why: 'the print’s D♯, in measure 3 only, a half step under the A on each side of it' };
    // Sailor's Hornpipe, which the print calls College Hornpipe. In D its lowest note is the open 4th string. The high run is the single-string page's
    // closed scale coming down, seven frets up, so down to the open D each note has one place and each beat one string. The hand moves while an open D sounds, or
    // after the held A of the second part. The 5th string is left alone: for D it is hooked at fret 7, and has no G.
    const H_TOP = 't2.12 i2.10 t3.12 i3.11', H_END = ['t3.12 i3.11 t3.9 i1.0 t1.0 i2.2 t2.0 i3.2', 't2.0 i1.0 t2.2 i1.2 t1.0 i1.4 t1.2 i1.5', 't1.4:4 t1.0:4 t1.0:4 r:4'];
    const HORNPIPE_FIRST = ['r:12 t1.0 i2.2', 't1.0:4 t4.0:4 t4.0:4 t3.2 i3.0', 't4.4 i3.2 t1.0:4 t1.0 i1.4 t1.2 i1.0', 't1.2:4 t4.2:4 t4.2:4 t1.2 i1.0',
        't4.11 i3.9 t2.10:4 t2.10:4 t2.12 i1.11', 't1.12 i1.11 t2.12 i2.10 ' + H_TOP].concat(H_END);
    // Measures 1 and 3 are a D chord and an E chord, a note at a time. D is on the 2nd string in the first, so that the index has one string to go back and not two.
    const HORNPIPE_SECOND = ['r:12 t3.2 i3.0', 't4.4 i3.2 t2.3 i3.2 t4.4 i3.2 t2.3 i3.2', 't2.0:4 t3.0:4 t3.0:4 t2.0 i3.2', 't3.1 i2.0 t1.2 i2.0 t3.1 i2.0 t1.2 i2.0',
        't2.2:4 t3.2:4 t3.2:4 t3.12 i3.11', 't3.12:4 t2.12:4 ' + H_TOP].concat(H_END);
    const H_SHARP = { pc: 8, why: 'the print’s E natural, in measure 3 only, where the notes are an E chord’s' };
    // The break goes on after the tune's last note, so there the same note is placed by the tune.
    const WB_SHARP = { pc: 3, why: 'which the print writes as D♯, a fret under the tune’s last note' };
    const W_PAIR = 'the print has two quick notes on one syllable, joined by a beam, and the tab plays them as a pull-off';

    // The break on Red River Valley: two measures for each measure of RED_RIVER, so each of its notes is on a beat.
    // The thumb has the melody on the 3rd and 4th strings, the index on the 2nd, the middle on the 1st.
    const RR_LEAD = 'i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 t3.2 m1.0';
    const RED_RIVER_BREAK = ['r:8 t4.0:4 t3.0:4', RR_LEAD, 't3.0 i2.0 t5.0 m1.0 t3.2 i2.0 t3.0 m1.0',
        't4.2 i2.1 t3.0 m1.2 t5.0 i2.1 t3.0 m1.2', 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t3.0 m1.0',
        'i2.0 m1.0 t5.0 m1.0 i2.0 m1.0 i2.0 t5.0', 'm1.0 i2.0 t5.0 m1.0 i2.1 t5.0 i2.0 m1.0',
        // D, then A7 as a bar at fret 2 under the open 5th string, then D7: the three chords the piano has under the long A.
        't3.2 i2.3 t4.0 m1.4 t3.2 i2.2 t5.0 m1.2', 't3.2 i2.1 t5.0 m1.0 t4.0 i2.1 t3.0 m1.0',
        RR_LEAD, 't3.0 i2.0 t5.0 m1.0 t3.2 m1.0 i2.0 t5.0',
        'm1.0 t5.0 i2.1 m1.2 t5.0 i2.1 m1.2 t5.0', 'i2.1 m1.2 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2',
        't4.0 i2.0 t5.0 m1.0 t3.0 i2.0 t3.2 m1.0', 'i2.0 m1.0 t5.0 m1.0 t3.2 m1.0 t3.2 i2.1',
        // The Scruggs page's forward-reverse roll, then the last measure of its tag. A test holds both to that page.
        HOME, 't3.0:4 m1.0+i2.0+t5.0:4 r:8'];
    // The piano part's chords [2], moved from F up to G: one name to a measure, or two for a change on count 3.
    const RED_RIVER_CHORDS = ['', 'G', 'G', 'C', 'G', 'G', 'G', ['D', 'A7'], 'D7', 'G', 'G', 'C', 'C', 'G', ['G', 'D7'], 'G', 'G'];

    // The same song in single-string style, measure for measure with the rolled break and over its chords. The thumb has every note
    // of the tune. Where the tune has no new note on a beat, the thumb's note is one of the chord. The index stays on the thumb's string
    // or goes to a higher one wherever it can, which is why G is at fret 5 in measures 4 and 12, and C in measure 12.
    const RS_LEAD = 't2.0 i2.1 t2.3 i2.1 t2.0 i2.0 t3.2 i2.0', RS_PICKUP = 't4.0 i4.2 t3.0 i3.2', RS_TURN = 't3.0 i2.0 t2.3 i2.0';
    const RED_RIVER_SINGLE = ['r:8 ' + RS_PICKUP, RS_LEAD, RS_TURN + ' t3.2 i2.0 t3.0 i4.3',
        't4.2 i4.4 t3.0 i3.2 t2.1 i2.3 t1.2 i1.0', 't3.3s4 i3.2 t4.5 i4.2 ' + RS_PICKUP,
        't2.0 i2.1 t2.3 i2.1 t2.0 i2.0 t2.0 i2.1', 't1.0 h1.2 t1.5 i1.2 t2.1 i2.3 t2.0 i2.1',
        // Up through the A7's C♯ to D, then down the D7, through its C, to the tune's low D.
        't3.2 i3.0 t4.4 i3.0 t3.2 i2.0 t2.2 i1.2', 't2.3 i2.1 t3.2 i4.4 ' + RS_PICKUP,
        RS_LEAD, RS_TURN + ' t3.2 i3.3 t2.0 i2.1',
        't1.0 h1.2 t2.1 i2.3 t1.2 i1.4 t1.5 i1.2', 't3.5 i3.2 t4.5 i4.4 t4.2 i4.2 t4.5 i4.2',
        't4.0 i4.2 t4.0 i4.4 t3.0 i2.0 t3.2 i2.1', 't2.0 i2.1 t2.3 i2.0 t3.2 i2.1 t3.2 i4.4',
        't3.0 i2.0 t1.0 h1.2 t1.5 i1.2 t2.3 i2.0', RED_RIVER_BREAK[16]];

    // The same song in melodic style, measure for measure with the other two and over the same chords. The tune's A and C go to the next
    // lower string, where the melodic page's scale has them. Under the open 3rd string there is only the 4th, so the scale cannot go on
    // from the tune's low D and E: F♯ is hammered on after the D of the pickup, and the others are followed by notes of the chord.
    const RM_LEAD = 'i2.0 t3.5 m1.0 t3.5 i2.0 m1.0 t4.7 m1.0', RM_PICKUP = 't4.0 h4.4 i3.0 t4.7', RM_TURN = 'i3.0 t4.7 i2.0 m1.0 t4.7 m1.0';
    const RED_RIVER_MELODIC = ['r:8 ' + RM_PICKUP, RM_LEAD, RM_TURN + ' i3.0 m1.0',
        't4.2 i2.1 t3.0 i2.0 t3.5 m1.0 i2.5 m1.4', 't5.0 i2.5 m1.0 i2.0 ' + RM_PICKUP,
        'i2.0 t3.5 m1.0 t3.5 i2.0 t4.7 i2.0 t3.5', 'm1.0 i2.5 t5.0 i2.5 t3.5 m1.0 i2.0 m1.0',
        // Down to the D chord's F♯, up from the A7's C♯, then down the D7, through its C, to the tune's low D.
        't4.7 i3.0 t4.4 m1.0 t3.6 m1.0 i2.5 t5.0', 'm1.4 i2.5 m1.0 i3.5 ' + RM_PICKUP,
        RM_LEAD, RM_TURN + ' i2.0 t3.5',
        'm1.0 i2.5 t3.5 m1.0 i2.5 m1.4 t5.0 i2.5', 't3.5 m1.0 i3.0 m1.0 t4.2 i2.1 t3.0 m1.2',
        't4.0 i2.0 m1.0 i2.0 t3.0 m1.0 t4.7 m1.0', 'i2.0 t3.5 m1.0 i2.0 t4.7 i3.5 t4.7 p4.4',
        // The other two breaks end with the thumb on the 3rd string. Here the thumb has just picked the A, so the index does.
        'i3.0 m1.0 t5.0 i2.5 m1.0 t3.5 i2.0 t4.7', 'i3.0:4 m1.0+i2.0+t5.0:4 r:8'];

    // The break on Oh! Susanna, a tab for the verse and one for the chorus: one measure for each measure of the melody tabs,
    // where most notes are two counts apart, so one note of a roll fits between two of them. Where the tune goes G, A a count
    // apart, the thumb picks the open 3rd string and the A is hammered on.
    const SB_PAIR = 't3.0 h3.2', SB_UP = 'i2.0 t3.0 m1.0 t5.0 m1.0 i2.0 m1.2 t5.0', SB_DOWN = 'm1.0 t5.0 i2.0 m1.0 t3.0 i2.0 m1.0 t3.2';
    // B twice running: the index, then the thumb, as the Foggy Mountain roll starts. Then the chord around the tune's next two notes.
    const SB_TWO = 'i2.0 m1.0 t2.0 m1.0', SB_A7 = SB_TWO + ' t3.2 i2.2 t3.0 m1.2', SB_D7 = SB_TWO + ' t3.2 i2.1 t3.2 m1.0';
    const SB_TURN = 't3.2 i2.3 m1.4 t4.0', SB_LONG_A = SB_TURN + ' i2.3 m1.4 ' + SB_PAIR;
    const SUSANNA_VERSE_BREAK = ['r:12 ' + SB_PAIR, SB_UP, SB_DOWN, SB_A7, SB_LONG_A,
        // Measure 5: the open 1st string is picked again on count 4, so that the tune's quick E can be hammered on.
        'i2.0 t3.0 m1.0 t5.0 m1.0 i2.1 m1.0 h1.2', 'm1.0 t5.0 i2.0 m1.0 t3.0 i2.1 m1.2 t3.2', SB_TWO + ' t3.2 i2.3 t3.2 m1.4', 't3.0 i2.0 m1.0 t5.0 i2.0 m1.0 ' + SB_PAIR,
        SB_UP, SB_DOWN, SB_A7, SB_TURN + ' i2.1 m1.0 ' + SB_PAIR,
        // Measure 14: the piano's diminished chord, C♯ E G B♭, without its B♭. Measure 16 is the Scruggs page's forward-reverse roll.
        SB_UP, 'm1.0 t5.0 i2.0 m1.0 t3.0 i2.2 m1.2 t3.2', SB_D7, HOME];
    // Measure 8 is the last measure of the Scruggs page's tag. A test holds it, and the verse's last measure, to that page.
    const SUSANNA_CHORUS_BREAK = ['i2.1 t3.0 m1.2 t5.0 i2.1 t4.2 m1.2 t5.0', 'm1.2 i2.1 m1.2 t5.0 i2.1 t4.2 m1.2 t5.0', 'm1.0 i2.0 m1.0 t5.0 i2.0 m1.0 t3.0 m1.0', SB_LONG_A,
        SB_UP, SB_DOWN, SB_D7, 't3.0:4 m1.0+i2.0+t5.0:4 r:8'];
    // The piano part's chords [1], which is in G: one name to a measure, or two for a change on count 3.
    const SUSANNA_VERSE_CHORDS = ['', 'G', 'G', ['G', 'A7'], 'D', ['G', 'C'], ['G', 'C'], ['G', 'D'], 'G', 'G', 'G', ['G', 'A7'], ['D', 'D7'], 'G', ['G', 'C♯dim7'], ['G', 'D7'], 'G'];
    const SUSANNA_CHORUS_CHORDS = ['C', 'C', 'G', 'D', ['G', 'G7'], 'G', ['G', 'D7'], 'G'];

    // The same song in single-string style, over the same chords and measure for measure with the melody tabs. Those are already picked
    // the way this style is, so none of their notes moves and the break only fills the gaps, from above wherever it can: that keeps the
    // index off the strings below the thumb's. Where the tune comes back over another chord, the measure comes back with one note
    // changed, which is what each of these four functions takes.
    const ssUp = and3 => 't2.0 i2.1 t1.0 i1.2 t1.0 ' + and3 + ' t1.2 i1.5', ssDown = and3 => 't1.0 i1.2 t2.0 i2.1 t3.0 ' + and3 + ' t3.0 i3.2';
    const ssLong = on3 => 't3.2 i2.0 t1.0 h1.2 ' + on3 + ' i1.0 t3.0 i3.2', ssHome = and3 => 't2.0 i2.1 t2.0 i2.3 t3.2 ' + and3 + ' t3.2 i4.4';
    const SS_HALF = 't2.0 i2.1 t2.0 i2.3 t3.2 i2.2 t3.0 i2.0';
    const SUSANNA_VERSE_SINGLE = ['r:12 t3.0 i3.2', ssUp('i1.4'), ssDown('i2.0'), SS_HALF, ssLong('t1.4'),
        't2.0 i2.1 t1.0 i1.2 t1.0 i1.5 t1.0 i1.2', ssDown('i2.1'), ssHome('i2.3'), 't3.0 i2.0 t1.0 h1.2 t2.3 i2.0 t3.0 i3.2',
        ssUp('i1.4'), ssDown('i2.0'), SS_HALF, ssLong('t2.1'),
        // Measure 16 is a lick of the single-string page's that gets to C, where the chorus starts. A test holds it to that page.
        ssUp('i1.4'), ssDown('i3.3'), ssHome('i2.1'), 't3.0 i3.2 t3.4 i3.0 t3.2 i3.4 t2.3 i2.0'];
    const SUSANNA_CHORUS_SINGLE = ['t2.1 i2.3 t1.2 i1.0 t2.1 i2.0 t2.1 i2.3', 't1.2 i1.0 t1.2 i1.4 t1.5 i1.4 t1.2 i1.5', 't1.0 i1.2 t1.0 i1.2 t2.0 i2.1 t3.0 i2.0', ssLong('t1.4'),
        ssUp('i1.3'), ssDown('i2.0'), ssHome('i2.1'), SUSANNA_CHORUS_BREAK[7]];

    // The same song in melodic style, over the same chords and measure for measure with the melody tabs. The tune's A, C and E go to the
    // next lower string, where the melodic page's scale has them, so G and the A a count after it can both be picked. A gap of one beat
    // gets the scale note the tune skips there. Where it skips none, it gets the next note up, an open string or a note of the chord.
    const SM_UP = 'i2.0 t3.5 m1.0 i2.5 m1.0 t5.0 i2.5 t5.0', smDown = on4 => 'm1.0 t3.5 i2.0 t4.7 i3.0 m1.0 ' + on4 + ' t4.7';
    // The C♯ has just used the 3rd string, so the tune's G is on the 4th.
    const SM_TWO = 'i2.0 t3.5 i2.0 m1.0 ', SM_A7 = SM_TWO + 't4.7 i3.6 t4.5 i2.0', smHome = and3 => SM_TWO + 't4.7 ' + and3 + ' t4.7 p4.4';
    // F♯, G, A: the melodic page's kickoff into a tune that starts on B, which is where the measure after each of these starts.
    const SM_TO_B = 't4.4 i3.0 t4.7', SM_LONG_A = 't4.7 i2.0 m1.0 i2.5 ';
    const SUSANNA_VERSE_MELODIC = ['r:12 i3.0 t4.7', SM_UP, smDown('i2.0'), SM_A7, SM_LONG_A + 'm1.0 ' + SM_TO_B,
        'i2.0 t3.5 m1.0 i2.5 m1.0 i2.0 t3.5 i2.5', smDown('i3.5'), smHome('m1.0'), 'i3.0 t4.7 i2.0 t3.5 m1.0 ' + SM_TO_B,
        // Measure 12: the C of D7 takes the thumb, which a low F♯ would need next.
        SM_UP, smDown('i2.0'), SM_A7, SM_LONG_A + 't3.5 m1.0 i3.0 t4.7',
        // Measure 16: from the high G on it is a lick of the melodic page's that lands on C, where the chorus starts.
        SM_UP, smDown('i3.6'), smHome('i3.5'), 'i3.0 t4.7 i2.0 m1.0 t5.0 m1.3 i2.5 m1.0'];
    // Measure 5 is over G7 and has no F: within reach, the one above the tune's E is on the 1st or the 2nd string, and its D and E have both.
    const SUSANNA_CHORUS_MELODIC = ['t3.5 m1.0 i2.5 m1.0 t3.5 i2.0 t3.5 m1.0', 'i2.5 m1.0 i2.5 m1.4 t5.0 m1.4 i2.5 t5.0', 'm1.0 i2.5 m1.0 t3.5 i2.0 t4.7 i3.0 m1.0', SM_LONG_A + 'm1.0 ' + SM_TO_B,
        SM_UP, smDown('i2.0'), smHome('i3.5'), RED_RIVER_MELODIC[16]];

    // The break on I’ll Twine ’Mid the Ringlets, a tab for each of its melody tabs and a measure for each of theirs. It is in D, as they
    // are: the 5th string is hooked at fret 7, written 7, and sounds A. Every fill is a note of the chord named over it, and the
    // 5th string is left out of the G measures, where its A is not in the chord.
    const RB_RISE = 't3.2 i2.3 t5.7 m1.0 i2.0 t5.7 m1.0 i2.3';
    // Under a note held three beats the hand goes thumb, index, middle twice, as the forward roll does, then the thumb takes the pickup.
    const RB_HOME = 't4.0 i2.3 m1.0 t5.7 i2.3 m1.0 t3.2 i2.3';
    const RINGLETS_FIRST_BREAK = ['r:12 t3.2:4', RB_RISE, 't3.2 i2.3 t4.4 m1.0 t4.0 i2.3 t4.4 m1.0', 't4.2 i2.2 t5.7 m1.2 t4.4 i2.2 t4.2 m1.2', RB_HOME, RB_RISE,
        'm1.0 i2.3 t5.7 i2.3 t4.4 m1.0 t4.4 i2.3',
        // Measure 7 ends on the tune's quick F♯ and measure 8 starts on its E, a count later on the same string: the E is pulled off.
        't4.4 i2.3 t3.0 m1.0 t3.2 i2.3 m1.0 t4.4', 'p4.2 i2.2 m1.2 t5.7 i2.2 m1.2 t3.2 i2.2'];
    // The second eight, twice, as RINGLETS_SECOND has them: only measures 2 and 8 differ. The last measure is the piano's last under
    // the voice: its low note, then one chord on the print's second beat, which is count 3 here.
    const secondBreak = (two, eight) => ['m1.4 t5.7 i2.3 t4.0 m1.2 i2.3 m1.0 t5.7', two, 'm1.0 t3.0 i2.0 t4.0 i2.2 m1.0 i2.0 m1.0', 't3.2 i2.3 t5.7 m1.0 t4.4 i2.3 t4.2 m1.0',
        't4.0 i2.3 t5.7 m1.0 t4.4 i2.3 t3.2 m1.0', 'i2.0 m1.0 t3.2 i2.3 t4.4 m1.0 t4.0 i2.3', 't4.2 i2.2 t4.2 m1.2 t4.4 i2.2 t4.2 m1.2', eight];
    const RINGLETS_SECOND_BREAK = secondBreak('i2.0 m1.0 t3.0 m1.0 t3.3 m1.0 i2.0 t4.0', RB_HOME)
        .concat(secondBreak('i2.0 m1.0 t3.0 m1.0 i2.0 m1.0 i2.0 t4.0', 't4.0:8 m1.4+i2.3+t5.7:4 r:4'));
    // The piano part's chords [4], moved from C up to D: one name to a measure. It has the second eight the same both times.
    const RINGLETS_FIRST_CHORDS = ['', 'D', 'D', 'A7', 'D', 'D', 'D', 'D', 'A7'];
    const RINGLETS_EIGHT_CHORDS = ['D', 'G', 'G', 'D', 'D', 'D', 'A7', 'D'], RINGLETS_SECOND_CHORDS = RINGLETS_EIGHT_CHORDS.concat(RINGLETS_EIGHT_CHORDS);

    // The same song in single-string style, over the same chords and measure for measure with the melody tabs. The tune's higher D is on
    // the 2nd string, so every fretted note is at frets 2 to 5, a finger to a fret. Every beat has a note, a note of the chord where the
    // tune holds one, and what goes between two beats depends on how far apart they are: the scale note between them if there is one,
    // the scale note above both if they are a step apart, the next note of the chord up if they are the same.
    const RS_FALL = 't4.4 i3.0 t4.2 i4.4', rsHome = last => 't4.0 h4.2 t4.4 i3.2 t2.3 i2.0 t3.2 ' + last;
    const RINGLETS_FIRST_SINGLE = ['r:12 t3.2 i3.0', 't3.2 i2.3 t3.2 i2.2 t2.0 i2.2 t2.3 i2.0', 't3.2 i3.0 t4.4 i4.2 t4.0 i4.2 t4.4 i3.0', 't4.2 i4.4 t3.0 i3.2 ' + RS_FALL, rsHome('i3.0'),
        // Measure 5 has the tune's notes of measure 1 again. There the long A is picked twice. Here it goes up to D.
        't3.2 i2.0 t2.3 i2.2 t2.0 i2.2 t2.3 i1.4', 't2.3 i2.0 t3.2 i3.0 t4.4 i3.2 t4.4 i3.2', 't4.4 i3.2 t3.0 i2.0 t3.2 i2.3 t3.2 i4.4', 't4.2 i4.4 t3.0 i3.2 t2.2 i2.0 t3.2 i2.5'];
    // The second eight, twice, as RINGLETS_SECOND has them: only measures 2 and 8 differ, and the last one is the rolled break's.
    const secondSingle = (on3, eight) => ['t1.4 i1.0 t1.4 i1.5 t1.2 i1.4 t2.3 i2.2', 't2.0 i1.0 t3.0 i3.2 ' + on3 + ' i1.0 t2.0 i2.2', 't2.3 i1.2 t1.5 i1.0 t2.2 i2.3 t2.0 i2.2',
        't3.2 i2.3 t3.2 i3.0 ' + RS_FALL, 't4.0 i4.4 t3.2 i3.0 t4.4 i3.0 t3.2 i2.2', 't2.0 i2.2 t3.2 i3.0 t4.4 i4.2 t4.0 i4.4', 't4.2 i3.0 t4.2 i3.0 ' + RS_FALL, eight];
    const RINGLETS_SECOND_SINGLE = secondSingle('t3.3', rsHome('i2.5')).concat(secondSingle('t2.0', RINGLETS_SECOND_BREAK[15]));

    // The same song in melodic style, over the same chords and measure for measure with the melody tabs. The tune's low D, E and F♯ are on
    // the 4th string and nowhere else, so they stay, and where two notes in a row are on that string one of them is slurred. The A, C♯ and
    // high E of the tune go to the next lower string wherever the hand is up at frets 4 to 7. A gap of one beat gets the scale note the
    // tune skips there or, where the tune comes down a step, the note a third above first. No gap has the tune's next note in it.
    const TM_RISE = 't4.7 i2.5 m1.4 t5.7 i2.0 t3.6 m1.0 ', TM_DOWN = 't4.4 i3.2 t4.2 i3.0', tmHome = last => 't4.0 i2.5 m1.4 i2.5 m1.0 i2.0 t4.7 ' + last;
    const RINGLETS_FIRST_MELODIC = ['r:12 t4.7 i3.0', TM_RISE + 'i2.0', 't4.7 i3.0 t4.4 i3.0 t4.0 h4.2 t4.4 i3.2', 't4.2 i2.0 h2.2 i3.2 ' + TM_DOWN, tmHome('i3.0'), TM_RISE + 'i2.5',
        // Measure 7 ends on the tune's quick F♯ and measure 8 starts on its E, a count later on the same string. The F♯ is pulled off, so the
        // E on the beat can be picked. The rolled break does it the other way round.
        'm1.0 i2.0 t4.7 i3.0 t4.4 m1.0 t4.4 i3.6', 't4.4 i2.0 t3.0 i2.0 t3.2 i2.0 t4.5 p4.4', 't4.2 m1.0 i2.5 m1.0 t3.6 i2.0 t4.7 i2.5'];
    // The second eight, twice, as RINGLETS_SECOND has them: only measures 2 and 8 differ, and the last one is the rolled break's.
    const secondMelodic = (on3, eight) => ['m1.4 t5.7 m1.4 t5.7 i2.5 t3.6 m1.0 t3.6', 'i2.0 t4.7 i3.0 m1.0 ' + on3 + ' m1.0 i2.0 t3.6', 'm1.0 i2.0 t3.0 i2.0 t3.6 i2.5 t3.4 m1.0',
        't4.7 i2.0 m1.0 i3.0 ' + TM_DOWN, 't4.0 i2.5 m1.0 i2.0 t4.4 i3.0 t4.7 m1.0', 'i2.0 m1.0 t3.2 i2.2 t4.4 i3.2 t4.0 h4.4', 't4.2 i3.0 t4.2 i2.2 ' + TM_DOWN, eight];
    const RINGLETS_SECOND_MELODIC = secondMelodic('t3.3', tmHome('i2.5')).concat(secondMelodic('i2.0', RINGLETS_SECOND_BREAK[15]));

    // The break on Wayfaring Stranger, a tab for each of its melody tabs and two measures for each measure of theirs, so each note
    // of the tune but the quick G of W_PAIR is on a beat, and the three pickup notes are a measure of their own. The thumb has the
    // tune on the 3rd and 4th strings, the index on the 2nd, the middle on the 1st. Every fill is a note of the chord named over it,
    // and the 5th string is left out under Am, B and D, where its G is not in the chord.
    const WB_LINE = ['i2.0 m1.2 t5.0 m1.2 i2.0 m1.2', 't3.2 m1.2 i2.0 m1.2 t2.0 m1.2', 't3.2 p3.0 t4.2 i2.1 t5.0 m1.2',
        't3.0 i2.0 t3.2 m1.2 i2.0 m1.2', 't3.2 i2.1 m1.2 t3.2 i2.1 m1.2', 't3.0 i2.0 t4.2 m1.2 t4.1 i2.0'];
    const WAYFARING_FIRST_BREAK = ['t4.2:4 t4.2:4 i2.0:4'].concat(WB_LINE, 't4.2 i2.0 m1.2 t5.0 i2.0 m1.2');
    const WB_CLIMB = ['i2.0 m1.0 i2.0 t3.0 m1.0 t5.0', 'm1.2 i2.1 t3.0 m1.2 i2.1 t3.0', 'm1.0 i2.0 m1.2 t5.0 i2.0 m1.0'];
    // Measure 8 starts on B where the melody tab has A. Kyle chose that on 2026-12-26, for the break only: the chord there is G, which has no A.
    const WAYFARING_SECOND_BREAK = WB_CLIMB.concat('i2.0 m1.0 t3.2 i2.3 m1.4 t4.0', WB_CLIMB, 'i2.0 m1.0 t3.0 i2.0 m1.0 t5.0',
        'i2.0 t3.0 m1.2 t5.0 i2.2 m1.2', WB_LINE, 't4.2:4 m1.2+i2.0+t5.0:8');
    // The chords of the other book's page [8], moved from F minor down to E minor: one name to a measure, two for a change on
    // count 3, or three, one for each beat, for a change on count 2. The second part ends on the first part's eight measures.
    const WAYFARING_FIRST_CHORDS = ['Em', 'Em', 'Em', 'C', 'Em', 'Am', ['Em', 'B'], 'Em'];
    const WAYFARING_SECOND_CHORDS = [['D', 'G', 'G'], 'C', 'G', ['G', 'D', 'D'], ['D', 'G', 'G'], 'C', 'G', 'G'].concat(WAYFARING_FIRST_CHORDS);

    // The same song in single-string style, over the same chords and as long as the rolled break. The beats are the thumb's, and every
    // note of the tune is where the melody tab has it but for measure 8's B, which is the rolled break's. The index picks the quick G of
    // W_PAIR. But for its D♯ and C♯ the tune has five notes, E G A B D. A gap of one beat gets the one that lies between the tune's two
    // notes or, where none does, the next one above both or the open string under the first. After D♯ and C♯ it gets a note of the chord.
    // So does every beat of a held note. C and D♯ are at fret 1 and the high G is at fret 5: an open string always comes between them.
    const WS_LINE = ['t2.0 i2.3 t1.2 i1.5 t1.2 i1.0', 't3.2 i3.0 t2.0 i2.3 t2.0 i2.3', 't3.2 i3.0 t4.2 i3.2 t2.1 i2.0',
        't3.0 i3.4 t3.2 i3.0 t2.0 i2.3', 't3.2 i2.1 t1.2 i1.0 t2.1 i2.0', 't3.0 i3.2 t4.2 i3.0 t4.1 i4.4'];
    // Both measures 8 end on a hammer-on, so the next measure can start on either finger: the rolled second part starts on the index.
    const WAYFARING_FIRST_SINGLE = ['t4.2 i4.0 t4.2 i3.0 t2.0 i2.3'].concat(WS_LINE, 't4.2 i3.0 t4.2 i4.0 t3.0 h3.2');
    const WS_GOING = 't2.0 i2.3 t2.0 i1.2 t1.0 i1.5', WS_SEE = 't1.0 i1.5 t1.2 i1.0 t2.0 i2.3';
    const WAYFARING_SECOND_SINGLE = [WS_GOING, 't1.2 i1.0 t2.1 i2.0 t2.1 i1.2', WS_SEE, 't2.0 i2.3 t3.2 i3.0 t4.4 i3.2',
        WS_GOING, 't1.2 i1.5 t1.2 i1.0 t2.1 i1.2', WS_SEE, 't2.0 i2.3 t1.5 i1.2 t1.0 h1.2', 't2.0 i2.3 t1.2 i1.0 t2.2 i1.2'].concat(WS_LINE, WAYFARING_SECOND_BREAK[15]);

    // The same song in melodic style, over the same chords and as long as the rolled break, with the rolled break's B in measure 8:
    // Kyle asked for that here too. A gap of one beat gets one note, and where the tune goes next picks it. The same note again gets the
    // next one up the scale, a skip gets a note in between, a step down the third above and a step up the third below. From the low E the
    // next one up is on the same string, so the line takes the one after it, and the B under D♯ is lower than the banjo goes, so the line
    // has it an octave up. Every beat of a held note gets a note of the chord. The low E and F♯ are both on the 4th string, so F♯ is
    // hammered on after E, or pulled off from a G on that string before it. The first tab keeps the hand at frets 2 to 5, but for the D♯
    // at fret 1. The second has it at frets 4 to 7 and goes down to the first tab's place at measure 11.
    const WM_LINE = ['i3.2 t4.4 i2.0 t3.5 i2.0 m1.0', 't3.2 p3.0 t4.2 i2.0 t3.5 m1.0', 'i3.0 t4.2 i3.2 t4.4 i2.0 m1.0',
        't3.2 i2.0 t3.5 m1.0 t3.5 i2.0', 't4.5 p4.4 t4.2 i3.0 t4.1 i2.0'];
    const WAYFARING_FIRST_MELODIC = ['t4.2 i3.0 t4.2 h4.4 i2.0 t3.5', 'i2.0 m1.0 t5.0 m1.4 i2.5 m1.0'].concat(WM_LINE, 't4.2 h4.4 i3.0 h3.2 i2.0 m1.0');
    const WM_GOING = 'i2.0 t3.5 i2.0 t3.5 m1.0 t3.4', WM_SEE = 'm1.0 t3.4 i2.5 m1.0 i2.0 t3.5';
    // Measure 9 ends on the 2nd string, so the B that starts measure 10 is on the 3rd.
    const WAYFARING_SECOND_MELODIC = [WM_GOING, 'i2.5 m1.4 t5.0 m1.4 i2.5 t3.5', WM_SEE, 'i2.0 m1.0 t4.7 i3.0 t4.4 m1.0',
        WM_GOING, 'i2.5 m1.0 t3.5 m1.0 i2.5 t5.0', WM_SEE, 'i2.0 t4.7 i3.0 t4.7 i2.0 t3.5',
        'i2.0 m1.0 i2.5 m1.0 t3.6 i2.5', 't3.4 m1.0 t5.0 m1.4 i2.5 m1.0'].concat(WM_LINE, WAYFARING_SECOND_BREAK[15]);

    // The break on Will the Circle Be Unbroken, a tab for each of its melody tabs and a measure for each of theirs. Where the tune has a note
    // of three counts and then a quick one, one finger picks both and the other two go between them. That puts the quick D on the 2nd
    // string wherever E comes next, because the middle finger has the E. Count 1 is always the tune's: a note held over a barline is
    // picked again there. Every fill is a note of the chord named over it, and the 5th string is left out under F and D7, where its G is
    // not in the chord.
    const CB_LOW = 't4.2 i2.1 m1.2 t4.3', CB_UP = 'i2.1 m1.2 t5.0 i2.3', CB_DOWN = 'm1.2 i2.1 t5.0 m1.0', CB_G = 'm1.0 i2.0 t3.0 m1.0';
    // The third of these is the Scruggs page's middle-leading roll over C, and the second of CB_TURN its forward roll. A test holds both to that page.
    const CB_RISE = ['i3.0 m1.2 t5.0 m1.2 t3.0 i2.1 m1.2 t5.0', 'i3.0 m1.2 t5.0 m1.2 ' + CB_UP, 'm1.2 i2.1 m1.2 t5.0 m1.2 i2.1 m1.2 t5.0'];
    const CB_TURN = ['i2.1 m1.3 t4.3 m1.3 t3.2 i2.1 t4.3 m1.3', 't3.0 i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2'], CB_LONG_D = CB_G + ' i2.0 t5.0 m1.0 i2.0';
    const CIRCLE_VERSE_BREAK = ['r:8 ' + CB_LOW].concat(CB_RISE, 'm1.2 i2.1 t3.0 i2.1 ' + CB_DOWN, 'i2.1 m1.3 t3.2 i2.1 m1.3 t4.3 m1.0 t3.2', CB_TURN,
        't3.0 i2.1 t5.0 m1.2 ' + CB_LOW, CB_RISE, 'm1.2 i2.1 t3.0 m1.2 i2.1 m1.2 t5.0 i2.1',
        // Measure 14: the hymn's D7 is D, F♯ and C, with no A.
        CB_LONG_D, 'm1.0 i2.1 t4.4 i2.1 m1.2 i2.1 t4.0 i2.1', CB_LONG_D, CB_G + ' r:8');
    // Open strings come before the high G and after it, while the hand goes up to fret 5 and back.
    const CB_BACK = 'm1.5 t5.0 i3.0 t5.0 ' + CB_DOWN;
    const CIRCLE_CHORUS_BREAK = ['r:8 ' + CB_UP, 'm1.2 i2.1 t5.0 i3.0 m1.5 i2.5 t5.0 i2.5', CB_BACK, 'i2.1 m1.2 t5.0 i2.1 m1.2 t3.0 i2.1 t5.0', 'm1.2 i2.1 t3.0 m1.2 i2.1 m1.2 t5.0 i2.0',
        't3.2 i2.1 m1.3 t3.2 i2.1 t4.3 m1.0 t3.2'].concat(CB_TURN, 't3.0 i2.1 t5.0 m1.2 t3.0 i2.1 m1.2 t3.0',
        'h3.2 i2.1 m1.3 t4.3 i2.1 m1.3 t3.2 m1.3', 'i2.1 m1.3 t4.3 m1.3 ' + CB_UP, CB_RISE[2], 'm1.2 i2.1 t3.0 i2.1 m1.2 i2.1 t5.0 m1.3',
        's1.5+t5.0 i2.5 m1.5 t5.0 i2.5 m1.5 t5.0 i2.5', CB_BACK, 'i2.1 m1.2 t5.0 i2.1 m1.2 t5.0 i2.1 m1.2', 't2.1:4 m1.2+i2.1+t5.0:4 r:8');
    // The chords of the hymn's four voices [12], moved from A♭ up to C: one name to a measure, two for a change on count 3.
    const CIRCLE_VERSE_CHORDS = [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'G', 'D7', 'G', 'G'];
    const CIRCLE_CHORUS_CHORDS = [['', 'C'], 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'F', ['F', 'C'], 'C', 'C', 'C', 'C', 'C', 'C'];

    // The same song in single-string style, over the same chords and measure for measure with the melody tabs. The index always picks the
    // string the thumb has just picked, so the string changes only between beats. For that the quick D between C and E is on the 2nd
    // string, as in the rolled break, and the two G's that end measure 8 of the chorus are on the 4th. After every note of the tune that
    // lasts two beats or more, the line comes into the next one from a step or a half step away.
    // A long note over C gets one of two runs, both of the five notes of C major pentatonic: from G it is CS_UP and CS_TOP, with an E♭
    // hammered up to E, and from E it is CS_DOWN and CS_UP. Both end on D, a step from C and from E.
    const CS_UP = 't3.0 i3.2 t2.1 i2.3', CS_TOP = 't1.1h2 i1.5 t1.2 i1.0', CS_DOWN = 't1.2 i1.0 t3.5 i3.2';
    // A note, a step the other way, the note again and the step on: under the tune's three counts and a quick note, and in a gap of a third.
    const CS_TO_G = 't4.2 i4.0 t4.2 i4.3', CS_TO_HIGH_G = 't1.2 i1.0 t1.2 i1.3', CS_TO_E = 't2.1 i2.0 t2.1 i2.3', CS_TO_C = 't1.2 i1.3 t1.2 i1.0', CS_TO_A = 't2.1 i2.3 t2.1 i2.0';
    const CS_START = ['t3.0 i3.2 t3.5 i3.2 ' + CS_UP, CS_TOP + ' ' + CS_TO_E, 't1.2 i1.3 t1.5 i1.3 ' + CS_DOWN], CS_FOUR = CS_UP + ' ' + CS_TO_C;
    const CS_CLIMB = ' t4.3 i4.5 t3.2 i3.5 t1.0 i1.2', CS_MIDDLE = [CS_TO_A + ' t3.2 i3.0 t4.3 i4.4', CS_UP + ' ' + CS_TOP];
    const CIRCLE_VERSE_SINGLE = ['r:8 ' + CS_TO_G].concat(CS_START, CS_FOUR, 't2.1 i2.3' + CS_CLIMB, CS_MIDDLE, 't3.5 i3.2 t4.5 i4.3 ' + CS_TO_G, CS_START, CS_UP + ' t2.1 i2.0 t2.1 i2.1',
        // Measure 14 has D7's F♯ and C on beats, and goes past the tune's E and its D by a step to get them.
        't1.0 i1.2 t3.0 i3.2 t2.0 i2.1 t1.0 i1.2', 't1.0 i1.2 t1.4 i1.3 t1.2 i1.0 t2.1 i2.2',
        // The open strings are the G chord. The thumb goes down them, and the index adds the next note up the scale on each.
        't1.0 i1.2 t2.0 i2.1 t3.0 i3.2 t4.0 i4.2', 't3.0 i3.2 t2.0:4 r:8');
    const CIRCLE_CHORUS_SINGLE = ['r:8 ' + CS_TO_E, CS_TO_HIGH_G + ' t1.5 i1.2 t3.5 i3.2', CS_FOUR, CS_TO_E + ' ' + CS_DOWN, 't3.0 i3.2 t2.1 i2.0 ' + CS_TO_A, 't3.2 i3.0' + CS_CLIMB].concat(CS_MIDDLE,
        't3.5 i3.2 t3.0 i3.2 t4.5 i4.3 t4.5 i4.5', 't3.2 i3.0 t3.2 i3.4 t2.1 i2.3 t3.2 i3.0', 't4.3 i4.5 t3.2 i3.4 ' + CS_TO_E, CS_START[2], CS_UP + ' ' + CS_TO_HIGH_G,
        't1.5 i1.7 t1.5 i1.3 ' + CS_DOWN, CS_FOUR, 't2.1 i2.3 ' + CS_TOP + ' t2.1 i2.0', CIRCLE_CHORUS_BREAK[16]);

    // Melodic style. Two beats are four notes: one of the tune's or of the chord, then the three notes of the scale that lead into the next one.
    // Over C the A or the B under it is left out, so that the beats have G, C and E and not G, B and D: D C B goes to G with no A.
    const CM_TO_C = 'i2.5 m1.3 i2.5 m1.0', CM_TO_E = 't3.5 i2.0 t3.5 m1.0', CM_TO_A = 't3.5 m1.0 t3.5 i2.0', CM_TO_HIGH_G = 'i2.5 m1.0 i2.5 m1.3', CM_UP = 't3.0 i2.0 t3.5 m1.0', CM_DOWN = 'i2.5 m1.0 t3.5 i2.0';
    // E up to the high G, and that G down to C.
    const CM_TOP = 'i2.5 m1.3 t5.0 m1.3', CM_FROM_TOP = 't5.0 m1.3 i2.5 m1.0';
    // The low E and F are on one string with none below it, so an A is pulled off between them and both can be picked.
    const CM_LOW = 't4.2 i3.2 p3.0 t4.3';
    // The two runs, a measure each.
    const CM_RUN = CM_UP + ' ' + CM_TO_C, CM_ARCH = CM_TOP + ' ' + CM_DOWN, CM_START = ['i3.0 m1.0 t3.5 i2.0 ' + CM_UP, CM_TO_C + ' ' + CM_TO_E, CM_ARCH], CM_SIX = CM_TO_A + ' t4.7 m1.0 t3.5 i2.0';
    const CIRCLE_VERSE_MELODIC = ['r:8 ' + CM_LOW].concat(CM_START, CM_RUN, 't3.5 i2.0 t3.5 i2.5 m1.3 i2.5 m1.0 i2.5', CM_SIX, CM_RUN, 't3.5 i2.0 t4.5 p4.3 ' + CM_LOW, CM_START,
        't3.5 m1.0 i2.5 m1.0 t3.5 i2.5 t5.0 i3.5', 'm1.0 t3.5 i2.0 m1.0 t5.0 i2.5 m1.0 i2.5', 'm1.0 i2.0 t3.5 m1.0 i2.5 t5.0 m1.4 i2.5', 'm1.0 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0', CM_FROM_TOP + ' r:8');
    const CIRCLE_CHORUS_MELODIC = ['r:8 ' + CM_TO_E, CM_TO_HIGH_G + ' ' + CM_FROM_TOP, 't3.5 i2.5 t5.0 m1.3 ' + CM_TO_C, CM_TO_E + ' ' + CM_DOWN, 't3.5 m1.0 i2.5 m1.0 ' + CM_TO_A, 't4.7 i2.0 t3.5 i2.5 m1.3 i2.5 m1.0 i2.5', CM_SIX,
        CM_UP + ' ' + CM_TOP, CM_DOWN + ' t3.0 i2.5 t5.0 i3.0', 't4.7 i3.0 t4.7 i2.0 t3.5 i2.5 m1.3 i2.5', 't3.5 i2.0 t4.7 i2.0 ' + CM_TO_E, CM_ARCH, CM_UP + ' ' + CM_TO_HIGH_G,
        't5.0 m1.7 t5.0 m1.3 ' + CM_DOWN, CM_RUN, 't3.5 m1.0 i2.5 m1.3 ' + CM_FROM_TOP, CIRCLE_CHORUS_BREAK[16]];
    // The break on Devil’s Dream, a tab for each part and a measure for each of its melody tab's. The tune has a note on every count, so the
    // rolls are made of its own notes. Two notes a step apart on one string are a pick and a pull-off, and the high G is always the open
    // 5th string. Every note on a beat is the tune's. Between beats, one gives way to a note of the chord where the hand needs it to.
    const DB_HIGH = 't5.0 m1.4 t5.0 i2.3', DB_OPEN = 'i2.0 m1.0 t3.0 m1.0', DB_DOWN = 'm1.2 p1.0 i2.1 p2.0';
    // The tune has C E A E under both of these. Over D7 the middle finger plays the open string in place of the E.
    const DB_D7 = 'i2.1 m1.0 t3.2 m1.0', DB_AM = 'i2.1 m1.2 t3.2 m1.2';
    // Measures 5 and 6 are 1 and 2 again, and both parts end on the same two measures.
    const dreamBreak = (pickup, one, two, three, four) => [pickup, one, two, three, four, one, two, 'i2.1 m1.2 p1.0 t3.2 i2.0 t3.0 h3.2 m1.0', 't4.0 i2.0 t3.0 i2.0 m1.0+t3.0:4 r:4'];
    const DREAM_FIRST_BREAK = dreamBreak('r:12 m1.0 i2.0', DB_HIGH + ' ' + DB_HIGH, DB_HIGH + ' ' + DB_DOWN, DB_D7 + ' ' + DB_D7, DB_D7 + ' t5.0 m1.4 p1.2 i2.3');
    const DREAM_SECOND_BREAK = dreamBreak('r:12 m1.0 t5.0', DB_OPEN + ' ' + DB_OPEN, 'i2.0 m1.0 t3.0 i2.0 ' + DB_DOWN, DB_AM + ' ' + DB_AM, DB_AM + ' t5.0 m1.4 p1.2 p1.0');
    // The piano part's chords [14], moved from A down to G: one name to a measure, or two for a change on count 3. The piano rests under both pickups.
    const DREAM_FIRST_CHORDS = ['', 'G', 'G', 'D7', 'D7', 'G', 'G', ['Am', 'G'], 'G'], DREAM_SECOND_CHORDS = ['', 'G', 'G', 'Am', ['Am', 'D7'], 'G', 'G', ['Am', 'G'], 'G'];
    // The same tune in single-string style, over the same chords. The thumb has the tune's note on every beat, on a string the line can stay on.
    // Between beats the index has the tune's own note where the hand has it on that string, open or inside four frets. Where it does not, it has
    // the next note of the scale there, or changes string for the tune's own if the tune leaps up a sixth or more to the next beat.
    const DS_HIGH = 't1.5 i1.4 t1.5 i1.0', DS_DOWN = 't1.2 i1.0 t2.1 i2.0', DS_TOP = 't1.5 i1.4 t1.2 i1.0';
    // The tune has C E A E under the first two of these, and B D G D under the third.
    const DS_WALK = 't3.5 i3.4 t3.2 i3.4', DS_PAIRS = 't2.1 i2.3 t3.2 i3.4', DS_OPEN = 't2.0 i2.3 t3.0 i3.2';
    // Five notes leave that rule for a change: the A at fret 7, in the first part, and in both parts the half steps of measure 7.
    const dreamSingle = (pickup, one, two, three, four, five) => [pickup, one, two, three, four, five, two, 't2.1 i2.2 t2.3 i2.1 t3.4 i3.3 t3.2 i3.0', 't4.0 i4.4 t4.5 i4.4 t4.5:4 r:4'];
    const DREAM_FIRST_SINGLE = dreamSingle('r:12 t1.0 i1.4', DS_HIGH + ' ' + DS_HIGH, DS_HIGH + ' ' + DS_DOWN, DS_WALK + ' ' + DS_WALK, 't3.5 i3.4 t3.2 i1.2 ' + DS_TOP, 't1.5 i1.4 t1.5 i1.7 ' + DS_HIGH);
    const DREAM_SECOND_SINGLE = dreamSingle('r:12 t2.3 i2.1', DS_OPEN + ' ' + DS_OPEN, 't2.0 i2.3 t3.0 i1.0 ' + DS_DOWN, DS_PAIRS + ' ' + DS_PAIRS, 't2.1 i2.3 t3.2 i1.2 ' + DS_TOP, DS_OPEN + ' ' + DS_OPEN);
    const DS_HALF_STEPS = [{ pc: 1, why: 'a half step between C and D, in measure 7 only' }, { pc: 10, why: 'a half step between B and A, in measure 7 only' }];
    // The same tune in melodic style, over the same chords. Every note of it goes where the melodic page's G scale has it. No two different
    // ones that follow each other are on one string there, so all 120 are picked. The rolled break's DB_OPEN is a measure like that already.
    const DM_HIGH = 't5.0 m1.4 t5.0 m1.0', DM_DOWN = 'i2.5 m1.0 t3.5 i2.0', DM_SHAPE = 't3.5 i2.5 t4.7 i2.5';
    // Measure 7 ends B, G, A, G on the 2nd, 3rd, 4th and 3rd strings. The index cannot have both B and G, nor the thumb both G and A, so the
    // hand moves over a string. In measure 8 the low F♯ is on the string of the low D before it, the lowest there is, so it is hammered on.
    const dreamMelodic = (pickup, two) => [pickup, two + ' ' + two, two + ' ' + DM_DOWN, DM_SHAPE + ' ' + DM_SHAPE, DM_SHAPE + ' t5.0 m1.4 i2.5 m1.0', two + ' ' + two, two + ' ' + DM_DOWN,
        't3.5 i2.5 m1.0 t3.5 m2.0 i3.0 t4.7 i3.0', 't4.0 h4.4 i3.0 t4.4 i3.0:4 r:4'];
    const DREAM_FIRST_MELODIC = dreamMelodic('r:12 m1.0 i2.5', DM_HIGH), DREAM_SECOND_MELODIC = dreamMelodic('r:12 m1.0 t3.5', DB_OPEN);
    const DM_REACH = { m2: 'B, G, A and G in measure 7 are on the 2nd, 3rd, 4th and 3rd strings, and no finger can have two of them running' };

    // The break on Arkansas Traveler, a tab for each part and a measure for each of its melody tab's. Every note of the tune on a beat is here
    // at its own pitch. The thumb has them in measures 1 and 2 of the first part, and the index in measures 3 and 4. That leaves the thumb
    // free for the open 5th string, or over D for the open 4th.
    const AB_HALF = ' t4.2 i2.0 t3.0 m1.0', AB_LOW = ['t3.0 h3.2 i2.0 m1.0' + AB_HALF, 't4.0 i2.0 t4.0 m1.0' + AB_HALF];
    // Both parts end on the same two measures, up to the last note: the first part rolls on, and the second stops on a pinch.
    const abEnd = last => ['t5.0 m1.4 t5.0 i2.3 m1.2 t5.0 i2.3 p2.1', 'i2.0 t3.0 h3.2 t4.4 ' + last];
    const ARKANSAS_FIRST_BREAK = AB_LOW.concat('i3.0 m1.0 i3.0 t5.0 i3.2 m1.4 i3.2 t4.0', 'i2.0 m1.0 i2.0 t5.0 i3.2 m1.4 t4.0 h4.4', AB_LOW, abEnd('i3.0 m1.0 t5.0 i2.0'));
    // The second part is where the melody tab has it, at frets 7 to 12. Measure 6 is measure 2 with its last note held, for the hand to come down.
    const AB_HIGH = 'm1.12 p1.10 i2.12 t5.0 m1.10 p1.9 i2.10 m1.10', abDown = last => 'i2.12 p2.10 t5.0 m1.9 i2.10 p2.7 ' + last;
    const ARKANSAS_SECOND_BREAK = [AB_HIGH, abDown('m1.0 i2.7'), 't5.0 i2.7 t5.0 m1.9 i2.10 p2.9 t2.10 m1.10', 'i2.12 p2.10 t2.12 m1.12 i2.10 m1.12 t4.12 i3.11', AB_HIGH, abDown('m1.0:4')].concat(abEnd('m1.0+i3.0:4 r:4'));
    // The piano part's chords [17], moved from D down to G: one name to a measure, or two for a change on count 3.
    const ARKANSAS_FIRST_CHORDS = ['G', 'G', ['G', 'D'], ['G', 'D'], 'G', 'G', ['G', 'C'], ['D', 'G']];
    const ARKANSAS_SECOND_CHORDS = [['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'D7'], ['G', 'D'], ['G', 'C'], ['D', 'G']];
    // The same tune in single-string style, over the same chords. All of it is here, picked, at its own count and pitch. The hand has one
    // place in each part, frets 2 to 5 and then frets 9 to 12, and the notes are on the strings that keep it there. Each place has a shape
    // for every chord it needs, and the gaps are filled from those.
    const AS_LOW = 't3.0 i3.2 t3.4 i3.0 t4.2 i4.4 t4.5 i4.2', asRise = last => 't4.0 i4.5 t4.0 i4.0 t4.2 i4.4 t4.5 ' + last;
    const asFall = last => 't2.12 i2.10 t3.12 i2.12 t2.10 i3.11 ' + last, asEnd = last => ['t1.5 i1.4 t1.5 i1.0 t2.5 i1.5 t2.3 i3.5', 't3.4 i3.0 t3.2 i4.4 ' + last];
    const ARKANSAS_FIRST_SINGLE = [AS_LOW, asRise('i4.4'), 't4.5 i3.4 t4.5 i4.5 t3.2 i2.3 t3.2 i3.5', 't3.4 i2.3 t3.4 i3.0 t3.2 i2.3 t4.0 i4.4', AS_LOW, asRise('i2.3')].concat(asEnd('t3.0 i2.0 t1.0:4'));
    // Measure 1 of the second part is in that place already in the melody tab. Measure 4 is the rolled break's, string for string.
    const ARKANSAS_SECOND_SINGLE = [A_HIGH[0], asFall('t4.12 i3.11'), 't3.12 i3.11 t3.12 i2.12 t2.10 i2.9 t2.10 i1.10', 't2.12 i2.10 t2.12 i1.12 t2.10 i1.12 t4.12 i3.11', A_HIGH[0], asFall('t1.0:4')].concat(asEnd('t3.0:4 r:4'));
    // The same tune in melodic style, over the same chords. All of it is here and picked, two low D's an octave up. The hand is where the
    // single-string break has it. Where two quick notes would be on one string of the melodic page's scale, one of them is at another place
    // for it: the low G on the 4th string, the low A and the high F♯ on the 3rd, the high B on the 2nd or the 5th.
    const AM_LOW = ['t4.5 i3.2 m2.0 i3.0 t4.2 h4.4 i3.0 m1.0', 't4.0 h4.2 t4.0 m1.0 t4.2 h4.4 i3.0 m1.0'];
    const AM_REACH = { m2: 'G, A, B, G and E at the start of measures 1 and 5 go from the 4th string to the 2nd and back, and with the thumb on the B the thumb and the index would cross' };
    const amEnd = last => ['t5.0 m1.4 t5.0 m1.0 i2.5 t5.0 m1.0 t3.5', 'i2.0 t4.5 i3.2 t4.4 ' + last];
    const ARKANSAS_FIRST_MELODIC = AM_LOW.concat('i3.0 t4.4 i3.0 t4.5 i3.2 t4.4 i3.2 m1.0', 'i2.0 t3.5 i2.0 t4.5 i3.2 m1.0 t4.4 i3.2', AM_LOW, amEnd('i3.0 t5.0 m1.0 i2.0'));
    // The picking is the Scruggs page's rolls: forward-reverse after the first note of measure 1, backward in measures 2, 4 and 6. The tests hold it to that page.
    const AM_HIGH = 'm1.12 t5.10 i2.12 m1.12 t5.10 m1.9 i2.10 t5.10', amDown = last => 'm1.9 i2.10 t5.0 m1.9 i2.10 t3.11 ' + last;
    const ARKANSAS_SECOND_MELODIC = [AM_HIGH, amDown('m1.0 i2.10'), 't5.0 i3.11 t5.0 m1.9 i2.10 t3.13 i2.10 t5.10', 'm1.9 i2.10 t5.9 m1.12 i2.10 t3.11 m1.0 i2.10', AM_HIGH, amDown('m1.0:4')].concat(amEnd('i3.0:4 r:4'));

    // The break on Sailor's Hornpipe, a tab for each part and a measure for each of its melody tab's. The 5th string is hooked at fret 7, written 7, and
    // sounds the tune's own high A. All of the tune is here at its own count and pitch, and every note of it on a beat is picked. A quick step down from a beat
    // is a pull-off, or ends on an open string while the hand moves. The notes that are added are the chord's, where the tune holds a note.
    const HB_RUN = 'm1.9 p1.7 t2.8 p2.7', HB_END = ['i2.8 p2.7 t3.9 m1.0 i2.3 p2.2 t3.4 p3.2', 'i2.0 m1.0 t2.2 m1.2 i2.3 m1.4 t2.5 m1.5', 'i2.7 t5.7 m1.0 i3.2 m1.0+t4.0:4 r:4'];
    const HORNPIPE_FIRST_BREAK = ['r:12 i2.3 p2.2', 'm1.0 i3.2 t4.0 m1.0 t4.0 i2.3 t3.2 p3.0', 't4.4 i3.2 m1.0 t5.7 i2.3 m1.4 t2.5 p2.3', 'm1.2 i3.2 t4.2 m1.2 t4.2 i2.2 m1.2 p1.0',
        'i2.2 m1.2 t5.7 m1.2 t5.7 i3.0 m1.9 h1.11', 'm1.12 p1.11 i2.12 t5.7 ' + HB_RUN].concat(HB_END);
    // Measures 1 and 3 are the tune's own broken chords. The thumb takes the last note of each, which leaves the index free for the next measure's first.
    const HORNPIPE_SECOND_BREAK = ['r:12 t3.2 p3.0', 't4.4 i3.2 m1.0 i3.2 t4.4 i3.2 m1.0 t3.2', 'i2.0 m1.0 t3.0 i2.0 t3.0 m1.0 t3.4 p3.2', 't3.1 i2.0 m1.2 i2.0 t3.1 i2.0 m1.2 t3.4',
        'i2.2 m1.2 t3.2 m1.2 i3.2 t5.7 i2.8 p2.7', 'i2.8 t3.9 m1.9 i2.8 ' + HB_RUN].concat(HB_END);
    // The piano part's chords [14], moved from B♭ up to D: one name to a measure, or two for a change on count 3. Its A7 on count 4 of measure 7 is left out.
    const HORNPIPE_FIRST_CHORDS = ['', 'D', 'D', 'A', ['A', 'A7'], 'D', 'A7', ['A7', 'D'], 'D'], HORNPIPE_SECOND_CHORDS = ['', 'D', 'G', 'E7', 'A', 'Em', 'A7', ['A7', 'D'], 'D'];
    // The same tune in single-string style, over the same chords. All of it is here, picked, at its own count and pitch. The shapes are closed, so what the tune
    // says again higher up is the same strings and picking, moved: measure 4 of the first part is its measure 2 seven frets up, and the second part's first
    // fifteen notes come again two frets up. From count 2 of measure 5 the two parts are one line, around the D barre at fret 7.
    const HS_RUN = 't1.9 i1.7 t1.9 i1.7 t2.8 i2.7', HS_END = ['t2.8 i2.7 t3.9 i3.7 t3.7 i3.6 t4.9 i4.7', 't4.9 i3.7 t3.6 i3.9 t3.7 i2.7 t3.9 i2.8', 't2.7 i1.7 t3.7 i2.7 t1.0:4 r:4'];
    const HORNPIPE_FIRST_SINGLE = ['r:12 t2.3 i2.2', 't2.3 i3.2 t4.0 i4.2 t4.0 i4.4 t3.2 i3.0', 't4.4 i3.2 t2.3 i2.5 t2.3 i1.4 t2.5 i2.3', 't2.5 i2.2 t4.2 i3.2 t4.2 i1.0 t3.9 i1.0',
        't4.11 i3.9 t2.10 i2.12 t2.10 i1.11 t2.12 i1.11', 't1.12 i1.11 ' + HS_RUN].concat(HS_END);
    const HORNPIPE_SECOND_SINGLE = ['r:12 t3.2 i3.0', 't4.4 i3.2 t2.3 i3.2 t4.4 i3.2 t2.3 i3.2', 't3.4 i3.2 t4.5 i3.4 t4.5 i3.2 t3.4 i3.2', 't4.6 i3.4 t2.5 i3.4 t4.6 i3.4 t2.5 i3.4',
        't3.6 i3.4 t4.7 i3.6 t4.7 i3.9 t2.8 i2.7', 't2.8 i1.7 ' + HS_RUN].concat(HS_END);
    // The same tune in melodic style, over the same chords, with the 5th string hooked at fret 7 again. All of it is here at its own count and pitch. The hand has
    // a finger to a fret, and moves only while an open string or the hooked A sounds. A note is slurred where it, or the next one, would need the string just
    // picked, with no other string in the hand's reach. Measure 6 is the way down in the D scale tab on the page on building a break, with one more D.
    const HM_RUN = 'm1.9 t5.7 m1.9 t5.7 m1.5 i2.7', HM_END = ['m1.5 p1.4 i2.5 t3.7 m1.0 t3.6 i2.0 t4.7', 'i2.0 m1.0 t3.6 i2.5 t3.7 m1.4 i2.5 m1.5', 'i2.7 p2.5 m1.0 t3.6 m1.0:4 r:4'];
    const HORNPIPE_FIRST_MELODIC = ['r:12 m1.0 i2.2', 'm1.0 i3.2 t4.0 m1.0 t4.0 h4.4 t4.7 i3.0', 't4.4 i3.2 m1.0 i2.5 t3.7 m1.4 i2.5 m1.0', 'i2.5 m1.0 t4.2 i2.2 t4.2 m1.0 i2.5 m1.0',
        't3.6 i2.5 t5.7 m1.5 t5.7 i3.0 m1.9 t5.11', 'm1.12 t5.11 ' + HM_RUN].concat(HM_END);
    // Measure 1 of the second part is the rolled break's: the tune's own broken chord changes string on every note already.
    const HORNPIPE_SECOND_MELODIC = ['r:12 t4.7 i3.0', HORNPIPE_SECOND_BREAK[1], 'i2.0 t4.7 i3.0 t4.4 i3.0 m1.0 t3.4 p3.2', 't3.1 i2.0 m1.2 i2.0 t3.1 i2.0 m1.2 i2.0',
        't3.6 i2.0 t4.7 i3.0 t4.7 i2.5 m1.5 i2.7', 'm1.5 t5.7 ' + HM_RUN].concat(HM_END);

    const base = { scale: 'G major', played: '', ask: '' };
    const lick = (id, title, job, style, chords, tab, use, more) => Object.assign({}, base, { id, title, job, style, chords, tab, use }, more);
    // A song's melody. No chord is named over a melody tab: the chords that were read are named over the breaks at the end.
    const song = (id, title, measures, use, more) => lick(id, title, 'melody', 'single-string', measures.map(() => ''), bars(...measures), use, more);

    const licks = [
        song('brk-susanna-verse', 'Oh! Susanna · the verse', SUSANNA_VERSE,
            'A pickup and sixteen measures. The print is in 2/4 and is counted in four here, so each of its eighth notes lasts two counts. Every note is an open string or at fret 2.',
            { played: '2026-12-29', from: 'The notes are the 1848 print’s [1], an octave lower. The print has a pause mark over the long G in measure 14, which tab cannot show. ' + HAND,
              ask: 'Sing the verse against it. Where it is not the tune you know, it is the print’s.' }),
        song('brk-susanna-chorus', 'Oh! Susanna · the chorus', SUSANNA_CHORUS,
            'Eight measures, starting on count 1 with no pickup. C is the 2nd string at fret 1, and only the first measure has it.',
            { played: '2026-12-29', from: 'The notes are the 1848 print’s [1], an octave lower. They are the top line of its four voices, which it marks “1st Voice”. ' + HAND,
              ask: 'Sing the chorus against it.' }),
        song('brk-red-river', 'Red River Valley · the whole tune', RED_RIVER,
            'A pickup and eight measures, which the print uses for the verse and again for the refrain. Each eighth note of the print is one count. No note is above fret 2. The lowest is the open 4th string.',
            { played: '2026-12-29', from: 'The notes are the 1927 book’s [2], moved from F up to G and then an octave lower. Three notes the print ties to a second note are one note here. It has a pause mark over the last note. In measure 6 the verse has one note on the last beat and the refrain has two shorter ones at the same pitch: the tab has the verse’s. ' + HAND,
              ask: 'Sing it against the tab. Check measure 2, where the long note starts between two beats, on the index.' }),
        song('brk-wayfaring-a', 'Wayfaring Stranger · the first part', WAYFARING_FIRST,
            'Three beats to a measure, as printed: count 1 & 2 & 3 &. A pickup of three notes, then three measures and half of a fourth. The print repeats this part, and the three pickup notes fill the measure it ends on.',
            { played: '2026-12-29', beats: 3, outside: [W_SHARP],
              from: 'The notes are the 1896 print’s [3], an octave lower. In measure 2, ' + W_PAIR + '. ' + HAND,
              ask: 'Sing the first two lines against it, then check the pull-off in measure 2.' }),
        song('brk-wayfaring-b', 'Wayfaring Stranger · the second part', WAYFARING_SECOND,
            'Three beats to a measure. A pickup of three notes, then seven measures and half of an eighth. Its last four measures are the first part’s.',
            { played: '2026-12-29', beats: 3, outside: [{ pc: 1, why: 'which the print writes as D♭, in measure 4 only' }, W_SHARP],
              from: 'The notes are the 1896 print’s [3], an octave lower. In measure 6, ' + W_PAIR + '. ' + HAND,
              ask: 'Play measure 4 with the 2nd string at fret 2, as written, then with the open 1st string, and say which is the tune.' }),
        song('brk-ringlets-a', 'I’ll Twine ’Mid the Ringlets · the first eight measures', RINGLETS_FIRST,
            'A pickup and eight measures. The print is in 2/4 and is counted in four here. No note is above fret 4. The lowest is the open 4th string.',
            { played: '2026-12-29', scale: 'D major', from: 'The notes are the 1888 printing’s [4], moved from C up to D and then an octave lower. A small grace note before the first note of measure 2 is left out. ' + HAND,
              ask: 'Check the reach to fret 4 on the 4th string, which measures 2, 3, 6 and 7 need.' }),
        song('brk-ringlets-b', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice', RINGLETS_SECOND,
            'Sixteen measures: the second eight, which the print writes out twice. It starts on F♯, the 1st string at fret 4, the highest note of the song. Measures 9 to 16 are measures 1 to 8 again with two changes: in measure 10 the A♯ is a B, and measure 16 ends on a rest.',
            { played: '2026-12-29', scale: 'D major', outside: [R_SHARP],
              from: 'The notes are the 1888 printing’s [4], moved from C up to D and then an octave lower. Two things are left out: a small grace note before measure 1, and a pause mark over the first note of measure 4. ' + HAND,
              ask: 'Check measure 2: the A♯ is the 3rd string at fret 3, with the open 2nd string before and after it.' }),
        song('brk-circle-verse', 'Will the Circle Be Unbroken · the verse', CIRCLE_VERSE,
            'A pickup and sixteen measures, two for each measure of the print. Each note rings until the next one, over the barline too, and the last rings through half of measure 16: the chorus’s pickup fills the other half. One C chord holds 19 of the 30 notes: E is the 4th string at fret 2, C the 2nd string at fret 1 and the high E the 1st string at fret 2, with the 3rd string open. Measures 9 to 11 are measures 1 to 3 again.',
            { played: '2026-12-29', scale: 'C major', from: 'The notes are the 1907 hymn’s [12], moved from A♭ up to C and then an octave lower. ' + HAND,
              ask: 'Sing the verse against it. Where it is not the tune you know, it is the print’s. Check the pickup: E lasts three counts and F one.' }),
        song('brk-circle-chorus', 'Will the Circle Be Unbroken · the chorus', CIRCLE_CHORUS,
            'A pickup and sixteen measures, two for each measure of the print. Like the verse, it ends half-way through measure 16, where the next pickup goes. Its highest note is G, the 1st string at fret 5, in measures 1 and 13. No other note is above fret 3.',
            { played: '2026-12-29', scale: 'C major', from: 'The notes are the 1907 hymn’s [12], moved from A♭ up to C and then an octave lower. In measure 5 the print slurs its two notes, A and D, which are sung on one word. The tab picks both. ' + HAND,
              ask: 'Sing the chorus against it. Then play the two high Gs on the open 5th string, which is the same note, and say which you would rather have.' }),
        song('brk-devils-dream-a', 'Devil’s Dream · the first part', DREAM_FIRST,
            'A pickup and eight measures. The print is in 2/4 and is counted in four here, so each of its sixteenth notes lasts one count. The highest note is G, the 1st string at fret 5. One hand shape, an A minor chord, holds measure 3 and the first half of measure 4: C is the 2nd string at fret 1, E the 1st string at fret 2 and A the 3rd string at fret 2. Measures 5 and 6 are measures 1 and 2 again. Measure 8 ends on a rest, where the next pickup goes.',
            { played: '2026-12-29', from: 'The notes are the 1918 book’s [14], moved from A down to G and then an octave lower. The print slurs its quick notes in fours, and the tab picks every one. ' + HAND,
              ask: 'Play it beside the tune you know. Where the two differ, the tab is the print’s. Then play the 13 high Gs on the open 5th string, which is the same note, and say which you would rather have. Check measure 7, where the index twice goes to a lower string straight after the thumb.' }),
        song('brk-devils-dream-b', 'Devil’s Dream · the second part', DREAM_SECOND,
            'A pickup and eight measures. Only measures 1, 2, 5 and 6 differ from the first part. Measures 1 and 5 are open strings only, B, D, G and D twice over, and measures 5 and 6 are measures 1 and 2 again. Only two notes are above fret 2, both in measure 4.',
            { played: '2026-12-29', from: 'The notes are the 1918 book’s [14], moved from A down to G and then an octave lower. The print slurs its quick notes in fours, and the tab picks every one. The print also has an accent on count 3 of measures 2, 4 and 6 and on the first note of measure 8, which tab cannot show. ' + HAND,
              ask: 'Play the whole tune, each part twice, and say whether it is the tune you know. Then lean on the four accented notes and listen for whether they help.' }),
        song('brk-arkansas-a', 'Arkansas Traveler · the first part', ARKANSAS_FIRST,
            'Eight measures, starting on count 1 with no pickup. The print is in 2/4 and is counted in four here. It writes its quick notes in pairs, the first three times as long as the second. The tab makes the two even, one count each. Measures 1 to 6 are open strings and fret 2 only, and measures 5 and 6 are measures 1 and 2 again. Measure 7 goes up to G, the 1st string at fret 5.',
            { played: '2026-12-29', from: 'The notes are the 1859 sheet’s [17], moved from D down to G. The print slurs the last two notes of measures 1, 2, 5 and 6, and the tab picks both. ' + HAND,
              ask: 'Play it beside the tune you know. Where the two differ, the tab is the print’s. Then play each pair of quick notes long and short, as the print has them, and say which way the page should have it.' }),
        song('brk-arkansas-b', 'Arkansas Traveler · the second part', ARKANSAS_SECOND,
            'Eight measures. The first six are up the neck. D, C and B are on the 1st string at frets 12, 10 and 9. A, G and F♯ are on the 2nd string at frets 10, 8 and 7. The low D is the open 1st string. With one finger to a fret, the hand stays at frets 9 to 12 for measures 1, 4 and 5 and at frets 7 to 10 for measures 2, 3 and 6. Three times C follows A at the same fret, 10: the same finger frets both, moving over in time. Measures 5 and 6 are measures 1 and 2 again. The open string that ends measure 6 is the time to come back down: measures 7 and 8 are the first part’s.',
            { played: '2026-12-29', outside: [A_SHARP],
              from: 'The notes are the 1859 sheet’s [17], moved from D down to G. The print has dots over the last two notes of measure 4, which make them short, and tab cannot show that. ' + HAND,
              ask: 'Play the whole tune, each part twice, and say whether it is the tune you know. In measures 1 and 3, A and C are next to each other at fret 10: say whether you lay one finger across the two strings or use two. Measures 2 and 4 start with the thumb on the 1st string and then the index on the 2nd: say whether you would rather have that A on the 1st string at fret 7. An octave lower, measures 1 to 6 fit in the first four frets: say which height you would build a break on.' }),
        song('brk-hornpipe-a', 'Sailor’s Hornpipe · the first part', HORNPIPE_FIRST,
            'A pickup and eight measures. The print is in 2/4 and is counted in four here, so each of its sixteenth notes lasts one count. The tune covers two octaves, from the open 4th string in measure 1 to the 1st string at fret 12 in measure 5. From measure 4 to the third note of measure 6 the hand is at frets 9 to 12, one finger to a fret: the single-string page’s closed scale, seven frets up, with the C♯ under it on the 4th string at fret 11. The hand moves while an open D sounds, up at the end of measure 3 and down in the middle of measure 6. No other note is above fret 5. Measure 8 ends on a rest, where the next pickup goes.',
            { played: '2026-12-29', scale: 'D major', from: 'The notes are the 1918 book’s [14], moved from B♭ up to D and then an octave lower. A small grace note before the first note is left out. The print slurs its quick notes in groups, and the tab picks every one. The print also has an accent on the first note of measures 1, 3 and 8, and dots that make the two notes after it short, which tab cannot show. ' + HAND,
              ask: 'Play it beside the tune you know. Where the two differ, the tab is the print’s. Measure 3 ends on one open D, and that count is all the time there is to go from fret 2 up to fret 11: say whether it is enough. If it is not, play the E before it on the 3rd string at fret 9, so that the hand goes up a note sooner. Measure 6 has two open D’s to come down on. After them the index twice goes to a lower string straight after the thumb: check that it comes out even.' }),
        song('brk-hornpipe-b', 'Sailor’s Hornpipe · the second part', HORNPIPE_SECOND,
            'A pickup and eight measures. Measure 1 is a D chord, a note at a time: F♯ is the 4th string at fret 4, A the 3rd string at fret 2 and D the 2nd string at fret 3. Measure 3 is an E chord, with the same picking one string higher: G♯ is the 3rd string at fret 1, B the open 2nd string and E the 1st string at fret 2. In measure 4 the second A lasts two counts, and after it the hand goes up to frets 9 to 12. It stays there until the open D’s in measure 6. From count 3 of measure 5 to the end it is the first part again.',
            { played: '2026-12-29', scale: 'D major', outside: [H_SHARP],
              from: 'The notes are the 1918 book’s [14], moved from B♭ up to D and then an octave lower. The print slurs its quick notes in groups, and also the first two notes of measure 5, and the tab picks every one. In measures 2, 4 and 8 the print has dots that make the second and third notes short, and the first note of measure 8 has an accent. Tab cannot show either. ' + HAND,
              ask: 'Play the whole tune, each part twice, and say whether it is the tune you know. Hold the chord in measures 1 and 3, and check that the thumb and the index come out even as they go over the strings and back. In measure 4 the hand has the two counts of the second A to go up in: say whether that is enough. From the G after it to the open D’s in measure 6, every note is also on the 1st string, at frets 9, 7, 5, 4 and 2, with smaller moves: say which you would rather have.' }),

        lick('brk-red-river-break', 'Red River Valley · a break, rolled', 'break', 'scruggs', RED_RIVER_CHORDS, bars(...RED_RIVER_BREAK),
            'A pickup and sixteen measures: two for each measure of the melody tab, so one count there is two counts here. Every note of the melody is on a beat, on the string and fret the melody tab has it. In measures 2, 3, 4, 7, 8 and 13 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7, in measure 7 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1927 book’s [2]. The chords are read from the piano part printed under that melody [2], moved from F up to G. Measure 15 is the Scruggs page’s forward-reverse roll, unchanged. Measure 16 is the last measure of the tag there, which is a stock phrase written from memory.',
              ask: 'Listen for whether the song can still be heard through the roll. Check measures 7 and 8, where the chord shapes go D, A7 as a bar at fret 2, then D7: the 3rd string stays at fret 2 until count 4 of measure 8. The A7 is the piano part’s, so check whether you want it.' }),

        lick('brk-red-river-single', 'Red River Valley · a break, single string', 'break', 'single-string', RED_RIVER_CHORDS, bars(...RED_RIVER_SINGLE),
            'A pickup and sixteen measures, as long as the rolled break and over the same chords. The thumb picks every note of the melody, each on a beat and on the string and fret the melody tab has it. The index picks between the beats, where three notes are hammered on instead. Measure 9 is measure 1 again, and the four pickup notes come back at the end of measures 4 and 8.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7, in measure 7 only' }, { pc: 5, why: 'the seventh of a G7 the piano part has there, in measure 2 only' }, BLUE],
              from: 'Written for this page on the melody tab above, whose notes are the 1927 book’s [2]. The chords are the rolled break’s, read from the piano part printed under that melody [2] and moved from F up to G. Measure 16 is the rolled break’s too: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory.',
              ask: 'Listen for whether the song can still be heard through the line. Say whether you like four sounds: the F that ends measure 2, the slide into B that starts measure 4, the C♯ in measure 7 and the B♭ in measure 10. Check the index where it goes back to the 4th string straight after the thumb has picked the 3rd: at the end of measures 2 and 14, and on count 2 of measure 8. From count 3 of measure 11 to the end of measure 12 every note is at frets 2 to 5: check that a finger to a fret works there.' }),
        lick('brk-red-river-melodic', 'Red River Valley · a break, melodic', 'break', 'melodic', RED_RIVER_CHORDS, bars(...RED_RIVER_MELODIC),
            'A pickup and sixteen measures, as long as the two breaks above and over the same chords. Every note of the melody is on a beat, at the pitch the melody tab has. Every A and C of it is on the next lower string, further up the neck. No string is picked twice in a row. Measure 9 is measure 1 again, and the four pickup notes come back at the end of measures 4 and 8.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7, in measure 7 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1927 book’s [2]. The chords are the rolled break’s, read from the piano part printed under that melody [2] and moved from F up to G. From fret 4 up, each note is where the melodic page’s G scale has it, and the C♯ is where the D scale on the page on building a break has it. Measure 16 has the notes of the rolled break’s: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory.',
              ask: 'Listen for whether the song can still be heard through the line. Say whether you like three sounds: the F♯ over the C chord in measures 3 and 11, the C♯ in measure 7, and the A, C, A, F♯ that ends measure 14. Check by hand the hammer-on from the open 4th string to fret 4 in the pickup, the pull-off from fret 7 to fret 4 that ends measure 14, with the little finger on the A, and the move to the first two frets and back in measures 3 and 12.' }),

        lick('brk-susanna-verse-break', 'Oh! Susanna · the verse, rolled', 'break', 'scruggs', SUSANNA_VERSE_CHORDS, bars(...SUSANNA_VERSE_BREAK),
            'A pickup and sixteen measures, one for each measure of the melody tab, with a note on every count. Every note of the melody is on the string and fret the melody tab has it, at the same count. The pickup and measures 4, 8 and 12 end on G then A a count apart: the thumb picks the open 3rd string and the A is hammered on.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7 in measures 3 and 11, and the lowest note of the diminished chord in measure 14' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are read from the piano part of that print [1], which is in G. Measure 16 is the Scruggs page’s forward-reverse roll, unchanged.',
              ask: 'Listen for whether the song can still be heard through the roll. Five notes of the tune are hammered on and not picked: the A that ends the pickup and measures 4, 8 and 12, and the E that ends measure 5. In measure 5 the open 1st string is picked on count 3 for the tune’s long D and again on count 4, to hammer on the E: check that the D still sounds like one long note. The A7 in measures 3 and 11 and the diminished chord in measure 14 are the piano part’s, so check whether you want them.' }),
        lick('brk-susanna-chorus-break', 'Oh! Susanna · the chorus, rolled', 'break', 'scruggs', SUSANNA_CHORUS_CHORDS, bars(...SUSANNA_CHORUS_BREAK),
            'Eight measures, one for each measure of the melody tab, to play straight after the verse. Measures 1 and 2 hold the C chord. Measures 4 to 7 are measures 4, 1, 2 and 15 of the verse’s break, unchanged.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are read from the piano part of that print [1]. Measure 8 is the last measure of the tag on the Scruggs page, which is a stock phrase written from memory.',
              ask: 'Play it after the verse and listen for the join. In measure 4 the A before the barline is hammered on and not picked. In measure 5 the second half is named G7 because the piano has it there, and the roll has no F: check whether you want one. Measure 8 is a stock ending, so check that it is one you use.' }),
        lick('brk-susanna-verse-single', 'Oh! Susanna · the verse, single string', 'break', 'single-string', SUSANNA_VERSE_CHORDS, bars(...SUSANNA_VERSE_SINGLE),
            'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is where the melody tab has it: same count, string, fret and finger. The thumb picks on the beats and the index between them, where three notes are hammered on instead. Measures 9, 10, 11 and 13 are measures 1, 2, 3 and 1 again.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7, in measures 3 and 11' }, { pc: 10, why: 'a note of the diminished chord, in measure 14 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are the rolled break’s, read from the piano part of that print [1]. Measure 16 is the first measure of “Along the 3rd string to C” on the single-string page, unchanged.',
              ask: 'Listen for whether the song can still be heard through the line: the thumb has the tune on the beats, and the index is nearly always above it. Say whether you like three sounds: the C♯ in measures 3 and 11, the D picked again over the C chord in measure 5, and the B♭ in measure 14. Check by hand the second half of measure 1, where the 1st string goes open, fret 4, fret 2, fret 5, and the end of measures 7 and 15, where the index goes back to the 4th string straight after the thumb has picked the 3rd.' }),
        lick('brk-susanna-chorus-single', 'Oh! Susanna · the chorus, single string', 'break', 'single-string', SUSANNA_CHORUS_CHORDS, bars(...SUSANNA_CHORUS_SINGLE),
            'Eight measures, one for each measure of the melody tab, to play straight after the verse. Every note of the melody is again where the melody tab has it. Measure 2 never leaves the 1st string. Measures 4, 6 and 7 are measures 4, 2 and 15 of the verse, and measure 5 is its measure 1 with one note changed, F♯ to F.',
            { played: '2026-12-29', outside: [{ pc: 5, why: 'the seventh of G7, in measure 5 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are the rolled break’s, read from the piano part of that print [1]. Measure 8 is the rolled break’s too: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory.',
              ask: 'Play it after the verse and listen for the join. Measure 2 is eight notes in a row on the 1st string: check that they come out even. Say whether you like two sounds: the F♯ over the C chord in measure 2 and the F over the G7 in measure 5. The index goes back to the 4th string at the end of measure 7, as it does in the verse. Measure 8 is a stock ending, so check that it is one you use.' }),
        lick('brk-susanna-verse-melodic', 'Oh! Susanna · the verse, melodic', 'break', 'melodic', SUSANNA_VERSE_CHORDS, bars(...SUSANNA_VERSE_MELODIC),
            'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the count and pitch the melody tab has. Every A and E of it is on the next lower string, further up the neck, and so is the G in measures 3 and 11. No string is picked twice in a row. Measures 9, 10, 11 and 13 are measures 1, 2, 3 and 1 again.',
            { played: '2026-12-29', outside: [{ pc: 1, why: 'the third of A7 in measures 3 and 11, and the lowest note of the diminished chord in measure 14' }, { pc: 5, why: 'the flat seventh, which turns G into G7 and leans toward the C the chorus starts on, in measure 16 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are the rolled break’s, read from the piano part of that print [1]. From fret 4 up, each note is where the melodic page’s G scale has it, but for two: the C♯ is where the D scale on the page on building a break has it, and the G on the 4th string at fret 5 is this break’s own choice. The last four notes are from “The seventh that leans on C” on the melodic page.',
              ask: 'Listen for whether the song can still be heard through the line. The tune’s long G is cut short in measures 6, 8 and 14 by a C or C♯ on the same string: check that it still sounds long enough. Say whether you like three sounds: the C♯ in measures 3 and 11, the C♯ in measure 14, and the way down through F and E at the end of measure 16. Check by hand the G on the 4th string at fret 5 in measures 3 and 11, straight after the C♯, and the pull-off from fret 7 to fret 4 that ends measures 7 and 15, with the little finger on the A.' }),
        lick('brk-susanna-chorus-melodic', 'Oh! Susanna · the chorus, melodic', 'break', 'melodic', SUSANNA_CHORUS_CHORDS, bars(...SUSANNA_CHORUS_MELODIC),
            'Eight measures, one for each measure of the melody tab, to play straight after the verse. Every note of the melody is picked, at the count and pitch the melody tab has. Every A, C and E of it is on the next lower string. Measures 4 to 7 are measures 4, 1, 2 and 15 of the verse, unchanged. “Two notes at a time” on the melodic page is a drill for the start: ten notes in a row, from count 3 of measure 1, are the same. There the lower note of each pair is on the beat, and here the higher one is.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1848 print’s [1]. The chords are the rolled break’s, read from the piano part of that print [1]. From fret 4 up, each note is where the melodic page’s G scale has it. The first five notes are the landing of “The seventh that leans on C” on the melodic page, which the verse ends with. Measure 8 has the notes of the rolled break’s: the last measure of the tag on the Scruggs page, which is a stock phrase written from memory.',
              ask: 'Play it after the verse and listen for the join. Say whether you like the F♯ over the C chord, twice in measure 2. In measure 5 the second half is named G7 because the piano has it there, and the line has no F: check whether you miss one. Measure 7 ends on the pull-off the verse has. Measure 8 is a stock ending, so check that it is one you use.' }),

        lick('brk-ringlets-a-break', 'I’ll Twine ’Mid the Ringlets · the first eight measures, rolled', 'break', 'scruggs', RINGLETS_FIRST_CHORDS, bars(...RINGLETS_FIRST_BREAK),
            'A pickup and eight measures, one for each measure of the melody tab, with a note on every count. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. Every note of the melody is on the string and fret the melody tab has it, at the same count. In measures 2 and 3 the hand is the alternating thumb roll’s, thumb, index, thumb, middle, and the thumb has the melody.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are read from the piano part of that printing [4], moved from C up to D.',
              ask: 'Hook the 5th string at fret 7 first. Listen for whether the song can still be heard through the roll. One note of the tune is pulled off and not picked: the E that starts measure 8, after the F♯ that ends measure 7. Check that pull-off, and the bar at fret 2 that measure 8 needs straight after it. Measures 3 and 8 are named A7 because the piano has a seventh chord there, and the roll has no G: check whether you want one.' }),
        lick('brk-ringlets-b-break', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, rolled', 'break', 'scruggs', RINGLETS_SECOND_CHORDS, bars(...RINGLETS_SECOND_BREAK),
            'Sixteen measures, one for each measure of the melody tab, to play straight after the first eight. Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending. In measures 4, 5 and 7, and again in 12, 13 and 15, the hand is the alternating thumb roll’s and the thumb has the melody.',
            { played: '2026-12-29', scale: 'D major', outside: [R_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are read from the piano part of that printing [4], moved from C up to D. Measure 16 follows the piano’s last measure under the voice: its low note, then one chord.',
              ask: 'Play it after the first eight and listen for the join. In measure 1 the tune comes down the 1st string from fret 4 to the open string while the 2nd string stays at fret 3: check that reach. In measures 2, 3, 10 and 11 the chord is G and the 5th string, which is hooked at A, is not played. Measures 7 and 15 are named A7 and the roll has no G, as in the first eight. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.' }),
        lick('brk-ringlets-a-single', 'I’ll Twine ’Mid the Ringlets · the first eight measures, single string', 'break', 'single-string', RINGLETS_FIRST_CHORDS, bars(...RINGLETS_FIRST_SINGLE),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the count and pitch the melody tab has. The higher D of it is on the 2nd string at fret 3, and every other note is where the melody tab has it. The thumb picks on the beats and the index between them, where one note is hammered on instead. Measures 1 and 5 have the same three notes of the melody: measure 1 picks the long A again on count 2, and measure 5 goes up to D there.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are the rolled break’s, read from the piano part of that printing [4] and moved from C up to D.',
              ask: 'Listen for whether the song can still be heard through the line. Say which you would rather have on the long A, measure 1 or measure 5, and whether you like the G in measures 3 and 8, the seventh of A7, which the rolled break leaves out. Check three things by hand. In measures 1 and 8 one finger covers A and C♯, across the 3rd and 2nd strings at fret 2. Measure 7 ends with the index on the 4th string straight after the thumb has picked the 3rd. Measure 8 ends on E, the 2nd string at fret 5, for the little finger.' }),
        lick('brk-ringlets-b-single', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, single string', 'break', 'single-string', RINGLETS_SECOND_CHORDS, bars(...RINGLETS_SECOND_SINGLE),
            'Sixteen measures, one for each measure of the melody tab, to play straight after the first eight. The higher D of the melody is again on the 2nd string at fret 3, and every other note is where the melody tab has it. Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending.',
            { played: '2026-12-29', scale: 'D major', outside: [R_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are the rolled break’s, read from the piano part of that printing [4] and moved from C up to D. Measure 16 is the rolled break’s too: it follows the piano’s last measure under the voice.',
              ask: 'Play it after the first eight and listen for the join. Say whether you like two sounds: the D straight after the A♯ in measure 2, and the C♯ over the G chord at the end of measures 2, 3, 10 and 11. Check one finger across A and C♯ again, from measure 3 into measure 4 and from measure 5 into measure 6. Hook the 5th string at fret 7 before you start: only the last pinch plays it.' }),
        lick('brk-ringlets-a-melodic', 'I’ll Twine ’Mid the Ringlets · the first eight measures, melodic', 'break', 'melodic', RINGLETS_FIRST_CHORDS, bars(...RINGLETS_FIRST_MELODIC),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. Every note of the melody is at the count and pitch the melody tab has, and all but one are picked: the quick F♯ that ends measure 7 is pulled off. The A of it is on the next lower string, at fret 7, except in measure 7. Every other note is where the melody tab has it. Measures 1 and 5 are the same but for the last note, which depends on where the tune goes next.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are the rolled break’s, read from the piano part of that printing [4] and moved from C up to D. From the low D to the open 1st string, each note is where the D scale in Bill Evans’s book has it [10], but for three: the A on the 3rd string and the C♯ on the 2nd, both at fret 2, and the G on the 4th string at fret 5. The E and F♯ above that are where the D scale on the page on building a break has them.',
              ask: 'Listen for whether the song can still be heard through the line. In measure 7 a B and a G come in while the tune still holds its A: check that the A still sounds long enough. Check three things by hand. In measure 3 the index has the E and then the A, both at fret 2, and C♯ is hammered on between them at the same fret: say which finger does that. Measure 7 ends on a pull-off from fret 5 to fret 4, with the E at fret 2 straight after it. In measure 8 the hand goes from fret 2 up to fret 5 with one open note between.' }),
        lick('brk-ringlets-b-melodic', 'I’ll Twine ’Mid the Ringlets · the second eight measures, twice, melodic', 'break', 'melodic', RINGLETS_SECOND_CHORDS, bars(...RINGLETS_SECOND_MELODIC),
            'Sixteen measures, one for each measure of the melody tab, to play straight after the first eight. Every note of the melody is picked, at the count and pitch the melody tab has. The A is again on the next lower string, except in measures 6 and 14. So are the high E, the C♯, and the B on count 4 of measures 3 and 11. Measures 9 to 16 are measures 1 to 8 again with the melody tab’s two changes: measure 10 has B where measure 2 has A♯, and measure 16 is the ending.',
            { played: '2026-12-29', scale: 'D major', outside: [R_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1888 printing’s [4]. The chords are the rolled break’s, read from the piano part of that printing [4] and moved from C up to D. In measures 1 to 15, from the low D to the open 1st string, each note is where the D scale in Bill Evans’s book has it [10], but for four: the A on the 3rd string and the C♯ on the 2nd, both at fret 2, and the A♯ and B on the 3rd string at frets 3 and 4. Measure 16 is the rolled break’s: it follows the piano’s last measure under the voice.',
              ask: 'Play it after the first eight and listen for the join. Measures 1 and 9 go back and forth between F♯ and the 5th string for two beats: say whether that is too plain. Say whether you like two more sounds: the D straight after the A♯ in measure 2, and the C♯ over the G chord that ends measures 2 and 10. Check one finger across two strings at fret 2: A and C♯ in measures 6 and 14, and E and C♯ in measures 7 and 15.' }),

        lick('brk-wayfaring-a-break', 'Wayfaring Stranger · the first part, rolled', 'break', 'scruggs', WAYFARING_FIRST_CHORDS, bars(...WAYFARING_FIRST_BREAK),
            'Eight measures of three beats, two for each measure of the melody tab, so one count there is two counts here. The three pickup notes fill measure 1. Play the tab twice, as the print repeats this part. Every note of the melody is on the string and fret the melody tab has it, and all but one are on a beat: the quick G in measure 4 is pulled off.',
            { played: '2026-12-29', beats: 3, outside: [WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. That print has no chords. These are read from the four voices of another book’s page of the tune [8], moved from F minor down to E minor.',
              ask: 'Listen for whether the song can still be heard through the roll. Three times the tune’s A is over a chord with no A in it: on count 1 of measures 3 and 4 and on count 2 of measure 5. Check that each sounds like a note passing by. In measure 4 check the pull-off, which has the thumb back on the 4th string a count later.' }),
        lick('brk-wayfaring-b-break', 'Wayfaring Stranger · the second part, rolled', 'break', 'scruggs', WAYFARING_SECOND_CHORDS, bars(...WAYFARING_SECOND_BREAK),
            'Sixteen measures of three beats, to play after the first part has gone round twice. Measures 5, 6 and 7 are measures 1, 2 and 3 again, and measures 10 to 15 are the first part’s 2 to 7. Every note of the melody is on the string and fret the melody tab has it, except the long note in measure 8: it is B here, the open 2nd string, and A there.',
            { played: '2026-12-29', beats: 3, outside: [{ pc: 1, why: 'which the print writes as D♭, in measure 9 only' }, WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. The chords are read from the four voices of another book’s page of the tune [8], moved from F minor down to E minor. Moved the same way, that page’s tune has B in measure 8 too.',
              ask: 'Play it after the first part and listen for the join. In measures 1 and 5 the book has D under count 1, where the tune has B, a note D does not have: the roll plays the same notes if you call it G, so say which name is right. In measure 8 say whether you want the B or the melody tab’s A. In measure 9 the C♯ is over Em, with the 1st string still at fret 2: check how it sounds. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.' }),
        lick('brk-wayfaring-a-single', 'Wayfaring Stranger · the first part, single string', 'break', 'single-string', WAYFARING_FIRST_CHORDS, bars(...WAYFARING_FIRST_SINGLE),
            'Eight measures of three beats, as long as the rolled tab of this part and over the same chords. Play it twice. Every note of the melody is picked, on the string and fret the melody tab has it. All but one are on a beat, for the thumb: the quick G in measure 4 is the index’s. The index picks between the beats, where one note is hammered on instead, the A that ends measure 8.',
            { played: '2026-12-29', beats: 3, outside: [WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. The chords are the rolled break’s, read from the four voices of another book’s page of the tune [8] and moved from F minor down to E minor.',
              ask: 'Listen for whether the song can still be heard through the line. Where the tune stays on B the line goes B D B D, from count 3 of measure 1 into measure 2 and again in measure 3: say whether that is once too often. Check two reaches by hand: E at fret 2 and G at fret 5 of the 1st string, in measure 2, and D♯ at fret 1 and F♯ at fret 4 of the 4th string, in measure 7.' }),
        lick('brk-wayfaring-b-single', 'Wayfaring Stranger · the second part, single string', 'break', 'single-string', WAYFARING_SECOND_CHORDS, bars(...WAYFARING_SECOND_SINGLE),
            'Sixteen measures of three beats, to play after the first part has gone round twice. Measures 5 and 7 are measures 1 and 3 again, and measures 10 to 15 are the first part’s 2 to 7. Measures 2 and 6 have the same long E of the melody and fill it two ways. Every note of the melody is picked, on the string and fret the melody tab has it, except the long note in measure 8: it is B here, as in the rolled break, and A in the melody tab.',
            { played: '2026-12-29', beats: 3, outside: [{ pc: 1, why: 'which the print writes as D♭, in measure 9 only' }, WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. The chords are the rolled break’s, read from the four voices of another book’s page of the tune [8] and moved from F minor down to E minor. Measure 16 is the rolled break’s too.',
              ask: 'Play it after the first part and listen for the join. Say which you would rather have on the long E, measure 2 or measure 6, and in measure 8 whether you want the B or the melody tab’s A. In measure 9 the line has D straight before the tune’s C♯, a half step lower: check how it sounds. In measure 6 the hand goes from fret 5 to fret 1 while the open 1st string sounds: check that it is time enough.' }),
        lick('brk-wayfaring-a-melodic', 'Wayfaring Stranger · the first part, melodic', 'break', 'melodic', WAYFARING_FIRST_CHORDS, bars(...WAYFARING_FIRST_MELODIC),
            'Eight measures of three beats, as long as the other two tabs of this part and over the same chords. Play it twice. Every note of the melody is at the count and pitch the rolled tab has, and all but one are picked: the quick G in measure 4 is pulled off. Each is where the melody tab has it but one, the G that starts measure 7. It is on the 4th string at fret 5, so that F♯ can be pulled off from it.',
            { played: '2026-12-29', beats: 3, outside: [WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. The chords are the rolled break’s, read from the four voices of another book’s page of the tune [8] and moved from F minor down to E minor. From the open 2nd string up, each note is where the melodic page’s G scale has it.',
              ask: 'Listen for whether the song can still be heard through the line. Five notes are not picked: F♯ in measures 1, 7 and 8, G in measure 4 and A in measure 8. Say whether they are as loud as the rest. Check two things by hand, with one finger to a fret. In measure 5 the index has E and then A, on two strings at fret 2. In measure 7 the little finger pulls off to the ring finger, and after the E the index goes back to fret 1 for D♯ while the open G sounds.' }),
        lick('brk-wayfaring-b-melodic', 'Wayfaring Stranger · the second part, melodic', 'break', 'melodic', WAYFARING_SECOND_CHORDS, bars(...WAYFARING_SECOND_MELODIC),
            'Sixteen measures of three beats, to play after the first part has gone round twice. Measures 5 and 7 are measures 1 and 3 again, and measures 11 to 15 are the first part’s 3 to 7. Measures 2 and 6 have the same long E of the melody and fill it two ways. Every note of the melody is at the count and pitch the rolled tab has, so the long note in measure 8 is B and not the melody tab’s A. All but one are picked: the quick G in measure 12 is pulled off.',
            { played: '2026-12-29', beats: 3, outside: [{ pc: 1, why: 'which the print writes as D♭, in measure 9 only' }, WB_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1896 print’s [3]. The chords are the rolled break’s, read from the four voices of another book’s page of the tune [8] and moved from F minor down to E minor. In measures 1 to 15, from the open 2nd string up, each note is where the melodic page’s G scale has it, but for two: the C♯ is where the D scale on the page on building a break has it, and the B on the 3rd string at fret 4 is this break’s own choice. Measure 16 is the rolled break’s.',
              ask: 'Play it after the first part and listen for the join. Measures 1 and 5 start B C B C: say whether that is too plain. Say which you would rather have on the long E, measure 2 or measure 6. Check two things by hand. In measure 2 E and C come one straight after the other at fret 5, on two strings: say which fingers you use. At the start of measure 11 the hand goes from fret 5 down to fret 2 with one open note between.' }),
        lick('brk-circle-verse-break', 'Will the Circle Be Unbroken · the verse, rolled', 'break', 'scruggs', CIRCLE_VERSE_CHORDS, bars(...CIRCLE_VERSE_BREAK),
            'A pickup and sixteen measures, one for each measure of the melody tab, with a note on every count until the rest at the end, where the chorus’s pickup goes. Every note of the melody is picked, at the count the melody tab has it. All but two are on the same string and fret too: the quick D that ends measures 2 and 10 is on the 2nd string at fret 3, because the middle finger has the E after it. Measures 9 to 11 are measures 1 to 3 again.',
            { played: '2026-12-29', scale: 'C major', outside: [{ pc: 6, why: 'the third of D7, in measure 14 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are read from the hymn’s four voices [12], moved from A♭ up to C.',
              ask: 'Listen for whether the song can still be heard through the roll. The little finger has the quick F that ends the pickup and measure 8, on the 4th string, and the quick D that ends measures 2 and 10, on the 2nd, both at fret 3, while the C chord stays down: check that reach. The D7 in measure 14 is the hymn’s, so check whether you want it. It has C, the 2nd string at fret 1, and F♯, the 4th string at fret 4: check that stretch too.' }),
        lick('brk-circle-chorus-break', 'Will the Circle Be Unbroken · the chorus, rolled', 'break', 'scruggs', CIRCLE_CHORUS_CHORDS, bars(...CIRCLE_CHORUS_BREAK),
            'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Measures 6, 7 and 11 are the verse’s 6, 7 and 3. Every note of the melody is at the count the melody tab has it, and all but two are on the same string and fret: the quick D in the pickup and in measure 10 is on the 2nd string, as in the verse. The A that starts measure 9 is hammered on, and the high G that starts measure 13 is a slide.',
            { played: '2026-12-29', scale: 'C major',
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are read from the hymn’s four voices [12], moved from A♭ up to C. Measure 16 has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory: one note of the thumb’s, then a pinch.',
              ask: 'Play it after the verse and listen for the join. The hand goes up to fret 5 in measure 1 while two open strings sound, and comes back in measures 2 and 14 while three do: check that it is time enough. In measure 13 the slide from fret 3 ends on the beat as the thumb picks the open 5th string, the same note: check that the two sound as one. No G chord is named here, because the hymn has one only on quick notes, a count at a time: say whether you want G in measure 14. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.' }),
        lick('brk-circle-verse-single', 'Will the Circle Be Unbroken · the verse, single string', 'break', 'single-string', CIRCLE_VERSE_CHORDS, bars(...CIRCLE_VERSE_SINGLE),
            'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the melody tab’s count and pitch. The quick D that ends measures 2 and 10 is on the 2nd string at fret 3, as in the rolled break, and every other note is where the melody tab has it. The thumb picks on the beats, and the index picks the same string between them. In measures 2, 7 and 10 an E♭ is hammered up to E inside one count. Measures 9 to 11 are measures 1 to 3 again.',
            { played: '2026-12-29', scale: 'C major', outside: [{ pc: 3, why: 'a half step under E and hammered up to it, in measures 2, 7 and 10' }, { pc: 6, why: 'a half step under G at the end of measure 6, and the third of D7 in measure 14' }, { pc: 1, why: 'a half step under D, at the end of measure 14 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C.',
              ask: 'Listen for whether the song can still be heard through the line: the thumb has it on the beats, and the index has only its quick notes. Say whether you like three sounds: the E♭ hammered up to E in measures 2, 7 and 10, the F♯ that ends measure 6, and the half steps in measure 14, F♯ F E and then C C♯ D. Check two things by hand. In measures 2, 7 and 10 the 1st string goes straight from the hammer-on, fret 1 to fret 2, up to fret 5. In measure 5 the first six notes are at frets 1 to 5 on three strings, with no open string among them.' }),
        lick('brk-circle-chorus-single', 'Will the Circle Be Unbroken · the chorus, single string', 'break', 'single-string', CIRCLE_CHORUS_CHORDS, bars(...CIRCLE_CHORUS_SINGLE),
            'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Measures 2 and 14 are the verse’s 4, measures 6 and 7 are its 6 and 7, and measure 11 is its 3. Every note of the melody is picked, at the melody tab’s count and pitch, and two of them change string. The quick D in the pickup and in measure 10 is on the 2nd string, as in the verse. The G that ends measure 8, picked twice, is on the 4th string at fret 5.',
            { played: '2026-12-29', scale: 'C major', outside: [{ pc: 3, why: 'a half step under E and hammered up to it, in measures 7 and 15' }, { pc: 6, why: 'a half step under G, at the end of measure 6 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C. Measure 16 is the rolled break’s too: it has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory.',
              ask: 'Play it after the verse and listen for the join. In measure 13 the line goes up to A, the 1st string at fret 7, the highest note of the break: say whether you like it there, and check that the hand gets up and back in time. In measure 8 G is the open 3rd string on count 2 and the 4th string at fret 5 on count 3: listen for whether the two sound alike. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.' }),
        lick('brk-circle-verse-melodic', 'Will the Circle Be Unbroken · the verse, melodic', 'break', 'melodic', CIRCLE_VERSE_CHORDS, bars(...CIRCLE_VERSE_MELODIC),
            'A pickup and sixteen measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the melody is picked, at the count and pitch the melody tab has. Every C and A of it and every high E is on the next lower string, and the rest is where the melody tab has it. No string is picked twice in a row but the 4th, in measure 8, with a pulled-off note in between. Measures 9 to 11 are measures 1 to 3 again, and measure 7 is measure 4.',
            { played: '2026-12-29', scale: 'C major', outside: [{ pc: 6, why: 'the third of D7, in measure 14 only' }],
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C. Away from the low notes in the pickup and measure 8, each note but the F♯ is where the C scale on the page on building a break has it. The F♯ is where the melodic page’s G scale has it. Measure 15 is “Down to G and back” on that page. The G F E D that ends the verse, with the C that starts the chorus, is the end of “The seventh that leans on C” there.',
              ask: 'Listen for whether the song can still be heard through the line. Every G of the tune in measures 1, 7 and 9 is cut short a beat later, by a C on the same string. Say whether the pulled-off notes are as loud as the rest: G in the pickup, F and G in measure 8. Say whether you like two sounds: the F♯ on count 4 of measure 14, and the E over the G chord on count 2 of measure 16. Check the low notes by hand: E and A come one straight after the other at fret 2, on two strings.' }),
        lick('brk-circle-chorus-melodic', 'Will the Circle Be Unbroken · the chorus, melodic', 'break', 'melodic', CIRCLE_CHORUS_CHORDS, bars(...CIRCLE_CHORUS_MELODIC),
            'A pickup and sixteen measures, one for each measure of the melody tab, to play straight after the verse: the pickup fills the rest that ends it. Every note of the melody is picked, at the count and pitch the melody tab has. Every C, E and A of it is on the next lower string, and the high G is the open 5th string. Measures 6, 11 and 14 are the verse’s 6, 3 and 4.',
            { played: '2026-12-29', scale: 'C major',
              from: 'Written for this page on the melody tab above, whose notes are the 1907 hymn’s [12]. The chords are the rolled break’s, read from the hymn’s four voices [12] and moved from A♭ up to C. Before the last measure each note is where the C scale on the page on building a break has it, but for the A in measure 13, which is an octave above that scale’s. Measure 15 is the first measure of that scale. Measure 16 is the rolled break’s: it has the shape of the last measure of the tag on the Scruggs page, a stock phrase written from memory.',
              ask: 'Play it after the verse and listen for the join. In measure 8 the high G sounds between two low ones of the tune: say whether you can still hear the tune there. In measure 13 the line goes up to A, the 1st string at fret 7, with the open 5th string before it and after it: check that the hand gets there and back in time. At the end it goes from fret 5 down to frets 1 and 2 while the open 1st string sounds. Measure 16 ends on a pinch of three strings: check that it is an ending you would use.' }),
        lick('brk-devils-dream-a-break', 'Devil’s Dream · the first part, rolled', 'break', 'scruggs', DREAM_FIRST_CHORDS, bars(...DREAM_FIRST_BREAK),
            'A pickup and eight measures, one for each measure of the melody tab, with a note on every count until the rest at the end, where the next pickup goes. Every note of the tune that falls on a beat is here at its own pitch. Eight of its 60 notes are changed, all of them between beats. The high G is the open 5th string every time, so nothing is fretted above fret 4. Measures 5 and 6 are measures 1 and 2 again.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that print [14], moved from A down to G.',
              ask: 'Listen for whether the tune can still be heard. In measures 3 and 4 the middle finger has the open 1st string, for the D7, where the tune has E: play measure 3 of the second part in place of measure 3 here, and say which you would rather have. In measure 1 the F♯ rings on against the open 5th string, a half step above it: say whether you like that, or lift the finger as the thumb picks. Three notes on a beat are slurred and not picked: E on count 4 of measure 4, and D on count 2 and A on count 4 of measure 7. Check that they are as loud as the rest.' }),
        lick('brk-devils-dream-b-break', 'Devil’s Dream · the second part, rolled', 'break', 'scruggs', DREAM_SECOND_CHORDS, bars(...DREAM_SECOND_BREAK),
            'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. Measures 1, 3, 4 and 5 are the tune note for note, and 1 and 5 are all open strings. Four of the tune’s 60 notes are changed, all of them between beats, in measures 2, 6 and 7. Measures 7 and 8 are the first part’s.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that print [14], moved from A down to G.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. In measure 4 one stroke of the middle finger makes three notes, F♯, E and D: check that the D is loud enough. In measures 2 and 6 the note before the E is B where the tune has D: say whether you miss the D. The Am in measures 3, 4 and 7 is the piano’s, so check whether you want it. The four notes the print accents, on count 3 of measures 2, 4 and 6 and the first of measure 8, are all picked: lean on them.' }),
        lick('brk-devils-dream-a-single', 'Devil’s Dream · the first part, single string', 'break', 'single-string', DREAM_FIRST_CHORDS, bars(...DREAM_FIRST_SINGLE),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. Every note is picked. Measures 1, 2 and 6 are the melody tab’s, note for note, and measure 5 is measure 1 with an A, the highest note of the break, in place of one D. Eight of the tune’s 60 notes are changed, all of them between beats. The line changes string only six times.',
            { played: '2026-12-29', outside: DS_HALF_STEPS,
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G.',
              ask: 'Listen for whether the tune can still be heard. Say whether you like three things: the B where the tune has E, in measures 3 and 4; the A in measure 5; and the half steps in measure 7, C C♯ D and B B♭ A. Play measure 3 of the second part in place of measure 3 here, and say which you would rather have. Check by hand measures 3 and 4, where fifteen notes in a row are fretted, all at frets 2 to 5. Measure 8 is all on the 4th string: check that it sounds like the end of the tune.' }),
        lick('brk-devils-dream-b-single', 'Devil’s Dream · the second part, single string', 'break', 'single-string', DREAM_SECOND_CHORDS, bars(...DREAM_SECOND_SINGLE),
            'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. Every note is picked. Eleven of the tune’s 60 notes are changed, all of them between beats. Measures 5 and 6 are measures 1 and 2 again, and measures 7 and 8 are the first part’s.',
            { played: '2026-12-29', outside: DS_HALF_STEPS,
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. Say whether you like two sounds: B D G A in measures 1 and 5, where the tune has B D G D, and C D A B in measure 3, where it has C E A E. In measures 2, 4 and 6 the index goes up to the 1st string in the middle of a beat: check that it comes out even. In measure 4 the hand moves up a fret with no open string to cover it: check that it gets to G, the 1st string at fret 5, in time.' }),
        lick('brk-devils-dream-a-melodic', 'Devil’s Dream · the first part, melodic', 'break', 'melodic', DREAM_FIRST_CHORDS, bars(...DREAM_FIRST_MELODIC),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. It is the tune note for note: all 60 of its notes are here, at the melody tab’s count and pitch, and every one is picked. Every C, E, A and high G is on another string than in the melody tab. Three notes are added where the tune holds one: E in the pickup, and F♯ twice in measure 8, the first time hammered on. Measures 5 and 6 are measures 1 and 2 again.',
            { played: '2026-12-29', reach: DM_REACH,
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G. Each note is where the melodic page’s G scale has it.',
              ask: 'Every note of the tune is here, so listen for the beat: check that counts 1, 2, 3 and 4 still stand out. In measure 7 the picking hand moves over a string for B, G, A and G: middle, index, thumb, index. Check that it comes out even. If it does not, play D, the open 1st string, for the first G, with the index on the B, and say which you would rather have. In measures 1 and 2 the thumb and the middle finger take turns for twelve notes. Try the F♯ there on the 2nd string at fret 7, picked by the index, and say which you would rather have. If you know Bill Keith’s version of the tune, say whether this is too close to it to publish.' }),
        lick('brk-devils-dream-b-melodic', 'Devil’s Dream · the second part, melodic', 'break', 'melodic', DREAM_SECOND_CHORDS, bars(...DREAM_SECOND_MELODIC),
            'A pickup and eight measures, one for each measure of the melody tab, to play straight after the first part: the pickup fills the rest that ends it. All 60 of the tune’s notes are here and every one is picked. Three notes are added: C in the pickup, and F♯ twice in measure 8. Measures 1 and 5 are all open strings, and are the rolled break’s too. Measures 5 and 6 are measures 1 and 2 again, and measures 3, 4, 7 and 8 are the first part’s.',
            { played: '2026-12-29', reach: DM_REACH,
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that print [14] and moved from A down to G. Each note is where the melodic page’s G scale has it.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. In measure 8 the first F♯ is hammered on and the second is picked: check that they are as loud as each other, and that D F♯ G F♯ G sounds like the end of the tune. Then try the first part in one style and the second in another, and say which style you would give each.' }),
        lick('brk-arkansas-a-break', 'Arkansas Traveler · the first part, rolled', 'break', 'scruggs', ARKANSAS_FIRST_CHORDS, bars(...ARKANSAS_FIRST_BREAK),
            'Eight measures, one for each measure of the melody tab, with a note on every count. Every note of the tune that falls on a beat is here at its own pitch. Five of its 43 notes are changed, all of them between beats: three are an octave up, and two give way to D. Nothing is fretted above fret 4. Measures 5 and 6 are measures 1 and 2 again. The last four notes are open strings, which is the time to go up the neck for the second part.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are read from the piano part of that sheet [17], moved from D down to G.',
              ask: 'Listen for whether the tune can still be heard. In measures 3 and 4 the index has the tune, on the 3rd string too: say whether it comes out as strong as the thumb does in measures 1 and 2. The tune rests on count 4 of measure 4, and the tab has D and a hammer-on to F♯ there: say whether they lead well into measure 5. The A on count 2 of measure 8 is hammered on, and every other note of the tune on a beat is picked: check that it is as loud as they are.' }),
        lick('brk-arkansas-b-break', 'Arkansas Traveler · the second part, rolled', 'break', 'scruggs', ARKANSAS_SECOND_CHORDS, bars(...ARKANSAS_SECOND_BREAK),
            'Eight measures, one for each measure of the melody tab and at the same height: the first six are at frets 7 to 12. Two of the tune’s 57 notes give way, the D between counts 2 and 3 of measures 1 and 5, where the thumb has the open 5th string. Every other note is here at its own pitch. Measures 5 and 6 are measures 1 and 2 again, with the D that ends measure 6 held: that is the time to come back down. Measures 7 and 8 are the first part’s up to the last G, which is a pinch here, with a rest after it.',
            { played: '2026-12-29', outside: [A_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are read from the piano part of that sheet [17], moved from D down to G.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. Check the fretting hand by itself: it moves down two frets under the open G of measure 2, back up under the second open G of measure 3, and down to the first frets while the D that ends measure 6 is held. Measure 4 ends in a D chord shape at frets 10 to 12: check that it rings, and that the tune’s low D can be heard on the 4th string. The last pinch is the index and middle fingers, since the thumb has just picked F♯: check that it is comfortable. Then say whether you would rather have measures 1 to 6 an octave lower, in the first four frets.' }),
        lick('brk-arkansas-a-single', 'Arkansas Traveler · the first part, single string', 'break', 'single-string', ARKANSAS_FIRST_CHORDS, bars(...ARKANSAS_FIRST_SINGLE),
            'Eight measures, one for each measure of the melody tab, over the rolled break’s chords. Every note of the tune is picked, at the melody tab’s count and pitch. Fifteen of its 43 notes are on another string, which keeps every fretted note at frets 2 to 5. Twenty notes are added, in the gaps and the rests. Measures 5 and 6 are measures 1 and 2 again up to the last note, which is D here, on the way to the high G. The last three notes are open strings, which is the time to go up the neck for the second part.',
            { played: '2026-12-29', from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.',
              ask: 'Listen for whether the tune can still be heard through the notes that are added. From count 3 of measure 1 to the start of measure 3, thirteen notes in a row are on the 4th string: check that they come out even. The low G is sometimes the open 3rd string and sometimes the 4th string at fret 5: listen for whether the two sound alike. In measure 7, E and G are next to each other at fret 5: say whether you lay one finger across the two strings or use two.' }),
        lick('brk-arkansas-b-single', 'Arkansas Traveler · the second part, single string', 'break', 'single-string', ARKANSAS_SECOND_CHORDS, bars(...ARKANSAS_SECOND_SINGLE),
            'Eight measures, one for each measure of the melody tab and at the same height. Every note of the tune is picked again, and twenty of its 57 notes are on another string. Measures 1 to 6 are at frets 9 to 12. The one open string in them is the D that ends measure 6, which is the time to come down. Three notes are added, in measures 2 and 4. Measures 5 and 6 are measures 1 and 2 again up to that D. Measures 7 and 8 are the first part’s up to the last G, which has a rest after it.',
            { played: '2026-12-29', outside: [A_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. Measures 1 to 6 are at frets 9 to 12, a finger to a fret: check that the hand can stay there. The melody tab has measures 2, 3 and 6 at frets 7 to 10: say which you would rather have. In measures 2 and 6 the index goes back to a lower string straight after the thumb, from A to F♯: check that it comes out even. Then play measures 1 to 5 five frets lower and say whether it is the tune in D. If you know Don Reno’s “Arkansas Traveler,” say whether this is too close to it to publish.' }),
        lick('brk-arkansas-a-melodic', 'Arkansas Traveler · the first part, melodic', 'break', 'melodic', ARKANSAS_FIRST_CHORDS, bars(...ARKANSAS_FIRST_MELODIC),
            'Eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 43 notes of the tune are picked, each at its own count. Two of them, the second D in measures 2 and 6, are an octave up. Every fretted note is at frets 2 to 5. Twenty-one notes are added, in the gaps and the rests, and six of those are hammered on. Measures 5 and 6 are measures 1 and 2 again. The last four notes are open strings, which is the time to go up the neck for the second part.',
            { played: '2026-12-29', reach: AM_REACH,
              from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.',
              ask: 'Listen for whether the tune can still be heard through the notes that are added. Measures 1 and 5 start with the picking hand moved over a string, thumb, index, middle, index, thumb: check that it comes out even. In measure 2 the E and the F♯ are hammered on: check that they are as loud as the picked notes. In measure 3 a G on the open 3rd string is followed by one on the 4th string at fret 5: check that they sound like one note played twice. In measure 4, and again from measure 7 into measure 8, the little finger goes from C, the 3rd string at fret 5, to G, the 4th string at fret 5, with only the open B between: say whether it moves in time or has to lie across both strings.' }),
        lick('brk-arkansas-b-melodic', 'Arkansas Traveler · the second part, melodic', 'break', 'melodic', ARKANSAS_SECOND_CHORDS, bars(...ARKANSAS_SECOND_MELODIC),
            'Eight measures, one for each measure of the melody tab and at the same height. All 57 notes of the tune are picked, each at its own count and pitch. Three are added, over the D chords of measures 2 and 4. Measures 1 to 6 are at frets 9 to 12, but for one G♯ at fret 13. Measures 5 and 6 are measures 1 and 2 again, with the D that ends measure 6 held: that is the time to come down. Measures 7 and 8 are the first part’s up to the last G, which has a rest after it.',
            { played: '2026-12-29', outside: [A_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1859 sheet’s [17]. The chords are the rolled break’s, read from the piano part of that sheet [17] and moved from D down to G.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. The fretting thumb plays the 5th string: every high C, at fret 10, and the B at fret 9 in measure 4. Check that it reaches, or say which finger you would use. If none reaches that B, hammer it on from the A before it, on the 2nd string from fret 10 to fret 12. In measure 3 the G♯ is the 3rd string at fret 13. The 1st string at fret 6 has the same note, picked by the middle finger: say which you would rather have. If you know a melodic version of the tune from a record, say whether this is too close to it to publish.' }),
        lick('brk-hornpipe-a-break', 'Sailor’s Hornpipe · the first part, rolled', 'break', 'scruggs', HORNPIPE_FIRST_CHORDS, bars(...HORNPIPE_FIRST_BREAK),
            'A pickup and eight measures, one for each measure of the melody tab. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. All 52 notes of the tune are here, each at its own count and pitch. Eleven more fill in where the tune holds a note, each from the chord named over it, and a low D joins the last one. The hand goes up to frets 9 to 12 at the end of measure 4, down to frets 7 to 9 in the middle of measure 5, and back to the first frets in the middle of measure 6.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that book [14], moved from B♭ up to D.',
              ask: 'Hook the 5th string at fret 7 first. Listen for whether the tune can still be heard: in measures 1 and 3 its low D’s and E’s are under the thumb, with higher strings picked between them. Measure 3 holds the four long strings at fret 2, and its last E is pulled off to the open 1st string: check that both notes sound. In measure 4 the hand has all of count 3, on the 5th string and the open 3rd, to go from fret 2 to fret 9: say whether that is enough. Six notes in measures 5 and 6 are pulled off: check that they are as loud as the picked ones. Measure 7 climbs the 2nd string a beat at a time, to the F♯ at fret 7 that starts measure 8: check it at speed.' }),
        lick('brk-hornpipe-b-break', 'Sailor’s Hornpipe · the second part, rolled', 'break', 'scruggs', HORNPIPE_SECOND_CHORDS, bars(...HORNPIPE_SECOND_BREAK),
            'A pickup and eight measures, one for each measure of the melody tab. All 53 notes of the tune are here, each at its own count and pitch. Ten more fill in where the tune holds a note, each from the chord named over it, and a low D joins the last one. Measures 1 and 3 have no gap to fill: they are the tune’s own broken chords, picked thumb, index, middle, index, thumb, index, middle, thumb. From count 3 of measure 5 to the end it is the first part’s break again.',
            { played: '2026-12-29', scale: 'D major', outside: [H_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are read from the piano part of that book [14], moved from B♭ up to D.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. The last B of measure 3 is the 3rd string at fret 4, with the 1st string still held at fret 2: check that reach. Measure 3 is named E7 because the piano has a seventh chord there, and the tab has no D: check whether you want one. In measure 4 the tune has A twice, first under the thumb and then under the index: say whether they come out alike. After them the hand goes from fret 2 to fret 8 in one count, while the 5th string sounds: say whether that is enough. Measure 5 starts in an E minor shape at frets 8 and 9: check that it rings.' }),
        lick('brk-hornpipe-a-single', 'Sailor’s Hornpipe · the first part, single string', 'break', 'single-string', HORNPIPE_FIRST_CHORDS, bars(...HORNPIPE_FIRST_SINGLE),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 52 notes of the tune are picked, each at its own count and pitch, and eleven more fill in where the tune holds a note. The 5th string is not used. The hand is at frets 2 to 5 up to count 3 of measure 3, at frets 9 to 12 from there to count 1 of measure 5, and at frets 6 to 9 from there to the last D, which is open. Measure 4 is measure 2 again, seven frets up, all but its last note.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.',
              ask: 'Listen for whether the tune can still be heard through the notes that are added. In measure 1 the two low D’s have E and then F♯ after them: say whether that is too busy. In measure 3 the hand goes from fret 2 to fret 9 while one open D sounds, and lands one finger, on E: say whether that is enough time. In measure 5 it comes down the 1st string at frets 12, 11, 9 and 7, with no open string to move under: check that no note is cut short. In measures 7 and 8, D and F♯ are next to each other at fret 7: say whether you lay one finger across the two strings or use two.' }),
        lick('brk-hornpipe-b-single', 'Sailor’s Hornpipe · the second part, single string', 'break', 'single-string', HORNPIPE_SECOND_CHORDS, bars(...HORNPIPE_SECOND_SINGLE),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 53 notes of the tune are picked, each at its own count and pitch, and ten more fill in where the tune holds a note. The first fifteen notes come again two frets up, from count 4 of measure 2 to count 3 of measure 4. So the hand goes up two frets at a time: it is at frets 2 to 5 for measures 1 and 2, at frets 4 to 7 from measure 3, and at frets 6 to 9 from count 2 of measure 4. From count 2 of measure 5 to the end it is the first part’s break again.',
            { played: '2026-12-29', scale: 'D major', outside: [H_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. After measure 2 the hand goes up two frets with no open string to move under: check that the A before the move is not cut short. In measures 1 and 3 the index stays on the 3rd string while the thumb goes from the 4th to the 2nd and back: check that the notes come out even. From count 2 of measure 5 the run down is at frets 6 to 9. The melody tabs start it at frets 9 to 12: say which you would rather have. The last D is the open 1st string, so that the hand can go back down while it sounds. It is also the 3rd string at fret 7: say which sounds better. If you know a single-string version of the tune from a record, say whether this is too close to it to publish.' }),
        lick('brk-hornpipe-a-melodic', 'Sailor’s Hornpipe · the first part, melodic', 'break', 'melodic', HORNPIPE_FIRST_CHORDS, bars(...HORNPIPE_FIRST_MELODIC),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. The 5th string is hooked at fret 7, so the tab writes it 7 and it sounds A. All 52 notes of the tune are here, each at its own count and pitch, and all but one are picked: the F♯ in measure 6 is pulled off. Eleven more fill in where the tune holds a note. The hand is at frets 2 to 7 up to count 3 of measure 4, at frets 9 to 12 from there to count 3 of measure 5, and at frets 4 to 7 from there to the end.',
            { played: '2026-12-29', scale: 'D major',
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.',
              ask: 'Hook the 5th string at fret 7 first. Listen for whether the tune can still be heard through the notes that are added. In measures 1 to 3 the hand moves five times, up or down two frets, each time while an open string sounds: say whether that is too many. From measure 4 into measure 5 the fretting thumb takes C♯, the 5th string at fret 11, twice: check that it reaches. If it does not, C♯ is also the 1st string at fret 11, hammered on from B and then pulled off from D. In measure 7, E and G are next to each other at fret 5: say whether you lay one finger across the two strings or use two. Three notes are slurred, in measures 1, 6 and 8: check that they are as loud as the picked ones.' }),
        lick('brk-hornpipe-b-melodic', 'Sailor’s Hornpipe · the second part, melodic', 'break', 'melodic', HORNPIPE_SECOND_CHORDS, bars(...HORNPIPE_SECOND_MELODIC),
            'A pickup and eight measures, one for each measure of the melody tab, over the rolled break’s chords. All 53 notes of the tune are here, each at its own count and pitch, and all but two are picked: the A that ends measure 2 and the F♯ in measure 6 are pulled off. Ten more fill in where the tune holds a note. Measure 1 is the rolled break’s, and so is measure 3 but for its last note, which is the open B here. From count 2 of measure 5 to the end it is the first part’s break again.',
            { played: '2026-12-29', scale: 'D major', outside: [H_SHARP],
              from: 'Written for this page on the melody tab above, whose notes are the 1918 book’s [14]. The chords are the rolled break’s, read from the piano part of that book [14] and moved from B♭ up to D.',
              ask: 'Play the whole tune, each part twice, and listen for the joins. From measure 2 into measure 3, B, A and G♯ come one after the other on the 3rd string, at frets 4, 2 and 1, and the A is pulled off: check that the three come out even. After measure 3 the hand goes from frets 1 and 2 to fret 6 while one open B sounds: say whether that is enough time. In measure 5, B is the 1st string at fret 9, with the hooked A before it and after it: check that the hand gets up there and back in time. If you know Bill Keith’s “Sailor’s Hornpipe,” say whether this is too close to it to publish.' })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
