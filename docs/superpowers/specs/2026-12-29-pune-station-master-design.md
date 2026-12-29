# Pune Station Master: game design

Status: approved by the owner, with the changes in the next section. Items marked **(call)** are the author's choices.

## Changes the owner asked for after approving

These win over anything below that disagrees.

- **Crashes.** Track-occupied and junction-in-use no longer refuse a route. The game warns, sets the route, and if two trains touch, the shift is lost. The player can restart or choose another level.
- **Levels.** `levels/levels.json` lists the levels in order; each points to a timetable in `levels/timetables/`. The first is basic and each is harder. Difficulty (late trains, Line Clear speed, points lost) is set per level.
- **Players' own timetables.** A CSV can be loaded from the level screen; it is checked, and problems are listed. `levels/HOW_TO_ADD_TIMETABLES.md` explains both ways.
- **Challenge.** Trains can arrive late (not charged to the player), Line Clear can lapse or first be refused (it then clears after a countdown, and that wait is not charged), points drain while a train is overdue, and reaching 0 ends the shift.
- **Sounds:** real recordings from Indian stations, with a button to turn them off. See `src/sounds/CREDITS.md`.
- **How to play** pop-up before the first game and from a button. **Timetable** pop-up with every train. Both pause the game.
- **Phones:** landscape, in the browser, with large buttons along the bottom. The game is always landscape: on an upright phone it is drawn sideways.
- **Architecture** as described in `SOUL.md`; a few meaningful tests, not full coverage.

## Intent

A browser game about being the station master of one busy Indian station, inspired by Pune Junction. The player looks down on the station, sees real-looking trains moving, and routes them with controls modelled on a real signalling panel. The fun should come from pressure: several trains, few tracks, and choosing who goes first.

## Goals

- One station: 5 platforms, 8 tracks, a junction at each end.
- Express, passenger and goods trains, each with its own look and behaviour.
- One timetable file is the source of truth for all trains.
- Three-button control: junction, track, junction.
- A top-down station picture with the controls laid over it.
- Scored levels that get harder.

## Not in the first version

Other stations, a station editor, 3D, driving trains, accounts, saved games, monsoon and signal failures, VIP trains, splitting or joining trains, and a separate Miraj line (Miraj trains use the Daund side).

## What would make it a failure

- Trains appear or behave in ways the timetable file does not explain.
- A button press is refused without a clear reason.
- It becomes a diagram with no visible trains, or a pretty picture with weak controls.

## Approaches considered

1. **Panel as the game**: one screen, closest to the real job, quickest to play. Plain on its own.
2. **Panel with a separate station view**: more charm, but more artwork and split attention.
3. **Game engine (Godot)**: good for 3D or app stores later, slower to start, harder to share.

**Picked by the owner:** approach 1, with the panel drawn as a real top-down station: SVG trains run on the tracks and the buttons and screens sit on top.

## Station layout

Mumbai is on the left, Daund on the right. Trains keep left: the Down line (Mumbai to Daund) is the upper one, the Up line the lower.

| Track | Platform | Use | Group |
|---|---|---|---|
| 1 | P1 | stopping | Down |
| 2 | none | non-stop, goods waiting | Down |
| 3 | P2 | stopping | Down |
| 4 | P3 | stopping | Down |
| 5 | P4 | stopping | Up |
| 6 | none | non-stop, goods waiting | Up |
| 7 | none | non-stop, goods waiting | Up |
| 8 | P5 | stopping | Up |

P1–P2 have three tracks between them and P4–P5 have four, as the owner asked. **(call)** P2 and P3 are back to back, and one track lies between P3 and P4. Every track can be used in both directions.

**Junctions.** A (Mumbai side) and B (Daund side) each connect both main lines to both groups. A move that stays on its own side (Down train, tracks 1–4; Up train, tracks 5–8) uses only that half of the junction. A move that crosses over uses both halves. So two trains can move through a junction together only if neither crosses. **(call)**

## Timetable file

`levels/timetables/*.csv` **(call: CSV, so it opens in Excel)**

```
number,name,type,from,to,arrive,depart,track
12129,Azad Hind,express,PUNE,Daund,,18:35,1
22225,Vande Bharat,express,Mumbai,Daund,19:10,19:15,3
90001,Non-stop Express,express,Mumbai,Daund,19:22,19:22,6
G-501,Oil Goods,goods,Daund,Mumbai,19:30,19:50,7
```

- `type`: `express`, `passenger` or `goods`.
- `from` / `to`: `Mumbai`, `Daund` or `PUNE` (starts or ends here).
- Empty `arrive` means it starts here; empty `depart` means it ends here.
- `arrive` equal to `depart` means non-stop. A different time means it stops.
- `track` is the planned track. The player may use another suitable one.
- The file says what should happen; the player's routes decide what does. The game never changes the file.
- A bad file stops the game with a message naming the line and the problem. Checks: columns, type, places, times, order of times, duplicate numbers, track 1–8, and a platform track for express and passenger trains that stop.

Published times to use in the evening levels: Jhelum 11077 departs 17:20, Azad Hind 12129 departs 18:35, Vande Bharat 22225 19:10–19:15, Deccan Queen 12123 arrives 20:25. They come from third-party timetable sites and may be out of date. Locals, goods and non-stop trains fill the rest and are fictional; fictional expresses use 9xxxx numbers.

## Controls

| Aim | Press |
|---|---|
| Pass a train through | A, track, B (or B, track, A) |
| Bring a train in | its junction, then a track |
| Send a train out | its track, then the far junction |

- Each neighbouring pair of presses sets one route, so a through run is an arrival route followed at once by a departure route. If the second is set in time the train does not stop.
- A half-finished press is forgotten after 4 seconds, so an old press is never mistaken for a new one.
- An arrival route applies to the first train waiting at, or approaching, that junction.
- **Line Clear:** one button per side asks the next station. The answer takes about 15 game seconds. One grant covers one departure, and cannot be asked for again until the previous train has cleared that block, 3 game minutes after leaving. **(call)**
- **Cancel:** clicking a lit route cancels it if its train has not started on it. **(call)**

**Refused, each with its own message:** no train waiting; no platform for a stopping express or passenger; train not ready; before its departure time; wrong side; no Line Clear.

**Warned but allowed:** track occupied; junction in use. Goods may use any track, may run through without stopping, and may leave early.

**Look:** the station fills the screen and clear glass controls float on it. Colour on a control always means something: green ready, red taken or waiting, amber busy, white just pressed, gold edge for the junctions. The ground is a painted picture in one of three looks: `dry`, `monsoon` or `evening`. Each level names its look in `levels.json`; a player's own timetable gets one from its difficulty. `tools/paint_ground.py` paints the pictures from the same track curves the trains use, and a test fails if they differ.

**What the player sees:** the route flashes while points move (about 1 second), then stays white when locked, and shows red under the train. Each part is released once the train's last coach has cleared it. Signals show green or double yellow for a route to a middle track, yellow for a platform track, red otherwise. **(call: simplified from real aspects)**

## Trains

| | Express | Passenger | Goods |
|---|---|---|---|
| Needs a platform | if stopping | yes | no |
| Speed | fast | medium | slow |
| Points lost per minute late | 3 | 2 | 1 |

- Trains appear on approach 3 game minutes before `arrive`, and wait at the home signal if no route is set. Others queue behind.
- A stopping train needs its planned halt, at least 2 game minutes, and does not leave before `depart`. **(call)**
- Trains starting here come in empty from the yard on the B side 25 minutes before departure. Any due within 25 minutes of the start are already on their track.
- Trains ending here unload for 10 minutes, then the player sends them to the yard through B, with no Line Clear needed. **(call)**

## Screen

Top-down picture: grass, ballast, sleepers and rails, platform roofs, passengers, the station building, and coaches that bend through curves. Over it: buttons A and B, track buttons 1–8, signals. Around it: clock with pause, 1x, 2x and 4x speed; messages; Line Clear; and a train board with planned time, expected delay, track and status. A standing train shows its name on its roof. Every button also works from the keyboard.

At 1x, one real second is ten game seconds. **(call)**

## Scoring

Start at 1000. Lose points for each full minute late, counted when a train leaves (or arrives, if it ends here). The end screen shows the score, percentage on time (under 5 minutes late), and the worst delays. The shift ends when every train has finished, or 30 minutes after the last planned time, when each unfinished train costs 50. **(call)**

## How it is built (calls)

- TypeScript, Vite, SVG, no game framework; Vitest for tests. It builds to static files.
- Four parts, each usable alone:
  1. **Timetable**: reads and checks the CSV.
  2. **Simulation**: clock, trains, routes, Line Clear, score. No drawing; the same presses always give the same result.
  3. **Station layout**: tracks, platforms, junctions and curves as data, so another station can be added later.
  4. **View**: draws the simulation and passes on presses.
- Tests cover the timetable checks, the button order, routes, crashes, scoring, and every level played to the end by a script.

## Left to the builder

Exact colours, coach drawings, message wording, acceleration values, and the fictional trains.
