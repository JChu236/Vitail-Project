# Walking verification

Run `node --test tests/walk.test.mjs` and `npx expo export --platform web` from `mobile`.

## Manual device check

1. Open Home and select Start Walk. Map should open, hide the bottom tabs during the active walk, and request location and motion permission automatically.
2. Allow location. Wait for an accurate fix outdoors. The timer starts at the first accepted fix; distance starts at zero.
3. Walk with the page in the foreground. This-walk meters and time should increase. Home and Map should show the same daily distance and points.
4. Pause the walk. Time, steps and distance must stop. Resume, then stop the walk. Confirm the Summary values and continue to Rewards. Movement after stopping must not change distance. Start again: session values reset, daily meters remain.
5. Refresh: daily distance and walking points remain, tracking is stopped. Each full kilometer of the day's cumulative distance earns 8 points, capped at 40. Additional distance is still recorded.
6. Deny location permission: an actionable error should appear and Stop Walk should revert to Start Walk. Restore permission and retry.
7. Personalized goals display mock progress (3.2 / 4 km, 80%) and award no actual bonus.

## Scope

- Web uses browser geolocation on HTTPS or localhost. Desktop computers may supply coarse network positions rather than GPS. Samples with accuracy worse than 30 m are excluded. Meter display resolution does not imply one-meter GPS accuracy.
- Tracking is foreground only. Long gaps are not connected by an invented straight-line distance. The map uses Leaflet and OpenStreetMap tiles and draws only real accepted GPS points; there is no simulated route or demo mode.
- Local calendar days determine the cap. Cross-midnight segments are discarded and the next accepted segment belongs to the new day.
- Daily meters are saved in AsyncStorage, separately for each signed-in account or the guest profile. Totals represent locally recorded walking points, not a cloud-synchronized wallet. Clearing browser/app storage clears this history. Concurrent browser tabs are not supported for tracking.
- GPS accuracy and speed filtering reduce noise but are not an anti-fraud or server-verified reward system.
