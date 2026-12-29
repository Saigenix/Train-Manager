# How to add your own timetable

A timetable is a CSV file. You can make one in Excel, Google Sheets or any text editor. Each file is one level, for one station: Pune or Ratnagiri.

## 1. Make the file

The first line has the column names. Each line after it is one train.

```
number,name,type,from,to,arrive,depart,track
L-01,Lonavala Local,passenger,PUNE,Mumbai,,10:06,5
90101,Sahyadri Express,express,Mumbai,Daund,10:08,10:13,1
90102,Deccan Non-stop,express,Daund,Mumbai,10:17,10:17,6
G-501,Oil Goods,goods,Daund,Mumbai,10:26,10:36,7
L-02,Lonavala Local,passenger,Mumbai,PUNE,10:44,,4
```

| Column | What to write |
|---|---|
| `number` | Any number or code, up to 12 characters. Use each one only once. |
| `name` | The name of the train, up to 40 characters. |
| `type` | `express`, `passenger` or `goods` |
| `from` | At Pune: `Mumbai`, `Daund`, or `PUNE` if the train starts here. At Ratnagiri: `Mumbai`, `Goa` or `RATNAGIRI`. |
| `to` | The same words. Use `PUNE` or `RATNAGIRI` if the train ends here. |
| `arrive` | A time such as `17:05`. Leave it empty if the train starts here. |
| `depart` | A time such as `17:10`. Leave it empty if the train ends here. |
| `track` | The planned track, 1 to 8 at Pune and 1 to 9 at Ratnagiri. The player may choose another one. |

**Tracks**

| Track | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Platform at Pune | 1 | none | 2 | 3 | 4 | none | none | 5 | |
| Platform at Ratnagiri | 1 | none | 2 | 3 | none | 4 | none | none | none |

**Rules**

- For a **non-stop** train, write the same time in `arrive` and `depart`.
- Express and passenger trains that stop need a track with a platform.
- All times must be on the same day. A shift cannot run past midnight.
- One file can have up to 100 trains.
- Empty lines, and lines that start with `#`, are ignored, except a goal.

**Goal**

A timetable can have one goal, which gives an extra star. Write it on a line of its own, for example at the top:

```
# goal: on time 12124
```

| Write | The player must |
|---|---|
| `# goal: on time 12124` | keep the train with this number on time |
| `# goal: on time express` | keep every express on time (or `passenger`, or `goods`) |
| `# goal: on time all` | keep every train on time |
| `# goal: streak 5` | send 5 trains on time in a row |
| `# goal: lose 50` | lose no more than 50 points |
| `# goal: no danger` | never set a route that shows DANGER |

On time means less than 2 minutes late. Lateness that the player did not cause does not count.

## 2a. Play it in the game (no code)

1. Open the game, press **Play** and choose the station.
2. Under **Your own timetable**, choose easy, medium or hard.
3. Press **Load a timetable** and choose your file.

If something is wrong, the game lists each line and its problem. Your timetable is saved only in that browser, and is never locked.

## 2b. Add it to the game for everyone

1. Put the file in `levels/timetables/pune/` or `levels/timetables/ratnagiri/`, for example `heavy-rain.csv`.
2. Add it to the list of that station in `levels/levels.json`. The game shows the levels in this order, and completing one opens the next, so put harder ones later.

   ```json
   {
     "id": "pune-heavy-rain",
     "name": "Heavy Rain",
     "description": "One short sentence for the player.",
     "difficulty": "hard",
     "look": "monsoon",
     "timetable": "heavy-rain.csv"
   }
   ```

   Scores are saved under `id`. Use a new one for each level, and never change it later.

   `look` is `dry`, `monsoon` or `evening`. A timetable you load inside the game gets its look from the difficulty: dry for easy, monsoon for medium, evening for hard.

3. Give it a goal, as above. The badge for a perfect shift is made by itself, and its trains join the endless mode of the station.
4. Run `npm test`. A scripted station master plays every level and tries its goal. If it fails for yours, the file has an error, or the level or its goal is too hard.

## Difficulty

| | easy | medium | hard |
|---|---|---|---|
| Trains that come late | none | about 1 in 4, up to 4 minutes | almost half, up to 7 minutes |
| Line Clear answer | 15 seconds | 30 seconds | 40 seconds |
| Line Clear lapses after | never | 6 minutes | 4 minutes |
| Next station first says "not clear" | never | about 1 in 5 | about 1 in 3 |
| Points lost for delay | normal | 3 times | 4 times |

Times are game time. One real second is ten game seconds.

## Tips for a good level

- Start with 3 to 5 minutes between trains. Two minutes is very hard.
- At Pune, trains to Daund fit best on tracks 1 to 4, and trains to Mumbai on tracks 5 to 8. Crossing over blocks the whole junction.
- Leave at least 3 minutes between two trains leaving on the same side. The next station takes only one at a time.
- At Ratnagiri, one side of the line holds one train at a time, in either direction. After a train leaves on one side, allow 7 minutes before another arrives there. Mix trains from both sides, or there is nothing to decide.
- Trains that start here come from the yard on side B 25 minutes before they leave, and hold a platform until then.
- Trains that end here unload for 10 minutes. Then the player must send them to the yard.
