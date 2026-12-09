'use client';

import { useSyncExternalStore } from 'react';

import { DICTIONARIES, type TranslationKey } from './dictionaries';
import { DEFAULT_LOCALE, type Locale } from './locales';
import { getLocaleSnapshot, getServerLocaleSnapshot, setLocale, subscribeLocale } from './locale-store';

export interface UseLocaleResult {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
}

export function useLocale(): UseLocaleResult {
  const locale = useSyncExternalStore(subscribeLocale, getLocaleSnapshot, getServerLocaleSnapshot);
  return {
    locale,
    setLocale,
    t: (key) => DICTIONARIES[locale][key] ?? DICTIONARIES[DEFAULT_LOCALE][key],
  };
}
