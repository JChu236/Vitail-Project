# Map Walk setup (Expo Go)

The project now uses the existing `WalkContext` as the single source of truth for GPS distance, daily points, persistence, steps, pause/resume, tasks and the walk summary.

## Run in PowerShell

```powershell
cd "C:\path\to\project\mobile"
npm.cmd install
npx.cmd expo start --go --lan -c
```

Scan the QR code with Expo Go. Allow location and physical-activity permission when prompted.

If LAN mode cannot connect, use:

```powershell
npx.cmd expo start --go --tunnel -c
```

## Automated verification

```powershell
npm.cmd test
npx.cmd expo export --platform android
```

The tests cover time formatting, Haversine distance, GPS filtering, state transitions, pause accounting, Summary values, map bridge protocol validation and removal of Map demo data.

## Map service

The in-app map uses Leaflet with OpenStreetMap tiles inside `react-native-webview`. On Android devices without Google Mobile Services (including Huawei devices), a `LocationServices.API` / `SERVICE_INVALID` failure automatically switches real GPS collection to WebView geolocation. No simulated route is used. An internet connection is still required to load map scripts and tiles.
