import i18n from '@/i18n';

// Our database functions raise short codes like 'USERNAME_TAKEN'.
// This turns any error into a translated, friendly sentence.
const KNOWN_CODES = [
  'PHOTO_UNDER_REVIEW',
  'TOO_CLOSE_TO_HOME',
  'DAY_FULL',
  'NO_FREE_DAYS_LEFT',
  'EVENT_NOT_NOW',
  'TOO_LATE',
  'GROUP_NOT_FOUND', // before NOT_FOUND
  'GROUP_NAME',
  'GROUP_LIMIT',
  'GROUP_FULL',
  'USERNAME_TAKEN',
  'AGE_NOT_CONFIRMED',
  'TERMS_NOT_ACCEPTED',
  'INVALID_BIRTHDATE',
  'NO_QUESTS_AVAILABLE',
  'QUEST_NOT_ASSIGNED',
  'ALREADY_COMPLETED',
  'INVALID_PHOTO_PATH',
  'PHOTO_NOT_UPLOADED',
  'LOCATION_REQUIRED',
  'LOCATION_DENIED',
  'LOCATION_UNAVAILABLE',
  'LOCATION_INACCURATE',
  'LOCATION_REDUCED',
  'TOO_MANY_COMMENTS',
  'RATE_LIMIT',
  'ONBOARDING_INCOMPLETE',
  'OUT_OF_RANGE',
  'USER_NOT_FOUND',
  'CANNOT_ADD_SELF',
  'NOT_FRIENDS',
  'OTHER_CITY',
  'ALREADY_PAIRED',
  'INVITE_DECLINED',
  'INVITE_LIMIT',
  'DUEL_ALREADY_EXISTS',
  'DUEL_NOT_FOUND',
  'REQUEST_NOT_FOUND',
  'MOCK_LOCATION',
  'INVALID_INVITE_CODE',
  'INVITE_ALREADY_USED',
  'INVITE_TOO_LATE',
  'BANNED',
  'FORBIDDEN',
  'FEATURE_DISABLED',
  'NO_REROLLS_LEFT',
  'TOO_MANY_TAGS',
  'ALREADY_NUDGED',
  'NUDGE_LIMIT',
  'CHALLENGE_NOT_REACHED',
  'CHALLENGE_NOT_JOINED',
  'ALREADY_CLAIMED',
  'TITLE_REQUIRED',
  'INVALID_SLUG',
  'INVALID_TIER',
  'INVALID_VALUE',
  'INVALID_ROLE',
  'INVALID_AMOUNT',
  'INVALID_SLOT',
  'INVALID_ACTION',
  'INVALID_TARGET',
  'INVALID_TOKEN',
  'CANNOT_BAN_SELF',
  'CANNOT_CHANGE_OWN_ROLE',
  'QUEST_NOT_FOUND',
  'NETWORK',
  'NOT_FOUND', // last: it is part of longer codes like USER_NOT_FOUND
  'EVENT_DATE',
  'EVENT_LIMIT',
  'COLLECT_FAILED',
] as const;

export type ErrorCode = (typeof KNOWN_CODES)[number];

export class AppError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

export function getErrorCode(error: unknown): ErrorCode | null {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'object' && error && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
  // Supabase's sign-in calls wrap "no internet" in this.
  if (error instanceof Error && error.name === 'AuthRetryableFetchError') return 'NETWORK';
  const found = KNOWN_CODES.find((code) => message.includes(code));
  if (found) return found;
  if (/network request failed|fetch failed|failed to fetch/i.test(message)) return 'NETWORK';
  return null;
}

export function errorMessage(error: unknown): string {
  const code = getErrorCode(error);
  if (code) return i18n.t(`errors.${code}`);
  if (__DEV__) console.warn(error);
  return i18n.t('errors.generic');
}
