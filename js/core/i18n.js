// Tłumaczenia. Angielski jest językiem głównym i zapasowym:
// jeśli w pl/uk brakuje jakiegoś klucza, pokaże się tekst angielski.
// Nowy język: dodaj plik w js/locales/ i dopisz go do LOCALES.

import en from '../locales/en.js';
import pl from '../locales/pl.js';
import uk from '../locales/uk.js';

export const LOCALES = { en, pl, uk };
export const DEFAULT_LANG = 'en';

let lang = DEFAULT_LANG;

export function setLang(code) {
  lang = LOCALES[code] ? code : DEFAULT_LANG;
}
export const getLang = () => lang;
export const intlLocale = () => LOCALES[lang].meta.intl;

// t('key', {name}) podstawia {name}. Liczba mnoga: wartość to obiekt
// { one, few, many, other }, a forma wybierana jest wg params.count.
export function t(key, params = {}) {
  let text = LOCALES[lang].strings[key] ?? LOCALES[DEFAULT_LANG].strings[key] ?? key;
  if (typeof text === 'object') {
    const form = new Intl.PluralRules(intlLocale()).select(params.count ?? 0);
    text = text[form] ?? text.other;
  }
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? params[name] : match));
}

// Nazwy z szablonów mają klucz tłumaczenia (nameKey), a nazwy wpisane
// przez użytkownika mają zwykły tekst (name).
export const label = (obj) => obj?.name ?? (obj?.nameKey ? t(obj.nameKey) : '');
