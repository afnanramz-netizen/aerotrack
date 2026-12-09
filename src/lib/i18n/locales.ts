export type Locale = 'en' | 'zh' | 'it' | 'fr' | 'pt' | 'nl' | 'ru';

export interface LocaleInfo {
  code: Locale;
  /** The language's own name for itself, as shown in the switcher — never translated. */
  nativeName: string;
}

export const LOCALES: readonly LocaleInfo[] = [
  { code: 'en', nativeName: 'English' },
  { code: 'zh', nativeName: '中文' },
  { code: 'it', nativeName: 'Italiano' },
  { code: 'fr', nativeName: 'Français' },
  { code: 'pt', nativeName: 'Português' },
  { code: 'nl', nativeName: 'Nederlands' },
  { code: 'ru', nativeName: 'Русский' },
];

export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return LOCALES.some((entry) => entry.code === value);
}
