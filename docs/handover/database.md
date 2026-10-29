# Database (Cloud Firestore)

Vitail stores its data in Google Firebase:

- **Firebase Authentication** keeps each user's email address and password (Google
  handles passwords; nobody at Vitail can see them).
- **Cloud Firestore** keeps everything else. The database is in the
  `australia-southeast2` (Melbourne) region (see [HANDOVER.md](../../HANDOVER.md), section 3).

The security rules that protect it are in [`firebase/firestore.rules`](../../firebase/firestore.rules).
[`firebase/README.md`](../../firebase/README.md) explains what each rule protects.

## How to access it

1. Go to <https://console.firebase.google.com> and sign in with a Google account that
   has access to the project **vitail-5ca42**.
2. Open the project, then **Firestore Database** (the data) or **Authentication** (the
   list of accounts).
3. **Who needs access:** the business owner should be an **Owner** of the project
   (so they can manage billing, people and settings). People who only review
   microchips and check-ins need less; see the
   [Before launch checklist](../../HANDOVER.md#before-launch-checklist), item "Reviewers".

No passwords or keys are stored in this repository. Access is given by adding a
person's Google account in the Firebase console (Project settings -> **Users and
permissions**). The project is currently owned by **Jeremy Chu (Product Owner)**. At
handover, Jeremy adds the client as an Owner, then removes himself and the rest of the
development team (see the [Before launch checklist](../../HANDOVER.md#before-launch-checklist), item d).

## Collections and fields

Paths use `{...}` for an ID. "App" means the field is written by the app; "Team"
means it's set by your team in the Firebase console.

### `users/{uid}`: one document per account

`uid` is the account's Firebase Authentication ID.

| Field | Type | Written by | Purpose |
|---|---|---|---|
| `name` | string | App (sign-up, Edit profile) | The person's name |
| `email` | string | App (sign-up) | Their sign-in email (a copy; the real one is in Authentication) |
| `createdAt` | timestamp | App (sign-up, server time) | When the account was created |
| `legalAcceptedVersion` | number | App (sign-up) | Which version of the Terms and Privacy Policy they agreed to (`LEGAL_VERSION`, currently 1) |
| `legalAcceptedAt` | timestamp | App (sign-up, server time) | When they agreed |
| `dog` | map | App (dog setup, Dog profile) | The dog's details (below) |
| `dogProfileComplete` | boolean | App (dog setup) | `true` once dog setup is finished; until then the app shows dog setup |
| `walkthroughSeen` | number | App | The app tour version they've seen, so it isn't shown again |
| `deleting` | boolean | App (Delete account) | Set to `true` at the start of account deletion; the account is then frozen |

`dog` map fields:

| Field | Type | Purpose |
|---|---|---|
| `name` | string | Dog's name |
| `breedId` | string | ID from the breed list (`mobile/src/data/breeds.json`), or `"other"` |
| `breedName` | string | Breed name shown in the app |
| `customBreedName` | string | Breed typed by the owner when "Other / not listed" is chosen |
| `isBrachycephalic` | boolean or null | Flat-faced, only asked for "Other" breeds (named breeds use the breed list) |
| `birthday` | string `YYYY-MM-DD` | The dog's birthday |
| `ageMonths` | number | Age in whole months, worked out from the birthday |
| `weightKg` | number | Weight in kg |
| `exerciseLevel` | string | Always `"moderate"` (see [WALK_GOAL.md](../../mobile/WALK_GOAL.md)) |

The dog's photo and the profile photo are kept **on the phone only**, not in Firestore.

### `users/{uid}/walkState/summary`: walking per day

| Field | Type | Purpose |
|---|---|---|
| `schemaVersion` | number | Format version (2) |
| `days` | map of `YYYY-MM-DD` -> `{ meters, walkingPoints, goal: { km, at } }` | Distance and walking points for each day, and the goal that applied |
| `totalWalkingPoints` | number | Sum of all `walkingPoints` |
| `goal` | map `{ km, at }` | The current daily goal |
| `tzOffsetMin` | number | The phone's time zone offset in minutes (600 for Melbourne in winter) |
| `updatedAt` | timestamp | Last change |

### `users/{uid}/walkState/wallet`: points totals

| Field | Type | Purpose |
|---|---|---|
| `awarded` | number | All bonus points earned (goal, streak, check-ins, vet, council) |
| `held` | number | Points on hold for claims not yet collected |
| `spent` | number | Points spent on collected rewards |
| `lastAward` | string | ID of the award that last changed `awarded` |
| `lastClaim` | string | ID of the claim that last changed `held` or `spent` |

Free points = `totalWalkingPoints` (summary) + `awarded` - `spent` - `held`.

### `users/{uid}/walks/{walkId}`: one record per finished walk

`walkId` is `walk:<start time in milliseconds>`.

| Field | Type | Purpose |
|---|---|---|
| `date` | string `YYYY-MM-DD` | Day of the walk |
| `startedAt`, `endedAt` | number (milliseconds) | Start and end time |
| `seconds` | number | Active time |
| `meters` | number | Distance |
| `steps` | number | Steps from the phone's step counter (0 if not available) |
| `tzOffsetMin` | number | Time zone offset |

The walk's route is **not** saved (see "What isn't finished" in the [README](../../README.md#what-isnt-finished)).

### `users/{uid}/awards/{awardId}`: one record per bonus

| Field | Type | Purpose |
|---|---|---|
| `type` | string | `daily_goal`, `streak_7`, `streak_30`, `venue_checkin`, `vet_check` or `council_registration` |
| `points` | number | 20, 20, 100, 12, 200 or 300 respectively |
| `date` | string `YYYY-MM-DD` | Day it counts towards |
| `at` | timestamp | Server time it was added |
| `tzOffsetMin` | number | Time zone offset |
| `venueId` | string | Place checked in at (`venue_checkin` only) |
| `checkinId` | string | The approved check-in (`vet_check`, `council_registration`) |
| `cycleId` | string | The registration number (`council_registration`) |

Award IDs are fixed so each can only exist once: `goal:<date>`, `streak:7`,
`streak:30`, `venue:<date>`, `checkin:<checkinId>`.

### `users/{uid}/claims/{claimId}`: reward claims

`claimId` is the claim's reference code (`VT` + 12 letters/digits).

| Field | Type | Purpose |
|---|---|---|
| `claimId` | string | Same as the document ID |
| `cafeId`, `cafeName` | string | The venue |
| `rewardId`, `rewardName` | string | The reward |
| `points` | number | Price paid |
| `status` | string | `ready` (claimed, not yet collected), `collected` or `cancelled` |
| `held` | boolean | `true`: points are held until collected or cancelled |
| `createdAt` | timestamp | When claimed |
| `collectedAt` / `cancelledAt` | timestamp | When swiped as collected, or cancelled |

### `users/{uid}/checkins/{checkinId}`: vet and council check-ins

`checkinId` is the check-in's code (`VC...` vet, `CR...` council, 12 letters/digits after the prefix).

| Field | Type | Written by | Purpose |
|---|---|---|---|
| `type` | string | App | `vet_check` or `council_registration` |
| `code` | string | App | Same as the document ID |
| `reference` | string | App | The number the owner typed (3-40 characters: letters, digits, spaces, `/` and `-`) |
| `status` | string | App sets `pending`; Team sets `approved` or `rejected` | Review status |
| `submittedAt` | timestamp | App | When sent |
| `tzOffsetMin` | number | App | Time zone offset |
| `reviewNote` | string | Team (optional) | A short reason, shown to the owner in History |
| `reviewedAt` | timestamp | Team (optional) | Review date, shown to the owner in History |

### `users/{uid}/visits/{placeId}`: arrivals at check-in places

| Field | Type | Purpose |
|---|---|---|
| `startedAt` | timestamp (server time) | When the owner arrived at the place, used to time the check-in |

### `users/{uid}/verification/microchip`: the dog's microchip ID

| Field | Type | Written by | Purpose |
|---|---|---|---|
| `number` | string (15 digits) | App | The microchip ID |
| `status` | string | App sets `pending`; Team sets `verified` or `rejected` | Rewards unlock only when `verified` |
| `submittedAt` | timestamp | App | When sent |
| `reviewNote` | string | Team (optional) | Shown to the owner |

### `users/{uid}/walkState/points` and `walkState/claims` (old)

Lists from app versions before the current rules. Read-only; they can be ignored.

### `cafes/{cafeId}`: partner venues (cafes and restaurants)

Shared by all accounts. Edited by your team only. Fields are listed in
[firebase/README.md](../../firebase/README.md#partner-venues-cafes-and-restaurants) and
explained step by step in the [admin manual](admin-manual.md#b-cafes).

`rewards` is a map inside each venue: reward ID -> `{ name, points, description, imageUrl, order }`.

### `places/{placeId}`: dog parks and dog beaches

Shared by all accounts. Edited by your team only. Fields:
[firebase/README.md](../../firebase/README.md#check-in-places-dog-parks-restaurants-cafes) and
the [admin manual](admin-manual.md#a-dog-parks).

### `codes/{code}`: reference codes

One document per claim (`VT...`) or check-in (`VC...`, `CR...`) code, so a code is never used twice.

| Field | Type | Purpose |
|---|---|---|
| `kind` | string | `claim` or `checkin` |
| `uid` | string | The account it belongs to |
| `createdAt` | timestamp | When it was created |

### `microchips/{number}`: microchip IDs in use

One document per 15-digit microchip ID, so the same chip can't be used by two accounts.

| Field | Type | Purpose |
|---|---|---|
| `uid` | string | The account using this microchip ID |
| `createdAt` | timestamp | When it was added |

## Diagram

```mermaid
erDiagram
    USER ||--o| WALK_SUMMARY : "walkState/summary"
    USER ||--o| WALLET : "walkState/wallet"
    USER ||--o{ WALK : "walks"
    USER ||--o{ AWARD : "awards"
    USER ||--o{ CLAIM : "claims"
    USER ||--o{ CHECKIN : "checkins"
    USER ||--o{ VISIT : "visits"
    USER ||--o| MICROCHIP_VERIFICATION : "verification/microchip"
    USER ||--o{ CODE : "owns (uid)"
    USER ||--o| MICROCHIP_REGISTRY : "owns (uid)"
    CAFE ||--o{ REWARD : "rewards map"
    CLAIM }o--|| CAFE : "cafeId"
    CLAIM }o--|| REWARD : "rewardId"
    CLAIM ||--|| CODE : "claimId = code"
    CHECKIN ||--|| CODE : "checkinId = code"
    AWARD }o--o| CHECKIN : "checkinId"
    AWARD }o--o| PLACE : "venueId (dog park)"
    AWARD }o--o| CAFE : "venueId (cafe or restaurant)"
    VISIT }o--o| PLACE : "placeId"
    VISIT }o--o| CAFE : "placeId"
    PLACE }o--o| CAFE : "venueId (optional)"

    USER {
        string uid PK
        string name
        string email
        timestamp createdAt
        int legalAcceptedVersion
        timestamp legalAcceptedAt
        map dog
        bool dogProfileComplete
        int walkthroughSeen
        bool deleting
    }
    WALK_SUMMARY {
        int schemaVersion
        map days
        int totalWalkingPoints
        map goal
        int tzOffsetMin
        timestamp updatedAt
    }
    WALLET {
        int awarded
        int held
        int spent
        string lastAward
        string lastClaim
    }
    WALK {
        string walkId PK
        string date
        int startedAt
        int endedAt
        int seconds
        number meters
        int steps
        int tzOffsetMin
    }
    AWARD {
        string awardId PK
        string type
        int points
        string date
        timestamp at
        string venueId FK
        string checkinId FK
        string cycleId
    }
    CLAIM {
        string claimId PK
        string cafeId FK
        string cafeName
        string rewardId FK
        string rewardName
        int points
        string status
        bool held
        timestamp createdAt
        timestamp collectedAt
        timestamp cancelledAt
    }
    CHECKIN {
        string checkinId PK
        string type
        string code
        string reference
        string status
        timestamp submittedAt
        string reviewNote
        timestamp reviewedAt
    }
    VISIT {
        string placeId PK
        timestamp startedAt
    }
    MICROCHIP_VERIFICATION {
        string number
        string status
        timestamp submittedAt
        string reviewNote
    }
    CODE {
        string code PK
        string kind
        string uid FK
        timestamp createdAt
    }
    MICROCHIP_REGISTRY {
        string number PK
        string uid FK
        timestamp createdAt
    }
    CAFE {
        string cafeId PK
        string name
        string type
        string address
        number latitude
        number longitude
        map hours
        string imageUrl
        map rewards
        bool active
    }
    REWARD {
        string rewardId PK
        string name
        int points
        string description
        string imageUrl
        int order
    }
    PLACE {
        string placeId PK
        string name
        string type
        string label
        number latitude
        number longitude
        int radius
        map hours
        bool alwaysOpen
        string venueId FK
        bool active
    }
```

`REWARD` isn't a separate collection: rewards are a map inside each `cafes` document.

## Which rules protect each collection

| Collection | Who can read | Who can write (app) | Main checks |
|---|---|---|---|
| `users/{uid}` | The account itself | The account itself | Frozen once `deleting` is `true` |
| `walkState/summary` | The account | The account | Only today and the 2 days before (server clock); each day's points = 8 per km rounded down, max 40; a day can't exceed 60 km; the total must add up |
| `walkState/wallet` | The account | The account | Changes only together with a matching award or claim; spent + held can't exceed earned |
| `walks` | The account | The account (add only) | Recent (within 3 days), sensible values; can't be edited |
| `awards` | The account | The account (add only) | Fixed IDs and amounts; vet/council only for an `approved` check-in; place check-in only after the minimum stay at that place (server clock) |
| `claims` | The account | The account | Must match an active venue's reward, name and price; microchip must be `verified`; collected or cancelled only once |
| `checkins` | The account | The account (add only, as `pending`) | Valid code and reference; the owner can't approve their own |
| `visits` | The account | The account | Server time only, for an existing place |
| `verification/microchip` | The account | The account (as `pending`) | 15 digits; can't change once `verified` |
| `codes` | The owner of the code | The account (add only) | A code can only be created once |
| `microchips` | The owner | The account | One account per microchip ID |
| `cafes`, `places` | Anyone | Nobody (team only, in the console) | - |

The Firebase console isn't bound by these rules, so your team can edit anything there.

**Not checked by the rules (only by the app and your review):** the yearly limits on
vet check-ups (2 a year, 60 days apart) and council registration (once a year). Your
team should reject obvious repeats when reviewing. The rules also can't tell whether
a GPS reading is real.

## Real data and test data

| Data | Real or test | Where it comes from |
|---|---|---|
| 10 dog parks and dog beaches (`places`) | **Real** Melbourne places | `mobile/src/data/places.json`, loaded with `firebase/seed-venues.mjs` |
| 16 cafes and restaurants (`cafes`) named "... (Mock Data)" | **Placeholders** near the University of Melbourne | `mobile/src/data/cafes.json`, loaded with `firebase/seed-venues.mjs` |
| 288 dog breeds | Real (AKC data, with some estimates) | `mobile/src/data/breeds.json`, inside the app (not in Firestore) |
| `users` and everything under it | Real accounts. The development team's test accounts have already been deleted, so there are no test accounts left to delete | Created by the app |

The app also contains a copy of the venue and place lists, shown only until the
live list has loaded from Firestore.

### Removing or replacing the "(Mock Data)" venues

- **In the console (no developer needed):** follow the [admin manual](admin-manual.md#removing-the-mock-data-placeholders).
- **With the seed script (developer):** edit `mobile/src/data/cafes.json`, then from
  `firebase/` run `node seed-venues.mjs --key <service-account-key.json> --only cafes --prune`.
  `--prune` removes venues no longer in the file. The key comes from Firebase console ->
  Project settings -> Service accounts -> Generate new private key; keep it private and
  delete it afterwards.

Also update the app's built-in copy (`mobile/src/data/cafes.json`) through a pull
request, so the placeholders don't flash up while the live list loads.
