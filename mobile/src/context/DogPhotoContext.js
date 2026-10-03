import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DogPhotoContext = createContext(null);

// The dog's photo stays device-local (no Firebase Storage yet — see
// DogProfileScreen), but it still needs to be shared between the Home screen
// avatar and the Dog Profile pop-up, and survive app restarts per account.
export function DogPhotoProvider({ children, storageId }) {
  const [photoUri, setPhotoUriState] = useState(null);
  const [ready, setReady] = useState(false);
  const key = `vitail:dogPhoto:v1:${storageId}`;

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key)
      .then((value) => {
        if (mounted) setPhotoUriState(value || null);
      })
      .finally(() => {
        if (mounted) setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, [key]);

  function setPhotoUri(uri) {
    setPhotoUriState(uri);
    if (uri) {
      AsyncStorage.setItem(key, uri).catch(() => {});
    } else {
      AsyncStorage.removeItem(key).catch(() => {});
    }
  }

  return (
    <DogPhotoContext.Provider value={{ photoUri, setPhotoUri, ready }}>
      {children}
    </DogPhotoContext.Provider>
  );
}

export function useDogPhoto() {
  const ctx = useContext(DogPhotoContext);
  if (!ctx) {
    throw new Error('useDogPhoto must be used within a DogPhotoProvider');
  }
  return ctx;
}
