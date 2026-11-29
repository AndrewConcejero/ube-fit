# Ube Fit

Work out, log it in a tap, and watch yourself get stronger with Splitty. Third app in the Ube family, after Ube Track and Ube Split: same stack, same shared design (Splitty, Baloo 2, palette, dark mode), same Google sign-in.

## What it does

- **Weekly goal + weekly streak** (`server/src/week.ts`). Weeks run Monday to Sunday; any day with a set is a workout day. Home shows "2 of 3", the seven days, and how tight it is: on track, getting tight (one rest day left), every day from here, or out of reach. The streak is weeks in a row the goal was met, plus the record ("goal met 7 of 8 weeks"). Changing the goal only applies from that week on (`goal_weeks`), so past weeks keep their verdict.
- **Reminders** (`server/src/reminders.ts`). At the hour each person picks (Manila time), at most once a day, never on a day they already worked out. Heads-up (on by default): only when the week is tight, e.g. "Only 2 days left and 2 workouts to go. Still on for 3? Your 4-week streak is riding on it 🔥". Every-day nudge (off by default). Web push, same as Ube Track; iPhone needs the app on the home screen first.
- **Logging, tap first** (`app/src/components/LogSheet.tsx`). Pick an exercise (recent ones first), last time's numbers are pre-filled with a small step up suggested ("🎯 Try 62.5 kg × 8"), adjust with big + / − buttons, save. Or type a line: `bench 60kg 3x8`, `squat 3x5 @ 100`, `pushups 3x20`, `plank 1:30`, `ran 5k 28:30`, `swim 20 laps 15 min`, `yesterday deadlift 140kg 5 reps`. If a typed line is missing something, the tap card opens with what was understood (`server/src/parser.ts`).
- **Progress** (`server/src/progress.ts`). Each session of an exercise boils down to one number: heaviest weight (weights), most reps in a set (bodyweight), longest hold, or pace per km / per 100 m (cardio, swim, where lower is better and the chart is flipped so up always means better). Personal bests are gold. After every save Splitty says how it compares: "+2.5 kg vs last time", "2 more reps", "18 s faster/km".
- 27 built-in exercises across weights, bodyweight, holds, cardio and swimming (`server/src/exercises.ts`), plus your own (name + what you track).

## Run it

```
npm run setup
DEV_LOGIN=1 npm run server     # API on :4200
npm run app                    # Expo web on :8081
npm test                       # server tests
npm run typecheck
```

## Deploy (Railway, like Ube Track)

One container: the server also hosts the web build (`Dockerfile`).

1. New Railway project `ube-fit` from this repo. Add a volume mounted at `/data` (the database lives at `/data/ube-fit.db`; without the volume every deploy wipes it).
2. Env: `GOOGLE_CLIENT_ID` (the same one as Ube Track works; add the new Railway domain to its Authorized JavaScript origins in Google Cloud Console). Optional: `PUBLIC_URL`, `BACKUP_KEY`, `BACKUP_S3_URL` / `BACKUP_S3_KEY` / `BACKUP_S3_SECRET` (same as Ube Track), `REMINDERS=0` to switch pushes off.
3. `MSYS_NO_PATHCONV=1 npx --yes @railway/cli up --ci`

## Shared design

`app/src/design/` is the vendored copy of ube-design, same as the other two apps. Sync with `npm run design -- sync`.
