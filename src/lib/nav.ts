import { type Href, router } from 'expo-router';

// Plain '/' could also mean the first page of sign-in or sign-up.
export const TODAY = '/(tabs)';

// Address inside the app, from a notification or a banner (with or without tagesquest://).
export function inAppHref(url: string): Href {
  const path = url.replace(/^tagesquest:\/\//, '/');
  return path === '/' ? TODAY : (path as Href);
}

// Back that never gets stuck: when there is nothing to go back to (the app was
// opened from a link or a notification), go to the start screen instead.
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace(TODAY);
}

// Closes a stack of modals (for example quest + result) and ends on the tabs.
export function closeAll() {
  if (router.canDismiss()) router.dismissAll();
  else if (router.canGoBack()) router.back();
  else router.replace(TODAY);
}
