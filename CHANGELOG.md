# Changelog

Release history by sprint, newest first. Format: **type - user story - pull request or
commit**. User story (US) and non-functional requirement (NFR) IDs are from the product
backlog. Work merged between sprints is listed under the following sprint, with its
real date. PR numbers link to the merged pull requests on GitHub.

## Release 1.0.0 (handover), 24 October 2026

The first complete version, built by EAS from `main` and tested on an Android 15
emulator. The release has the APK (`Vitail-1.0.0.apk`) and a walkthrough video
(`vitail_walkthrough.mp4`) attached. See the [v1.0.0 release](https://github.com/IT-project-team1/project/releases/tag/v1.0.0).

## Sprint 3 (7-25 October 2026)

**Build, release and documentation**
- Chore: APK builds run only when app files change, not on documentation merges - NFR-30 - this pull request (30 Oct)
- Docs: user manual (PDF) added - PR #61 (30 Oct)
- Docs: Firebase owner, test accounts and reviewer role filled in - PR #60 (30 Oct)
- Docs: architecture diagrams and goals and constraints table - PR #59 (30 Oct)
- Docs: handover documentation (README, admin manual, database, architecture, algorithms, operations, traceability, changelog, licences) - NFR-27 - PR #58 (30 Oct)
- Feature: app linked to EAS, so every merge builds an APK - NFR-30 - PR #57 (24 Oct)
- Feature: continuous delivery (automatic APK build, security rules published on merge) - NFR-29, NFR-30 - PR #56 (24 Oct)
- Bugfix: Privacy Policy states where data is stored; heat warning label "30°C or more" - NFR-11, NFR-12, US 34 - PR #55 (24 Oct)
- Chore: unused root package files removed - NFR-27 - PR #54
- Feature: walk goal summer advice note; walk goal rule documented - US 12 - PR #53
- Refactor: largest files split into smaller components - NFR-27 - PR #52
- Refactor: code brought up to the coding standard (hooks folder, shared pop-up, safe phone storage) - NFR-17, NFR-26 - PR #51
- Feature: coding standard, Prettier and ESLint, checks on every pull request - NFR-26, NFR-29 - PR #50
- Refactor: shared UI pieces, screens renamed to match the app - NFR-27 - PRs #48, #49
- Bugfix: daily goal from dog setup saved as 4 km instead of the suggestion; "Need X more pts" used the whole balance; claim wording - US 11, US 13, US 25, US 27 - PR #47
- Refactor: rewards screen split into smaller components - NFR-27 - PR #46
- Feature: Android release set-up (background location explanation, unused permissions blocked, EAS build profiles) - US 8, NFR-14, NFR-30, NFR-34 - PR #45
- Chore: unused backend placeholder removed - PR #44
- Feature: error screen with a way back, fewer redraws, failed-save messages, theme colours - NFR-18, NFR-21, NFR-23, NFR-25 - PR #43
- Feature: Terms and Conditions, Privacy Policy, Help & FAQ, no guest mode, client details - US 1, US 2, US 35, NFR-12, NFR-33 - PR #42
- Feature: app tour after sign-up - US 5 - PR #41

**Check-ins, venues and rewards**
- Feature: real Melbourne dog parks and beaches; check-in timers in the background - US 19 - PR #40
- Feature: place check-ins, History paging, venue filters, points held until collected - US 19, US 20, US 23, US 25, US 26, US 29, NFR-22 - PR #39
- Chore: placeholder venues labelled "(Mock Data)" - US 23 - PR #38
- Feature: partner venues as a shared Firestore list, with a page for each venue - US 23, US 24, US 42 - PR #37
- Feature: microchip ID verification; rewards locked until confirmed - US 28, US 41 - PR #33
- Feature: unique reference codes for claims and check-ins - US 25, US 43, NFR-10 - PR #32
- Feature: vet and council reference check-ins; rewards claimed at the venue; back buttons - US 21, US 22, US 25, US 40, US 44, US 45, NFR-09 - PR #31

**Walks and maps**
- Feature: "Walk terminated" message and notification at vehicle speed; clearer reward buttons - US 6, US 8 - PR #36
- Feature: live MapLibre map, background walk tracking, walk safeguards - US 7, US 8, NFR-15, NFR-32 - PR #34
- Revert: Map tab back to the original "Track your walk" screen - US 7 - PR #20
- Feature: live walk map, points rules (72 daily cap) and points ledger (with JiayuChen1's points-logic work) - US 7, US 17, US 18 - PR #16

**Points, goals and streaks**
- Feature: streak messages for 0, 7 and 30 days; smooth swipe on Android - US 15, US 26 - PR #35
- Feature: security rules enforce points limits - US 18, NFR-02, NFR-03, NFR-05, NFR-06, NFR-07 - PR #24
- Feature: streak bonuses (7-day +20, 30-day +100) - US 15 - PR #23
- Bugfix: points and claims re-uploading every few seconds - US 9 - PR #19
- Feature: spend points on claims; points and claims synced to the account - US 26, US 27 - PR #18
- Feature: reward claim IDs, swipe to collect, claim history (with Junan's work) - US 26, US 29, US 43 - PR #17
- Feature: claim history log and claim confirmation screen (Junan) - US 25, US 29 - PR #14
- Feature: walks and daily goal synced to Firestore, saved on the phone first (jiayuc9) - US 9, US 13, NFR-16 - PR #11

**History**
- Feature: one row per walk, Australian dates, points filter - US 29, US 30 - PR #28
- Bugfix: points history page fixes and date format (JiayuChen1) - US 29 - PR #26

**Account, settings and design**
- Feature: new logo, end-of-walk reward prompt, sign-up email check - US 1 - PR #30
- Feature: dog birthday instead of age, show/hide passwords, Dog Profile icons - US 1, US 3 - PR #29
- Feature: choose the streak alert time - US 33 - PR #27
- Feature: forgot password, change password, delete account - US 37, US 39, NFR-13 - PR #25
- Feature: brand colours, even tab bar, icons instead of emojis - NFR-25 - PR #22
- Test: agreed tab layout (Home, Map, History, Settings) - PR #21
- Feature: editable profile name and photo - US 36 - PR #10
- Feature: notifications, walk reminders, streak alerts, heat warnings; miles option removed - US 31, US 32, US 33, US 34 - PR #9
- Feature: dog profile button at the top of every page - US 3 - PR #8
- Feature: home page design adjustments - NFR-25 - PR #7
- Feature: breed picker (288 breeds) and suggested daily walk goal - US 3, US 4, US 11 - PR #6
- Feature: Settings screen update (imaadhusoof) - US 35 - commit 4ccb1fb (7 Oct, straight to `main`)

**Merged between Sprints 2 and 3**
- Feature: Points History tab (placeholder) - US 29 - PR #5 (3 Oct)
- Feature: time-based greeting and editable daily goal on Home - US 13, US 16 - PR #4 (3 Oct)
- Feature: dog profile pop-up; dog's name and photo synced on Home - US 3 - PR #3 (3 Oct)

## Sprint 2 (16-30 September 2026)

- Feature: dog profile synced to Firestore; setup required for new accounts - US 3 - PR #2 (23 Sep)
- Feature: cafe and reward selection flow (Junan) - US 23, US 25 - commit aff2fe7 (17 Sep)
- Feature: GPS tracking and points calculation (jiayuc9) - US 7, US 17 - commit 0365f75 (16 Sep)

**Merged between Sprints 1 and 2**
- Feature: reward points context (Junan) - US 29 - commits 8a42db6, 4f1944e (15 Sep)
- Feature: login page linked to Firebase - US 1 - PR #1 (14 Sep)

## Sprint 1 (19 August-2 September 2026)

- Bugfix: overlaps on the Map screen - US 7 - commit 4176eb9 (2 Sep)
- Bugfix: Dog Profile layout for the Android camera; general fixes - US 3 - commits 3071cc1, 0a36e1b (2 Sep)
- Feature: Map screen with a mock walk (imaadhusoof) - US 7 - commits 818c459, ae78b85, 537f3d8 (2 Sep)
- Feature: Dog Profile page - US 3 - commit fe35b5a (31 Aug)
- Feature: home page (jiayuc9) - US 16 - commit 27d71dd (26 Aug)
- Feature: app scaffolding with loading and login screens - US 1 - commit 4bc74f0 (22 Aug)

## Closed without merging

Teammates' pull requests closed on 21 Oct: PR #12 (`Map`, DEvas: map API and step
recording), PR #13 (`feature/home-settings-buttons`, ZaCobra: Settings screen and
buttons) and PR #15 (`feature/points-logic`, JiayuChen1: daily points limits). #15's
work was brought into `main` through PR #16; the features of #12 and #13 were built
again in later pull requests. Two other
branches are kept as tags: `archive/point-history` (Junan) and `archive/reward-claim`
(jiayuc9).
