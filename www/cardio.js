// Default cardio plan (honne-cardio/1). Replace via Settings > Import program file.
window.DEFAULT_CARDIO = {
  "schema": "honne-cardio/1",
  "name": "Cardio phase 1 — Aerobic base",
  "startDate": "2026-12-21",
  "weeks": 6,
  "zone2": "Talk test: you can speak in full sentences but would rather not sing. Nose breathing is possible most of the time. With a watch or strap, about 125-145 bpm (65-75% of an estimated max of 190).",
  "weekNotes": {
    "1": "Start at the bottom of every range. Calves and shins are the limiter this week, not lungs.",
    "2": "Add time, not incline or speed.",
    "3": "Benchmark test on Wednesday instead of the normal session.",
    "4": "Longest Wednesday of the phase.",
    "5": "Peak week. Sunday is the first 80-minute session.",
    "6": "Deload with the lifting. About a third less time, same easy effort. Repeat the benchmark on Wednesday."
  },
  "sessions": [
    {"id": "C1", "name": "Zone 2 incline walk", "weekday": 1, "modality": "incline_treadmill", "zone": "Z2",
     "minutesByWeek": [30, 35, 40, 40, 45, 30],
     "settings": "10-12% incline, 4.5-5.5 km/h. No handrails.",
     "notes": "First 5 minutes at 5% incline as a warm-up. Raise the incline before the speed as you get fitter."},
    {"id": "C2", "name": "Zone 2 climb", "weekday": 3, "modality": "stair_climber_or_treadmill", "zone": "Z2",
     "minutesByWeek": [30, 35, 40, 45, 45, 30],
     "settings": "Stair climber at a pace you can hold while talking, or treadmill at 12-15% and 4-4.5 km/h.",
     "notes": "Upright posture, whole foot on each step, light fingertips on the rail only for balance. Weeks 3 and 6: run the benchmark instead."},
    {"id": "C3", "name": "Long hike session", "weekday": 0, "modality": "incline_treadmill_or_trail", "zone": "Z2",
     "minutesByWeek": [45, 55, 65, 75, 80, 50],
     "settings": "Treadmill 10-15% at 4.5-5 km/h; you can break it up with 15-minute blocks on the stair climber. A real trail counts double for usefulness.",
     "notes": "Wear the shoes you will hike in. No pack in phase 1. Carry water and drink as you would on the trail."}
  ],
  "benchmark": {
    "name": "30-minute climb test",
    "protocol": "Treadmill at 12% incline and 5.0 km/h for 30 minutes after a 5-minute warm-up. Record average heart rate for minutes 10-30 and RPE at the end. Same shoes, same time of day, not the day after Lower.",
    "weeks": [3, 6],
    "interpretation": "A lower heart rate at the same work means a bigger aerobic engine. Expect 5-10 bpm lower by the end of phase 2."
  },
  "phases": [
    {"name": "Aerobic base", "from": "2026-12-21", "to": "2027-01-31", "weekly": "Mon and Wed 30-45 min Zone 2, Sun 45-80 min long session", "goal": "Build the aerobic base and toughen calves, shins and feet before any intensity."},
    {"name": "Build", "from": "2027-02-01", "to": "2027-03-28", "weekly": "Mon 45-50 min Zone 2, Wed stair climber intervals 4-6 x 4 min at RPE 7-8, Sun 80-110 min with a 5 then 8 kg pack", "goal": "Raise the ceiling with one interval session and add load to the long day."},
    {"name": "Hike-specific", "from": "2027-03-29", "to": "2027-06-27", "weekly": "Mon 50-60 min Zone 2, Wed 5 x 5 min climb intervals or a 30 min steady climb, Sun 2-3 h with an 8-10 kg pack; one outdoor hike with real descents every 3-4 weeks; two back-to-back Sun-Mon weekends in May and June", "goal": "Be able to hike 15 km with 1,000 m of climbing and descent, then do it again the next day."},
    {"name": "Taper and Dolomites", "from": "2027-06-28", "to": "2027-07-31", "weekly": "Last 10 days before you fly: cut time by about 40%, keep one short interval session", "goal": "Arrive fresh."},
    {"name": "Maintain for Uganda", "from": "2027-08-01", "to": "2027-09-10", "weekly": "One easy week after the Dolomites, then Mon Zone 2, Wed intervals, Sun 90-120 min", "goal": "Hold Dolomites fitness for the Bwindi gorilla trek: steep, muddy and unpredictable, 1-6 hours at 1,200-2,600 m."},
    {"name": "Patagonia and Peru build", "from": "2027-09-13", "to": "2027-10-31", "weekly": "Hike-specific structure again, long day up to 3-4 h with 10 kg, intervals kept for altitude", "goal": "Laguna de los Tres from El Chaltén: about 20-24 km return with 750-1,000 m of climbing, most of the last 400 m in the final kilometre. Then Cusco at 3,400 m."}
  ]
}
;
