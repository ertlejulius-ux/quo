import { type Href, router } from 'expo-router';
import { useMemo } from 'react';

import { useFlag } from '@/store/remote';

// One question per screen. The order is defined here, so adding or moving a step
// only needs a change in this file (plus the screen itself).
export type OnboardingStep =
  | 'age'
  | 'courage'
  | 'city'
  | 'name'
  | 'username'
  | 'photo'
  | 'invite'
  | 'reminders'
  | 'terms';

const ORDER: OnboardingStep[] = ['age', 'courage', 'city', 'name', 'username', 'photo', 'invite', 'reminders', 'terms'];

const ROUTES: Record<OnboardingStep, Href> = {
  age: '/',
  courage: '/courage',
  city: '/city',
  name: '/name',
  username: '/username',
  photo: '/photo',
  invite: '/invite-code',
  reminders: '/reminders',
  terms: '/terms',
};

export function useOnboardingSteps() {
  const invitesEnabled = useFlag('invites');
  const steps = useMemo(() => ORDER.filter((s) => s !== 'invite' || invitesEnabled), [invitesEnabled]);
  return {
    steps,
    total: steps.length,
    indexOf: (step: OnboardingStep) => steps.indexOf(step),
    goNext: (step: OnboardingStep) => {
      const next = steps[steps.indexOf(step) + 1];
      if (next) router.push(ROUTES[next]);
    },
    hrefOf: (step: OnboardingStep) => ROUTES[step],
  };
}
