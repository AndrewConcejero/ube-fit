// The built-in exercises. Each one's `kind` decides what gets tracked and what "better" means:
//   weights  kg × reps      better = heavier, or more reps at the same weight
//   reps     reps           better = more reps in a set
//   hold     seconds        better = longer
//   cardio   km + time      better = faster pace (per km), or further
//   swim     m + time       better = faster pace (per 100 m), or further
export type Kind = "weights" | "reps" | "hold" | "cardio" | "swim";
export type Group = "chest" | "back" | "legs" | "core" | "cardio";
export type Exercise = { id: string; name: string; emoji: string; kind: Kind; group: Group; words: string[] };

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

export const EXERCISES: Exercise[] = [
  { id: "bench", name: "Bench press", emoji: "🏋️", kind: "weights", group: "chest", words: ["bench", "bench press", "bp", "flat bench"] },
  { id: "squat", name: "Squat", emoji: "🦵", kind: "weights", group: "legs", words: ["squat", "squats", "back squat", "barbell squat"] },
  { id: "deadlift", name: "Deadlift", emoji: "🏋️‍♀️", kind: "weights", group: "legs", words: ["deadlift", "deadlifts", "dl", "deads"] },
  { id: "ohp", name: "Shoulder press", emoji: "🙌", kind: "weights", group: "chest", words: ["ohp", "overhead press", "shoulder press", "military press"] },
  { id: "row", name: "Barbell row", emoji: "🚣", kind: "weights", group: "back", words: ["row", "rows", "barbell row", "bent over row", "db row", "dumbbell row"] },
  { id: "pulldown", name: "Lat pulldown", emoji: "⬇️", kind: "weights", group: "back", words: ["lat pulldown", "pulldown", "pulldowns", "lat pull"] },
  { id: "incline", name: "Incline press", emoji: "📐", kind: "weights", group: "chest", words: ["incline", "incline press", "incline bench", "incline db"] },
  { id: "legpress", name: "Leg press", emoji: "🦿", kind: "weights", group: "legs", words: ["leg press"] },
  { id: "rdl", name: "Romanian deadlift", emoji: "🍑", kind: "weights", group: "legs", words: ["rdl", "romanian deadlift", "romanian"] },
  { id: "hipthrust", name: "Hip thrust", emoji: "🌉", kind: "weights", group: "legs", words: ["hip thrust", "hip thrusts", "glute bridge"] },
  { id: "curl", name: "Bicep curl", emoji: "💪", kind: "weights", group: "back", words: ["curl", "curls", "bicep curl", "biceps", "db curl", "hammer curl"] },
  { id: "triceps", name: "Tricep pushdown", emoji: "🔱", kind: "weights", group: "back", words: ["tricep", "triceps", "pushdown", "pushdowns", "tricep pushdown", "skull crusher"] },
  { id: "lateral", name: "Lateral raise", emoji: "🪽", kind: "weights", group: "chest", words: ["lateral raise", "lateral raises", "side raise", "laterals"] },
  { id: "pushups", name: "Push-ups", emoji: "🤸", kind: "reps", group: "chest", words: ["pushup", "pushups", "push up", "push ups", "push-up", "push-ups"] },
  { id: "pullups", name: "Pull-ups", emoji: "🧗", kind: "reps", group: "back", words: ["pullup", "pullups", "pull up", "pull ups", "pull-up", "pull-ups", "chin up", "chinups", "chin ups"] },
  { id: "dips", name: "Dips", emoji: "⤵️", kind: "reps", group: "chest", words: ["dip", "dips"] },
  { id: "situps", name: "Sit-ups", emoji: "🧘", kind: "reps", group: "core", words: ["situp", "situps", "sit up", "sit ups", "sit-ups", "crunch", "crunches"] },
  { id: "bwsquat", name: "Bodyweight squats", emoji: "🪑", kind: "reps", group: "legs", words: ["air squat", "air squats", "bodyweight squat", "bodyweight squats", "bw squats"] },
  { id: "lunges", name: "Lunges", emoji: "🚶", kind: "reps", group: "legs", words: ["lunge", "lunges"] },
  { id: "burpees", name: "Burpees", emoji: "💥", kind: "reps", group: "cardio", words: ["burpee", "burpees"] },
  { id: "plank", name: "Plank", emoji: "🪵", kind: "hold", group: "core", words: ["plank", "planks"] },
  { id: "wallsit", name: "Wall sit", emoji: "🧱", kind: "hold", group: "legs", words: ["wall sit", "wallsit"] },
  { id: "run", name: "Run", emoji: "🏃", kind: "cardio", group: "cardio", words: ["run", "ran", "running", "jog", "jogged", "jogging"] },
  { id: "walk", name: "Walk", emoji: "🚶‍♂️", kind: "cardio", group: "cardio", words: ["walk", "walked", "walking", "hike", "hiked"] },
  { id: "bike", name: "Cycle", emoji: "🚴", kind: "cardio", group: "cardio", words: ["bike", "biked", "cycle", "cycled", "cycling", "spin"] },
  { id: "rower", name: "Row machine", emoji: "🛶", kind: "cardio", group: "cardio", words: ["rower", "row machine", "rowing machine", "erg"] },
  { id: "swim", name: "Swim", emoji: "🏊", kind: "swim", group: "cardio", words: ["swim", "swam", "swimming", "laps"] },
];

export const BUILTIN = new Map(EXERCISES.map((e) => [e.id, e]));

/** Suggested emoji when someone adds their own exercise of a kind. */
export const KIND_EMOJI: Record<Kind, string> = { weights: "🏋️", reps: "🤸", hold: "⏱️", cardio: "🏃", swim: "🏊" };
