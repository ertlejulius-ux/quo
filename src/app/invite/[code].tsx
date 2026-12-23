import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { LoadingView } from '@/components/StateViews';
import { useMyProfile } from '@/hooks/queries';
import { TODAY } from '@/lib/nav';
import { useInviteStore } from '@/store/invite';
import { useSessionStore } from '@/store/session';

// Opened by an invite link: tagesquest://invite/AB3C9DE
// We keep the code and continue to the normal start. After sign-up and
// onboarding (or right away, if already logged in) it is redeemed.
export default function InviteLinkScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const setPendingCode = useInviteStore((s) => s.setPendingCode);
  const session = useSessionStore((s) => s.session);
  const profile = useMyProfile();
  const saved = useInviteStore((s) => s.pendingCode);

  useEffect(() => {
    if (code) setPendingCode(code);
  }, [code, setPendingCode]);

  if (code && saved !== code.trim().toUpperCase()) return <LoadingView />;
  if (!session) return <Redirect href="/(auth)" />;
  if (profile.data?.age_blocked) return <Redirect href="/blocked" />;
  return <Redirect href={profile.data?.onboarding_completed_at ? TODAY : '/(onboarding)'} />;
}
