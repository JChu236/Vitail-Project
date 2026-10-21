# Points / Claim / Unclaimed Rewards merge — 2026-10-12

## Base and preserved implementation

The uploaded project-feature-points-claim.zip is the base. The upload and its extracted reference copy are unchanged. This deliverable is a separate merged project; no Git commit/push was performed.

The original RewardClaimScreen.js, RewardContext.js, PointsHistoryScreen.js and MapScreen.js remain byte-identical. Active routes use separate Integrated* screens and an IntegratedRewardContext. The integrated claim screen keeps the base catalogue, claim detail layout, ID display, and SwipeToCollect gesture logic. Its animation driver is switched to JavaScript because animated width/colour cannot use the native driver. Only its controller/persistence connections are adapted to await successful writes, check balance, and reset the slider after a failed collection save.

Four visible bottom tabs remain Home / Map / History / Settings. Unclaimed is a fourth same-page History filter alongside All / Walks / Claims. It does not navigate away. The post-walk reward page has no Unclaimed entry. Home's points card opens History and displays the available balance. Auth, dog setup/profile, Firebase and Settings are protected by hash regression checks. No original base source files were deleted. The base's unused mockWalk.js and map placeholder asset remain unreferenced by the integrated Map.

## Temporary zero-cost testing mode

REWARD_TEST_MODE is currently true in mobile/src/services/rewardConfig.js. New redemptions cost 0 points and do not require any earned balance. Claims and history explicitly record 0 points and testRedemption=true, while cataloguePoints retains the original price for reference. Collection, persistence and Claim IDs work normally. Existing paid/imported claims are unchanged, with no refund or retroactive conversion.

Set REWARD_TEST_MODE=false to restore catalogue pricing and insufficient-balance checks. Previously created zero-cost test claims remain free when collected after that switch. The original catalogue and swipe threshold/gesture flow are unchanged; the integrated swipe uses the JavaScript driver for width/colour compatibility.

## Reward workflow

1. Points History shows available balance, each walk's +points and each reward redemption's -points, merchant/item, date/time, Claim ID and collection status.
2. Unclaimed Rewards contains ONLY existing Claim IDs with status ready: rewards already confirmed with Claim Reward but not yet collected. Merely highlighting a cafe/reward does not create a claim. Unselected catalogue rewards are never included. Collection removes the matching claim from this page while retaining its history. The original Claim another reward flow remains available for another redemption.
3. Selecting an offer opens the base reward-selection design with that cafe/reward selected. Claim Reward creates a stable ID and status ready, storing claim and transaction together. In the current test mode its cost is zero; normal mode charges the catalogue price once.
4. Opening a pending claim reuses its existing ID. Swiping to collect changes only its status/timestamp; no additional points are deducted. Duplicate creation with the same request ID and repeated collection are idempotent.
   After successful collection, Done exits to Points History and clears the claim selection so a later reward session starts fresh. Claim another reward remains available. Neither action deletes the stored claim or changes points.
5. Failed saves do not publish success, lose balance or hide pending claims. The UI shows an error and permits retry. Walk tracking, account changes and competing saves are guarded.

The catalogue is still the base's Cafe1/2/3 sample catalogue, not live merchant stock, payments or vendor-order verification. Do not claim this is a connected commercial redemption system.

## Data compatibility

The original walk key vitail:walk:v1:<account> and base claim key vitail:reward-claims:v1:<account> are read only. New data uses the existing vitail:points:v1:<account> ledger, extended with rewardClaims. Days, points entries and claim state are serialized together in one snapshot. Walk/GPS saves and walk-detail deletion retain the reward state. Accounts remain isolated.

The base created Claim IDs without deducting points. Existing IDs/status are imported and labelled Imported; they are not retroactively charged. Claim costs may be displayed as catalogue costs, but imported history does not fabricate a -points transaction. Corrupt legacy data blocks loading rather than silently replacing it. Once imported rewardClaims exist in the new ledger, the old claim key is not reimported. Existing pre-merge generic spending records without a Claim ID stay visible and do not receive an invented ID.

Deleting a Walk removes its start/end times, duration, distance and GPS details while preserving its dated +points transaction. Balance, daily distance and spending history stay unchanged. Records fully deleted with the earlier deletion build cannot be reconstructed from daily totals.

Tracking remains foreground-only and GPS accuracy/freshness thresholds are unchanged. Points and claims are local, without cloud wallet sync or multi-tab coordination. Do not use an earlier app version to write the same extended ledger after upgrading; it may discard unsupported claim metadata. Prefer a separate extracted folder while reviewing this merge.

## Verification

- 72 automated tests passed: inherited walk/state/time/Haversine/Summary/map protocol tests; details-only deletion; storage failure/retry; reward create/collect idempotency; normal-mode insufficient balance; zero-balance test-mode redemption/reload; catalogue selection; legacy import; account/concurrency guards; History-only Unclaimed Rewards entry; and preserved base swipe logic with the width/colour driver correction.
- JS/JSX/test files passed syntax parsing.
- Web export and Android Hermes export passed from the merged App entry.
- Package lock validation passed offline. Fresh offline npm ci could not complete because the cache lacked a WebView tarball; builds used local packages with the lock's relevant versions. Fresh Windows install still requires Internet access.
- Real browser clicking and physical-device swipe/GPS/pedometer tests were not run: no browser executable or physical phone was available. Gesture tests use mocked React Native responders. Build success is not proof of real-device behavior.

## Windows / Expo Go

Extract into a new folder, open PowerShell in project/mobile, then:

```powershell
npm.cmd ci
npm.cmd test
npx.cmd expo start --go -c
```

Use Expo Go to scan the QR code. Press w for the browser build.

## Manual acceptance

1. Verify Home / Map / History / Settings and dog profile/setup still work. Home points card opens History.
2. With no pending Claim IDs, Unclaimed Rewards opened from History must be empty even though the catalogue has offers. Selecting a reward without confirming Claim Reward does not add it. Confirming Claim Reward in the post-walk reward page creates a pending item at 0 pts. There is no Unclaimed Rewards entry on that page.
3. Create a reward claim. Check one 0-pts test transaction, one Claim ID, unchanged balance and ready status. Reopen from History and Unclaimed Rewards: ID must match. After disabling test mode, verify the original prices and insufficient-balance guards separately.
4. Swipe partially: should return without collecting. Swipe past the threshold: should collect, retain the same ID and keep the balance unchanged. Reload: status remains collected and the pending item disappears.
5. Disconnect storage or simulate save failure in tests: ready remains ready, no extra charge, slider can retry. Check simultaneous actions and account switch behavior.
6. Record a real walk and open its details from History. Confirm there is no swipe-delete action and reward IDs/status survive subsequent walking and reload.
7. Review the diff before merging into your Git branch. Original sample goal progress and catalogue remain from the base; no new simulation was added.

## Mobile History layout / animation correction

The integrated reward slider uses useNativeDriver=false for both reset and completion animations because the same animated value drives width and text colour. This fixes the Android width-not-supported error. The original uploaded slider file is preserved, while the integrated screen contains the targeted correction. Integrated Map now uses SafeAreaView from react-native-safe-area-context.

History has one sticky header, not two interchangeable layouts. The original blue balance card stays full-width. As the list scrolls from 0 to 140 logical pixels, its minimum height changes from 140 to 90, padding from 22 to 10, radius from 20 to 14, and value font from 34 to 30. The title and spacing also shrink continuously. There is no opacity change or slide-in replacement. A matching animated footer spacer keeps the scroll extent stable during collapse. Long balances have no ellipsis or single-line truncation and may wrap.

All / Walks / Claims / Unclaimed share one row and act as same-page filters. Unclaimed shows only existing ready Claim IDs, including imported pending claims; catalogue offers and collected claims are excluded. Selecting any filter resets the list to the top and re-expands the header. Opening a specific pending claim still opens its original collection screen. Done returns to History; collection updates the same-page results immediately.

Manual check: verify the balance card itself changes shape continuously while scrolling down and expands when returning to the top. Check normal/large text, four-to-many-digit points, short/empty lists and the last record. Click Unclaimed: the page must remain History with only pending claims. Confirm collection then return: that item must disappear from Unclaimed, remain in Claims/All, and keep the same Claim ID. The zero-cost test mode, width-animation fix, four bottom tabs and details-only walk deletion remain unchanged.

## Walk receipt and full detail page — 2026-10-13

History's outer Walk card now shows only the dated +points receipt, as retained after deleting details. It does not display start/end times, duration, distance or GPS coordinates. Tapping an intact record opens the full-screen WalkDetails route via its ID; the screen looks up the current shared record rather than duplicating data into navigation params. Deleted records remain non-clickable points receipts. Swipe deletion and claim filters still work.

The detail page shows the saved walk start point on a map, start/end timestamps, active duration, meters to one decimal, kilometers to three decimals, and earned points. Only the original start point was stored; this change does not invent an end position or full route.

Place lookup uses the HTTPS Photon reverse endpoint with a one-kilometer radius and one result. Name, street, district, city and state are preferred. A successful response without a usable name permits coordinate fallback; network/server/timeout errors instead show a retry action and do not falsely claim the location has no name. Missing position displays Location was not recorded. This uses Internet and OpenStreetMap coverage; it cannot guarantee a named venue at every coordinate. Official API: https://github.com/komoot/photon/blob/master/docs/api-v1.md. The public demo is subject to service limits and availability.

Lookup runs only when opening details, has a six-second timeout, deduplicates concurrent requests and keeps at most 100 successful results in temporary memory. It does not save place names to the wallet or mutate any walk/reward data; abandoned screen results are ignored. No user coordinates were sent during implementation tests: reverse-geocoder tests use synthetic mocked responses. Live Photon connectivity, map tiles and real phone navigation must be checked separately.

Manual checks: intact receipts open the matching details; returning preserves the current History filter. A named lookup shows the name without coordinates; an empty successful lookup shows coordinates; an offline lookup shows Retry, not coordinates. Delete details and verify the receipt and points remain while opening full details is no longer offered. Previous zero-cost test mode, Done button, same-page Unclaimed filter and morphing Balance are retained.

## History deletion removed (2026-10-14)

Removed the Walk swipe-delete wrapper, confirmation dialog, deletion state and deletion handler from the active History screen. Walk cards retain their date/points summary and tap-to-open full details. Claim collection gestures are unchanged. Earlier deleted records remain valid dated points receipts; no detail reconstruction or ledger migration is attempted. The storage deletion helper remains for backward compatibility and its existing regression tests, but the active History UI no longer calls it. This section supersedes earlier instructions to manually delete Walks.

## Whole-card claim entry and date groups (2026-10-14)

Pending claim cards in every History filter now open the existing swipe collection screen using the same stored claim ID. The entire card is one button; its blue hint is text, avoiding nested touch targets. Collected claims remain receipts. Saving/active-walk guards remain. History groups the filtered records by their saved transaction timestamp in the device timezone, newest day first, using headings such as `2026 Oct 01` and a dividing line. Original timestamps and ledger entries are not changed; collected timestamps remain separately visible within claim cards. Invalid dates appear under Unknown date. Balance morphing, same-page filters and Walk details navigation remain.

## Date and points range filters (2026-10-14)

A 44px icon-only funnel sits below the All/Walks/Claims/Unclaimed row, before the date sections. It opens a scrollable keyboard-aware sheet with optional From/To dates (`YYYY-MM-DD`) and minimum/maximum signed whole points. Apply validates and commits both ranges together; Cancel discards edits; Reset clears the draft and Apply commits the reset. Active filtering highlights the icon and displays the matching record count. Ranges combine with the existing type/status tabs and date groups.

Dates use saved transaction timestamps and local calendar days; the end date includes its entire day using an exclusive next-midnight boundary, including daylight-saving transitions. Walk income is positive, claim spending negative, zero-cost test claims zero. Imported claims without a recorded cost remain visible without a points range, but are excluded from points-range matches; no cost is invented. Invalid dates, impossible calendar dates, reversed ranges and fractional/unsafe point numbers are rejected. Filtering is display-only; balances, claims, ledgers, original source files and GPS policy are unchanged.

Verification: 79 automated tests, changed-source syntax checks, Web/Android exports. Range tests cover inclusive endpoints, one-sided limits, invalid dates, combined conditions, signed/zero points, deleted-detail receipts, unknown imported costs and no input mutation. Physical phone interaction/keyboard layout still requires manual verification.

## In-app calendar and date input formatting (2026-10-14)

From/To fields now have calendar icon buttons. Each opens an inline calendar inside the App's filter sheet, with previous/next month and year, This month shortcut, selected-day highlighting and valid-day-only selection. Selection fills only the draft and closes the calendar; Apply commits validated ranges, Cancel discards edits. The sheet scrolls when the calendar is expanded and dismisses the keyboard on opening. No new dependency or system/browser-only date input is used.

Typing digits inserts separators (`20261001` → `2026-10-01`); on blur or Apply, year-first separated dates are padded (`2026/1/5` → `2026-01-05`). Partial input remains editable. Formatting does not silently turn impossible calendar dates into different dates: the existing validation rejects them. Dates remain local calendar dates, with inclusive range ends.

Verification: 83 automated tests, changed-source syntax, Web/Android exports. Added tests cover partial input/deletion, normalization, invalid-day preservation, valid month initialization, weekday grids and leap-year lengths. Actual phone keyboard/scroll/calendar tapping remains a manual check.

## Insufficient-points selected rewards (2026-10-14)

Normal-priced reward selection can now enter the claim screen even without enough points. Selecting explicitly saves a `ready` claim with `paymentPending:true`, retaining its exact ID and catalogue price without creating a spending transaction or reducing the balance. It appears in History/Claims/Unclaimed as selected, points not yet charged. The full card opens the claim screen. Unselected offers remain excluded.

The pending claim slider is disabled while the current balance is below its price. It reports Not enough points and the missing amount. Back to History is available before collection. After enough points are earned, the slider unlocks; collection rechecks the latest ledger balance, then saves the spending entry and collected status atomically under the existing save/account guard. Repeated collection cannot charge twice. Already prepaid claims, imported legacy claims and existing free-test claims retain their old charging semantics. Dynamic slider state changes remount the base gesture handler so its stored closure cannot retain an outdated enabled/disabled value. Base slider threshold and animations are otherwise preserved.

An unpaid selection is not a spending transaction and is excluded when a numeric points-range filter is set. Date filters still apply using its selection time. After collection, its actual spending time becomes the transaction date. No old record rewrite or retroactive charges occur.

The earlier temporary `REWARD_TEST_MODE=true` switch remains unchanged: new selections cost zero in that mode. To manually test insufficient points, set it false in `mobile/src/services/rewardConfig.js`; existing zero-cost test claims remain free.

Verification: 85 automated tests, changed-source syntax checks and Web/Android exports. New tests cover zero-balance selection/reload, insufficient collection refusal, later earning and single debit, ID idempotency, no source mutation, pending-state validation and UI gating. Actual phone gestures and real storage failures remain manual verification.
