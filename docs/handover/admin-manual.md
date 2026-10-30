# Admin manual

How to run Vitail day to day. Almost everything is done in the **Firebase console**
in a web browser; no coding is needed unless a section says otherwise.

**Opening the database:** go to <https://console.firebase.google.com>, sign in, open the
project **vitail-5ca42**, then **Firestore Database -> Data**. The left column lists the
collections (`cafes`, `places`, `users` and so on); click one to see its documents, and a
document to see its fields.

![Firestore Database -> Data: the collections on the left (cafes, codes, microchips, places, users), the documents in cafes in the middle, and the fields of one venue on the right](screenshots/firestore-data.png)

*Left: the collections. Middle: the documents in the selected collection (here `cafes`). Right: the fields of the selected document (here the venue `paws-and-brew`).*

**Editing a field:** hover over the field, click the **pencil** icon, change the value,
click **Update**. **Adding a field:** click **+ Add field**, type the field name, choose
the type (string, number, boolean, map, timestamp...), enter the value, click **Add**.
Field names must be typed exactly as shown in this manual (they're case-sensitive).

Changes appear in everyone's app straight away (or the next time they open that screen).
There's no undo, so note the old value before changing anything important.

Contents:
[a. Dog parks](#a-dog-parks) -
[b. Cafes](#b-cafes) -
[c. Restaurants](#c-restaurants) -
[d. Rewards](#d-rewards) -
[e. Current data](#e-current-data) -
[f. Microchip IDs](#f-microchip-ids) -
[g. Vet and council codes](#g-vet-and-council-codes) -
[h. Terms and Conditions](#h-terms-and-conditions) -
[i. Privacy Policy](#i-privacy-policy) -
[j. Support details](#j-support-details) -
[k. Points values and limits](#k-points-values-and-limits) -
[l. Looking up a reward claim](#l-looking-up-a-reward-claim) -
[m. Helping users with their account](#m-helping-users-with-their-account) -
[n. Privacy requests](#n-privacy-requests) -
[o. Fixing mistakes](#o-fixing-mistakes) -
[p. Reviewer routine](#p-reviewer-routine)

## Place types the app supports

| `type` | Stored in | Minimum stay for a check-in | Check-in area | Can have rewards |
|---|---|---|---|---|
| `dog_park` (also used for dog beaches) | `places` | 5 minutes | Its own `radius`, 20-1000 m (150 m if not set) | No |
| `cafe` | `cafes` | 10 minutes | 80 m (fixed) | Yes |
| `restaurant` | `cafes` | 20 minutes | 80 m (fixed) | Yes |

Every cafe and restaurant in `cafes` is automatically a check-in place too. Stay times and
the 80 m area are fixed in the app and the security rules; changing them, or adding a
new type (for example vet clinics), needs a developer.

**Getting coordinates:** open Google Maps on a computer and click the exact spot (for a
dog park, the middle of the park). A card appears at the bottom with two numbers, like
`-37.798213, 144.996692`. The first number is `latitude` (negative in Australia), the
second is `longitude`. (Right-clicking the spot also shows them, as the first line of the
menu; clicking that line copies them.)

![Google Maps with the middle of Victoria Park, Abbotsford clicked: the card at the bottom shows the coordinates -37.798213, 144.996692](screenshots/google-maps-coordinates.png)

*Victoria Park, Abbotsford: latitude `-37.798213`, longitude `144.996692` (the numbers at the bottom of the card).*

**Opening hours** (`hours`, a map): one field per day, `mon`, `tue`, `wed`, `thu`, `fri`,
`sat`, `sun`. Each is a map with `open` and `close` as 24-hour text, e.g. `open: "07:00"`,
`close: "16:00"`. For a closed day, set the day to `null`. Check-ins only work while a
place is open.

## a. Dog parks

Collection: **`places`**.

### Fields

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `name` | string | Yes | `Footscray Park` | Shown in the app |
| `type` | string | Yes | `dog_park` | Always `dog_park` for parks and beaches |
| `label` | string | No | `Dog beach` | Shown instead of "Dog park" |
| `description` | string | No | `Off-leash dog beach on Port Phillip Bay.` | Shown on the list and the page |
| `address` | string | Yes | `Footscray VIC 3011` | Shown on the page |
| `latitude` | number | Yes | `-37.7936` | The centre of the park |
| `longitude` | number | Yes | `144.904982` | |
| `radius` | number | Recommended | `400` | Metres from the centre that count as "in the park", 20-1000. Make it reach the park's furthest edge |
| `hours` | map | No | see above | Leave it out if the park is always open (most are) |
| `imageUrl` | string | No | `https://...jpg` | A link to a photo hosted online (uploading photos to Firebase needs the paid plan), or leave `null` |
| `active` | boolean | Yes | `true` | `false` hides it |

### Add a dog park

1. **Firestore Database -> Data -> `places` -> + Add document.**
2. **Document ID:** click in the box and type a short ID with lowercase letters and hyphens, e.g. `princes-park-carlton`. (Don't use **Auto-ID**; a readable ID is easier to find later.)
3. Add each field from the table above with **+ Add field**, choosing the right type (string, number, boolean).
4. Click **Save**.
5. Open the app -> Home -> **Check in** and check the park appears (nearest places are listed first).

![The Add a document dialog for places: Document ID example-park, then the fields name (string) = Example Park and type (string) = dog_park](screenshots/add-dog-park.png)

*The "Add a document" dialog with the first two fields. Keep adding the rest of the fields from the table (scroll down in the dialog), then click **Save**.*

### Edit a dog park

Open `places` -> the park -> click the pencil next to the field -> change it -> **Update**.

### Remove a dog park

- **To hide it** (recommended): set `active` to `false`. Its history stays intact.
- **To delete it:** open it -> the three-dot menu at the top of the document -> **Delete document**. Past check-ins in users' History keep their points.

## b. Cafes

Collection: **`cafes`**.

### Fields

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `name` | string | Yes | `Paws & Brew` | Shown everywhere; staff see it on claims |
| `type` | string | Yes | `cafe` | `cafe` or `restaurant` |
| `description` | string | No | `Dog-friendly cafe with outdoor seating.` | |
| `address` | string | Yes | `12 Lygon St, Carlton VIC 3053` | |
| `latitude`, `longitude` | number | Yes | `-37.7983`, `144.961` | The venue's entrance. Rewards can only be claimed within 150 m of this point, and check-ins within 80 m |
| `phone` | string | No | `03 9000 0000` | |
| `hours` | map | Recommended | see above | Shown on the venue page; check-ins only while open |
| `alwaysOpen` | boolean | No | `true` | For a venue that never closes |
| `imageUrl` | string | No | `https://...jpg` | Photo link, or `null` (the app shows a cafe icon) |
| `rewards` | map | Yes, for rewards | see [d. Rewards](#d-rewards) | |
| `active` | boolean | Yes | `true` | `false` hides it and stops new claims and check-ins |

### Add a cafe

1. **Firestore Database -> Data -> `cafes` -> + Add document.**
2. **Document ID:** a short ID, e.g. `paws-and-brew`.
3. Add the fields from the table with **+ Add field**. For `hours`, choose type **map**, then add `mon`...`sun` inside it (each a map with `open` and `close`).
4. Add the rewards (see [d. Rewards](#d-rewards)).
5. Click **Save**.
6. In the app: Home -> **Redeem**, and check the cafe appears with its rewards; Home -> **Check in** shows it as a check-in place.

### Edit or remove a cafe

As for dog parks: pencil to edit; set `active` to `false` to hide; or **Delete document**.
Claims already made keep their code and points.

## c. Restaurants

Exactly the same as cafes, in the `cafes` collection, with `type` set to **`restaurant`**.
The only differences: a check-in needs a **20-minute** stay instead of 10, and the app
shows a restaurant icon until there's a photo.

No other venue types are supported. Adding one (for example vet clinics or pet shops)
needs a developer, because each type has its own stay time in the app and in the
security rules.

### Hiding a place without deleting it

Set **`active`** to **`false`** (a boolean, not the text "false"). The place disappears
from the app, and no one can check in or claim rewards there. Set it back to `true` to
show it again.

### Removing the "(Mock Data)" placeholders

The app comes with 16 placeholder venues named "Cafe1 (Mock Data)" ... "Restaurant F (Mock
Data)" (listed in [e. Current data](#e-current-data)). Before launch:

1. Add your real partner venues (above).
2. For each placeholder in `cafes`: open it -> three-dot menu -> **Delete document** (or set `active` to `false`).
3. Ask a developer to remove them from `mobile/src/data/cafes.json` too (the app shows that built-in copy for a moment while the live list loads). See [database.md](database.md#removing-or-replacing-the-mock-data-venues).

## d. Rewards

Rewards live **inside each venue**, in its `rewards` field (a map). Each reward is one
entry in that map: the entry's name is the reward's ID, and its value is a map with:

| Field | Type | Required | Example | Notes |
|---|---|---|---|---|
| `name` | string | Yes | `Regular Coffee` | Shown to the user and on the claim |
| `points` | number (whole) | Yes | `300` | The cost in points |
| `description` | string | No | `Any size, dine in or takeaway` | |
| `imageUrl` | string | No | `https://...jpg` | Photo link |
| `order` | number | No | `1` | Order on the venue page (lowest first) |

### Add a reward

1. `cafes` -> the venue -> the `rewards` field -> **+** (add field inside the map).
2. **Field name:** a short ID, e.g. `flat-white`. **Type:** map.
3. Inside it, add `name` (string), `points` (number), and optionally `description`, `imageUrl`, `order`.
4. Click **Add**.

![A venue's rewards map in the Firebase console: the venue paws-and-brew with rewards coffee (Regular Coffee, 300 points, order 1) and dog-treat (Dog Treat, order 2), each with description, imageUrl, name, order and points](screenshots/venue-rewards.png)

*The `rewards` map of a venue. Each reward (`coffee`, `dog-treat`) is a map with `description`, `imageUrl`, `name`, `order` and `points`.*

### Edit a reward

Change `name` or `points` with the pencil. A new price applies to the **next** claim;
claims already made keep the price they were made at.

### Remove a reward

Hover over the reward entry inside `rewards` -> the bin icon. Claims already made can
still be collected.

### Not supported

- **Daily redemption limits** (e.g. "20 a day"): not supported. To pause a reward, delete it, or hide the whole venue (`active: false`).
- **Expiry dates:** not supported. Remove the reward when the offer ends.
- **Active/inactive for a single reward:** not supported; only whole venues have `active`.

## e. Current data

From `mobile/src/data/places.json` and `cafes.json` (loaded into Firestore with the seed
script). Check-ins earn **+12 points**, once a day across all places.

### Dog parks and dog beaches (real places)

| ID | Name | Address | Latitude, longitude | Radius | Stay |
|---|---|---|---|---|---|
| `altona-dog-beach` | Altona Dog Beach (Dog beach) | Seaholme VIC 3018 | -37.863901, 144.851129 | 250 m | 5 min |
| `brighton-dog-beach` | Brighton Dog Beach (Dog beach) | Sandown Street, Brighton VIC 3186 | -37.90621, 144.98409 | 250 m | 5 min |
| `footscray-park` | Footscray Park | Footscray VIC 3011 | -37.7936, 144.904982 | 400 m | 5 min |
| `ruffey-lake-park` | Ruffey Lake Park | Templestowe VIC 3106 | -37.775691, 145.138278 | 740 m | 5 min |
| `fritsch-holzer-park` | Fritsch Holzer Park | Rose Street, Hawthorn East VIC 3123 | -37.828419, 145.050025 | 280 m | 5 min |
| `victoria-park-abbotsford` | Victoria Park | Abbotsford VIC 3067 | -37.798264, 144.996536 | 150 m | 5 min |
| `princes-park-caulfield` | Princes Park | Caulfield South VIC 3162 | -37.89393, 145.025157 | 310 m | 5 min |
| `green-gully-reserve` | Green Gully Reserve | Keilor Downs VIC 3038 | -37.721162, 144.817971 | 740 m | 5 min |
| `gardiners-reserve` | Gardiners Reserve | Burwood VIC 3125 | -37.857021, 145.102697 | 320 m | 5 min |
| `egan-reserve` | Egan Reserve | Coburg VIC 3058 | -37.752274, 144.980433 | 180 m | 5 min |

### Partner venues (all placeholders, "(Mock Data)")

Check-in area 80 m; rewards can be claimed within 150 m. No daily limits or expiry.

| ID | Name | Type (stay) | Address | Latitude, longitude | Rewards (points) |
|---|---|---|---|---|---|
| `paws-and-brew` | Cafe1 (Mock Data) | Cafe (10 min) | Union House, University of Melbourne, Parkville VIC 3010 | -37.7983, 144.961 | Regular Coffee 300; Dog Treat 180 |
| `green-leaf` | Cafe2 (Mock Data) | Cafe (10 min) | Lygon St, Carlton VIC 3053 | -37.8001, 144.9668 | Green Tea 250; Snack 200 |
| `corner-cafe` | Cafe3 (Mock Data) | Cafe (10 min) | Swanston St, Carlton VIC 3053 | -37.8045, 144.9631 | Latte 350; Cookie 150 |
| `cafe-4` | Cafe4 (Mock Data) | Cafe (10 min) | Royal Pde, Parkville VIC 3052 | -37.796, 144.959 | Flat White 300; Puppuccino 120 |
| `cafe-5` | Cafe5 (Mock Data) | Cafe (10 min) | Barry St, Carlton VIC 3053 | -37.802, 144.96 | Croissant 220; Long Black 280 |
| `cafe-6` | Cafe6 (Mock Data) | Cafe (10 min) | Rathdowne St, Carlton VIC 3053 | -37.799, 144.9705 | Cappuccino 300; Banana Bread 240; Dog Biscuit 100 |
| `cafe-7` | Cafe7 (Mock Data) | Cafe (10 min) | Queensberry St, Carlton VIC 3053 | -37.807, 144.966 | Espresso 200; Biscotti 130 |
| `cafe-8` | Cafe8 (Mock Data) | Cafe (10 min) | Princes St, Carlton North VIC 3054 | -37.793, 144.965 | Iced Coffee 320; Muffin 200 |
| `cafe-9` | Cafe9 (Mock Data) | Cafe (10 min) | La Trobe St, Melbourne VIC 3000 | -37.81, 144.962 | Chai Latte 300; Brownie 180 |
| `cafe-10` | Cafe10 (Mock Data) | Cafe (10 min) | Gatehouse St, Parkville VIC 3052 | -37.789, 144.956 | Hot Chocolate 280; Dog Water & Treat 90 |
| `restaurant-a` | Restaurant A (Mock Data) | Restaurant (20 min) | Union House, University of Melbourne, Parkville VIC 3010 | -37.7985, 144.9608 | Garlic Bread 220; Dog Bowl Meal 260 |
| `restaurant-b` | Restaurant B (Mock Data) | Restaurant (20 min) | Lygon St, Carlton VIC 3053 | -37.799, 144.9668 | Pasta Entree 450; Dog Gelato 150 |
| `restaurant-c` | Restaurant C (Mock Data) | Restaurant (20 min) | Lygon St, Carlton VIC 3053 | -37.802, 144.9668 | Margherita Slice 300; Pup Pizza Crust 120 |
| `restaurant-d` | Restaurant D (Mock Data) | Restaurant (20 min) | Lygon St, Carlton VIC 3053 | -37.805, 144.9665 | Bowl of Chips 250; Dog Treat Plate 160 |
| `restaurant-e` | Restaurant E (Mock Data) | Restaurant (20 min) | Elgin St, Carlton VIC 3053 | -37.7985, 144.968 | Spring Rolls 280; Chicken Bites for Dogs 170 |
| `restaurant-f` | Restaurant F (Mock Data) | Restaurant (20 min) | Swanston St, Carlton VIC 3053 | -37.8075, 144.963 | Kids Burger 400; Dog Patty 220 |

TODO: the live Firestore lists may have been edited in the console since they were
loaded; check `cafes` and `places` in the console for the current values.

## f. Microchip IDs

Rewards stay locked until the dog's microchip ID is confirmed by your team.

**Where it's saved:** `users` -> the user -> `verification` -> `microchip`, with fields
`number` (15 digits), `status` and `submittedAt`. The owner adds it during dog setup
(optional) or later in Dog profile. The app says the ID is on the dog's registration
papers or available from their vet.

**Finding pending ones:**
1. Firestore Database -> **Data** -> switch from **Panel view** to **Query builder** (top right of the Data tab).
2. **Query scope:** choose **Collection group**. **Collection group:** type `verification`.
3. Click **Run query**. The results appear below the form: every microchip from every user, with its `status`. Look for the ones that say `pending`. Each result's path includes the user's ID.

**To show only the pending ones,** add a condition before running it: under **Where**, field
`status`, operator `==`, type **string**, value `pending` (no quotation marks). This filter
needs a one-time index (below); without it the filtered query shows no results.

![The Query builder: Query scope Collection group, Collection group verification, and the condition status == string pending, with the Run query button](screenshots/query-builder-pending.png)

*The Query builder set up to show only pending microchips. Click **Run query**; the results appear below the form.*

**One-time set-up for the pending filter (an index):**
1. Firestore Database -> **Indexes** -> **Automatic** (top right) -> **Add exemption**. If asked for the index type, choose **Structured**.
2. **Collection ID:** `verification`. **Field path:** `status`. Click **Next**.
3. Under **Collection group** scope, set **Ascending** to **Enabled**. Leave the rest. **Save**.
4. Do the same for **Collection ID** `checkins`, **Field path** `status`, for vet and council check-ins.
5. Wait until the spinners are gone (a few minutes). The filter then works.

The index is free and doesn't affect the app. Without it, use the unfiltered query above.

**Checking it:** look the number up on an Australian pet microchip registry (for
example, the registry named on the dog's papers or the council registration), or ask the
owner for proof. TODO: the client to choose which registry or check her team will use.

**Marking it:**
1. Open the user's `verification` -> `microchip` document.
2. Pencil on `status` -> type `verified` (rewards unlock straight away) or `rejected` -> **Update**.
3. Optional: **+ Add field** `reviewNote` (string) with a short reason; the owner sees it.

Allowed `status` values: `pending`, `verified`, `rejected` (lowercase, exactly).

What the owner sees: "Pending", "Confirmed" (verified) or "Not confirmed" (rejected).
Once verified, the owner can't change the ID; if it needs changing, edit `number` here
and also the matching document in the `microchips` collection.

## g. Vet and council codes

Owners earn **+200 points** for a vet check-up (at most 2 a year, 60 days apart) and
**+300 points** for council registration (once a year).

**Where they appear:** `users` -> the user -> `checkins`. Each document is one request:

| Field | Meaning |
|---|---|
| `type` | `vet_check` or `council_registration` |
| `reference` | What the owner typed: the vet invoice, transaction or consult number, or the council registration number |
| `code` | Vitail's own code for the request (`VC...` vet, `CR...` council), which the owner can quote |
| `status` | `pending`, then `approved` or `rejected` |
| `submittedAt` | When it was sent |

To find all pending ones, use the Query builder as in section f, with **Collection
group** `checkins` (add `status == pending` to show only those waiting, once the index
for `checkins` is set up). Given only a code from the owner, open
`codes` -> that code to see the user ID (`uid`).

**Checking it:** contact the vet clinic or council and confirm the reference matches a
real visit or registration for this owner's dog. Reject obvious repeats (the app checks
the yearly limits, but the database doesn't).

**Approving or rejecting:**
1. Open the check-in document.
2. Pencil on `status` -> `approved` or `rejected` -> **Update**.
3. Optional: add `reviewNote` (string, a short reason) and `reviewedAt` (timestamp, today); the owner sees both in History.

**When points are given:** the next time the owner opens the app after approval, it adds
the points automatically (+200 or +300) and shows them in History -> Check-ins. Nothing
else is needed.

## h. Terms and Conditions

**Where the text is:** `mobile/src/data/legal.js` (the part starting `TERMS_AND_CONDITIONS`).
Your business name, contact email, website, state and "Last updated" date come from
`mobile/src/config/client.js`.

**Editing it on the GitHub website:**
1. Open the repository on github.com -> `mobile` -> `src` -> `data` -> `legal.js`.
2. Click the **pencil** icon (Edit this file).
3. Change only the words between quote marks. Keep every `'`, `` ` ``, `,`, `[` and `]` exactly where they are.
4. In `mobile/src/config/client.js`, change `legalUpdated` to today's date (same steps).
5. Click **Commit changes...**, choose **Create a new branch for this commit and start a pull request**, then **Propose changes** -> **Create pull request**.
6. Wait for the checks to show a green tick, then **Merge pull request**. A new APK is built automatically (see [operations](operations.md#getting-a-new-apk)).

**Website copies:** a developer then runs `node scripts/export-legal.mjs` in the `mobile`
folder, which updates `docs/legal/TERMS.md` and `PRIVACY_POLICY.md`, and puts them on your
website.

**Do users have to accept again?** No. Each account records the version it accepted at
sign-up (`legalAcceptedVersion`, compared with `LEGAL_VERSION` in `legal.js`), but the
app doesn't ask existing users to accept a changed version. If a change needs everyone
to agree again, a developer has to add that step (increase `LEGAL_VERSION` and show the
agreement screen to accounts with a lower version). Until then, tell users about
important changes another way, as the Terms and Privacy Policy say you will.

## i. Privacy Policy

Same as [h](#h-terms-and-conditions): the text is the `PRIVACY_POLICY` part of
`mobile/src/data/legal.js`, the contact details come from `config/client.js`, and the
website copy is `docs/legal/PRIVACY_POLICY.md`. Keep it in step with what the app
actually collects, and with the Google Play data safety form.

## j. Support details

All set in **`mobile/src/config/client.js`**:

| Setting | Currently | Shown in |
|---|---|---|
| `contactEmail` | `[contact email]` (a placeholder) | Help & FAQ ("Still need help? Email us at ..."), Terms, Privacy Policy |
| `businessName` | `Vitail` | Terms and Privacy Policy ("we") |
| `website` | `https://vitail.online/` | Settings -> About Vitail |
| `governingState` | `Victoria` | Terms (which state's laws apply) |

How to change them: [Before launch checklist, item a](../../HANDOVER.md#before-launch-checklist).

## k. Points values and limits

**Developer task.** The values are in two places that **must match**:

1. `mobile/src/services/pointsRules.js` (the app): `DAILY_ACTIVITY_CAP` (72), the amounts (`daily_goal` 20, `venue_checkin` 12, `vet_check` 200, `council_registration` 300, `streak_7` 20, `streak_30` 100) and the yearly limits.
2. `firebase/firestore.rules` (the server): the same amounts, and the walking points rule (8 per km, max 40).

Walking points per km are also in `mobile/src/services/walkMath.js`; check-in stay times
in `mobile/src/services/places.js` and the rules. Help & FAQ and the app tour read the
numbers from the code, so they update by themselves.

After a change: run both test suites, merge through a pull request (a new APK is built
and the rules are published automatically), and send users the new APK. Old app versions
will be refused by the new rules for anything that changed.

## l. Looking up a reward claim

Every reward claim has a **claim ID**: `VT` followed by 12 letters and numbers, for example
`VTU4OT4JKRTX26`. It's on the owner's claim screen ("CLAIM ID") and in their History.

### From a claim ID to the claim

1. Firestore Database -> Data -> **`codes`** -> open the document whose ID is the claim ID.
2. It has three fields:

| Field | Meaning |
|---|---|
| `kind` | `claim` for a reward claim (`checkin` for a vet or council request) |
| `uid` | The ID of the account that made it |
| `createdAt` | When the code was created |

3. Copy the `uid`. Go to **`users`** -> the document with that ID -> **`claims`** -> the document with the claim ID.

![A document in codes: CRAT2RMJA3XK97 with createdAt, kind checkin and uid](screenshots/codes-document.png)

*A code in `codes`. This one is a council registration request (`CR...`, so `kind` is `checkin`); a reward claim's code starts with `VT` and has `kind` `claim`. Copy the `uid` to find the account in `users`.*

### The claim's fields

| Field | Meaning |
|---|---|
| `claimId` | The claim ID (same as the document name) |
| `cafeId`, `cafeName` | The venue (its ID in `cafes`, and its name at the time of the claim) |
| `rewardId`, `rewardName` | The reward (its ID in the venue's `rewards`, and its name) |
| `points` | The price paid, in points |
| `status` | Where the claim is up to (below) |
| `held` | `true`: the points were put on hold when claiming (all claims from the current app). Claims made before holds existed don't have this field; their points were spent straight away |
| `createdAt` | When it was claimed |
| `collectedAt` | When it was swiped as collected (only once collected) |
| `cancelledAt` | When it was cancelled (only once cancelled) |

| `status` | Meaning | Points |
|---|---|---|
| `ready` | Claimed, not yet collected. The owner can still show it to staff, swipe to collect, or cancel | On hold: taken out of the owner's free points, not yet spent |
| `collected` | Swiped at the venue. The reward has been handed over | Spent |
| `cancelled` | The owner cancelled it before collecting. The claim ID no longer works | Given back |

A claim can only go from `ready` to `collected` or `cancelled`, once (the security rules
refuse anything else from the app).

[Screenshot: a claim document under users -> claims showing its fields]

### From a vet or council code to the request

The owner's request code starts with `VC` (vet check-up) or `CR` (council registration).

1. **`codes`** -> the document with that code. `kind` is `checkin`; copy the `uid`.
2. **`users`** -> that ID -> **`checkins`** -> the document with the same code.
3. Its fields are explained in [section g](#g-vet-and-council-codes).

## m. Helping users with their account

User accounts (email and password) are in **Firebase Authentication**, separate from the
data in Firestore. Open the Firebase console -> **Authentication** -> **Users**.

![Authentication -> Users: the search box (Search by email address, phone number, or user UID), one account's row with its User UID, and the row menu open showing Reset password, Disable account and Delete account](screenshots/authentication-users.png)

*Authentication -> Users. The search box finds an account by email or User UID; the menu at the end of a row has **Reset password**, **Disable account** and **Delete account**.*

### Find a user by email

Type the email address in the search box above the list ("Search by email address, phone
number, or user UID"). The row shows the account's
**User UID**, which is the same as its document ID in `users` in Firestore.

### Send a password reset

Users can do this themselves: on the log in screen, "Forgot password?". To send it for them:

1. Authentication -> Users -> find the user.
2. Open the menu at the end of their row -> **Reset password**.
3. Firebase emails them a link to choose a new password.

### Disable an account

Stops someone logging in, without deleting anything:

1. Authentication -> Users -> find the user -> row menu -> **Disable account**.
2. To let them back in: the same menu -> **Enable account**.

Their data in Firestore stays as it is. TODO: test how soon someone who is already
logged in is signed out after their account is disabled.

### Delete an account for someone who can't log in

The best way to delete an account is in the app (Settings -> Delete account), which removes
the login and all its data. If the user can't log in (for example they lost access to their
email), delete it in the console:

1. Authentication -> Users -> find the user and **copy their User UID**.
2. Row menu -> **Delete account**. This removes **only the login** (email and password).
   **It does not delete anything in Firestore.**
3. Then delete their data in Firestore, as in [section n, "Delete all of it"](#delete-all-of-it).

## n. Privacy requests

Users can ask to see or delete the information Vitail holds about them (the Privacy
Policy says how). This section lists where it is.

### Where one user's data is stored

With their **User UID** (from Authentication, [section m](#find-a-user-by-email)):

| Where | What |
|---|---|
| Authentication -> Users | Email address, password (stored by Google, never visible), name, sign-up and last sign-in dates |
| `users/{uid}` | Name, email, sign-up date, Terms accepted (version and date), dog details (`dog`), set-up and tour flags |
| `users/{uid}/walkState/summary` | Distance and walking points for each day, daily goal |
| `users/{uid}/walkState/wallet` | Points totals: awarded, held, spent |
| `users/{uid}/walkState/points` and `walkState/claims` | Older lists from earlier app versions (may not exist) |
| `users/{uid}/walks` | Each walk: date, start and end time, active time, distance, steps (not the route) |
| `users/{uid}/awards` | Each bonus: daily goal, streaks, check-ins, vet and council points |
| `users/{uid}/claims` | Each reward claim |
| `users/{uid}/checkins` | Vet and council requests, with the reference numbers they entered |
| `users/{uid}/visits` | When they arrived at check-in places (one document per place) |
| `users/{uid}/verification/microchip` | The dog's microchip number and its status |
| `codes` | One document per claim or request code, with `uid` = their ID |
| `microchips` | One document named after their dog's microchip number, with `uid` = their ID |

Not in Firebase: the dog's photo, their profile photo and their notification settings
stay **on their phone only** and are removed when they delete the app or the account.

### Give them a copy

1. Open each place in the table above and copy the fields (or take screenshots) into a document.
2. Send it to them using the email address on their account, after checking the request
   really comes from them.

TODO: there is no export tool in the project. For frequent requests, a developer can
write a small script using `firebase-admin` (already in `firebase/package.json`) to collect
one user's documents into a file.

### Delete all of it

The easiest way is for the user to delete the account in the app (Settings -> Delete
account): it removes everything in the table above, including the old lists, the `codes` and
`microchips` entries and the login, and clears the data saved on their phone. To do it in
the console instead (for example if they can't log in):

1. **`users`** -> their User UID. Open each of these and delete every document in it:
   `awards`, `claims`, `walks`, `checkins`, `visits`, `verification`, `walkState`.
   (A collection's menu has **Delete collection**.)
2. **`microchips`** -> the document named after their microchip number -> **Delete document**.
   This frees the number for another account.
3. **`codes`** -> delete each document whose ID is one of their claim or request codes
   (the document names you saw in `claims` and `checkins`). These only hold the ID and date,
   but deleting them removes the link to the account.
4. Delete the **`users`** document itself, then check that no collections are left under it.
5. Authentication -> Users -> their account -> **Delete account** (if not already done).

![A user's document in Data with the menu of one of its collections open, showing Delete collection](screenshots/delete-collection.png)

*Under a user, open the menu next to a collection to find **Delete collection**. Do this for each collection listed in step 1.*

## o. Fixing mistakes

The Firebase console isn't bound by the security rules, so your team can change anything.
That also means nothing stops a change that breaks the numbers, so follow these steps
exactly and note the old values first.

**How points add up.** The app works out the owner's balance from their records: walking
points (`walkState/summary`) plus their `awards`, minus claims that are `collected` (spent)
or `ready` (on hold). Separately, `walkState/wallet` keeps running totals (`awarded`,
`held`, `spent`) that the security rules use to check new claims don't go over the
balance. **When you change an award or a claim, update the wallet to match**, or the app and
the server will disagree.

### A microchip confirmed by mistake

1. `users/{uid}/verification/microchip` -> change `status` from `verified` to `rejected`
   (or `pending`). Rewards lock again straight away.
2. Optional: add `reviewNote` with a short reason; the owner sees it.
3. Claims already made while it was confirmed stay valid. Cancel them if needed (below).

### A vet or council check-in approved by mistake

**Order matters.** The app adds the points for any approved check-in that doesn't have its
award yet, so the check-in must stop being approved before the award is removed.

1. `users/{uid}/checkins/{code}` -> change `status` from `approved` to `rejected`.
   Optional: add a `reviewNote`.
2. If the points were already added: open `users/{uid}/awards` and find the document
   `checkin:{code}` (for example `checkin:VC7FWW3AGMVXWF`). Note its `points` (200 or 300),
   then **Delete document**.
3. `users/{uid}/walkState/wallet` -> reduce `awarded` by the same number of points.
4. If the owner has already spent those points, their balance can't go below zero in the app,
   and the security rules will refuse new claims until they've earned enough again.

If you only do step 1 before the owner next opens the app, the points are never added.

### Reversing a claim

**A claim that hasn't been collected yet (`status: ready`):** the owner can cancel it
themselves in the app (History -> Unclaimed -> the claim -> Cancel claim). To do it for them:
1. `users/{uid}/claims/{claimId}`: change `status` to `cancelled`, and add a timestamp field
   `cancelledAt` with the current time.
2. `users/{uid}/walkState/wallet`: reduce `held` by the claim's `points`.

**A collected claim that should be refunded (`status: collected`):**
1. Change `status` to `cancelled` and add `cancelledAt` (as above). The app then gives the
   points back to the owner, and History shows the claim as cancelled.
2. `walkState/wallet`: reduce `spent` by the claim's `points`.

Don't delete claim documents: the owner's History and the claim ID would disappear with no
record of what happened.

TODO: these claim and check-in reversals follow the code but haven't been tested end to end.
Try them on a demo account first (the demo account's claims and check-ins are safe to change).

### What needs a developer

- Changing point amounts or limits for everyone ([section k](#k-points-values-and-limits)).
- Changing how many points a walk earned: walking points must match the day's distance
  (8 per km, checked by the security rules), and the day's total feeds the balance. TODO: no
  tested procedure for correcting a day's walking points in the console; ask a developer.
- Anything that has to apply to many users at once.

## p. Reviewer routine

**How often:** at least every working day or two. The app tells owners their vet or council
check-in is "usually" checked "within a few days", and rewards stay locked until the
microchip is confirmed, so quick reviews matter.

**Each time:**
1. Firestore -> Data -> **Query builder** -> Collection group `verification`, run it, and
   note the ones with `status` `pending` ([section f](#f-microchip-ids)).
2. For each pending microchip: check the number (for example on a microchip registry or the
   dog's council registration), then set `status` to `verified` or `rejected`, with a
   `reviewNote` if rejected.
3. Query builder -> Collection group `checkins`, run it, and note the `pending` ones
   ([section g](#g-vet-and-council-codes)).
4. For each pending check-in: confirm the `reference` with the vet clinic or council, check
   the owner hasn't already had the yearly maximum (vet: 2 a year, 60 days apart; council:
   once a year), then set `status` to `approved` or `rejected`. Add `reviewNote` and
   `reviewedAt` if you like; the owner sees both.
5. Keep a simple log (date, user ID, what was checked, decision) in case a decision is
   questioned later. TODO: the client to decide where the team keeps this log.

**Spelling matters:** status values are lowercase and exact (`verified`, `rejected`,
`approved`, `pending`). Change the existing `status` field; don't add a second one.
