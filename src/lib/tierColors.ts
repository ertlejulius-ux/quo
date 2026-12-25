import type { CardKind } from '@/api/choices';
import type { QuestTier } from '@/api/types';

// Poster colours by difficulty. Deep, solid colours (no gradients). Light text
// stays readable on all of them, in both light and dark mode.
export const tierColors: Record<QuestTier, string> = {
  easy: '#17583C', // forest
  explore: '#0C5563', // petrol
  social_light: '#8A4B12', // ochre
  brave: '#7A1D38', // bordeaux
  boss: '#45268A', // violet
};

// The quests of the day by kind: the same deep colours, each card its own.
export const cardColors: Record<CardKind, string> = {
  city: '#17583C',
  own: '#0C5563',
  brave: '#7A1D38',
  friends: '#45268A',
  home: '#8A4B12',
  mine: '#2B4778',
  together: '#6D2A5E',
};

// Text on the poster. Brighter than the generic muted text so it also passes on the lighter colours.
export const posterText = { strong: '#FFFFFA', soft: '#E6E8E1', ink: '#161615', line: '#FFFFFA55' } as const;

// Colour of an event by kind. Used for the bar and the label on event cards.
export const kindColors = {
  campus: '#0C5563',
  music: '#45268A',
  party: '#86205F',
  film: '#7A1D38',
  culture: '#8A4B12',
  market: '#17583C',
  sport: '#2B4778',
  personal: '#3B3A33',
} as const;
