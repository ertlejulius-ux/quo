import * as ImagePicker from 'expo-image-picker';

import { updateMyProfile } from '@/api/profile';
import { deleteFiles, resizeImage, uploadJpeg } from '@/api/storage';

// Lets the user pick a profile picture from the gallery (allowed for avatars,
// NOT for quest proofs). Returns the local image uri or null if cancelled.
export async function pickAvatar(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

// Shrinks, uploads and saves the new avatar. Deletes the old file.
export async function saveAvatar(userId: string, localUri: string, oldPath: string | null) {
  const small = await resizeImage(localUri, 512, 0.8);
  const path = await uploadJpeg('avatars', userId, small);
  await updateMyProfile(userId, { avatar_path: path });
  if (oldPath) await deleteFiles('avatars', [oldPath]);
  return path;
}
