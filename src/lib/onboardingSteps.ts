import { type Href, router } from 'expo-router';

// One question per screen, only what the first list of quests needs. Everything else is
// explained and set up inside the app (see Guide and app/setup.tsx).
const ROUTES = { age: '/', city: '/city', interests: '/interests', name: '/name' } as const satisfies Record<string, Href>;

export type OnboardingStep = keyof typeof ROUTES;

const steps = Object.keys(ROUTES) as OnboardingStep[];

export const onboardingSteps = {
  total: steps.length,
  indexOf: (step: OnboardingStep) => steps.indexOf(step),
  goNext: (step: OnboardingStep) => {
    const next = steps[steps.indexOf(step) + 1];
    if (next) router.push(ROUTES[next]);
  },
};
