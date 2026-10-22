// Uploads the partner cafes (mobile/src/data/cafes.json → `cafes`) and the
// check-in places (mobile/src/data/places.json → `places`) to Firestore, which
// every account reads. See README.md → Partner venues and Check-in places.
//
//   node seed-venues.mjs --key ~/Downloads/vitail-service-account.json
//   node seed-venues.mjs --key <file> --only places   # just one list (cafes or places)
//   node seed-venues.mjs --key <file> --overwrite     # also replace ones already there
//   node seed-venues.mjs --key <file> --only places --prune   # also remove ones no longer in the file
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node seed-venues.mjs --project demo-vitail
//
// By default only entries that aren't in Firestore yet are added, so changes
// made in the Firebase console (photos, hours, rewards) are kept. The key is a
// service account key (Project settings → Service accounts → Generate new
// private key). It's free, but keep it private and never commit it.
import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const overwrite = args.includes('--overwrite');
const prune = args.includes('--prune');
const keyPath = option('--key');
const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;

if (!keyPath && !emulator) {
  console.error('Pass --key <service-account.json> (or set FIRESTORE_EMULATOR_HOST to use the emulator).');
  process.exit(1);
}

const key = keyPath ? JSON.parse(readFileSync(keyPath, 'utf8')) : null;
initializeApp(key ? { credential: cert(key), projectId: key.project_id } : { projectId: option('--project') || 'demo-vitail' });
const db = getFirestore();

const lists = { cafes: 'cafes.json', places: 'places.json' };
const only = option('--only');
if (only && !lists[only]) {
  console.error('--only must be cafes or places.');
  process.exit(1);
}
for (const [name, file] of Object.entries(lists)) {
  if (only && only !== name) continue;
  const entries = JSON.parse(readFileSync(new URL(`../mobile/src/data/${file}`, import.meta.url), 'utf8'))[name];
  let added = 0;
  let replaced = 0;
  let kept = 0;
  let removed = 0;
  if (prune) {
    for (const doc of (await db.collection(name).get()).docs) {
      if (!(doc.id in entries)) { await doc.ref.delete(); removed += 1; }
    }
  }
  for (const [id, data] of Object.entries(entries)) {
    const ref = db.collection(name).doc(id);
    const exists = (await ref.get()).exists;
    if (exists && !overwrite) { kept += 1; continue; }
    await ref.set(data);
    if (exists) replaced += 1; else added += 1;
  }
  console.log(`${name}: ${added} added, ${replaced} replaced, ${kept} already there (kept)${prune ? `, ${removed} removed` : ''}${emulator ? ' [emulator]' : ''}`);
}
