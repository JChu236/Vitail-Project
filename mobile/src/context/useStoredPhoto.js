import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// A photo kept only on this phone (photos aren't uploaded: file storage needs
// Firebase's paid plan). Returns [photoUri, setPhotoUri] for the photo saved
// under `key`; setPhotoUri(null) removes it.
export default function useStoredPhoto(key) {
  const [photoUri, setPhotoUriState] = useState(null);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(key)
      .then((value) => {
        if (!cancelled) setPhotoUriState(value || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key]);

  const setPhotoUri = useCallback(
    (uri) => {
      setPhotoUriState(uri);
      (uri ? AsyncStorage.setItem(key, uri) : AsyncStorage.removeItem(key)).catch(() => {});
    },
    [key],
  );

  return [photoUri, setPhotoUri];
}
