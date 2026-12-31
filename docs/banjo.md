# Bluegrass banjo

`/banjo/` shows someone who already plays Scruggs style how to take a break on a
bluegrass song in three styles: Scruggs (rolls), single-string (Reno) and
melodic (Keith). Seven pages: the front page, one for each style, the pentatonic
scales, building a break, and the songs (five songs and three fiddle tunes, each
as its bare melody and then in all three styles). They hold 200 pieces of tab.
Under each are Play, the speed and Loop. The bar at the bottom of the screen has
the same speed and Loop again, a slider for the speed, and the count-in.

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
  `ahead()` first, which puts a whole second on the clock.
- `lib/page.js`: draws a tab wherever a page has `<div data-lick="id">`, puts the
  controls under it, builds the bar, lights the count in play, and puts the
  reader back in place when a phone is turned. A tab that breaks a rule is not
  drawn or played: the page says what is wrong with it.
- `lib/banjo.css`, on top of `/guitar/lib/guitar.css`. All seven pages load that
  one too, so a change to it changes them.
- `licks.js`, one beside each `index.html`: the tabs, one record each. The front
  page's are copies, and a test holds them to the originals.

## Rules Kyle set

- **It is for playing.** Every section that teaches opens with tab.
- **A tab carries the day he played it on a banjo** (`played`). Change its notes,
  chords, fingers or length, and that date comes off until he has played it
  again. Without one the page marks the tab "Not yet played" and shows `from`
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
  page starts at 60 with Loop off.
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
node banjo/tests/banjo-audit.mjs http://localhost:8137 OUT_DIR http://localhost:8238   # six minutes

node banjo/tests/bites.cjs            # plants 3,159 mistakes, one at a time: about three hours, reckoned from 3.6 s each
```

- `banjo.test.cjs` holds the rules, what the pages say about each tab, and each
  tab as Kyle played it.
- `played.test.cjs` is the gate on publishing. It is red while a tab has no date,
  or while a page or script is missing from the deploy list, the version stamps
  or the sitemap.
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
