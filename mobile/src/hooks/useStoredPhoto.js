import { useCallback, useEffect, useState } from 'react';
import { readLocal, removeLocal, saveLocal } from '../services/deviceStorage';

// A photo kept only on this phone (photos aren't uploaded: file storage needs
// Firebase's paid plan). Returns [photoUri, setPhotoUri] for the photo saved
// under `key`; setPhotoUri(null) removes it.
export default function useStoredPhoto(key) {
  const [photoUri, setPhotoUriState] = useState(null);

  useEffect(() => {
    let cancelled = false;
    readLocal(key).then((value) => {
      if (!cancelled) setPhotoUriState(value || null);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const setPhotoUri = useCallback(
    (uri) => {
      setPhotoUriState(uri);
      if (uri) saveLocal(key, uri);
      else removeLocal(key);
    },
    [key],
  );

  return [photoUri, setPhotoUri];
}
