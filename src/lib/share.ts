import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Share, type ViewInstance } from 'react-native';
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

// Takes a picture of a view (the share card) and opens the share sheet
// (Instagram story, WhatsApp, ...). Falls back to sharing text.
export async function shareViewAsImage(
  view: RefObject<ViewInstance | null>,
  fallbackMessage: string,
): Promise<void> {
  try {
    if (!view.current) throw new Error('no view');
    const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      dialogTitle: i18n.t('share.dialogTitle'),
      UTI: 'public.png',
    });
  } catch {
    await Share.share({ message: fallbackMessage });
  }
}
