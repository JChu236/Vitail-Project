# Map and walk tracking

The Map tab shows a live map with your location (blue dot) and draws each walk's
route as a copper line. The map is **MapLibre** with the free **OpenFreeMap**
style, built from OpenStreetMap data. It needs no key, account or card, and has no usage limits.

| Where the app runs                              | Map                                                              | Walk tracking                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Development / store build** (iPhone, Android) | MapLibre                                                         | **In the background too**, with a "Walk in progress" notification on Android |
| **Expo Go** (iPhone, Android)                   | A note instead (MapLibre is native code Expo Go doesn't include) | While the app is open (screen kept awake)                                    |
| **Web** (localhost)                             | MapLibre GL                                                      | While the page is open                                                       |

Walk tracking works the same way everywhere:

- **Starting:** a walk can only start once GPS is accurate (within 30 m). Start Walk on Home only starts if it is; otherwise it opens the Map tab and waits.
- **Bad readings:** inaccurate readings and jumps over 3.5 m/s are ignored.
- **Vehicle speed:** a walk ends automatically above 25 km/h, after 2 readings in a row, and is saved up to that point. A "Walk terminated" message shows on the Map tab; if the app was in the background or closed, a notification says so too, and the message shows when the app reopens. To try it on the emulator, give the speed in knots: `adb emu geo fix <longitude> <latitude> 0 8 65`. Without it the emulator reports a speed of 0.
- **Reopening the app:** if the app is closed mid-walk, the walk is restored when it reopens.

## See the map

### In the browser (quickest)

```bash
cd mobile
npx expo start --web
```

### On an Android emulator or phone (development build)

You need Android Studio's SDK and an emulator once. Then:

```bash
cd mobile
npx expo run:android
```

1. **Build and install:** this builds Vitail, installs it on the running emulator (or a connected phone with USB debugging), and starts the dev server. Later changes to JavaScript reload instantly. Re-run it only after adding native packages.
2. **Set a location on the emulator:** go to **⋯ (Extended controls) → Location**. A route there can be played to simulate a walk.
3. **Or from the terminal:** `adb emu geo fix <longitude> <latitude>`.

### In the cloud with EAS (no Android Studio needed)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --profile development --platform android   # install the APK it gives you
npx expo start --dev-client
```

### iPhone

`npx expo run:ios` builds for the iOS simulator (needs Xcode). For a real iPhone, use EAS with an Apple developer account.

## Background tracking

Background tracking works only in development and store builds, not Expo Go:

1. **Allow background location:** start a walk and allow location **"All the time"** when asked. Android asks for it after "While using the app".
2. **Check it keeps tracking:** lock the phone and walk. On Android a "Walk in progress" notification stays while tracking. Reopen the app, and the walk and route include the time the phone was locked.
3. **If background location is refused:** walks still work while the app is open, and the Map tab explains how to allow it.

## Check-in timers in the background

Check-in timers (dog parks, cafes, restaurants) keep going while Vitail is in
the background, as long as it hasn't been swiped away. This only works in
development and store builds, with location set to "All the time" (the Check in
page has a **Turn on** button for this).

- **When it runs:** Android only lets a background location watch start while
  the app is open. So it starts as soon as it's useful (a timer is running, or
  you're within 500 m of a place, and you haven't checked in today), then
  carries on when you switch away. Android shows a "Check-in timer on"
  notification while it runs.
- **When it stops:** after you check in, when you're no longer near a place,
  after 2 hours, or when the app is swiped away.
- **Files:** `src/services/placeCheckinTracker.js` and `src/tasks/placeCheckinTask.js`,
  used by `src/context/PlaceVisitsContext.js`.

## Files

- **Map tab:** `src/screens/MapScreen.js`. It shows the map, stats, pace, location messages, GPS readiness and the walk-end summary.
- **Phone map:** `src/components/WalkMap.native.js` (MapLibre, with a note in Expo Go).
- **Web map:** `src/components/WalkMap.web.js` (MapLibre GL).
- **Map style, starting point and route shape:** `src/services/mapStyle.js`.
- **Tracking modes, saving the walk in progress, permissions:** `src/services/walkTracker.js`.
- **Background task:** `src/tasks/walkLocationTask.js`, registered in `index.js`.
- **The single source of truth for walks, distance and points:** `src/context/WalkContext.js`.
- **GPS filtering, speed limit, pace:** `src/services/walkMath.js`.
- **Location before a walk:** `src/hooks/useLiveLocation.js`.
- **Background location permissions and the MapLibre plugin:** `app.json`.
- **Native folders:** `android/` and `ios/` are generated from `app.json` (and ignored by git).
