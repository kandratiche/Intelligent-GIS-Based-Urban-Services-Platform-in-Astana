import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { EASE_OUT, SPRING } from '../motion';

interface Props {
  head: ReactNode;
  children: ReactNode;
  open: boolean;
  /** Place in the first list after loading, or null when the card must not animate in. */
  entrance?: number | null;
  scrollTo?: ScrollLogicalPosition;
  className?: string;
  /** Buttons next to the head, outside of its own button. */
  actions?: ReactNode;
  onToggle: () => void;
  onHover?: (over: boolean) => void;
}

/** A card that opens from its place and pushes the others away. */
export function Card(props: Props) {
  const { open, scrollTo, entrance = null } = props;
  const calm = useReducedMotion();
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open && scrollTo) card.current?.scrollIntoView({ block: scrollTo, behavior: calm ? 'auto' : 'smooth' });
  }, [open, scrollTo, calm]);

  const head = (
    <button type="button" className={`card-head ${props.className ?? ''}`} aria-expanded={open} onClick={props.onToggle}>
      {props.head}
    </button>
  );
  return (
    <motion.article
      ref={card}
      className={open ? 'card open' : 'card'}
      initial={entrance === null ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT, delay: Math.min(entrance ?? 0, 5) * 0.03 }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && props.onHover?.(true)}
      onPointerLeave={() => props.onHover?.(false)}
    >
      {props.actions ? <div className="row">{head}{props.actions}</div> : head}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="card-body"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            transition={calm ? { duration: 0 } : SPRING}
          >
            <div>{props.children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
