# Indian Station Manager

A browser game about running a busy Indian station. Bring trains in, send them out, pass the non-stop ones through the middle, and do not let them crash.

**Play it:** https://saigenix.github.io/Train-Manager/

Complete a level to open the next one. The four corners of the screen list the next trains, so you rarely need the full timetable.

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
| Bring a train in | its junction (**A** Mumbai, **B** Daund), then a track |
| Send a train out | **Ask Line Clear**, then its track, then the junction |
| Pass a train through | junction, middle track (2, 6 or 7), other junction |
| Cancel a route | tap the white line |

Keyboard: `A` `B` `1`-`8`, `M` and `D` for Line Clear from Mumbai and Daund, `T` timetable, `P` pause.

On a phone, the game is always landscape, even when rotation is locked.

Your progress, sound settings and own timetables are saved in your browser only.

## Coming soon

A station editor, to draw and play your own station.

## Publishing

GitHub Actions tests and builds every pull request. When `main` changes, it also publishes the game to GitHub Pages.

## More

- [Add your own timetable](levels/HOW_TO_ADD_TIMETABLES.md)
- [SOUL.md](SOUL.md): what the game is, its architecture and rules
- [Sound credits](src/sounds/CREDITS.md)
- [Design](docs/superpowers/specs/2026-12-29-pune-station-master-design.md)

Published train times come from public timetable sites and may be out of date. Trains numbered 90xxx, `L-`, `P-` and `G-` are made up. This is a game, not a guide to travel or to railway safety.
