import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

// Photos that wait for internet. The system may empty the cache at any time, so they move
// to the app's own folder. Only the name is remembered: the path changes with every update.
const folder = () => new Directory(Paths.document, 'waiting');

export async function keepFile(uri: string, name: string): Promise<string> {
  if (Platform.OS === 'web') return uri;
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  await new File(uri).move(new File(dir, name));
  return name;
}

export const fileUri = (name: string) => (Platform.OS === 'web' ? name : new File(folder(), name).uri);

export const hasFile = (name: string) => Platform.OS === 'web' || new File(folder(), name).exists;

export function dropFiles(names: string[]) {
  if (Platform.OS === 'web') return;
  for (const name of names) {
    try {
      const file = new File(folder(), name);
      if (file.exists) file.delete();
    } catch {
      // Already gone.
    }
  }
}
