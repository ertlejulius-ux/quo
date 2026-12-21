// Makes TypeScript know every translation key.
// A typo like t('tabs.todya') then shows a red error in the editor.
import 'i18next';

import type de from './locales/de.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: Omit<typeof de, "cities"> & { cities: Record<string, string> } };
  }
}
