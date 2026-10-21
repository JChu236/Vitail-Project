import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// From Firebase console: Project settings > General > Your apps > Web app.
// A client apiKey is not a secret — access is controlled by Firestore security
// rules, not by hiding this value — so it's safe to commit.
export const firebaseConfig = {
  apiKey: 'AIzaSyDW9LNrEVzoE6SGKvWgg52O6EgYupprokM',
  authDomain: 'vitail-5ca42.firebaseapp.com',
  projectId: 'vitail-5ca42',
  storageBucket: 'vitail-5ca42.firebasestorage.app',
  messagingSenderId: '905516538645',
  appId: '1:905516538645:web:8c42902f8e8c9bf660271c',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth;
try {
  // initializeAuth must run only once per app instance; Fast Refresh can
  // re-execute this module without tearing the app down, throwing
  // `auth/already-initialized` on the second call. Fall back to getAuth(),
  // which just returns the existing instance.
  auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
} catch (e) {
  auth = getAuth(app);
}

export { auth };
export const db = getFirestore(app);
export default app;
