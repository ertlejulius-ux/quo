import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { Platform } from 'react-native';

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

export async function mediaBytes(uri: string) {
  if (Platform.OS === 'web') {
    if (!/^(blob:|data:)/i.test(uri)) throw new Error('Expected local media');
    return (await fetch(uri)).arrayBuffer();
  }
  return new File(uri).arrayBuffer();
}

export async function selfieThumbnail(uri: string, width: number) {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  if (!result.base64) throw new Error('Missing image');
  return result.base64;
}

// Uploads a local JPEG to <bucket>/<userId>/<random>.jpg and returns the path.
export async function uploadJpeg(bucket: Bucket, userId: string, localUri: string): Promise<string> {
  const path = `${userId}/${Crypto.randomUUID()}.jpg`;
  const body = await mediaBytes(localUri);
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

// Private buckets: we get a temporary link (valid 1 hour at most) to show an image.
export async function getSignedUrl(bucket: Bucket, path: string, seconds = 60 * 60): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  if (error) throw error;
  return data.signedUrl;
}

// Many links in one request. Missing files are simply left out.
export async function getSignedUrls(bucket: Bucket, paths: string[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, 60 * 60);
  if (error) throw error;
  return Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
}
