import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { cities } from '@/lib/cities';
import de from './locales/de.json';
import en from './locales/en.json';

// To add a language (e.g. French):
// 1. copy en.json to fr.json and translate the texts
// 2. import it above and add it to `resources`
export const resources = {
  de: { translation: de },
  en: { translation: en },
} as const;

export type LanguageCode = keyof typeof resources;
export const supportedLanguages = Object.keys(resources) as LanguageCode[];
export const fallbackLanguage: LanguageCode = 'en';

function isSupported(code: string | null | undefined): code is LanguageCode {
  return !!code && (supportedLanguages as string[]).includes(code);
}

// Picks the first device language we support, otherwise English.
export function getDeviceLanguage(): LanguageCode {
  for (const locale of getLocales()) {
    if (isSupported(locale.languageCode)) return locale.languageCode;
  }
  return fallbackLanguage;
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources,
  lng: getDeviceLanguage(),
  fallbackLng: fallbackLanguage,
  parseMissingKeyHandler: key => key.startsWith('cities.') ? cities.get(key.slice(7))?.name ?? key : key,
  supportedLngs: supportedLanguages,
  interpolation: { escapeValue: false }, // React already protects against XSS
  initAsync: false, // texts are bundled, so we can start synchronously
  react: { bindI18nStore: 'added' }, // re-render when the team changes a text remotely
});

// ---------- Text changes from the admin area ----------
// The team can change any app text without a new release (admin -> Texts).
// The key is the same as in the JSON files, e.g. "today.allDone".
const overridden: Partial<Record<string, string[]>> = {};

function bundledText(lang: string, key: string): string | undefined {
  const bundle = (resources as Record<string, { translation: unknown }>)[lang]?.translation;
  let node: unknown = bundle;
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function applyTextOverrides(lang: string, overrides: Record<string, string> | undefined) {
  if (!isSupported(lang)) return;
  const next = overrides ?? {};
  // Put back the original text where an override was removed.
  const restore: Record<string, string> = {};
  for (const key of overridden[lang] ?? []) {
    if (!(key in next)) {
      const original = bundledText(lang, key);
      if (original !== undefined) restore[key] = original;
    }
  }
  const changes = { ...restore, ...next };
  overridden[lang] = Object.keys(next);
  if (Object.keys(changes).length > 0) i18n.addResources(lang, 'translation', changes);
}

// Used later in the profile to let the user switch language.
export function changeLanguage(code: LanguageCode) {
  return i18n.changeLanguage(code);
}

export default i18n;
