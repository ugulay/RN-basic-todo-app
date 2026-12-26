import * as RNLocalize from 'react-native-localize';
import { I18n } from 'i18n-js';

import en from './translations/en.json';
import tr from './translations/tr.json';

const i18n = new I18n({ en, tr });

i18n.defaultLocale = 'en';
i18n.enableFallback = true;
i18n.locale = RNLocalize.getLocales()[0]?.languageTag ?? 'en';

export type TextKey = keyof typeof en;

export const t = (
  key: TextKey,
  vars?: Record<string, string | number>,
): string => i18n.t(key, vars);

/** The language actually shown, for dates that sit next to translated text. */
export const language = i18n.locale.toLowerCase().startsWith('tr')
  ? 'tr'
  : 'en';

export default i18n;
