import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';

export type Bucket = 'proofs' | 'avatars';

// Makes a photo smaller before upload (saves data and storage).
export async function resizeImage(uri: string, maxWidth: number, quality = 0.7): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: maxWidth });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: quality, format: SaveFormat.JPEG });
  return result.uri;
}

// Uploads a local JPEG to <bucket>/<userId>/<random>.jpg and returns the path.
export async function uploadJpeg(bucket: Bucket, userId: string, localUri: string): Promise<string> {
  const path = `${userId}/${Crypto.randomUUID()}.jpg`;
  const body = await new File(localUri).arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, body, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function deleteFiles(bucket: Bucket, paths: string[]) {
  if (paths.length === 0) return;
  await supabase.storage.from(bucket).remove(paths);
}

// Private buckets: we get a temporary link (valid 1 hour) to show an image.
export async function getSignedUrl(bucket: Bucket, path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}
