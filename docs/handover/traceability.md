# Traceability

Each user story (US) and non-functional requirement (NFR) from the product backlog,
where it's implemented, which automated tests cover it, and its status in release 1.0.0.

- App unit tests: `mobile/tests/<name>.test.mjs` (168 tests, `cd mobile && npm test`).
- Security rules tests: `firebase/tests/rules.test.mjs` (50 tests, `cd firebase && npm test`), named by topic below ("rules: claims").
- Paths below are under `mobile/src/` unless they start with `firebase/`.
- "Manual" means checked by hand: the browser and emulator test runs recorded in the
  testing documentation, and the 1.0.0 smoke test on an Android 15 emulator (24 Oct 2026).
  The Definition of Done asks for testing on an Android device; release 1.0.0 has been
  tested on an emulator but **not yet on a physical phone**.

## User stories

| ID | Story | Implemented in | Tests | Status |
|---|---|---|---|---|
| US 1 | Sign up and log in; no guest mode | `screens/LoginScreen.js`, `context/AuthContext.js`, `../App.js` | emailCheck; rules: profiles stay private; manual | Done |
| US 2 | Accept Terms and Privacy Policy | `screens/LoginScreen.js`, `data/legal.js` | legal; manual | Done |
| US 3 | Dog profile (name, breed, birthday, weight, photo, flat-faced, microchip) | `screens/DogSetupScreen.js`, `screens/DogProfileScreen.js`, `components/dog/`, `components/BreedPicker.js`, `context/DogProfileContext.js` | dogForm, dogAge, microchip | Done |
| US 4 | Energy level, size class, flat-faced status | `components/dog/DogCalculatedCard.js`, `services/walkGoal.js` | walkGoal (breed traits); manual (6 breeds) | Done |
| US 5 | App tour | `screens/WalkthroughScreen.js`, `services/walkthrough.js` | walkthrough | Done |
| US 6 | Start, pause, resume, end a walk | `screens/MapScreen.js`, `context/WalkContext.js` | walk, walkFeature, walkTimer | **Partly done**: start and end work; there's no pause button. A walk pauses only by itself when location access is turned off, then shows "Resume Walk" and "End walk" |
| US 7 | Live map, distance and time | `screens/MapScreen.js`, `components/WalkMap.native.js`, `services/mapStyle.js` | walkFeature; manual | Done |
| US 8 | Tracking with the screen off | `services/walkTracker.js`, `tasks/walkLocationTask.js`, `services/backgroundLocation.js` | backgroundLocation; manual (emulator) | Done |
| US 9 | Walks saved on the phone and in the cloud | `hooks/useWalkStorage.js`, `services/walkCloudState.js`, `hooks/useCloudLedger.js` | walkCloudState, walkCarryOver; rules: walks, walk records | Done |
| US 10 | Past walks and their routes | `screens/WalkDetailsScreen.js`, `services/historyEntries.js` | historyEntries | **Partly done**: distance, time and points are shown; the route is not saved or shown |
| US 11 | Suggested daily walk goal | `services/walkGoal.js`, `services/walkGoalConfig.js`, `components/dog/GoalStep.js` | walkGoal (28) | Done |
| US 12 | Notes with the suggested goal | `services/walkGoal.js`, `components/home/DailyGoalCard.js` | walkGoal (summer note) | Done |
| US 13 | Change the goal on a slider | `components/home/DailyGoalCard.js`, `components/DailyGoalSlider.js` | walkGoal (goal range) | Done |
| US 14 | +20 for the daily goal | `services/pointsRules.js`, `context/WalkContext.js` | pointsRules; rules: awards daily goal | Done |
| US 15 | Streaks and bonuses | `services/walkMath.js`, `services/pointsRules.js` | pointsRules, walk; rules: streak bonuses | Done |
| US 16 | Today's progress on Home | `screens/HomeScreen.js`, `components/home/TodayProgress.js`, `pointsRules.js` (`dailyPointTotals`) | pointsRules | Done |
| US 17 | 8 points per km, max 40 a day | `services/walkMath.js` | walk; rules: walks points match distance | Done |
| US 18 | 72-point daily cap | `services/pointsRules.js` | pointsRules; rules: awards | Done |
| US 19 | Check in at dog parks, cafes, restaurants | `services/places.js`, `services/placeCheckinTracker.js`, `context/PlaceVisitsContext.js`, `hooks/usePlaceCheckIn.js` | places (11); rules: visits, check-ins minimum stay | Done |
| US 20 | Nearby places and check-in status | `screens/CheckInsScreen.js`, `components/CheckInStatus.js` | places, vetCouncilCheckins | Done |
| US 21 | Vet check-up reference | `services/vetCouncilCheckins.js`, `screens/CheckInFormScreen.js`, `hooks/useVetCouncilCheckins.js` | vetCouncilCheckins; rules: check-ins | Done |
| US 22 | Council registration reference | as US 21 | vetCouncilCheckins; rules: council points | Done |
| US 23 | Partner venues on a map and list | `screens/RewardsScreen.js`, `components/rewards/`, `services/cafes.js` | cafes | **Partly done**: list with type, open now and distance filters works; venues are not shown on a map |
| US 24 | Venue details and rewards | `screens/CafeScreen.js`, `components/PlaceDetails.js` | cafes (opening hours) | Done |
| US 25 | Claim at the venue (150 m), points held, code | `screens/CafeScreen.js`, `services/rewardDistance.js`, `services/referenceCodes.js`, `context/RewardContext.js` | rewardDistance, referenceCodes; rules: claims, hold | Done |
| US 26 | Swipe to collect or cancel | `components/rewards/ClaimView.js`, `components/SwipeToConfirm.js` | pointsCloudState; rules: hold collect and cancel | Done |
| US 27 | Points still needed | `screens/CafeScreen.js` ("Need X more pts") | rules: claims over the balance; manual | Done |
| US 28 | Rewards locked until microchip verified | `components/RewardLock.js`, `services/microchip.js` | microchip; rules: microchip rewards | Done |
| US 29 | Points history | `screens/HistoryScreen.js`, `services/historyEntries.js`, `services/historyGroups.js` | historyEntries, historyGroups | Done |
| US 30 | Filter by type and date | `components/history/HistoryFilterSheet.js`, `services/historyFilters.js`, `components/HistoryCalendar.js` | historyFilters, historyCalendar | Done |
| US 31 | Notifications on/off | `screens/SettingsScreen.js`, `context/SettingsContext.js` | notifications; manual | Done |
| US 32 | Walk reminder (hot version at 28 °C) | `services/notifications.js`, `services/weather.js` | notifications; manual (emulator) | Done |
| US 33 | Streak alert | `services/notifications.js` | notifications; manual (emulator) | Done |
| US 34 | Heat warning at 7 am, 30 °C or more | `services/notifications.js`, `services/weather.js` | notifications; manual (emulator) | Done |
| US 35 | Help, Terms, Privacy, About | `screens/HelpScreen.js`, `screens/LegalScreen.js`, `data/help.js`, `data/legal.js` | legal | Done |
| US 36 | Edit profile | `screens/EditProfileScreen.js`, `context/UserProfileContext.js` | manual | Done |
| US 37 | Change password | `screens/ChangePasswordScreen.js` | manual | Done |
| US 38 | Log out | `screens/SettingsScreen.js` | manual | Done |
| US 39 | Delete account | `screens/DeleteAccountScreen.js`, `context/AuthContext.js` | rules: deletion (3 tests); manual | Done |
| US 40 | Team reviews vet/council check-ins | Firebase console; `firebase/firestore.rules` (`checkinAwardOk`) | rules: points only for approved check-ins | Done |
| US 41 | Team verifies microchips | Firebase console; `firebase/firestore.rules` (`microchipVerified`) | rules: microchip (8 tests) | Done |
| US 42 | Team edits venues, rewards, dog parks | Firebase console; `firebase/seed-venues.mjs` | rules: cafes, places read-only, price changes apply | Done |
| US 43 | Venue staff check swipe and code | `components/rewards/ClaimView.js`, `services/referenceCodes.js` | referenceCodes; rules: codes | Done |
| US 44 | Vet gives a reference | Process: owner submits, team reviews (US 21, US 40) | vetCouncilCheckins | Done |
| US 45 | Council gives a reference | Process: owner submits, team reviews (US 22, US 40) | vetCouncilCheckins | Done |

## Non-functional requirements

| ID | Requirement | Implemented in | Verified by | Status |
|---|---|---|---|---|
| NFR-01 | Login required | `../App.js`, `firebase/firestore.rules` | rules tests | Done |
| NFR-02 | Own data only | `firebase/firestore.rules` (`signedIn`) | rules: nobody can read or write another user's data | Done |
| NFR-03 | Every write checked | `firebase/firestore.rules` | rules tests (50) | Done |
| NFR-04 | No secret keys in the repo | `.gitignore`, GitHub secrets | Code review | Done |
| NFR-05 | Amounts, caps, yearly limits re-checked on the server | `firebase/firestore.rules` | rules: walks, awards | **Partly done**: amounts, the 40-point walking cap and one-per-day awards are checked on the server (so 72 can't be exceeded); the yearly vet and council limits are checked only by the app and the team's review |
| NFR-06 | Walking points match distance | `firebase/firestore.rules` (`dayOk`) | rules: points must match the distance | Done |
| NFR-07 | Past days can't change | `firebase/firestore.rules` (`summaryOk`) | rules: older days rejected | Done |
| NFR-08 | Check-in times by server clock | `firebase/firestore.rules` (`visits`, `placeAwardOk`) | rules: arrival saved with server time | Done |
| NFR-09 | Vet/council points only when approved | `firebase/firestore.rules` (`checkinAwardOk`) | rules: approved check-in only | Done |
| NFR-10 | Unique reference codes | `services/referenceCodes.js`, `firebase/firestore.rules` (`codes`) | referenceCodes; rules: a code can't be used twice | Done |
| NFR-11 | Data in Melbourne | Firebase project setting (`australia-southeast2`), recorded in `HANDOVER.md` | Firebase console | Done |
| NFR-12 | Privacy Policy for the Privacy Act 1988 | `data/legal.js`, `docs/legal/PRIVACY_POLICY.md` | legal (checks "Privacy Act 1988") | Done |
| NFR-13 | Account deletion removes data | `context/AuthContext.js` | rules: deletion; manual (smoke test step 10) | Done |
| NFR-14 | Minimum Android permissions | `mobile/app.json` (`blockedPermissions`) | Config review | Done |
| NFR-15 | Background tracking | `services/walkTracker.js`, `tasks/` | manual (emulator) | Done |
| NFR-16 | Walks on phone and cloud | `hooks/useWalkStorage.js`, `services/walkCloudState.js` | walkCloudState; manual | Done |
| NFR-17 | No crash on cache failure | `services/deviceStorage.js` | deviceStorage | Done |
| NFR-18 | Error screen with a way back | `components/ErrorBoundary.js` | manual (browser test 7/7) | Done |
| NFR-19 | Distance from real GPS | `services/walkMath.js` | walk, walkSpeed; manual | Done |
| NFR-20 | Inaccurate GPS ignored (60 m check-ins, 100 m claims) | `services/places.js`, `services/rewardDistance.js` | places, rewardDistance | Done |
| NFR-21 | Per-second values kept separate | `context/WalkContext.js` (`useWalkLive`) | useStableValue; code review | Done |
| NFR-22 | Long lists paged | `services/paging.js` | historyGroups; code review | Done |
| NFR-23 | Plain-English messages | All screens | Review of app messages | Done |
| NFR-24 | Collect with one swipe | `components/SwipeToConfirm.js` | manual | Done |
| NFR-25 | Brand colours from one theme file | `theme/colors.js`, `mobile/eslint.config.js` (colour rule) | ESLint | Done |
| NFR-26 | Coding standard and formatting | `CODING_STANDARDS.md`, ESLint, Prettier | GitHub Actions | Done |
| NFR-27 | Small files, handover docs | Repository | architectureGuard; review | Done |
| NFR-28 | Automated tests | `mobile/tests/`, `firebase/tests/` | 168 + 50 passing | Done |
| NFR-29 | Checks on every pull request | `.github/workflows/checks.yml` | GitHub Actions | Done |
| NFR-30 | Android build with Expo/EAS | `mobile/eas.json`, `.github/workflows/deploy.yml` | EAS build 24 Oct 2026 | Done |
| NFR-31 | Firebase free plan | No paid features used | Firebase billing settings | Done |
| NFR-32 | OpenStreetMap-based maps | `services/mapStyle.js` (OpenFreeMap with MapLibre) | Code review | Done |
| NFR-33 | Terms and Privacy shown and accepted | `screens/LoginScreen.js`, `screens/SettingsScreen.js` | legal; manual | Done |
| NFR-34 | Location only when needed; background asked separately | `services/walkTracker.js`, `services/backgroundLocation.js` | backgroundLocation; code review | Done |
| NFR-35 | Message, not crash, when location denied | `screens/MapScreen.js`, `services/walkTracker.js`, `services/walkLocation.js` | manual (gap test G2) | Done |
| NFR-36 | Recording works offline, syncs later | `hooks/useWalkStorage.js`, `hooks/useCloudLedger.js` | Code review. TODO: no recorded manual test with the network switched off | Done |
| NFR-37 | Stay logged in | `services/firebase.js` | manual (AC-04: force-stop and restart) | Done |
| NFR-38 | Android 7.0 or newer | Expo SDK default (minSdk 24, not overridden) | Installed app reports minSdk 24 (24 Oct 2026) | Done |
