/*
 * The blues page's patterns and licks, one record each, in the same form as
 * ../scruggs/licks.js: `tab` is written the way ../lib/tab.js explains at its
 * top, and the tab on the page, the spoken version and the sound are all made
 * from it.
 *
 * A record with `part` is a pattern to play behind a singer, a measure for
 * each chord. A record with `bar` is for two bars of the twelve, and `bar` is
 * the first of them. ./jam.js joins them into a whole chorus, so any choice
 * for two bars has to lead into any choice for the next two. The tests try
 * every pair. No tab here goes above fret 9, so that a chorus is drawn alike
 * whatever is in it, and none that can start a chorus opens with a rest.
 * A record with neither is an ending, and the jam never picks one.
 *
 * This page is about twelve bars, not a style, so each record names the style
 * it is played in and is held to that style's right-hand rules.
 *
 * `played` is the date Kyle played the lick on a banjo and said it is right.
 * Until then the page marks it "tab not yet checked" and shows `from` (where the
 * notes came from) and `ask` (what to listen for). Kyle agreed to three stock
 * patterns: the vamp, the boogie and the walk-down in bar 11. The five endings
 * are stock ones too, and he has played them. The rest was written for this page. No lick here was copied from a tab book or taken
 * note for note from a recording.
 *
 * Every id starts "blues-", so it cannot collide with an id on another page.
 */
(function (root) {
    'use strict';

    const MINE = 'Written for this page.';
    const MEMORY = 'A stock phrase, written from memory. No written source was read for it.';
    // E♭ is in none of the three chords: a walk from F down to D has to pass it.
    const WALK = { pc: 3, why: 'one step of the walk down from F to D' };
    const UP = { pc: 1, why: 'one step of the walk up from B to D' };
    const WALK_E = { pc: 0, why: 'one step of the walk down from D to B' };
    const FIFTH = { pc: 1, why: 'or D♭, the lowered fifth' };
    const SLID = 'The first bar is the same as in ';

    const base = { scale: 'G7, C7 and D7', played: '', from: MINE, ask: '' };
    const make = style => (id, title, job, chords, tab, use, more) => Object.assign({}, base, { id: 'blues-' + id, title, job, style, chords, tab, use }, more);
    const roll = make('scruggs'), single = make('single-string'), scale = make('melodic');

    // The chords under each two bars. The last is the turnaround with the 6 minor and the 2 minor in it, two chords to a bar.
    const G = ['G7', 'G7'], TO_C = ['G7', 'C7'], C = ['C7', 'C7'], TO_EM = ['G7', 'Em'], DOWN = ['D7', 'C7'], TURN = ['G7', 'D7'], FOUR = [['G7', 'Em'], ['Am', 'D7']], HOME = ['G7', ['D7', 'G7']];

    const licks = [
        // Behind the singer.
        roll('vamp', 'The vamp', 'backup', ['D7', 'C7', 'G7', 'G7'],
            't4.4:4 m1.4+i2.3+t3.5 x t4.4:4 m1.4+i2.3+t3.5 x | t4.2:4 m1.2+i2.1+t3.3 x t4.2:4 m1.2+i2.1+t3.3 x | t4.5:4 m1.3+i2.3+t3.4 x t4.5:4 m1.3+i2.3+t3.4 x | t4.5:4 m1.3+i2.3+t3.4 x t4.3:4 m1.3+i2.3+t3.4 x',
            'The thumb plays the 4th string on counts 1 and 3. On 2 and 4 the thumb, index and middle pinch the three strings above it. [8] Just after the pinch, let the fretting fingers up until they only touch the strings, and the chord stops short. [8] That is the x in the tab. The shapes, from the 4th string to the 1st: G7 is 5 4 3 3, C7 is 2 3 1 2, and D7 is 4 5 3 4, which is C7 moved up two frets. In the last measure the thumb goes down to F on count 3, the 4th string at fret 3, one fret from where C7 and D7 both start.',
            { played: '2027-01-01', part: 'vamp', from: 'The picking and the stopped strings are from a source [8], in words. The shapes were worked out from the tuning, and no source was read for them.',
              ask: 'Check the three shapes against the ones you use, and listen for the pinch: it should be short.' }),
        roll('vamp-six', 'The vamp with the 6 minor', 'backup', ['Em', ['G7', 'Em'], ['Am', 'D7']],
            't4.5:4 m1.5+i2.5+t3.4 x t4.5:4 m1.5+i2.5+t3.4 x | t4.5:4 m1.3+i2.3+t3.4 x t4.5:4 m1.5+i2.5+t3.4 x | t4.2:4 m1.2+i2.1+t3.2 x t4.4:4 m1.4+i2.3+t3.5 x',
            'Em is 5 4 5 5: G7 with its top two strings two frets higher. Am is 2 2 1 2: C7 with its 3rd string one fret lower. The second and third measures change chord on count 3, as the last two bars do in the form with four chords there.',
            { played: '2027-01-01', part: 'vamp', from: 'The picking is the vamp’s. [8] The two shapes were worked out from the tuning, and no source was read for them.', ask: 'Check the two shapes against the ones you use.' }),
        roll('boogie', 'The boogie', 'backup', ['D7', 'C7', 'G7', 'G7'],
            't4.0+i3.2 m1.0 t4.0+i3.4 m1.0 t4.0+i3.5 m1.0 t4.0+i3.4:4 | m1.5+t3.5 i2.5 m1.7+t3.5 i2.5 m1.8+t3.5 i2.5 m1.7+t3.5 i2.5 | m1.0+t3.0 i2.0 m1.2+t3.0 i2.0 m1.3+t3.0 i2.0 m1.2+t3.0 i2.0 | m1.0+t3.0 i2.0 m1.2+t3.0 i2.0 m1.3+t3.0 i2.0 t3.3h4 r',
            'Under the line the chord’s own note stays put. The line goes from the 5th of the chord to the 6th, the flat 7th and back, a note to a beat. Over G7 it is D, E, F and E on the 1st string, over the open 3rd. Over C7 it is G, A, B♭ and A on the 1st string, over C, the 3rd string at fret 5, with E between, the 2nd string at fret 5. Over D7 it is A, B, C and B on the 3rd string, over the open 4th. The last measure ends with a hammer-on from B♭ to B, for the end of a line of the song.',
            { played: '2027-01-01', part: 'boogie', from: 'The line is a stock one, written from memory, and no written source was read for it. Where it sits on the banjo was worked out from the tuning.',
              ask: 'Check the reach in the C7 measure: B♭ is the 1st string at fret 8, with two strings held at fret 5.' }),
        roll('boogie-turn', 'The boogie, turning around', 'backup', TURN,
            'm1.3+t3.0 i2.0 m1.2+t3.0 i2.0 m1.1+t3.0 i2.0 m1.0+t3.0:4 | t4.0+i3.2 m1.0 t4.0+i3.4 m1.0 t4.0+i3.5 m1.0 t4.4:4',
            'Bars 11 and 12, the turnaround. In bar 11 the line comes down a fret at a time, F, E, E♭ and D on the 1st string, over the open 3rd. In bar 12 the boogie climbs over D7, A, B and C, and ends on F♯, the 4th string at fret 4, a half step below G.',
            { played: '2027-01-01', part: 'boogie', bar: 11, outside: [WALK], from: 'Two stock phrases, written from memory. No written source was read for them.', ask: 'Check the walk down against the one you know.' }),
        roll('roll', 'The roll', 'backup', ['G7', 'C7', 'G7', 'D7'],
            't3.0 i2.0 m1.3 t5.0 i2.0 m1.3 t5.0 i2.0 | t4.2 i2.1 m1.2 t5.0 i2.1 m1.2 t3.3 i2.1 | t3.0 i2.0 m1.3 t5.0 i2.0 m1.3 t5.0 m1.0 | t4.0 i2.1 m1.0 t3.2 i2.1 m1.0 t4.4 i2.1',
            'Forward rolls, the kind players use most behind a singer [9], over seventh chords. What makes G7 is F, the 1st string at fret 3. What makes C7 is B♭, the 3rd string at fret 3, added to C. D7 is the 3rd string at fret 2 and the 2nd at fret 1, and on count 4 the thumb adds F♯, the 4th string at fret 4.',
            { played: '2027-01-01', part: 'roll', from: 'Written for this page. That forward rolls suit backup is from a source [9]. These notes are not.', ask: 'Listen for whether it stays behind a voice or fights it.' }),
        roll('roll-six', 'The roll with the 6 minor', 'backup', ['Em', ['G7', 'Em'], ['Am', 'D7']],
            't4.2 i2.0 m1.2 t5.0 i2.0 m1.2 t3.0 m1.0 | t3.0 i2.0 m1.3 i2.0 t4.2 i2.0 m1.2 i2.0 | t3.2 i2.1 m1.2 i2.1 t4.4 i2.1 m1.0 i2.1',
            'For Em, press the 4th and 1st strings at fret 2 and leave the rest open. A bar with two chords gives each of them four notes: thumb, index, middle, index.',
            { played: '2027-01-01', part: 'roll', ask: 'Check that the change on count 3 comes in time.' }),

        // The same vamp with no open string, for a key that no capo reaches in comfort.
        roll('vamp-e', 'The vamp in E', 'backup', ['B7', 'A7', 'E7', 'E7'],
            't4.9:4 m1.7+i2.7+t3.8 x t4.9:4 m1.7+i2.7+t3.8 x | t4.7:4 m1.5+i2.5+t3.6 x t4.7:4 m1.5+i2.5+t3.6 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.7 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.7 x',
            'No capo, and no open string, so these shapes can slide to any key. E7 is 6 7 5 6, which is C7 moved up four frets. A7 is 7 6 5 5 and B7 is 9 8 7 7, which are G7 moved up two frets and four. For F, play all of it one fret higher.',
            { played: '2027-01-01', part: 'vamp-e', scale: 'E7, A7 and B7', from: 'The picking is the vamp’s. [8] The shapes are the ones above, moved up the neck.', ask: 'Check the three shapes against the ones you use.' }),
        roll('vamp-e-six', 'The vamp in E with the 6 minor', 'backup', ['C♯m', ['E7', 'C♯m'], ['F♯m', 'B7']],
            't4.6:4 m1.6+i2.5+t3.6 x t4.6:4 m1.6+i2.5+t3.6 x | t4.6:4 m1.6+i2.5+t3.7 x t4.6:4 m1.6+i2.5+t3.6 x | t4.7:4 m1.7+i2.7+t3.6 x t4.9:4 m1.7+i2.7+t3.8 x',
            'In E the 6 minor is C♯m. C♯m is 6 6 5 6, which is Am moved up four frets, and F♯m is 7 6 7 7, which is Em moved up two.',
            { played: '2027-01-01', part: 'vamp-e', scale: 'E7, A7 and B7', from: 'The picking is the vamp’s. [8] The shapes are the ones above, moved up the neck.', ask: 'Check the two shapes against the ones you use.' }),

        // Line 1: bars 1 and 2, then 3 and 4.
        roll('s-slide', 'The low slide', 'break', G,
            't3.3s4 m1.0 t5.0 i2.0 m1.3 t5.0 i2.0 m1.0 | t3.3p0 m1.0 t4.3 i3.0 m1.0 t5.0 m1.0 i2.0',
            'Bars 1 and 2. B♭, the 3rd string at fret 3, slides up to B on count 1 of the first bar and pulls off to the open G on count 1 of the second. Add F, the 1st string at fret 3, and a plain forward roll has turned into blues.',
            { played: '2027-01-01', bar: 1, ask: 'Listen for whether the slide sounds like one note bending up or like two.' }),
        single('ss-call', 'The high call', 'break', G,
            't2.3 i1.3 t1.5:4 t1.3 i2.3 t3.5 i3.3 | t3.3h4 i4.5:6 r:8',
            'Bars 1 and 2. D and F lead up to the high G, and F, D, C and B♭ come down from it. It gets home with B♭, B and G, and from count 3 of the second bar it leaves room.',
            { played: '2027-01-01', bar: 1, ask: 'Listen for whether two empty beats is the right length of quiet before bar 3.' }),
        scale('mel-down', 'Down the scale', 'break', G,
            't5.0 i2.6 m1.0 i3.5 t4.8 i3.0:6 | t4.0h3 i3.0 m1.0 t5.0 m1.0:8',
            'Bars 1 and 2. G, F, D, C, B♭ and G come down with no two in a row on one string. F is the 2nd string at fret 6, C the 3rd string at fret 5 and B♭ the 4th string at fret 8. The index takes fret 5, the middle finger fret 6 and the little finger fret 8.',
            { played: '2027-01-01', bar: 1, ask: 'Say which fingers you use for frets 6, 5 and 8.' }),
        roll('s-answer', 'Slide and answer', 'fill', G,
            'r:4 t3.3s4 i2.0 m1.0 t5.0 i2.0 m1.3 | t5.0 i2.0 m1.3 t3.0 i2.0 m1.2 t4.3 i2.0',
            'Bars 3 and 4, where the singer has stopped. A rest on count 1 lets the last word finish, and the slide comes on count 2. In the second bar the thumb goes from the high G to the open 3rd string and on to F, the 4th string at fret 3, one fret above the lowest note of C7.',
            { played: '2027-01-01', bar: 3, ask: 'Listen for the join into bar 5: F should pull down to the next note.' }),
        roll('s-climb', 'The climb to C', 'fill', G,
            'r:4 t4.0h3 i3.0 m1.0 t3.3h4 i2.0 m1.0 | t3.0 m1.0 t3.2 m1.0 t3.3 m1.0 t3.4 i2.0',
            'Bars 3 and 4. After a rest come two hammer-ons, D to F on the 4th string and B♭ to B on the 3rd. Then the thumb climbs the 3rd string a note to a beat, G, A, B♭ and B, and the next fret up is C.',
            { played: '2027-01-01', bar: 3, ask: 'Check the first hammer-on: it is three frets wide.' }),
        single('ss-pairs', 'Climb in pairs', 'fill', G,
            'r:4 t3.3h4 i2.3 t1.3 i2.3 t3.3 i3.0 | t3.0 i3.0 t3.2 i3.2 t3.3 i3.3 t3.4 i2.0',
            'Bars 3 and 4. A rest on count 1, then up to F and back down to G. The second bar climbs with every note picked twice, G, A, B♭ and B, and the last B is the open 2nd string. The next fret up is C.',
            { played: '2027-01-01', bar: 3, ask: 'Listen for whether the pairs come out even.' }),
        scale('mel-over', 'Up and over', 'fill', G,
            'r i3.0 t4.8 i3.5 m1.0 i2.6 t5.0 m1.8 | t5.0 i2.6 t5.0 i2.6 m1.0 i3.5 m1.0 i2.0',
            'Bars 3 and 4. It starts after half a beat of rest and goes up, G, B♭, C, D, F and G, to B♭, the 1st string at fret 8. Then it rocks between G and F and falls to the open 2nd string.',
            { played: '2027-01-01', bar: 3, ask: 'Check that you can come in on the “and” of 1 with a band playing.' }),

        // Line 2: bars 5 and 6, then 7 and 8.
        roll('s-rock', 'Rocking on C', 'break', C,
            't4.2 m1.2 t3.0 i2.1 t3.3 m1.2 t3.2 m1.2 | t3.0 m1.2 t4.2 i2.1 m1.2 t5.0 m1.2 i2.1',
            'Bars 5 and 6, over C7. The thumb has a tune of its own on the beats, E, G, B♭ and A and then G and E, and the other two fingers fill in above it. B♭ is the 3rd string at fret 3.',
            { played: '2027-01-01', bar: 5, ask: 'Listen for the thumb’s tune. It should stand out from the rest.' }),
        single('ss-up-down', 'Up and down C7', 'break', C,
            't3.5 i2.5 t1.5 i1.7 t1.8 i1.7 t1.5 i2.5 | t1.5 i1.8 t1.5 i2.5 t3.5 i3.3 t3.0:4',
            'Bars 5 and 6, over C7. C, E, G, A and B♭ go up and come back. The second bar falls from that B♭, the 1st string at fret 8, through G, E, C and B♭ to the open G, a note that C7 and G7 share. Keep the hand at fret 5 when the line goes up to fret 8.',
            { played: '2027-01-01', bar: 5, ask: 'Say whether you keep the hand at fret 5 or move it for fret 8.' }),
        scale('mel-fall', 'Falling through C7', 'break', C,
            't5.0 i2.5 m1.0 i3.5 t4.8 i3.0 t4.8 m1.0 | i2.5 m1.3 t5.0 m1.7 t5.0 i2.5 t3.5:4',
            'Bars 5 and 6, over C7. G, E, D, C, B♭ and G come down. The second bar goes up with E, F, G and A, the 1st string at fret 7, and home with G, E and C. The little finger takes B♭, the 4th string at fret 8, both times.',
            { played: '2027-01-01', bar: 5, ask: 'Say which fingers you use where B♭ comes twice, with one open string between.' }),
        roll('s-pull', 'The pull-off riff', 'fill', G,
            'r:4 i3.3p0 m1.0 t4.3 i3.0 m1.0 t5.0 | i3.3h4 m1.0 t5.0 i3.3p0 m1.0:4 m1.0+i2.0+t5.0:4',
            'Bars 7 and 8. A rest on count 1, then the index picks B♭, the 3rd string at fret 3, and pulls off to the open string. The second bar hammers from the same B♭ up to B, pulls off once more, and stops on a pinch.',
            { played: '2027-01-01', bar: 7, ask: 'Say whether you would pick the 3rd string with the thumb here.' }),
        single('ss-scale', 'The blues scale coming down', 'fill', G,
            'r:4 t1.3 i1.5 t1.3 i2.3 t2.2 i2.1 | t3.3 i3.0 t4.3 i4.5:6 r:4',
            'Bars 7 and 8. After a rest it comes down the blues scale, F, D, D♭, C, B♭ and G. D♭, the 2nd string at fret 2, is the lowered fifth, the one note the blues scale adds to the minor pentatonic. [11] The last beat is left empty.',
            { played: '2027-01-01', bar: 7, outside: [FIFTH], ask: 'Listen for D♭: it should pass, not stay.' }),
        scale('mel-major-blue', 'Major up, blue down', 'fill', G,
            'r:4 i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 | i2.6 m1.0 i3.5 t4.8 i3.0:8',
            'Bars 7 and 8. After a rest it goes up the major pentatonic, G, A, B, D, E and G, and down the minor one, F, D, C, B♭ and G.',
            { played: '2027-01-01', bar: 7, ask: 'Listen for the change of colour when it turns to come down.' }),

        // Line 3: bars 9 and 10, then the turnaround.
        roll('s-two-frets', 'One shape, two frets down', 'break', DOWN,
            't4.4 i2.3 m1.4 t3.5 i2.3 m1.4 t3.5 m1.4 | t4.2 i2.1 m1.2 t3.3 i2.1 m1.2 t3.3:4',
            'Bars 9 and 10. D7 is 4 5 3 4, from the 4th string to the 1st, and C7 is the same shape two frets lower. The right hand plays the same roll over both.',
            { played: '2027-01-01', bar: 9, ask: 'Check the move between the bars. No open string covers it.' }),
        single('ss-two-frets', 'Down two chords', 'break', DOWN,
            't1.7:4 t1.7 i2.7 t3.7 i3.5:6 | t1.5:4 t1.5 i2.5 t3.5 i3.3:6',
            'Bars 9 and 10. A, F♯, D and C come down over D7. Move everything two frets lower and it is G, E, C and B♭ over C7. In each chord that is the 5th, the 3rd, the root and the flat 7th.',
            { played: '2027-01-01', bar: 9, ask: 'Say whether the repeated note at the start of each bar is too plain.' }),
        scale('mel-up-down', 'Up D7, down C7', 'break', DOWN,
            't4.7 i3.5 m1.0 i2.5 m1.4 t5.0 m1.7 t5.0 | i2.5 m1.0 i3.5 t4.8 i3.0 t4.8 i3.5:4',
            'Bars 9 and 10. Over D7 it goes up, A, C, D, E, F♯, G and A. Over C7 it comes down, E, D, C, B♭ and G, and turns back up to C.',
            { played: '2027-01-01', bar: 9, ask: 'Listen for the change of chord: it should be heard in the notes alone.' }),
        roll('s-walk-down', 'The walk-down', 'turnaround', TURN,
            't3.0:4 m1.3 i2.0 m1.2 t5.0 m1.1 i2.0 | m1.0+t4.0 i2.1 t3.2 m1.0 t4.0 m1.0 t4.4 i2.1',
            'Bars 11 and 12, the turnaround. The middle finger comes down the 1st string a fret at a time, F, E and E♭ on counts 2, 3 and 4, and reaches the open D on count 1 of bar 12. The rest is D7, and the thumb’s last note is F♯, the 4th string at fret 4, a half step below G.',
            { played: '2027-01-01', bar: 11, outside: [WALK], from: MEMORY, ask: 'Check it against the walk-down you know.' }),
        roll('s-fall', 'Falling home', 'turnaround', TURN,
            'r:4 m1.3p0 t5.0 i3.3p0 m1.0 t4.3 i3.0 | t4.0 i3.2 m1.0 t4.4 i3.2 m1.0 t3.2 i2.1',
            'Bars 11 and 12, the turnaround. After a rest come two pull-offs, F to D on the 1st string and B♭ to G on the 3rd. Bar 12 is a roll on D7.',
            { played: '2027-01-01', bar: 11, ask: 'Listen for the open notes after the pull-offs. They should be as loud as the rest.' }),
        single('ss-down-up', 'Down and up to D7', 'turnaround', TURN,
            'r:4 t1.5 i1.3 t2.3 i3.5 t3.3h4 i3.0 | t4.0 i4.2 t4.4 i3.2 t2.1 i3.2 t4.4:4',
            'Bars 11 and 12, the turnaround. After a rest it comes down to G, then climbs over D7 with D, E, F♯, A and C, and falls back to F♯, the 4th string at fret 4, a half step below G.',
            { played: '2027-01-01', bar: 11, ask: 'Listen for whether F♯ at the end makes you want to hear bar 1.' }),
        scale('mel-walk-down', 'The walk-down, up high', 'turnaround', TURN,
            't5.0:4 i2.6 t5.0 i2.5 t5.0 i2.4 t5.0 | m1.0 t4.7 i3.5 m1.0 i2.7:8',
            'Bars 11 and 12, the turnaround. The walk-down on the 2nd string, frets 6, 5 and 4: F, E and E♭, with the open 5th string ringing between them. It reaches the open D on count 1 of bar 12 and ends on F♯, the 2nd string at fret 7.',
            { played: '2027-01-01', bar: 11, outside: [WALK], from: 'The walk down is a stock phrase, written from memory. Where it sits here was worked out from the tuning.', ask: 'Listen for whether the 5th string is too loud against the walk.' }),

        // The quick change: C7 in bar 2.
        roll('s-slide-c', 'The low slide, to C', 'break', TO_C,
            't3.3s4 m1.0 t5.0 i2.0 m1.3 t5.0 i2.0 m1.0 | t4.2 m1.2 t3.0 i2.1 t3.3 m1.2 t5.0 i2.1',
            'Bars 1 and 2 with the quick change. ' + SLID + '“The low slide”. The second holds C7 from count 1: 4th string fret 2, 2nd string fret 1, 1st string fret 2. B♭, the 3rd string at fret 3, comes on count 3.',
            { played: '2027-01-01', bar: 1, ask: 'Check that C7 is there on count 1 of the second bar.' }),
        single('ss-call-c', 'The high call, to C', 'break', TO_C,
            't2.3 i1.3 t1.5:4 t1.3 i2.3 t3.5 i3.3 | t3.5 i2.5 t1.5 i1.8 t1.5:4 r:4',
            'Bars 1 and 2 with the quick change. ' + SLID + '“The high call”. Its last note, B♭, goes up two frets to C, and the second bar climbs through C7: C, E, G and B♭. Keep the hand at fret 5 there, and stretch for that B♭, the 1st string at fret 8.',
            { played: '2027-01-01', bar: 1, ask: 'Say whether you move the hand for fret 8 or stretch.' }),
        scale('mel-down-c', 'Down the scale, to C', 'break', TO_C,
            't5.0 i2.6 m1.0 i3.5 t4.8 i3.0:6 | t3.5 m1.0 i2.5 m1.3 t5.0 i2.5 t3.5:4',
            'Bars 1 and 2 with the quick change. ' + SLID + '“Down the scale”. The second goes up, C, D, E, F and G, and comes back through E to C.',
            { played: '2027-01-01', bar: 1, ask: 'Listen for the turn at the bar line, from the low G up to C.' }),

        // The 6 minor in bar 8.
        roll('s-walk-six', 'Walk to the 6', 'fill', TO_EM,
            'r:4 t3.0 i2.0 t5.0 m1.0 t4.4 m1.0 | t4.2 i2.0 m1.2 t5.0 i2.0 m1.2 t4.2 m1.0',
            'Bars 7 and 8, when bar 8 is Em. After a rest the thumb walks down to the new chord with G, F♯ and E: the open 3rd string, then the 4th at frets 4 and 2. The second bar is a roll on Em.',
            { played: '2027-01-01', bar: 7, ask: 'Listen for F♯ over G7. It should sound like a step on the way down.' }),
        single('ss-fall-six', 'Fall to the 6', 'fill', TO_EM,
            'r:4 t1.5 i1.2 t2.3 i2.0 t3.2 i3.0 | t2.0 i3.0 t4.2:8 r:4',
            'Bars 7 and 8, when bar 8 is Em. After a rest the major pentatonic comes down from the high G: G, E, D, B, A and G. It lands on B, G and E, the three notes of Em.',
            { played: '2027-01-01', bar: 7, ask: 'Listen for whether bar 8 sounds like Em with no one else playing.' }),
        scale('mel-over-six', 'Over the top to the 6', 'fill', TO_EM,
            'r:4 i3.0 t4.7 i2.0 m1.0 i2.5 t5.0 | i2.5 m1.0 i2.0 t4.7 i3.0:8',
            'Bars 7 and 8, when bar 8 is Em. After a rest the major pentatonic goes up over G7, G, A, B, D, E and G, and comes down over Em, E, D, B, A and G. The same five notes fit both chords.',
            { played: '2027-01-01', bar: 7, ask: 'Listen for whether it says Em or only G.' }),

        // The turnaround with four chords in it.
        roll('s-four', 'Four chords, rolled', 'turnaround', FOUR,
            't3.0 i2.0 t4.4 m1.0 t4.2 i2.0 t3.0 m1.0 | t3.2 i2.1 m1.2 t5.0 m1.0 t4.4 m1.0 i2.1',
            'Bars 11 and 12 with four chords in them, two beats each: G7, Em, Am and D7. The thumb starts down with G, F♯ and E, and comes back to F♯ near the end, the 4th string at fret 4.',
            { played: '2027-01-01', bar: 11, ask: 'Listen for whether each chord is heard, at two beats each.' }),
        single('ss-four', 'Four chords, one note at a time', 'turnaround', FOUR,
            't3.0 i3.4 t3.0 i4.4 t4.2 i3.0 t2.0 i3.0 | t3.2 i2.1 t3.2 i3.0 t4.4 i3.2 t4.0:4',
            'Bars 11 and 12 with four chords in them, two beats each: G7, Em, Am and D7. The last note of each chord is a step from the first note of the next: F♯ to E, G to A, G to F♯.',
            { played: '2027-01-01', bar: 11, ask: 'Say whether you would rather have the middle finger help the index here.' }),
        scale('mel-four', 'Four chords, on the scale', 'turnaround', FOUR,
            't5.0 m1.0 i2.0 t4.7 i3.0 t4.7 i2.0 m1.0 | t3.5 i2.5 m1.7 t5.0 i2.7 m1.0 t3.5 i2.0',
            'Bars 11 and 12 with four chords in them, two beats each: G7, Em, Am and D7. Over Am come its own three notes, C, E and A, and over D7 come F♯, D and C. In the second bar the index takes the notes at fret 5, and the ring finger both notes at fret 7.',
            { played: '2027-01-01', bar: 11, ask: 'Say which fingers you use for the jump to fret 7 and back to 5.' }),

        // The last time round: bars 11 and 12 again, but home to G7 on count 3. No `bar`, so the jam, which goes round, never picks one.
        roll('end-down', 'Walk down and stop', 'ending', HOME,
            't3.0:4 m1.3 i2.0 m1.2 t5.0 m1.1 i2.0 | m1.0+t4.0 i2.1 t4.4 i2.1 t4.5:4 m1.3+i2.3+t3.4:4',
            'Bars 11 and 12, the last time round. Bar 11 is the walk-down from the turnaround, note for note. In bar 12 the thumb climbs the 4th string, D, F♯ and G, and the last pinch is the G7 of the vamp.',
            { played: '2027-01-02', outside: [WALK], from: MEMORY, ask: 'Check that it sounds finished. Say whether you would let the last chord ring or stop it short.' }),
        single('end-up', 'Walk up and stop', 'ending', HOME,
            't3.0:4 t3.4 i3.4 t3.5 i3.5 t3.6 i3.6 | t3.7 i3.7 t2.7 i1.7 t1.5:8',
            'Bars 11 and 12, the last time round. After the open G the line climbs the 3rd string a fret at a time with every note picked twice, B, C, C♯ and D, and D is there on count 1 of bar 12. Then F♯ and A lead to the high G, the 1st string at fret 5, and that is the end.',
            { played: '2027-01-02', outside: [UP], from: MEMORY, ask: 'Check the climb against the one you know, and say whether you would pick each note once or twice.' }),
        roll('end-shave', 'Shave and a haircut', 'ending', HOME,
            't5.0:4 m1.0 i2.3 m1.2:4 i2.3:4 | r:4 m1.4:4 m1.0+i2.0+t5.0:8',
            'Bars 11 and 12, the last time round. Seven notes everybody knows: G, D, D, E and D, a beat of nothing on count 1 of bar 12, then F♯ and G. The second D is the 2nd string at fret 3, so no string is picked twice in a hurry. The last G is a pinch on open strings.',
            { played: '2027-01-02', from: 'A stock tag, written from memory. No written source was read for it.', ask: 'Check the rhythm against the way it goes at a jam, and say whether the shuffle suits it.' }),
        scale('end-run', 'Run down and stop', 'ending', HOME,
            't5.0:4 m1.3 i2.5 m1.0 t3.5 i2.0 t4.7 | m1.0 i2.7 m1.7 i2.7 t5.0:8',
            'Bars 11 and 12, the last time round. From the open 5th string the scale runs down, G, F, E, D, C, B and A, each note on another string from the one before. In bar 12 the line turns back up, D, F♯, A and F♯, to the same open G on count 3, and that is the end.',
            { played: '2027-01-02', from: MEMORY, ask: 'Check that it sounds finished on one note, and say whether the move from fret 3 to fret 5 comes easily.' }),

        // The same two bars in E, for the vamp with no open string. The jam's button has the four in G only.
        roll('end-e', 'Walk down and stop, in E', 'ending', ['E7', ['B7', 'E7']],
            't4.6:4 t3.7 i2.5 t3.6 i2.5 t3.5 i2.5 | t3.4 i2.4 m1.7:4 m1.6+i2.5+t3.7:8',
            'Bars 11 and 12, the last time round, in E with no capo and no open string. It starts on the thumb’s note in the E7 of the vamp. From count 2 the thumb walks down the 3rd string a fret at a time, D, C♯, C and B, and is on B at count 1 of bar 12. After each of the first three the index finger picks E, the 2nd string at fret 5. For B7 the 2nd string goes down to fret 4 as well, and A is the 1st string at fret 7. On count 3 each of those three strings goes to its place in the E7 of the vamp, and that pinch is the end.',
            { played: '2027-01-02', scale: 'E7, A7 and B7', outside: [WALK_E], from: 'The walk down is a stock one, written from memory, and no written source was read for it. The E7 is the vamp’s. Where the rest sits was worked out from the tuning.', ask: 'Check the reach on count 2 of bar 12: fret 4 is held on two strings and the 1st string is at fret 7. Listen for whether it sounds finished, and say whether you would let the last chord ring or stop it short.' })
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
