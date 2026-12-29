# Pune Station Master Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** A browser game where the player routes trains through Pune station, with levels made from timetable files.

**Architecture:** A pure simulation core (no DOM), an SVG/HTML view that only reads it, and a small app layer joining them. Player actions are commands; the simulation reports through events; a fixed-timestep loop drives it and the view interpolates.

**Tech Stack:** TypeScript, Vite, SVG, Vitest. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-pune-station-master-design.md`

## Global Constraints

- `src/core` never imports from `src/view` or `src/app` and compiles without DOM types.
- Trains come only from the timetable file.
- At 1x, one real second is ten game seconds. Score starts at 1000.
- Text from timetable files is untrusted: never insert it as HTML.
- Playable by touch at 667x375 and by keyboard.

## Review Focus

- Timetables saved by Excel (BOM, CRLF, `7:15:00`, semicolons) load normally: `timetable.test.ts`.
- An old button press must not combine with a new one: `panel.test.ts`.
- Careful play must never crash, and every level must be winnable: `levels.test.ts`.
- A late train must not cost points for its own lateness: `simulation.test.ts`.
- Names containing HTML show as text: checked in the browser.

## Files

| File | Job |
|---|---|
| `src/core/types.ts`, `time.ts` | shared words; clock text |
| `src/core/layout.ts` | tracks, junctions, curves: `routeGeometry(track, dir)`, `pointAt(geometry, s)` |
| `src/core/timetable.ts` | `parseTimetable(text): Service[]`, `TimetableError.problems` |
| `src/core/difficulty.ts` | `DIFFICULTIES.easy / medium / hard` |
| `src/core/lineClear.ts` | one block to the next station |
| `src/core/train.ts` | one train: state, speed, position |
| `src/core/collision.ts` | `findCollision(trains)` |
| `src/core/panel.ts` | button order to commands: `press(button, nowMs)` |
| `src/core/simulation.ts` | `execute(command)`, `step(seconds)`, `on(listener)`, `outcome` |
| `src/app/` | levels, storage, loop, game controller |
| `src/view/` | station, trains, controls, pop-ups |

### Task 1: Core rules

- [x] Write tests for timetable, panel and simulation; run `npm test`; expect failures for missing behaviour
- [x] Implement `src/core`; run `npm test`; expect all to pass
- [x] Commit

### Task 2: Levels

Consumes `parseTimetable`, `Simulation`. Produces `LEVELS: Level[]` with `{id, name, description, difficulty, csv}`.

- [x] Write a test that plays every level with a scripted station master that avoids warned routes: no crash, all trains handled, score above 0
- [x] Write `levels.json`, five timetables and `HOW_TO_ADD_TIMETABLES.md`; expect the test to pass
- [x] Commit

### Task 3: Screen

- [x] Build the view and app; `npm run build` passes
- [x] In a browser check: A, 6, B runs a train through; a crash shows the lost screen and Restart works; own timetable loads and a bad one lists its problems; 844x390 and 667x375 touch layouts; portrait message
- [x] Commit

### Task 4: SOUL.md, README, final review

- [x] Write both, run tests and build, review the whole branch, push
