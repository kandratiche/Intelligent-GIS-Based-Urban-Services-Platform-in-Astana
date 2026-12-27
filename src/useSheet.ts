import { animate, useDragControls, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { SPRING } from './motion';

export type SheetPosition = 'full' | 'half' | 'peek';
const NAVIGATION = 64; // height of the bottom navigation
const HEADER = 80; // what stays visible of the closed sheet

/** How far the sheet is pushed down in each position. */
export function sheetOffsets(sheetHeight: number, windowHeight: number): Record<SheetPosition, number> {
  return {
    full: 0,
    half: Math.max(0, sheetHeight - (windowHeight / 2 - NAVIGATION)),
    peek: Math.max(0, sheetHeight - HEADER),
  };
}

/** Where a thrown sheet stops: the position nearest to the place it would slide to. */
export function landing(offset: number, velocity: number, offsets: Record<SheetPosition, number>): SheetPosition {
  const end = offset + velocity * 0.099; // slides on like a scroll that slows down quickly
  const positions = Object.keys(offsets) as SheetPosition[];
  return positions.reduce((best, p) => (Math.abs(offsets[p] - end) < Math.abs(offsets[best] - end) ? p : best));
}

/** The bottom sheet of the phone: follows the finger, keeps its speed, can be caught in motion. */
export function useSheet(ref: RefObject<HTMLElement>, enabled: boolean) {
  const [position, setPosition] = useState<SheetPosition>('half');
  const y = useMotionValue(0);
  const controls = useDragControls();
  const dragged = useRef(false);
  const calm = useReducedMotion();

  const offsets = useCallback(
    () => sheetOffsets(ref.current?.offsetHeight ?? 0, window.innerHeight),
    [ref],
  );
  const go = useCallback(
    (next: SheetPosition, velocity = 0) => {
      setPosition(next);
      if (calm) y.jump(offsets()[next]);
      else animate(y, offsets()[next], { ...SPRING, velocity });
    },
    [calm, offsets, y],
  );

  useEffect(() => {
    const place = () => y.jump(enabled ? offsets()[position] : 0);
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
    // Only a new layout places the sheet at once. A new position is animated by go().
  }, [enabled, offsets, y]);

  return {
    position,
    go,
    /** Start a drag from the header, or from the list while the sheet is not full. */
    grab: (event: PointerEvent) => {
      dragged.current = false;
      if (enabled) controls.start(event);
    },
    /** The finger stopped a moving sheet and left without dragging it. */
    leave: () => {
      if (enabled && !dragged.current && y.get() !== offsets()[position]) go(position);
    },
    wasDragged: () => dragged.current,
    dragProps: {
      style: { y },
      drag: enabled ? ('y' as const) : false,
      dragControls: controls,
      dragListener: false,
      dragMomentum: false,
      dragElastic: 0.2,
      dragConstraints: { top: 0, bottom: offsets().peek },
      onDragStart: () => {
        dragged.current = true;
      },
      onDragEnd: (_event: unknown, info: PanInfo) => {
        go(landing(y.get(), info.velocity.y, offsets()), info.velocity.y);
        window.setTimeout(() => (dragged.current = false), 50); // a drag is not a tap
      },
    },
  };
}
