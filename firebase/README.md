# Firestore security rules

`firestore.rules` is the source of truth for the rules running on the Firebase
project. They stop the main ways of cheating on points, on Google's servers,
without needing paid Cloud Functions:

- **Walks** (`users/{uid}/walkState/summary`): only today and the 2 days before
  can change, worked out from the **server's** clock, so changing the phone's
  date can't add walks to past days. Each day's points must match its distance
  (8 per km, max 40), a day can't exceed 60 km, and the total must add up.
- **Awards** (`users/{uid}/awards/{id}`): one record per award with a fixed ID
  (`goal:<date>`, `streak:7`, `streak:30`), a fixed amount (20 / 20 / 100) and
  the server's timestamp, so they can't be duplicated, inflated or back-dated.
  Vet check (+200) and council registration (+300) points are only allowed for a
  check-in the team has approved (`checkin:<checkinId>`, once each). Place
  check-ins (+12, `venue:<date>`, one a day) need an arrival at that place
  recorded at least its minimum stay earlier (see Check-in places below).
- **Check-ins** (`users/{uid}/checkins/{code}`): vet check-up and council
  registration requests. Each has its own code (`VC…` vet, `CR…` council) and
  the `reference` number the owner typed. The app can only create them as
  `pending`; owners can't change or delete them.
- **Microchip** (`users/{uid}/verification/microchip`): the dog's 15-digit
  microchip ID. The app can only save it as `pending`; until it's confirmed the
  owner can send a new one, and once `verified` it's locked. `microchips/{id}`
  links each ID to one account, so the same chip can't be used twice.
  **Reward claims are refused until the microchip is `verified`.**
- **Reference codes** (`codes/{code}`): every reward claim (`VT…`) and check-in
  code is registered here with the owner's `uid` and `kind`, in the same write
  as the claim or check-in. A code that already exists can't be registered
  again, so each code identifies exactly one claim or check-in across all
  users. Walks don't have codes.
- **Venues** (`cafes/{cafeId}`): the partner venues and their rewards, the
  same list for every account. Anyone can read them, even before signing in; only the team
  can change them, in the console or with `seed-venues.mjs`.
- **Check-in places** (`places/{placeId}`) and **arrivals**
  (`users/{uid}/visits/{placeId}`): anyone can read the places; only the team
  can change them. An arrival can only be saved with the server's time, so the
  phone's clock can't shorten the stay.
- **Claims** (`users/{uid}/claims/{claimId}`): the reward, its price and the
  names must match an active venue in `cafes/`, and the balance can't go below zero. Collecting can only change a claim
  from `ready` to `collected`, once. Claims can't be deleted.
- **Wallet** (`users/{uid}/walkState/wallet`): running totals of points awarded
  and spent. They only change together with the award or claim they're for.

What the rules **can't** check is whether the GPS distance itself is real
(e.g. a location-spoofing app). That needs a server or Firebase App Check.

## Reviewing check-ins (vet and council points)

Owners claim vet check-up and council registration points from **Home → Check
in** by entering the reference number from their vet or council. Each one is
saved as `users/{uid}/checkins/{checkinId}` with `status: "pending"`. To review:

1. Firebase console → **Firestore Database → Data** → `users` → the user →
   `checkins`. Pending ones have `status` = `pending`; `type` is `vet_check` or
   `council_registration`, `code` is the check-in's code and `reference` is the
   number they entered. Given only a code (e.g. from a user), open
   `codes/{code}` to see which user (`uid`) it belongs to.

   Reward claims work the same way: a claim code (`VT…`) from a cafe can be
   looked up in `codes/{code}`, then found under `users/{uid}/claims/{code}`.
2. Check the reference with the vet clinic or council.
3. Edit the `status` field to `approved` (or `rejected`). Optionally add a
   string field `reviewNote` with a short reason, and a timestamp field
   `reviewedAt` with today's date; the owner sees both in History (without
   `reviewedAt`, History shows when the app added the points as the approval date).
4. That's it. Next time the owner opens the app it adds the points (+200 or
   +300) and shows them in History → Check-ins. The rules only allow this for an
   approved check-in, once.

Yearly limits (vet: twice a year, 60 days apart; council: once a year) are
checked by the app before a check-in can be sent; reviewers should still reject
obvious repeats.

## Confirming microchip IDs (unlocks rewards)

Owners add their dog's 15-digit microchip ID when signing up (optional) or later
in **Dog Profile**. It's saved as `users/{uid}/verification/microchip` with
`status: "pending"`. Rewards stay locked until it's confirmed. To review:

1. Firebase console → **Firestore Database → Data** → `users` → the user →
   `verification` → `microchip`. `number` is the microchip ID they entered.
2. Check it, e.g. against a pet registry or the council registration.
3. Set `status` to `verified` (rewards unlock straight away) or `rejected`.
   Optionally add a string field `reviewNote`; the owner sees it.

Once `verified` the owner can't change it. If an owner needs a confirmed ID
changed, edit or delete the record in the console (and its `microchips/{id}`).

## Partner venues (cafes and restaurants)

The Rewards screen lists the venues in the `cafes` collection, nearest first
(open ones at the top), and each opens its own page with its rewards. Every
account sees the same list, and changes show in the app straight away.

**First time:** load the starting list from `mobile/src/data/cafes.json`:

1. Firebase console → Project settings → **Service accounts** → **Generate new
   private key**. It's free. Save it outside the project, or name it
   `something-service-account.json` (ignored by git). Never commit it.
2. `cd firebase && npm install && node seed-venues.mjs --key <path-to-key>.json`
   (loads the venues and the check-in places; `--only cafes` or `--only places` for one)

Running it again only adds venues that aren't there yet; `--overwrite` replaces
them all with the file's version (undoing console edits).

**Editing:** Firestore Database → Data → `cafes` → a venue. Fields:

| Field | Example |
|---|---|
| `name` | `"Cafe1 (Mock Data)"` |
| `type` | `"cafe"` or `"restaurant"` (sets the icon shown until there's a photo) |
| `description` | `"Dog-friendly cafe with outdoor seating."` |
| `address` | `"Union House, University of Melbourne, Parkville VIC 3010"` |
| `latitude`, `longitude` (numbers) | `-37.7983`, `144.961`: claims must be within 150 m |
| `imageUrl` | An `https://` link to a photo (shown at the top and as the list preview), or `null` |
| `phone` (optional) | `"03 9000 0000"` |
| `hours` | `mon` … `sun`, each `{ open: "07:00", close: "16:00" }` (24-hour) or `null` for closed |
| `rewards` | A map: reward ID → `{ name, points, description, imageUrl, order }` |
| `active` | `false` hides the venue and stops new claims there |

Reward `points` must be a whole number (an integer in the console). Claims are
checked against the price and name saved here, so a change applies to the next
claim. Photos have to be links to images hosted elsewhere: Firebase Storage
uploads need the paid plan.

## Check-in places (dog parks, restaurants, cafes)

**Check in** (from Home) lists the places in the `places` collection, open ones
first, then nearest (10 at a time). As soon as the app sees the user inside a
place's area (while Vitail is open on any screen, or during a walk) it starts a
timer; after the minimum stay they can check in for +12 pts (one check-in a day
across all places):

| Type (`type`) | Minimum stay | Area |
|---|---|---|
| `dog_park` | 5 min | The park's own `radius` (parks vary in size; 150 m if not set) |
| `cafe` | 10 min | 80 m |
| `restaurant` | 20 min | 80 m |

The arrival is saved in `users/{uid}/visits/{placeId}` with the server's time,
and the rules only accept the check-in once the stay has passed by that clock.
The times are in `firestore.rules` (placeAwardOk) and
`mobile/src/services/places.js` (PLACE_TYPES); change both together.

**Loading:** `seed-venues.mjs` (see Partner venues above) also loads the dog
parks and dog beaches in `mobile/src/data/places.json` (real places around
Melbourne). With the `cafes` already loaded:
`node seed-venues.mjs --key <key>.json --only places`. Add `--prune` to also
remove places that are no longer in the file.

**Radius for each park:** worked out from the park's outline in OpenStreetMap.
The circle reaches the park's furthest edge, but for long, thin parks it's
capped at 1.6 × the radius of a circle with the park's area, so it doesn't take
in streets well beyond the park. Dog beaches span the beach's length.

**Editing:** Firestore Database → Data → `places` → a place:

| Field | Example |
|---|---|
| `name` | `"Footscray Park"` |
| `label` (optional) | Shown instead of "Dog park", e.g. `"Dog beach"` |
| `type` | `"dog_park"`, `"restaurant"` or `"cafe"` |
| `address`, `description` | Shown on the list |
| `latitude`, `longitude` (numbers) | The centre of the place |
| `radius` (number, metres) | Dog parks only: how far from the centre counts as in the park (20-1000). Restaurants and cafes always use 80 m |
| `hours` | Same as venues: `mon` … `sun`, `{ open, close }` or `null`; check-ins only while open |
| `alwaysOpen` | `true` for a restaurant or cafe that never closes. Dog parks are open all the time unless `hours` is set (e.g. a gated park) |
| `venueId` (optional) | The partner venue in `cafes` whose rewards to show on this place's page. Not needed when both have the same ID (like the mock restaurants). Dog parks never show rewards |
| `active` | `false` hides the place and stops check-ins there |

## Publishing changes

Once the `FIREBASE_SERVICE_ACCOUNT` secret is set (see HANDOVER.md section 8),
a change to `firestore.rules` merged into `main` is published automatically,
after the tests pass (`.github/workflows/deploy.yml`). To publish by hand:

1. Run the tests (below).
2. Firebase console → **Firestore Database → Rules** → paste the whole file → **Publish**.

Reward prices aren't in the rules: claims are checked against each venue's
rewards in `cafes/` (`cafeRewardOk`), so a price changed in the console applies
straight away.

## Testing

Needs Java 11+ (`java -version`). Runs on a local emulator, not the real project.

```bash
cd firebase
npm install
npm test
```
