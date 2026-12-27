import { ImagePlus, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, sendReport, type OwnReport } from '../api';
import { CATEGORIES, categoryName, draftErrors, photoError, reportForm, type ReportDraft } from '../hazards';
import { t } from '../i18n';
import { FieldError } from './FieldError';
import { CategoryIcon } from './HazardCard';
import { RequestButton } from './RequestButton';

const ICON = { className: 'icon', size: 18, strokeWidth: 1.75 };
const SHOW_TICK_MS = 500;

interface Props {
  draft: ReportDraft;
  onDraft: (draft: ReportDraft) => void;
  onMiddle: () => void; // take the middle of the map, for people without a mouse
  onWriting: () => void;
  onSent: (report: OwnReport) => void;
  onSignedOut: () => void;
  onCancel: () => void;
}

export function ReportForm({ draft, onDraft, onMiddle, onWriting, onSent, onSignedOut, onCancel }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const text = useRef<HTMLTextAreaElement>(null);
  const change = (part: Partial<ReportDraft>) => onDraft({ ...draft, ...part });

  useEffect(() => {
    if (draft.place) setErrors((old) => ({ ...old, location: '' })); // the place is right now
  }, [draft.place]);

  const send = async () => {
    const found = draftErrors(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      if (!found.location) text.current?.focus();
      throw new Error('The form is not complete');
    }
    try {
      const report = await sendReport(reportForm(draft));
      window.setTimeout(() => onSent(report), SHOW_TICK_MS);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSignedOut();
      else if (error instanceof ApiError && error.status === 400) setErrors(error.fields);
      else setErrors({ detail: t('form.failed') });
      throw error;
    }
  };

  return (
    <form className="form" noValidate onSubmit={(event) => event.preventDefault()}>
      <fieldset>
        <legend>{t('hazard.category')}</legend>
        <div className="choices">
          {CATEGORIES.map((id) => (
            <button key={id} type="button" className="chip" aria-pressed={draft.category === id} onClick={() => change({ category: id })}>
              <CategoryIcon category={id} />
              {categoryName(id)}
            </button>
          ))}
        </div>
        <FieldError id="category" errors={errors} />
      </fieldset>

      <div>
        <span className="field-name">{t('form.place')}</span>
        <div className={errors.location ? 'place bad' : 'place'} role="status">
          <MapPin {...ICON} />
          {draft.place ? <span>{draft.place.map((part) => part.toFixed(4)).join(', ')}</span> : <span className="muted">{t('form.pickPlace')}</span>}
          <button type="button" className="link" onClick={onMiddle}>{t('form.middle')}</button>
        </div>
        <FieldError id="location" errors={errors} />
      </div>

      <div>
        <label className="field-name" htmlFor="report-text">{t('hazard.description')}</label>
        <textarea
          ref={text}
          id="report-text"
          className={errors.text ? 'bad' : ''}
          maxLength={1000}
          placeholder={t('form.textHint')}
          aria-invalid={Boolean(errors.text)}
          aria-describedby={errors.text ? 'error-text' : undefined}
          value={draft.text}
          onFocus={onWriting}
          onChange={(event) => {
            change({ text: event.target.value });
            if (errors.text) setErrors({ ...errors, text: '' });
          }}
        />
        <FieldError id="text" errors={errors} />
      </div>

      <div>
        <span className="field-name">{t('hazard.photo')} <span className="muted">{t('form.optional')}</span></span>
        <PhotoField
          photo={draft.photo}
          onChange={(photo) => {
            const wrong = photo && photoError(photo);
            change({ photo: wrong ? null : photo });
            setErrors({ ...errors, photo: wrong || '' });
          }}
        />
        <FieldError id="photo" errors={errors} />
      </div>

      <FieldError id="detail" errors={errors} />
      <footer>
        <RequestButton look="accent" label={t('form.send')} busy={t('form.sending')} done={t('form.sent')} request={send} />
        <button type="button" className="btn quiet" onClick={onCancel}>{t('form.cancel')}</button>
      </footer>
    </form>
  );
}

function PhotoField({ photo, onChange }: { photo: File | null; onChange: (photo: File | null) => void }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!photo) return setPreview('');
    const address = URL.createObjectURL(photo);
    setPreview(address);
    return () => URL.revokeObjectURL(address);
  }, [photo]);
  return (
    <div className="photo">
      <label>
        {preview ? <img src={preview} alt="" /> : <ImagePlus {...ICON} />}
        <span>{photo ? photo.name : t('form.photoHint')}</span>
        <input
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png"
          onChange={(event) => {
            onChange(event.target.files?.[0] ?? null);
            event.target.value = ''; // the same file can be chosen again
          }}
        />
      </label>
      {photo && <button type="button" className="link" onClick={() => onChange(null)}>{t('form.removePhoto')}</button>}
    </div>
  );
}
