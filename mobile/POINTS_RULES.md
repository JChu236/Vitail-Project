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

`claimVerifiedReward({ type, id, verified: true, cycleId? })` accepts `vet_check`
or `council_registration`. Use a unique verified event ID; registrations also need
a stable cycle ID. It returns `{ awarded, reason }`. Connect only after successful
verification. This repository has no veterinary or council verification flow yet.
A client boolean is not proof: production verification and enforcement across
devices must be performed by a trusted backend.

Storage remains per user on this device: existing `vitail:walk:v1` distances are
retained and recomputed using the corrected formula. Other rewards use a separate
`vitail:points:v1` ledger. Refresh preserves claims. Calendar dates use device local
time. Changing devices or clearing storage requires server-backed records to keep
limits globally enforced.
