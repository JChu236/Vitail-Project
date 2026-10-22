// Uploads the partner cafes in mobile/src/data/cafes.json to the `cafes`
// collection in Firestore, which every account reads. See README.md → Partner venues.
//
//   node seed-cafes.mjs --key ~/Downloads/vitail-service-account.json
//   node seed-cafes.mjs --key <file> --overwrite   # also replace cafes already there
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node seed-cafes.mjs --project demo-vitail
//
// By default only cafes that aren't in Firestore yet are added, so changes made
// in the Firebase console (photos, hours, rewards) are kept. The key is a
// service account key (Project settings → Service accounts → Generate new
// private key). It's free, but keep it private and never commit it.
import { readFileSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const overwrite = args.includes('--overwrite');
const keyPath = option('--key');
const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;

if (!keyPath && !emulator) {
  console.error('Pass --key <service-account.json> (or set FIRESTORE_EMULATOR_HOST to use the emulator).');
  process.exit(1);
}

const key = keyPath ? JSON.parse(readFileSync(keyPath, 'utf8')) : null;
initializeApp(key ? { credential: cert(key), projectId: key.project_id } : { projectId: option('--project') || 'demo-vitail' });
const db = getFirestore();

const { cafes } = JSON.parse(readFileSync(new URL('../mobile/src/data/cafes.json', import.meta.url), 'utf8'));
let added = 0;
let replaced = 0;
let kept = 0;
for (const [id, cafe] of Object.entries(cafes)) {
  const ref = db.collection('cafes').doc(id);
  const exists = (await ref.get()).exists;
  if (exists && !overwrite) { kept += 1; continue; }
  await ref.set(cafe);
  if (exists) replaced += 1; else added += 1;
}
console.log(`cafes: ${added} added, ${replaced} replaced, ${kept} already there (kept)${emulator ? ' [emulator]' : ''}`);
