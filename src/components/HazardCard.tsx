import { CloudFog, Construction, Snowflake, TriangleAlert, Waves } from 'lucide-react';
import type { Category, Hazard, OwnReport, Severity } from '../api';
import { photoAddress } from '../api';
import { categoryName, dayAndTime, severityName, statusKey } from '../hazards';
import { t, type TextKey } from '../i18n';
import { Card } from './Card';
import { Facts } from './Facts';

const ICONS = { flood: Waves, ice: Snowflake, air_quality: CloudFog, construction: Construction, road_damage: TriangleAlert };

export function CategoryIcon({ category }: { category: Category }) {
  const Icon = ICONS[category];
  return <Icon className="icon" size={18} strokeWidth={1.75} />;
}

export function SeverityTag({ severity }: { severity: Severity }) {
  return <span className={`tag ${severity}`}>{severityName(severity)}</span>;
}

/** The first column and the words of a report. The administrator screen uses it too. */
export function HazardHead({ hazard, note }: { hazard: Pick<Hazard, 'category' | 'text'>; note: string }) {
  return (
    <>
      <span className="badge">
        <CategoryIcon category={hazard.category} />
      </span>
      <span>
        <strong className="clamp">{hazard.text}</strong>
        <span className="caption">{note}</span>
      </span>
    </>
  );
}

export function HazardPhoto({ hazard }: { hazard: Hazard }) {
  if (!hazard.has_photo) return null;
  const address = photoAddress(hazard.id);
  return (
    <a className="photo-view" href={address} target="_blank" rel="noreferrer" aria-label={t('hazard.openPhoto')}>
      <img src={address} alt={t('hazard.photoOf', { category: categoryName(hazard.category) })} />
    </a>
  );
}

interface CardProps {
  open: boolean;
  entrance: number | null;
  scrollTo: ScrollLogicalPosition;
  onToggle: () => void;
  onHover: (over: boolean) => void;
}

const headNote = (hazard: Hazard) => `${categoryName(hazard.category)}, ${dayAndTime(hazard.created_at)}`;

export function HazardCard({ hazard, ...card }: CardProps & { hazard: Hazard }) {
  const head = (
    <>
      <HazardHead hazard={hazard} note={headNote(hazard)} />
      <SeverityTag severity={hazard.severity} />
    </>
  );
  return (
    <Card className="with-icon" head={head} {...card}>
      <HazardPhoto hazard={hazard} />
      <Facts
        items={[
          [t('hazard.reported'), dayAndTime(hazard.created_at)],
          [t('hazard.checked'), t('hazard.byAdministrator')],
        ]}
      />
    </Card>
  );
}

export function OwnReportCard({ report, ...card }: CardProps & { report: OwnReport }) {
  const status = statusKey(report);
  const head = (
    <>
      <HazardHead hazard={report} note={headNote(report)} />
      <span className="tag">{t(status)}</span>
    </>
  );
  return (
    <Card className="with-icon" head={head} {...card}>
      <HazardPhoto hazard={report} />
      <p className="muted">{t(`${status}Note` as TextKey)}</p>
      {report.reason && <Facts items={[[t('report.reason'), report.reason]]} />}
    </Card>
  );
}
