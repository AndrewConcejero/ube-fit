// The built-in exercises. Each one's `kind` decides what gets tracked and what "better" means:
//   weights  kg × reps      better = heavier, or more reps at the same weight
//   reps     reps           better = more reps in a set
//   hold     seconds        better = longer
//   cardio   km + time      better = faster pace (per km), or further
//   swim     m + time       better = faster pace (per 100 m), or further
export type Kind = "weights" | "reps" | "hold" | "cardio" | "swim";
export type Group = "chest" | "back" | "legs" | "core" | "cardio";
export type Exercise = { id: string; name: string; emoji: string; kind: Kind; group: Group; words: string[]; /** no longer offered; still shown to anyone who logged it */ retired?: true };

/** How exercises are grouped on screen: by muscle group, five at most. Swimming sits under Cardio (it still tracks pace per 100 m). */
export const GROUPS: { id: Group; name: string; emoji: string }[] = [
  { id: "chest", name: "Chest & shoulders", emoji: "🏋️" },
  { id: "back", name: "Back & arms", emoji: "💪" },
  { id: "legs", name: "Legs", emoji: "🦵" },
  { id: "core", name: "Core", emoji: "🧘" },
  { id: "cardio", name: "Cardio", emoji: "🏃" },
];
export const GROUP_IDS = GROUPS.map((g) => g.id);
/** For own exercises saved before groups existed. */
export const groupForKind = (k: Kind): Group => (k === "cardio" || k === "swim" ? "cardio" : k === "hold" ? "core" : "back");

export const KINDS: Kind[] = ["weights", "reps", "hold", "cardio", "swim"];

// A short list on purpose: the common staples with the best support behind them, about five per muscle group
// (four for core). Anything else can be added as your own exercise. Compound lifts first in each group.
export const EXERCISES: Exercise[] = [
  // chest & shoulders
  { id: "bench", name: "Bench press", emoji: "🏋️", kind: "weights", group: "chest", words: ["bench", "bench press", "bp", "flat bench", "db bench", "dumbbell bench"] },
  { id: "incline", name: "Incline press", emoji: "📐", kind: "weights", group: "chest", words: ["incline", "incline press", "incline bench", "incline db", "incline dumbbell press"] },
  { id: "ohp", name: "Shoulder press", emoji: "🙌", kind: "weights", group: "chest", words: ["ohp", "overhead press", "shoulder press", "military press", "db shoulder press"] },
  { id: "lateral", name: "Lateral raise", emoji: "🪽", kind: "weights", group: "chest", words: ["lateral raise", "lateral raises", "side raise", "side raises", "laterals"] },
  { id: "pushups", name: "Push-ups", emoji: "🤸", kind: "reps", group: "chest", words: ["pushup", "pushups", "push up", "push ups", "push-up", "push-ups"] },
  // back & arms
  { id: "pullups", name: "Pull-ups", emoji: "🧗", kind: "reps", group: "back", words: ["pullup", "pullups", "pull up", "pull ups", "pull-up", "pull-ups", "chin up", "chinups", "chin ups", "chin-ups"] },
  { id: "pulldown", name: "Lat pulldown", emoji: "⬇️", kind: "weights", group: "back", words: ["lat pulldown", "pulldown", "pulldowns", "lat pull"] },
  { id: "row", name: "Row", emoji: "🚣", kind: "weights", group: "back", words: ["row", "rows", "barbell row", "bent over row", "db row", "dumbbell row", "cable row", "seated row"] },
  { id: "curl", name: "Bicep curl", emoji: "💪", kind: "weights", group: "back", words: ["curl", "curls", "bicep curl", "bicep curls", "biceps", "db curl", "hammer curl"] },
  { id: "triceps", name: "Triceps pushdown", emoji: "🔱", kind: "weights", group: "back", words: ["tricep", "triceps", "pushdown", "pushdowns", "tricep pushdown", "triceps extension", "tricep extension", "skull crusher"] },
  // legs
  { id: "squat", name: "Squat", emoji: "🦵", kind: "weights", group: "legs", words: ["squat", "squats", "back squat", "barbell squat", "goblet squat"] },
  { id: "deadlift", name: "Deadlift", emoji: "🏋️‍♀️", kind: "weights", group: "legs", words: ["deadlift", "deadlifts", "dl", "deads"] },
  { id: "rdl", name: "Romanian deadlift", emoji: "🍑", kind: "weights", group: "legs", words: ["rdl", "rdls", "romanian deadlift", "romanian"] },
  { id: "legpress", name: "Leg press", emoji: "🦿", kind: "weights", group: "legs", words: ["leg press"] },
  { id: "lunges", name: "Lunges", emoji: "🚶", kind: "reps", group: "legs", words: ["lunge", "lunges", "split squat", "split squats"] },
  // core
  { id: "plank", name: "Plank", emoji: "🪵", kind: "hold", group: "core", words: ["plank", "planks"] },
  { id: "sideplank", name: "Side plank", emoji: "📏", kind: "hold", group: "core", words: ["side plank", "side planks"] },
  { id: "situps", name: "Crunches", emoji: "🧘", kind: "reps", group: "core", words: ["crunch", "crunches", "situp", "situps", "sit up", "sit ups", "sit-up", "sit-ups"] },
  { id: "legraise", name: "Hanging leg raise", emoji: "🦍", kind: "reps", group: "core", words: ["leg raise", "leg raises", "hanging leg raise", "hanging leg raises", "knee raise", "knee raises"] },
  // cardio
  { id: "run", name: "Run", emoji: "🏃", kind: "cardio", group: "cardio", words: ["run", "ran", "running", "jog", "jogged", "jogging"] },
  { id: "walk", name: "Walk", emoji: "🚶‍♂️", kind: "cardio", group: "cardio", words: ["walk", "walked", "walking", "hike", "hiked"] },
  { id: "bike", name: "Cycle", emoji: "🚴", kind: "cardio", group: "cardio", words: ["bike", "biked", "cycle", "cycled", "cycling", "spin"] },
  { id: "swim", name: "Swim", emoji: "🏊", kind: "swim", group: "cardio", words: ["swim", "swam", "swimming", "laps"] },
  { id: "rower", name: "Row machine", emoji: "🛶", kind: "cardio", group: "cardio", words: ["rower", "row machine", "rowing machine", "rowing", "erg"] },
  // no longer offered (less common, or covered above); kept so anyone who logged them still sees their history
  { id: "dips", name: "Dips", emoji: "⤵️", kind: "reps", group: "chest", words: ["dip", "dips"], retired: true },
  { id: "bwsquat", name: "Bodyweight squats", emoji: "🪑", kind: "reps", group: "legs", words: ["air squat", "air squats", "bodyweight squat", "bodyweight squats", "bw squats"], retired: true },
  { id: "hipthrust", name: "Hip thrust", emoji: "🌉", kind: "weights", group: "legs", words: ["hip thrust", "hip thrusts", "glute bridge"], retired: true },
  { id: "wallsit", name: "Wall sit", emoji: "🧱", kind: "hold", group: "legs", words: ["wall sit", "wallsit"], retired: true },
  { id: "burpees", name: "Burpees", emoji: "💥", kind: "reps", group: "cardio", words: ["burpee", "burpees"], retired: true },
];

export const BUILTIN = new Map(EXERCISES.map((e) => [e.id, e]));

/** Suggested emoji when someone adds their own exercise of a kind. */
export const KIND_EMOJI: Record<Kind, string> = { weights: "🏋️", reps: "🤸", hold: "⏱️", cardio: "🏃", swim: "🏊" };
