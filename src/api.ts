// The addresses of the API and the shape of the answers.

export type LotStatus = 'free' | 'filling' | 'full' | 'outdated';

export interface Lot {
  id: number;
  name: string;
  lat: number;
  lng: number;
  capacity: number;
  free: number | null; // null when the last reading is too old
  status: LotStatus;
  source: 'camera' | 'demo' | null;
  observed_at: string | null; // local time of Astana, "2027-01-15T12:05:00+05:00"
  age_minutes: number | null;
}

export interface LotList {
  outdated_after_minutes: number;
  lots: Lot[];
}

export interface Reading {
  observed_at: string;
  free: number;
}

export interface History {
  day_start: string;
  free_from_percent: number;
  outdated_after_minutes: number;
  readings: Reading[];
}

export interface User {
  email: string;
  role: 'citizen' | 'administrator';
}

export type Category = 'flood' | 'ice' | 'air_quality' | 'construction' | 'road_damage';
export type Severity = 'low' | 'medium' | 'high';
export type DecisionKind = 'approve' | 'reject' | 'withdraw';

export interface Hazard {
  id: number;
  category: Category;
  severity: Severity;
  text: string;
  lat: number;
  lng: number;
  has_photo: boolean;
  created_at: string;
}

/** A report as its author sees it. */
export interface OwnReport extends Hazard {
  status: 'pending' | 'approved' | 'rejected';
  decision: DecisionKind | null;
  reason: string;
}

export interface QueueItem extends Hazard {
  kind: 'hazard';
}

export interface Decision {
  id: number;
  hazard: number;
  category: Category;
  text: string;
  decision: DecisionKind;
  reason: string;
  decided_at: string;
  can_withdraw: boolean;
}

/** The API refused a request. `fields` has a message for every wrong field of a form. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly fields: Record<string, string>,
  ) {
    super(fields.detail ?? `The API answered ${status}`);
  }
}

async function readError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => ({}));
  const fields = Object.entries(body as Record<string, string | string[]>).map(([name, message]) => [
    name,
    Array.isArray(message) ? message.join(' ') : message,
  ]);
  return new ApiError(response.status, Object.fromEntries(fields));
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api${path}`, { signal });
  if (!response.ok) throw await readError(response);
  return response.json();
}

/** Django compares this header with its cookie. Another website cannot read the cookie (CSRF). */
function csrfToken(): string {
  return document.cookie.match(/(?:^|; )csrftoken=([^;]*)/)?.[1] ?? '';
}

async function post<T>(path: string, body: object | FormData = {}): Promise<T> {
  const isForm = body instanceof FormData; // the browser sets the type of a form with a file itself
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'X-CSRFToken': csrfToken(), ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
    body: isForm ? body : JSON.stringify(body),
  });
  if (!response.ok) throw await readError(response);
  return response.status === 204 ? (undefined as T) : response.json();
}

export const fetchLots = (signal?: AbortSignal) => get<LotList>('/parking/lots', signal);
export const fetchHistory = (lotId: number, signal?: AbortSignal) =>
  get<History>(`/parking/lots/${lotId}/history`, signal);

export const fetchUser = () => get<{ user: User | null }>('/auth/me').then((answer) => answer.user);
export const register = (form: { email: string; password: string; consent: boolean }) =>
  post<{ user: User }>('/auth/register', form).then((answer) => answer.user);
export const signIn = (form: { email: string; password: string }) =>
  post<{ user: User }>('/auth/login', form).then((answer) => answer.user);
export const signOut = () => post<void>('/auth/logout');

export const fetchHazards = () => get<{ hazards: Hazard[] }>('/hazards').then((answer) => answer.hazards);
export const fetchOwnReports = () => get<{ reports: OwnReport[] }>('/hazards/mine').then((answer) => answer.reports);
export const sendReport = (form: FormData) => post<OwnReport>('/hazards', form);
export const photoAddress = (hazardId: number) => `/api/hazards/${hazardId}/photo`;

export const fetchQueue = () => get<{ items: QueueItem[] }>('/moderation/queue').then((answer) => answer.items);
export const fetchDecisions = () =>
  get<{ decisions: Decision[] }>('/moderation/decisions').then((answer) => answer.decisions);
export const sendDecision = (form: { hazard: number; decision: DecisionKind; reason?: string; severity?: Severity }) =>
  post<Decision>('/moderation/decisions', form);
