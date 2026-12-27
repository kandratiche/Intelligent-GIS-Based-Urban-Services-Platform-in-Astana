import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import type { Lot } from '../api';
import { t } from '../i18n';
import { EASE_OUT, SPRING } from '../motion';
import { ageText, clock } from '../parking';
import { DayChart } from './DayChart';
import { Facts } from './Facts';
import { FlipNumber } from './FlipNumber';
import { StatusTag } from './StatusTag';

interface Props {
  lot: Lot;
  open: boolean;
  /** Place in the first list after loading, or null when the card must not animate in. */
  entrance: number | null;
  scrollTo: ScrollLogicalPosition;
  onToggle: () => void;
  onHover: (over: boolean) => void;
}

export function LotCard({ lot, open, entrance, scrollTo, onToggle, onHover }: Props) {
  const calm = useReducedMotion();
  const card = useRef<HTMLElement>(null);
  const time = lot.observed_at && clock(lot.observed_at);

  useEffect(() => {
    if (open) card.current?.scrollIntoView({ block: scrollTo, behavior: calm ? 'auto' : 'smooth' });
  }, [open, scrollTo, calm]);

  return (
    <motion.article
      ref={card}
      className={open ? 'card open' : 'card'}
      initial={entrance === null ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT, delay: Math.min(entrance ?? 0, 5) * 0.03 }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={() => onHover(false)}
    >
      <button type="button" className="card-head" aria-expanded={open} onClick={onToggle}>
        <span>
          <strong>{lot.name}</strong>
          <span className="caption">
            {time ? t('lot.updated', { time, age: ageText(lot.age_minutes ?? 0) }) : t('lot.noReading')}
          </span>
        </span>
        <StatusTag lot={lot} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="card-body"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={calm ? { duration: 0 } : SPRING}
          >
            <div>
              {lot.free === null ? (
                <div className="no-data">
                  <b>?</b>
                  <p className="caption">{time ? t('lot.unknown', { time }) : t('lot.neverRead')}</p>
                </div>
              ) : (
                <p className="big">
                  <FlipNumber value={lot.free} />
                  <span className="muted">{t('lot.freeOf', { capacity: lot.capacity })}</span>
                </p>
              )}
              {time && (
                <Facts
                  items={[
                    [t('lot.lastReading'), time],
                    [t('lot.source'), t(lot.source === 'demo' ? 'lot.sourceDemo' : 'lot.sourceCamera')],
                    [t('lot.counted'), t('lot.automatic')],
                  ]}
                />
              )}
              <DayChart lot={lot} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
