# Rewards, goals and endless mode: design

Asked for by the owner: on-time bonus and streaks, clearer results, phone vibration, badges, level goals and endless mode. "Level builder should be generic." Choices below marked **(call)** are the author's.

## Why

A player could only lose points. Now good play earns something, and every level has a reason to be played again.

## Approaches

1. **Rules in code for each level.** Quick, but every new level or station needs a programmer. Rejected.
2. **Goals in `levels.json`.** Works for our levels, but a player's own timetable is only a CSV, so it could never have a goal. Rejected.
3. **Goals in the timetable file, all else worked out from the station and level lists.** Chosen: one format for our levels, players' levels and a later station editor.

## Rules

- **On time** means less than 2 minutes late. **(call)** A scripted player who looks at the station every 6 real seconds gets about half the trains away with no delay at all, and most within 2 minutes.
- **Bonus:** 10 points for a train on time, 5 more for each one in a row, up to 30. **(call)** It is added to the score. A late train ends the streak.
- **Stars** come from the points lost to delay, not from the score, so a bonus cannot hide a bad shift: up to 100 lost is three stars, up to 300 is two. Completing gives at least one. Stars from before this change are kept. **(call)**
- **Goal:** one line in the CSV, `# goal: ...`. Meeting it and completing the level gives an extra star.
- **Results:** points lost, by cause (at the signal, on the platform, waiting for Line Clear, held on a single line, never finished), and one tip about the biggest.
- **Badges:** general ones, plus one for each station and one for each level, made from the lists. A new level or station gets its badge by itself.
- **Vibration:** for DANGER and for a waiting train. Off switch in Settings, shown only where the browser can vibrate. iPhones cannot.
- **Endless mode:** one for each station. Trains are drawn from all timetables of that station, with new times. The first gap is the average gap of the station's first level, and each gap is 3% shorter, down to one minute. It ends when the points run out or trains crash. The record is the number of trains handled.

## Promise about the timetable

`SOUL.md` said code never invents a train. That holds: endless mode invents only times, and the timetable shows them half an hour ahead.
