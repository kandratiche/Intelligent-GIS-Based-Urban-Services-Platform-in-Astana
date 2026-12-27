import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { ApiError, register, signIn, signOut, type User } from '../api';
import { t } from '../i18n';
import { Facts } from './Facts';
import { FieldError } from './FieldError';
import { RequestButton } from './RequestButton';
import { Tabs } from './Tabs';

interface Props {
  user: User | null;
  /** Why we ask to sign in, for example to send a report. */
  reason?: string;
  onSignedIn: (user: User) => void;
  onSignedOut: () => void;
  onMyReports?: () => void;
  canRegister?: boolean;
}

export function AccountPanel({ user, reason, onSignedIn, onSignedOut, onMyReports, canRegister = true }: Props) {
  if (!user) return <SignInForm reason={reason} canRegister={canRegister} onSignedIn={onSignedIn} />;
  return (
    <div className="form">
      <Facts items={[[t('account.email'), user.email], [t('account.role'), t(`role.${user.role}`)]]} />
      {onMyReports && <button type="button" className="btn quiet" onClick={onMyReports}>{t('nav.myReports')}</button>}
      {user.role === 'administrator' && (
        <a className="btn" href="/moderation">
          {t('nav.moderation')}
          <ArrowRight className="icon arrow" size={18} strokeWidth={1.75} />
        </a>
      )}
      <RequestButton
        look="quiet"
        label={t('account.signOut')}
        busy={t('account.signingOut')}
        done={t('account.signedOut')}
        request={async () => {
          await signOut();
          onSignedOut();
        }}
      />
    </div>
  );
}

type Mode = 'signIn' | 'register';

function SignInForm({ reason, canRegister, onSignedIn }: Pick<Props, 'reason' | 'canRegister' | 'onSignedIn'>) {
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isNew = mode === 'register';

  const send = async () => {
    const found: Record<string, string> = {};
    if (!email.trim()) found.email = t('account.noEmail');
    if (!password) found.password = t('account.noPassword');
    if (isNew && !consent) found.consent = t('account.noConsent');
    setErrors(found);
    if (Object.keys(found).length) throw new Error('The form is not complete');
    try {
      const form = { email: email.trim(), password };
      onSignedIn(await (isNew ? register({ ...form, consent }) : signIn(form)));
    } catch (error) {
      const refused = error instanceof ApiError && error.status === 400;
      setErrors(refused ? error.fields : { detail: t('form.failed') });
      throw error;
    }
  };

  return (
    <form className="form" noValidate onSubmit={(event) => event.preventDefault()}>
      {reason && <p>{reason}</p>}
      {canRegister && (
        <Tabs
          label={t('account.title')}
          tabs={[{ id: 'signIn', name: t('account.signIn') }, { id: 'register', name: t('account.register') }]}
          current={mode}
          onChange={(next) => {
            setMode(next);
            setErrors({});
          }}
        />
      )}
      <div>
        <label className="field-name" htmlFor="email">{t('account.email')}</label>
        <input id="email" type="email" className={errors.email ? 'bad' : ''} autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
        <FieldError id="email" errors={errors} />
      </div>
      <div>
        <label className="field-name" htmlFor="password">
          {t('account.password')} {isNew && <span className="muted">{t('account.passwordHint')}</span>}
        </label>
        <input
          id="password"
          type="password"
          className={errors.password ? 'bad' : ''}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <FieldError id="password" errors={errors} />
      </div>
      {isNew && (
        <div>
          <label className="consent">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>{t('account.consent')}</span>
          </label>
          <FieldError id="consent" errors={errors} />
        </div>
      )}
      <FieldError id="detail" errors={errors} />
      {/* A new key brings the button back to its first state when the mode changes. */}
      <RequestButton
        key={mode}
        submit
        label={t(isNew ? 'account.register' : 'account.signIn')}
        busy={t('account.checking')}
        done={t('account.done')}
        request={send}
      />
    </form>
  );
}
