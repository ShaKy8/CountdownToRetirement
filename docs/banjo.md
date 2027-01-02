# Bluegrass banjo

`/banjo/` shows someone who already plays Scruggs style how to take a break on a
bluegrass song in three styles: Scruggs (rolls), single-string (Reno) and
melodic (Keith). Eight pages: the front page, one for each style, the pentatonic
scales, building a break, the songs (five songs and three fiddle tunes, each as
its bare melody and then in all three styles) and a twelve-bar blues to jam
with. They hold 242 pieces of tab. Under each are Play, the speed and Loop. The bar at the bottom of the screen has
the same speed and Loop again, a slider for the speed, and the count-in. A ninth
page, `/banjo/practice/`, lists what the reader has marked.

Kyle asked for the homepage link on December 30, 2026: "Learn banjo", in the
Music group after the guitar, and on the 404 page too.

## How it is built

- `lib/tab.js`: the rules, with no page and no sound in it. A tab is one line of
  writing, explained at the top of the file. This reads that line, refuses it if
  it breaks a rule, draws it, puts it in words for a screen reader and finds
  where a count stands in the drawing. The sound is made from the same line, so
  tab and sound cannot disagree.
- `lib/pluck.js`: the modelled string (Karplus-Strong), and the pitch meter the
  checks use. Numbers only.
- `lib/sound.js`: Web Audio, with no recording. Kyle picked the sound from four.
  Each note is made at its own pitch, so no speed can change it. Notes go on the
  clock only a fifth of a second ahead, and the page's speed, Loop and chosen
  measures are read again each time, so a change is heard on the next note. A
  page that is about to be busy (a turned phone draws every tab again) calls
  `ahead()` first, which puts a whole second on the clock. It can also play a tab
  with a bass and a chop under it, in shuffle time, with a capo on, and leave the
  banjo out of every other time round. Only the blues page asks for those.
- `lib/page.js`: draws a tab wherever a page has `<div data-lick="id">`, puts the
  controls under it, builds the bar, lights the count in play, and puts the
  reader back in place when a phone is turned. A tab that breaks a rule is not
  drawn or played: the page says what is wrong with it. `BanjoPage.change()` puts
  other notes in a tab that is on the page, and refuses any that break a rule.
- `lib/marks.js` and `lib/mine.js`: the reader's own marks. See below.
- `lib/banjo.css`, on top of `/guitar/lib/guitar.css`. All eight pages load that
  one too, so a change to it changes them.
- `licks.js`, one beside each `index.html`: the tabs, one record each. The front
  page's are copies, and a test holds them to the originals.

## The reader's own marks

Kyle asked on January 1, 2027 to keep track of what he has played and mastered, and
to mark the licks and breaks he likes. He tried a throwaway on the Scruggs page and
kept its three controls as they were. Under every tab: **Favorite**, **Clean at**
with the page's speed on it, and **Mastered**. Not a rating from 1 to 5, and not a
tick for "played": the speed says more.

- `lib/marks.js`: the rules, with no page, clock or storage in it. `lib/mine.js`
  draws the controls and is the only banjo file that stores anything. It loads after
  `page.js`, and `page.js` knows nothing of it.
- **"Clean at" keeps the best speed and the day of the last clean run.** A slower run
  moves only the day. Undo takes back the last press, until something else is marked.
  Pressing Play is listening, so it marks nothing. Mastered is his to say, at any speed.
- **The key is `banjo.v1`**: `{ "tab's id": { fav, mastered, best, last } }`, with only
  what is set. So a tab's `id` may never change or be dropped, and a test holds them.
- **The marks stay in one browser.** He practises with one device and did not need them
  moved to another. `localhost` and the live site each have their own.
- **They are not `played`.** That is the day he checked that a tab is right, and every
  visitor sees it. The two labels said "Not yet played" and "Played and checked on",
  which read oddly beside a reader's own "last played today". They are now "Tab not yet
  checked" and "Checked on a banjo,".
- The front page's ten copies name the tab they are copies of (`of`), and a mark on
  one is a mark on the other. The pinch is one measure of a longer tab and has its own.
  So there are 232 tabs to mark, and not 242.
- The jam's joined chorus has no controls (`joined`): it is another tab at every choice.
- **`practice/`** loads the tabs of every page. `collect.js` is there because each
  `licks.js` writes the same name, `BanjoLicks`. It lists what is being worked on and
  what is mastered, the one left longest first, the favorites by place in a break, and
  a table of how many are mastered in each place and style. All of it is worked out from
  the marks each time. If a page's tabs do not load, it says its counts are not complete.
- A browser that refuses storage still has the buttons, and the page says that the
  marks will not last.
- The line under the controls is a `<div>`: `page.js` takes a `<p>` for the reader's
  place, and a hidden one measures as being at the top of the screen.

## The blues page

Kyle asked for it on December 31, 2026: a twelve-bar blues with the 1, the 4 and
the 5, "with an occasional 6 minor", licks, and what a banjo can do at a jam. From
a throwaway he chose three ideas: trade choruses with the banjo, pick the key they
called, and build a break from a lick for every two bars.

- `blues/jam.js`: the rules, with no page and no sound in it. The twelve bars in
  four forms, the keys, which tabs fit which two bars, how six choices become one
  tab of twelve measures, and the notes of the bass and the chop.
- `blues/app.js`: the jam card. It makes one tab, `blues-jam`, out of the others
  and adds it to the page's list, so it loads before `page.js`.
- **Any choice goes on to any other.** The tests join every pair of neighbours in
  every form, 948 of them, and hold each join to the rules for a tab. A new lick
  is in those joins as soon as it is in `licks.js`. No blues tab goes above fret 9:
  a fret with two digits makes the tab's columns wider, and then a choice could
  change how many measures fit across the screen while it plays.
- **The key.** The tab stays in G and the sound goes up with the capo. E would need
  the capo at fret 9, so there the jam is the vamp in E: no capo, no open string,
  and the choices are off. The two vamps and the ending in E sound in E whatever key is chosen.
- **It opens with Loop and shuffle on.** Trading needs Loop and the banjo, so it
  turns them on, and turning either off ends it.
- **The chart stays at the top while the tab goes by under it, and it is not always
  as tall**: from 201 to 264 px on a phone, depending on what is chosen. So nothing
  may count on one height. `choose()` moves the page along by the difference, and
  what was pressed stays under the finger. `app.js` measures the chart into
  `--chart`, and what takes the focus from below stops under it. The words over the
  chart keep the same height with a turn or without. A long name ends in an ellipsis
  on a phone, and the menus above say the same. When a turn added a line, the switch
  that was just pressed went down 22 px.
- **The chart is no part of the reader's place, except right where it belongs.** It is
  always at the top, so a phone turned by someone reading under it used to go back up to
  where the chart belongs. Of 68 places down the jam's card, a phone of 390x844 turned
  and turned back had lost 14, by up to 3,719 px. Since December 31, 2026 `note()` in
  `page.js` leaves out what is in the chart, and it loses none. But a phone held sideways
  does not keep the chart at the top, so someone who was watching it lost it. Since
  January 1, 2027 the block that holds the chart is the place until the reader is 100 px
  past it. Further down the line being read is kept and the chart scrolls away, because
  a sideways screen is too low for both.
- **A line read with no chart over it must not come out behind the chart** when the phone
  is turned upright, so `keep()` puts it under the chart. One turn can still put what is
  being read out of sight: 4 of 34 places when turned upright (what stands just over the
  line that is kept, by up to 57 px; it was 10, by up to 149), 1 of 68 when turned
  sideways (by 22 px), and 7 of 40 on a tablet of 768x1024 (by up to 34 px).
  Those counts are from before January 2, 2027, when the chart on a phone became 22 px taller. They were
  not taken again; the browser check's own rows for a turned phone pass.
- **Four lines are spoken by a screen reader when they are written**: the sentence about
  the key and whose turn it is, from `app.js`, and on every page with tabs the tempo in
  the bar and the words under the tab in hand, from `page.js`. They are written only when
  the words change. Before, "The banjo's turn" was written again on every beat, and the
  tempo and the words under the tab at every Play and Stop. One more press on + at 180,
  or on − at 30, changes no number, so nothing is written there either. Since January 1,
  2027 the button itself says that it goes no further (`aria-disabled`, which leaves the
  keyboard on it). The browser check watches every line on the blues page that has
  `aria-live`, but only while it changes the chorus, the key and the speed, presses a
  measure, and stops and starts the jam. A fifth line that is written at another time
  only, by Follow for one, would not be noticed.
- **A bass note is made when it is first due, while the music plays**, so it must be
  quick to make. An overtone that is 80 dB down is left off from there, which took a
  note from 13 ms to 7 on the main computer. Before, with the browser slowed six
  times and the key, the form and the licks changed as the jam played, one beat came
  33 ms late at 140 clicks and 43 ms at 180. After, none did in four runs. That the
  cut cannot be heard is reckoned, not listened to: no sample moved by more than
  3.1e-5, which is 90 dB down. The tests notice a cut at 20 dB and not one at 40, so
  measure again before moving it.
- **The jam's menus have 16 px type on a touch screen.** An iPhone zooms in on a text
  field with smaller type. Whether it does so for a menu was not found, and it was
  not tried on a phone. A menu may also be narrower than its longest line: at 320 px
  wide the first one had 1 px to spare, and another phone's type can be wider.
- **The three stock patterns** (the vamp, the boogie, the walk-down in bar 11) are
  his to allow, and he allowed them the same day. The other licks were written for
  the page, but for the endings.
- **Four endings** since January 2, 2027, in a section of their own after the third
  line: a walk-down, a walk up, "shave and a haircut" and a run
  down the scale in melodic style. Kyle asked for stock ones. They
  were written from memory with no source read, and he played them that day and said they
  are right as tabbed. Each is bars 11 and 12 with the 1 back on count 3 of bar 12. Their
  job is `ending` and they have no `bar`, so the jam's menus never offer one.
- **A fifth ending, in E,** since January 2, 2027: the walk-down moved to E, D, C♯, C and B, with no
  open string and no capo. Kyle asked for a stock one made from the E vamp, played it that day and
  said it is right as tabbed. It starts and ends on the vamp's E7. The line is from memory with no
  source read, and where it sits was worked out from the tuning. `app.js` knows the tabs in E by their
  scale: the capo is off for them, and the jam's Ending menu leaves this one out.
- **"Last time round" ends the jam** since January 2, 2027. Kyle asked for it, tried it as a
  throwaway and said it works the way he wants. The button puts an ending in bars 11 and 12
  (`ended()` in `jam.js`), the bass and the chop are home with it on count 3 of bar 12, and
  the jam stops with Loop still on. Then the chorus that was chosen is back. The Ending menu
  picks one, or any of the four by chance, never the same one twice in a row.
  - Pressed less than half a bar before bar 11 it is too late, because the notes go on the
    clock a fifth of a second ahead. Then the jam goes round once more first. On wireless
    headphones at the fastest speeds the first note of the turnaround could still slip in:
    reckoned, not heard.
  - Pressed again it is called off, until the ending has begun. Key E, Stop and Play on
    another tab call it off too. In E it is off: the four endings it knows are in G and have open strings.
    Letting it play the one in E was offered and not asked for.
  - While choruses are traded, the banjo plays the ending in the reader's turn too, and
    `BanjoSound.yours()` is false there, so the light is the full one.
  - `sound.js` knows it by two settings: `last` and `again`. Both set the chosen measures aside.
  - On a phone the button is beside two short lines, the key over the turn. On one line, at
    320 px wide, it went up to 39 px past the card. The form's name after the key can end in
    an ellipsis there, also when nobody trades.
  - It is inside the chart, so it has no scroll margin. With the one for what is under the
    chart, giving it the focus moved the page by 232 px.
- **Bar 8 as a minor chord on the 6 has no source.** The one that was read has a
  seventh chord there. He has not said which tune he knows it from.
- Five tabs say which fingers fret them, or where the hand stays. Those are Kyle's own
  answers of January 1, 2027. No source was read for them, and no other tab names any.
- Kyle listened to the bass and the chop on January 1, 2027: both sound right, and
  neither is too loud beside the banjo. A change to their tone or level needs his ear again.
- The joined chorus has no date of its own, so it always says "Tab not yet checked", also now that every part of it has been.

**Clawhammer** is acknowledged on the front page, after the three styles, and not
taught. He asked for that too.

## Rules Kyle set

- **It is for playing.** Every section that teaches opens with tab.
- **A tab carries the day he played it on a banjo** (`played`). Change its notes,
  chords, fingers or length, and that date comes off until he has played it
  again. Without one the page marks the tab "Tab not yet checked" and shows `from`
  (where the notes came from) and `ask` (what to listen for).
- **Old tunes, and he approves each one.** The melody comes from a named print
  older than 1929. Stock licks need his approval too. Everything else is written
  for these pages: nothing is copied from a tab book, or taken note for note
  from a recording.
- **A claim has the number of its source beside it.** What has none, the pages' own
  advice included, is listed under "Not confirmed" at the foot of the page.
- **Tempo is clicks a minute with four notes to a click**, from 30 to 180.
- **The speed can be changed while a tab plays, without changing the pitch, and
  every tab can be looped.** He asked for both on December 30, 2026. Before that a
  new speed waited for the tab to come round again, so with Loop off it did
  nothing. How it works was chosen for him and can be changed: one speed and one
  Loop for the whole page, shown under every tab; a press on − or + is four
  clicks; and with Loop on, each measure of the tab that was pressed last is a
  button over the drawing. A press on one loops it alone and starts the tab if it
  is not playing, a press on a second one loops from the one to the other, and a
  press on the only one gives the whole tab back. A press on the drawing of any
  other tab does the same there, and the buttons move to it. They are over one tab
  at a time because the songs page has 690 measures, too many to go through with
  the Tab key. From the keyboard, Play or Loop under a tab brings them. Another
  page starts at 60 with Loop off, but the blues page with Loop on.
- **− at 30 and + at 180 are faded, and the keyboard's ring is inside the button**,
  since January 1, 2027. The sign goes from 12.4:1 to 2.2:1 on the light page and from
  13.3:1 to 3.3:1 on the dark one. For a reader who asked for more contrast it stops at
  7.0:1, and with forced colours it takes the system's own colour for that. Only the sign is faded,
  because `opacity` takes the ring with it. The rounded box around − and + cuts off what
  is outside it, so the ring used to show on one side of four. The line that moves it
  inside is in `guitar.css`, for the guitar tools have the same box. The browser check
  reads the sign and all four sides off the screen in those four modes, beside one tab.
- **The light.** The measure in play is tinted and the count in play is darker.
  Through the count-in there is an outline instead. The page follows the row in
  play, and leaves a reader who scrolls away alone until they scroll back. The
  Follow box that turns this off shows from 1000px wide.

## Tests

They are in `banjo/tests/`, not in `tests/` and `scripts/`, because `bites.cjs`
runs them on copies of this folder.

```sh
node --test banjo/tests/banjo.test.cjs banjo/tests/played.test.cjs

PORT=8137 node scripts/dev-server.mjs
PORT=8238 node server.js              # sends the content policy, which the dev server does not
node banjo/tests/banjo-audit.mjs http://localhost:8137 OUT_DIR http://localhost:8238   # eight minutes
node banjo/tests/banjo-audit.mjs https://branyontech.com OUT_DIR https://branyontech.com   # the same, on the live site

node banjo/tests/bites.cjs            # plants 3,390 mistakes, one at a time: over three hours, reckoned from 3.6 s each
```

- `banjo.test.cjs` holds the rules, what the pages say about each tab, and each
  tab as Kyle played it.
- `played.test.cjs` is red while a tab has no date, or while a page or script is
  missing from the deploy list, the version stamps or the sitemap. On December 31,
  2026 Kyle chose to publish the blues page before playing its 37 tabs, so it was
  red until January 1, 2027, when he had played them and said they are right as tabbed.
  The five endings were played before they were published.
- `banjo-audit.mjs` is the browser check of all eight pages. Its last part is the
  jam: every form in every key with every ready-made chorus, the chart lit beat by
  beat while the key, the form, a lick and then the whole chorus are changed,
  trading, the last time round, the switches, and the capo, the bass and the shuffle measured in the
  sound. On December 31, 2026 that part was run on copies of the site with 48
  mistakes planted in `app.js`, `page.js` and `banjo.css`, one at a time, and it
  caught every one: a row that also failed on an untouched copy in the same round
  did not count. On January 1, 2027 the rows for a turned phone and for the spoken lines
  caught eight more in `page.js` the same way. Only `banjo.test.cjs` has such a runner in
  the repo.
- Its part on the reader's marks was added on January 1, 2027: the controls on all eight
  pages at three sizes, each button pressed, a mark made on a copy, the practice page's
  lists, table and links, and a browser that refuses storage. The 25 mistakes planted for
  marks in `bites.cjs`, and the older entries whose words changed with the two labels,
  were each run and caught that day. The rest of `bites.cjs` was not run again: only that
  each of its entries still finds the line it breaks. The same was done on January 2, 2027
  with the 24 for the endings, and with the 22 for the last time round and the nine older
  entries whose lines changed for it, and with the 14 for the ending in E.
- The rows for the last time round were run the same day on copies of the site with six mistakes
  planted in `app.js`, one at a time, and caught every one.
- On January 2, 2027 four rows after "Loop in the bar gives the tab played last its
  buttons" failed in one run of two. The check had turned Follow on just before it pressed
  Play on another tab, and the page jumped back to the music between press and release:
  2 of 71 tries. It now turns Follow on after the press: 0 of 74.
- It has two counts typed in it that a new tab changes: how many tabs the blues page has
  for two bars (35), and how many there are to mark (232).
- A row that starts with "bite:" breaks one thing on purpose, to show that the check would
  notice. So it has to fail when nothing is broken. Until January 1, 2027 "words that never
  change are caught" did not: it saw 4 turns and the rule wants 6, so it passed whatever
  the words said. It also held the outline still. Now only the words stand still, and it
  looks for as long as the real row does.
- That check records the sound in two places, with a script of its own that the
  site's content policy refuses. So it puts the policy aside for those two pages.
  Until it did, it stopped there on the live site, twice on December 31, 2026.
- Run that check alone. With ten browsers at once the light was up to 77 ms late,
  and the rule is 45. Alone it was at most 21 ms.
  With six, whose turn it is came more than 50 ms late once, and the row about trading
  failed. The "bite:" row after it follows the same rule, so it can fail the same way.
- On a phone the check lets the light be out of sight in one frame of ten, while the
  page glides to the next row. The worst in the whole check was 7 frames of 318. On
  shorter phones than the check tries there is less room, and it was more: 10% of
  the frames at 320x568, 8% at 360x640 and 6% at 375x667.
- `bites.cjs` breaks one thing at a time in a copy and requires `banjo.test.cjs`
  to fail. A new rule gets an entry there.
- Change nothing under `banjo/` while the audit or `bites.cjs` is running.

## Publishing, and taking it down

`deploy.yml` names every page and file. Never shorten that to `banjo/*`: in those
patterns `*` crosses folders, so the tests and `banjo/checklist.md` would go out
too. The checklist is Kyle's own working list and stays out of git.

A deploy never deletes from S3. To take the section down, revert the commit, push,
then delete the `banjo/` keys from the bucket and invalidate `/banjo/*`.

## Not checked

- The light in step with the sound on wireless headphones. It trusts the delay
  the browser reports.
- A physical phone, or any browser but headless Chromium.
- A screen reader. What is counted is how often the page writes the lines it speaks.
