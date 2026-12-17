import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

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
  supportedLngs: supportedLanguages,
  interpolation: { escapeValue: false }, // React already protects against XSS
  initAsync: false, // texts are bundled, so we can start synchronously
});

// Used later in the profile to let the user switch language.
export function changeLanguage(code: LanguageCode) {
  return i18n.changeLanguage(code);
}

export default i18n;
