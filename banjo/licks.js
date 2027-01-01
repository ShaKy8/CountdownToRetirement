/*
 * The front page's tabs, one record each.
 *
 * Nothing here has notes of its own. Every `tab` is a tab from one of the
 * other pages, or one measure of one, copied as text, and the tests hold each
 * copy equal to the tab it came from. So a tab changed on its own page has to
 * be changed here as well, or the tests fail.
 *
 * `played` follows the original too: the day Kyle marks a tab on its own
 * page, the same date goes in PLAYED below under the copy's id, and the tests
 * hold the two equal.
 *
 * `of` is the id of the tab it is a copy of, so that a reader's own marks are
 * the same on both. The pinch is one measure of a longer tab, and has its own.
 */
(function (root) {
    'use strict';

    const PHRASE = ['G', 'C', 'D7', 'G'];
    const PLAYED = { 'hub-phrase': '2026-12-29', 'hub-phrase-scruggs': '2026-12-29', 'hub-phrase-single': '2026-12-29', 'hub-phrase-melodic': '2026-12-29',
        'hub-slide': '2026-12-29', 'hub-hammer': '2026-12-29', 'hub-pull': '2026-12-29', 'hub-pinch': '2026-12-29',
        'hub-hand-scruggs': '2026-12-29', 'hub-hand-single': '2026-12-29', 'hub-hand-melodic': '2026-12-29' };
    const OF = { 'hub-phrase': 'phrase-bare', 'hub-phrase-scruggs': 'phrase-rolled', 'hub-phrase-single': 'ss-phrase-run', 'hub-phrase-melodic': 'mel-phrase-dressed',
        'hub-slide': 'move-slide', 'hub-hammer': 'move-hammer', 'hub-pull': 'move-pull',
        'hub-hand-scruggs': 'roll-forward-reverse', 'hub-hand-single': 'ss-one-string', 'hub-hand-melodic': 'mel-hand-open' };
    const lick = (id, title, style, job, chords, tab, use, from, ask) => ({ id, title, job, style, scale: 'G major', chords, tab, use, from, ask: ask || '', played: PLAYED[id] || '', of: OF[id] });

    const licks = [
        lick('hub-phrase', 'The phrase on its own', 'scruggs', 'melody', PHRASE,
            't3.0:4 i2.0:4 m1.0:4 m1.0:4 | m1.2:4 m1.2:4 i2.1:8 | m1.0:4 i2.1:4 t3.2:8 | t3.0:16',
            'Eleven notes over G, C, D7 and G. A made-up practice phrase, not a tune. Hear it plain first, so that it can be picked out of the three versions under it.',
            'The same tab as step 1 of “Putting a melody in the roll” on the Scruggs page, picked the way that page picks it.'),
        lick('hub-phrase-scruggs', 'The phrase in Scruggs style', 'scruggs', 'melody', PHRASE,
            't3.0 m1.0 i2.0 t5.0 m1.0 t5.0 m1.0 t5.0 | m1.2 t5.0 m1.2 t4.2 i2.1 t5.0 m1.2 t5.0 | m1.0 t5.0 i2.1 t4.0 i3.2 m1.0 t4.0 m1.0 | t3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0',
            'Every note of the phrase is still on its beat, played a little harder. The notes between come from the chord, and no finger picks twice in a row. The long last note is filled with a roll.',
            'The same tab as step 2 of “Putting a melody in the roll” on the Scruggs page.',
            'Listen for whether the phrase can still be heard.'),
        lick('hub-phrase-single', 'The phrase in single-string style', 'single-string', 'melody', PHRASE,
            't3.0 i3.2 t2.0 i2.1 t1.0 i1.2 t1.0 i1.4 | t1.2 i1.4 t1.2 i1.0 t2.1 i2.0 t2.1 i1.2 | t1.0 i1.2 t2.1 i2.0 t3.2 i3.0 t3.2 i3.4 | t3.0 i3.2 t3.4 i3.2 t3.0:8',
            'The thumb plays every note of the phrase on its beat. Between them the index adds a note of the scale that lies next to one of them, and the long last note is filled with a small turn.',
            'The same tab as step 2 of “Putting a melody in single notes” on the single-string page.',
            'Listen for whether the phrase can still be heard.'),
        lick('hub-phrase-melodic', 'The phrase in melodic style', 'melodic', 'melody', PHRASE,
            'i3.0 t4.7 i2.0 t3.5 m1.0 i2.5 m1.0 t3.5 | i2.5 m1.4 i2.5 m1.0 t3.5 m1.0 i2.5 t3.5 | m1.0 i2.5 t3.5 i2.0 t4.7 i3.0 t4.7 i2.0 | t3.0 i2.0 m1.0 t3.5 i2.0 t4.7 i3.0:4',
            'Every note of the phrase is still on its beat, but three have moved to where this style’s scale keeps them: E is the 2nd string at fret 5, C the 3rd string at fret 5 and A the 4th string at fret 7. No string is picked twice in a row.',
            'The same tab as step 3 of “Putting a melody on the scale” on the melodic page, the step that keeps the long notes moving.',
            'Listen for whether the phrase can still be heard.'),

        lick('hub-slide', 'Slide', 'scruggs', 'exercise', ['G'],
            't3.2 s3.4 m1.0 t5.0 i2.0 m1.0 t5.0 m1.0',
            'The thumb picks the 3rd string at fret 2 on count 1. The s says the fretting finger then slides to fret 4 with no second stroke, arriving on the “and”.',
            'The same tab as “Slide” on the Scruggs page.'),
        lick('hub-hammer', 'Hammer-on', 'scruggs', 'exercise', ['G'],
            't4.0h2 i2.0 t5.0 m1.0 t4.0h2 i2.0 t5.0 m1.0',
            'Two numbers squeezed into one count, with an h between them: the thumb picks the open 4th string, and a finger hammers down at fret 2 before the count is over.',
            'The same tab as “Hammer-on” on the Scruggs page.'),
        lick('hub-pull', 'Pull-off', 'scruggs', 'exercise', ['G'],
            'm1.2p0 t5.0 i2.0 m1.2p0 t5.0 i2.0 m1.0 t5.0',
            'Two numbers and a p in one count: the middle finger picks the 1st string at fret 2, and the fretting finger pulls off sideways, so the open string sounds before the count is over.',
            'The same tab as “Pull-off” on the Scruggs page.'),
        lick('hub-pinch', 'Pinch', 'scruggs', 'exercise', ['G'],
            'm1.0+t5.0:4 t3.0:4 t3.0:4 r:4',
            'On count 1 two letters are stacked: the middle finger and the thumb pick the 1st and 5th strings together. Then the open 3rd string on counts 2 and 3, and nothing on count 4.',
            'The last measure of “First part · rolled” on the page on building a break.'),

        lick('hub-hand-scruggs', 'Scruggs right hand', 'scruggs', 'roll', ['G'],
            't3.0 i2.0 m1.0 t5.0 m1.0 i2.0 t3.0 m1.0',
            'A roll: three fingers, eight strokes, and no finger and no string twice in a row. If you play Scruggs style, this hand is already yours.',
            'The same tab as “Forward-reverse” on the Scruggs page, which says where the pattern is printed.'),
        lick('hub-hand-single', 'Single-string right hand', 'single-string', 'exercise', ['G'],
            't3.0 i3.0 t3.0 i3.0 t3.0 i3.0 t3.0 i3.0',
            'One string. The thumb plays on counts 1, 2, 3 and 4 and the index on every “and”. The index has to sound as loud as the thumb, and the eight notes have to be evenly spaced. [2]',
            'The same tab as “One string” on the single-string page.'),
        lick('hub-hand-melodic', 'Melodic right hand', 'melodic', 'roll', ['G'],
            'i3.0 t4.0 i2.0 t3.0 m1.0 i2.0 m1.0 t5.0',
            'The picking of the melodic G scale with the fretting hand taken away: index, thumb, index, thumb, middle, index, middle, thumb. No finger and no string twice in a row, as in a roll.',
            'The same tab as “The scale’s picking, on open strings” on the melodic page.')
    ];

    if (typeof module !== 'undefined' && module.exports) module.exports = licks;
    if (root) root.BanjoLicks = licks;
})(typeof window !== 'undefined' ? window : null);
