import { Search as SearchIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { EASE_OUT } from '../motion';

export interface SearchItem {
  key: string;
  name: string;
  tag: ReactNode;
  choose: () => void;
}

export function Search({ items }: { items: SearchItem[] }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const words = text.trim().toLowerCase();
  const found = words ? items.filter((item) => item.name.toLowerCase().includes(words)) : [];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation(); // Escape closes the search first, the chosen record stays
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="icon-btn"
        aria-label={t('search.open')}
        aria-expanded={open}
        onClick={() => {
          setText('');
          setOpen(!open);
        }}
      >
        <SearchIcon className="icon" size={18} strokeWidth={1.75} />
      </button>
      {open && (
        <motion.div
          className="popover"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
        >
          <input
            autoFocus
            type="search"
            aria-label={t('search.open')}
            placeholder={t('search.open')}
            autoComplete="off"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {found.length > 0 && (
            <ul>
              {found.map((item) => (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      item.choose();
                    }}
                  >
                    <span className="clamp">{item.name}</span>
                    {item.tag}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {words && !found.length && <p className="none">{t('search.none')}</p>}
        </motion.div>
      )}
    </>
  );
}
