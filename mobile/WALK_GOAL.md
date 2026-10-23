# Suggested daily walk goal

How Vitail suggests a daily walking goal for each dog.

**This is the official rule.** It replaces the earlier October proposal.

| File                             | What's in it        |
| -------------------------------- | ------------------- |
| `src/services/walkGoalConfig.js` | All the numbers     |
| `src/services/walkGoal.js`       | The formula         |
| `tests/walkGoal.test.mjs`        | Tests that check it |

To change a number, edit `walkGoalConfig.js`, update this page, and run `npm test`.

The suggestion is shown during dog setup, and as "Suggested" on the goal slider on
Home. The owner can set any goal from the slider's minimum up to 5 km. Points for
walking and for meeting the goal are separate rules (see [POINTS_RULES.md](POINTS_RULES.md)).
The app shows the suggestion as a guideline, not veterinary advice.

## What it uses

| Input                           | Where it comes from                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Size class**                  | The breed's size in `src/data/breeds.json` (see [Size class](#size-class)), or the dog's weight for "Other / not listed" |
| **Energy rating (1–5)**         | The breed's `energy` in `breeds.json`. "Other / not listed": 3                                                           |
| **Flat-faced (brachycephalic)** | The breed's `brachycephalic` in `breeds.json`. "Other / not listed": the owner's answer in dog setup                     |
| **Age**                         | Worked out from the dog's birthday                                                                                       |
| **Exercise level**              | Always **moderate** (factor 1.0). The formula supports low and high, but the app has no setting for them                 |
| **Today's date**                | Only decides whether the summer note is shown                                                                            |

Owners don't choose the size, energy or exercise level: they come from the breed.

## Size class

| `breeds.json` size | Size class |
| ------------------ | ---------- |
| toy                | small      |
| small              | small      |
| medium             | medium     |
| large              | large      |
| giant              | large      |

For "Other / not listed" (or a breed that can't be found):

| Weight                 | Size class |
| ---------------------- | ---------- |
| Under 10 kg            | small      |
| 10 kg to under 25 kg   | medium     |
| 25 kg or more          | large      |
| No breed and no weight | medium     |

## Life stage

| Stage      | Age                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------- |
| **Puppy**  | under 12 months                                                                          |
| **Senior** | small dogs from 10 years (120 months), medium from 8 years (96), large from 7 years (84) |
| **Adult**  | everything in between                                                                    |

## The calculation, in order

The steps always run in this order.

**1. Adult minutes per day.**
`base minutes for the size × energy factor × exercise factor`

|                            |                               |
| -------------------------- | ----------------------------- |
| Base minutes               | small 50, medium 55, large 60 |
| Energy factor (rating 1–5) | 0.6, 0.8, 1.0, 1.25, 1.5      |
| Exercise factor            | 1.0 (always moderate)         |

**2. Keep it within the band for the energy rating.**

| Energy rating | Band (minutes per day) |
| ------------- | ---------------------- |
| 1             | 20–30                  |
| 2             | 30–45                  |
| 3             | 45–60                  |
| 4             | 60–90                  |
| 5             | 90–120                 |

The band applies to the **adult** figure, _before_ the age and flat-face
adjustments. So a senior or flat-faced dog can end up below its band, as intended,
because they're meant to walk less.

**3. Adjust for age and face shape.**

- **Adult:** × 1.0.
- **Senior:** × 0.7.
- **Flat-faced:** × 0.7, on top of the senior factor if both apply.
- **Puppy:** see [Puppies](#puppies) instead.

**4. Round the minutes down to a multiple of 5, with a minimum of 10.**

**5. Turn minutes into kilometres.**

- **Walking pace:** small 3 km/h, medium 4 km/h, large 5 km/h. Flat-faced dogs are capped at 3 km/h.
- **km = minutes ÷ 60 × pace,** rounded **down** to the nearest 0.5 km, with a minimum of 0.5 km.

**6. Cap at 5 km.** If the distance is over 5 km, it becomes 5 km and the minutes
are recalculated at that pace. The dog also gets the note "add play, fetch or
training on top of the walk".

## Puppies

- **Per walk:** 5 minutes for each month of age, with a minimum of 10 minutes (under 3 months) and a maximum of 60.
- **Per day:** 2 walks, × 0.7 if flat-faced.
- **The suggestion is the daily total** (both walks added together), shown as "split across the day".
- **Cap:** the daily total is never more than the adult daily figure for the same dog (steps 1–3 as an adult, including the flat-faced factor). From about 6 months old, this cap usually decides the result.
- **The rest:** steps 4–6 then apply as usual.
- **The goal slider:** for puppies it only goes a little above the suggestion (about 1 km higher), instead of up to 5 km.

## Notes shown with the suggestion

| When                       | Note                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Puppy                      | Puppy joints are still developing: keep walks short and split across the day                |
| Senior                     | Senior dogs can tire faster: watch for stiffness and shorten the walk if needed             |
| Flat-faced                 | Flat-faced breeds overheat easily: avoid hot, humid walks and watch for heavy panting       |
| Capped at 5 km             | Active breed: add play, fetch or training on top of the walk                                |
| "Other / not listed" breed | General suggestion based on your dog's weight and age                                       |
| **December to February**   | **It's summer: walk early in the morning or in the evening, and shorten walks on hot days** |

The notes appear under the slider in dog setup and when changing the goal on Home.

**Summer:** in December, January and February (by the phone's date) the suggestion
adds the summer note. The suggested distance itself doesn't change. Hot days are
also covered by the **heat warning** notification (Settings), which alerts the owner
when the forecast is 30 °C or more.

## Goal slider range

| End         | Value                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| **Minimum** | About 10 minutes of walking at the dog's own pace, rounded down to 0.5 km, and never more than the suggestion |
| **Maximum** | 5 km. Puppies: about 1 km above the suggestion                                                                |

## Energy level on Dog profile

The "Calculated" card shows the breed's energy rating as a label and a bar:

| Energy rating | Label    | Bar filled                                |
| ------------- | -------- | ----------------------------------------- |
| 1             | Low      | 5% (a small minimum, so it's never empty) |
| 2             | Low      | 25%                                       |
| 3             | Moderate | 50%                                       |
| 4             | High     | 75%                                       |
| 5             | High     | 100%                                      |

It also shows "Brachycephalic breed: Yes/No" and the size class.

## Worked examples

All adults are at moderate exercise, outside summer (so there's no summer note).

| Dog                     | Size, energy, flat-faced | Working                                                                                       | Suggestion                            |
| ----------------------- | ------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------- |
| Cavoodle, 5 years       | small, 4, no             | 50 × 1.25 = 62.5 (in the 60–90 band) → 60 min at 3 km/h                                       | **3 km**                              |
| Labrador, 3 years       | large, 5, no             | 60 × 1.5 = 90 (in the band) → 90 min at 5 km/h = 7.5 km → capped                              | **5 km** (60 min), "add play" note    |
| Border Collie, 3 years  | medium, 5, no            | 55 × 1.5 = 82.5 → raised to 90 → 6 km → capped                                                | **5 km** (75 min), "add play" note    |
| Pug, 11 years           | small, 3, yes            | 50 × 1.0 = 50 (in the 45–60 band) → senior × 0.7 → flat-faced × 0.7 = 24.5 → 20 min at 3 km/h | **1 km**, senior and flat-faced notes |
| Labrador, 4 months      | large, 5, no             | puppy: 20 min × 2 = 40; adult cap 90 → 40 min at 5 km/h = 3.33                                | **3 km**, puppy note                  |
| "Other", 30 kg, 2 years | large (by weight), 3, no | 60 × 1.0 = 60 → 60 min at 5 km/h                                                              | **5 km**, "general suggestion" note   |

## Decisions recorded

- **Which rule:** this formula is the official one and replaces the earlier October proposal.
- **Order:** the energy band applies to the adult minutes, before the senior and flat-faced factors.
- **Puppies:** the per-walk minutes are doubled for two walks a day. That daily total is the suggestion, capped at the adult daily figure.
- **Exercise level:** always moderate. Owners can't choose it, so the energy band can't cancel out their choice. If an exercise-level setting is added later, apply its factor after the band so each level makes a difference.
- **Summer:** advice only (the December to February note plus the 30 °C heat warning). The suggested distance isn't reduced.
