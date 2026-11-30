# Ube Fit

Work out, log it in a tap, and watch yourself get stronger with Splitty. Third app in the Ube family, after Ube Track and Ube Split: same stack, same shared design (Splitty, Baloo 2, palette, dark mode), same Google sign-in.

## What it does

- **Weekly goal + weekly streak** (`server/src/week.ts`). Weeks run Monday to Sunday; any day with a set is a workout day. Home shows "2 of 3", the seven days, and how tight it is: on track, getting tight (one rest day left), every day from here, or out of reach. The streak is weeks in a row the goal was met, plus the record ("goal met 7 of 8 weeks"). Changing the goal only applies from that week on (`goal_weeks`), so past weeks keep their verdict.
- **Reminders** (`server/src/reminders.ts`). At the hour each person picks (Manila time), at most once a day, never on a day they already worked out. Heads-up (on by default): only when the week is tight, e.g. "Only 2 days left and 2 workouts to go. Still on for 3? Your 4-week streak is riding on it 🔥". Every-day nudge (off by default). Web push, same as Ube Track; iPhone needs the app on the home screen first.
- **Logging, tap first** (`app/src/components/LogSheet.tsx`). Pick an exercise (recent ones first), last time's numbers are pre-filled with a small step up suggested ("🎯 Try 62.5 kg × 8"), adjust with big + / − buttons, save. Or type a line: `bench 60kg 3x8`, `squat 3x5 @ 100`, `pushups 3x20`, `plank 1:30`, `ran 5k 28:30`, `swim 20 laps 15 min`, `yesterday deadlift 140kg 5 reps`. If a typed line is missing something, the tap card opens with what was understood (`server/src/parser.ts`).
- **Set by set.** Lifters change reps or weight between sets, so the log card saves one set at a time and stays open: today's sets so far on top, the next set starting from the one just done, a Done button to close. The first set of a session starts from the first set of last time (the last one was the most tired). "Same set more than once?" is a small link for 5×5 people. Runs and swims still save and close in one go.
- **Sets said once** (`compactSets`): "45 kg × 10, 9, 8", "3 × 45 kg × 8", "40 kg × 10 · 2 × 45 kg × 8". Used on Home, History, Progress, the log card and the Saved bubble.
- **Progress** (`server/src/progress.ts`). Each session of an exercise boils down to one number: heaviest weight (weights), most reps in a set (bodyweight), longest hold, or pace per km / per 100 m (cardio, swim, where lower is better and the chart is flipped so up always means better). Personal bests are gold. After every save Splitty says how it compares: "+2.5 kg vs last time", "2 more reps", "18 s faster/km".
- **Splitty's shape** (`formOf` in `server/src/week.ts`, drawn by `app/src/components/FitSplitty.tsx`). Weeks in a row make him buffer: headband at 1, arms at 2, bigger arms at 4, dumbbell and wristbands at 8, a crown at 12. Weeks missed in a row wear him down: sad, crying, frail, skeleton, crumbling, ghost. Each workout this week heals him one step. The gear is drawn over the shared Splitty art, so no new art files.
- **Splitty's voice** (`server/src/voice.ts`), English only: lines for every week state, his shape, right after a save (PR, better, same, lighter, first time, goal met), tap-Splitty quips on Home, and the pushes (heads-up, every-day nudge, and a comeback nudge on Wednesdays and Saturdays when he's wasting away). Picked by person + day, so they rotate daily. A test sweeps every line in every state for broken fill-ins.
- **Onboarding** (`app/src/app/welcome.tsx`): the first-run tour, shown once after signing up (and from Me > Take the tour again). Splitty's entrance, then it sets you up as it goes: meet Splitty (buff vs skin and bones), pick a weekly goal, pick a reminder time and turn reminders on, see how logging works, then "Log my first workout" opens the log sheet. People who logged workouts before the tour existed skip it (`TOUR_SINCE` in `server/src/app.ts`).
- **Get set up checklist** (`app/src/components/SetupCard.tsx`), same as Ube Track's: ticks itself off from real data (goal picked, first workout, reminders on, first weekly goal hit), Splitty cheers each step, hideable. Adding to the home screen is an optional extra that ticks itself when the app is opened from there.
- **Muscle groups** (`GROUPS` in `server/src/exercises.ts`): five, Chest & shoulders, Back & arms, Legs, Core, Cardio. The picker, History and Insights all use them. Swimming sits under Cardio but still tracks pace per 100 m. Your own exercises pick a group too.
- **History tab**: every workout day, newest first, split by muscle group, then exercise. Two weeks of workout days at a time (`GET /history?before=`). Home shows the last three.
- **Insights tab** (`server/src/insights.ts`): Splitty's take in plain words, this month vs last, the last 12 weeks against the goal, muscle balance over 30 days with a flag for a group skipped 10+ days, which weekdays you train, and the most improved exercise.
- **24 built-in exercises** (`server/src/exercises.ts`), a short list on purpose: the common staples, about five per muscle group (four for core). Retired ones (dips, bodyweight squats, hip thrust, wall sit, burpees) stay only for people who logged them. Anything else can be added as your own.
- **What to try next** (`nextTarget` in `server/src/progress.ts`): double progression, per the ACSM 2009 position stand and NSCA/NASM practice. Work in 8 to 12 reps; sets at 80%+ of the top weight are working sets: lighter ones come up to the top weight first, then every set comes up to the top of the range (sets under 80% are warm-ups and don't count); then add about 5% (legs 7.5%) in 1.25 kg steps and go back to 8. Bodyweight: one more rep per set. Holds: +5 s, a harder variation past 90 s. Runs and swims: about 10% further at an easy pace rather than a faster pace every time.

## Where it lives

Ube Fit always lives under **/fit**, so it can share Ube Track's server and Railway service at no extra cost: `https://ube-track-production.up.railway.app/fit/`. Same origin, but nothing mixes:

- Its own database file on the same volume (`/data/ube-fit.db`) and its own daily backups (`ube-fit-*.db`).
- Its own service worker and manifest, scoped to `/fit/`, so it installs as its own home-screen app with its own reminders.
- Its own sign-in token (`ubefit.token`). The theme choice (`ube.theme`) is shared with Ube Track on purpose.

`server/src/web.ts` (`createFit`) is the whole app as one mountable piece: Ube Track's server does `app.route("/fit", createFit(...))`. `server/src/index.ts` does the same on its own, for local dev.

## Run it

```
npm run setup
DEV_LOGIN=1 npm run server     # http://localhost:4200/fit/ (API at /fit/api)
npm run app                    # Expo web, http://localhost:8081/fit
npm test                       # server tests
npm run typecheck
```

## Deploy (inside Ube Track)

Ube Track keeps a copy of this repo in its `fit/` folder and builds it into the same container.

1. Change things here, commit.
2. In `ube-track`: `npm run fit` (copies `../ube-fit` into `fit/`), commit, deploy Ube Track as usual.

No new env vars: it reuses Ube Track's `GOOGLE_CLIENT_ID` (same site, so Google already allows it), `BACKUP_KEY` and the `/data` volume. Optional: `FIT_DB_PATH` (default `/data/ube-fit.db`).

## Shared design

`app/src/design/` is the vendored copy of ube-design, same as the other two apps. Sync with `npm run design -- sync`.
