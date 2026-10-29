# Key algorithms

How Vitail works out points, goals and check-ins, with the numbers from the code.
Each section names the file to change. Points values exist in **two** places, the
app (`mobile/src/services/pointsRules.js`) and the security rules
(`firebase/firestore.rules`), and they must always match (see
[admin manual, section k](admin-manual.md#k-points-values-and-limits)).

More detail: [POINTS_RULES.md](../../mobile/POINTS_RULES.md),
[WALK_GOAL.md](../../mobile/WALK_GOAL.md) and [MAP_WALK_SETUP.md](../../mobile/MAP_WALK_SETUP.md).

## Points for walking

- **8 points per km**, rounded down: 1 point per 125 m (`walkingPoints` in `services/walkMath.js`).
- Counted for the **whole day**, across all walks: metres left over from one walk count towards the next point on the next walk that day.
- **Maximum 40 points a day** (5 km, `DAILY_CAP_METERS = 5000`). Walking beyond 5 km is still recorded but earns no more points.
- The day starts again at midnight on the phone's clock; the security rules only accept changes to today and the 2 days before (server clock).

## Daily cap

- Walking + daily goal + place check-in points are capped at **72 a day** (`DAILY_ACTIVITY_CAP` in `services/pointsRules.js`): 40 + 20 + 12.
- Streak, vet and council bonuses are **on top** of the cap.
- Each part has its own server-side limit (40, one goal award, one check-in), so the 72 total can't be exceeded.

## Daily goal bonus

- **+20 points**, once per day (award ID `goal:<date>`).
- Default goal **4 km** (`DEFAULT_GOAL_KM`); dog setup suggests a goal for the dog (below).
- Once met, the goal is locked until the next day.

## Streaks

- The streak is the number of days in a row the daily goal was met (`services/walkMath.js`), counting today, or ending yesterday while today is still open.
- **+20 at 7 days** and **+100 at 30 days**, each **once per account** (`STREAK_BONUSES`, award IDs `streak:7`, `streak:30`).
- A broken streak doesn't use up a bonus that hasn't been earned yet.

## Suggested daily walk goal

From the dog's breed size, breed energy (1-5), age and flat face. Full formula and
worked examples: [WALK_GOAL.md](../../mobile/WALK_GOAL.md). Summary:

1. Adult minutes = base minutes for the size (small 50, medium 55, large 60) x energy factor (0.6, 0.8, 1.0, 1.25, 1.5).
2. Kept within a band for the energy rating (20-30, 30-45, 45-60, 60-90, 90-120 minutes).
3. Senior x 0.7; flat-faced x 0.7. Puppies (under 12 months): 5 minutes per month per walk (10-60), 2 walks, capped at the adult figure.
4. Minutes rounded down to 5 (minimum 10), then km = minutes / 60 x pace (small 3, medium 4, large 5 km/h; flat-faced at most 3), rounded down to 0.5 km, between 0.5 and 5 km.
5. Notes for puppies, seniors, flat-faced dogs, very active breeds, "Other" breeds, and December-February (summer).

Files: `services/walkGoal.js`, `services/walkGoalConfig.js` (all the numbers).

## GPS filtering (walk distance)

In `services/walkMath.js`:

- A reading is used only if its accuracy is **30 m or better** and it's less than 30 seconds old (`validFix`).
- A step between readings is ignored if more than 30 seconds apart, on different days, or faster than **3.5 m/s** (a GPS jump).
- If the phone reports a speed under 0.3 m/s (standing still), the step is ignored; otherwise steps under 1.2 m are ignored as jitter.
- A walk only starts once there's an accurate reading.

## Auto-ending walks at vehicle speed

- A walk ends automatically when **2 accurate readings in a row** (`AUTO_END_READINGS`) are faster than **25 km/h** (`AUTO_END_KMH`), e.g. in a car or on a bike.
- The walk is saved up to that point, and the app shows "Walk terminated" (and a notification if the app is in the background).

## Place check-ins (geofencing)

In `services/places.js`, `services/placeCheckinTracker.js` and the rules:

| Place type | Minimum stay | Area (geofence) |
|---|---|---|
| Dog park or dog beach (`dog_park`) | 5 minutes | The park's own `radius` (150 m if not set) |
| Cafe (`cafe`) | 10 minutes | 80 m |
| Restaurant (`restaurant`) | 20 minutes | 80 m |

- **+12 points**, **one check-in a day** across all places (award ID `venue:<date>`).
- When the phone is inside a place's area, the app records the arrival in `users/{uid}/visits/{placeId}` with the **server's time**, so changing the phone's clock doesn't help.
- GPS readings less accurate than **60 m** are ignored (`GEOFENCE_MAX_ACCURACY_M`).
- A gap of **30 minutes** or more between readings restarts the timer (`VISIT_GAP_MS`).
- The place must be open (opening hours) and `active`.
- In the background (with location "All the time"), the timer keeps running for up to **2 hours** (`BACKGROUND_LIMIT_MS`).

## Vet and council reference check-ins

In `services/vetCouncilCheckins.js`:

- The owner types the reference number from their vet invoice or council registration (3-40 characters).
- It's saved as `pending` with its own code (`VC...` vet, `CR...` council).
- Your team checks it and sets it to `approved` or `rejected` in the Firebase console.
- Once approved, the app adds **+200** (vet check-up) or **+300** (council registration), once per check-in.
- **Limits:** vet check-ups at most **2 a year, at least 60 days apart**; council registration **once a year** and once per registration number. Only one of each type can wait for review at a time.
- The Check in page shows when the next one can be claimed ("Claim again in ...").
- These yearly limits are checked by the app, not by the security rules; reviewers should reject obvious repeats.

## Microchip verification

- The owner enters the dog's **15-digit** microchip ID (dog setup or Dog profile). It's saved as `pending`.
- Your team checks it and sets `verified` or `rejected`. **Rewards can only be claimed once it's `verified`** (checked by the rules).
- Each microchip ID can belong to only one account (`microchips/{number}`).
- Until verified, the owner can replace or remove it; once verified it's locked.

## Reward claims and swipe to collect

- Claims are only possible within **150 m** of the venue (`CLAIM_RADIUS_M`), with a GPS reading accurate to **100 m** or better (`MAX_ACCURACY_M`).
- The owner needs enough **free** points (earned - spent - held). Otherwise the reward shows "Need X more pts".
- Claiming puts the points **on hold** and creates a reference code: `VT` + 12 characters (`services/referenceCodes.js`).
- At the counter, staff check the code; the owner **swipes to collect**, which spends the held points. Cancelling releases them.
- A claim can be collected or cancelled **once**. The price and reward name must match the venue's current entry in Firestore.

## Offline saving and sync

- Walks are saved **on the phone first** (`hooks/useWalkStorage.js`), then uploaded.
- Firestore keeps writes made offline and sends them when the connection returns (`hooks/useCloudLedger.js`).
- Recording a walk doesn't need internet (GPS works offline); the map background needs internet.

## Data from outside systems

| Source | What it provides | Where |
|---|---|---|
| **OpenFreeMap** (OpenStreetMap data) | Map tiles and style, `https://tiles.openfreemap.org/styles/liberty` | `services/mapStyle.js`, shown with MapLibre |
| **Open-Meteo** | 7-day hourly and daily maximum temperatures for heat warnings (`https://api.open-meteo.com/v1/forecast`), cached for 3 hours | `services/weather.js` |
| **Breed dataset** | 288 breeds with size, energy (1-5), flat-faced flag and weights; sources "AKC" and "estimate" | `mobile/src/data/breeds.json` (bundled in the app) |
| **Google Maps** | "Get directions" link only | `services/links.js` |

## Notifications and heat warnings

In `services/notifications.js` (local notifications on the phone, no server):

- **Walk reminder** at the chosen time (default 5:30 pm), skipped if the dog has already walked 100 m that day.
- **Hot-weather reminder:** if heat warnings are on and the forecast for that hour is **28 °C or more**, the reminder warns about hot pavement instead.
- **Streak alert** at the chosen time (default 7:30 pm), only when the streak is at least **2 days** and no walk has been logged today.
- **Heat warning** at **7 am** on days forecast to reach **30 °C or more** (daily maximum).
- Android may deliver scheduled notifications a little late (up to about an hour for ones scheduled far ahead).
