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
  check-in the team has approved (`checkin:<checkinId>`, once each). Venue
  check-ins can't be created by the app until there's a trusted way to verify them.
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
  same list for every account. Anyone can read them (guests too); only the team
  can change them, in the console or with `seed-cafes.mjs`.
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
   string field `reviewNote` with a short reason; the owner sees it in History.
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

## Partner venues (cafes)

The Rewards screen lists the venues in the `cafes` collection, nearest first
(open ones at the top), and each opens its own page with its rewards. Every
account sees the same list, and changes show in the app straight away.

**First time:** load the starting list from `mobile/src/data/cafes.json`:

1. Firebase console → Project settings → **Service accounts** → **Generate new
   private key**. It's free. Save it outside the project, or name it
   `something-service-account.json` (ignored by git). Never commit it.
2. `cd firebase && npm install && node seed-cafes.mjs --key <path-to-key>.json`

Running it again only adds venues that aren't there yet; `--overwrite` replaces
them all with the file's version (undoing console edits).

**Editing:** Firestore Database → Data → `cafes` → a venue. Fields:

| Field | Example |
|---|---|
| `name` | `"Cafe1"` |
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

## Publishing changes

The rules aren't deployed automatically. After changing `firestore.rules`:

1. Run the tests (below).
2. Firebase console → **Firestore Database → Rules** → paste the whole file → **Publish**.

The reward prices in `rewardPrice()` must match `CAFES` in
`mobile/src/screens/RewardClaimScreen.js`; update both together.

## Testing

Needs Java 11+ (`java -version`). Runs on a local emulator, not the real project.

```bash
cd firebase
npm install
npm test
```
