import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Platform, Share, type ViewInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { InviteInfo } from '@/api/types';
import i18n from '@/i18n';
import { getConfig } from '@/store/remote';

// Sharing = the most important growth channel: every shared card and invite
// link carries the personal invite code.

export function inviteMessage(invite: Pick<InviteInfo, 'code' | 'link'>): string {
  const hashtag = getConfig<string>('share.hashtag', '');
  return i18n.t('share.inviteMessage', { link: invite.link, code: invite.code, hashtag }).trim();
}

export async function shareInvite(invite: Pick<InviteInfo, 'code' | 'link'>) {
  await Share.share({ message: inviteMessage(invite) });
}

export async function copyToClipboard(text: string) {
  await Clipboard.setStringAsync(text);
}

// Up to build 3 the app may not write to the photo library, and "Save image" in the share
// sheet would close it. From the next build on the permission text is there (app.json).
const canSave = Number(Constants.platform?.ios?.buildNumber ?? 0) > 3;
const hidden = ['AssignToContact', ...(canSave ? [] : ['SaveToCameraRoll'])].map((name) => `com.apple.UIKit.activity.${name}`);

// Takes a picture of a view and opens the share sheet (Instagram, WhatsApp, ...).
export async function shareViewAsImage(view: RefObject<ViewInstance | null>): Promise<void> {
  const uri = await captureRef(view, { format: 'jpg', quality: 0.95, result: 'tmpfile' });
  if (Platform.OS !== 'ios') {
    await Sharing.shareAsync(uri, { mimeType: 'image/jpeg' });
    return;
  }
  // Not awaited: iOS gives no answer when someone picks an app and then changes their mind there.
  Share.share({ url: uri.startsWith('file:') ? uri : `file://${uri}` }, { excludedActivityTypes: hidden }).catch(() => undefined);
}
