# Architecture

Vitail is an Android app built with **React Native and Expo** (JavaScript). There's no
separate server: the app talks directly to **Google Firebase** (Authentication and
Cloud Firestore), and the **Firestore security rules** check every change on Google's
servers. How the code is written and checked: [CODING_STANDARDS.md](../../CODING_STANDARDS.md).

## Layers

| Layer | Folder | What it does |
|---|---|---|
| Screens | `mobile/src/screens/` | One file per screen the user sees |
| Components | `mobile/src/components/` | Reusable pieces of screens, grouped by feature (`dog/`, `home/`, `history/`, `rewards/`) |
| Navigation | `mobile/src/navigation/` | The tab bar and the screen stack |
| App state | `mobile/src/context/` | Shared data for all screens (account, dog, walks, settings) |
| Hooks | `mobile/src/hooks/` | Reusable data loaders (venues, places, location, saved walks) |
| Services | `mobile/src/services/` | Business rules and device/Firebase calls, with no screen code; all unit-tested |
| Background tasks | `mobile/src/tasks/` | Location tracking while the app is in the background |
| Data and text | `mobile/src/data/`, `mobile/src/config/` | Breed list, starting venue and place lists, legal and help text, your business details |
| Theme | `mobile/src/theme/` | Colours (the only place colours are defined) |
| Database rules | `firebase/firestore.rules` | Checks every write on Google's servers |
| Database tests | `firebase/tests/` | 50 tests of the security rules |
| App tests | `mobile/tests/` | 168 unit tests |

## Key files

**Screens** (`mobile/src/screens/`)

| File | Screen |
|---|---|
| `LoginScreen.js` | Log in, sign up (with Terms and Privacy), forgotten password |
| `DogSetupScreen.js` | First-time dog setup, then the suggested goal (`components/dog/GoalStep.js`) |
| `WalkthroughScreen.js` | The app tour |
| `HomeScreen.js` | Home: today's walk, daily goal, streak, points balance, check in, today's progress |
| `MapScreen.js` | Track your walk: live map, distance, time, start and stop |
| `HistoryScreen.js` | Points history with tabs and filters |
| `WalkDetailsScreen.js` | One walk's details |
| `CheckInsScreen.js`, `CheckInFormScreen.js`, `PlaceScreen.js` | Check in: vet/council references, nearby places, a place's page |
| `RewardsScreen.js`, `CafeScreen.js` | Claim a reward: venue list and a venue's rewards |
| `SettingsScreen.js` | Settings |
| `DogProfileScreen.js`, `EditProfileScreen.js`, `ChangePasswordScreen.js`, `DeleteAccountScreen.js` | Dog profile and account screens |
| `HelpScreen.js`, `LegalScreen.js` | Help & FAQ, Terms and Privacy Policy |

**App state** (`mobile/src/context/`)

| File | Holds |
|---|---|
| `AuthContext.js` | Sign-in, sign-up, password reset and change, account deletion |
| `UserProfileContext.js` | The person's name and profile photo |
| `DogProfileContext.js` | The dog's details and microchip status |
| `WalkContext.js` | Walk tracking, today's distance, goal, streak and points |
| `PlaceVisitsContext.js` | Arrivals at check-in places |
| `RewardContext.js` | Reward claims |
| `SettingsContext.js` | Notification settings (saved on the phone) |

**Services** (`mobile/src/services/`), the business rules

| File | Does |
|---|---|
| `pointsRules.js` | Point amounts, daily cap, streak bonuses, award checks |
| `walkMath.js` | Distance, GPS filtering, walking points, streaks, auto-end speed |
| `walkGoal.js`, `walkGoalConfig.js` | Suggested daily walk goal |
| `walkTracker.js`, `walkLocation.js`, `backgroundLocation.js` | GPS tracking, including in the background, and the background-location explanation |
| `places.js`, `placeCheckinTracker.js` | Check-in places, stay times and areas |
| `vetCouncilCheckins.js` | Vet and council check-ins and their limits |
| `microchip.js` | Microchip ID format and status labels |
| `cafes.js`, `rewardDistance.js` | Venue list, opening hours, filters, claim distance |
| `referenceCodes.js` | `VT`, `VC`, `CR` reference codes |
| `notifications.js`, `weather.js` | Reminders, streak alerts, heat warnings, forecast |
| `walkCloudState.js`, `pointsCloudState.js` | Combining phone and cloud copies of walks and points |
| `history*.js` | Building, grouping and filtering History |
| `deviceStorage.js` | Saving small things on the phone safely |
| `firebase.js` | Connection to the Firebase project |
| `walkthrough.js` | App tour steps |

**Data** (`mobile/src/data/`, `mobile/src/config/`)

| File | Holds |
|---|---|
| `config/client.js` | Your business name, contact email, website, governing state, legal "last updated" date |
| `data/legal.js` | Terms and Conditions and Privacy Policy text |
| `data/help.js` | Help & FAQ text |
| `data/breeds.json` | 288 dog breeds |
| `data/cafes.json`, `data/places.json` | Starting venue and dog park lists (the live lists are in Firestore) |

## Where to make common changes

| Change | Where |
|---|---|
| Add or edit venues, rewards, dog parks | Firebase console, no code change ([admin manual](admin-manual.md)) |
| Your business details | `mobile/src/config/client.js` ([checklist, item a](../../HANDOVER.md#before-launch-checklist)) |
| Terms, Privacy Policy | `mobile/src/data/legal.js` ([admin manual, h and i](admin-manual.md#h-terms-and-conditions)) |
| Help & FAQ | `mobile/src/data/help.js` |
| Point amounts and limits | `mobile/src/services/pointsRules.js` **and** `firebase/firestore.rules` ([admin manual, k](admin-manual.md#k-points-values-and-limits)) |
| Check-in stay times or areas | `mobile/src/services/places.js` **and** `firebase/firestore.rules` |
| Walk goal formula | `mobile/src/services/walkGoalConfig.js` |
| Notification times and heat thresholds | `mobile/src/services/notifications.js` |
| Colours | `mobile/src/theme/colors.js` |
| App name, icon, Android package | `mobile/app.json`, `mobile/assets/brand/` |
| Build and deploy automation | `.github/workflows/`, `mobile/eas.json` ([operations](operations.md)) |

## Architecture goals and constraints

| Goal or constraint | How the architecture meets it |
|---|---|
| Background GPS tracking and geofencing | Expo background location task (tasks) keeps tracking with the screen off; check-in services measure time inside each place's area |
| Fair points that can't be faked | Firestore Security Rules re-check every write on Google's servers: points, daily caps, check-in times and claims |
| Australian data hosting | Cloud Firestore runs in Firebase's Melbourne region |
| Low cost | Firebase free plan, free OpenFreeMap tiles and Open-Meteo weather, and no server to run |
| Android only | Built with Expo/EAS for Android; iOS is out of scope |
| Works offline | Walks are saved on the phone first and synced to Firestore when back online |
| Maintainable handover | Coding standard, 168 unit tests, 50 rules tests and CI checks on every pull request |
| Privacy | Security Rules let each user read and write only their own data; login required |

Open-Meteo's free service is for non-commercial use; see the
[Before launch checklist, item h](../../HANDOVER.md#before-launch-checklist).

## Diagrams

The diagrams are in [`docs/handover/diagrams/`](diagrams/). Number 3 is the
[architecture goals and constraints](#architecture-goals-and-constraints) table above.

1. [Package diagram](diagrams/1_package_diagram.png)
2. [System diagram](diagrams/2_system_diagram.png)
3. [Architecture goals and constraints](#architecture-goals-and-constraints) (table)
4. [Deployment diagram](diagrams/4_deployment_diagram.png)
5. [Use case diagram](diagrams/5_use_case_diagram.png)
6. [Domain class diagram](diagrams/6_domain_class_diagram.pdf) (PDF)

The database diagram is drawn by GitHub in [database.md](database.md#diagram).

![Package diagram](diagrams/1_package_diagram.png)

![System diagram](diagrams/2_system_diagram.png)

![Deployment diagram](diagrams/4_deployment_diagram.png)

![Use case diagram](diagrams/5_use_case_diagram.png)
