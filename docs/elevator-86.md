# Elevator ’86

An original, dependency-free spy arcade game at `/elevator/`, inspired by the
multi-floor infiltration/escape loop of classic elevator arcade games. All art
is drawn from original canvas shapes; all audio is synthesized with Web Audio.
No commercial sprites, recordings, fonts, remote assets, or game libraries.

## Play

Collect every red-door file, then reach the car on the bottom floor. Arrow keys
or WASD move; Up/E holds to collect; Up/Down calls and rides lifts; Down away
from a shaft crouches; Space/Z jumps; X/J fires. P/Escape pauses, R opens a
restart confirmation, M toggles sound. Pointer controls support simultaneous
movement and fire, with per-pointer cancellation and focus-loss cleanup.

The start floor is the roof of the first mission. Type a positive whole number
or use the − / + buttons or arrow keys. Enter begins play. The briefing shows
the file quota and next roof. Restart and Try again offer the original start
floor, and you can change it before confirming. Cancel keeps the active run.
Reloading returns to the eight-floor default.

Each escape adds one floor without a gameplay cap. A new run always begins
with mission 1, zero points and three lives. Choosing F25 leads to F26 on
mission 2. With the default F08, mission 13 has 20 floors and mission 14 has
21. The selector rejects values too large for precise JavaScript coordinates.

The number of files depends on tower height whether you select that height
or reach it by playing. F01 and F02 have one file at spawn, F03 has two.
From F04 up the quota is half the floor count rounded down, with no file cap.
F08 has four files, F22 has eleven, F25 has twelve and F26 has thirteen.
From three floors up, documents span the tower from the roof to F02. From
twenty floors on, four routes rotate file placement, guard posts and sentries.
The mission strip points toward the nearest missing file. The desktop map
follows the agent through up to twenty adjacent floors.

## Optional gold and express lifts

Look one floor below the roof and every four floors after that, excluding
the getaway floor. On the default run the gold doors are on F07 and F03.
A gold-banded sentry guards each one unless a boss controls the floor.
Hold Up, E or USE at a gold door for 0.75
seconds to earn 1,000 points and one keycard. Each pair of gold files in a
mission grants a life up to the five-life limit. Gold never counts toward
the red quota or changes the checkpoint. Gold and cards survive a death
and reset with each new mission or restart.

Stand inside either stopped lift and tap E or USE to spend one card. The
gold prompt previews the nearest missing red file floor. Collect that file
yourself. When all red files are in hand, a spare card goes to F01.
Calling a car, ordinary rides and pressing USE on a floor with a missing
red file all leave your cards intact. The destination can be above you.
The express ride protects the agent in transit and briefly on arrival.

## Boss agents

Every numbered floor divisible by ten locks the lifts when you arrive,
including your starting floor. An express car can pass through without
stopping. The boss takes the place of the usual guards and reinforcements.

- F10 pits you against Vesper, who alternates high and low beams.
- F20 brings Switch, who opens low and follows with two high pulses.
- F30 brings Cipher, who opens with two high pulses and fires low twice.

The rotation repeats. Boss health starts at five and tops out at seven.
Hold Down to duck high beams, even on a lift. Jump when the low beam cue
changes to JUMP. The shield drops after each attack. Hold X or FIRE while
standing still to aim at the boss. A jump shot that drops the lamp deals
two damage through the shield and gives you a longer opening.

Each defeat unlocks both lifts and pays 2,000 points plus 500 if you took
no damage in the fight. A lost life preserves damage dealt and forfeits the
bonus. On a return visit, a surviving boss gives you a fresh warning.
Defeated bosses stay gone for the mission. Restarting resets encounters.
The audit snapshot exposes the current `boss` and `bossesDefeated` count.

## Tower simulation

Only nearby guards, lamps and doors are loaded. Each file has a stable index.
The mission keeps a set of indices already secured, so leaving a floor never
forgets a pickup or unlocks the exit with files still missing. The snapshot's
`docs` lists nearby doors, `files` is the full quota, and `collected` counts
all required files taken in this mission. `gold` lists nearby optional doors,
`goldCount` counts gold pickups and `cards` tracks remaining rides.
Defeated guards and broken lamps stay gone
when revisiting a floor. Distant empty lifts take
at most four seconds to arrive once moving. Occupied cars keep the familiar
one-stop ride and hold-to-continue controls.

Taller buildings also get more time before the security alert and a larger
escape-time bonus budget: the alarm starts at 150 seconds on eight floors and
270 seconds on twenty, while the time bonus starts at 1,800 and 2,400 points
respectively. This keeps extra traversal from automatically consuming the
original eight-floor allowance. Health, life caps, checkpoint behavior, controls,
and the existing best-score/sound storage keys are unchanged.
Every successful escape grants one life and one health, within caps. Guards
telegraph their shots; crouching and jumping evade them. Jump-shoot a ceiling
lamp for a falling-lamp takedown and nearby stun. Medkits restore health once.
Quick takedowns chain up to ×5. Files become respawn checkpoints. Each life has
three health; three lives start a run. Ammo is unlimited. After the security alert,
patrolling guards move faster. Files score 500, guards 100 times the chain, lamps 250
times the chain; escape adds a time/health bonus. Scores and sound preference
are browser-local; active missions do not persist across reloads.

## Structure

- `engine.js`: deterministic fixed-step rules, CommonJS/browser-compatible.
- `render.js`: original pixel art, camera, parallax skyline, effects.
- `audio.js`: synthesized effects and original bass sequence, gesture-unlocked.
- `app.js`: keyboard/pointer input, menus, storage, HUD and animation loop.
- `styles.css`: cabinet, desktop manual, portrait and short-landscape layouts.

The animation loop advances rules at 60 Hz and caps catch-up after a stall.
Pause freezes simulation. Blur and hidden-document events pause automatically.
Storage/audio failures do not prevent play. Reduced-motion mode removes shake,
sparks and camera easing. A read-only `Elevator86App.snapshot()` supports audits;
there is no production mutation/cheat interface.

## Verification

```sh
node scripts/bake-home.mjs
node scripts/stamp-assets.mjs
PORT=8237 npm test
PORT=8137 node scripts/dev-server.mjs
node scripts/home-audit.mjs http://localhost:8137
node scripts/elevator-audit.mjs http://localhost:8137 /tmp/elevator-progression-qa
```

Open `/tests/elevator-browser.html` on the local dev server and choose **Run
browser integration tests**. This harness is excluded from deployment. It
uses the real app, keyboard/pointer events and explicit isolated fixtures for
win/loss boundary states. The fixture capture wraps `start` only in the test
iframe. It tests movement, collection, jumping, lift rides, ducking, combat,
pause/resume, repeat/cancel restart, victory/next mission, death/retry, storage,
blur, simultaneous pointers, release/cancellation and layout at 320×700,
390×844, 768×1024 and 844×390. Touch is emulated; this is not real-device testing.

`scripts/elevator-audit.mjs` runs that harness, then a separate ordinary-input
mission and isolated local fixtures for mission 2→3, the 20→21→22 transitions,
lower checkpoints and the lobby camera on mission 1,000,000. The ordinary
input checks include previewing F22, F25, F50 and F1000000, rejecting invalid starts,
canceling a change, clearing F01, progressing to F02, and tapping the stepper.
It also checks keyboard and emulated touch, saves screenshots and results, and
supports a fixture-free `--live` smoke test against the public site. The test
iframe stays onscreen as results grow so Chromium does not throttle its frames.

A separate normal browser playthrough, with no fixtures, collected all four
files and escaped mission 1 with 4,765 points. On-screen controls were also
used to collect a file and ride to the next floor at a 320×700 viewport.

### The title at 320px wide (November 13, 2026)

`elevator-audit.mjs` failed "320×700: thumb controls fit without scrolling" on
a machine with no Impact or Arial Black: the title fell back to Noto Sans, was
325px wide at 45px in a 296px box, and wrapped. The second line (43px) pushed
the controls to 741px on a 700px screen. `@media(max-width:340px)` now sets the
title at 38px (276px wide, one line), and the controls end at 692px. 40px was
tried first: it fits a phone's 296px but wraps in the harness's frame, where a
desktop scrollbar takes 15px and leaves 281px. Not seen on a device that has
Impact, where the title is narrower.

At 320×568 (November 14) the controls still ended 49px below the screen: the
game screen's 260px floor cannot come down, because the mission briefing must
fit inside it. On screens up to 500px wide and 600px tall the title row (84px)
is now hidden visually, kept in the page for screen readers, and the controls
end inside the screen. The harness does not test that size; it was measured
by hand in an emulated browser.

## Release and rollback

The existing `.github/workflows/deploy.yml` publishes to S3 `branyontech.com`
and invalidates CloudFront distribution `E1MBTRO86GIH7E`. Only static-file
includes and the `elevator/**` trigger were added; credentials, IAM, network,
headers and deployment permissions are unchanged. CI runs the pure rules and
asset wiring tests. The existing server suite restarts its own test server
before the added route tests to stay within the unchanged rate-limit budget.

Before release, `rollback/pre-elevator-20261026` records the exact prior main
commit. To restore the old site, revert the release commit on main and let the
same workflow run. Main and S3 sync do not delete unrelated files. A revert
removes new discovery links but leaves the unlinked `/elevator/` S3 objects;
removing those objects is a separate operation if ever desired. Do not reset
main or change AWS policy to roll back.

For the October 27 progression update, the newer rollback branch is
`rollback/pre-elevator-progression-20261027`, pointing to
`e3f8cbfe622355d84153b8f319c97eecc3cab5af`. This includes Starfall, Ironwing and
the Games/Music navigation split. Revert only the progression release to undo
this update; the older pre-Elevator reference predates those games.

The rollback branch for selectable starts and uncapped height is
`rollback/pre-elevator-endless-e2b8f82`. The local browser audit passed 70
checks, including the 45-check harness result. An initial ordinary playthrough
lost a life, so the driver now returns to the lift from the actual checkpoint
after a death. The layout and touch checks cover emulated phones down to
320×568 and 568×320. No physical phone was used.

The file quota update has rollback branch `rollback/pre-elevator-files-413ff24`.
The local audit passed 79 checks, including the transition from F21 to F22,
the 25-file preview at F50 on emulated touch and the first pickup there.

The gold files and express lifts release has rollback branch
`rollback/pre-elevator-gold-89bed63`. The ordinary-input audit tests a gold
pickup, saving the card for a later floor, pausing in transit, collecting
the second gold for a life and taking an express ride on emulated touch.

The boss update uses rollback branch `rollback/pre-elevator-boss-fed96b9`.
The browser audit tests a direct F10 start, an express arrival on F20 and
emulated touch duels on F50 and F30. Its separate camera fixtures use a
cleared route on the 20-floor tower.
