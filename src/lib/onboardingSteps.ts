import { type Href, router } from 'expo-router';

import { useFlag } from '@/store/remote';

// One question per screen. The order is defined here, so adding or moving a step
// only needs a change in this file (plus the screen itself).
export type OnboardingStep =
  | 'age'
  | 'city'
  | 'name'
  | 'username'
  | 'invite'
  | 'places'
  | 'terms';

// Photo and courage level are set later in the profile, reminders are offered after the first quest.
const ORDER: OnboardingStep[] = ['age', 'city', 'name', 'username', 'places', 'invite', 'terms'];

const ROUTES: Record<OnboardingStep, Href> = {
  age: '/',
  city: '/city',
  name: '/name',
  username: '/username',
  invite: '/invite-code',
  places: '/places',
  terms: '/terms',
};

export function useOnboardingSteps() {
  const invites = useFlag('invites');
  const steps = ORDER.filter((step) => step !== 'invite' || invites);
  return {
    steps,
    total: steps.length,
    indexOf: (step: OnboardingStep) => steps.indexOf(step),
    goNext: (step: OnboardingStep) => {
      const next = steps.includes(step) ? steps[steps.indexOf(step) + 1] : 'terms';
      if (next) router.push(ROUTES[next]);
    },
    hrefOf: (step: OnboardingStep) => ROUTES[step],
  };
}
