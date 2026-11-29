// The built-in exercises. Each one's `kind` decides what gets tracked and what "better" means:
//   weights  kg × reps      better = heavier, or more reps at the same weight
//   reps     reps           better = more reps in a set
//   hold     seconds        better = longer
//   cardio   km + time      better = faster pace (per km), or further
//   swim     m + time       better = faster pace (per 100 m), or further
export type Kind = "weights" | "reps" | "hold" | "cardio" | "swim";
export type Exercise = { id: string; name: string; emoji: string; kind: Kind; words: string[] };

export const KINDS: Kind[] = ["weights", "reps", "hold", "cardio", "swim"];

export const EXERCISES: Exercise[] = [
  { id: "bench", name: "Bench press", emoji: "🏋️", kind: "weights", words: ["bench", "bench press", "bp", "flat bench"] },
  { id: "squat", name: "Squat", emoji: "🦵", kind: "weights", words: ["squat", "squats", "back squat", "barbell squat"] },
  { id: "deadlift", name: "Deadlift", emoji: "🏋️‍♀️", kind: "weights", words: ["deadlift", "deadlifts", "dl", "deads"] },
  { id: "ohp", name: "Shoulder press", emoji: "🙌", kind: "weights", words: ["ohp", "overhead press", "shoulder press", "military press"] },
  { id: "row", name: "Barbell row", emoji: "🚣", kind: "weights", words: ["row", "rows", "barbell row", "bent over row", "db row", "dumbbell row"] },
  { id: "pulldown", name: "Lat pulldown", emoji: "⬇️", kind: "weights", words: ["lat pulldown", "pulldown", "pulldowns", "lat pull"] },
  { id: "incline", name: "Incline press", emoji: "📐", kind: "weights", words: ["incline", "incline press", "incline bench", "incline db"] },
  { id: "legpress", name: "Leg press", emoji: "🦿", kind: "weights", words: ["leg press"] },
  { id: "rdl", name: "Romanian deadlift", emoji: "🍑", kind: "weights", words: ["rdl", "romanian deadlift", "romanian"] },
  { id: "hipthrust", name: "Hip thrust", emoji: "🌉", kind: "weights", words: ["hip thrust", "hip thrusts", "glute bridge"] },
  { id: "curl", name: "Bicep curl", emoji: "💪", kind: "weights", words: ["curl", "curls", "bicep curl", "biceps", "db curl", "hammer curl"] },
  { id: "triceps", name: "Tricep pushdown", emoji: "🔱", kind: "weights", words: ["tricep", "triceps", "pushdown", "pushdowns", "tricep pushdown", "skull crusher"] },
  { id: "lateral", name: "Lateral raise", emoji: "🪽", kind: "weights", words: ["lateral raise", "lateral raises", "side raise", "laterals"] },
  { id: "pushups", name: "Push-ups", emoji: "🤸", kind: "reps", words: ["pushup", "pushups", "push up", "push ups", "push-up", "push-ups"] },
  { id: "pullups", name: "Pull-ups", emoji: "🧗", kind: "reps", words: ["pullup", "pullups", "pull up", "pull ups", "pull-up", "pull-ups", "chin up", "chinups", "chin ups"] },
  { id: "dips", name: "Dips", emoji: "⤵️", kind: "reps", words: ["dip", "dips"] },
  { id: "situps", name: "Sit-ups", emoji: "🧘", kind: "reps", words: ["situp", "situps", "sit up", "sit ups", "sit-ups", "crunch", "crunches"] },
  { id: "bwsquat", name: "Bodyweight squats", emoji: "🪑", kind: "reps", words: ["air squat", "air squats", "bodyweight squat", "bodyweight squats", "bw squats"] },
  { id: "lunges", name: "Lunges", emoji: "🚶", kind: "reps", words: ["lunge", "lunges"] },
  { id: "burpees", name: "Burpees", emoji: "💥", kind: "reps", words: ["burpee", "burpees"] },
  { id: "plank", name: "Plank", emoji: "🪵", kind: "hold", words: ["plank", "planks"] },
  { id: "wallsit", name: "Wall sit", emoji: "🧱", kind: "hold", words: ["wall sit", "wallsit"] },
  { id: "run", name: "Run", emoji: "🏃", kind: "cardio", words: ["run", "ran", "running", "jog", "jogged", "jogging"] },
  { id: "walk", name: "Walk", emoji: "🚶‍♂️", kind: "cardio", words: ["walk", "walked", "walking", "hike", "hiked"] },
  { id: "bike", name: "Cycle", emoji: "🚴", kind: "cardio", words: ["bike", "biked", "cycle", "cycled", "cycling", "spin"] },
  { id: "rower", name: "Row machine", emoji: "🛶", kind: "cardio", words: ["rower", "row machine", "rowing machine", "erg"] },
  { id: "swim", name: "Swim", emoji: "🏊", kind: "swim", words: ["swim", "swam", "swimming", "laps"] },
];

export const BUILTIN = new Map(EXERCISES.map((e) => [e.id, e]));

/** Suggested emoji when someone adds their own exercise of a kind. */
export const KIND_EMOJI: Record<Kind, string> = { weights: "🏋️", reps: "🤸", hold: "⏱️", cardio: "🏃", swim: "🏊" };
