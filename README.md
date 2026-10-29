# Vitail: dog walking rewards

Vitail is an Android app for dog owners. Owners track their walks and earn points for
walking, meeting a daily goal, keeping a streak, and checking in at dog parks, cafes
and restaurants. They spend the points on rewards at partner venues. Vet check-ups and
council registration earn bonus points once your team has checked them.

**Taking over the app? Start with [HANDOVER.md](HANDOVER.md), then the
[Before launch checklist](HANDOVER.md#before-launch-checklist).**

## Contents

**For the business**
- [Project overview](#project-overview)
- [How to get the latest app (APK)](#how-to-get-the-latest-app-apk)
- [Features by sprint](#features-by-sprint)
- [What isn't finished](#what-isnt-finished)
- [Handover guide (HANDOVER.md)](HANDOVER.md)
- [Before launch checklist](HANDOVER.md#before-launch-checklist)
- [Admin manual: venues, rewards, microchips, check-ins](docs/handover/admin-manual.md)
- [User manual (PDF)](docs/handover/user-manual.pdf)
- [Walkthrough video (MP4, on the v1.0.0 release)](https://github.com/IT-project-team1/project/releases/download/v1.0.0/vitail_walkthrough.mp4)
- [Release 1.0.0 on GitHub](https://github.com/IT-project-team1/project/releases/tag/v1.0.0)
- [Changelog](CHANGELOG.md)

**For developers**
- [System requirements](#system-requirements)
- [Installation and running locally](#installation-and-running-locally)
- [Repository structure](#repository-structure)
- [Architecture](docs/handover/architecture.md) and [diagrams](docs/handover/architecture.md#diagrams)
- [Database](docs/handover/database.md)
- [Key algorithms](docs/handover/algorithms.md)
- [Operations: running, deploying, rolling back, accounts](docs/handover/operations.md)
- [Traceability: user stories to code and tests](docs/handover/traceability.md)
- [Coding standard](CODING_STANDARDS.md)
- [Points rules](mobile/POINTS_RULES.md), [walk goal](mobile/WALK_GOAL.md), [maps and walk tracking](mobile/MAP_WALK_SETUP.md)
- [Security rules and reviewing users](firebase/README.md)
- [Licence](LICENSE) and [third-party licences](THIRD_PARTY_LICENSES.md)

## Project overview

- **Who it's for:** dog owners in Melbourne (pilot), one dog per account.
- **What they do:** track walks with GPS (even with the phone locked), earn points, check in at places, and claim rewards at partner cafes and restaurants by swiping on their phone at the counter.
- **What your team does:** checks dogs' microchip IDs and vet/council references, and keeps the list of venues, rewards and dog parks up to date, all in the Firebase console ([admin manual](docs/handover/admin-manual.md)).
- **Where the data is:** Google Firebase, with the database in Melbourne. There's no separate server: security rules on Google's servers check every points change.
- **Platform:** Android 7.0 or newer. iPhone is out of scope for the pilot.

## How to get the latest app (APK)

Every app change merged into `main` builds a new APK automatically.

1. Log in to <https://expo.dev> with an account in the **jchu236s-team** organisation (ownership of this organisation is part of the handover).
2. Open the project **vitail -> Builds**.
3. Open the newest build. On an Android phone, tap **Install**, or download the APK and open it (allow installs from your browser if asked).

More: [operations](docs/handover/operations.md#getting-a-new-apk).

## Features by sprint

User story (US) numbers are from the product backlog. Full list with pull requests:
[CHANGELOG.md](CHANGELOG.md). Status of every story: [traceability](docs/handover/traceability.md).

### Sprint 3 (7-25 October 2026)

- Live MapLibre map with the walk route, background tracking with the screen off, walks ended automatically at vehicle speed (US 6, US 7, US 8)
- Walks saved on the phone and in the cloud (US 9)
- Suggested daily walk goal with notes, including summer advice, and a goal slider (US 11, US 12, US 13)
- Points for walking, the daily goal and streaks, with a 72-point daily cap, enforced by security rules (US 14-18)
- Place check-ins at real Melbourne dog parks and beaches, cafes and restaurants, with background timers (US 19, US 20)
- Vet and council reference check-ins reviewed by your team (US 21, US 22, US 40, US 44, US 45)
- Partner venues in a list with filters and a page per venue; claims at the venue with points on hold, reference codes and swipe to collect (US 23-27, US 43)
- Rewards locked until the microchip is verified (US 28, US 41)
- Points history with tabs, filters and paging (US 29, US 30)
- Notifications: walk reminders, streak alerts, heat warnings (US 31-34)
- Help & FAQ, Terms, Privacy Policy, About; Terms and Privacy accepted at sign-up; no guest mode (US 1, US 2, US 35)
- Edit profile, change password, forgotten password, delete account (US 36, US 37, US 39)
- App tour (US 5); breed picker, dog birthday and dog profile on every page (US 3, US 4)
- Venues, rewards and dog parks managed in Firestore (US 42)
- Coding standard, automatic checks on every pull request, automatic APK builds and rules publishing (NFR-26, NFR-29, NFR-30)

### Sprint 2 (16-30 September 2026)

- Login linked to Firebase (US 1)
- Dog profile saved to Firestore; setup required for new accounts (US 3)
- First GPS tracking and points calculation (US 7, US 17)
- First cafe and reward selection flow, and reward points (US 23, US 25, US 29)

### Sprint 1 (19 August-2 September 2026)

- App set-up with loading and login screens (US 1)
- Home page (US 16), Dog Profile page (US 3) and a Map screen with a mock walk (US 7)

## What isn't finished

| Story | What's missing | Suggestion for future work |
|---|---|---|
| **US 10** View past walks and their routes | Walk details show distance, time and points, but the route isn't saved to the cloud or shown | Save a simplified route with each walk record (a few hundred points), then show it with the existing map component on Walk details. Check the Privacy Policy, which currently says routes aren't saved |
| **US 23** Partner venues on a map | Venues are shown in a list with filters, but not on a map | Add venue markers to a map view on the Rewards screen, reusing the MapLibre map from the walk screen |
| **US 6** Pause a walk | There's no pause button: a walk pauses only by itself when location access is turned off, then shows "Resume Walk" | Add a Pause button on the walk screen that uses the existing paused state |

Features deliberately left out of the pilot (charity donations, net-walking, social
sign-in, a partner app, and others) are listed as "Won't have" in the product backlog.

## System requirements

| Tool | Version | Needed for |
|---|---|---|
| Node.js | 22 (used by the automatic checks) | Running and testing the app |
| Expo SDK | 57 (`expo` 57.0.31, React Native 0.86.3) | The app |
| EAS CLI | 12.0.0 or newer (25.3.0 used for release 1.0.0); run with `npx eas-cli` | Building APKs and app bundles |
| Java | 21 (used by the automatic checks; 11 or newer works) | The Firebase emulator for the security rules tests |
| Android | 7.0 (API level 24) or newer; built for API level 36 | Phones running the app |
| Android Studio and an emulator | Optional | Running the app on a computer |

## Installation and running locally

```bash
git clone https://github.com/IT-project-team1/project.git
cd project/mobile
npm install
npx expo start            # then press a for an Android emulator, or w for the web
npx expo run:android      # full Android build, needed for maps and background tracking
```

The app connects to the live Firebase project. Checks and tests:

```bash
cd mobile && npm run lint && npm run format:check && npm test     # the app (168 tests)
cd firebase && npm install && npm test                            # security rules (50 tests, needs Java)
```

More: [MAP_WALK_SETUP.md](mobile/MAP_WALK_SETUP.md), [operations](docs/handover/operations.md).

## Repository structure

| Folder or file | What's in it |
|---|---|
| `mobile/` | The app (React Native with Expo) |
| `mobile/src/` | App code: `screens/`, `components/`, `context/`, `hooks/`, `services/`, `data/`, `config/`, `theme/`, `tasks/`, `navigation/` ([architecture](docs/handover/architecture.md)) |
| `mobile/tests/` | App unit tests |
| `mobile/app.json`, `mobile/eas.json` | App settings and build profiles |
| `firebase/` | Security rules (`firestore.rules`), their tests, and the venue loading script ([README](firebase/README.md)) |
| `docs/legal/` | Website copies of the Terms and Conditions and Privacy Policy |
| `docs/handover/` | Handover documentation and diagrams |
| `.github/workflows/` | Automatic checks (`checks.yml`) and builds (`deploy.yml`) |
| `HANDOVER.md`, `CODING_STANDARDS.md`, `CHANGELOG.md` | Handover guide, coding standard, release history |
