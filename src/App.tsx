import type { Map as LeafletMap } from 'leaflet';
import { CalendarDays, CircleUserRound, LocateFixed, Minus, Plus, SquareParking, TriangleAlert, Wind } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHazards, fetchOwnReports, type OwnReport, type User } from './api';
import { AccountPanel } from './components/AccountPanel';
import { CityMap, middleOf, moveTo, showAll, type Covered, type Place } from './components/CityMap';
import { HazardDetail, LotDetail } from './components/Detail';
import { SeverityTag } from './components/HazardCard';
import { HazardFilters, HazardList } from './components/HazardList';
import { DraftMarker, HazardMarker, PendingMarker } from './components/HazardMarker';
import { LotMarker } from './components/LotMarker';
import { ParkingList } from './components/ParkingList';
import { Rail } from './components/Rail';
import { ReportForm } from './components/ReportForm';
import { Search } from './components/Search';
import { StatusTag } from './components/StatusTag';
import { Tabs } from './components/Tabs';
import { EMPTY_DRAFT, NO_FILTER } from './hazards';
import { t, type TextKey } from './i18n';
import { summaryText, visibleLots, type StatusFilter } from './parking';
import { useLots } from './useLots';
import { PHONE, useMedia } from './useMedia';
import { usePoll } from './usePoll';
import { useSheet } from './useSheet';
import { useUser } from './useUser';

// Events and weather get their content in stages 3 and 4.
const SERVICES = [
  { id: 'parking', name: t('nav.parking'), Icon: SquareParking },
  { id: 'hazards', name: t('nav.hazards'), Icon: TriangleAlert },
  { id: 'events', name: t('nav.events'), Icon: CalendarDays },
  { id: 'weather', name: t('nav.weather'), Icon: Wind },
] as const;
type ServiceId = (typeof SERVICES)[number]['id'];

/** What the panel shows: the list of the service, the report form or the account. */
type View = 'list' | 'form' | 'account';
interface Chosen {
  kind: 'parking' | 'hazards';
  id: number;
}

const FILTERS: { id: StatusFilter; name: string }[] = [
  { id: 'all', name: t('status.all') },
  { id: 'free', name: t('status.free') },
  { id: 'filling', name: t('status.filling') },
  { id: 'full', name: t('status.full') },
  { id: 'outdated', name: t('status.outdatedShort') },
];
const HAZARDS_MS = 4_000; // a decision has to be visible within 5 seconds (FR-09, FR-10)
const ICON = { className: 'icon', size: 18, strokeWidth: 1.75 };

export default function App() {
  const { lots, failed, reload } = useLots();
  const { user, setUser } = useUser();
  const hazards = usePoll(fetchHazards, HAZARDS_MS);
  const reports = usePoll(user ? fetchOwnReports : null, HAZARDS_MS);

  const [service, setService] = useState<ServiceId>('parking');
  const [view, setView] = useState<View>('list');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [hazardFilter, setHazardFilter] = useState(NO_FILTER);
  const [mine, setMine] = useState(false);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [hovered, setHovered] = useState<Chosen | null>(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [sentId, setSentId] = useState<number | null>(null);
  const [afterSignIn, setAfterSignIn] = useState<{ to: 'form' | 'mine'; reason: TextKey } | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [here, setHere] = useState<Place | null>(null);
  const [message, setMessage] = useState('');

  const calm = Boolean(useReducedMotion());
  const isPhone = useMedia(PHONE);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const sheet = useSheet(panel, isPhone);

  const current = SERVICES.find((item) => item.id === service)!;
  const approved = hazards.data ?? [];
  // An approved report of the user comes with the public ones, so only the waiting ones are added.
  const pending = (reports.data ?? []).filter((report) => report.status === 'pending' && !approved.some((h) => h.id === report.id));
  const isChosen = (kind: Chosen['kind'], id: number) => chosen?.kind === kind && chosen.id === id;
  const isNear = (kind: Chosen['kind'], id: number) => hovered?.kind === kind && hovered.id === id;
  const chosenLot = lots?.find((lot) => isChosen('parking', lot.id));
  const chosenHazard = approved.find((hazard) => isChosen('hazards', hazard.id));

  const covered = useCallback(
    (): Covered =>
      isPhone
        ? { left: 0, right: 0, top: 40, bottom: window.innerHeight / 2 }
        : { left: 460, right: 60, top: 0, bottom: 180 },
    [isPhone],
  );
  const showWholeCity = useCallback(
    (animate: boolean) => {
      if (map && lots) showAll(map, lots.map((lot): Place => [lot.lat, lot.lng]), covered(), animate);
    },
    [map, lots, covered],
  );

  // The first answer: show every lot, and on a wide screen open the best one.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !map || !lots?.length) return;
    started.current = true;
    showWholeCity(false);
    if (!isPhone) setChosen({ kind: 'parking', id: visibleLots(lots, 'all')[0].id });
  }, [map, lots, isPhone, showWholeCity]);

  // Another list or form starts at its top.
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [service, view, mine]);

  // ---- Moving between the parts of the panel ----

  const openSheet = () => isPhone && sheet.position === 'peek' && sheet.go('half');

  const choose = (kind: Chosen['kind'], record: { id: number; lat: number; lng: number }) => {
    setService(kind);
    setView('list');
    setChosen({ kind, id: record.id });
    openSheet();
    if (map) moveTo(map, [record.lat, record.lng], covered(), calm);
  };
  /** From the map or the search: the card must be in the list, so filters that hide it go away. */
  const find = (kind: Chosen['kind'], record: { id: number; lat: number; lng: number }, isMine = false) => {
    setFilter('all');
    setHazardFilter(NO_FILTER);
    setMine(isMine);
    choose(kind, record);
  };

  const askToSignIn = (to: 'form' | 'mine', reason: TextKey) => {
    setAfterSignIn({ to, reason });
    setView('account');
    if (isPhone) sheet.go('full');
  };
  const openForm = () => {
    if (!user) return askToSignIn('form', 'account.toReport');
    setService('hazards');
    setChosen(null);
    setView('form');
    if (isPhone) sheet.go('half');
  };
  const openMine = (on: boolean) => {
    if (on && !user) return askToSignIn('mine', 'account.toMine');
    setService('hazards');
    setChosen(null);
    setView('list');
    setMine(on);
    openSheet();
  };
  const openAccount = () => {
    setAfterSignIn(null);
    setView(view === 'account' ? 'list' : 'account');
    if (isPhone) sheet.go(view === 'account' ? 'half' : 'full');
  };

  const signedIn = (person: User) => {
    setUser(person);
    setAfterSignIn(null);
    if (!afterSignIn) return;
    setService('hazards');
    setChosen(null);
    setMine(afterSignIn.to === 'mine');
    setView(afterSignIn.to === 'form' ? 'form' : 'list');
    if (isPhone) sheet.go('half');
  };
  const signedOut = () => {
    setUser(null);
    setMine(false);
    setDraft(EMPTY_DRAFT);
    setView('list');
    if (isPhone) sheet.go('half');
  };
  const reportSent = (report: OwnReport) => {
    setSentId(report.id);
    setDraft(EMPTY_DRAFT);
    setHazardFilter(NO_FILTER);
    setMine(true);
    setView('list');
    if (isPhone) sheet.go('half'); // the place on the map has to be visible
    reports.reload().catch(() => undefined); // the marker falls when the server knows the report
  };

  const changeService = (id: ServiceId) => {
    if (isPhone && id === service && view === 'list' && sheet.position !== 'peek') sheet.go('peek');
    else openSheet();
    if (id !== service || view !== 'list') setChosen(null);
    setMine(false);
    setView('list');
    setService(id);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (view === 'list') setChosen(null);
      else setView('list'); // the text of the form stays for the next time
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const locate = () => {
    if (!navigator.geolocation) return setMessage(t('map.locateFailed'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const place: Place = [coords.latitude, coords.longitude];
        setHere(place);
        if (map) moveTo(map, place, covered(), calm);
      },
      () => setMessage(t('map.locateFailed')),
      { timeout: 8000 },
    );
  };

  // ---- Texts ----

  let title: string = isPhone ? current.name : t('app.name');
  if (view === 'form') title = t('form.open');
  if (view === 'account') title = t('account.title');

  const summary = (): string => {
    if (view === 'form') return t('summary.form');
    if (view === 'account') return t('summary.account');
    if (service === 'parking') {
      if (lots) return failed ? t('summary.offline') : summaryText(lots);
      return failed ? t('summary.error') : t('summary.loading');
    }
    if (service !== 'hazards') return t('service.laterSummary');
    const poll = mine ? reports : hazards;
    if (!poll.data) return poll.failed ? t('summary.error') : t('summary.loading');
    if (poll.failed) return t('summary.offline');
    return mine ? t('summary.mine', { count: poll.data.length, pending: pending.length }) : t('summary.hazards', { count: approved.length });
  };

  const pick = (place: Place) => setDraft((old) => ({ ...old, place }));
  /** While the form is open, a tap on a marker chooses its place for the report. */
  const onMarker = (open: () => void, lat: number, lng: number) => (view === 'form' ? () => pick([lat, lng]) : open);

  return (
    <>
      <main aria-label={t('map.label')}>
        <CityMap here={here} mapRef={setMap} onPick={view === 'form' ? pick : null}>
          {lots?.map((lot) => (
            <LotMarker
              key={lot.id}
              lot={lot}
              chosen={isChosen('parking', lot.id)}
              near={isNear('parking', lot.id)}
              onChoose={onMarker(() => find('parking', lot), lot.lat, lot.lng)}
            />
          ))}
          {approved.map((hazard) => (
            <HazardMarker
              key={hazard.id}
              hazard={hazard}
              chosen={isChosen('hazards', hazard.id)}
              near={isNear('hazards', hazard.id)}
              onChoose={onMarker(() => find('hazards', hazard), hazard.lat, hazard.lng)}
            />
          ))}
          {pending.map((report) => (
            <PendingMarker
              key={report.id}
              hazard={report}
              isNew={report.id === sentId}
              chosen={isChosen('hazards', report.id)}
              near={isNear('hazards', report.id)}
              onChoose={onMarker(() => find('hazards', report, true), report.lat, report.lng)}
            />
          ))}
          {view === 'form' && draft.place && <DraftMarker at={draft.place} />}
        </CityMap>
      </main>

      <motion.aside
        ref={panel}
        className="panel"
        data-at={sheet.position}
        {...sheet.dragProps}
        onPointerUp={sheet.leave}
        onClickCapture={(event) => sheet.wasDragged() && event.stopPropagation()}
      >
        <Rail
          at={view === 'list' ? (service === 'hazards' && mine ? 'mine' : null) : view}
          isAdministrator={user?.role === 'administrator'}
          onWholeCity={() => showWholeCity(!calm)}
          onReport={() => (view === 'form' ? setView('list') : openForm())}
          onMine={() => openMine(!(service === 'hazards' && mine && view === 'list'))}
          onAccount={openAccount}
        />
        <section className="content" aria-label={t('nav.services')}>
          <header className="head" onPointerDown={sheet.grab}>
            <button type="button" className="grabber" aria-label={t('sheet.resize')} onClick={() => sheet.go(sheet.position === 'half' ? 'full' : 'half')}>
              <i />
            </button>
            <div className="title">
              <h1>{title}</h1>
              {lots?.some((lot) => lot.source === 'demo') && (
                <span className="tag" title={t('app.demoHint')}>{t('app.demo')}</span>
              )}
            </div>
            <p className="caption muted" role="status">{summary()}</p>
            <Tabs label={t('nav.services')} tabs={[...SERVICES]} current={service} onChange={changeService} />
          </header>
          {view === 'list' && service === 'parking' && lots && (
            <div className="filters">
              {FILTERS.map(({ id, name }) => (
                <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {view === 'list' && service === 'hazards' && (
            <HazardFilters filter={hazardFilter} mine={mine} onFilter={setHazardFilter} onMine={() => openMine(!mine)} />
          )}
          <div
            ref={list}
            className="list"
            onPointerDown={(event) => sheet.position !== 'full' && !isField(event.target) && sheet.grab(event)}
            onWheel={(event) => isPhone && event.deltaY > 0 && sheet.position !== 'full' && sheet.go('full')}
          >
            {view === 'form' && (
              <ReportForm
                draft={draft}
                onDraft={setDraft}
                onMiddle={() => map && pick(middleOf(map, covered()))}
                onWriting={() => isPhone && sheet.go('full')}
                onSent={reportSent}
                onSignedOut={() => {
                  setUser(null);
                  askToSignIn('form', 'account.expired');
                }}
                onCancel={() => {
                  setDraft(EMPTY_DRAFT);
                  setView('list');
                }}
              />
            )}
            {view === 'account' && user !== undefined && (
              <AccountPanel
                user={user}
                reason={afterSignIn ? t(afterSignIn.reason) : undefined}
                onSignedIn={signedIn}
                onSignedOut={signedOut}
                onMyReports={() => openMine(true)}
              />
            )}
            {view === 'list' && service === 'parking' && (
              <ParkingList
                lots={lots}
                failed={failed}
                filter={filter}
                chosenId={chosen?.kind === 'parking' ? chosen.id : null}
                scrollTo={isPhone ? 'start' : 'nearest'}
                onRetry={reload}
                onShowAll={() => setFilter('all')}
                onToggle={(lot) => (isChosen('parking', lot.id) ? setChosen(null) : choose('parking', lot))}
                onHover={(id) => setHovered(id === null ? null : { kind: 'parking', id })}
              />
            )}
            {view === 'list' && service === 'hazards' && (
              <HazardList
                key={String(mine)}
                hazards={hazards}
                reports={reports}
                mine={mine}
                filter={hazardFilter}
                chosenId={chosen?.kind === 'hazards' ? chosen.id : null}
                scrollTo={isPhone ? 'start' : 'nearest'}
                onReport={openForm}
                onShowAll={() => setHazardFilter(NO_FILTER)}
                onToggle={(hazard) => (isChosen('hazards', hazard.id) ? setChosen(null) : choose('hazards', hazard))}
                onHover={(id) => setHovered(id === null ? null : { kind: 'hazards', id })}
              />
            )}
            {view === 'list' && (service === 'events' || service === 'weather') && (
              <div className="state">
                <h2>{t('service.later', { name: current.name })}</h2>
                <p>{t('service.laterText')}</p>
              </div>
            )}
          </div>
        </section>
      </motion.aside>

      <div className="tools">
        <Search
          items={[
            ...(lots ?? []).map((lot) => ({
              key: `lot-${lot.id}`, name: lot.name, tag: <StatusTag lot={lot} />, choose: () => find('parking', lot),
            })),
            ...approved.map((hazard) => ({
              key: `hazard-${hazard.id}`, name: hazard.text, tag: <SeverityTag severity={hazard.severity} />, choose: () => find('hazards', hazard),
            })),
          ]}
        />
        <button type="button" className="icon-btn" aria-label={t('map.locate')} onClick={locate}>
          <LocateFixed {...ICON} />
        </button>
        <button type="button" className="icon-btn only-phone" aria-label={t('account.title')} aria-pressed={view === 'account'} onClick={openAccount}>
          <CircleUserRound {...ICON} />
        </button>
        <div className="zoom">
          <button type="button" className="icon-btn" aria-label={t('map.zoomIn')} onClick={() => map?.zoomIn()}>
            <Plus {...ICON} />
          </button>
          <button type="button" className="icon-btn" aria-label={t('map.zoomOut')} onClick={() => map?.zoomOut()}>
            <Minus {...ICON} />
          </button>
        </div>
      </div>

      {message && <p className="toast" role="status">{message}</p>}
      {view === 'list' && !isPhone && chosenLot && <LotDetail key={`lot-${chosenLot.id}`} lot={chosenLot} onClose={() => setChosen(null)} />}
      {view === 'list' && !isPhone && chosenHazard && <HazardDetail key={`hazard-${chosenHazard.id}`} hazard={chosenHazard} onClose={() => setChosen(null)} />}

      <nav className="bottom-nav" aria-label={t('nav.services')}>
        {SERVICES.map(({ id, name, Icon }) => (
          <button key={id} type="button" aria-current={id === service ? 'page' : undefined} onClick={() => changeService(id)}>
            <span className="bubble">
              <Icon {...ICON} />
            </span>
            {name}
          </button>
        ))}
      </nav>
    </>
  );
}

/** A finger on a text field writes, it does not drag the sheet. */
const isField = (target: EventTarget) => target instanceof Element && target.closest('input, textarea, select, .consent') !== null;
