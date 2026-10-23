# Vitail: handover guide

This guide is for whoever takes over Vitail. It explains what to change to make
the app yours and how to run it day to day. You don't need to be a developer
for most of it. Steps that need a developer are marked **(developer)**.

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
- **Asking users to agree again:** if a change needs existing users to agree again, increase `LEGAL_VERSION` in `legal.js`. Each account records the version it agreed to.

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
  - **an Android preview build** (an APK for testers) is started on EAS. It doesn't wait for the build; the download link appears on expo.dev under the project's builds. Builds only run on merges because EAS's free plan has a monthly build limit;
  - **the security rules are published to Firebase**, but only if `firebase/firestore.rules` changed and the rules tests passed.

**Secrets for the automatic build and rules publishing.** GitHub keeps these
privately; set them in the repo under **Settings → Secrets and variables →
Actions → New repository secret**. Never put their values in the code.

| Secret | What it is | How to create it |
|---|---|---|
| `EXPO_TOKEN` | Lets GitHub start builds in the Expo account | expo.dev → **Account settings → Access tokens → Create**. Copy the token (it's only shown once) |
| `FIREBASE_SERVICE_ACCOUNT` | A key for a Google account that can only publish the security rules | Google Cloud console for the Firebase project → **IAM & Admin → Service accounts → Create service account**, give it the roles **Firebase Rules Admin** and **Firebase Viewer** → open it → **Keys → Add key → Create new key → JSON**. Paste the whole contents of the downloaded file as the secret, then delete the file |

If a key leaks, delete it where you created it and make a new one.

**One-time set-up before the automatic Android build works.** Until this is
done, the build step is skipped with a warning (the checks and rules publishing
still work). Do it from the Expo account that will own the app (see "The
signing key" in section 7):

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

- [ ] `mobile/src/config/client.js` has your business name, contact email and website
- [ ] Terms and Privacy Policy reviewed; `docs/legal/` regenerated and on your website
- [ ] Firebase project ownership transferred (or your own project connected)
- [ ] Latest `firestore.rules` published
- [ ] Real partner venues and rewards added; "(Mock Data)" venues removed
- [ ] Someone on your team ready to review microchips and vet/council check-ins
- [ ] App name, icon and colours checked in `app.json`, `assets/brand/` and `theme/colors.js`
- [ ] Expo account owned by the business; first production build run from it (it holds the signing key)
- [ ] Google Play listing: privacy policy link, background location declaration and video, data safety form, content rating
- [ ] Closed test done if the Play account needs it (12 testers, 14 days)
- [ ] Release build tested on a couple of real Android phones
