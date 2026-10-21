# Points rules

Walking points are computed from each local calendar day's accumulated GPS distance:
`floor(min(max(meters, 0), 5000) * 8 / 1000)`. Separate sessions on the same day
share the distance total; distances from different days do not combine.

Daily Activity is capped at 72: walking 40, completed personal goal 20, and
verified venue check-in 12. The personal goal uses real GPS distance and defaults
to 4 km. Its existing editable setting is retained. Completion is awarded once
per day and is not revoked or repeated when the goal is edited later.

Vet Check awards 200, at most twice per local calendar year and at least 60 elapsed
24-hour days apart, including across year boundaries. Council Registration awards
300 once per registration cycle and at most once per local calendar year.
These awards are stored separately and do not consume the Daily Activity cap.

## Integration

`useWalk()` exposes `dailyPoints` (walking only), `dailyActivityPoints`,
`dailyGoalPoints`, `dailyCheckInPoints`, `dailyVerificationPoints`, `totalPoints`,
and `pointRecords`. The Home total includes all awards; its today badge includes
both Daily Activity and separately displayed verification awards.

`claimVenueCheckIn(venue, fix)` requires a fresh accurate GPS fix inside the venue
radius, including the reported accuracy margin. Venue configuration must be from
the application's trusted venue list: `{ id, latitude, longitude, radiusMeters }`.
The same venue cannot award twice today; another venue cannot bypass the 12-point
daily cap. Connect this API when implementing the venue check-in screen.

Vet check-ups and council registration use check-ins (`src/services/checkins.js`,
Home → Check in). The owner enters the reference number from their vet or
council and swipes to send it; it's saved as a `pending` check-in. A team member
checks the reference and approves it in the Firebase console (steps in
`firebase/README.md`). The app then awards the points through `awardPoints`
(so the yearly limits apply) as `checkin:<checkinId>`, and the Firestore rules
only accept that award for an approved check-in. This is an honest-but-limited
check: it relies on the team actually checking each reference.
Guests can't send check-ins, since there's no account to review.

Reward claims and check-ins each get a reference code (`src/services/referenceCodes.js`):
`VT…` for claims, `VC…` for vet check-ups, `CR…` for council registration (2 letters,
then 6 characters from the time and 6 random). For signed-in accounts the code is the
record's ID and is registered in `codes/{code}` in the same write; the rules refuse a
code that already exists, and the app makes a new one and retries. Guests' claims stay
on the device, so their codes are only unique on that device. Walks don't have codes.

`claimVerifiedReward({ type, id, verified: true, cycleId? })` is still there for
a future trusted verifier, but the rules refuse vet/council awards without an
approved check-in.

Rewards are locked until the dog's microchip ID (15 digits) is confirmed by the
team (`src/services/microchip.js`). It's optional at sign-up and can be added in Dog
Profile; it's saved as `pending`, can be changed (a new form) until it's confirmed,
and is locked once `verified`. The reward page explains this and links to Dog Profile
when someone tries to claim before then; the Firestore rules refuse claims until the
microchip is `verified`. Guests can't be verified, so guests can't claim rewards.

Streak bonuses: +20 at a 7-day streak and +100 at 30 days, each once per account,
outside the Daily Activity cap.

## Storage and enforcement

Guests keep walks, awards and claims on the device only. Signed-in accounts store
them in Firestore, and the security rules in `firebase/firestore.rules` enforce the
limits on Google's servers (see `firebase/README.md`):

- walks can only change for today and the 2 days before, by the server's clock;
- each award is its own record (`goal:<date>`, `streak:7`, `streak:30`) with a fixed
  amount, so it can't be repeated or inflated;
- claims must match the reward price and can't overspend the balance;
- vet check and council registration points need a check-in approved by the team;
  venue check-in can't be created by the app until a trusted verifier exists.

The rules can't tell whether GPS distance is genuine; that needs a server or App Check.
