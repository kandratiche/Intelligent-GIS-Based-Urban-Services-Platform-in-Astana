import { CircleUserRound, Inbox, Map as MapIcon, Plus, ShieldCheck } from 'lucide-react';
import { t } from '../i18n';

const ICON = { className: 'icon', size: 18, strokeWidth: 1.75 };

interface Props {
  at: 'form' | 'mine' | 'account' | null; // which of the buttons is on
  isAdministrator: boolean;
  onWholeCity: () => void;
  onReport: () => void;
  onMine: () => void;
  onAccount: () => void;
}

/** The narrow strip with tools on a wide screen. */
export function Rail({ at, isAdministrator, onWholeCity, onReport, onMine, onAccount }: Props) {
  const button = (name: string, Icon: typeof Plus, onClick: () => void, on?: boolean) => (
    <button type="button" className="icon-btn" data-tip={name} aria-label={name} aria-pressed={on} onClick={onClick}>
      <Icon {...ICON} />
    </button>
  );
  return (
    <div className="rail">
      <Logo />
      <span className="grow" />
      {button(t('map.wholeCity'), MapIcon, onWholeCity)}
      {button(t('form.open'), Plus, onReport, at === 'form')}
      {button(t('nav.myReports'), Inbox, onMine, at === 'mine')}
      <span className="grow" />
      {isAdministrator && (
        <a className="icon-btn" href="/moderation" data-tip={t('nav.moderation')} aria-label={t('nav.moderation')}>
          <ShieldCheck {...ICON} />
        </a>
      )}
      {button(t('account.title'), CircleUserRound, onAccount, at === 'account')}
    </div>
  );
}

/** A simple Baiterek: a ball on a trunk that opens towards the ground. */
export function Logo() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" role="img" aria-label={t('app.name')}>
      <circle cx="20" cy="20" r="20" fill="var(--ink)" />
      <circle cx="20" cy="14" r="5" fill="var(--accent)" />
      <path d="M15 31c3-4 4-7 4-11M25 31c-3-4-4-7-4-11M20 20v11" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" fill="none" />
    </svg>
  );
}
