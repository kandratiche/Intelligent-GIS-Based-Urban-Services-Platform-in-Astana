import { ArrowRight, Camera, ClipboardCheck, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ApiError, fetchDecisions, fetchQueue, sendDecision, signOut, type Decision, type Lot, type User } from './api';
import { AccountPanel } from './components/AccountPanel';
import { FlipNumber } from './components/FlipNumber';
import { QueueCard, type DecisionForm } from './components/QueueCard';
import { Logo } from './components/Rail';
import { RequestButton } from './components/RequestButton';
import { EmptyState, LoadError, Skeletons } from './components/States';
import { dayAndTime } from './hazards';
import { t } from './i18n';
import { EASE_OUT, SPRING } from './motion';
import { clock } from './parking';
import { useLots } from './useLots';
import { usePoll } from './usePoll';
import { useUser } from './useUser';
import './styles/admin.css';

const POLL_MS = 10_000;
const SHOW_TICK_MS = 400; // the tick on the button is seen before the card leaves
const ICON = { className: 'icon', size: 18, strokeWidth: 1.75 };

/** The page /moderation. The server checks the role again for every request. */
export default function Moderation() {
  const { user, setUser } = useUser();
  useEffect(() => {
    document.title = `${t('moderation.title')}, ${t('app.name')}`;
  }, []);
  if (user === undefined) return null;
  if (user?.role === 'administrator') return <Desk user={user} onSignedOut={() => setUser(null)} />;
  return (
    <main className="closed">
      <section className="block">
        <h1>{t('moderation.title')}</h1>
        {user && <p className="muted">{t('moderation.forbidden')}</p>}
        <AccountPanel canRegister={false} user={user} reason={t('moderation.toOpen')} onSignedIn={setUser} onSignedOut={() => setUser(null)} />
        <a className="btn quiet" href="/">{t('moderation.cityMap')}</a>
      </section>
    </main>
  );
}

function Desk({ user, onSignedOut }: { user: User; onSignedOut: () => void }) {
  const queue = usePoll(fetchQueue, POLL_MS);
  const decisions = usePoll(fetchDecisions, POLL_MS);
  const { lots } = useLots();
  const [openId, setOpenId] = useState<number | null | undefined>(undefined); // undefined: the first one
  const [side, setSide] = useState(1); // approved cards leave to the right, rejected ones to the left
  const [problem, setProblem] = useState('');

  const items = queue.data;
  const shownId = openId === undefined ? items?.[0]?.id : openId;
  const silent = (lots ?? []).filter((lot) => lot.status === 'outdated');

  const reload = () => {
    queue.reload().catch(() => undefined);
    decisions.reload().catch(() => undefined);
  };
  const decide = async (form: DecisionForm) => {
    setProblem('');
    try {
      await sendDecision(form);
    } catch (error) {
      const tooLate = error instanceof ApiError && error.status === 409;
      setProblem(tooLate ? error.message : t('form.failed'));
      if (tooLate) reload();
      throw error;
    }
    window.setTimeout(() => {
      setSide(form.decision === 'approve' ? 1 : -1);
      setOpenId(undefined);
      reload();
    }, SHOW_TICK_MS);
  };

  return (
    <div className="admin">
      <aside className="side">
        <div className="brand">
          <Logo />
          <span>
            <strong>{t('app.name')}</strong>
            <span className="caption muted">{t('role.administrator')}</span>
          </span>
        </div>
        <nav aria-label={t('moderation.title')}>
          <h2 className="caption muted">{t('moderation.waiting')}</h2>
          <a href="#queue"><TriangleAlert {...ICON} /><span>{t('nav.hazards')}</span><span className="count">{items?.length ?? ''}</span></a>
          <a href="#decisions"><ClipboardCheck {...ICON} /><span>{t('moderation.decisions')}</span></a>
          <h2 className="caption muted">{t('moderation.cityData')}</h2>
          <a href="#cameras"><Camera {...ICON} /><span>{t('moderation.cameras')}</span><span className="count">{lots?.length ?? ''}</span></a>
        </nav>
        <a className="btn quiet" href="/">
          {t('moderation.cityMap')}
          <ArrowRight className="icon arrow" size={18} strokeWidth={1.75} />
        </a>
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
      </aside>

      <main>
        <header className="top">
          <div>
            <h1>{t('moderation.title')}</h1>
            <p className="muted">{user.email}</p>
          </div>
          {lots?.some((lot) => lot.source === 'demo') && <span className="tag" title={t('app.demoHint')}>{t('app.demo')}</span>}
        </header>

        <section className="tiles">
          <div className="tile accent">
            <h2>{t('moderation.waiting')}</h2>
            <p className="figure"><FlipNumber value={items?.length ?? '–'} /></p>
            <p className="caption">{items?.length === 0 ? t('moderation.allChecked') : t('moderation.waitingNote')}</p>
          </div>
          <div className={silent.length ? 'tile hatched' : 'tile'}>
            <h2>{t('moderation.silent')}</h2>
            <p className="figure"><FlipNumber value={lots ? silent.length : '–'} /></p>
            <p className="caption">{lots && silentText(silent)}</p>
          </div>
        </section>

        <section className="block queue" id="queue" tabIndex={-1} aria-labelledby="queue-title">
          <header>
            <h2 id="queue-title">{t('moderation.queue')}</h2>
            <p className="caption muted">{t('moderation.queueNote')}</p>
          </header>
          {problem && <p className="field-error" role="alert">{problem}</p>}
          {!items && (queue.failed ? <LoadError onRetry={queue.reload} /> : <Skeletons />)}
          <AnimatePresence initial={false} custom={side} mode="popLayout">
            {items?.map((item) => (
              <motion.div
                key={item.id}
                layout="position"
                custom={side}
                variants={{ leave: (to: number) => ({ x: to * 48, opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }) }}
                exit="leave"
                transition={SPRING}
              >
                <QueueCard item={item} open={item.id === shownId} onToggle={() => setOpenId(item.id === shownId ? null : item.id)} onDecide={decide} />
              </motion.div>
            ))}
          </AnimatePresence>
          {items?.length === 0 && <EmptyState title={t('moderation.emptyTitle')} text={t('moderation.emptyText')} />}
        </section>

        <div className="right">
          <section className="block" id="cameras" tabIndex={-1} aria-labelledby="cameras-title">
            <header>
              <h2 id="cameras-title">{t('moderation.cameras')}</h2>
              <p className="caption muted">{t('moderation.camerasNote')}</p>
            </header>
            <ul>{lots?.map((lot) => <CameraRow key={lot.id} lot={lot} />)}</ul>
          </section>
          <section className="block" id="decisions" tabIndex={-1} aria-labelledby="decisions-title">
            <header>
              <h2 id="decisions-title">{t('moderation.decisions')}</h2>
              <p className="caption muted">{decisions.data?.length === 0 ? t('moderation.noDecisions') : t('moderation.decisionsNote')}</p>
            </header>
            <ul className="scroll">{decisions.data?.map((decision) => <DecisionRow key={decision.id} decision={decision} onDecide={decide} />)}</ul>
          </section>
        </div>
      </main>
    </div>
  );
}

function silentText(silent: Lot[]): string {
  if (!silent.length) return t('moderation.noneSilent');
  const { name, observed_at } = silent[0];
  if (!observed_at) return `${name}. ${t('moderation.neverRead')}`;
  return t(silent.length === 1 ? 'moderation.silentOne' : 'moderation.silentMany', { name, time: clock(observed_at) });
}

function CameraRow({ lot }: { lot: Lot }) {
  const outdated = lot.status === 'outdated';
  return (
    <li>
      <span>
        <strong>{lot.name}</strong>
        <span className="caption muted">
          {lot.observed_at ? t('moderation.lastReading', { time: clock(lot.observed_at) }) : t('moderation.neverRead')}
        </span>
      </span>
      <span className={outdated ? 'tag outdated' : 'tag'}>
        <span>{outdated ? `? ${lot.age_minutes === null ? t('moderation.neverRead') : t('moderation.noData', { count: lot.age_minutes })}` : t('moderation.working')}</span>
      </span>
    </li>
  );
}

function DecisionRow({ decision, onDecide }: { decision: Decision; onDecide: (form: DecisionForm) => Promise<void> }) {
  return (
    <li>
      <span>
        <strong>{decision.text}</strong>
        <span className="caption muted">{t(`decision.${decision.decision}`, { time: dayAndTime(decision.decided_at) })}</span>
      </span>
      {decision.can_withdraw && (
        <RequestButton
          look="quiet"
          label={t('moderation.withdraw')}
          busy={t('moderation.saving')}
          done={t('moderation.withdrawn')}
          ariaLabel={t('moderation.withdrawLabel', { text: decision.text })}
          request={() => onDecide({ hazard: decision.hazard, decision: 'withdraw' })}
        />
      )}
    </li>
  );
}
