import { Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

// Opens the photo library with a square crop. Resolves to the picked image's
// URI, or null if the user cancelled or refused access (after telling them why).
// `purpose` finishes the sentence "Allow photo access to …".
export async function pickSquarePhoto(purpose) {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', `Allow photo access to ${purpose}.`);
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      // On web the picker hands back a blob: URL that dies on reload, so keep
      // the image data itself there instead.
      base64: Platform.OS === 'web',
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    if (Platform.OS === 'web' && asset.base64) {
      return `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
    }
    return asset.uri;
  } catch (err) {
    Alert.alert('Could not open photos', 'Something went wrong picking an image.');
    return null;
  }
}
