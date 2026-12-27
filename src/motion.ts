// The spring of the design. It starts from what is on the screen, so any new action can interrupt it.
export const SPRING = { type: 'spring', stiffness: 380, damping: 34 } as const;
export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
