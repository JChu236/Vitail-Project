# Vitail coding standard

How code in this project is written, named and checked. Most of it is checked
automatically: run the commands in [Checks](#checks) before opening a pull
request, and GitHub runs them again on every pull request.

It follows common conventions for React Native projects:
- **Formatting:** Prettier.
- **Lint rules:** ESLint with Expo's config and React's Rules of Hooks.
- **Naming:** standard JavaScript and React naming.
- **Workflow:** GitHub Flow.

The [glossary](#glossary) is specific to Vitail.

## Principles

- **Write for the next developer.** Prefer clear names and small functions to clever code.
- **Comments explain *why*,** in plain English, especially for business rules ("one check-in a day, checked by the server's clock"). Don't repeat what the code already says.
- **One job per file.** If a file grows past about 400 lines, look for separate sections to move into their own components (as History, Home and Dog profile were split). A long file doing one tightly connected job is fine; for example, walk tracking in `WalkContext.js`.
- **Keep the app, the security rules and the docs in step.** A change to points, check-ins or claims usually touches all three.

## Folders (`mobile/src`)

| Folder | What goes in it | Example |
|---|---|---|
| `screens/` | One screen per file, named `SomethingScreen` | `HistoryScreen.js` |
| `components/` | Reusable pieces of UI. Group pieces for one feature in a subfolder (`dog/`, `home/`, `history/`, `rewards/`) | `PhotoButton.js`, `history/HistoryRow.js` |
| `context/` | Shared app state: a `SomethingProvider` and its `useSomething` hook | `WalkContext.js` |
| `hooks/` | Other `useSomething` hooks | `usePlaces.js`, `useStoredPhoto.js` |
| `services/` | Plain logic and Firebase/device calls, with no React and no JSX. Everything here has unit tests | `pointsRules.js`, `walkMath.js` |
| `data/` | Bundled data and app text | `breeds.json`, `legal.js`, `help.js` |
| `config/` | The client's own details | `client.js` |
| `theme/` | Colours and shared style sets | `colors.js` |
| `tasks/` | Background location tasks (registered in `index.js`) | `walkLocationTask.js` |
| `navigation/` | The tab bar and screen stack | `AppNavigator.js` |

Business rules (points, limits, distances, dates) belong in `services/`, where
they can be tested. Screens show data and call functions; they don't decide the
rules.

## Naming

| What | Style | Examples |
|---|---|---|
| Components and screens | `PascalCase`, file name = default export | `CloseButton.js` → `CloseButton` |
| Hooks | `useSomething` | `useCurrentFix`, `useWalkLive` |
| Functions and variables | `camelCase`, functions start with a verb | `formatDistance`, `cleanNameInput`, `pageOf` |
| Constants | `UPPER_SNAKE_CASE` | `PAGE_SIZE`, `CLAIM_RADIUS_M` |
| Yes/no values | start with `is`, `has`, `can` or `should` | `isWalking`, `hasLocation` |
| Units | in the name | `meters`, `weightKg`, `BACKGROUND_LIMIT_MS` |
| Navigation routes | the same as the tab or page title | `History`, `Rewards`, `DogProfile` |
| Firestore fields | `camelCase` | `legalAcceptedAt`, `reviewedAt` |

Name things after what they mean in the app, using the glossary below, not after
how they were first built.

## Glossary

| Term | Meaning |
|---|---|
| **Venue** | A partner cafe or restaurant with rewards. Stored in the Firestore `cafes` collection, which holds restaurants too, so code that handles venues may still say `cafe` |
| **Place** | Anywhere you can check in: dog parks and dog beaches (`places`), plus every venue |
| **Place check-in** | +12 points for staying at a place long enough (dog park 5 min, cafe 10, restaurant 20). Code: `placeCheckinTracker.js`, `usePlaceCheckIn` |
| **Vet/council check-in** | A vet check-up (+200) or council registration (+300), approved by the team. Code: `vetCouncilCheckins.js` |
| **Visit** | When the user arrived at a place, saved with the server's time, so check-in stays can be checked |
| **Award** | One record of bonus points (daily goal, streak, check-in) |
| **Claim** | A reward being redeemed. Its points are **held** until it's **collected** (swiped) or **cancelled** |
| **Wallet** | The account's running totals: awarded, held, spent |
| **Fix** | One GPS reading |
| **Walk day** | All walking on one date, which earns up to 40 points |
| **Streak** | Days in a row where the daily goal was met |

## React

- **Function components only.** `ErrorBoundary` is the one class, because React requires it.
- **Destructure props:** `function VenueCard({ cafe, onPress })`.
- **Effects list everything they use** (ESLint checks this):
  - to re-run only when coordinates change, depend on `latitude` and `longitude`, not the position object;
  - for functions an effect calls but shouldn't re-run for, use `useStableActions` (see `WalkContext.js`);
  - if an effect really must leave something out, add `// eslint-disable-next-line react-hooks/exhaustive-deps -- <why>`.
- **Context values** go through `useStableValue` and `useStableActions` (`hooks/useStableValue.js`), so screens only redraw when the data actually changes.
- **Values that change every second** (the walk timer, the live position) live in their own small context (`useWalkLive`), so they don't redraw the whole app.

## Styling

- **`StyleSheet.create`** at the bottom of the file, as `styles`.
- **Colours only from `COLORS`** (`src/theme/colors.js`). ESLint rejects hex and `rgba()` values anywhere else, so the app can be rebranded in one file.
- **Reuse the shared pieces before making new ones:**

| Need | Use |
|---|---|
| A place or venue page (photo header, pills, info rows, hours, directions) | `components/PlaceDetails.js` |
| A tappable round photo | `components/PhotoButton.js` |
| ✕ close, "‹ Back", "Show closer / further", a progress bar | `CloseButton`, `BackLink`, `ShowMoreButton`, `ProgressBar` |
| Form fields, the input box, the red error box | `FormField`, `formStyles.input`, `FormError` |
| A pop-up asking to confirm (or explaining why not) | `components/ConfirmDialog.js` |
| Saving something on the phone | `services/deviceStorage.js`, or `hooks/useStoredPhoto.js` for a photo |
| Opening a link | `openLink` in `services/links.js` |
| Paging a long list | `pageOf` in `services/paging.js` |

## Data and Firebase

- **Firestore is only used from `context/`, `hooks/` and `services/`,** never directly in screens or components.
- **Every write the app makes is checked by `firebase/firestore.rules`.** A new kind of write needs a rule and a test in `firebase/tests/rules.test.mjs`.
- **Point amounts and limits exist in two places,** `services/pointsRules.js` (the app) and `firestore.rules` (the server), and they must match. After changing either, run both test suites and publish the rules (see HANDOVER.md).
- **No secrets in the repo.** The Firebase web config in `services/firebase.js` is public by design. Service account (admin) keys must never be committed.

## Errors

- **Don't ignore an error silently.** If ignoring it is right, say why in a comment.
- **Saving convenience data on the phone** (caches, remembered choices) goes through `services/deviceStorage.js`, which never throws. Data that must not be lost reports a failure to the user instead (see `hooks/useWalkStorage.js`).
- **Messages shown to users are plain English** and say what to do next ("Check your connection and try again").
- **Crashes while drawing a screen** are caught by `ErrorBoundary`, which shows "Something went wrong" with a way back.

## Testing

| Suite | Command | What it covers |
|---|---|---|
| App unit tests | `cd mobile && npm test` | Everything in `services/`, the points rules, legal and help text, and key screen behaviour |
| Security rules | `cd firebase && npm test` (needs Java) | Every allowed and refused Firestore write |

- **New logic in `services/` gets a test** in `mobile/tests/` (Node's built-in test runner). Follow the existing files.
- **A bug fix gets a test that fails without the fix,** where practical.

## Formatting and lint

- **Prettier formats everything:** single quotes, semicolons, 120-character lines. Run `npm run format`, or let your editor format on save.
- **ESLint checks for likely bugs** and the rules above: `npm run lint`, or `npm run lint:fix` for the automatic fixes.
- **Turning a rule off for a line** needs a reason: `// eslint-disable-next-line rule-name -- why`.
- **`.editorconfig`** sets two-space indents and Unix line endings for any editor.

## Checks

Run these from `mobile/` before opening a pull request:

```bash
npm run lint
npm run format:check
npm test
```

If you changed `firebase/firestore.rules`, also run `cd firebase && npm test`.

## Git and pull requests

The project uses **GitHub Flow**:

1. **`main` is the released app.** Don't commit to it directly.
2. **Make each change on its own branch** from `main`, named for what it does (`fix-setup-goal`, `split-rewards-screen`).
3. **Open a pull request** that says what changed, why, and how it was tested.
4. **GitHub runs the checks** on every pull request. Merge only when they pass.
5. **Delete the branch** after merging.
