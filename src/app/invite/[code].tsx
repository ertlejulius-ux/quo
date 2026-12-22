import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { LoadingView } from '@/components/StateViews';
import { useInviteStore } from '@/store/invite';

// Opened by an invite link: tagesquest://invite/AB3C9DE
// We keep the code and continue to the normal start. After sign-up and
// onboarding (or right away, if already logged in) it is redeemed.
export default function InviteLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const setPendingCode = useInviteStore((s) => s.setPendingCode);
  const saved = useInviteStore((s) => s.pendingCode);

  useEffect(() => {
    if (code) setPendingCode(code);
  }, [code, setPendingCode]);

  if (code && saved !== code.trim().toUpperCase()) return <LoadingView />;
  return <Redirect href="/" />;
}
