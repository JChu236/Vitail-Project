# Vitail: handover guide

This guide is for whoever takes over Vitail. It explains what to change to make
the app yours and how to run it day to day. You don't need to be a developer
for most of it. Steps that need a developer are marked **(developer)**.

**More detailed guides** (in `docs/handover/`):
- [Admin manual](docs/handover/admin-manual.md): step by step for venues, rewards, dog parks, microchips, vet and council check-ins, legal text and support details.
- [Operations](docs/handover/operations.md): accounts to take over, running, deploying, pausing and rolling back.
- [Database](docs/handover/database.md), [architecture](docs/handover/architecture.md), [key algorithms](docs/handover/algorithms.md) and [traceability](docs/handover/traceability.md) (developer).
- [Before launch checklist](#before-launch-checklist), at the end of this guide.

## 1. What Vitail does

Dog owners track walks and earn points:

- **Walking:** 1 point per 125 m, up to 40 a day.
- **Bonuses:** the daily goal (+20) and streaks (+20 at 7 days, +100 at 30 days).
- **Place check-ins:** dog parks, cafes and restaurants (+12, once a day).
- **Vet check-ups and council registration:** +200 and +300, confirmed by your team.

Points are spent on rewards at partner venues, once the dog's microchip ID has
been confirmed by your team. Everyone needs an account: there's no guest mode,
and signing up requires agreeing to the Terms and Privacy Policy.

| Folder | What's in it |
|---|---|
| `mobile/` | The app (React Native with Expo), released for Android |
| `firebase/` | The database security rules, their tests, and the venue loading script |
| `docs/legal/` | Website copies of the Terms and Privacy Policy |

Data lives in **Google Firebase**: Authentication for sign-in, and Cloud Firestore
for everything else. The security rules (`firebase/firestore.rules`) check every
points, check-in and reward change on Google's servers.

## 2. Put in your details

Open **`mobile/src/config/client.js`** and change:

- `businessName`: your legal business name (e.g. "Vitail Pty Ltd")
- `contactEmail`: where users contact you about privacy, support and accounts
- `website`: your website (Settings → About opens it)
- `governingState`: the Australian state whose laws apply to the Terms
- `legalUpdated`: today's date, whenever you change the Terms or Privacy Policy

These feed the Terms and Conditions, Privacy Policy, Help & FAQ and Settings.

**Terms and Privacy Policy:** the text is in `mobile/src/data/legal.js`.
- **Legal review:** have both documents reviewed by someone with legal training before launch. They're a starting point written for the Privacy Act 1988 and the Australian Consumer Law, not legal advice.
- **Website copies:** after changing anything, run `node scripts/export-legal.mjs` from `mobile/` **(developer)** to update `docs/legal/`. Put those pages on your website; the app stores need a privacy policy link.
- **Asking users to agree again:** each account records the version it agreed to (`LEGAL_VERSION` in `legal.js`), but the app doesn't yet ask existing users to agree to a new version. If a change needs that, a developer has to add the step ([admin manual, h](docs/handover/admin-manual.md#h-terms-and-conditions)).

**Help & FAQ** text is in `mobile/src/data/help.js`. The numbers in it (points,
stay times, distances) come from the app's real rules, so they stay correct.

**App name, icon and colours (developer):**
- **Name and package:** `mobile/app.json` (`name`, and `android.package`, the app's permanent ID on Google Play: change it before the first upload if you want your own, e.g. `com.yourbusiness.vitail`).
- **Icons and logo:** the images in `mobile/assets/brand/`.
- **Colours:** `mobile/src/theme/colors.js`.

## 3. Your Firebase project

The app currently uses the Firebase project **vitail-5ca42**. You can either take
over that project or use your own.

**Take over the existing project** (keeps all accounts and data):
1. **Get added as owner:** the current owner opens Firebase console → ⚙️ Project settings → **Users and permissions**, and adds your Google account as **Owner**.
2. **Remove previous owners:** once you've accepted, remove the previous owners from the same page.
3. **Delete old keys:** in Google Cloud console → IAM & Admin → Service accounts, delete any old **keys** under `firebase-adminsdk` (they keep working after people leave).

**Or start a new project (developer):**
1. **Create the project:** create it in the Firebase console, then turn on **Authentication → Email/Password** and **Firestore Database**.
2. **Connect the app:** under ⚙️ Project settings → Your apps → Web app, copy the config into `mobile/src/services/firebase.js`.
3. **Publish the rules:** see below.
4. **Load venues and dog parks:** see section 4.

**Publishing the security rules:** once the `FIREBASE_SERVICE_ACCOUNT` secret
is set up (section 8), the rules are published automatically when a change to
`firebase/firestore.rules` is merged into `main`. Without it, or if you ever
need to do it by hand: copy the whole file into Firebase console → Firestore
Database → **Rules** and press **Publish**. The app won't work properly with
old rules.

The free (Spark) plan is enough. Nothing in the app needs the paid plan.

**Where the data is stored:** the Firestore database was created in
`australia-southeast2` (Google Cloud's Melbourne region). The location can't be
changed after a database is created. Sign-in (Firebase Authentication) is a
global Google service. The Privacy Policy says both, so keep it in step if
this ever changes.

## 4. Partner venues, rewards and dog parks

Everyone sees the same lists, edited in the Firebase console under
**Firestore Database → Data**:

- **`cafes`:** partner cafes and restaurants, with their rewards. These are also check-in places.
- **`places`:** dog parks and dog beaches.

Field-by-field instructions are in **`firebase/README.md`** ("Partner venues" and
"Check-in places"). In short:

- **A venue has:** `name`, `type` (`cafe` or `restaurant`), `address`, `latitude`/`longitude`, opening `hours`, `imageUrl` (an https link to a photo), and `rewards`. Each reward has a `name` and `points`.
- **Rewards:** prices are checked against the database when someone claims, so changing a price takes effect straight away.
- **Hiding a venue:** set `active` to `false` to hide it and stop new claims and check-ins.

**The sample data:** the app comes with sample venues named "… (Mock Data)" so you can see how it works.
1. **Before launch, add your real partner venues.**
2. **Remove the samples:** delete them in the console, or edit `mobile/src/data/cafes.json` and run `node seed-venues.mjs --key <key> --only cafes --prune` from `firebase/` **(developer)**.
3. **Dog parks:** the 10 dog parks and dog beaches are real Melbourne places. Their check-in radii were worked out from each park's map outline.

**Photos:** Firebase file uploads need the paid plan, so photos are links. Host
them anywhere with an `https://` link, e.g. free Firebase Hosting, and paste the link
into `imageUrl`.

**Loading lists in bulk (developer):** `firebase/seed-venues.mjs` uploads
`mobile/src/data/cafes.json` and `places.json`.
- **Key:** it needs a service account key from ⚙️ Project settings → Service accounts → Generate new private key. Keep it private and delete it afterwards.
- **Safe to rerun:** running it again only adds missing entries. `--overwrite` replaces them, and `--prune` removes ones no longer in the file.

## 5. Day-to-day: reviewing users

Three things wait for your team, all in Firebase console → Firestore Database → Data
→ `users` → the user. `firebase/README.md` has the full steps.

1. **Microchip IDs** (`verification/microchip`): check the number, e.g. with a pet registry, and set `status` to `verified` or `rejected`. Rewards unlock once it's verified.
2. **Vet check-ups and council registrations** (`checkins`): check the reference number with the vet or council, then set `status` to `approved` or `rejected`. Optionally add `reviewNote` (text) and `reviewedAt` (a timestamp); the user sees both in History. Points are added automatically once approved.
3. **Reward codes:** a venue can look up a claim code (`VT…`) under `codes/<code>` to see whose it is.

## 6. Points rules (developer)

The amounts live in two places, which must match:

- **The app:** `mobile/src/services/pointsRules.js`, `walkMath.js` (walking points) and `places.js` (check-in stay times and areas).
- **The server:** `firebase/firestore.rules` (what the server accepts).

After changing either, run the tests (section 8) and publish the rules.
`mobile/POINTS_RULES.md` explains the whole system.

## 7. Running and releasing the app (developer)

**Run it locally:**
```bash
cd mobile
npm install
npx expo start            # then press w for web, or a for an Android emulator
npx expo run:android      # full Android build (needed for background tracking and maps)
```

### Building for Google Play

Vitail is released for Android. Builds are made by
[EAS Build](https://docs.expo.dev/build/introduction/) on Expo's servers (free
tier available), so you don't need Android Studio. `mobile/eas.json` sets up two
kinds of build:

| Command (from `mobile/`) | Makes | For |
|---|---|---|
| `npx eas-cli build -p android --profile preview` | An **APK** | Installing straight on phones for testing (EAS gives you a download link) |
| `npx eas-cli build -p android --profile production` | An **AAB** | Uploading to Google Play. The build number goes up by itself each time |

**The signing key: decide who owns it before the first production build.**
The first build creates the app's signing key and keeps it in the Expo account
that ran it. Google Play only accepts updates signed with the same key. So the
business that will own the app should create the Expo account (free, ideally an
organisation account) and run the first production build itself. Never build
the store version from a personal account you'll later lose access to.

**First release:**
1. **Accounts:** create a Google Play developer account (one-off fee) and an Expo account, then run `npx eas-cli login`.
2. **Build:** run the production build above and download the `.aab`.
3. **Create the app in the Play Console** and upload that first `.aab` by hand (Google requires the first upload to be manual). Later uploads can use `npx eas-cli submit -p android`, which sends the latest build to the internal testing track.
4. **Store listing:**
   - **Privacy policy link:** your website's privacy policy page.
   - **Background location declaration:** explain that location is used in the background to track walks and keep check-in timers running near dog parks, cafes and restaurants, with a notification while it happens. Google asks for a short video showing it. Record starting a walk, the "Use location in the background?" message, and the notification.
   - **Data safety form:** fill it in from the Privacy Policy (location, account details, dog details, photos stay on the phone).
   - **Content rating questionnaire, screenshots and a description.**
5. **Testing before launch:** new personal developer accounts must run a closed test with at least 12 testers for 14 days before they can publish to everyone. Organisation accounts don't have this rule.

**Background location (developer):** Google Play requires the app to explain
background location itself before Android asks for "Allow all the time". The
wording is in `mobile/src/services/backgroundLocation.js`. Keep it in line with
the Privacy Policy and the Play Console declaration.

**Permissions:** `mobile/app.json` blocks camera, microphone and "display over
other apps", which libraries add but Vitail doesn't use, so they don't appear on
the store listing.

## 8. Making changes and checking nothing is broken (developer)

How the code is organised, named and checked is in
**[CODING_STANDARDS.md](CODING_STANDARDS.md)**.

**How changes are made:**
- **`main` is the released app:** make each change on its own branch and merge it through a pull request once the checks pass.
- **Checks on GitHub:** every pull request automatically runs the app's lint, formatting and unit tests, and the Firestore rules tests (`.github/workflows/checks.yml`).
- **After merging into `main`** (`.github/workflows/deploy.yml`): the same checks run again, then
  - **an Android preview build** (an APK for testers) is started on EAS, but only when app files in `mobile/` changed (documentation-only merges are skipped). It doesn't wait for the build; the download link appears on expo.dev under the project's builds. Builds only run on merges because EAS's free plan has a monthly build limit;
  - **the security rules are published to Firebase**, but only if `firebase/firestore.rules` changed and the rules tests passed.

**Secrets for the automatic build and rules publishing.** GitHub keeps these
privately; set them in the repo under **Settings → Secrets and variables →
Actions → New repository secret**. Never put their values in the code.

| Secret | What it is | How to create it |
|---|---|---|
| `EXPO_TOKEN` | Lets GitHub start builds in the Expo organisation | Currently a **robot** in the `jchu236s-team` organisation: expo.dev → the organisation → settings → **Robots** (or **Access tokens**) → create a token with the **Developer** role. Copy the token (it's only shown once) |
| `FIREBASE_SERVICE_ACCOUNT` | A key for a Google account that can only publish the security rules | Google Cloud console for the Firebase project → **IAM & Admin → Service accounts → Create service account**, give it the roles **Firebase Rules Admin** and **Firebase Viewer** → open it → **Keys → Add key → Create new key → JSON**. Paste the whole contents of the downloaded file as the secret, then delete the file |

If a key leaks, delete it where you created it and make a new one.

**One-time set-up before the automatic Android build works.** This was done on
24 October 2026: the app is linked to the Expo project `jchu236s-team/vitail`
(`owner` and `extra.eas.projectId` in `mobile/app.json`), and the signing key was
created there. Only repeat it if the app moves to a different Expo account
(which creates a new signing key, so do it before any Google Play upload).
Until it's done, the build step is skipped with a warning (the checks and rules
publishing still work). Do it from the Expo account that will own the app (see
"The signing key" in section 7):

```bash
cd mobile
npx eas-cli login
npx eas-cli init                                   # links the app; adds its projectId to app.json
npx eas-cli build -p android --profile preview     # first build: say yes to creating the signing key
```

Then commit the `app.json` change through a pull request. From then on every
merge into `main` starts a preview build.

**Running the checks yourself:**

```bash
cd mobile && npm run lint && npm run format:check && npm test   # the app
cd firebase && npm install && npm test                          # security rules (needs Java 11+)
```

Run both after any change to points, rules, venues data or legal text.

## Before launch checklist

For you (the business) to work through before Vitail goes to the public. Each item says
whether it's **Required before launch** or **Recommended**, why, and how.

**Summary**

- [ ] a. Business details in `mobile/src/config/client.js` (**Required**)
- [ ] b. Terms and Privacy Policy reviewed by someone with legal training; website copies updated and online (**Required**)
- [ ] c. Real partner venues and rewards added; "(Mock Data)" venues removed (**Required**)
- [ ] d. Ownership of the Firebase project, the Expo organisation (signing key) and the GitHub repository taken over (**Required**)
- [ ] e. Reviewers chosen for microchips and vet/council check-ins, with console access (**Required**)
- [ ] f. Google Play listing, if you publish on Google Play (**Required for Google Play**)
- [ ] g. Release tested on a couple of real Android phones (**Required**)
- [ ] h. Weather service terms checked for commercial use (**Required** if Vitail is a commercial service)
- [ ] i. Latest `firestore.rules` published (**Required**; automatic once item d's GitHub set-up is in place)
- [ ] j. App name, icon and colours checked (**Recommended**)
- [x] k. Test accounts created during development deleted (**Done**: none left)

### a. Business details (Required before launch)

**Why:** these appear in the app. The contact email currently shows the placeholder
**`[contact email]`**, which users will see.

| Setting in `mobile/src/config/client.js` | Currently | Where it appears |
|---|---|---|
| `contactEmail` | `[contact email]` | Help & FAQ ("Still need help? Email us at ..."), Terms and Conditions, Privacy Policy (how to contact you, ask for data, complain) |
| `businessName` | `Vitail` | Terms and Privacy Policy, as "we". Use your registered legal name, e.g. `Vitail Pty Ltd` |
| `website` | `https://vitail.online/` | Settings -> About Vitail |
| `governingState` | `Victoria` | Terms: which state's laws apply |
| `legalUpdated` | `24 October 2026` | "Last updated" on the Terms and Privacy Policy |

**How to change them on the GitHub website (no developer needed):**
1. Log in to github.com and open the Vitail repository.
2. Click `mobile` -> `src` -> `config` -> `client.js`.
3. Click the **pencil** icon ("Edit this file"), top right of the file.
4. Change **only the text between the quote marks**. For example, change
   `contactEmail: '[contact email]',` to `contactEmail: 'hello@vitail.online',`.
   Don't touch the field name before the colon, the quote marks, the comma at the end, or the lines starting with `//`.
5. Click **Commit changes...**. Choose **Create a new branch for this commit and start a pull request**, then **Propose changes**, then **Create pull request**.
6. Wait a few minutes until the pull request shows a **green tick** (the automatic checks passed). A red cross means something was typed wrongly (often a missing quote mark); click **Details** or ask a developer.
7. Click **Merge pull request**, then **Confirm merge**.
8. The `deploy.yml` workflow then builds a new APK automatically. About 15 minutes later it's on expo.dev -> jchu236s-team -> vitail -> **Builds** ([operations](docs/handover/operations.md#getting-a-new-apk)).

**For a developer:** edit `mobile/src/config/client.js` on a branch, run
`npm run lint && npm run format:check && npm test` in `mobile/`, open a pull request and merge it.

**Then update the website copies of the legal documents (developer):** in `mobile/`, run
`node scripts/export-legal.mjs`. It rewrites `docs/legal/TERMS.md` and
`docs/legal/PRIVACY_POLICY.md` with the new details; commit them through a pull request
and put the pages on your website. Do this every time the details or the legal text change.

**Check it worked:** install the new APK and open **Settings -> Help & FAQ** (scroll to
"Still need help?"), **Settings -> Terms and conditions** and **Settings -> Privacy policy**
(look for your email and business name), and **Settings -> About Vitail** (opens your website).

**Also update the user manual:** `docs/handover/user-manual.pdf` shows the contact email
in section 15 ("Still need help? Email [contact email]…"). It's a PDF, so change it in the
manual's source document, export a new PDF, and replace the file in the repository (on
GitHub: open `docs/handover/` -> **Add file** -> **Upload files**, choose the new PDF named
`user-manual.pdf`, then **Create a new branch and start a pull request** and merge it as above).

### b. Legal review (Required before launch)

**Why:** the Terms and Privacy Policy are a starting point written for the Privacy Act
1988 and the Australian Consumer Law, not legal advice. Google Play also needs a privacy
policy link.

1. Send `docs/legal/TERMS.md` and `docs/legal/PRIVACY_POLICY.md` to someone with legal training.
2. Make their changes as in [admin manual h and i](docs/handover/admin-manual.md#h-terms-and-conditions).
3. Update the website copies (item a) and publish the Privacy Policy on your website.

### c. Real venues and rewards (Required before launch)

**Why:** the app comes with 16 placeholder cafes and restaurants named "(Mock Data)".
Users would try to claim rewards at venues that don't exist.

1. Add your real partner venues and their rewards: [admin manual b-d](docs/handover/admin-manual.md#b-cafes).
2. Remove the placeholders: [admin manual](docs/handover/admin-manual.md#removing-the-mock-data-placeholders).
3. Check the dog parks list: [admin manual e](docs/handover/admin-manual.md#e-current-data).

### d. Ownership (Required before launch)

**Why:** whoever owns these accounts controls the app, its users' data and future
updates. The signing key matters most: Google Play only accepts updates signed with the
same key, so losing access to the Expo organisation means you can't update the app.

**Firebase project (`vitail-5ca42`):**
1. The current owner, Jeremy Chu (Product Owner), opens Firebase console -> ⚙️ **Project settings** -> **Users and permissions** -> **Add member**, enters your Google account and chooses **Owner**.
2. Accept the email invitation.
3. Jeremy then removes himself and the rest of the development team from the same page. Check that only your own accounts are left, and delete any old service account keys (section 3).

**Expo organisation (`jchu236s-team`, holds the app and its signing key):**
1. The current owner invites your Expo account to the organisation as **Owner** (expo.dev -> the organisation -> **Members**).
2. Accept the invitation. You can then remove the previous members, or ask for the organisation to be renamed.
3. Don't create a new Expo project for Vitail; that would create a new signing key.
4. Create a new robot token and replace the `EXPO_TOKEN` GitHub secret (section 8).
See Expo's [account types](https://docs.expo.dev/accounts/account-types/).

**GitHub repository (`IT-project-team1/project`):**
1. Create a GitHub account (and organisation if you like) for the business.
2. The current owner opens the repository -> **Settings** -> **General** -> **Danger Zone** -> **Transfer ownership**, and enters your account. See GitHub's [transferring a repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository).
3. Accept the transfer. The secrets in section 8 move with it; replace them with keys you created (item d Expo step 4, and a new `FIREBASE_SERVICE_ACCOUNT`).

**Google Play:** created by you (item f).

### e. Reviewers (Required before launch)

**Why:** microchips and vet/council check-ins wait for your team. Until someone reviews
them, users can't claim rewards or get those points.

1. Decide who reviews, and how often (for example daily).
2. Give each reviewer the **Editor** role: Firebase console -> ⚙️ **Project settings** -> **Users and permissions** -> **Add member**, enter their Google account, choose **Editor**. It's the simplest role that lets them open the console and edit the database. Editor can change most of the project (not billing or people), so give it only to people you trust, and remove them when they leave. A narrower custom role (only reading and editing the database) can be set up later in the Google Cloud console; see Firebase's [roles](https://firebase.google.com/docs/projects/iam/roles-predefined-product).
3. Give them the [admin manual, f and g](docs/handover/admin-manual.md#f-microchip-ids).

### f. Google Play (Required if you publish on Google Play)

**Why:** an APK link is fine for a pilot; Google Play is needed for the public. Steps for
building and the first upload are in [section 7](#building-for-google-play).

1. **Developer account:** sign up at [play.google.com/console/signup](https://play.google.com/console/signup) (one-off fee). An organisation account avoids the testing rule in step 6. [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435).
2. **Create the app** and upload the first production build (`.aab`) by hand.
3. **Store listing:** name, description, screenshots, and the privacy policy link (item b).
4. **Background location declaration and video:** Vitail uses location in the background. Explain that it tracks walks and keeps check-in timers running near dog parks, cafes and restaurants, with a notification. Record a short video of starting a walk, the "Use location in the background?" message, and the notification. [Google's guidance](https://support.google.com/googleplay/android-developer/answer/9799150).
5. **Data safety form:** fill it in from the Privacy Policy (location, account details, dog details; photos stay on the phone). [Google's guidance](https://support.google.com/googleplay/android-developer/answer/10787469).
6. **Content rating questionnaire:** [Google's guidance](https://support.google.com/googleplay/android-developer/answer/9898843).
7. **Testing:** new personal developer accounts must run a closed test with at least **12 testers for 14 days** before publishing to everyone. [Google's rules](https://support.google.com/googleplay/android-developer/answer/14151465), [setting up tests](https://support.google.com/googleplay/android-developer/answer/9845334).

### g. Test on real phones (Required before launch)

**Why:** release 1.0.0 was tested on an Android 15 emulator with simulated GPS, not yet on
a real phone, so real-world GPS, battery use and background tracking haven't been checked.

Install the latest APK on two different Android phones and check:
1. The Vitail icon appears; the app opens on Log in.
2. Sign up with the Terms and Privacy box ticked.
3. The app tour shows, and Skip works.
4. Dog setup suggests a goal, and Home shows it.
5. Walk outside for about 10 minutes with the phone locked: distance and points go up; the route shows on the Map.
6. Home, Today's Progress and History show the walk.
7. Check in and Claim a Reward load their lists.
8. Settings: Help & FAQ, Terms and Privacy Policy open; turn notifications on.
9. Log out and back in; the walk is still there.
10. Delete the test account (Settings -> Delete account).

Write down the date, phone model, Android version and result of each step.

### h. Weather service terms (Required if Vitail is commercial)

**Why:** heat warnings use the Open-Meteo forecast. Open-Meteo's free service is for
**non-commercial use** ([terms](https://open-meteo.com/en/terms)). For a commercial
service, take Open-Meteo's paid plan or ask a developer to switch providers in
`mobile/src/services/weather.js`. See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

### i. Security rules published (Required before launch)

Merging into `main` publishes `firebase/firestore.rules` automatically when it changes
(section 8). To check: Firebase console -> Firestore Database -> **Rules** shows the same
text as the file in GitHub.

### j. App name, icon and colours (Recommended)

Check `mobile/app.json` (`name`, and `android.package`, which can't change after the
first Google Play upload), `mobile/assets/brand/` and `mobile/src/theme/colors.js`
(section 2). Changes need a developer and a new build.

### k. Remove test accounts (Done)

The development team's test accounts have already been deleted, so there are no test
accounts left to delete. If you create test accounts yourself later, delete them in the
app (Settings -> Delete account), which removes the login and all of its data.
