/*
 * The breaks page's tab, one record each.
 *
 * `tab` is the lick, written the way ../lib/tab.js explains at its top. The
 * tab on the page, the spoken version and the sound are all made from it.
 *
 * The tune is Soldier's Joy, which Kyle approved on 2026-12-25. Its notes
 * are the ones The Athole Collection printed in 1884, read in a
 * transcription of that print and moved from D down to G. Which string and
 * finger plays each note is this page's: no arrangement was copied from a
 * tab book or taken from a recording. The tests hold every version to the
 * print, note by note.
 *
 * A break that changes style gives `style` as a list, one for each measure.
 * The one break and its three joins are built from measures of the versions
 * above them, so a note is written once.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` and `ask`.
 *
 * Every id starts "brk-", as the ones on the songs page do: they were written
 * here first. A test refuses an id that two tabs share.
 */
(function (root) {
    'use strict';

    const MINE = 'Written for this page.';
    const PRINT = 'The notes are the 1884 print’s [1], moved from D down to G. Which string and finger plays each one is this page’s.';
    const BLUE = { pc: 10, why: 'the blue third, a fret below the B it leans on' };
    const bars = (...m) => m.join(' | ');
    // Every fret n higher: how a line with no open string in it changes key.
    const up = (tab, n) => tab.replace(/\.(\d+)/g, (_, f) => '.' + (Number(f) + n));

    const FIRST = ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G'];
    const SECOND = ['', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G'];

    // The first part, rolled. Its measure 1 is also the print's, note for note.
    const OPEN_G = 'm1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t3.0 i2.0';
    const ROLLED = ['r:12 t5.0 i2.5', OPEN_G,
        'm1.0 i2.0 t5.0 m1.0 t5.0 i2.0 m1.4 p1.2',
        'm1.0 i2.0 t3.0 i2.0 m1.0 i2.0 t5.0 m1.0',
        'i2.1 m1.0 t3.2 m1.0 t3.2 m1.0 i2.0 h2.1',
        'm1.0 i2.0 t3.0 i2.0 m1.0 i3.2s4 t5.0 i2.0',
        'm1.0 i2.0 t5.0 m1.0 t5.0 m1.0 i2.0 h2.1',
        'm1.0 i2.0 t3.0 m1.0 i2.1 m1.0 t4.4 i2.1',
        'm1.0+t5.0:4 t3.0:4 t3.0:4 r:4'];
    // The first part, every printed note, each quick note on a different string from the one before.
    const MELODIC = ['r:12 t5.0 i2.5', OPEN_G,
        'm1.0:4 t5.0:4 t5.0:4 m1.4 i2.5', OPEN_G,
        't3.5:4 t4.7:4 t4.7:4 i2.0 t3.5', OPEN_G,
        'm1.0:4 t5.0:4 t5.0:4 i2.12 t5.10',
        'm1.12 i2.12 t5.0 i2.12 m1.10 i2.10 t3.11 i2.10',
        't5.0:4 t3.0:4 t3.0:4 r:4'];
    // The first part with no open string: the thumb on the beats, the index between them.
    const CLOSED_G = 't2.3 i3.4 t4.5 i3.4 t2.3 i3.4 t4.5 i3.4';
    const HIGH = 't1.12 i1.9 t2.8 i1.9 t1.10 i1.7 t2.7 i1.7';
    const LAST = 't2.8:4 t4.5:4 t4.5:4 r:4';
    const SINGLE = ['r:12 t1.5 i2.5', CLOSED_G,
        't2.3:4 t1.5:4 t1.5:4 t1.4 i2.5', CLOSED_G,
        't3.5:4 t3.2:4 t3.2:4 t3.4 i3.5', CLOSED_G,
        't2.3:4 t1.5:4 t1.5:4 t1.9 i1.10', HIGH, LAST];
    // The second part, single-string, between frets 7 and 12.
    const TOP = 't1.9 i2.8 t1.9 i1.10 t1.12:4 t1.10 i1.9';
    const SECOND_SINGLE = ['r:12 t1.12 i1.10', TOP,
        't1.7 i2.7 t1.7 i1.9 t1.10:4 t1.12 i1.10', TOP,
        't1.7 i2.8 t2.7 i3.9 t3.7:4 t1.12 i1.10', TOP,
        't1.7 i2.7 t1.7 i1.9 t1.10:4 t1.9 i1.10', HIGH, LAST];
    // The second part, rolled, at its own pitch. The bare version lies along the 1st string, so the middle finger has it on the beats: the
    // Scruggs page's middle-leading roll. The hand moves while the open 5th string sounds. Where the tune steps down into the next measure, a
    // pull-off takes the place of that roll's last note. Measure 4 is one chord shape. Measure 7 is the tune, a broken chord already.
    const LEAD_G = 'm1.9 i2.8 m1.9 t5.0 m1.12 i2.8 m1.10';
    const SECOND_ROLLED = ['r:12 m1.12 p1.10', LEAD_G + ' p1.9',
        'm1.7 i2.7 m1.7 t5.0 m1.10 i2.10 m1.12 p1.10', LEAD_G + ' t5.0',
        'i2.10 m1.10 t3.11 m1.10 t4.12 i2.10 m1.12 t5.0', LEAD_G + ' p1.9',
        'm1.7 i2.7 m1.7 t5.0 m1.10 i2.7 m1.9 t5.0', MELODIC[7], ROLLED[8]];
    // The second part, every printed note, from one place for the hand: frets 9 to 12, where the melodic page has the four notes above the top G.
    // Only measure 4 leaves it. The scale's own F♯ and E would be five frets back, so it has the single-string version's, two frets back, and an
    // open string covers the hand both ways. It ends as the first part does, from the last two notes of measure 6.
    const RUN_G = 'm1.9 t5.0 m1.9 t5.10 m1.12:4 t5.10 m1.9';
    const RUN_D = 'i2.10 t3.11 i2.10 m1.9 t5.10:4';
    const SECOND_MELODIC = ['r:12 m1.12 t5.10', RUN_G, RUN_D + ' m1.12 t5.10', RUN_G,
        'i2.10 t5.0 i2.7 t3.9 m1.0:4 m1.12 t5.10', RUN_G, RUN_D + ' i2.12 t5.10', MELODIC[7], MELODIC[8]];

    // Licks from the Scruggs page, a measure at a time. A test holds each to the page it came from.
    const HOME = 't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0';
    const FORWARD = 't3.0 i2.0 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0';
    const G_LICK = 't3.2s3 m1.0 t5.0 i3.3p2 m1.0 i3.0 t5.0 m1.0';
    const LICKS_ONLY = ['r:8 r t4.0 h4.2 t4.4', 'i3.0 m1.0 t5.0 i2.0 m1.0 t5.0 i2.0 m1.0',
        't3.0 i2.0 t5.0 m1.0 t3.2 m1.0 t3.4 m1.0', 'i2.1 t4.2 m1.2 t5.0 i2.1 m1.2 t5.0 m1.2',
        't3.2s4 i2.0 m1.0 t3.2s4 i2.0 m1.0 t5.0 m1.0',
        't3.0h2 i2.1 m1.0 t5.0 i2.1 m1.0 t4.4 m1.0', HOME,
        G_LICK, 't3.0:4 m1.0+i2.0+t5.0:4 r:8'];

    // The Scruggs page's alternating thumb roll, on the chords of C and of D.
    const ROLL_G = 't3.0 i2.0 t5.0 m1.0 t4.0 i2.0 t5.0 m1.0';
    const ROLL_C = 't3.0 i2.1 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2';
    const ROLL_D = 't3.2 i2.3 t5.7 m1.4 t4.0 i2.3 t5.7 m1.4';

    // The measure that joins the two parts: the first part's last three notes and the second part's two pickup notes.
    const JOIN = 't2.8:4 t3.0:4 t3.0:4 t1.12 i1.10';
    const WHOLE = ROLLED.slice(0, 5).concat(MELODIC.slice(5, 8), JOIN, SECOND_SINGLE.slice(1, 5), FORWARD, ROLLED[4], ROLLED[7], ROLLED[8]);
    const WHOLE_STYLE = [].concat(Array(5).fill('scruggs'), Array(3).fill('melodic'), Array(5).fill('single-string'), Array(4).fill('scruggs'));

    const base = { scale: 'G major', played: '', from: MINE, ask: '' };
    const lick = (id, title, job, style, chords, tab, use, more) => Object.assign({}, base, { id, title, job, style, chords, tab, use }, more);
    const licks = [
        lick('brk-a-bare', 'Soldier’s Joy, first part · the notes on the beats', 'melody', 'scruggs', FIRST,
            bars('r:12 t5.0:4', 'm1.0:4 t3.0:4 m1.0:4 t3.0:4', 'm1.0:4 t5.0:4 t5.0:4 m1.4:4', 'm1.0:4 t3.0:4 m1.0:4 t3.0:4', 'i2.1:4 t3.2:4 t3.2:4 i2.0:4',
                'm1.0:4 t3.0:4 m1.0:4 t3.0:4', 'm1.0:4 t5.0:4 t5.0:4 m1.9:4', 'm1.12:4 t5.0:4 m1.10:4 m1.4:4', 't5.0:4 t3.0:4 t3.0:4 r:4'),
            'The first part with only the note that falls on each beat, held for the whole beat. Measures 1, 3 and 5 are the same four notes, D and G twice over. Measure 7 is the top of the part: D is the 1st string at fret 12.',
            { played: '2026-12-29', from: 'Each note is the one the 1884 print has on that beat [1], moved from D down to G. Where each is fretted is this page’s.',
              ask: 'Hum the tune against it. It should be the tune with the quick notes left out.' }),

        lick('brk-a-scruggs', 'First part · rolled', 'melody', 'scruggs', FIRST, bars(...ROLLED),
            'Every note of the bare version is still on its beat, as the same note name, though here and there an octave away. Measure 1 is the tune note for note: its notes are the open G chord, so the roll is the melody. Measure 2 ends with a pull-off from F♯ to E, and measures 4 and 6 with a hammer-on from B to C. Measure 5 slides up to B on the 3rd string. Measure 7 stays at the nut, an octave under the tune.',
            { played: '2026-12-29', from: 'Written for this page around the notes of the 1884 print [1].',
              ask: 'Listen for whether the tune can still be heard. In measures 1, 3 and 5 the picking hand goes middle, index, thumb, index, which is not one of the eight rolls on the Scruggs page: check that it sits under your hand. In measure 5 the index picks the slide on the 3rd string.' }),
        lick('brk-a-melodic', 'First part · note for note', 'melody', 'melodic', FIRST, bars(...MELODIC),
            'Every note the print has, and nothing added. Two notes that follow each other quickly are never on the same string. Up to measure 5 every note is where the melodic page’s scale keeps it. Measures 6 and 7 go up the neck: B is the 2nd string at fret 12, C the 5th string at fret 10 and D the 1st string at fret 12.',
            { played: '2026-12-29', from: PRINT,
              ask: 'Measure 7 is the hard one. Check the fretting: one hand position over frets 10 to 12, with the open 5th string for the G.' }),
        lick('brk-a-single', 'First part · single string', 'melody', 'single-string', FIRST, bars(...SINGLE),
            'The same notes with no open string anywhere. Up to measure 5 they stay inside frets 2 to 5, around the G chord in the F shape: 4th string fret 5, 3rd string fret 4, 2nd string fret 3, 1st string fret 5. The thumb plays on the beats and the index between them. Measure 4 is five notes on the 3rd string. Measures 6 and 7 climb the 1st string to fret 12. Up there the index has fret 8, the middle finger 9, the ring finger 10 and the little finger 12, and then the index drops back to 7.',
            { played: '2026-12-29', from: PRINT, ask: 'Work out the fretting fingers in measures 6 and 7, where the hand leaves frets 2 to 5.' }),

        lick('brk-b-bare', 'Second part · the notes on the beats', 'melody', 'scruggs', SECOND,
            bars('r:12 m1.12:4', 'm1.9:4 m1.9:4 m1.12:4 m1.10:4', 'm1.7:4 m1.7:4 m1.10:4 m1.12:4', 'm1.9:4 m1.9:4 m1.12:4 m1.10:4', 'm1.7:4 m1.4:4 m1.0:4 m1.12:4',
                'm1.9:4 m1.9:4 m1.12:4 m1.10:4', 'm1.7:4 m1.7:4 m1.10:4 m1.9:4', 'm1.12:4 t5.0:4 m1.10:4 m1.4:4', 't5.0:4 t3.0:4 t3.0:4 r:4'),
            'The second part lies an octave higher, along the 1st string as far as fret 12. Its last two measures are the first part’s last two again.',
            { played: '2026-12-29', from: 'Each note is the one the 1884 print has on that beat [1], moved from D down to G. Where each is fretted is this page’s.',
              ask: 'Finding a melody along one string is a way to hear it, not a way to play it. Check that it is the tune.' }),
        lick('brk-b-scruggs', 'Second part · rolled', 'melody', 'scruggs', SECOND, bars(...SECOND_ROLLED),
            'Every note of the bare version is still on its beat, at its own pitch. In measures 1, 2, 3, 5 and 6 the middle finger picks it on the 1st string, and the index and thumb fill in. Measure 4 is the D7 chord at frets 10 to 12. Measure 7 is the tune note for note, as the melodic version of the first part has it. The last measure is the rolled first part’s.',
            { played: '2026-12-29', from: 'Written for this page around the notes of the 1884 print [1].',
              ask: 'Listen for whether the tune can still be heard. In measures 1, 3 and 5 check the reach from the 2nd string at fret 8 to D, the 1st string at fret 12. Into measures 2 and 6 the hand goes back one fret with no open string to cover it: check that the join is clean. Say whether you would rather have the whole part an octave lower, at the nut.' }),
        lick('brk-b-melodic', 'Second part · note for note', 'melody', 'melodic', SECOND, bars(...SECOND_MELODIC),
            'Every note the print has, and nothing added. In measures 1, 2, 3, 5 and 6 the hand stays at frets 9 to 12, a finger to a fret: B is the 1st string at fret 9, A the 2nd string at fret 10, F♯ the 3rd string at fret 11 and D the 1st string at fret 12. The fretting thumb has C, the 5th string at fret 10. In measure 4 the hand goes back two frets, for F♯ and E, and comes up again. From count 4 of measure 6 to the end it is the melodic first part again.',
            { played: '2026-12-29', from: PRINT,
              ask: 'In measures 1, 3 and 5 only the middle finger and the thumb pick: check that they come out even. The fretting thumb takes C on the 5th string twelve times: check that it reaches, or say which finger you would use. In measure 4, F♯ could also be the 1st string at fret 4 and E the 2nd string at fret 5, where the melodic page has them. That is a longer move: say which you would rather have. If you know a melodic version of the tune from a record, say whether either part is too close to it to publish.' }),
        lick('brk-b-single', 'Second part · single string', 'melody', 'single-string', SECOND, bars(...SECOND_SINGLE),
            'Every note of the second part. Until its last two notes it stays between frets 7 and 12, most of it on the 1st string. In measures 1, 3, 5 and 7 the index has fret 8, the middle finger 9, the ring finger 10 and the little finger 12, and the index drops back for fret 7. Measure 4 comes down across three strings to D on the 3rd string at fret 7, then jumps back to the top.',
            { played: '2026-12-29', from: PRINT, ask: 'Work out the fretting fingers, and check the reach up to fret 12.' }),

        lick('brk-licks', 'Eight measures from licks alone', 'break', 'scruggs', ['', 'G', 'G', 'C', 'G', 'D7', 'G', 'G', 'G'], bars(...LICKS_ONLY),
            'No melody at all: a kickoff, the walk up to C, a fill, D7 back to G and the tag, each lifted whole from the Scruggs page. The chords are made up for practice and are not a song.',
            { played: '2026-12-29', outside: [BLUE], from: 'Every measure is a lick from the Scruggs page, unchanged. The tag there is a stock phrase written from memory.',
              ask: 'Check that the joins between the licks fall under the hand.' }),

        lick('brk-whole', 'Soldier’s Joy · once through', 'break', WHOLE_STYLE,
            ['', 'G', 'G', 'G', 'D7', 'G', 'G', ['G', 'D7'], 'G', 'G', 'D7', 'G', 'D7', 'G', 'D7', ['G', 'D7'], 'G'], bars(...WHOLE),
            'Once through the tune. The pickup and measures 1 to 4 are rolled. Measures 5 to 7 are note for note, in melodic style. Measure 8 changes to single-string, and measures 9 to 12 stay there, up the neck. Measures 13 to 16 are rolled again: a forward roll and the first part’s D7 measure, which are not the tune, then the first part’s last two measures to close.',
            { played: '2026-12-29', from: 'Measures 1 to 7, 9 to 12 and 14 to 16 are measures of the versions above, unchanged, and measure 13 is the Scruggs page’s forward roll. Measure 8 is new: it joins the two parts.',
              ask: 'Play it slowly with the loop off first. Each of its three joins has a loop of its own below.' }),

        lick('brk-join-1', 'Join 1 · a roll into melodic', 'exercise', ['scruggs', 'melodic'], ['D7', 'G'], bars(WHOLE[4], WHOLE[5]),
            'Measures 4 and 5 of the break. The roll ends with the index on the open 2nd string and a hammer-on to C. The melodic line starts with the middle on the open 1st string.',
            { played: '2026-12-29', from: 'Two measures of the break above, unchanged.' }),
        lick('brk-join-2', 'Join 2 · melodic into single-string', 'exercise', ['melodic', 'single-string'], [['G', 'D7'], 'G'], bars(WHOLE[7], WHOLE[8]),
            'Measures 7 and 8. The melodic line ends with the index on the 2nd string at fret 10. The single-string line starts with the thumb on the 2nd string at fret 8, the same string straight away: a roll never does that, and single-string playing does it all the time.',
            { played: '2026-12-29', from: 'Two measures of the break above, unchanged.', ask: 'Check that the thumb can follow the index onto the same string at your tempo.' }),
        lick('brk-join-3', 'Join 3 · single-string into a roll', 'exercise', ['single-string', 'scruggs'], ['D7', 'G'], bars(WHOLE[12], WHOLE[13]),
            'Measures 12 and 13. The single-string line ends with the index on the 1st string at fret 10. The roll starts with the thumb on the open 3rd string, and its eight open notes give the fretting hand time to come back down the neck.',
            { played: '2026-12-29', from: 'Two measures of the break above, unchanged.' }),

        lick('brk-capo-check', 'After the capo · check the 5th string', 'exercise', 'scruggs', ['G'], 't5.0:4 m1.5:4 t5.0:4 m1.5:4',
            'The 5th string and the 1st string at fret 5 are the same note. With a capo on, count that fret from the capo. If the two notes beat against each other, retune the 5th string.', { played: '2026-12-29' }),

        lick('brk-c-chords', 'The three chords of C · one roll', 'exercise', 'scruggs', ['C', 'F', 'G', 'C'],
            bars(ROLL_C, 't3.2 i2.1 t5.0 m1.3 t4.3 i2.1 t5.0 m1.3', ROLL_G, ROLL_C),
            'Hold each chord and let the alternating thumb roll play what is under the fingers. C is 4th string fret 2, 2nd string fret 1, 1st string fret 2. F is 4th string fret 3, 3rd string fret 2, 2nd string fret 1, 1st string fret 3. G is the open strings.',
            { played: '2026-12-29', scale: 'C major', from: 'The roll and its C and G measures are the Scruggs page’s. The F measure is new: the F shape, two frets below where it makes G.',
              ask: 'The 5th string stays on G, which is not a note of the F chord. Check whether you let it ring there.' }),
        lick('brk-d-chords', 'The three chords of D · the 5th string at fret 7', 'exercise', 'scruggs', ['D', 'G', 'A', 'D'],
            bars(ROLL_D, 't3.0 i2.0 t5.7 m1.0 t4.0 i2.0 t5.7 m1.0', 't3.2 i2.2 t5.7 m1.2 t4.2 i2.2 t5.7 m1.2', ROLL_D),
            'The same roll with the 5th string hooked at fret 7, so the tab writes it 7 and it sounds A. D is 3rd string fret 2, 2nd string fret 3, 1st string fret 4, over the open 4th string. G is the open strings. A is all four long strings at fret 2.',
            { played: '2026-12-29', scale: 'D major', from: 'Written for this page: the Scruggs page’s roll, on the three chords a column on playing in D names [12].',
              ask: 'Check the D chord shape against the one you use, and the A of the 5th string ringing over the G chord.' }),

        lick('brk-c-single', 'First line in C · the same shape, five frets up', 'position', 'single-string', ['', 'C', 'C', 'C', 'G7'], up(bars(...SINGLE.slice(0, 5)), 5),
            'The pickup and first four measures of the single-string version with every fret five higher and nothing else changed. It is now in C.',
            { played: '2026-12-29', scale: 'C major', from: 'The single-string version above, five frets higher. The notes are the 1884 print’s [1], which has them in D. Which string and finger plays each one is this page’s.', ask: 'Check that the shape still falls under the hand at frets 7 to 10.' }),
        lick('brk-d-single', 'First line in D · seven frets up', 'position', 'single-string', ['', 'D', 'D', 'D', 'A7'], up(bars(...SINGLE.slice(0, 5)), 7),
            'The same five measures seven frets above G. It is now in D, at the pitch the 1884 print gives.',
            { played: '2026-12-29', scale: 'D major', from: 'The single-string version above, seven frets higher, which puts the 1884 print’s notes [1] back in D. Which string and finger plays each one is this page’s.', ask: 'Check that the shape still falls under the hand at frets 9 to 12.' }),
        lick('brk-c-scale', 'The C scale · one note changed from G', 'exercise', 'melodic', ['C', 'C'],
            't3.5 m1.0 i2.5 m1.3 t5.0 m1.3 i2.5 m1.0 | t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 t3.5:4',
            'C up to G and back, then down to the low G and home to C. Every note is where the melodic page’s G scale keeps it, except one: F♯, the 1st string at fret 4, becomes F at fret 3.',
            { played: '2026-12-29', scale: 'C major', from: 'Written for this page: the G scale’s fingering with one note changed. The C scale in Bill Evans’s book [19] has each of these notes in the same place, but for the low G, which it leaves out.',
              ask: 'Check it against the C scale you know.' }),
        lick('brk-d-scale', 'The D scale · the 5th string at fret 7', 'exercise', 'melodic', ['D', 'D'],
            'm1.0 i2.5 m1.4 h1.5 t5.7 m1.5 p1.4 i2.5 | m1.0 t3.6 i2.0 t4.7 i2.0 t3.6 m1.0:4',
            'D up to A and back, then down to the low A and home to D. Again one note changes: C, the 3rd string at fret 5, becomes C♯ at fret 6. Hook the 5th string at fret 7 first, as for the three chords above. It sounds A there, so it plays the top note. G goes to the 1st string at fret 5, hammered on from F♯ on the way up and pulled off to F♯ on the way down. Give that G the ring finger: the E is at fret 5 too, on the 2nd string.',
            { played: '2026-12-29', scale: 'D major', from: 'Written for this page. The melodic page’s “Up to A on the 1st string” has the notes of the first measure with the 5th string open, for the G, and the A on the 1st string at fret 7. The D scale in Bill Evans’s book [19] has the second measure’s places, and the first measure’s G and A, with the 5th string at A there too. Its E and F♯ above the open 1st string are in other places.',
              ask: 'Check the hammer-on and the pull-off between frets 4 and 5, and which finger you give the G: the E is at fret 5 too, on the 2nd string. Check the C♯ on the 3rd string at fret 6 against the D scale you know.' }),
        lick('brk-am-scale', 'A minor · the C scale’s notes, home on A', 'exercise', 'melodic', ['Am', 'Am'],
            't4.7 i2.0 t3.5 m1.0 i2.5 m1.3 t5.0 m1.7 | t5.0 m1.3 i2.5 m1.0 t3.5 i2.0 t4.7:4',
            'A up to A and back. Every note but the top one is in the C scale of the section before, on the same string and fret. The top A is the 1st string at fret 7, where the melodic page puts it when a line turns back.',
            { played: '2026-12-29', scale: 'C major', from: 'Written for this page from the C scale above. One course says the A minor scale is the same as the C major scale [4]. Its fingering was not read.',
              ask: 'Check that it sounds minor when you start and end on A.' })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
