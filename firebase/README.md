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
  Vet checks, council registration and venue check-ins can't be created by the
  app until there's a trusted way to verify them.
- **Claims** (`users/{uid}/claims/{claimId}`): the price must match the reward
  list, and the balance can't go below zero. Collecting can only change a claim
  from `ready` to `collected`, once. Claims can't be deleted.
- **Wallet** (`users/{uid}/walkState/wallet`): running totals of points awarded
  and spent. They only change together with the award or claim they're for.

What the rules **can't** check is whether the GPS distance itself is real
(e.g. a location-spoofing app). That needs a server or Firebase App Check.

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
