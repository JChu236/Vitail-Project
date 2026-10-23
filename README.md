# Vitail: dog walking rewards

An app for dog owners: track walks, earn points for walking, daily goals, streaks
and check-ins at dog parks, cafes and restaurants, and spend them on rewards at
partner venues. Built with React Native (Expo) and Google Firebase.

**Taking over the app? Start with [HANDOVER.md](HANDOVER.md).**

| Folder | What's in it |
|---|---|
| `mobile/` | The app (released for Android) |
| `firebase/` | Firestore security rules, their tests and the venue loading script ([README](firebase/README.md)) |
| `docs/legal/` | Website copies of the Terms and Conditions and Privacy Policy |

There's no separate server: the Firestore security rules check points, check-ins
and claims on Google's servers.

More detail:
- **Points system:** [mobile/POINTS_RULES.md](mobile/POINTS_RULES.md)
- **Suggested daily walk goal:** [mobile/WALK_GOAL.md](mobile/WALK_GOAL.md)
- **Maps, walk tracking and background location:** [mobile/MAP_WALK_SETUP.md](mobile/MAP_WALK_SETUP.md)
- **Reviewing users, venues and parks:** [firebase/README.md](firebase/README.md)
- **How the code is written and checked:** [CODING_STANDARDS.md](CODING_STANDARDS.md)

```bash
cd mobile && npm install && npx expo start
```
