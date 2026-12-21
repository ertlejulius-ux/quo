import { router } from 'expo-router';

// Back that never gets stuck: when there is nothing to go back to (the app was
// opened from a link or a notification), go to the start screen instead.
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// Closes a stack of modals (for example quest + result) and ends on the tabs.
export function closeAll() {
  if (router.canDismiss()) router.dismissAll();
  else if (router.canGoBack()) router.back();
  else router.replace('/');
}
