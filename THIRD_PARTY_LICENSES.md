# Third-party licences

Vitail uses the open-source packages and online services below. Each keeps its own
licence or terms. Licences were read from each package's `package.json` in
`node_modules` (versions as installed for release 1.0.0). Indirect dependencies (the
packages these depend on) have their own licences, listed in their folders under
`node_modules`.

## App packages (`mobile/package.json`)

Included in the app:

| Package | Version | Licence |
|---|---|---|
| @expo/vector-icons | 15.1.1 | MIT |
| @maplibre/maplibre-react-native | 11.5.0 | MIT |
| @react-native-async-storage/async-storage | 2.2.0 | MIT |
| @react-native-community/datetimepicker | 9.1.0 | MIT |
| @react-navigation/bottom-tabs | 7.18.17 | MIT |
| @react-navigation/native | 7.5.0 | MIT |
| @react-navigation/native-stack | 7.20.0 | MIT |
| expo | 57.0.31 | MIT |
| expo-constants | 57.0.22 | MIT |
| expo-dev-client | 57.0.20 | MIT |
| expo-font | 57.0.4 | MIT |
| expo-image-picker | 57.0.20 | MIT |
| expo-keep-awake | 57.0.2 | MIT |
| expo-location | 57.0.22 | MIT |
| expo-notifications | 57.0.23 | MIT |
| expo-sensors | 57.0.3 | MIT |
| expo-status-bar | 57.0.1 | MIT |
| expo-system-ui | 57.0.4 | MIT |
| expo-task-manager | 57.0.21 | MIT |
| firebase | 12.18.0 | Apache-2.0 |
| maplibre-gl | 5.24.0 | BSD-3-Clause |
| react | 19.2.3 | MIT |
| react-dom | 19.2.3 | MIT |
| react-native | 0.86.3 | MIT |
| react-native-safe-area-context | 5.7.0 | MIT |
| react-native-screens | 4.26.2 | MIT |
| react-native-svg | 15.15.4 | MIT |
| react-native-web | 0.21.2 | MIT |

Development tools only (not included in the app):

| Package | Version | Licence |
|---|---|---|
| @babel/core | 7.29.7 | MIT |
| @babel/plugin-transform-react-jsx | 7.29.7 | MIT |
| eslint | 9.39.5 | MIT |
| eslint-config-expo | 58.0.4 | MIT |
| eslint-config-prettier | 10.1.8 | MIT |
| globals | 16.5.0 | MIT |
| prettier | 3.9.10 | MIT |

## Security rules tools (`firebase/package.json`)

Development tools only:

| Package | Version | Licence |
|---|---|---|
| @firebase/rules-unit-testing | 5.0.2 | Apache-2.0 |
| firebase | 12.19.0 | Apache-2.0 |
| firebase-admin | 13.10.0 | Apache-2.0 |
| firebase-tools | 13.35.1 | MIT |

## Online services

| Service | Used for | Terms |
|---|---|---|
| Google Firebase (Authentication, Cloud Firestore) | Accounts and data, hosted in australia-southeast2 (Melbourne) | [Firebase terms](https://firebase.google.com/terms) |
| Expo and EAS Build | Building the Android app; holds the signing key | [Expo terms](https://expo.dev/terms) |
| MapLibre (maplibre-gl, maplibre-react-native) | Drawing the map in the app | Open source (BSD-3-Clause and MIT, above) |
| OpenFreeMap | Map tiles and style (`tiles.openfreemap.org`) | [openfreemap.org](https://openfreemap.org). Free, no key |
| OpenStreetMap data (in the OpenFreeMap tiles) | Streets, parks and places on the map | © OpenStreetMap contributors, [Open Database License (ODbL)](https://www.openstreetmap.org/copyright). The attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap" is shown on the map and must stay visible |
| Open-Meteo | Weather forecast for heat warnings | [Open-Meteo terms](https://open-meteo.com/en/terms). TODO: check the terms for commercial use before launch (Open-Meteo's free API is for non-commercial use) |
| Google Maps | "Get directions" link only (opens Google Maps) | Google's terms apply in Google Maps |
| GitHub and GitHub Actions | Code hosting, checks and automatic builds | GitHub's terms |

## Data

| Data | Source |
|---|---|
| Dog breeds (`mobile/src/data/breeds.json`, 288 breeds) | Each breed is marked with its source: "AKC" (American Kennel Club breed information) or "estimate". TODO: confirm the AKC data may be used in a commercial app |
| Dog park and beach areas (`mobile/src/data/places.json`) | Worked out from park outlines in OpenStreetMap (ODbL, © OpenStreetMap contributors) |
