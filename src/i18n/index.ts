// All texts of the interface. Kazakh and Russian get their own files next to en.json.
import en from './en.json';

export type TextKey = keyof typeof en;

/** t('lot.ageMinutes', { count: 3 }) -> "3 min ago" */
export function t(key: TextKey, values: Record<string, string | number> = {}): string {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    en[key],
  );
}
