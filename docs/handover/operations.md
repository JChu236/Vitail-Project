# Operations

How to run, release and look after Vitail. Steps marked **(developer)** need someone
comfortable with a terminal; the rest can be done in a web browser.

## Accounts to take over

Vitail runs on four accounts. Before handover, each must be moved to the client (Jiwon)
or a business account she controls. Step-by-step instructions are in the
[Before launch checklist](../../HANDOVER.md#before-launch-checklist), item "Ownership".

| Account | What it holds | Current owner |
|---|---|---|
| **GitHub** repository `IT-project-team1/project` | All the code, documentation, history and the automatic checks and builds | The student team's GitHub organisation |
| **Firebase** project `vitail-5ca42` | User accounts, the database (Melbourne), the security rules | Jeremy Chu (Product Owner). At handover he adds the client as Owner, then removes himself and the team |
| **Expo** organisation `jchu236s-team`, project `vitail` | App builds (APKs) and the **Android signing key** | Jeremy Chu |
| **Google Play** developer account | The store listing (if the app goes on Google Play) | Not created yet |

**Test and admin logins:** provided separately to the client. They are never written
in this repository.

**Where credentials live (never in the code):**
- **GitHub secrets** (repository -> Settings -> Secrets and variables -> Actions):
  - `EXPO_TOKEN`: lets GitHub start builds in the Expo organisation (an Expo robot account's token);
  - `FIREBASE_SERVICE_ACCOUNT`: lets GitHub publish the security rules (a Google service account limited to the Firebase Rules Admin and Firebase Viewer roles).
- **The Android signing key** is kept by Expo, in the `jchu236s-team` organisation.
- **Firebase web settings** in `mobile/src/services/firebase.js` are not secret (Firebase apps are protected by the security rules, not by hiding these).

How to create or replace the two GitHub secrets: [HANDOVER.md section 8](../../HANDOVER.md#8-making-changes-and-checking-nothing-is-broken-developer).

## Starting and stopping

### Running the app on a computer (developer)

Needs Node.js 22 and Git. From the repository folder:

```bash
cd mobile
npm install
npx expo start            # then press a for an Android emulator, or w for a web browser
npx expo run:android      # full Android build (needed for maps and background tracking)
```

More detail: [MAP_WALK_SETUP.md](../../mobile/MAP_WALK_SETUP.md). Running this way uses
the **live** Firebase project.

### The Firebase emulator (developer)

The security-rules tests run against a local copy of Firestore (the Firebase emulator),
never the live project. Needs Java 21 (Java 11 or newer works):

```bash
cd firebase
npm install
npm test                  # starts the emulator, runs the 50 rules tests, stops it
```

### Pausing the live service

There's no single "off" switch. Options, from mildest:

1. **Stop rewards and check-ins at one venue or park:** set its `active` field to `false` ([admin manual](admin-manual.md#hiding-a-place-without-deleting-it)).
2. **Stop people logging in:** Firebase console -> **Authentication -> Sign-in method -> Email/Password -> Disable**. Turn it back on the same way. TODO: confirm with a test whether people who are already logged in are signed out when this is disabled.
3. **Stop all changes to the database:** a developer can publish rules that refuse every write. This breaks the app until the normal rules are published again, so only use it in an emergency.

Firebase's free plan (Spark) has no charges to pause.

## Deployment

### Automatic checks and builds (GitHub Actions)

| Workflow | When it runs | What it does |
|---|---|---|
| `.github/workflows/checks.yml` | Every pull request, and every change to `main` | App lint, formatting check, 168 unit tests; 50 security-rules tests |
| `.github/workflows/deploy.yml` | Every merge into `main` | The same checks, then: **starts an Android preview build (APK)** on EAS if app files in `mobile/` changed; and **publishes the security rules** if `firebase/firestore.rules` changed |

See them in the repository's **Actions** tab. A green tick means it passed.

### Getting a new APK

1. Merge a pull request that changes the app (files in `mobile/`) into `main`. `deploy.yml` starts a build automatically. Merges that only change documentation don't start a build.
2. About 15 minutes later, the APK is on **expo.dev -> organisation jchu236s-team -> project vitail -> Builds**. Open the newest build and use **Install** or the download link.
3. EAS's free plan has a monthly build limit, which is why builds only run on merges that change the app, not on every pull request.

To build by hand **(developer)**, from `mobile/`:

| Command | Makes | For |
|---|---|---|
| `npx eas-cli build -p android --profile preview` | An APK | Installing directly on phones for testing |
| `npx eas-cli build -p android --profile production` | An AAB, with the build number increased automatically | Uploading to Google Play |

### Publishing the security rules

- **Automatic:** merging a change to `firebase/firestore.rules` into `main` publishes it after the rules tests pass.
- **By hand:** Firebase console -> **Firestore Database -> Rules**, paste the whole file, **Publish**.

The app and the rules must match (for example point amounts). Publish the rules at the
same time as releasing the matching app version.

### Google Play internal testing

Only if the client chooses Google Play. Steps for the first release (account, first
manual upload, store listing): [HANDOVER.md section 7](../../HANDOVER.md#building-for-google-play).
After the first upload, a developer can send each production build to the **internal
testing** track with `npx eas-cli submit -p android` (set in `mobile/eas.json`).

### Rolling back

| What went wrong | How to undo it |
|---|---|
| A code change | On GitHub, open the merged pull request -> **Revert**. This makes a new pull request that undoes it; merge it, and a new APK is built |
| A bad APK sent to testers | Send the link to an earlier build from expo.dev -> Builds (each build is kept) |
| A Google Play release | Google Play doesn't allow going back to a lower build number. Revert the code, then build and upload a new production build |
| The security rules | Revert the change on GitHub as above (published automatically), or in Firebase console -> Firestore Database -> **Rules**, pick an earlier version from the history and publish it |
| A venue or reward edit | Edit it back in the Firebase console (there's no undo button) |
