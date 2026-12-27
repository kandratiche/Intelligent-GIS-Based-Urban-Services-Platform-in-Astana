import { Check, LoaderCircle } from 'lucide-react';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

interface Props {
  label: string;
  busy: string;
  done: string;
  /** Must throw when it did not work. */
  request: () => Promise<void>;
  look?: 'accent' | 'quiet';
  submit?: boolean; // Enter in a field of the form presses this button
  disabled?: boolean;
  ariaLabel?: string;
}

/** A button that talks to the server: idle, busy, done or error. Its width never changes. */
export function RequestButton({ label, busy, done, request, look, submit, disabled, ariaLabel }: Props) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const button = useRef<HTMLButtonElement>(null);
  const mounted = useRef(true);
  const calm = useReducedMotion();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const click = async () => {
    if (state === 'busy' || state === 'done') return;
    setState('busy');
    try {
      await request();
      if (mounted.current) setState('done');
    } catch {
      if (!mounted.current) return;
      setState('error');
      if (button.current && !calm) animate(button.current, { x: [0, -6, 5, -3, 0] }, { duration: 0.28 });
    }
  };
  return (
    <button
      ref={button}
      type={submit ? 'submit' : 'button'}
      className={`btn ${look ?? ''}`}
      data-state={state}
      aria-busy={state === 'busy'}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={click}
    >
      <span className="btn-states">
        <span className="s-idle">{label}</span>
        <span className="s-busy spin" aria-hidden="true">
          <LoaderCircle className="icon" size={18} strokeWidth={1.75} />
          {busy}
        </span>
        <span className="s-done" aria-hidden="true">
          <Check className="icon" size={18} strokeWidth={1.75} />
          {done}
        </span>
        <span className="s-error" aria-hidden="true">{label}</span>
      </span>
    </button>
  );
}
