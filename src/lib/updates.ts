import * as Updates from 'expo-updates';

// Over-the-air updates (EAS Update): new JavaScript and texts without a store review.
// Publish with `npm run update:production -- --message "..."` (see docs/UPDATES.md).
//
// The admin setting `app.ota_strategy` decides what happens when an update is found:
//   "next_launch": download quietly, it is used on the next app start (default)
//   "immediate":   download and restart the app right away (for urgent fixes)
//   "off":         do not check while the app runs
export type OtaStrategy = 'next_launch' | 'immediate' | 'off';

let checking = false;

export async function checkForOtaUpdate(strategy: OtaStrategy): Promise<void> {
  if (__DEV__ || !Updates.isEnabled || strategy === 'off' || checking) return;
  checking = true;
  try {
    const result = await Updates.checkForUpdateAsync();
    if (!result.isAvailable) return;
    await Updates.fetchUpdateAsync();
    if (strategy === 'immediate') await Updates.reloadAsync();
  } catch {
    // No network or no update server configured: try again next time.
  } finally {
    checking = false;
  }
}
