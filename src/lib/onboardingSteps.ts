import { type Href, router } from 'expo-router';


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
  | 'places'
  | 'terms';

const ORDER: OnboardingStep[] = ['age', 'city', 'courage', 'name', 'username', 'places', 'terms'];

const ROUTES: Record<OnboardingStep, Href> = {
  age: '/',
  courage: '/courage',
  city: '/city',
  name: '/name',
  username: '/username',
  photo: '/photo',
  invite: '/invite-code',
  reminders: '/reminders',
  places: '/places',
  terms: '/terms',
};

export function useOnboardingSteps() {
  const steps = ORDER;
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
