# Vitail: dog walking rewards

An app for dog owners: track walks, earn points for walking, daily goals, streaks
and check-ins at dog parks, cafes and restaurants, and spend them on rewards at
partner venues. Built with React Native (Expo) and Google Firebase.

**Taking over the app? Start with [HANDOVER.md](HANDOVER.md).**

| Folder | What's in it |
|---|---|
| `mobile/` | The app (Android, iPhone and web) |
| `firebase/` | Firestore security rules, their tests and the venue loading script ([README](firebase/README.md)) |
| `docs/legal/` | Website copies of the Terms and Conditions and Privacy Policy |
| `backend/` | A placeholder for a server that was never needed: the Firestore security rules check points, check-ins and claims on Google's servers instead |

More detail:
- **Points system:** [mobile/POINTS_RULES.md](mobile/POINTS_RULES.md)
- **Maps, walk tracking and background location:** [mobile/MAP_WALK_SETUP.md](mobile/MAP_WALK_SETUP.md)
- **Reviewing users, venues and parks:** [firebase/README.md](firebase/README.md)

```bash
cd mobile && npm install && npx expo start
```
