# SOUL

What this game is, and the rules that keep it that way. Read this before you change anything.

## The feeling

You are the station manager, at Pune or at Ratnagiri. Too many trains, not enough tracks, and every one of them matters to somebody. The game should feel busy, fair and Indian.

- **Busy:** there is always a next decision.
- **Fair:** when you lose, you know why, and it was your choice.
- **Real enough:** controls and rules follow the real railway, unless the real thing would be dull.

## Promises to the player

1. **The timetable is the truth.** Every train comes from a timetable file. Code never invents one. Endless mode takes its trains from the timetables of the station and gives them new times, which the player sees half an hour ahead.
2. **The game warns, you decide.** An unsafe route shows DANGER, but it is allowed. If trains touch, you lose.
3. **No unfair crash.** Trains outside the station keep their distance by themselves. A player who heeds every warning never crashes.
4. **No silent refusal.** Every button press gets a clear answer.
5. **You pay only for delay you cause.** A train that comes late on its own costs nothing for that.
6. **What you see is what collides.** Drawing and crash checks use the same curves.
7. **It works on a phone, always in landscape,** by touch, and on a computer by keyboard.
8. **Good work is rewarded.** Trains on time earn points. Stars count only the points lost, so a bonus never hides a delay.

## What makes a station

A station must play differently, not only look different. Pune is wide and busy: cross over badly and you block a junction. Ratnagiri is on a single line: every train you send holds another back. All that differs is in `src/core/stations.ts`; a new station needs an entry there, pictures from `tools/paint_ground.py`, and levels. Its badges and its endless mode are then made by themselves.

## Generic first

Everything about a level is in its timetable file and its entry in `levels.json`, so a level never needs code. A new feature must work for every station and for players' own timetables. Never write the name of a station or a train into a rule.

## Architecture

A pure core with a thin shell around it.

```
levels/*.csv, levels.json        what happens (data)
        |
   src/core/                     the rules: no screen, no clock, no browser
        |        ^
 events, state   | commands
        v        |
   src/app/                      time, levels, badges, saved scores
        |
   src/view/                     draws the core, passes on button presses
```

| Pattern | Where | Why |
|---|---|---|
| Pure core, thin shell | `core` and the rest | The rules can be tested in milliseconds, without a browser. |
| Command | `Simulation.execute` | Mouse, touch, keyboard and tests all use one door. |
| Observer | `Simulation.on` | The core reports news without knowing who listens. |
| State machine | `Train.state` | A train is always in exactly one clear state. |
| Fixed time step | `Game.frame` | The same presses give the same result on any device. The view blends between steps. |
| Data-driven levels and stations | `levels/`, `stations.ts` | A new level needs no code, and a new station no new rules. |

## Rules for the code

- `src/core` never imports from `src/app` or `src/view`. `tsconfig.core.json` compiles it without browser types, so using the screen there fails the build.
- The view reads the simulation and never changes it.
- Only `src/main.ts` knows about all the parts.
- Random numbers and time are passed into the core. It never asks for them.
- Text from a timetable is a stranger's text. Put it on the page as text, never as HTML.
- No runtime dependencies unless one clearly earns its place.
- Use railway words: track, platform, junction, route, Line Clear.
- Write for the player in short, simple sentences.

## Tests

A few tests that matter, not a test for everything. Test what would hurt a player: a wrong timetable, a mixed-up button, an unfair crash, a wrong score, a level that cannot be won. Fix a bug by first writing the test that shows it.

## Branches and publishing

Work goes to `develop`; `main` holds stable versions, and only gets what the owner calls stable. `.github/workflows/ci.yml` tests and builds every pull request. A push to `main` also publishes the game to GitHub Pages; `develop` is never published.

## Not this game

No accounts, no adverts, no gore. A crash is a lost shift, not a show.
