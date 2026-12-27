import { motion } from 'motion/react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { SPRING } from '../motion';

interface Props<T extends string> {
  label: string;
  tabs: { id: T; name: string }[];
  current: T;
  onChange: (id: T) => void;
}

/** Tabs with one black plate that travels to the chosen tab. */
export function Tabs<T extends string>({ label, tabs, current, onChange }: Props<T>) {
  const index = tabs.findIndex((tab) => tab.id === current);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    event.currentTarget.querySelectorAll('button')[next].focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} style={{ '--count': tabs.length } as CSSProperties} onKeyDown={onKeyDown}>
      <motion.i className="plate" initial={false} animate={{ x: `${index * 100}%` }} transition={SPRING} />
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === current}
          tabIndex={tab.id === current ? 0 : -1}
          onClick={() => onChange(tab.id)}
        >
          {tab.name}
        </button>
      ))}
    </div>
  );
}
