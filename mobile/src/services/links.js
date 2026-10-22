import { Alert, Linking, Platform } from 'react-native';

// Opens a web page, map directions or email link in another app. If nothing
// can open it (no browser or maps app, or the link is wrong), says so rather
// than leaving the button doing nothing.
export function openLink(url) {
  return Linking.openURL(url).catch(() => {
    const title = 'Couldn’t open the link';
    const message = `Nothing on this device could open it. The link is:\n${url}`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  });
}
