import { t } from '../i18n';
import { RequestButton } from './RequestButton';

// What a list shows when there are no cards: loading, an error or nothing to show.

export function Skeletons() {
  return [1, 2, 3].map((n) => <div key={n} className="skeleton"><i /><i /></div>);
}

export function LoadError({ onRetry }: { onRetry: () => Promise<void> }) {
  return (
    <div className="state">
      <h2>{t('error.title')}</h2>
      <p>{t('error.text')}</p>
      <RequestButton label={t('error.retry')} busy={t('error.busy')} done={t('error.done')} request={onRetry} />
    </div>
  );
}

interface EmptyProps {
  title: string;
  text: string;
  button?: string;
  onClick?: () => void;
}

export function EmptyState({ title, text, button, onClick }: EmptyProps) {
  return (
    <div className="state">
      <h2>{title}</h2>
      <p>{text}</p>
      {button && <button type="button" className="btn quiet" onClick={onClick}>{button}</button>}
    </div>
  );
}
