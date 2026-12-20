// Default program: Block 1 from the coaching thread. Replace via Settings > Import program file (honne-program/1 JSON).
window.DEFAULT_PROGRAM = {
 "schema": "honne-program/1",
 "name": "Block 1 — Upper/Lower/Upper",
 "startDate": "2026-12-22",
 "weeks": 6,
 "progression": "Double progression. Work inside the rep range at the week's target RPE. When every set reaches the top of the range at or below target RPE, add one increment next session; reps then drop to the bottom of the range and you build back up. Miss the bottom of the range two sessions running on the same lift: drop 5-10% and rebuild. Pull-ups: reps first, then less assistance, then add weight once 3x10 is achieved.",
 "weekNotes": {
  "1": "Re-entry: Find working loads. Stop every set with 3 or more reps left. Expect soreness to be the limiter, not strength.",
  "2": "Build: Full sets. Add load or reps from week 1 on every lift.",
  "3": "Build: Two to three reps in reserve on compounds.",
  "4": "Push: Two reps in reserve on compounds, one on isolations.",
  "5": "Peak: Hardest week. Last set of each isolation to technical failure. Log the top set of bench, squat, RDL and pull-up as the block benchmark.",
  "6": "Deload: Half the sets at 90% of week 5 loads. Leave the gym feeling better than when you walked in."
 },
 "days": [
  {
   "id": "U1",
   "name": "Upper A",
   "weekday": 2,
   "exercises": [
    {
     "name": "Barbell bench press",
     "sets": 3,
     "repMin": 6,
     "repMax": 8,
     "rpe": 8,
     "rest": 150,
     "increment": 2.5,
     "notes": "Shoulder blades pinned, feet planted, bar to lower chest, 1 s pause on the chest for the first two weeks.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Seated cable row",
     "sets": 3,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8,
     "rest": 120,
     "increment": 2.5,
     "notes": "Neutral grip, chest tall, drive elbows past the ribs, 1 s squeeze.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Incline dumbbell press (30°)",
     "sets": 3,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8,
     "rest": 120,
     "increment": 2,
     "notes": "Bench at 30°, not 45°. Lower to a deep stretch, press up and slightly in.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Lat pulldown",
     "sets": 3,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8,
     "rest": 90,
     "increment": 2.5,
     "notes": "Slightly wider than shoulders, pull to upper chest, control the stretch at the top.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Cable lateral raise",
     "sets": 3,
     "repMin": 12,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1.25,
     "notes": "Superset with bayesian cable curl: alternate sets, rest after the pair. Cable behind the body, lead with the elbow, stop at shoulder height.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Bayesian cable curl",
     "sets": 3,
     "repMin": 10,
     "repMax": 12,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1.25,
     "notes": "Superset with cable lateral raise: alternate sets, rest after the pair. Face away from the stack, arm behind the torso, curl without the elbow drifting forward.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Rope triceps pushdown",
     "sets": 2,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 2.5,
     "notes": "Elbows fixed at your sides, split the rope at the bottom.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    }
   ]
  },
  {
   "id": "L1",
   "name": "Lower",
   "weekday": 4,
   "exercises": [
    {
     "name": "Back squat",
     "sets": 3,
     "repMin": 5,
     "repMax": 8,
     "rpe": 8,
     "rest": 180,
     "increment": 5,
     "notes": "Brace before each rep, hip crease below knee if mobility allows, drive up evenly.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Romanian deadlift",
     "sets": 3,
     "repMin": 8,
     "repMax": 10,
     "rpe": 8,
     "rest": 150,
     "increment": 5,
     "notes": "Soft knees, push hips back until the hamstrings are loaded, bar stays against the thighs.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Leg press",
     "sets": 2,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8,
     "rest": 120,
     "increment": 10,
     "notes": "Feet mid-platform, lower until the hips start to tuck, never lock out hard.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    },
    {
     "name": "Seated or lying leg curl",
     "sets": 2,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 90,
     "increment": 2.5,
     "notes": "Full stretch, 2 s lowering.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    },
    {
     "name": "Standing calf raise",
     "sets": 3,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 5,
     "notes": "Superset with kneeling cable crunch: alternate sets, rest after the pair. Pause 1 s in the bottom stretch, full height at the top.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Kneeling cable crunch",
     "sets": 3,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 2.5,
     "notes": "Superset with standing calf raise: alternate sets, rest after the pair. Hips fixed, curl the ribs toward the pelvis.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    }
   ]
  },
  {
   "id": "U2",
   "name": "Upper B",
   "weekday": 6,
   "exercises": [
    {
     "name": "Pull-up",
     "sets": 3,
     "repMin": 6,
     "repMax": 10,
     "rpe": 8,
     "rest": 150,
     "increment": 2.5,
     "notes": "Dead hang to chin over bar. Use assistance if you get fewer than 6 clean reps. Add weight once 3×10 is easy.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Flat dumbbell press",
     "sets": 3,
     "repMin": 8,
     "repMax": 10,
     "rpe": 8,
     "rest": 120,
     "increment": 2,
     "notes": "Slight arch, dumbbells to chest level, elbows about 45° from the torso.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "One-arm dumbbell row",
     "sets": 3,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8,
     "rest": 90,
     "increment": 2,
     "notes": "Hand and knee on the bench, pull the dumbbell to the hip, full stretch at the bottom.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Seated dumbbell shoulder press",
     "sets": 2,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8,
     "rest": 90,
     "increment": 2,
     "notes": "Bench upright, press slightly in front of the head, stop short of lockout.",
     "rpeByWeek": [
      6.5,
      7,
      7.5,
      8,
      8.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    },
    {
     "name": "Cable fly (mid height)",
     "sets": 2,
     "repMin": 12,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1.25,
     "notes": "Superset with face pull: alternate sets, rest after the pair. Soft elbows, open into a deep stretch, hug in front of the sternum.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    },
    {
     "name": "Face pull",
     "sets": 2,
     "repMin": 12,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1.25,
     "notes": "Superset with cable fly (mid height): alternate sets, rest after the pair. Rope at eye height, pull to the forehead with the hands finishing beside the ears.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    },
    {
     "name": "Dumbbell curl",
     "sets": 3,
     "repMin": 8,
     "repMax": 12,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1,
     "notes": "Superset with overhead cable triceps extension: alternate sets, rest after the pair. Standing, supinate as you curl, 2 s lowering, no swing.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Overhead cable triceps extension",
     "sets": 3,
     "repMin": 10,
     "repMax": 15,
     "rpe": 8.5,
     "rest": 60,
     "increment": 1.25,
     "notes": "Superset with dumbbell curl: alternate sets, rest after the pair. Face away from the stack, elbows by the ears, deep stretch behind the head.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      3,
      3,
      3,
      3,
      2
     ]
    },
    {
     "name": "Dumbbell lateral raise",
     "sets": 2,
     "repMin": 12,
     "repMax": 20,
     "rpe": 8.5,
     "rest": 45,
     "increment": 1,
     "notes": "Slight forward lean, raise out to the sides, 2 s lowering.",
     "rpeByWeek": [
      7,
      7.5,
      8,
      8.5,
      9.5,
      6
     ],
     "setsByWeek": [
      2,
      2,
      2,
      2,
      2,
      1
     ]
    }
   ]
  }
 ]
};
