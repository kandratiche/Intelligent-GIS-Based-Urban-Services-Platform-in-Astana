import type { Map as LeafletMap } from 'leaflet';
import { CalendarDays, LocateFixed, Map as MapIcon, Minus, Plus, SquareParking, TriangleAlert, Wind } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lot } from './api';
import { CityMap, moveTo, showAll, type Covered, type Place } from './components/CityMap';
import { LotDetail } from './components/LotDetail';
import { LotMarker } from './components/LotMarker';
import { ParkingList } from './components/ParkingList';
import { Search } from './components/Search';
import { Tabs } from './components/Tabs';
import { t } from './i18n';
import { summaryText, visibleLots, type StatusFilter } from './parking';
import { useLots } from './useLots';
import { PHONE, useMedia } from './useMedia';
import { useSheet } from './useSheet';

// Hazards, events and weather get their content in stages 2 to 4.
const SERVICES = [
  { id: 'parking', name: t('nav.parking'), Icon: SquareParking },
  { id: 'hazards', name: t('nav.hazards'), Icon: TriangleAlert },
  { id: 'events', name: t('nav.events'), Icon: CalendarDays },
  { id: 'weather', name: t('nav.weather'), Icon: Wind },
] as const;
type ServiceId = (typeof SERVICES)[number]['id'];

const FILTERS: { id: StatusFilter; name: string }[] = [
  { id: 'all', name: t('status.all') },
  { id: 'free', name: t('status.free') },
  { id: 'filling', name: t('status.filling') },
  { id: 'full', name: t('status.full') },
  { id: 'outdated', name: t('status.outdatedShort') },
];
const ICON = { className: 'icon', size: 18, strokeWidth: 1.75 };

export default function App() {
  const { lots, failed, reload } = useLots();
  const [service, setService] = useState<ServiceId>('parking');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [chosenId, setChosenId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [here, setHere] = useState<Place | null>(null);
  const [message, setMessage] = useState('');

  const calm = Boolean(useReducedMotion());
  const isPhone = useMedia(PHONE);
  const panel = useRef<HTMLElement>(null);
  const sheet = useSheet(panel, isPhone);

  const chosen = lots?.find((lot) => lot.id === chosenId) ?? null;
  const current = SERVICES.find((item) => item.id === service)!;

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
    if (!isPhone) setChosenId(visibleLots(lots, 'all')[0].id);
  }, [map, lots, isPhone, showWholeCity]);

  const choose = (lot: Lot) => {
    setService('parking');
    if (filter !== 'all' && lot.status !== filter) setFilter('all');
    setChosenId(lot.id);
    if (isPhone && sheet.position === 'peek') sheet.go('half');
    if (map) moveTo(map, [lot.lat, lot.lng], covered(), calm);
  };

  const changeService = (id: ServiceId) => {
    if (isPhone && id === service && sheet.position !== 'peek') sheet.go('peek');
    else if (isPhone && sheet.position === 'peek') sheet.go('half');
    setService(id);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setChosenId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  let summary = t('service.laterSummary');
  if (service === 'parking') {
    if (lots) summary = failed ? t('summary.offline') : summaryText(lots);
    else summary = failed ? t('summary.error') : t('summary.loading');
  }

  return (
    <>
      <main aria-label={t('map.label')}>
        <CityMap here={here} mapRef={setMap}>
          {lots?.map((lot) => (
            <LotMarker key={lot.id} lot={lot} chosen={lot.id === chosenId} near={lot.id === hoveredId} onChoose={() => choose(lot)} />
          ))}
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
        <div className="rail">
          <Logo />
          <button type="button" className="icon-btn" aria-label={t('map.wholeCity')} title={t('map.wholeCity')} onClick={() => showWholeCity(!calm)}>
            <MapIcon {...ICON} />
          </button>
        </div>
        <section className="content" aria-label={t('nav.services')}>
          <header className="head" onPointerDown={sheet.grab}>
            <button type="button" className="grabber" aria-label={t('sheet.resize')} onClick={() => sheet.go(sheet.position === 'half' ? 'full' : 'half')}>
              <i />
            </button>
            <div className="title">
              <h1>{isPhone ? current.name : t('app.name')}</h1>
              {lots?.some((lot) => lot.source === 'demo') && (
                <span className="tag" title={t('app.demoHint')}>{t('app.demo')}</span>
              )}
            </div>
            <p className="caption muted" role="status">{summary}</p>
            <Tabs label={t('nav.services')} tabs={[...SERVICES]} current={service} onChange={changeService} />
          </header>
          {service === 'parking' && lots && (
            <div className="filters">
              {FILTERS.map(({ id, name }) => (
                <button key={id} type="button" className="chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          <div
            className="list"
            onPointerDown={(event) => sheet.position !== 'full' && sheet.grab(event)}
            onWheel={(event) => isPhone && event.deltaY > 0 && sheet.position !== 'full' && sheet.go('full')}
          >
            {service === 'parking' ? (
              <ParkingList
                lots={lots}
                failed={failed}
                filter={filter}
                chosenId={chosenId}
                scrollTo={isPhone ? 'start' : 'nearest'}
                onRetry={reload}
                onShowAll={() => setFilter('all')}
                onToggle={(lot) => (lot.id === chosenId ? setChosenId(null) : choose(lot))}
                onHover={setHoveredId}
              />
            ) : (
              <div className="state">
                <h2>{t('service.later', { name: current.name })}</h2>
                <p>{t('service.laterText')}</p>
              </div>
            )}
          </div>
        </section>
      </motion.aside>

      <div className="tools">
        <Search lots={lots ?? []} onChoose={choose} />
        <button type="button" className="icon-btn" aria-label={t('map.locate')} onClick={locate}>
          <LocateFixed {...ICON} />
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
      {chosen && !isPhone && <LotDetail key={chosen.id} lot={chosen} onClose={() => setChosenId(null)} />}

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

/** A simple Baiterek: a ball on a trunk that opens towards the ground. */
function Logo() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" role="img" aria-label={t('app.name')}>
      <circle cx="20" cy="20" r="20" fill="var(--ink)" />
      <circle cx="20" cy="14" r="5" fill="var(--accent)" />
      <path d="M15 31c3-4 4-7 4-11M25 31c-3-4-4-7-4-11M20 20v11" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" fill="none" />
    </svg>
  );
}
