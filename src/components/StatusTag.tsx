import type { Lot } from '../api';
import { t } from '../i18n';

/** The status in words and a number, so it is clear without colour. */
export function StatusTag({ lot }: { lot: Lot }) {
  return (
    <span className={`tag ${lot.status}`}>
      {lot.free === null ? (
        <span>? {t('status.outdated')}</span>
      ) : (
        <span>
          {t(`status.${lot.status}`)} <b>{lot.free}</b>
        </span>
      )}
    </span>
  );
}
