import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { SPRING } from '../motion';

/** A number that turns over when it changes. Nothing moves when it stays the same. */
export function FlipNumber({ value }: { value: number | string }) {
  const calm = useReducedMotion();
  if (calm) return <span className="flip"><span>{value}</span></span>;
  return (
    <span className="flip">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={value}
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={SPRING}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
