# Indian Station Manager

A browser game about running a busy Indian station. There are two stations, Pune and Ratnagiri, with ten levels each. Bring trains in, send them out, pass the non-stop ones through the middle, and do not let them crash.

**Play it:** https://saigenix.github.io/Train-Manager/

At Pune, trains each way have their own line. At Ratnagiri, as on the real Konkan Railway, both ways share a single line, so you choose who goes first.

Trains that leave on time earn bonus points, more for each one in a row. Every level has up to three stars, a goal for one more, and a badge for a perfect shift. In endless mode, which has its own button on the start screen, trains come faster and faster until you lose.

Complete a level to open the next one at that station. The four corners of the screen list the next trains, so you rarely need the full timetable.

## Run it

Needs Node.js 22 or later.

```
npm install
npm run dev        # play while you change things
npm test           # check the rules and play every level by script
npm run build      # make the finished game in dist/
```

## Play

| Task | Press |
|---|---|
| Bring a train in | its junction (**A** left, **B** right), then a track |
| Send a train out | **Ask Line Clear**, then its track, then the junction |
| Pass a train through | junction, a track with no platform, other junction |
| Give Line Clear back (Ratnagiri) | the green Line Clear button |
| Cancel a route | tap the white line |

Keyboard: `A` `B` `1`-`9`, `M` and `D` for Line Clear on the left and right, `T` timetable, `P` pause.

On a phone, the game is always landscape, even when rotation is locked.

On Android phones, the game buzzes for DANGER and for a waiting train. You can turn this off in Settings.

Your progress, badges, settings and own timetables are saved in your browser only.

## Coming soon

A station editor, to draw and play your own station. All ideas are in [Future updates](docs/FUTURE_UPDATES.md).

## Branches and publishing

- `develop` is the default branch, and all work goes there. GitHub Actions tests and builds every pull request.
- **Publish:** merge a pull request into `develop`. When `develop` changes, GitHub tests the game, builds it and publishes it to GitHub Pages.

## More

- [Add your own timetable](levels/HOW_TO_ADD_TIMETABLES.md)
- [SOUL.md](SOUL.md): what the game is, its architecture and rules
- [Sound credits](src/sounds/CREDITS.md)
- [Design](docs/superpowers/specs/2026-12-29-pune-station-master-design.md)

Known trains use published or approximate times, which may be out of date. Ratnagiri has four platforms and nine tracks here; the real one has three and six. Trains numbered 90xxx, 91xxx, `L-`, `P-` and `G-` are made up. This is a game, not a guide to travel or to railway safety.
